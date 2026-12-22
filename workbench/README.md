# Workbench

The source for [novalenti-workbench.onrender.com](https://novalenti-workbench.onrender.com/). Plain HTML, CSS and JavaScript modules, with no dependencies and no build step.

## Run it

```bash
cd workbench
python3 -m http.server 8000
```

Open `http://localhost:8000`. Opening `index.html` as a file won’t work, because browsers block modules there.

## Layout

| Path | What it holds |
| --- | --- |
| `index.html`, `base.css`, `main.js` | Landing page, design tokens, router, search |
| `hero.js` | The field of records on the landing page |
| `catalog.js` | Application names, descriptions and cover art |
| `cases.js` | Technical case studies |
| `resume-data.js`, `tools/`, `resume/` | Résumé content in English and Spanish, the script that builds the files, and the eight PDF and Word files |
| `es.js`, `lib/i18n.js` | Spanish phrases and patterns, and the code that applies them |
| `site.config.js` | Contact links, plus optional résumé and booking links |
| `apps/` | One script and one stylesheet for each application |
| `music.js`, `scenes.js`, `music/` | The listening section: player, four GPU scenes, the tracks and their measurements |
| `terms.html` | Terms, privacy and credits |
| `lib/data.js`, `lib/xlsx.js` | CSV, Excel, dates, statistics |
| `lib/sha256.js` | SHA-256 for large files, run in a worker |
| `lib/audio.js` | Scheduler, WAV and MIDI writers |
| `e2e/bench.cjs`, `e2e/lh.cjs` | Benchmarks of the deployed site: Lighthouse, memory, processor, frames and audio |
| `e2e/` | Browser tests for every workflow, run in Chromium, Firefox and WebKit |
| `fonts/` | Inter and Bitter and Crimson Text (SIL Open Font License), TeX Gyre Heros (GUST Font License), subset to Latin |

## Test it

```bash
npm test                                            # 20 tests, Node 22, no packages to install
python3 tests/parity.py path/to/aetheris-public     # JavaScript port against the Python service
```

`e2e/` runs on GitHub Actions after every change. WebKit there is the engine behind Safari, at iPhone screen size with touch. It is not a physical iPhone.

## Design system

The portfolio uses a titanium palette with light and dark versions, defined as tokens at the top of `base.css`. Applications do not inherit it. Each sets six variables (`--a-bg`, `--a-ink`, `--a-line`, `--a-plate`, `--a-hot`, `--a-onhot`) and then has its own type, layout and materials. AIREA has three approved finishes: Verdant, Obsidian and Opal.

## Rules the code follows

- No network requests. Files are read in the browser and never sent.
- Text from users is escaped before it reaches the page.
- Leaving an application stops its audio, timers and listeners.
- Motion stops when nothing is changing, and stays off when a device asks for reduced motion.

© 2026 Valentino Herrera. All rights reserved.
