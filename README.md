<div align="center">

<img src="icons/icon512.png" alt="Time Travel Mode icon" width="120" height="120">

# Time Travel Mode

### See any website the way it would have looked in 1984, 1996, 2005, or 2084.

A Chrome extension that restyles the page you're on in the design language of another era, with marquees, hit counters, guestbooks, glitter and dial-up image loading included.

<br>

![Manifest V3](https://img.shields.io/badge/Manifest-V3-6d5dfc?style=for-the-badge)
![Eras](https://img.shields.io/badge/Eras-8-ff3cac?style=for-the-badge)
![License: MIT](https://img.shields.io/badge/License-MIT-39ff6a?style=for-the-badge&labelColor=222)

<br>

<img src="docs/eras.jpg" alt="The same page in eight eras: 1984, 1989, 1996, 1999, 2005, 2007, 2010 and 2084" width="900">

<sub>The same page, eight times. Left to right, top to bottom: 1984 · 1989 · 1996 · 1999 · 2005 · 2007 · 2010 · 2084</sub>

</div>

<br>

## What is it?

Pick a year, press **Travel**, and the site you're looking at is rebuilt in that era's style: fonts, colours, buttons, borders, scrollbars, even the little widgets that used to live in the corners of every page. Press **Back to today** and everything returns to normal.

Nothing is sent anywhere and nothing is permanent. It only changes how the page *looks* in your own browser.

<div align="center">
<img src="docs/popup.png" alt="The Time Travel popup with a timeline from 1980 to today and eight era buttons" width="300">
</div>

## The eras

| | Era | What you get |
| :-: | --- | --- |
| <img src="docs/era-1984.jpg" width="220"> | **1984** · Green terminal | Phosphor-green monospace on black, DOS double-line boxes, `C:\>` prompts, `[ buttons ]`, a status line and a blinking cursor |
| <img src="docs/era-1989.jpg" width="220"> | **1989** · 8-bit arcade | Pixel sunset and twinkling sky, outlined type, RPG dialog boxes, a score that climbs as you click and scroll, INSERT COIN |
| <img src="docs/era-1996.jpg" width="220"> | **1996** · Starfield homepage | Comic Sans on twinkling stars, everything centred, rainbow headlines, ridged frames, blinking **NEW!** stickers, 88×31 badges, a webring, a construction sign |
| <img src="docs/era-1999.jpg" width="220"> | **1999** · Beige box desktop | The page becomes an Internet Explorer window, with bevelled buttons, a teal desktop and a Start-menu taskbar with a clock |
| <img src="docs/era-2005.jpg" width="220"> | **2005** · Web 2.0 beta | Glossy gel buttons, reflections, lime and orange, rounded cards, a BETA ribbon and a spinning starburst |
| <img src="docs/era-2007.jpg" width="220"> | **2007** · Glitter profile | Black and hot pink, glitter text, pink "profile box" title bars, a mood box and a tiny music player |
| <img src="docs/era-2010.jpg" width="220"> | **2010** · Skeuo leather | Linen texture, stitched leather bars, paper cards, letterpress type and a toggle switch |
| <img src="docs/era-2084.jpg" width="220"> | **2084** · Hologram future | Iridescent foil, frosted glass, a drifting aurora, HUD corners and live cursor coordinates |

## Features

- **Timeline popup:** a big year, a 1980-to-today ruler and one-click era buttons.
- **Warp animation:** the year flashes across the screen when you jump between eras.
- **Hit counter:** every site gets its own counter that goes up each time you visit it while time travelling.
- **Guestbook:** leave notes on any website. They're saved only in your browser.
- **Postcard:** save a vintage airmail postcard of any page as a PNG to `Downloads/Time Travel Postcards`.
- **Always travel on this site:** make a site always open in a chosen era.
- **Survives refresh:** reload the tab and you stay in the past.
- **Right-click menu:** right-click any page and choose an era from *Time Travel Mode*.
- **Badge:** the toolbar icon shows the current year (`'96`, `'99`…).

### Effects

Eleven small effects that you can switch on or off one by one (or all at once):

| Effect | What it does |
| --- | --- |
| Retro fonts | Period typefaces for the era |
| Marquee | A scrolling banner along the top |
| Construction | An animated sign, click to dismiss |
| Hit counter | Counts your visits |
| Sparkle cursor | A pixel cursor with a sparkle trail |
| Dial-up images | Pictures load line by line |
| Era extras | Taskbars, badges, ribbons and other widgets |
| Guestbook | Notes you leave on a site |
| Blink tags | Headings flash on and off |
| CRT screen | Scanlines and dark corners |
| Modem sounds | Dial-up noise when you press Travel |

## Keyboard shortcuts

| Keys | Action |
| --- | --- |
| `Alt` + `Shift` + `T` | Turn time travel on or off for the current tab |
| `Alt` + `Shift` + `N` | Jump to the next era |
| `Alt` + `Shift` + `Y` | Open the popup |
| `←` `→` | Change era while the popup is open |

Change them any time at `chrome://extensions/shortcuts`.

## Install

Time Travel Mode isn't on the Chrome Web Store, so load it as an unpacked extension:

1. Get the code: `git clone https://github.com/itsahmadnyc/time-travel-mode.git`, or click **Code → Download ZIP** on GitHub and unzip it.
2. Open `chrome://extensions`.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and choose the folder that contains `manifest.json`.
5. Pin the icon from the puzzle-piece menu. A short welcome page opens on first install.

> Tabs that were already open before you installed need one refresh. (The popup also injects what it needs by itself.)

## How it works

A content script toggles classes on `<html>`, and one stylesheet (`content/eras.css`) restyles the page from there, so nothing changes until you travel. Floating widgets such as the taskbar, marquee, counter and guestbook live inside a Shadow DOM, so the page's own CSS can't break them and they can't break the page.

<details>
<summary><b>Project layout</b></summary>

```
manifest.json         extension config (Manifest V3)
background.js         shortcuts, right-click menu, badge, postcards
shared/eras.js        every era and effect definition
shared/thumbs.css     little era previews used by the popup and welcome page
content/eras.css      the stylesheet that restyles the page
content/content.js    marquee, counter, guestbook, taskbar and the other widgets
popup/                the time machine console (HTML, CSS, JS, sounds)
welcome/              first-run guide
icons/                icon (SVG source and PNGs)
docs/                 README images
```

</details>

<details>
<summary><b>Why does it ask for access to all sites?</b></summary>

| Permission | Used for |
| --- | --- |
| Access to all websites | So the content script can restyle whichever page you choose |
| `storage` | Your settings, guestbook notes and hit counters |
| `scripting` | Injecting the script into tabs that were open before install |
| `activeTab` | Acting on the tab you're looking at |
| `contextMenus` | The right-click menu |
| `downloads` | Saving postcards |

</details>

## Privacy

No data is collected, uploaded or shared, and there is no analytics. Settings live in `chrome.storage.sync`; guestbook notes and counters live in `chrome.storage.local`.

## Limits

- It restyles with CSS, so very complex web apps (dashboards, editors, video players) can look odd. Press **Back to today** or `Alt+Shift+T` to switch off.
- It does nothing on `chrome://` pages, the Chrome Web Store or other pages Chrome keeps off-limits to extensions.
- Each era is a loose, affectionate impression of the period, not a faithful recreation.

## Contributing

Ideas, bug reports and pull requests are welcome. Open an [issue](https://github.com/itsahmadnyc/time-travel-mode/issues) or send a PR. To add an era, define it in `shared/eras.js`, style it in `content/eras.css` (scoped under `html.ttm-on[data-ttm-era="…"]`), add its widget theme in `content/content.js`, and add a preview to `shared/thumbs.css`.

## License

Released under the [MIT License](LICENSE).

<div align="center">
<sub>Made for people who miss marquees. 🕰️</sub>
</div>
