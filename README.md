# Skwd-wall wiki

The manual for Skwd-wall version 2. Every page is one Markdown file in `pages/`.

## Add or change a page

You can do all of this on the GitHub website; nothing needs installing.

- To change a page, press **Edit this page** at the bottom of it.
- To add a page, open the `pages` folder on GitHub, press **Add file › Create new file**, and paste in the contents of `pages/_template.md`. Name the file in lowercase words joined by dashes, such as `my-new-page.md`; the name becomes the address `/my-new-page/`.

Fill in the header lines at the top. `title`, `section` and `short` are required; the template explains the rest. Write the page below the header in plain Markdown, then propose the change as a pull request.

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

## Publishing

`.github/workflows/site.yml` builds every pull request and publishes `main` to GitHub Pages. In the repository settings, set **Pages › Source** to **GitHub Actions** once, and protect `main` so changes arrive through reviewed pull requests. The "Edit this page" links and the address of the not-found page come from the repository's name automatically; set `edit:` or `base:` in `site.txt` only to override them, for example for a custom domain.
