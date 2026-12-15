# Micaela Montinola’s bathhouse

From the workspace root (the directory containing `prototypes`, `docs` and the four research projects), start a local server.

```sh
python3 -m http.server 8126 --bind 127.0.0.1
```

Open the [portfolio](http://127.0.0.1:8126/prototypes/v25d/), [project index](http://127.0.0.1:8126/prototypes/v25d/?open=index) or [design board](http://127.0.0.1:8126/prototypes/v25d/board/). The [comparison sheet](http://127.0.0.1:8126/prototypes/v25d/board/#review) uses screenshots taken before and after the redesign. Drag the divider or use the arrow keys. Select a frame to enlarge it.

## What lives here

- `journal.js` holds the public contact links and notes from the spirits. Tokens stay in the visitor’s browser.
- `projects.js` holds the findings and links. The case studies, plans, explorer and reading room live in the adjacent `variant`, `ligand`, `cohort_atlas` and `folio` projects. The original portfolio lives in `docs`. Keep those paths available when hosting the site or update the links.
- `scene.js`, `crane.js`, `place.js` and `places.js` control motion. The paintings and shared components live in the parent directory. Three.js 0.170.0 is bundled under `vendor` with its license. The typefaces use Google Fonts with system fallbacks.
- `board/` contains the HTML canvas, navigation and captured frames. It can be viewed directly from disk. Its live links require the local server.

## Checkpoints

The Git repository starts in `prototypes`. The tag `bathhouse-before-redesign` identifies the original version, including its art and shared files. To review the changes from the workspace root, run `git -C prototypes diff --stat bathhouse-before-redesign HEAD -- v25d`.
