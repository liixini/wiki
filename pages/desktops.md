---
title: Does it work on my desktop?
section: Getting started
short: Almost certainly. Only GNOME and Cinnamon don't work yet, and KDE Plasma needs one package.
door: Something's wrong
ask: Does it work on my desktop?
words: desktop compositor works support niri hyprland plasma kde sway cosmic mango labwc gnome cinnamon mint
order: 3
---

## At a glance

| Desktop | Does it work? | What you need |
| --- | --- | --- |
| Niri | Yes | Nothing extra |
| Hyprland | Yes | Nothing extra |
| KDE Plasma | Yes | One extra package |
| Sway, COSMIC, Mango, labwc | Yes | Nothing extra |
| GNOME, Cinnamon | Not yet | No way to use it yet |

Not sure which desktop you have? It is usually the name you picked on the login screen.

## Set it up

:::desktop Niri
- Add this line inside `binds` in `~/.config/niri/config.kdl`, then press **Mod** and **T**:

```
Mod+T hotkey-overlay-title="Skwd-wall" { spawn "skwd-wall-v2"; }
```

- To show your wallpaper in the overview too, open **Settings › Wallpapers › Niri overview** and turn it on.
:::

:::desktop Hyprland
- Add this line to your Hyprland settings file, then press **Super** and **W**:

```
hl.bind("SUPER + W", hl.dsp.exec_cmd("skwd-wall-v2"))
```
:::

:::::desktop KDE Plasma
Install the plugin. Paste the line for your Linux version into the Terminal app.

:::linux Arch, CachyOS, Manjaro
```
yay -S skwd-paper-plasma
```
:::

:::linux Fedora, Nobara
```
sudo dnf install skwd-paper-plasma
```
:::

:::linux Bazzite
The plugin is already in the Bazzite install line.
:::

::::linux Nix
:::tab Imperative
```
nix profile install github:liixini/skwd-wall/nix#skwd-paper-plasma
```
:::

:::tab Declarative
Add this to your `configuration.nix`, then rebuild your system. It builds on the Declarative setup from [Installation](../installation/), with `pkgs` added to the first line:

```
{ inputs, pkgs, ... }: {
  services.skwd-deck.extraPackages = [ inputs.skwd-wall.packages.${pkgs.stdenv.hostPlatform.system}.skwd-paper-plasma ];
}
```
:::
::::

Then open Skwd-wall from the app menu, or give it a key in Plasma's shortcut settings.
:::::

:::desktop Sway, COSMIC, Mango, labwc
- Nothing to set up. Open Skwd-wall from the app menu.
- To use a key, add a shortcut in your desktop's settings that runs `skwd-wall-v2`.
:::

## Not working yet

- GNOME and Cinnamon.
- A different wallpaper per workspace can only be set in the settings file for now.
