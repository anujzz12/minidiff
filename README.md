# MiniDiff

A minimal desktop shell around [diffchecker.com](https://www.diffchecker.com)'s text diff.

![alt text](ss/image.png)

## Install

Grab the latest build from [Releases](../../releases):

- `minidiff-0.1.0-setup.exe`: installer
- `minidiff-0.1.0-portable.exe`: no install

the builds are unsigned, so windows may warn on first run

Click **More info**, then **Run anyway**.

## What it does/have

- super minimal - to the point app for diffchecker's text diff feature (as of now)
- strips the site chrome; only the diff is left, no clutter at all
- ad hidden

## Shortcuts

| Key | Action |
|---|---|
| `Ctrl+R` / `F5` | Reload |
| `Ctrl` + `+` / `-` / `0` | Zoom in / out / reset |
| `Ctrl+Shift+I` | DevTools |

## Build from source

    npm install
    npm start        # run
    npm run dist     # build installers into dist/

## Terms

Unofficial. Not affiliated with or endorsed by Diffchecker / Checker Software Inc. diffchecker.com and its content belong to its owners.

## License
MIT 