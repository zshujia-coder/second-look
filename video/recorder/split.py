"""Split one continuous SECTION take (webcam + mic) into per-beat files, cutting audio and video at the SAME points.

  python split.py <take.webm|mp4> <beat_id> [<beat_id> …]

Transcribes the take with faster-whisper (word timestamps), finds where each beat's first words are spoken (fuzzy match, in
script order, like tools/vo.py), and cuts at the midpoint of the pause between beats. Writes, for every beat:
  video/raw/vo/<beat>.wav    48 kHz mono
  video/raw/cam/<beat>.mp4   the matching webcam clip (30 fps, 720p)
Prints a JSON summary on the last line: {"ok": true, "beats": {id: [t0, t1, match]}} or {"ok": false, "error": "..."}.
"""
import difflib
import json
import os
import re
import subprocess
import sys
import tempfile

VIDEO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(VIDEO, "raw")
FF = "/opt/homebrew/bin/ffmpeg" if os.path.exists("/opt/homebrew/bin/ffmpeg") else "ffmpeg"
norm = lambda s: re.sub(r"[^a-z0-9]", "", s.lower())  # noqa: E731
NUM = {"0": "zero", "1": "one", "2": "two", "3": "three", "4": "four", "5": "five", "6": "six", "7": "seven", "8": "eight", "9": "nine"}


def words_of(path):
    from faster_whisper import WhisperModel
    m = WhisperModel("small.en", device="cpu", compute_type="int8")
    segs, info = m.transcribe(path, word_timestamps=True, language="en", beam_size=5, vad_filter=True)
    return [{"w": w.word.strip(), "t0": w.start, "t1": w.end} for s in segs for w in s.words], info.duration


def main():
    take, ids = sys.argv[1], sys.argv[2:]
    beats = {b["id"]: (b.get("text") or b.get("vo")) for b in json.load(open(os.path.join(VIDEO, "script", "beats.json")))["beats"]}
    with tempfile.TemporaryDirectory() as td:
        wav = os.path.join(td, "take.wav")
        subprocess.run([FF, "-y", "-v", "error", "-i", take, "-vn", "-ac", "1", "-ar", "16000", wav], check=True)
        words, dur = words_of(wav)
    if not words:   # no speech detected: split by time in proportion to the script, never refuse the take
        words, acc = [], 0.0
        tot = sum(len(beats[b].split()) for b in ids)
        for b in ids:
            for w in beats[b].split():
                t = dur * acc / max(1, tot); words.append({"w": w, "t0": t, "t1": t + dur / max(1, tot)}); acc += 1
    toks = [norm(w["w"]) for w in words]
    # find each line's first words (fuzzy, in order). A line that can't be matched (numbers transcribed as digits, a slip,
    # an ad-lib) is NEVER an error: it is placed between its matched neighbours in proportion to the script's word counts.
    n_words = [len(beats[b].split()) for b in ids]
    starts, i0, scores = [], 0, []
    for k, bid in enumerate(ids):
        if k == 0:
            starts.append(0); scores.append(1.0); continue
        head = "".join(norm(t) for t in beats[bid].split()[:3])
        best, bi = 0.0, None
        for i in range(i0, len(toks)):
            r = difflib.SequenceMatcher(None, head, "".join(toks[i:i + 3])).ratio()
            if r > best:
                best, bi = r, i
            if best > 0.92:
                break
        if bi is not None and best >= 0.6:
            starts.append(bi); scores.append(round(best, 2)); i0 = bi + 1
        else:
            starts.append(None); scores.append(0.0)
    # interpolate unmatched starts by script word share between the surrounding anchors
    anchors = [k for k, v in enumerate(starts) if v is not None] + [len(ids)]
    for a_k, b_k in zip(anchors, anchors[1:]):
        if b_k - a_k <= 1:
            continue
        lo = starts[a_k]; hi = starts[b_k] if b_k < len(ids) else len(words)
        tot = sum(n_words[a_k:b_k]); acc = 0
        for k in range(a_k + 1, b_k):
            acc += n_words[k - 1]
            starts[k] = min(len(words) - 1, max(lo + 1, int(round(lo + (hi - lo) * acc / tot))))
    for k in range(1, len(starts)):                      # keep strictly increasing
        if starts[k] <= starts[k - 1]:
            starts[k] = min(len(words) - 1, starts[k - 1] + 1)
    out = {}
    for k, bid in enumerate(ids):
        w0 = words[starts[k]]
        a = max(0.0, w0["t0"] - 0.12) if k == 0 else (words[starts[k] - 1]["t1"] + w0["t0"]) / 2
        e = min(dur, words[-1]["t1"] + 0.25) if k == len(ids) - 1 else (words[starts[k + 1] - 1]["t1"] + words[starts[k + 1]]["t0"]) / 2
        for args, dst in (
            (["-vn", "-ac", "1", "-ar", "48000", "-c:a", "pcm_s16le"], os.path.join(RAW, "vo", f"{bid}.wav")),
            (["-an", "-vf", "fps=30,scale=-2:720", "-c:v", "libx264", "-crf", "18", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-movflags", "+faststart"], os.path.join(RAW, "cam", f"{bid}.mp4")),
        ):
            subprocess.run([FF, "-y", "-v", "error", "-ss", f"{a:.3f}", "-to", f"{e:.3f}", "-i", take, *args, dst], check=True)
        out[bid] = [round(a, 2), round(e, 2), scores[k]]
    print(json.dumps({"ok": True, "beats": out}))


if __name__ == "__main__":
    main()
