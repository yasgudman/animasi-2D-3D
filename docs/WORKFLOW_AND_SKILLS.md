# Panduan Lengkap Workflow & Skill: Open-Project Animasi 2D-in-3D

Dokumen ini adalah blueprint teknis dan kreatif untuk memproduksi animasi vertikal **2D-in-3D (`1080×1920 @ 30fps`)** secara reproducible dari kode, sebagaimana diterapkan di seluruh episode `animasi-2D-3D`.

---

## 1. Filosofi Desain: Animation-as-Code

Alih-alih mengedit timeline secara manual di software berat (After Effects / Blender), seluruh animasi dibangun sebagai **deterministic renderer**:

- **Pure Time Function:** `window.renderFrame(frameIdx)` menghitung posisi kamera, karakter, cahaya, partikel, dan subtitle murni dari `t = frameIdx / 30`. Tidak ada `requestAnimationFrame` drift.
- **2D-in-3D Look:** Karakter 2D chibi/vektor dengan outline tebal (`#1B1429`) ditempatkan di ruang 3D prosedural (jalan perspektif dengan vanishing point, lampu jalan membesar eksponensial, parallax 3-layer, volumetric light cone, dan refleksi kaca helm dinamis).
- **Zero External Asset Fragility:** Font `.woff2` disimpan lokal (`assets/fonts/`), ikon digambar pakai vektor Canvas (bukan emoji Unicode agar tidak jadi kotak `□` di server Linux), dan seluruh BGM/SFX disintesis secara matematis via Python DSP.

---

## 2. Pipeline Produksi 6 Fase

### Fase 1 — Penulisan Naskah & Beat Sheet
1. Tentukan durasi target (`35–75 detik` ideal untuk Reels/Shorts/TikTok).
2. Bagi cerita menjadi `8–12 scene` (`4–8 detik` per scene) agar ritme visual selalu bergerak.
3. Buat tabel **Visual & Audio Beat** untuk setiap scene:
   - Sudut kamera (Chase-Cam 3D, Cockpit POV, Side-Tracking Parallax, Close-up Visor, Spotlight Reveal).
   - Momen SFX penting di koordinat detik eksak (misal: notifikasi masuk di `6.4s`, shutter `CEKREK!` di `17.25s`, rem mendadak di `36.4–38.6s`).

### Fase 2 — Single-Pass AI Voiceover (`scripts/generate_tts.py`)
1. Gabungkan seluruh paragraf naskah dalam **satu panggilan TTS** (`gemini-2.5-flash-preview-tts` atau `gemini-2.5-pro-preview-tts`) dengan baris kosong antar paragraf.
2. **Kenapa Single-Pass?** Menghasilkan warna suara, level energi, dan konsistensi emosi yang jauh lebih natural dibandingkan generate terpisah per kalimat.
3. Jalankan `faster-whisper` pada raw WAV untuk mencatat timestamp awal/akhir setiap paragraf (biasanya terdapat jeda hening bersih `0.5–1.0s` antar paragraf).

### Fase 3 — Audio Mastering, Procedural BGM/SFX & Subtitle Lock (`build_audio.py`)
1. **Vocal Processing:** High-pass `85 Hz`, soft compressor, normalisasi RMS (`~0.33–0.35`), soft-clip `tanh`, dan trim jeda hening panjang (`trim_and_tighten_silences`) + `ffmpeg atempo` ringan (`<= 1.25x`) bila paragraf sedikit melebihi jendela scene.
2. **Procedural BGM & SFX (`NumPy` + `SciPy`):**
   - Sintesis BGM multi-section mengikuti emosi cerita (contoh: 128 BPM Synthwave -> Flashback ceria -> Horror drone -> Hard-cut comedy scratch).
   - Auto-ducking BGM (`~0.48–0.50`) yang dihaluskan dengan low-pass filter `6 Hz` setiap kali VO aktif.
   - Sintesis SFX prosedural tepat di timestamp visual (mesin 150cc 4-stroke harmonic stack, angin stereo, notifikasi WA, shutter kamera, Doppler whoosh, decit rem cakram, bantingan visor).
3. **Forced Millisecond Subtitle Alignment (`faster-whisper`):**
   - Simpan track VO final (`vo_only_50s.wav`), konversi ke `16 kHz` mono PCM, lalu muat sebagai `np.float32` (melewati bug decoder PyAV tertentu pada `faster-whisper`).
   - Transkripsi dengan `word_timestamps=True, vad_filter=False`.
   - Map kata-kata hasil Whisper ke teks naskah ejaan bersih per scene lewat **character-level `difflib.SequenceMatcher`** (`align_scene_words`), tambahkan lead-in `-0.03s`, pastikan interval non-overlapping, lalu inject otomatis ke `const SUBTITLES = [...]` di `scene_renderer.html`.

### Fase 4 — Pembuatan Engine Canvas (`scene_renderer.html`)
Praktik terbaik yang terbukti menjaga kualitas visual & kecepatan render:
- **Anti-Bottleneck Skia/Canvas:** **JANGAN pernah memasang `ctx.filter = "blur(...)"` di dalam loop gambar banyak path** — di software rendering Linux itu melambatkan render 50–100x! Gunakan radial gradient atau gambar sekali ke offscreen canvas lalu komposit.
- **Auto-Fit Subtitle:** Selalu cek `ctx.measureText(word).width`; bila melebihi `930px`, kecilkan font secara proporsional agar kata panjang tidak terpotong tepi layar.
- **Zero-Tofu Icons:** Jangan taruh emoji Unicode di `fillText()` — gambar ikon badge, tanda seru, tetes keringat, dan properti cerita langsung dengan Canvas Bezier/arc.
- **Transisi Dual-Layer:** Siapkan 2 offscreen canvas (`layerA`, `layerB`) untuk transisi sinematik (`zoom_morph`, `whip_pan`, `warm_wipe`, `flash_cut`, `cross_dissolve`).

### Fase 5 — Visual QA Contact Sheet (`--mode previews`)
- Sebelum render 1.500+ frame, selalu render 1 frame kunci per scene menjadi **contact sheet grid PNG** (`render_frames.py --mode previews`, hanya ~4 detik).
- Checklist QA wajib:
  - [ ] Tidak ada subtitle terpotong di kiri/kanan.
  - [ ] Tidak ada elemen HUD/badge yang bertabrakan dengan properti latar (mis. bulan, lampu, karakter).
  - [ ] Properti kunci cerita (mis. kantong ketoprak, foto bukti, layar chat) jelas terbaca di layar HP.
  - [ ] Tidak ada kotak tahu (`□`) atau fallback font yang salah.

### Fase 6 — Headless Chrome CDP Render & FFmpeg Mux (`--mode full_mp4`)
- Gunakan **1 instance Headless Chrome + 1 tab** melalui WebSocket CDP (`SimpleCDPClient`) dengan timeout eksplisit agar CPU VPS tidak jenuh.
- Tangkap frame sebagai `Page.captureScreenshot({"format": "jpeg", "quality": 96})` dan pipe langsung ke `stdin` FFmpeg (`-f image2pipe -vcodec mjpeg -r 30 -i - -c:v libx264 -preset medium -crf 18 -pix_fmt yuv420p`) — kecepatan ~5–7 fps pada 2-core CPU tanpa menghabiskan disk dengan ribuan PNG!
- Mux video dengan `master_audio_*.wav` menjadi AAC `192k` stereo + `-movflags +faststart`.
- Verifikasi dengan `ffprobe` (`h264`, `1080x1920`, `30fps`, `aac 44100Hz stereo`, durasi tepat), lalu hapus `/tmp/chrome_cdp_*` dan pastikan tidak ada proses Chrome/FFmpeg tertinggal.

---

## 3. Matriks Skill yang Dibutuhkan

| Domain | Skill Inti | Tools / Library | Output yang Dihasilkan |
|---|---|---|---|
| **Story & Pacing** | Penulisan naskah pendek, comedy/drama timing, shot list vertikal 9:16 | Markdown beat sheet | Struktur 8–12 scene + titik beat audio |
| **Visual Art & Rigging** | 2D vector illustration, 2.5D perspective math, color palette, typography hierarchy | HTML5 Canvas 2D, CSS local `.woff2` | `scene_renderer.html` |
| **Motion Design** | Easing curves, secondary motion (ayunan plastik, flapping hoodie, camera dive), transitions | JavaScript math helpers | Animasi 30fps yang terasa hidup |
| **Audio Production** | Prompting voice acting TTS, synth/filter DSP, BGM ducking, SFX timing | Gemini TTS, `numpy`, `scipy`, `ffmpeg` | `master_audio_*.wav` stereo 44.1kHz |
| **Subtitle Engineering** | Forced alignment, phonetic token normalization, visual word-pop rhythm | `faster-whisper`, `difflib` | `subtitles_*.json` sinkron milidetik |
| **Render Engineering** | Chrome DevTools Protocol (CDP), FFmpeg piping, Linux process/resource hygiene | Python `socket`, Chromium, `ffmpeg`, `uv` | Final `1080x1920` MP4 siap upload |

---

## 4. Tips Membuat Episode Baru dari Template

1. Salin `projects/Puasa_Setengah_Hari_CBR150R/` ke `projects/Judul_Episode_Baru/`.
2. Ganti raw VO di `assets/` menggunakan `scripts/generate_tts.py`.
3. Perbarui `SCENE_SPECS`, batas segmen Whisper, `KEY_WORDS`, dan fungsi BGM/SFX di `build_audio.py`.
4. Desain ulang scene di `scene_renderer.html`, jalankan `--mode previews`, inspeksi grid PNG, lalu jalankan `--mode full_mp4`.
