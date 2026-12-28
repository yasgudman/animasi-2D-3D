# Demi Kulkas Emak

Vertical Remotion short film in a 2D-in-3D stickman style: 1080×1920 at 30 fps, 24 scenes, and 92.437 seconds. The project includes four character rigs, seven expressions, word-synced Indonesian subtitles, Puck voice-over, three procedural music tracks, and 14 sound effects.

## Preview and final render

- [Final 24-scene contact sheet](previews/contact-sheet-final-render.png)
- [Character sheet](previews/character-sheet.png)
- [Full 1080×1920 H.264/AAC render](render/Demi_Kulkas_Emak_1080x1920.mp4)

## Re-render

Requires Node.js/npm and the dependencies listed in `package.json`.

```bash
npm install
npm run typecheck
npm run render
```

`npm run render` uses Remotion's `swangle` WebGL backend and writes `out/film.mp4`. The checked-in render was produced on Google Colab; no Colab credentials or local runtime files are included here.

To regenerate the procedural music and sound effects, run `npm run audio`. Regenerating the Puck voice-over requires Google GenAI credentials; pass credentials through the script's supported input rather than committing secrets.

## Project map

- `src/Film.tsx`, `src/scenes/`, `src/components/`: composition, scenes, sets, camera, and character drawing.
- `src/story.json`, `src/timeline.json`, `src/subtitles.json`: narration, timing, and word-level subtitle data.
- `public/vo/`, `public/music/`, `public/sfx/`: rendered voice-over, music, and sound effects used by the composition.
- `scripts/`: audio generation, voice-over, and preview helpers.
- `previews/`, `render/`: QA sheets and final video.
