# Whiteboard (Windows desktop, offline)

A single-user, offline desktop whiteboard built as a replacement for the retired Microsoft Whiteboard app (standalone apps retired 16 October 2026). Pen-first ink, local boards, no accounts, no network.

## Run it

    npm install
    npm run dev      # dev server
    npm run build    # static build in dist/
    npm run preview  # serve the built app

The desktop wrapper loads dist/ inside Electron; the same files run in a browser for development.

## Build the Windows app

    npm install
    npm run dist:win        # -> release/win-unpacked/Whiteboard.exe
    npm run dist:portable   # -> release/Whiteboard-0.2.8-portable.exe (single file)

`dist:win` builds the web app, copies it into `desktop/dist`, then wraps `desktop/`
(Electron main process, preload bridge, and the PowerShell script that talks to
Windows Ink) into a Windows build with electron-builder. Nothing is downloaded at
runtime and no account is needed.

To just run the desktop shell against a build you already have:

    npm run build
    npx electron desktop/main.js

Handwriting to text needs Windows: it calls Windows Ink through
`desktop/ink-recognize.ps1`. On other platforms that one feature reports that it
is unavailable and leaves the ink alone.

## Screenshots

![Board](docs/screenshots/after-board.png)
![Gallery search](docs/screenshots/gallery-search.png)
![Version history](docs/screenshots/version-history.png)
![Quiz card](docs/screenshots/quiz-revealed.png)
![Lesson pack](docs/screenshots/lesson-pack.png)
![Timer](docs/screenshots/timer-big.png)

## What works

- Pen-first ink: real pointer pressure, coalesced pointer samples, perfect-freehand outlines, two-layer rendering (cached board plus the live stroke).
- Tools: three pen sizes, highlighter, stroke eraser, laser pointer, 16 colours.
- Objects: sticky notes (eight Microsoft note colours, in-place text editing), text boxes, eleven shapes, images from disk.
- Selection: click, marquee drag, Ctrl+click to add, lasso (Alt+Q) around any content, move with snapping guides, corner handles to resize a shape, note or image, arrow-key nudge, Alt+arrow rotate, Ctrl+Shift+[ ] to send back or bring forward.
- Ruler (Alt+R, or Create > Ruler): a bar you drag and rotate; strokes drawn along it come out straight.
- Ink to shape (Alt+B): turns a drawn stroke into the shape it looks like - line, rectangle, triangle, diamond, ellipse or circle.
- Templates (Create > Templates): brainstorm, kanban, weekly planner, retrospective, SWOT, flowchart, dropped in as editable objects.
- Exports: PNG, transparent PNG, PDF and a real vector SVG (ink and shapes as paths, text as text).
- Documents: insert a PDF as page images (Create > Documents, up to 8 pages), export the board as a PDF (Settings > Export as PDF) or a PNG.
- Canvas: pan and zoom, dot/grid/lines/plain backgrounds, full board rendering at device pixel ratio.
- Boards: gallery with live thumbnails, create, rename, duplicate, delete, autosave about 700 ms after the last change.
- Reactions: the eight from the create panel (star, heart, check, cross, thumbs up, question, smiley, clap), drawn as vector stickers so they survive export unchanged.
- Note grids: a note, or a 2x2, 3x3 or 4x4 grid of notes in the current note colour.
- Locked content: right-click an object and Lock to pin it; a locked object cannot be moved, resized, erased or deleted until you unlock it. Right-click empty canvas to Unlock all.
- Handwriting to text: select ink and press Text in the selection menu. The packaged app reads it with Windows Ink (offline, nothing downloaded); if recognition is unavailable or returns nothing the ink stays as ink and a short message says so. One undo step puts the ink back.
- Rotation: select an object and drag the round handle above it; Shift snaps to 15 degrees. Rotation is honoured by drawing, hit testing, resizing and the selection box.
- Progressive reveal: Hide an object to stage it, then Present and press Space (or Reveal next) to bring the staged objects in one at a time. Reset puts them back.
- Equations: Create > Equations takes LaTeX and renders it with KaTeX, inline fonts included, so it draws on the board and exports the same way. Click an equation and choose Edit to change it.
- Session recording: the record button captures the board plus the microphone and saves a WebM you can play back in the app, download or delete. Recordings live in their own local store.
- Undo/redo with Ctrl+Z and Ctrl+Y; every drag, resize and conversion is one step.
- Shortcuts: Alt+S select, Alt+Q lasso, Alt+W pen, Alt+H highlighter, Alt+X eraser, Alt+L laser, Alt+R ruler, Alt+B ink to shape, Space+drag pan, Ctrl+wheel zoom.

- Shapes gallery (11 shapes drawn out at size in one drag), Shift constrains to a square.
- Text formatting: bold, italic, size, bullets and alignment, with the selection box following the wrapped lines.
- Notes shrink their text to fit instead of cutting it off.
- Find on the board (Ctrl+F) marks every match inside the text and steps between them.
- Version history: a version every 30 seconds of work, up to 30 per board, with Restore.
- Paste an image or text straight from the clipboard (Ctrl+V).
- Custom templates: save the current board as a template, insert it, delete it.
- Export just the selection as a PNG (select two or more objects, then Export).
- Step badges that renumber themselves by reading order.
- Timer chime and a large countdown while presenting.
- Align and distribute for a multi-selection.
- Quiz cards: a question with a hidden answer, flipped by clicking the footer.
- Voice notes pinned to any object, recorded from the microphone and played from the speaker badge.
- Read the board aloud with the system voices (offline).
- Lesson packs: an ordered run through several boards, with Back / Next / Exit while presenting.
- Gallery search and sort by last edited or name.

## Not built yet

The remaining lesser shortcuts. Recordings are WebM; MP4 would need a transcoder. Collaboration is out of scope: this build is single-user and offline.

## Layout

    src/model/     document types, board store, undo history
    src/canvas/    camera, ink, geometry, renderer, interaction stage
    src/storage/   board storage (IndexedDB in the browser build)
    src/ui/        top bar, left rail, ink toolbar, create panel, gallery
    src/export/    PNG and PDF export, gallery thumbnails
    src/import/    PDF page import
    tools/         headless checks that drive the built app with a simulated pen

## Licence

Private project for the owner's own use.
