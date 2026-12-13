<p align="center">
  <img src="docs/icon.png" width="96" alt="Whiteboard icon">
</p>

<h1 align="center">Whiteboard</h1>

<p align="center">
  An offline whiteboard for Windows, built to replace the Microsoft Whiteboard desktop app that retires in October 2026.
</p>

<p align="center">
  <img alt="Platform" src="https://img.shields.io/badge/platform-Windows%2010%20%2F%2011-0b6bcb">
  <img alt="Electron" src="https://img.shields.io/badge/Electron-33-47848f">
  <img alt="React" src="https://img.shields.io/badge/React-18-149eca">
  <img alt="Version" src="https://img.shields.io/badge/version-0.2.8-2f855a">
  <img alt="License" src="https://img.shields.io/badge/license-MIT-6b7280">
</p>

![The app on a lesson board](docs/screenshots/hero.png)

Microsoft is retiring the standalone Whiteboard apps on 16 October 2026, and the
web version wants an account and a connection. This is the desktop app without
either: it opens on a blank board, writes to a local database, and never calls
the network. It is built for one person with a pen, not for teams.

## What it does

**Ink.** Real pointer pressure and coalesced samples, so a stroke gets thinner
where you press lighter. Three pen sizes, a highlighter, a stroke eraser, a
laser pointer, and sixteen colours. Ink to shape turns a rough drawing into a
line, rectangle, triangle, diamond, ellipse or circle. The ruler gives you a
straight edge you can drag and rotate. Select ink and press Text to convert
handwriting to text with Windows Ink, offline.

**Objects.** Sticky notes in the eight Microsoft colours, text boxes, eleven
shapes, images, LaTeX equations, reaction stickers. Notes shrink their text to
fit instead of cutting it off. Text takes bold, italic, size, bullets and
alignment. A note grid drops a 2x2, 3x3 or 4x4 block of notes at once. Objects
rotate, lock, hide for staged reveals, and duplicate with Ctrl+D.

**Selection.** Click, marquee, Ctrl+click to add, or a lasso around loose
content. Snapping guides while you drag, corner handles to resize, arrow keys to
nudge, align and distribute for a multi-selection, and a selection that exports
as its own PNG.

**Presenting.** Hide objects and reveal them one at a time with Space. Step
badges number themselves in reading order. Quiz cards hold a question with a
hidden answer. Lesson packs run several boards in order with Back and Next. The
timer has a chime and a large countdown. Read the board aloud with the system
voices. Record the board with the microphone and play it back inside the app.

**Files.** Boards live in a gallery with live thumbnails, search, and sort.
Autosave runs 700 ms after the last change, and version history keeps the last
30 snapshots with restore. Export to PNG, transparent PNG, PDF or real vector
SVG; insert a PDF as page images; copy a board to the clipboard as an image;
paste an image or text straight in.

**Desktop.** A single exe, no installer and no account. Handwriting recognition
uses the Windows Ink recogniser through PowerShell, so nothing leaves the
machine. Everything else runs in the Electron renderer.

<table>
<tr>
<td width="50%"><img src="docs/screenshots/gallery-search.png" alt="Board gallery with search"><br><sub>The gallery, with search and thumbnails</sub></td>
<td width="50%"><img src="docs/screenshots/version-history.png" alt="Version history"><br><sub>Version history, 30 snapshots per board</sub></td>
</tr>
<tr>
<td><img src="docs/screenshots/text-format.png" alt="Text formatting"><br><sub>Text formatting follows the wrapped lines</sub></td>
<td><img src="docs/screenshots/quiz-revealed.png" alt="Quiz card"><br><sub>A quiz card with the answer shown</sub></td>
</tr>
<tr>
<td><img src="docs/screenshots/lesson-pack.png" alt="Lesson pack"><br><sub>Lesson packs step through several boards</sub></td>
<td><img src="docs/screenshots/timer-big.png" alt="Presentation timer"><br><sub>The presentation timer</sub></td>
</tr>
</table>

## How it is built

![Architecture](docs/architecture.svg)

The parts that took the most care:

- **Ink stays at 60 fps.** A finished board is drawn once into a cached bitmap,
  and only the stroke in progress is redrawn each frame. The cache key includes
  the board id, so switching boards never shows the previous board's pixels.
- **One coordinate system.** Objects live in board coordinates; the camera maps
  them to the screen. Drawing, hit testing, resizing, rotation and the selection
  box all go through the same transform, which is why rotated objects behave.
- **Everything is undoable.** Each mutation records its own reverse, so a drag,
  a resize, a shape conversion or a text edit is exactly one Ctrl+Z.
- **Exports are real.** The SVG export writes ink and shapes as paths and text as
  text, not a bitmap wrapped in a file.
- **The desktop shell is thin.** `desktop/main.js` opens the window and exposes
  four IPC calls (Windows Ink, clipboard image, save dialog, file read). The
  renderer is the same build that runs in a browser during development.

## Run it

```bash
npm install
npm run dev        # dev server on http://localhost:5173
npm run build      # static build into dist/
npm run preview    # serve the build
npm start          # open the desktop shell against an existing build
```

## Build the Windows app

```bash
npm install
npm run dist:win        # -> release/win-unpacked/Whiteboard.exe
npm run dist:portable   # -> release/Whiteboard-<version>-portable.exe (one file)
```

`dist:win` builds the web app, copies it into `desktop/dist`, then wraps
`desktop/` with electron-builder. Nothing is downloaded at runtime.

Handwriting to text needs Windows, because it calls `desktop/ink-recognize.ps1`.
On another platform that one feature reports it is unavailable and leaves the
ink untouched.

## Layout

| Path | What lives there |
| --- | --- |
| `src/canvas` | The canvas stage: pointer input, ink rendering, camera, hit testing |
| `src/model` | Document model, the board store, undo, templates |
| `src/ui` | Toolbar, gallery, panels, dialogs |
| `src/storage` | IndexedDB persistence, version history, recordings |
| `src/export`, `src/import` | PNG, SVG, PDF export; image and PDF import |
| `src/voice`, `src/record` | Voice notes, board recording, speech |
| `desktop` | Electron main process, preload bridge, Windows Ink script |
| `scripts` | The one-command Windows build |
| `docs` | Screenshots and the architecture diagram |
| `PARITY.md` | What matches Microsoft Whiteboard, what is deliberately different |

## Roadmap

- MP4 recording instead of WebM, so the output plays anywhere.
- A presenter view that shows the next staged object.
- Ink smoothing that keeps sharp corners while removing jitter.
- Import a Microsoft Whiteboard export, if the file format stays readable.

## License

MIT. See [LICENSE](LICENSE).
