# Wiki postbox

A small server that turns a page sent from the wiki's editor into a pull request on `liixini/wiki`. It acts as a GitHub App, so nothing is pushed with a personal token.

It uses two apps on GitHub:

- **Skwd wiki postbox** (`app-manifest.json`) is a GitHub App that makes the pull requests. It has contents and pull requests write, is installed on `liixini/wiki` only, and nobody signs in with it.
- **Skwd wiki sign-in** is an OAuth App that only tells the postbox who a sender is. The postbox asks it for no scopes, so GitHub's sign-in page asks the sender for nothing beyond read access to public data. That is the least GitHub lets a sign-in ask for.

- **Anonymous senders** need no account. A proof-of-work check stops bots, and an optional name goes into the commit and the pull request as thanks. They can send text and links to known sites only.
- **Signed-in senders** press **Sign in with GitHub** in the editor. Their commits carry their GitHub name, and they can send pictures and links to any `https://` site.
- **Pictures are never committed straight away.** The postbox keeps them on the server until the wiki's owner approves them on a review page.

When `site.txt` has no `postbox:` line, when the postbox does not answer, or when it is paused, the editor offers the copy-and-paste flow through github.com.

## What a send does

1. The editor asks `GET /challenge` for a random salt and a difficulty, signed by the postbox and valid for 10 minutes. A Web Worker finds a number where `sha256(salt + number)` starts with that many zero bits.
2. The editor posts `POST /send` with `{ kind: "edit" | "new", page, name?, base?, text, challenge, nonce }`, plus `Authorization: Bearer <pass>` when the sender is signed in.
3. The postbox turns every line ending into `\n` first, so it checks exactly the text it commits. Then it refuses, in plain words:
   - another site (`POSTBOX_ORIGINS`), anything but JSON, and a body over the size limit;
   - more than 64 KB of page text, not counting pictures, before it parses anything;
   - more sends than the limits allow (see Limits): per address (IPv6 counted per /64), per GitHub account, and for everyone together per day, in sends and in bytes;
   - a proof that is wrong, expired, forged or used before;
   - a name over 60 characters, on more than one line, with an `@`, a `<`, a `>` or a character that cannot be shown. A signed-in sender's name field is ignored;
   - from an anonymous sender, any picture ("Pictures need a GitHub sign-in, so the team knows who sent them") and any new link to a site outside the list of known sites ("Links to other sites need a GitHub sign-in"). The editor then offers the sign-in button. Links already on the page in `main` stay allowed;
   - from a signed-in sender, a new link to an unknown site that does not start with `https://`;
   - a file name that is not lowercase words joined by dashes, or one the wiki uses itself. A new page's file name must also be at most 80 characters of a to z, 0 to 9 and dashes, so no lookalike letters;
   - a title over 120 characters;
   - a new page whose file exists on `main`, or an edit of a page that does not;
   - an edit whose `base` is not what `main` holds now: it answers 409 with the current text, and the editor shows its "changed since you started" panel;
   - anything the build would refuse. It runs `readPage` from `site/wikitext.js`, the same code the build runs, with the sections and doors from `main`'s `site.txt`. That includes the picture limits (type from the file's own bytes, at most 200 KB each, 8 a page and 384 KB together, at most 4096 pixels a side and 16 megapixels, at most 64 megapixels over all frames of a moving picture) and the block limits (at most 200 `:::` blocks, nested at most 8 deep);
   - a send while 30 postbox pull requests are open, while the sender already has 3 open (counted per GitHub account, or per address for anonymous senders), or while 50 submissions or 200 MB of pictures wait for approval;
   - every send while the postbox is paused.
4. Sends run one at a time from here on, so two at once cannot slip past a cap.
5. Each picture is turned into `pages/media/<hash>.<type>`, named the way the build names it, and the page links it as `../media/<hash>.<type>`. The page is committed, but the pictures are not: they wait in `POSTBOX_HOLD_DIR/<id>/` with the page and a `meta.json` (the pull request, the branch, the sender, each picture's name, sha256, size and dimensions). The folder is written under a temporary name and renamed into place, so it appears whole or not at all.
6. It makes a commit on top of `main`, a branch `wiki/<page>-<6 hex>` and a pull request. It only ever writes refs under `wiki/`, and deletes the branch again if the pull request cannot be made. The title is `Edit <title>` or `Add <title>` with `#` and `@` swapped for the fullwidth `＃` and `＠`, so a title cannot link issues or mention people. The body gives the page title in a code span, the sender (a link to their GitHub profile, not a mention), how many pictures wait for approval with a link to `https://postbox.wiki.liixini.com/review/<id>`, the note that the check fails until then, at most 20 **Please check** lines with every detail in a code span, and a hidden marker naming the sender (`gh-<id>`, or a keyed hash of the address). It answers `{ pr, number, held, reviewer }`.

While pictures wait, the pull request's build fails: the wiki build refuses a page that links a file missing from `pages/media/`, with "This picture is waiting for approval in the postbox, or the file is missing from pages/media." That keeps it from being merged with broken pictures. Approving the pictures adds them to the branch and the build goes green.

The postbox logs counts and status codes only, never page text, names, logins or GitHub tokens. GitHub failures answer a plain 502.

## Sign-in

Sign-in goes through the sign-in OAuth App, and the authorize link carries no `scope`. A token without scopes can read only what is public anyway, and the postbox drops it after one call to `GET /user`. `POSTBOX_CLIENT_ID` and the client secret file belong to this App, not to the postbox App.

The editor says sign-in is optional: without it, a sender can still send text and links to known sites. It asks for a sign-in only for pictures and links to other sites, so the team knows who sent them.

1. The editor opens a popup on `/auth/start?origin=<wiki address>`. The postbox makes a random `state`, keeps it in memory for 10 minutes and for one use, and sets a matching random value in an `HttpOnly`, `SameSite=Lax` cookie on `/auth/callback`. It then sends the popup to GitHub's authorize page.
2. GitHub sends the popup back to `/auth/callback`. The postbox checks that the state is known, unused, not expired and matches the cookie. A forged callback carries no cookie, so it fails. It trades the code for a token, reads `login`, `id` and `created_at` from `GET /user`, and drops the token. The token is never stored or logged.
3. It signs a pass: an HMAC over `{ login, id, created_at, exp }`, valid 8 hours, keyed from the secret file with its own label. The callback page posts the pass with `postMessage` to the exact wiki address that started the sign-in, and closes. The editor accepts it only from the postbox's address and keeps it in `sessionStorage`. If no pass arrives within 60 seconds, the editor says "Sign-in didn't finish. Close the GitHub window and try again, or send without pictures."
4. `/send` checks the pass's signature and expiry. A bad or expired pass simply counts as anonymous.

`/auth/start`, `/auth/callback` and `/challenge` are limited per address, and the waiting sign-ins, used challenges and counters each have a size cap; when one is full the postbox answers 503 "The postbox is busy" instead of growing.

The callback page has `Content-Security-Policy: default-src 'none'; script-src 'nonce-…'; frame-ancestors 'none'` and `X-Frame-Options: DENY`, so it cannot be framed. The popup only works while it keeps its link to the editor (`window.opener`): the wiki must not send a `Cross-Origin-Opener-Policy` header, and GitHub's own pages must not cut that link either. GitHub Pages sends no such header. If GitHub ever does, the popup stays open and the editor shows the message above; send a test sign-in after setting it up.

## Review

`/review/<id>` only opens for the owner: the GitHub account whose numeric id is `POSTBOX_OWNER_ID` and whose login is `POSTBOX_OWNER`. Without that it shows **Sign in with GitHub**, which signs in on the postbox itself and keeps a review key in an `HttpOnly` cookie limited to `/review/`. The review key is signed with a different label from the senders' pass, so a sender pass is never accepted there.

The page shows each picture, its size and dimensions, the sender and the pull request, with **Approve all** and **Reject all**. Both buttons post a token derived from the review key and the submission, and the postbox also refuses a post from another site.

- **Approve** commits the pictures onto the pull request's branch, comments "Pictures approved." and deletes the held folder.
- **Reject** comments, closes the pull request, deletes its branch and deletes the held folder.

Pictures on the review page are served only to the owner, with their type from their own bytes, `Content-Security-Policy: default-src 'none'`, `nosniff` and `Content-Disposition: inline`.

Every hour the postbox cleans up. A submission whose pull request was closed has its folder deleted, with no further comment. One older than 14 days has its pull request closed with a note, its branch deleted (a branch that is already gone is fine) and its folder deleted. At start the postbox removes half-written folders.

## Please check

The pull request body lists things worth a look, at most 20, then "And N more". Nothing is refused for them, and anything already in `main`'s version of the page is left out:

- links to sites outside the list of known sites;
- link text that looks like an address but goes to a different site;
- punycode or mixed-script site names;
- invisible zero-width and direction-control characters;
- code containing a download piped into a shell (`curl … | sh`, `wget … | sudo bash`), `rm -rf`, `sudo`, `base64 -d`, `chmod +x`, or an address on an unknown site;
- a code line over 1000 characters (too long to check), and code beyond the first 50 code blocks.

## Settings

Only these come from the environment. `setup.sh` writes the ones that vary into `/srv/wiki-postbox/postbox.env`; `compose.yaml` sets the rest.

| Variable | What it is |
|---|---|
| `POSTBOX_ORIGINS` | sites allowed to send and to receive a pass, comma-separated |
| `POSTBOX_OWNER` | the GitHub login allowed to approve pictures |
| `POSTBOX_OWNER_ID` | that account's numeric id. `setup.sh` takes it from the App; by hand: `gh api users/liixini --jq .id` |
| `POSTBOX_PAUSED` | `1` closes the postbox: every send answers "The postbox is closed for now" and the editor offers the copy-and-paste flow |
| `POSTBOX_REVIEWER` | the name senders are told reviews their change, default "the wiki team" |
| `POSTBOX_REPO`, `POSTBOX_APP_ID` | the wiki repository and the postbox App |
| `POSTBOX_CLIENT_ID` | the sign-in App's client id |
| `POSTBOX_KEY_FILE`, `POSTBOX_CLIENT_SECRET_FILE`, `POSTBOX_SECRET_FILE` | the postbox App's private key, the sign-in App's client secret, and 32 or more random characters that sign challenges, passes, review keys and sender markers, each with its own label |
| `POSTBOX_PUBLIC_URL`, `POSTBOX_HOLD_DIR`, `POSTBOX_PORT`, `POSTBOX_TRUSTED_PROXY` | the postbox's own address, the held-picture folder, the port, and the proxy subnet whose `X-Forwarded-For` is believed |
| `POSTBOX_API`, `POSTBOX_OAUTH` | GitHub's API and sign-in addresses; only the tests change them |

## Limits

These are named constants in `config.mjs`. Change them there.

| Limit | Value |
|---|---|
| proof-of-work difficulty | 18 zero bits |
| request size | 1.5 MB: the pictures twice (page and base) plus 512 KB |
| page text | 64 KB, not counting pictures (`PAGE_TEXT_LIMIT` in `site/wikitext.js`) |
| sends per address | 10 an hour, IPv6 per /64 |
| sends per GitHub account | 10 an hour, 30 a day |
| sends for everyone | 200 pull requests and 100 MB of page text a day |
| open postbox pull requests | 30 in all, 3 per sender |
| pictures waiting | 50 submissions, 200 MB, 14 days |
| sign-in starts and callbacks per address | 30 an hour |
| challenges per address | 60 an hour |
| waiting sign-ins, used challenges, counter entries | 1000, 10,000, 10,000 |
| title, new file name, Please check lines | 120 characters, 80 characters, 20 lines |
| GitHub call timeout | 10 seconds |
| pass and review key | 8 hours |

The known sites are github.com, githubusercontent.com, youtube.com, youtu.be, youtube-nocookie.com, discord.gg, discord.com, steamcommunity.com, store.steampowered.com, wallpaperengine.io, wiki.liixini.com and liixini.com, with their subdomains (`LINK_HOSTS` in `rules.mjs`).

At 18 bits a send needs about 260,000 hashes on average. Desktop Chrome does about 290,000 a second, so a laptop should take 1 to 3 seconds. It is luck: about one send in twenty takes three times the average.

## Set it up

GitHub, DNS and the Caddy route are done by hand. `setup.sh` does the rest on the services VM. It needs `curl`, `jq`, `openssl` and `docker`.

### 1. Create the GitHub App

`app-manifest.json` holds the App: contents write, pull requests write, metadata read, no events, no webhook, no sign-in and private. In a checkout of this repository:

```sh
postbox/setup.sh form
```

Open the `create-app.html` it writes while signed in to GitHub as `liixini`, press the button, then **Create GitHub App for liixini**. GitHub opens `https://wiki.liixini.com/?code=CODE`. Within an hour, on the services VM:

```sh
sudo postbox/setup.sh CODE
```

It swaps the code for the App's key and client secret, generates the challenge secret, creates `/srv/wiki-postbox/secrets` (mode 0500, files 0400) and `/srv/wiki-postbox/holds` (0700), both owned by user 1000 (`node` in the container), creates the docker network `wiki-postbox`, writes `/srv/wiki-postbox/postbox.env` (App id, client id, owner login and numeric id from the App, the network's subnet as the trusted proxy) and starts the container. It refuses to run twice over an existing key.

### 1b. Create the sign-in OAuth App

On GitHub, signed in as `liixini`: **Settings › Developer settings › OAuth Apps › New OAuth App**.

| Field | Value |
|---|---|
| Application name | Skwd wiki sign-in |
| Homepage URL | `https://wiki.liixini.com/` |
| Application description | Tells the Skwd-wall wiki who you are when you send a change from its editor. |
| Authorization callback URL | `https://postbox.wiki.liixini.com/auth/callback` |
| Enable Device Flow | off |

Press **Register application**, then **Generate a new client secret**. On the services VM:

```sh
sudo postbox/setup.sh signin CLIENT_ID
```

It checks `secrets/client-secret` and the `POSTBOX_CLIENT_ID` line first, then asks for the client secret without showing it. It copies the postbox App's client secret to `secrets/postbox-client-secret`, writes the sign-in App's secret to `secrets/client-secret`, sets `POSTBOX_CLIENT_ID` in `postbox.env` and restarts the container. If you mistyped the id or the secret, run it again: it keeps the first copy of the postbox App's secret.

A postbox set up before the sign-in App existed signed people in with the postbox App itself, so GitHub's sign-in page said it could act on their behalf. After this step:

1. Sign in from a second account that has never used the sign-in App and check what GitHub's page asks for. GitHub shows that page only on an account's first sign-in. Then open a review link and sign in as `liixini`. If either goes wrong, go back now, as root: `chmod 0700 secrets`, move `secrets/postbox-client-secret` over `secrets/client-secret`, `chmod 0500 secrets`, put the postbox App's client id back in `postbox.env` and restart the container.
2. Once sign-in works, delete `secrets/postbox-client-secret`.
3. In the postbox App's settings, remove the callback URL, revoke its client secret and make the App private. Going back after this needs a new client secret from those settings.

People who signed in with the postbox App before keep that grant on GitHub until they revoke it under **Settings › Applications**. The postbox never kept their tokens, so the grant does nothing.

### 2. Install it on the wiki only

On GitHub: **Settings › Developer settings › GitHub Apps › Skwd wiki postbox › Install App › liixini**, pick **Only select repositories** and choose `wiki`.

### 3. Branch rulesets

In the repository, **Settings › Rules › Rulesets**, add two branch rulesets with no bypass for the App:

- **main**: target `main`; require a pull request and the **Validate site** status check; block force pushes and deletion. A stolen App key then cannot write `main`, and a pull request whose pictures wait cannot be merged.
- **Postbox branches only**: target all branches, exclude `wiki/**`; turn on **Restrict creations**, **Restrict updates** and **Restrict deletions**, and add yourself as a bypass actor. The App can then create, move and delete only `wiki/` branches. GitHub rulesets allow this on public repositories and on paid plans; if yours does not, the postbox's own code is the only guard for other branches.

### 4. DNS

Add an `A` record (and `AAAA` if the server has IPv6) for `postbox.wiki.liixini.com` pointing at the server, like the other services.

### 5. Caddy

Attach Caddy to the postbox network once:

```sh
docker network connect wiki-postbox CADDY_CONTAINER
```

Then add the route:

```
postbox.wiki.liixini.com {
	request_body {
		max_size 2MB
	}
	log_skip /auth/callback*
	reverse_proxy wiki-postbox:8080
}
```

`log_skip` keeps the single-use GitHub sign-in code out of Caddy's access log (on Caddy before 2.8 it is `skip_log`). Do not add a `Cross-Origin-Opener-Policy` header here or on the wiki: the sign-in popup needs its link back to the editor. Reload Caddy, then check it answers:

```sh
curl https://postbox.wiki.liixini.com/health
```

### 6. Turn it on

Add this line to `site.txt` and merge it:

```
postbox: https://postbox.wiki.liixini.com
```

If you want a contact line in the footer of every page, editor included, add `contact: wiki@example.com` (an email address, an `https://` address or plain text) too.

The editor then shows **Send**, **Sign in with GitHub** and the name field, and sends through the postbox. Send a test edit and close its pull request. Then sign in from a second account, check that GitHub's page asks only for public data, send a picture, approve it from the review link and check the pull request turns green.

The container runs with a read-only root, no capabilities, no new privileges, 64 processes, 256 MB of memory and one CPU, and no published port. `compose.yaml` builds from `node:24-alpine` by tag; pin it by digest (`docker pull node:24-alpine`, then `docker image inspect node:24-alpine --format '{{index .RepoDigests 0}}'`) if you want rebuilds to be repeatable.

## Pausing

Add `POSTBOX_PAUSED=1` to `/srv/wiki-postbox/postbox.env` and run `docker compose --env-file /srv/wiki-postbox/postbox.env -f postbox/compose.yaml up -d`. Every send then answers "The postbox is closed for now", and the editor offers the copy-and-paste flow. Remove the line and run it again to reopen.

## If illegal material arrives

- Do not approve it, and do not delete the held folder.
- Pause the postbox.
- Copy the folder (`/srv/wiki-postbox/holds/<id>`) to offline storage.
- Report it to the police or to your national hotline. In the US that is NCMEC.
- Consider legal advice.

## Logs

`docker logs wiki-postbox` shows one line per event:

- `send: pr #12, edit, 1 pictures held, 2 flags, 2048 bytes` for each pull request;
- `send: 400` and the like for every answer to a send, with `, signed in` for signed-in senders;
- `auth: signed in` for each sign-in, without the login;
- `review: approved #12, 1 pictures` and `review: closed #12`;
- `github: 502 on POST /repos/liixini/wiki/git/trees` when GitHub fails.

## Tests

`npm test` in the repository root runs the postbox against a fake GitHub (`test/fake/github.mjs`), sign-in included, with no network and no real App.
