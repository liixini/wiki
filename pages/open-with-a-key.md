---
title: Open it with a key
section: Getting started
short: Give skwd-wall-v2 a keyboard shortcut in your desktop's settings.
door: How do I…
ask: Open it with a key
words: key keybind shortcut hotkey bind open launch
order: 4
---

:::desktop Niri
Add this inside `binds` in `~/.config/niri/config.kdl`:

```
Mod+T hotkey-overlay-title="Skwd-wall" { spawn "skwd-wall-v2"; }
```
:::

:::desktop Hyprland
Add this to your Hyprland settings file:

```
hl.bind("SUPER + W", hl.dsp.exec_cmd("skwd-wall-v2"))
```
:::

:::desktop KDE Plasma
Add a shortcut in Plasma's shortcut settings that runs `skwd-wall-v2`.
:::

:::desktop Sway, COSMIC, Mango, labwc
Add a shortcut in your desktop's settings that runs `skwd-wall-v2`.
:::
