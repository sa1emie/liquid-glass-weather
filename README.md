# Liquid Glass Weather

A weather widget for [Übersicht](https://tracesof.net/uebersicht/) on macOS. The card is drawn as
actual glass: a WebGL shader refracts your desktop wallpaper the way Apple's Control Center does,
instead of the usual flat translucent rectangle. Click it and a full forecast panel slides open.

This is the first of a few desktop experiments with Liquid Glass. It ships with the weather widget
and the small WebGL renderer that does the glass, which any other widget can reuse.

![Liquid Glass weather card](docs/showcase.png)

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

Übersicht can't read the live desktop, so the shader reads the wallpaper file instead.
`glass.widget` pulls the dark-appearance frame out of your current macOS wallpaper with ImageIO, and
the shader maps it to wherever each card sits on screen so the glass lines up with what's behind it.

## What's inside

| Widget | Role |
|---|---|
| `glass.widget` | One shared WebGL renderer. Draws the glass under every registered card in a single GL context, and prepares `bg.jpg` (the wallpaper texture). |
| `weather.widget` | The weather card plus a click-to-open forecast panel. Pure DOM — it registers the card and the expand panel with the shared renderer and owns no WebGL itself. |

A widget opts in by pushing `{ getEl, radius }` onto `window.__glassRects` (and onto
`window.__glassModalRects` for an expand panel). Adding glass to another widget is a few lines.

## Data

- **Forecast:** US National Weather Service (`api.weather.gov`). Free, no API key.
- **Location:** `CoreLocationCLI`, with the last known location as a fallback.
- **City name:** reverse-geocoded through OpenStreetMap Nominatim.

## Requirements

- macOS + [Übersicht](https://tracesof.net/uebersicht/)
- [`jq`](https://jqlang.github.io/jq/) (`brew install jq`)
- [`CoreLocationCLI`](https://github.com/fulldecent/corelocationcli) (`brew install corelocationcli`), then turn on Location Services
- Xcode Command Line Tools for `swift`, which extracts the wallpaper frame (`xcode-select --install`)

## Install

```bash
WIDGETS="$HOME/Library/Application Support/Übersicht/widgets"
cp -R glass.widget weather.widget "$WIDGETS/"
```

Reload Übersicht. `glass.widget` builds the wallpaper texture on first run and the weather card shows
up top-right. Click it for the forecast (Esc or click outside to close).

On a static or third-party wallpaper? Put a `wallpaper.path` file in `glass.widget/` with an absolute
path to any image and the glass will refract that one.

## License

MIT
