# Contributing to Time Travel Mode

Thanks for helping! Bug reports, era ideas, new eras and small fixes are all welcome. 🕰️

## Ways to contribute

- **Report a bug:** a site that looks broken in an era, a widget in the wrong place, a console error. Open an [issue](../../issues/new/choose).
- **Suggest an era or a feature:** open an issue and describe the look you have in mind (screenshots and references help a lot).
- **Send a pull request:** fixes, new eras, better widgets, docs.

## Run it locally

There is no build step. It is plain JavaScript and CSS.

1. Fork and clone the repo.
2. Open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and choose the repo folder.
3. After editing a file, press **Reload** on the extension card and refresh the tab you are testing.
4. Try your change on a few different sites (a simple page, a heavy web app, a dark-mode site).

## How the code is organised

| File | What lives there |
| --- | --- |
| `shared/eras.js` | Every era and effect: year, name, accent colour, marquee text, sparkle characters |
| `content/eras.css` | The stylesheet that restyles the page, scoped under `html.ttm-on[data-ttm-era="…"]` |
| `content/content.js` | Widgets (marquee, taskbar, counter, guestbook…) rendered in a Shadow DOM, plus their theme CSS |
| `shared/thumbs.css` | The small era previews in the popup and welcome page |
| `popup/` | The time machine popup |
| `background.js` | Shortcuts, right-click menu, badge, postcards |

## Adding a new era

1. **Define it** in `shared/eras.js` (`id`, `year`, `name`, `tagline`, `accent`, marquee and counter text, `spark` characters, `postcard` colours).
2. **Restyle the page** in `content/eras.css`. Scope every rule under `html.ttm-on[data-ttm-era="YYYY"] body …`. Look at an existing era for the pieces: background, fonts (behind the `ttm-fx-fonts` class), headings, links, buttons, inputs, images, cards, nav bars, scrollbar and `::selection`.
3. **Theme the widgets** in `content/content.js`: add a `:host([era="YYYY"]) .layer { … }` block, and any era-specific widget in `eraChrome()`.
4. **Add a preview** to `shared/thumbs.css` (`.tYYYY`) and a row to `welcome/welcome.html`.
5. **Update the README** (eras table, screenshot) and add a screenshot to `docs/`.

## Pull request checklist

- [ ] One focused change per pull request
- [ ] Tested unpacked in Chrome on at least two real sites
- [ ] Nothing changes until time travel is switched on, and **Back to today** restores the page fully
- [ ] No new permissions in `manifest.json` unless really needed (explain why in the PR)
- [ ] No network requests, analytics or tracking
- [ ] New CSS is scoped under `html.ttm-on[data-ttm-era="…"]`
- [ ] README and `shared/thumbs.css` updated if you added or changed an era
- [ ] Code and comments are in English

## Code style

- Plain modern JavaScript and CSS: no frameworks, no dependencies, no build tools
- 2-space indent, semicolons, single quotes in JavaScript
- Keep widget styles inside the Shadow DOM so a page's own CSS can't break them
- Wrap risky browser calls in `try / catch` so one failure can't break a page

## Privacy

Time Travel Mode collects nothing and sends nothing anywhere. Pull requests that add data collection, analytics or remote code will be declined.

## Questions

Not sure about something? Open an issue and ask. There are no silly questions.
