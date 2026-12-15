"""Λόγος σε κείμενο, με τον χρόνο κάθε λέξης.

ΓΙΑΤΙ ΣΕ ΚΟΜΜΑΤΙΑ: ο faster-whisper φορτώνει ΟΛΟ το αρχείο στη μνήμη
πριν αρχίσει. Σε 47λεπτο ζήτησε 845 MB σε έναν πίνακα και σκότωσε τη
δουλειά με ArrayMemoryError σε μηχάνημα με 16 GB. Τα κομμάτια των δέκα
λεπτών το λύνουν και δίνουν και πρόοδο στην οθόνη.

    python editing/whisper.py <ήχος> <έξοδος.json> [μοντέλο]
"""

import json
import os
import subprocess
import sys
import time

from faster_whisper import WhisperModel

KOMMATI = 600          # δευτερόλεπτα ανά κομμάτι
MONTELO = "medium"     # «large-v3» για υπότιτλους, «medium» για το ψαλίδι


def ffmpeg():
    apo_env = os.environ.get("FFMPEG")
    if apo_env:
        return apo_env

    winget = os.path.join(
        os.environ.get("LOCALAPPDATA", ""), "Microsoft", "WinGet", "Packages",
        "Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe",
        "ffmpeg-9.1-full_build", "bin", "ffmpeg.exe",
    )
    return winget if os.path.exists(winget) else "ffmpeg"


def kopse(pigi, fakelos):
    """16 kHz μονοφωνικά κομμάτια — ό,τι ακριβώς θέλει το μοντέλο."""
    os.makedirs(fakelos, exist_ok=True)
    for palio in os.listdir(fakelos):
        if palio.endswith(".wav"):
            os.remove(os.path.join(fakelos, palio))

    subprocess.run([
        ffmpeg(), "-y", "-v", "error", "-i", pigi,
        "-ar", "16000", "-ac", "1",
        "-f", "segment", "-segment_time", str(KOMMATI),
        "-c:a", "pcm_s16le",
        os.path.join(fakelos, "part%03d.wav"),
    ], check=True)

    return sorted(f for f in os.listdir(fakelos) if f.endswith(".wav"))


def main():
    if len(sys.argv) < 3:
        print(__doc__)
        sys.exit(1)

    pigi, exodos = sys.argv[1], sys.argv[2]
    montelo = sys.argv[3] if len(sys.argv) > 3 else MONTELO

    fakelos = os.path.join(os.path.dirname(os.path.abspath(exodos)), "kommatia")
    parts = kopse(pigi, fakelos)
    print(f"{len(parts)} κομμάτια", flush=True)

    t0 = time.time()
    # int8: τρέχει σε επεξεργαστή χωρίς κάρτα γραφικών και χωρεί στη
    # μνήμη. Σε μηχάνημα με κάρτα, device="cuda" είναι πολλαπλάσια πιο
    # γρήγορο.
    model = WhisperModel(montelo, device="cpu", compute_type="int8")

    data = []
    for i, name in enumerate(parts):
        metatopisi = i * KOMMATI
        segments, _ = model.transcribe(
            os.path.join(fakelos, name),
            language="el",
            word_timestamps=True,
            vad_filter=True,
            beam_size=5,
        )

        for seg in segments:
            data.append({
                "start": round(seg.start + metatopisi, 3),
                "end": round(seg.end + metatopisi, 3),
                "text": seg.text,
                "words": [
                    {"w": w.word, "s": round(w.start + metatopisi, 3),
                     "e": round(w.end + metatopisi, 3),
                     "p": round(w.probability, 3)}
                    for w in (seg.words or [])
                ],
            })

        perasan = time.time() - t0
        print(f"  κομμάτι {i + 1}/{len(parts)} — {len(data)} τμήματα, "
              f"{perasan / 60:.0f}′ ως τώρα", flush=True)

    with open(exodos, "w", encoding="utf-8") as f:
        json.dump({"montelo": montelo, "segments": data}, f,
                  ensure_ascii=False, indent=1)

    lexeis = sum(len(s["words"]) for s in data)
    print(f"ΕΤΟΙΜΟ — {len(data)} τμήματα, {lexeis} λέξεις, "
          f"{(time.time() - t0) / 60:.0f}′ συνολικά")


if __name__ == "__main__":
    main()
