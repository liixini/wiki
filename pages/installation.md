---
title: Installation
section: Getting started
short: Install Skwd-wall for your Linux version, then turn on its wallpaper service.
door: How do I…
ask: Install Skwd-wall
words: install setup download get arch cachyos manjaro fedora nobara nix bazzite copr aur yay dnf package
order: 1
---

## Install the packages

Open the **Terminal** app, paste the line for your Linux version and press Enter. It may ask for your password.

:::linux Arch, CachyOS, Manjaro
```
yay -S skwd-wall-v2-bin skwd-lens-bin
```
:::

:::linux Fedora, Nobara
First turn on the package source:

```
sudo dnf install dnf-plugins-core
sudo dnf copr enable piixini/skwd-wall-v2
```

Then install:

```
sudo dnf install skwd-wall-v2 skwd-lens
```
:::

:::linux Bazzite
```
sudo dnf5 copr enable piixini/skwd-wall-v2 && sudo rpm-ostree install skwd-wall-v2 skwd-deck skwd-paper skwd-lens skwd-lens-model skwd-paper-plasma
```

Restart the computer afterwards.
:::

:::linux Nix
```
nix profile install github:liixini/skwd-wall/nix#default
```
:::

## Start the wallpaper service

This keeps your wallpaper after a restart.

```
systemctl --user daemon-reload
systemctl --user enable --now skwd-walld.service
```

> Using KDE Plasma? It needs one more package. [Does it work on my desktop?](../desktops/) has the line.
