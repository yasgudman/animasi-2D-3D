"""Safe single-instance renderer wrapper for Satu Kelompok Part 1 (v3).

Runs a single headless Chrome instance to avoid CPU saturation on shared hosts,
then muxes with build/master_audio_v2.wav into output/Satu_Kelompok_Part1_v3_1080x1920.mp4.
"""
import subprocess
import sys
import os

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

if __name__ == "__main__":
    subprocess.run([sys.executable, os.path.join(BASE_DIR, "render_frames.py"), "--mode", "full_mp4"], check=True)
