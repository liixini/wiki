# Skwd-wall wiki

The manual for Skwd-wall version 2. Every page is one Markdown file in `pages/`.

## Add or change a page

Nothing needs installing, and you need no account until you send your change.

- To change a page, press **Edit this page** at the bottom of it. To add one, press **Write a new page** on the home page.
- The wiki's editor opens: fields for the title and the other header lines, the page's text below them, and on the right the page exactly as it will look, updating as you type. The other tabs show where the page sits in the sidebar and how it shows in search. Mistakes and tidying suggestions are listed beside the preview in plain words. Common misspellings in the page and its header fields show there too, with the right word on a button; they never stop you sending.
- When it looks right, press **Send**. You can type a name for the thanks, or leave it empty. After a quick check that you are not a spam robot, the wiki's postbox turns your page into a pull request and the editor links it. You need no GitHub account for text and links to known sites. Signing in is optional. For pictures and links to other sites, press **Sign in with GitHub** first; your change then carries your GitHub name. The sign-in asks GitHub only for public data: the wiki only sees your public GitHub profile and cannot change anything in your account. See `postbox/README.md`.
- If the wiki has no postbox, or it does not answer, the button says **Send to GitHub** (or the editor offers **Send it through GitHub instead**). Your page is copied and GitHub opens on the right file. The editor lists every step to do there: sign in or create a free account, fork the wiki if GitHub asks, paste your page (for an edit, select everything first), press **Commit changes…** and **Propose changes**, and finish with **Create pull request**. Nothing reaches the team until that last press. **Copy my page again** copies it once more if GitHub lost it.

Each page starts with header lines. `title`, `section` and `short` are required; `pages/_template.md` explains the rest. Below the header is plain Markdown.

Steps that differ go in blocks: `:::desktop Niri` or `:::linux Fedora` for each desktop or Linux version, and `:::tab Imperative` for each way of doing the same thing, each closed by a `:::` line. Readers see the first tab until they pick another, and the pick is remembered on every page with the same tabs. A block inside another block needs fewer colons than the outer one, so tabs inside a linux block inside a desktop block are written `:::tab`, `::::linux` and `:::::desktop`. The editor's **Split into tabs** and **Tabs** buttons write this for you.

Every pull request is built automatically. If something is wrong, the build names the file and line and says what to change. Merged pages go live on their own.

## Pictures and videos

- **Add a picture** with the **Picture** button in the editor, or drag a picture onto the text, or paste one. The editor makes it smaller for the web, removes camera and location details, and asks for a short description that readers who cannot see the picture hear instead. Your text shows a short line like `![The picker](picture:1)`; the picture itself travels inside the page, so your change stays one pull request. Delete that line to remove the picture.
- **Add a video** with the **Video** button and a YouTube link, or paste the link on a line of its own with an empty line above and below. `[A caption](link)` alone on a line gives the video a caption. Readers see a play button, and nothing loads from YouTube until they press it.
- **Limits:** each picture at most 200 KB, at most 8 pictures and 384 KB of pictures per page. PNG, JPEG, GIF and WebP only. Browsers that cannot make WebP pictures, like Safari, make JPEG ones instead. Moving GIF and WebP pictures are kept as they are, so they must already be under 200 KB. YouTube links must point to one video: `youtube.com/watch?v=`, `youtu.be/`, `youtube.com/shorts/` or `youtube-nocookie.com/embed/`.
- The build turns each picture into a file in `media/` named after its content. `pages/media/` is the maintainer path: put picture files there by hand and use them as `![Description](../media/name.png)`. Each file there follows the same 200 KB limit, and the build removes camera and location details from WebP files.
- Pages sent through the postbox arrive the other way round: the page links each picture as `../media/name.webp`, and the picture waits on the postbox until the wiki's owner approves it. Approving adds the file to `pages/media/` on the pull request. Until then the pull request's build fails, because the build refuses a link to a picture file that is not there.
- Each picture is stored twice in the published site: inside `source/*.md`, so the editor can open the page again, and as the file in `media/`. Every edit to a page with pictures adds that page's whole text, pictures included, to git history again, so keep pictures small.
- The limits are set conservatively because GitHub does not document how large a file its web editor handles.
- On a pull request, the Site workflow lists each page's pictures in the run's summary. Download the `wiki-preview` artifact and open `media/` to see them. Run `npm run build && npm run pictures` to print the same table on your computer.

## Sections and home doors

The sections in the sidebar and the three questions on the home page are listed in `site.txt`. Add a section there before using it in a page.
Edit the text above the door cards in `pages/index.md`. It uses the normal Markdown builder, so it can include headings, lists, tabs, pictures, videos and links. The `title` and `short` fields become the homepage heading and subtitle text.

## Preview on your computer

You need Node.js. Then run:

```
npm ci
npm start
```

and open <http://localhost:1414>.

The misspellings come from [typos](https://github.com/crate-ci/typos) (MIT licence, `typos/LICENSE-MIT`): `typos/words.csv` is its `crates/typos-dict/assets/words.csv` from v1.52.2, unchanged. To update it, replace that file with the same file from a newer release.

`npm test` checks the editor's text handling, including that every page in `pages/` survives the editor unchanged.

## Publishing

`.github/workflows/site.yml` builds every pull request and publishes `main` to GitHub Pages. In the repository settings, set **Pages › Source** to **GitHub Actions** once, and protect `main` so changes arrive through reviewed pull requests. `site.txt` names the repository (`repo:`) that **Send to GitHub** opens, and `base:` is the address the site lives at (`/` on wiki.liixini.com). `postbox:` is the address of the postbox that sends pages as pull requests, like `https://postbox.wiki.liixini.com`; without it the editor uses the copy-and-paste flow. `contact:` is optional: when set, every page's footer says "Questions or takedown requests:" followed by it.
