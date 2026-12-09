# System Design Tycoon

A game about designing systems the way a system design interview asks you to: requirements, core entities, API, high-level design, then launch day. Based on [Hello Interview's system design framework](https://www.hellointerview.com/learn/system-design/in-a-hurry/delivery). This is a fan project and is not affiliated with Hello Interview.

**Play:** https://costahome.github.io/system-design-tycoon/

## Run it locally

```
python3 tools/build.py      # writes dist/index.html
open dist/index.html        # or serve the folder with any static server
```

`index.html` also runs straight from the source files.

## Publishing

Every push to `main` builds the game and deploys it to GitHub Pages (`.github/workflows/pages.yml`). There is no backend: progress, history and bests stay in each player's browser.

## Checks

`tools/check.sh quick` runs the build, calibration and content checks. The browser checks (`tools/check.sh area <name>` and `full`) use Playwright with Chrome.
