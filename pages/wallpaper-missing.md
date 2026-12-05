---
title: The wallpaper does not show
section: Help
short: On KDE Plasma, install the plugin first. Otherwise check that the wallpaper service is running.
door: Something's wrong
ask: The wallpaper does not show
words: black screen blank missing not showing nothing broken
order: 1
---

- Using KDE Plasma? Install the plugin from [Does it work on my desktop?](../desktops/).
- Check the wallpaper service. It should say "active (running)":

```
systemctl --user status skwd-walld.service
```
