# Satu Kelompok — Part 1 (v3 Upgraded Project)

Project animasi vertikal **1080x1920, 30 fps, 35 detik** berbasis HTML5 Canvas 2D-in-3D + Headless Chrome (CDP single-instance) + FFmpeg, menggunakan voice over master v2 (`assets/vo_full_v2.wav`).

## Peningkatan v3 dibanding v2
- **Latar 3D lebih hidup & berdimensi**:
  - Kelas 3D (Scene 1–4): langit-langit berlampu neon, jendela 3D ber-pemandangan langit & pohon kampus, mading & jam dinding, papan tulis bertekstur kapur + penghapus, lantai kayu berperspektif, podium kayu untuk Dosen (tidak lagi melayang), buku & pulpen di meja `KELOMPOK 7`, sinar matahari volumetrik + partikel debu melayang, serta blur depth-of-field setengah resolusi yang mulus.
  - Kamar malam 3D (Scene 6): dinding berperspektif dengan poster & rak buku, string fairy lights hangat, tirai jendela dengan bulan sabit & awan bergerak, nakas 3D + lampu tidur jamur (bukan setengah lingkaran melayang), pencahayaan 2-suhu (hangat lampu vs biru layar HP), serta dropdown autocomplete `palduy.pratama`.
  - Layar HP 3D (Scene 7–10): latar kamar malam blur bokeh di belakang HP ber-bezel metalik & kilau kaca, jam status bar meningkat dari `23:41 -> 00:38 -> 01:47 -> 02:13`, grid 3x3 berisi mini-ilustrasi adegan (bukan kepala polos), tangan & jempol kartun lengkap dengan lengan piyama, kaca pembesar dengan lock-on `"KETEMU!! ✨"` di foto grup 2023, serta klimaks `02.13` dengan tetes keringat, gemetar, pulse merah pada `♡`, speed-lines freeze frame, dan endcard `"Bersambung..."`.
- **Karakter 2D cel-shaded lebih ekspresif**:
  - Shading bertingkat, highlight rambut anime, rim-light matahari/HP, gerakan rambut halus, perbaikan proporsi Scene 5 (bahu + syal merah tampak rapi, refleksi siluet Palduy di mata berbinar Nara), perbaikan transparansi meja Scene 4, dan tangan topang dagu Scene 3.
- **Tipografi & Sinkronisasi**:
  - Bundling lokal font `Fredoka` + `Plus Jakarta Sans` (`assets/fonts/`), warna subtitle dinamis per emosi, dan sinkronisasi SFX baru (autocomplete pop, tap `Mengikuti`, tick jam ke-3 sebelum freeze).

## Cara Menjalankan
```bash
uv run --with numpy --with scipy --with pillow python3 build_audio_v2.py
uv run --with numpy --with scipy --with pillow python3 render_frames.py --mode previews
uv run --with numpy --with scipy --with pillow python3 render_frames.py --mode full_mp4
```
Hasil akhir tersimpan di `output/Satu_Kelompok_Part1_v3_1080x1920.mp4`.
