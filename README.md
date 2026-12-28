<div align="center">

# 🎬 animasi-2D-3D

**Open-Source 2D-in-3D Vertical Animation Engine & Production Studio**  
*Buat animasi cerita vertikal 1080×1920 @ 30fps (Reels / TikTok / Shorts) 100% dari kode — HTML5 Canvas 2D-in-3D, Gemini TTS Voiceover, Procedural Python BGM & SFX, dan Subtitle Millisecond-Locked via `faster-whisper`.*

[![Format](https://img.shields.io/badge/Format-1080x1920%20%40%2030fps-FF4769?style=for-the-badge)](https://github.com/yasgudman/animasi-2D-3D/releases/tag/v1.0.0)
[![Renderer](https://img.shields.io/badge/Engine-HTML5%20Canvas%20%2B%20CDP-38BDF8?style=for-the-badge)](#arsitektur-pipeline)
[![Audio](https://img.shields.io/badge/Audio-Gemini%20TTS%20%2B%20SciPy%20DSP-A855F7?style=for-the-badge)](#workflow-produksi-6-fase)
[![Subtitles](https://img.shields.io/badge/Subtitles-faster--whisper%20Locked-FACC15?style=for-the-badge)](#workflow-produksi-6-fase)
[![License: MIT](https://img.shields.io/badge/License-MIT-22C55E?style=for-the-badge)](LICENSE)

[🎥 Showcase Clips](#-showcase-hasil-animasi) · [⚙️ Arsitektur](#-arsitektur-pipeline) · [🧭 Workflow Produksi](#-workflow-produksi-6-fase) · [🧠 Skill Stack](#-skill--tech-stack-yang-dibutuhkan) · [🚀 Quickstart](#-quickstart) · [📖 Deep-Dive Playbook](docs/WORKFLOW_AND_SKILLS.md)

</div>

---

## 🎥 Showcase Hasil Animasi

Setiap episode di bawah ini dirender **100% secara prosedural dari kode** (tanpa After Effects / Blender / editor video manual), lengkap dengan efek kamera 2D-in-3D, lighting dinamis, voiceover AI, BGM + SFX tersinkronisasi, dan subtitle kata-per-kata terkunci milidetik.

<table>
  <tr>
    <td align="center" width="25%">
      <img src="demos/puasa_cbr150r_clip.gif" width="200" alt="Puasa Setengah Hari CBR 150R Clip" />
      <br /><strong>Puasa Setengah Hari<br/>(CBR 150R Edition)</strong>
      <br /><sub>50s · 8 Scene · Komedi Kinetic</sub>
      <br /><br />
      <a href="demos/puasa_cbr150r_preview.mp4">▶️ Clip Audio (13s)</a> ·
      <a href="https://github.com/yasgudman/animasi-2D-3D/releases/download/v1.0.0/Puasa_Setengah_Hari_CBR150R_1080x1920.mp4">⬇️ Full HD</a>
      <br />
      <a href="demos/grids/preview_cbr_grid.png">🖼️ Storyboard</a> ·
      <a href="projects/Puasa_Setengah_Hari_CBR150R">📂 Source</a>
    </td>
    <td align="center" width="25%">
      <img src="demos/satu_kelompok_part1_clip.gif" width="200" alt="Satu Kelompok Part 1 Clip" />
      <br /><strong>Satu Kelompok<br/>Part 1 (v3)</strong>
      <br /><sub>35s · 10 Scene · Campus Rom-Com</sub>
      <br /><br />
      <a href="demos/satu_kelompok_part1_preview.mp4">▶️ Clip Audio (12s)</a> ·
      <a href="https://github.com/yasgudman/animasi-2D-3D/releases/download/v1.0.0/Satu_Kelompok_Part1_v3_1080x1920.mp4">⬇️ Full HD</a>
      <br />
      <a href="demos/grids/preview_10_scenes_grid.png">🖼️ Storyboard</a> ·
      <a href="projects/Satu_Kelompok_Part1_v3">📂 Source</a>
    </td>
    <td align="center" width="25%">
      <img src="demos/satu_kelompok_part34_clip.gif" width="200" alt="Satu Kelompok Part 3-4 Happy Ending Clip" />
      <br /><strong>Satu Kelompok<br/>Part 3 & 4 (Happy)</strong>
      <br /><sub>60s · 12 Scene · Chat Climax</sub>
      <br /><br />
      <a href="demos/satu_kelompok_part34_preview.mp4">▶️ Clip Audio (12s)</a> ·
      <a href="https://github.com/yasgudman/animasi-2D-3D/releases/download/v1.0.0/Satu_Kelompok_Part3_4_1080x1920.mp4">⬇️ Full HD</a>
      <br />
      <a href="demos/grids/preview_part34_grid.png">🖼️ Storyboard</a> ·
      <a href="projects/Satu_Kelompok_Part3_4">📂 Source</a>
    </td>
    <td align="center" width="25%">
      <img src="demos/satu_kelompok_sad_clip.gif" width="200" alt="Satu Kelompok Part 3-4 Sad Ending Clip" />
      <br /><strong>Satu Kelompok<br/>Part 3 & 4 (Sad Twist)</strong>
      <br /><sub>72s · 11 Scene · Plot Twist</sub>
      <br /><br />
      <a href="demos/satu_kelompok_sad_preview.mp4">▶️ Clip Audio (12s)</a> ·
      <a href="https://github.com/yasgudman/animasi-2D-3D/releases/download/v1.0.0/Satu_Kelompok_Part3_4_SadEnding_1080x1920.mp4">⬇️ Full HD</a>
      <br />
      <a href="demos/grids/preview_sad_ending_grid.png">🖼️ Storyboard</a> ·
      <a href="projects/Satu_Kelompok_Part3_4_SadEnding">📂 Source</a>
    </td>
  </tr>
  <tr>
    <td align="center" width="25%">
      <img src="projects/Demi_Kulkas_Emak/previews/contact-sheet-final-render.png" width="200" alt="Demi Kulkas Emak final render contact sheet" />
      <br /><strong>Demi Kulkas Emak</strong>
      <br /><sub>92.4s · 24 Scene · Stickman 2D-in-3D</sub>
      <br /><br />
      <a href="projects/Demi_Kulkas_Emak/render/Demi_Kulkas_Emak_1080x1920.mp4">▶️ Full Render (1080×1920)</a>
      <br />
      <a href="projects/Demi_Kulkas_Emak/previews/character-sheet.png">🖼️ Character Sheet</a> ·
      <a href="projects/Demi_Kulkas_Emak">📂 Source</a>
    </td>
  </tr>
</table>

> 💡 **Full HD 1080×1920 @ 30fps MP4** untuk 4 episode pertama tersedia di [**GitHub Release v1.0.0**](https://github.com/yasgudman/animasi-2D-3D/releases/tag/v1.0.0). Render penuh *Demi Kulkas Emak* dan seluruh source serta aset audionya tersedia langsung di folder proyek.

### 📋 Ringkasan Episode

| Episode | Durasi | Scene | Voiceover | Musik & SFX | Highlight Teknis 2D-in-3D |
|---|---:|---:|---|---|---|
| [**Puasa Setengah Hari (CBR 150R)**](projects/Puasa_Setengah_Hari_CBR150R) | `50.0s` | 8 | Gemini TTS `Puck` (Male) | 128 BPM Synthwave + mesin 150cc, WA, `CEKREK!`, knalpot, ojol Doppler, rem, visor `KLAK!` | Jalan malam 3D perspektif non-stop, POV digital speedometer, side-tracking parallax ruko, headlight spotlight, auto-fit subtitle |
| [**Satu Kelompok — Part 1 v3**](projects/Satu_Kelompok_Part1_v3) | `35.0s` | 10 | Gemini TTS VO | Procedural Lo-Fi/Pop BGM + UI SFX | Transisi kamera 2D-in-3D (`zoom_morph`, `whip_pan`), UI chat interaktif, animasi ekspresi chibi |
| [**Satu Kelompok — Part 3 & 4 (Happy)**](projects/Satu_Kelompok_Part3_4) | `60.0s` | 12 | Gemini TTS `Leda` (Female) | Warm Indie/Pop BGM + typing/notif/heartbeat SFX | Animasi ketik-hapus-kirim chat WhatsApp real-time, 12 scene sinematik |
| [**Satu Kelompok — Part 3 & 4 (Sad)**](projects/Satu_Kelompok_Part3_4_SadEnding) | `72.0s` | 11 | Gemini TTS `Leda` (Female) | Melancholy Piano/Synth + heartbeat & crack SFX | Forced word-level Whisper subtitle lock (`118+` kata), transisi emosional koridor kampus |
| [**Demi Kulkas Emak**](projects/Demi_Kulkas_Emak) | `92.4s` | 24 | Gemini TTS `Puck` | 3 mood musik prosedural + 14 SFX | Rig stickman 2D-in-3D, 4 karakter, 7 ekspresi, subtitle tersinkron |

---

## ⚙️ Arsitektur Pipeline

Seluruh project dirancang seperti **Animation-as-Code Studio** yang deterministik: `window.renderFrame(frameIndex)` selalu menghasilkan frame identik pada detik yang sama, sehingga mudah di-versioning dengan Git, di-QA sebelum render panjang, dan dirender bahkan di VPS 2-core tanpa GPU.

```mermaid
flowchart LR
    A["1. Script & Storyboard<br/>Scene Timing + Visual Beats"] --> B["2. Single-Pass Voiceover<br/>Gemini TTS (Puck / Leda)"]
    B --> C["3. Audio Mastering & DSP<br/>NumPy/SciPy BGM + Synced SFX"]
    C --> D["4. Millisecond Subtitle Lock<br/>faster-whisper + SequenceMatcher"]
    D --> E["5. HTML5 Canvas Engine<br/>2D-in-3D Perspective & Rigs"]
    E --> F["6. Visual QA Contact Sheet<br/>--mode previews (Grid PNG)"]
    F -->|Fix Layout/Clipping| E
    F -->|Approved| G["7. Headless Chrome CDP<br/>MJPEG Pipe -> FFmpeg H.264/AAC"]
    G --> H["Final 1080x1920 @ 30fps MP4"]
```

---

## 🧭 Workflow Produksi (6 Fase)

Ingin bikin episode animasi baru dengan kualitas & kecepatan yang sama? Ikuti 6 fase standar open-project ini (detail teknis lengkap ada di [`docs/WORKFLOW_AND_SKILLS.md`](docs/WORKFLOW_AND_SKILLS.md)):

1. **Concept, Script & Beat Sheet (0–50/72s)**
   - Tulis naskah percakapan santai (bahasa Indonesia natural) dibagi per scene (`6–8 detik/scene`).
   - Petakan **visual beats** & **audio cues** (contoh: `17.25s = flash CEKREK!`, `44.65s = visor KLAK!`) supaya visual dan SFX jatuh di frame yang tepat.
2. **Single-Pass AI Voiceover (`scripts/generate_tts.py`)**
   - Generate seluruh paragraf dalam **1x pass Gemini TTS** (dengan jeda antar paragraf) agar warna suara, intonasi, dan tempo konsisten dari awal sampai akhir.
   - Ekstrak timestamp batas paragraf secara akurat menggunakan `faster-whisper` (hindari potong manual kira-kira).
3. **Audio Mastering, Procedural BGM/SFX & Whisper Word-Lock (`build_audio.py`)**
   - Potong tiap paragraf VO ke slot scene, kompresi ringan + trim jeda hening + `atempo` halus bila perlu.
   - Sintesis BGM multi-mood & SFX tepat di koordinat detik visual menggunakan `NumPy` + `SciPy` (tanpa perlu berburu file SFX berhak cipta).
   - Jalankan `faster-whisper` langsung pada track VO final, lalu selaraskan ke teks naskah bersih via `difflib.SequenceMatcher` (lead-in `-0.03s`) dan inject otomatis ke `const SUBTITLES = [...]` di `scene_renderer.html`.
4. **2D-in-3D HTML5 Canvas Engine (`scene_renderer.html`)**
   - Bangun fungsi deterministik `window.renderFrame(frameIdx)` berbasis `t = frameIdx / 30`.
   - Gunakan **2.5D perspective projection** (jalan 3D, lampu jalan membesar eksponensial, parallax skyline/ruko), **vector character rigs** (hindari emoji Unicode agar tidak jadi kotak tahu `□` di Linux!), dan **font lokal `.woff2`** (`Fredoka` + `Plus Jakarta Sans`).
   - Terapkan auto-fit lebar subtitle (`ctx.measureText`) agar kata panjang seperti `sekenceng-kencengnya` tidak terpotong.
5. **Visual QA Contact Sheet (`render_frames.py --mode previews`)**
   - Render 1 frame representatif per scene menjadi grid PNG (selesai ~4 detik) untuk inspeksi cepat: cek tabrakan teks, posisi HUD, ekspresi karakter, dan keterbacaan subtitle sebelum render penuh.
6. **Headless Chrome CDP Render & FFmpeg Mux (`render_frames.py --mode full_mp4`)**
   - Jalankan **1 instance Chrome headless** via WebSocket CDP (`Page.captureScreenshot` format JPEG q=96) dan pipe langsung ke `ffmpeg -vcodec mjpeg` -> `libx264 CRF 18` + `AAC 192k`.
   - Verifikasi hasil dengan `ffprobe`, lalu bersihkan profil `/tmp/chrome_cdp_*`.

---

## 🧠 Skill & Tech Stack yang Dibutuhkan

Untuk membangun atau berkontribusi membuat animasi seperti di repositori ini (baik secara manual maupun dengan bantuan AI coding agent), ini peta skill & tools yang dibutuhkan:

### 1. Creative & Direction Skills
- **Storyboarding & Vertical Pacing (9:16):** Merancang hook visual di 2 detik pertama, pergantian kamera tiap 5–8 detik, dan payoff/twist di akhir.
- **Motion Art Direction:** Prinsip easing (`easeOutBack`, `easeInOutCubic`), camera shake/vibration, speed lines, overshoot, dan transisi bermakna (`zoom_morph`, `whip_pan`, `flash_cut`).
- **Visual QA Discipline:** Membaca contact-sheet grid untuk menangkap text overflow, elemen HUD bertabrakan, dan kontras warna sebelum render final.

### 2. Graphics & Engineering Skills
- **HTML5 Canvas 2D + 2.5D Math:** Transformasi matriks (`translate`/`rotate`/`scale`), proyeksi perspektif 3D sederhana ke 2D, offscreen canvas compositing, dan performa rendering (hindari `ctx.filter` di dalam loop banyak path!).
- **Python Audio DSP (`numpy`, `scipy`):** Sintesis osilator, filter Butterworth (`lowpass`/`highpass`/`bandpass`), ducking BGM otomatis saat VO masuk, dan mastering limiter (`tanh`).
- **Speech-to-Text Forced Alignment (`faster-whisper`):** Dekode WAV 16kHz NumPy + character-level `SequenceMatcher` untuk subtitle anti-drift.
- **Browser Automation & Video Pipeline (`Chrome CDP`, `FFmpeg`, `Pillow`, `uv`):** Streaming frame deterministik tanpa menyimpan ribuan PNG sementara ke disk.

### 3. Recommended AI Agent Skills (Opsional untuk Vibe-Coding / Agentic Studio)
Jika memakai coding agent (Antigravity / Claude Code / Codex / Open Agent Skills), kombinasi skill yang paling pas untuk workflow ini:
- `motion-art-direction` & `cinematic-camera` — menentukan bahasa gerak, pacing, dan komposisi kamera antar scene.
- `impeccable` / `ui-ux-pro-max` — merancang tipografi HUD, warna kontras tinggi, dan hierarchy visual mobile-first.
- `systematic-debugging` — melacak drift sinkronisasi audio/subtitle atau bottleneck frame rate.
- `github` — mengelola rilis MP4, dokumentasi, dan kontribusi open-source.

### 4. Minimal System Requirements
- **OS:** Linux / macOS / Windows (teruji lancar di **VPS Linux 2 vCPU tanpa GPU!**)
- **Runtime:** Python 3.10+, [`uv`](https://docs.astral.sh/uv/), `ffmpeg` + `ffprobe`, Google Chrome / Chromium
- **API Key (opsional, hanya untuk generate VO baru):** `GEMINI_API_KEY` (Google AI Studio)

---

## 🚀 Quickstart

### 1. Clone Repositori
```bash
git clone https://github.com/yasgudman/animasi-2D-3D.git
cd animasi-2D-3D
```

### 2. Render Ulang Episode (Contoh: Puasa Setengah Hari — CBR 150R)
Seluruh font lokal dan raw VO sudah tersedia di `assets/`, jadi bisa langsung di-build dan dirender:

```bash
cd projects/Puasa_Setengah_Hari_CBR150R

# 1) Build master audio 50s + Whisper word-locked subtitles -> inject ke scene_renderer.html
uv run --with faster-whisper --with numpy --with scipy python3 build_audio.py

# 2) Render 8-panel Preview Grid QA (~4 detik)
uv run --with numpy --with scipy --with pillow python3 render_frames.py --mode previews

# 3) Render Full 1080x1920 @ 30fps MP4 (~3.5 menit di 2-core CPU)
nice -n 10 uv run --with numpy --with scipy --with pillow python3 render_frames.py --mode full_mp4
```

Output akhir akan tersimpan di `output/Puasa_Setengah_Hari_CBR150R_1080x1920.mp4`.

### 3. Generate Voiceover Baru untuk Episode Sendiri
```bash
export GEMINI_API_KEY="your_api_key_here"
uv run --with google-genai python3 scripts/generate_tts.py \
  --voice Puck \
  --style "Bicara santai, ekspresif, panik komedi ala mahasiswa Indonesia" \
  --script my_script.txt \
  --out projects/My_Episode/assets/vo_full.wav
```

---

## 📁 Struktur Repositori

```text
animasi-2D-3D/
├── README.md                              # Halaman utama & showcase proyek
├── LICENSE                                # MIT License
├── docs/
│   └── WORKFLOW_AND_SKILLS.md             # Panduan mendalam workflow, tips performa & skill matrix
├── scripts/
│   └── generate_tts.py                    # Helper reusable Gemini TTS single-pass VO
├── demos/
│   ├── *_clip.gif                         # Animated highlight GIF untuk showcase README
│   ├── *_preview.mp4                      # Preview clip dengan audio (540x960)
│   └── grids/                             # Contact sheet storyboard QA (8-12 scene/episode)
└── projects/
    ├── Puasa_Setengah_Hari_CBR150R/       # Episode CBR 150R (50s, 8 scene, Puck VO)
    ├── Satu_Kelompok_Part1_v3/            # Episode Satu Kelompok Part 1 (35s, 10 scene)
    ├── Satu_Kelompok_Part3_4/             # Episode Satu Kelompok Part 3-4 Happy (60s, 12 scene)
    ├── Satu_Kelompok_Part3_4_SadEnding/   # Episode Satu Kelompok Part 3-4 Sad (72s, 11 scene)
    └── Demi_Kulkas_Emak/                 # Episode stickman 2D-in-3D (92s, 24 scene)
```

---

## 🤝 Contributing (Open Project)

Repositori ini terbuka buat siapa saja yang mau belajar, fork, atau menambahkan episode/efek 2D-in-3D baru:
1. Fork repo ini & duplikasi folder `projects/Puasa_Setengah_Hari_CBR150R` sebagai template starter paling baru.
2. Buat branch fitur/episode baru (`git checkout -b episode/judul-baru`).
3. Pastikan menyertakan preview grid QA (`demos/grids/`) & hindari meng-commit folder `build/` atau file API key / `.env`.
4. Buka Pull Request dengan deskripsi cerita + cuplikan preview grid!

---

## 📄 Lisensi

Dirilis di bawah lisensi **[MIT](LICENSE)** — bebas dipakai, dimodifikasi, dan dikembangkan untuk proyek belajar maupun produksi konten kreatif.
