# Puasa Setengah Hari — CBR 150R Edition (50s, 1080×1920 @ 30fps)

Animasi vertikal komedi 2D-in-3D non-stop kinetic (`1080×1920`, `30 fps`, `50.0 detik`, `1.500 frame`): cerita mahasiswa yang ngebut malam hari naik **CBR 150R** merah-hitam karena ketahuan pacarnya beli ketoprak padahal dari pagi sok-sokan bilang lagi puasa.

## Struktur Proyek
- `scene_renderer.html` — Engine HTML5 Canvas 2D-in-3D 8 scene (`draw3DNightRoad`, `drawCBRFrontHero`, `drawCBRSideProfile`, `drawRiderFace`, `drawPacar`, `drawKetoprakBag`, `drawSpeedLines`, 7 transisi, subtitle word-locked).
- `build_audio.py` — Master audio 50s stereo 44.1kHz (`assets/vo_full_cbr.wav` Gemini TTS `Puck`, 128 BPM Synthwave + Flashback + Horror Twist BGM, SFX mesin 150cc/angin/WA/CEKREK/knalpot/ojol/rem/KLAK/TAMAT, dan forced alignment `faster-whisper` word-level ke `scene_renderer.html`).
- `render_frames.py` — Single-instance headless Chrome CDP renderer (`--mode previews` 8-panel grid & `--mode full_mp4` MJPEG pipe ke FFmpeg H.264 CRF 18 + AAC 192k).
- `assets/` — Font lokal (`Fredoka`, `Plus Jakarta Sans`), raw VO (`vo_full_cbr.wav`), `subtitles_cbr.json`, dan `vo_timings_cbr.json`.

## Build & Render
```bash
cd /root/Animasi/Puasa_Setengah_Hari_CBR150R

# 1. Build master audio 50s + Whisper millisecond-locked subtitles
uv run --with faster-whisper --with numpy --with scipy python3 build_audio.py

# 2. Render 8-panel preview grid QA
uv run --with numpy --with scipy --with pillow python3 render_frames.py --mode previews

# 3. Render full 50s 1080x1920 MP4
nice -n 10 uv run --with numpy --with scipy --with pillow python3 render_frames.py --mode full_mp4
```
