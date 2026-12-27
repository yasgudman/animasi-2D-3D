# Satu Kelompok — Part 3 + Part 4 (Combined 60s Project)

Project animasi vertikal **1080x1920, 30 fps, 60 detik (1800 frame)** berbasis HTML5 Canvas 2D-in-3D + Headless Chrome (CDP single-instance) + FFmpeg. Menggunakan ulang engine dan seluruh fungsi karakter (`drawNara`, `drawPalduy`, `drawDosenAtPodium`, `drawChibiAvatar`) serta latar 3D dari Part 1.

## Alur Cerita (60 Detik, 10 Scene)
### PART 3 — KETAHUAN (0–30s)
1. **0–5s**: Lanjutan freeze `02.13`: jempol kepleset, hati jadi merah, kamera sentak.
2. **5–10s**: Close-up Nara panik, keringat, kamera goyang, tap "unlike" berkali-kali.
3. **10–15s**: Layar kunci `02.14`, notif `resbob_aja` ke Palduy: *"Dul, ada yg like foto lu taun 2023, siapa nih?"*
4. **15–22s**: Jam `07.02`, Nara cari `palduy.pratama`: *"Pengguna tidak ditemukan"*, hati retak.
5. **22–30s**: Kelas warna pudar. Nara murung di meja `KELOMPOK 7`, Palduy lewat tanpa nengok.

### PART 4 — NGAKU SALAH (30–60s)
6. **30–36s**: Malam. Notif turun dari atas, di-tap, chat gaya WhatsApp zoom membesar; ketik, hapus, ketik lagi dengan tombol keyboard menyala.
7. **36–44s**: Terkirim (tombol kirim membal, bubble meluncur dengan efek pop + swoosh): *"Dul, ini Nara Kelompok 7. Yang semalem kepencet like itu gua. Gua stalk kejauhan. Maaf ya, bikin lu risih."* + status pesan `jam berputar -> centang 1 -> centang 2 abu -> centang 2 biru` (jeda 0.5 detik).
8. **44–49s**: Zoom ke centang biru -> `"mengetik..."` + tiga titik memantul, hening, detak jantung, sisipan 1 detik wajah Nara deg-degan.
9. **49–55s**: Balasan putih di kiri masuk satu-satu (chat lama naik halus): *"Jujur kaget. Tapi makasih udah ngomong."* lalu *"Lain kali kalo mau tau apa-apa, tanya gua aja."*
10. **55–60s**: Notif `"palduy.pratama mulai mengikuti Anda"`, mata Nara berbinar, `"TAMAT"`.

## Catatan Aset Opsional
- **`assets/logo-wa.png`**: Jika file ini diletakkan di `assets/logo-wa.png`, renderer otomatis menampilkannya apa adanya (tanpa digambar ulang atau diubah warnanya) sebagai intro 1 detik sebelum chat.
- **`assets/vo_full_part34.wav`**: Rekaman voice over sekali jalan suara **Leda** (`gemini-2.5-flash-preview-tts`, 24kHz mono PCM, konsisten dengan Part 1).

## Cara Menjalankan
```bash
uv run --with numpy --with scipy --with pillow python3 build_audio.py
uv run --with numpy --with scipy --with pillow python3 render_frames.py --mode previews
nice -n 10 uv run --with numpy --with scipy --with pillow python3 render_frames.py --mode full_mp4
```
Hasil akhir tersimpan di `output/Satu_Kelompok_Part3_4_1080x1920.mp4`.
