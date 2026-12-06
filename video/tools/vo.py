#!/usr/bin/env python3
"""VO → per-beat wavs + word timings + the film's timeline.

    PY=~/Desktop/untitled\ folder/.venv/bin/python
    $PY video/tools/vo.py            # voice: raw/vo/<beat>.wav per beat (the recorder, video/recorder) where present, Kokoro for the rest;
                                     # raw/vo_final.wav (one take) only if there are no per-beat takes
    $PY video/tools/vo.py --kokoro   # force the Kokoro draft (am_puck @1.22) even if the owner's take exists

Writes
  video/public/secondlook/vo/<beat>.wav                     the voice the film plays (24 kHz mono, -16 LUFS)
  codepop/src/secondlook/data/timeline.json                 beat starts, word times, total length (seconds)
  codepop/public/secondlook_vo/{<beat>.wav, manifest.json}  what codepop/scripts/soundtrack.py reads (60 fps frames)

The timeline is rebuilt from whatever voice is used, so swapping in the owner's recording re-times every scene.
Per-beat takes from the recorder are ALREADY trimmed to the speech with the same cut as their webcam clip (raw/cam/<beat>.mp4), so
they are never trimmed or time-stretched here: only filtered and levelled, so the picture-in-picture stays in sync. Each such beat
records `cam` in the timeline and its clip is copied to video/public/secondlook/cam/<beat>.mp4 (the film plays it from the beat's voice
start, muted; the sound is this wav). The first beat has
pre = 0 and is trimmed to its first sample over the noise floor, so the voice starts on frame 0 (reelgorithm: frame zero).
"""
import json, os, re, shutil, subprocess, sys, warnings
warnings.filterwarnings("ignore")
import numpy as np
import soundfile as sf

HERE = os.path.dirname(os.path.abspath(__file__))
VIDEO = os.path.dirname(HERE)
CODEPOP = os.path.expanduser("~/Desktop/untitled folder/codepop")
BEATS = json.load(open(os.path.join(VIDEO, "script", "beats.json")))
FILM = json.load(open(os.path.join(VIDEO, "script", "film.json")))
OUT = os.path.join(VIDEO, "public", "secondlook", "vo")
SOUND_VO = os.path.join(CODEPOP, "public", "secondlook_vo")
TIMELINE = os.path.join(CODEPOP, "src", "secondlook", "data", "timeline.json")
SR = 24000
FF = "/opt/homebrew/bin/ffmpeg" if os.path.exists("/opt/homebrew/bin/ffmpeg") else "ffmpeg"
MAX_S = 120.0


def norm(s):
    return re.sub(r"[^a-z0-9]", "", s.lower())


def load(path):
    import librosa
    y, _ = librosa.load(path, sr=SR, mono=True)
    return y.astype(np.float64)


def trim(x, thresh=0.008, lead=0.06, tail=0.08):
    idx = np.flatnonzero(np.abs(x) > thresh)
    if idx.size == 0:
        return x
    return x[max(0, idx[0] - int(lead * SR)): min(len(x), idx[-1] + int(tail * SR))]


def master(x, lead=0.06, keep_length=False):
    """80 Hz high-pass, -16 LUFS, peak ≤ -1 dBFS. Nothing else: the draft is for timing, the owner's take is his.
    keep_length: a recorder take (already trimmed with its webcam clip) keeps every sample, so voice and picture stay in sync."""
    import pyloudnorm as pyln
    a = np.exp(-2 * np.pi * 80 / SR)
    for _ in range(2):
        y = np.empty_like(x); run = 0.0
        for i, v in enumerate(x):
            run = a * run + (1 - a) * v; y[i] = run
        x = x - y
    if not keep_length:
        x = trim(x, lead=lead)
    lufs = pyln.Meter(SR).integrated_loudness(x)
    x = x * 10 ** ((-16 - lufs) / 20)
    pk = np.abs(x).max()
    if pk > 0.89:
        x *= 0.89 / pk
    return x


def kokoro(beats):
    from kokoro import KPipeline
    v = BEATS["voice"]
    pipe = KPipeline(lang_code="a")
    out = {}
    for b in beats:
        chunks = [a for _, _, a in pipe(b["text"], voice=v["voice"], speed=v["speed"])]
        out[b["id"]] = np.concatenate(chunks).astype(np.float64)
        print(f"  kokoro {b['id']:10} {len(out[b['id']]) / SR:5.2f} s")
    return out


_model = None


def whisper(x):
    global _model
    from faster_whisper import WhisperModel
    if _model is None:
        _model = WhisperModel("small.en", device="cpu", compute_type="int8")
    path = os.path.join(OUT, "_tmp.wav")
    sf.write(path, x.astype(np.float32), SR)
    segs, _ = _model.transcribe(path, word_timestamps=True, language="en", beam_size=5)
    words = [{"w": w.word.strip(), "t0": round(w.start, 3), "t1": round(w.end, 3)} for s in segs for w in s.words]
    os.remove(path)
    return words


def split_final(path, beats):
    """cut the owner's single take at each beat's first words (fuzzy match, in order)"""
    import difflib
    x = load(path)
    words = whisper(x)
    toks = [norm(w["w"]) for w in words]
    starts, i0 = [], 0
    for b in beats:
        head = "".join(norm(t) for t in b["text"].split()[:3])
        best, bi = 0.0, None
        for i in range(i0, len(toks)):
            r = difflib.SequenceMatcher(None, head, "".join(toks[i:i + 3])).ratio()
            if r > best:
                best, bi = r, i
            if best > 0.92:
                break
        if bi is None or best < 0.55:
            sys.exit(f"✗ vo_final.wav: could not find the start of beat '{b['id']}' (\"{b['text'][:40]}…\", best match {best:.2f}). "
                     "Read the script as written, or drop per-beat files in raw/vo/<beat>.wav instead.")
        starts.append(bi); i0 = bi + 1
    out = {}
    for k, b in enumerate(beats):
        w0 = words[starts[k]]
        a = w0["t0"] - 0.08 if k == 0 else (words[starts[k] - 1]["t1"] + w0["t0"]) / 2
        e = len(x) / SR if k == len(beats) - 1 else (words[starts[k + 1] - 1]["t1"] + words[starts[k + 1]]["t0"]) / 2
        out[b["id"]] = x[int(max(0, a) * SR): int(e * SR)]
        print(f"  final  {b['id']:10} {a:7.2f} → {e:7.2f} s  (match {difflib.SequenceMatcher(None, ''.join(norm(t) for t in b['text'].split()[:3]), ''.join(toks[starts[k]:starts[k] + 3])).ratio():.2f})")
    return out


def main():
    # torch (via faster-whisper) must be imported BEFORE librosa: librosa's lazy submodules (resampy → pkg_resources, absent from this
    # venv) break torch's import otherwise. Order the imports; never install into the shared venv.
    import faster_whisper  # noqa: F401
    beats = BEATS["beats"]
    os.makedirs(OUT, exist_ok=True)
    final = os.path.join(VIDEO, "raw", "vo_final.wav")
    force = "--kokoro" in sys.argv
    per = {b["id"]: os.path.join(VIDEO, "raw", "vo", f"{b['id']}.wav") for b in beats}
    have = {k: p for k, p in per.items() if os.path.exists(p)} if not force else {}
    if os.path.exists(final) and not force and not have:
        src, raw = "owner: raw/vo_final.wav", split_final(final, beats)
    else:
        need = [b for b in beats if b["id"] not in have]
        # Kokoro FIRST: librosa (used to load the takes) registers lazy submodules (resampy → pkg_resources, absent from this venv) that
        # torch's import of kokoro then trips over. Never install into the shared venv: order the imports instead.
        raw = kokoro(need) if need else {}
        raw.update({k: load(p) for k, p in have.items()})
        src = "kokoro am_puck @%s" % BEATS["voice"]["speed"] if not have else f"owner per-beat ({len(have)}) + kokoro ({len(need)})"

    tl, cursor = [], 0.0
    os.makedirs(SOUND_VO, exist_ok=True)
    CAM_OUT = os.path.join(VIDEO, "public", "secondlook", "cam")
    os.makedirs(CAM_OUT, exist_ok=True)
    for f in os.listdir(CAM_OUT):
        os.remove(os.path.join(CAM_OUT, f))
    # ALL beats recorded (owner 12-05, three continuous takes split at pause midpoints): no added gaps, the takes butt together. If that
    # runs over FIT_S, every take's leading/trailing silence is cut to TAIL_S, the IDENTICAL cut applied to its webcam clip (cut points on
    # the clip's 1/30 s frame grid, so picture and voice stay locked). The first beat's lead is always cut (voice on frame 0). Never stretched.
    FIT_S, TAIL_S, CAM_FPS = 119.5, 0.1, 30
    tight = len(have) == len(beats)
    def speech_span(x):
        fr = int(0.02 * SR); n = len(x) // fr
        if n == 0: return 0.0, len(x) / SR
        rms = np.sqrt((x[:n * fr].reshape(n, fr) ** 2).mean(1)); on = np.flatnonzero(rms > rms.max() * 10 ** (-38 / 20))
        return (on[0] * fr / SR, (on[-1] + 1) * fr / SR) if on.size else (0.0, len(x) / SR)
    cuts = {}
    if tight:
        total0 = sum(len(raw[b["id"]]) / SR for b in beats)
        trim_all = total0 > FIT_S
        for k, b in enumerate(beats):
            L = len(raw[b["id"]]) / SR; s0, s1 = speech_span(raw[b["id"]])
            a = max(0.0, s0 - TAIL_S) if (trim_all or k == 0) else 0.0
            e = min(L, s1 + TAIL_S) if trim_all else L
            a = np.floor(a * CAM_FPS) / CAM_FPS; e = min(L, np.ceil(e * CAM_FPS) / CAM_FPS)
            if a > 0 or e < L: cuts[b["id"]] = (a, e)
        print(f"  takes: {total0:.1f} s butted together" + (f" > {FIT_S} s: silences trimmed to {TAIL_S} s on {len(cuts)} beats (voice + cam, same cut)" if trim_all else ""))
    for b in beats:
        take = b["id"] in have
        xr = raw[b["id"]]
        if b["id"] in cuts:
            a, e = cuts[b["id"]]; xr = xr[int(round(a * SR)): int(round(e * SR))]
        x = master(xr, lead=0.004 if b is beats[0] else 0.06, keep_length=take)
        cam_src = os.path.join(VIDEO, "raw", "cam", f"{b['id']}.mp4")
        cam = None
        if take and os.path.exists(cam_src):
            dst = os.path.join(CAM_OUT, f"{b['id']}.mp4")
            if b["id"] in cuts:
                a, e = cuts[b["id"]]
                subprocess.run([FF, "-v", "error", "-y", "-i", cam_src, "-ss", f"{a:.4f}", "-t", f"{e - a:.4f}", "-an", "-c:v", "libx264", "-crf", "18",
                                "-pix_fmt", "yuv420p", "-r", str(CAM_FPS), dst], check=True)
            else:
                shutil.copy(cam_src, dst)
            cam = f"secondlook/cam/{b['id']}.mp4"
        sf.write(os.path.join(OUT, f"{b['id']}.wav"), x.astype(np.float32), SR, subtype="PCM_16")
        shutil.copy(os.path.join(OUT, f"{b['id']}.wav"), os.path.join(SOUND_VO, f"{b['id']}.wav"))
        words = whisper(x)
        dur = len(x) / SR
        pre = 0.0 if tight else b["pre"]
        vo = cursor + pre
        end = vo + dur if tight else max(vo + dur + b["post"], cursor + b["min"])
        if tight and b is beats[-1]:
            end = vo + dur + max(0.0, min(1.2, FIT_S - (vo + dur)))     # the end card holds what is left under the cap, nothing more
        tl.append({"id": b["id"], "start": round(cursor, 3), "vo": round(vo, 3), "dur": round(dur, 3), "end": round(end, 3),
                   "text": b["text"], "words": words, "take": take, "cam": cam})
        print(f"  {b['id']:10} {cursor:6.2f} → {end:6.2f}  voice {dur:5.2f} s  {len(b['text'].split()):3} w  {'take' + (' + cam' if cam else '') if take else 'kokoro'}")
        cursor = end
    total = round(cursor, 3)
    json.dump({"source": src, "total": total, "beats": tl}, open(TIMELINE, "w"), indent=1)
    man = {"fps": 60, "voice": src, "totalFrames": int(round(total * 60)),
           "beats": [{"beat": t["id"], "file": f"secondlook_vo/{t['id']}.wav", "startFrame": int(round(t["vo"] * 60)),
                      "durFrames": int(round((t["end"] - t["vo"]) * 60)), "seconds": t["dur"], "text": t["text"],
                      "words": [{"w": w["w"], "t0": w["t0"]} for w in t["words"]]} for t in tl]}
    json.dump(man, open(os.path.join(SOUND_VO, "manifest.json"), "w"), indent=1)
    words = sum(len(b["text"].split()) for b in beats)
    print(f"\n  voice: {src}\n  {words} words · film {total:.1f} s" + ("" if total <= MAX_S else f"   ⚠ OVER THE {MAX_S:.0f} s CAP: rendering anyway (owner 12-05: warn, don't fail)"))
    print(f"  → {os.path.relpath(TIMELINE, CODEPOP)}")


if __name__ == "__main__":
    main()
