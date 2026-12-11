# MiniDiff

A minimal desktop shell around [diffchecker.com](https://www.diffchecker.com)'s text diff.

<details>
<summary> Changelog + Showcase</summary>

[v0.2.1](https://github.com/anujzz12/minidiff/releases/tag/v0.2.1)

patch update: fixed title bar clash of control buttons with website's buttons in diff view.

[v0.2.0](https://github.com/anujzz12/minidiff/releases/tag/v0.2.0)

added:
- syntax highlighting
- themes toggle
- slim title bar; always on top pin
- ads and trackers blocker

![alt text](ss/image-1.png)
![alt text](ss/image-2.png)

[v0.1.0](https://github.com/anujzz12/minidiff/releases/tag/v0.1.0)

![alt text](ss/image.png)

</details>

## Install

Grab the latest build from [Releases](../../releases):

- `minidiff-0.2.1-setup.exe`: installer
- `minidiff-0.2.1-portable.exe`: no install

the builds are unsigned, so windows may warn on first run

Click **More info**, then **Run anyway**.

## What it does/have

- frameless window with a slim custom title bar: theme toggle, always-on-top pin.
- super minimal - to the point app for diffchecker's text diff feature (as of now)
- strips the site chrome; only the diff is left, no clutter at all
- blocks all ads and trackers (@ghostery/adblocker-electron)
- syntax highlighting (@vscode/vscode-languagedetection)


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
