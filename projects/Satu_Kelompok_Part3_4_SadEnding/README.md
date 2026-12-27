# Satu Kelompok — Part 3 + Part 4 (Alternate Sad Ending — Opsi 2, 72s)

Project animasi vertikal **1080x1920, 30 fps, 72 detik (2.160 frame)** berbasis HTML5 Canvas 2D-in-3D + Headless Chrome (single-instance CDP) + FFmpeg, dengan voice over asli **Leda** (`gemini-2.5-flash-preview-tts`, single-pass).

## Plot Twist Sad Ending (Opsi 2 — Pacar Kedokteran)
- **Scene 1–8 (0–49s):** Alur lengkap Part 3 (kepleset like `02:13`, panik tap unlike, layar kunci `02:14` `resbob_aja`, pagi `07:02` di-block, kelas warna pudar) & build-up chat WhatsApp Part 4 (notif turun → tap → zoom chat, ketik-hapus-ketik, kirim swoosh pop, status `jam → ✓ → ✓✓ abu → ✓✓ biru` jeda 0,5s, `"mengetik..."`, hening + detak jantung + 1,45s cutaway wajah Nara deg-degan).
- **Scene 9 (49–56s):** Balasan WA: *"Haha santai Nar, udah gua unblock kok."* (sempat lega) → *"Cuma kemarin cewek gua sempet nanya siapa yang like, jadi gua private bentar."* (gut punch!).
- **Scene 10 (56–62s):** Koridor kampus 3D — fake-out senyum shoujo pink Palduy (callback Part 1!) → kamera pan kanan mengungkap **pacar Palduy anak Fakultas Kedokteran** (jas putih kedokteran + stetoskop + buku anatomi + plang `FAKULTAS KEDOKTERAN`), lalu warna pink perlahan luntur jadi kelabu dingin.
- **Scene 11 (62–67.5s):** Close-up Nara di koridor pudar dengan setetes air mata + kelopak pudar berguguran: *"Ternyata dari awal... gua cuma figuran di cerita orang."*
- **Scene 12 (67.5–72s):** Closing card melankolis **`TAMAT`** — *"— cuma satu kelompok, beda cerita."*

## Cara Menjalankan
```bash
uv run --with numpy --with scipy python3 build_audio.py
uv run --with numpy --with scipy --with pillow python3 render_frames.py --mode previews
nice -n 10 uv run --with numpy --with scipy --with pillow python3 render_frames.py --mode full_mp4
```
