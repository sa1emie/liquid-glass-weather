# Liquid Glass Weather

A weather widget for [Übersicht](https://tracesof.net/uebersicht/) on macOS. The card is drawn as
actual glass: a WebGL shader refracts your desktop wallpaper the way Apple's Control Center does,
instead of the usual flat translucent rectangle. Click it and a full forecast panel slides open.

This is the first of a few desktop experiments with Liquid Glass. It ships with the weather widget
and the small WebGL renderer that does the glass, which any other widget can reuse.

![Liquid Glass weather card](docs/showcase.png)

---

## Install

**1. Install Übersicht.** It's the free app that runs desktop widgets on macOS.
[Download it here](https://tracesof.net/uebersicht/), drag it to Applications, and open it. A small
thermometer icon appears in your menu bar.

**2. Install the two helper tools.** This widget needs `jq` (reads the weather data) and
`CoreLocationCLI` (tells it where you are). Both come from [Homebrew](https://brew.sh), the standard
package installer for macOS.

If you don't have Homebrew yet, install it first by following the one-line instruction on
[brew.sh](https://brew.sh). It's the official installer and takes a few minutes. Then open Terminal
and run:

```bash
brew install jq corelocationcli
```

(If you'd rather not install Homebrew, there's no supported alternative for `CoreLocationCLI`, so this
widget isn't a good fit. The [renderer](https://github.com/sa1emie/liquid-glass-ubersicht) has no such
requirement.)

**3. Turn on Location Services** so the widget knows where you are:
System Settings → Privacy & Security → Location Services. Make sure it's on, and allow it for
Terminal when macOS asks.

**4. Download this project.** Click the green **Code** button at the top of this page, then
**Download ZIP**, and double-click to unzip.

**5. Copy the widgets in.** Click the Übersicht menu bar icon and choose **Open Widgets Folder**, then
drag both `glass.widget` and `weather.widget` from the unzipped download into that Finder window.

**6. Reload.** Übersicht menu bar icon → **Refresh All Widgets**.

The weather card appears at the top right. Click it for the full forecast, and press Esc or click
outside to close.

<details>
<summary>Prefer the terminal?</summary>

```bash
git clone https://github.com/sa1emie/liquid-glass-weather.git
cd liquid-glass-weather
cp -R glass.widget weather.widget "$HOME/Library/Application Support/Übersicht/widgets/"
```

</details>

**Optional:** the Xcode Command Line Tools provide `swift`, used only to pull the dark frame out of
Apple's built-in dynamic wallpapers. Everything works without it (`xcode-select --install`).

---

## Making the glass match your wallpaper

Übersicht can't see the live desktop, so the glass refracts a **snapshot of your wallpaper**
(`glass.widget/bg.jpg`) instead, lined up with wherever each card sits. `glass.widget` detects your
current wallpaper and builds that snapshot on its own the first time it runs, and refreshes it when
you change wallpapers.

If it can't work out which wallpaper you're using, it falls back to a dark backdrop bundled with the
widget, so the glass still looks like glass. It just isn't refracting your wallpaper yet.

To point it at your own image, create a file called `wallpaper.path` inside
`glass.widget/` containing one line with the full path to any image:

```
/Users/you/Pictures/my-wallpaper.jpg
```

To get that path quickly: right-click the image in Finder, hold <kbd>Option</kbd>, and choose
**Copy _(filename)_ as Pathname**.

The full writeup, including which wallpapers look best, lives in the
[renderer repo](https://github.com/sa1emie/liquid-glass-ubersicht#make-it-match-your-wallpaper).

---

## Troubleshooting

**The glass doesn't match my wallpaper.**
Detection fell back to the bundled backdrop. Set `wallpaper.path` as described above and refresh.

**The card looks like a flat, dark rectangle with no refraction at all.**
No snapshot got built, not even the fallback. Run this to see why (Übersicht never shows you this
output, so running it by hand is the only way to see it):

```bash
bash "$HOME/Library/Application Support/Übersicht/widgets/glass.widget/fetch.sh"
```

**It says loading, or shows the wrong city.**
That's Location Services. Confirm it's enabled and allowed for Terminal, then refresh. The widget
falls back to your last known location when it can't get a fresh fix.

**Nothing appears at all.**
Confirm both widget folders are in the folder that **Open Widgets Folder** opens, and that `jq` and
`corelocationcli` installed cleanly (`brew list jq corelocationcli`).

---

## What's inside

| Widget | Role |
|---|---|
| `glass.widget` | One shared WebGL renderer. Draws the glass under every registered card in a single GL context, and prepares `bg.jpg` (the wallpaper snapshot). |
| `weather.widget` | The weather card plus a click-to-open forecast panel. Pure DOM: it registers the card and the expand panel with the shared renderer and owns no WebGL itself. |

A widget opts in by pushing `{ getEl, radius }` onto `window.__glassRects` (and onto
`window.__glassModalRects` for an expand panel). Adding glass to another widget is a few lines.

## Data

- **Forecast:** US National Weather Service (`api.weather.gov`). Free, no API key.
- **Location:** `CoreLocationCLI`, with the last known location as a fallback.
- **City name:** reverse-geocoded through OpenStreetMap Nominatim.

## Why WebGL instead of CSS

Search "liquid glass on the web" and you mostly get SVG displacement filters run through
`backdrop-filter`. That trick is Chromium-only. Übersicht renders in WebKit, where those filters
quietly degrade to a plain blur and never touch the desktop behind them. So the refraction here is a
WebGL fragment shader, which WebKit actually runs:

- A signed-distance rounded rectangle, so edges stay sharp and anti-aliased at Retina resolution.
- Refraction concentrated at the rim. The middle of the card stays clear; only the edge bends the
  wallpaper, like a real bevel.
- A bit of chromatic aberration on that edge for the color fringe Liquid Glass has.
- A specular rim, a soft highlight along the top, and a drop shadow so the card reads as glass and
  looks like it's floating.

## License

MIT
