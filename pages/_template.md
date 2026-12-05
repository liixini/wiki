---
title: The page title, as a reader would search for it
section: Getting started
short: One or two sentences that answer the question on their own.
door: How do I…
ask: The question as a reader would ask it on the home page
words: what people type when they have this problem, like black screen or won't open
order: 5
---

Change the lines above, then replace this text with your page. In the wiki's editor, the preview beside you shows exactly how it will look, and any mistakes are listed there.

Only `title`, `section` and `short` are required. `section` must be one of the sections listed in `site.txt`, and so must `door`. Leave out `door` and `ask` if the page should not appear on the home page. `order` sorts pages within a section; lower comes first.

## A heading

Write normal Markdown below the header. Lists show as steps:

- Open Skwd-wall from your app menu.
- Press **Settings**.

A command in a code block gets a Copy button:

```
yay -S skwd-wall-v2-bin
```

Steps that differ per desktop go in desktop blocks, and steps that differ per Linux version go in linux blocks. Readers pick once and see only their steps, on every page:

:::desktop Niri
- Steps for Niri.
:::

:::desktop KDE Plasma
- Steps for KDE Plasma.
:::

:::linux Fedora, Nobara
- Steps for Fedora.
:::

A block inside another block needs fewer colons than the outer one: write the outer one as `::::desktop KDE Plasma` and close it with `::::`, and keep `:::` for the block inside. The build tells you if this is wrong.

When there is more than one way to do the same thing, put each way in a tab block: `:::tab Imperative`, its steps, and a `:::` line. Readers see the first tab until they pick another, and the wiki remembers their pick. Tabs usually sit inside a desktop or linux block, so the colons grow outwards: `:::tab` inside `::::linux Nix` inside `:::::desktop KDE Plasma`. The editor's **Split into tabs** button does this for you.

In `section:` and `door:`, three dots and a straight apostrophe are fine; they match "…" and "’" in `site.txt`.

> A line starting with > becomes a note.
