#!/usr/bin/env python3
"""
Reusable Single-Pass Gemini TTS Voiceover Generator for animasi-2D-3D.

Requires:
  export GEMINI_API_KEY="your-key"
Run:
  uv run --with google-genai python3 scripts/generate_tts.py \
    --voice Puck \
    --style "Bicara santai, panik komedi ala mahasiswa Indonesia" \
    --script script.txt \
    --out assets/vo_full.wav
"""
import argparse
import os
import wave
from google import genai
from google.genai import types


def main():
    parser = argparse.ArgumentParser(description="Generate single-pass WAV voiceover with Gemini TTS")
    parser.add_argument("--script", required=True, help="Path to UTF-8 text script (blank lines between scenes)")
    parser.add_argument("--out", required=True, help="Output 24kHz mono PCM WAV path")
    parser.add_argument("--voice", default="Puck", help="Gemini prebuilt voice (e.g., Puck, Leda, Kore, Fenrir)")
    parser.add_argument("--model", default="gemini-2.5-flash-preview-tts", help="Gemini TTS model ID")
    parser.add_argument("--style", default="Bicara natural dalam bahasa Indonesia dengan jeda jelas antar paragraf.")
    args = parser.parse_args()

    api_key = os.environ.get("GEMINI_API_KEY")
    if not api_key:
        raise SystemExit("ERROR: Set GEMINI_API_KEY environment variable first.")

    with open(args.script, encoding="utf-8") as f:
        script_text = f.read().strip()

    prompt = (
        f"Arahan gaya suara: {args.style}\n"
        "Bacakan seluruh teks berikut secara berurutan dengan jeda sekitar 0.8 detik di setiap ganti paragraf. "
        "Jangan tambahkan komentar pembuka atau penutup.\n\n"
        f"{script_text}"
    )

    client = genai.Client(api_key=api_key)
    resp = client.models.generate_content(
        model=args.model,
        contents=prompt,
        config=types.GenerateContentConfig(
            response_modalities=["AUDIO"],
            speech_config=types.SpeechConfig(
                voice_config=types.VoiceConfig(
                    prebuilt_voice_config=types.PrebuiltVoiceConfig(voice_name=args.voice)
                )
            ),
        ),
    )

    pcm_data = None
    for cand in resp.candidates or []:
        for part in cand.content.parts or []:
            if getattr(part, "inline_data", None) and part.inline_data.data:
                pcm_data = part.inline_data.data
                break
        if pcm_data:
            break

    if not pcm_data:
        raise RuntimeError("No audio returned from Gemini TTS response.")

    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    with wave.open(args.out, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(24000)
        wf.writeframes(pcm_data)

    dur = len(pcm_data) / (24000 * 2)
    print(f"Saved {args.out} ({dur:.2f}s, 24kHz mono PCM, voice={args.voice})")


if __name__ == "__main__":
    main()
