# Skwd-wall wiki

The manual for Skwd-wall version 2. Every page is one Markdown file in `pages/`.

## Add or change a page

Nothing needs installing, and you need no account until you send your change.

- To change a page, press **Edit this page** at the bottom of it. To add one, press **Write a new page** on the home page.
- The wiki's editor opens: fields for the title and the other header lines, the page's text below them, and on the right the page exactly as it will look, updating as you type. The other tabs show where the page sits in the sidebar and how it shows in search. Mistakes and tidying suggestions are listed beside the preview in plain words.
- When it looks right, press **Send to GitHub**. GitHub opens; sign in or create a free account, then press **Commit changes…**, **Propose changes** and **Create pull request**. For an edit, your text is already copied: select everything in GitHub's editor and paste over it.

Each page starts with header lines. `title`, `section` and `short` are required; `pages/_template.md` explains the rest. Below the header is plain Markdown.

Every pull request is built automatically. If something is wrong, the build names the file and line and says what to change. Merged pages go live on their own.

## Sections and home doors

The sections in the sidebar and the three questions on the home page are listed in `site.txt`. Add a section there before using it in a page.

## Preview on your computer

You need Node.js. Then run:

```
npm ci
npm start
```

and open <http://localhost:1414>.

`npm test` checks the editor's text handling, including that every page in `pages/` survives the editor unchanged.

## Publishing

`.github/workflows/site.yml` builds every pull request and publishes `main` to GitHub Pages. In the repository settings, set **Pages › Source** to **GitHub Actions** once, and protect `main` so changes arrive through reviewed pull requests. `site.txt` names the repository (`repo:`) that **Send to GitHub** opens, and `base:` is the address the site lives at (`/` on wiki.liixini.com).
