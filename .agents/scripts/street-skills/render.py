"""Render original motion diagrams; no third-party illustrations or video required."""

import concurrent.futures
import hashlib
import importlib
import io
import json
import sys
from math import cos, pi
from pathlib import Path

from motion import fit
from PIL import Image, ImageSequence

root = Path(__file__).resolve().parents[3]
catalogue = json.loads((root / "训练动作库/actions.json").read_text(encoding="utf-8"))
actions = {
    a["exerciseKey"]: a
    for a in catalogue["actions"]
    if a.get("media", {}).get("approvalReceipt")
    == "media-review/2026-12-27-street/release-review.json"
}
if len(sys.argv) < 2:
    raise SystemExit("Usage: python render.py OUTPUT_DIR [fl|pl|oap|exercise-key ...]")
out = Path(sys.argv[1]).resolve()
if out.is_relative_to(root):
    raise SystemExit("Choose a staging directory outside the site.")
out.mkdir(exist_ok=True, parents=True)


def render(key):
    group = key.split("-")[0]
    mod = importlib.import_module(group + "_motion")
    action = actions[key]
    hold = action["recordingMode"] == "time"
    down = key.endswith("negative")
    steps = (
        4
        if hold
        else 17
        if down
        else 14
        if key.endswith("switches") or key == "pl-l-tuck"
        else 12
    )
    poses = [mod.pose(key, 0.5 - 0.5 * cos(pi * j / steps)) for j in range(steps + 1)]
    box = fit(poses)
    samples = [s.draw(box) for s in poses]
    order = list(range(steps + 1)) + ([] if down else list(range(steps - 1, 0, -1)))
    frames = [samples[i] for i in order]
    dt = [
        (460 if i in (0, steps) else 300)
        if hold
        else ((500 if i == steps else 320) if i in (0, steps) else 150)
        if down
        else (270 if i in (0, steps) else (110 if j > steps else 90))
        for j, i in enumerate(order)
    ]
    stem = "ai_" + key.replace("-", "_") + "_20261227"

    def save(fmt, seq, **o):
        b = io.BytesIO()
        seq[0].save(
            b,
            format=fmt,
            save_all=True,
            append_images=seq[1:],
            duration=dt,
            loop=0,
            **o,
        )
        return b.getvalue()

    # A shared palette avoids flickering between otherwise identical areas.
    swatch = Image.new("RGB", (360, 360 * len(samples)))
    for i, x in enumerate(samples):
        swatch.paste(x, (0, i * 360))
    palette = swatch.quantize(colors=128, method=Image.Quantize.MEDIANCUT)
    gif = [x.quantize(palette=palette, dither=Image.Dither.NONE) for x in samples]
    src = save("GIF", [gif[i] for i in order], optimize=False, disposal=1)
    webp = save("WEBP", frames, quality=85, method=4, minimize_size=True)
    avif = save("AVIF", frames, quality=58, speed=6, max_threads=1)
    if len(avif) >= len(webp):
        avif = save("AVIF", frames, quality=49, speed=5, max_threads=1)
    if len(webp) >= len(src):
        webp = save("WEBP", frames, quality=78, method=6, minimize_size=True)
    b = io.BytesIO()
    frames[0].save(b, format="WEBP", quality=87, method=5)
    poster = b.getvalue()
    files = {"source": src, "animation": webp, "avif": avif, "poster": poster}
    sha = {x + "Sha256": hashlib.sha256(buf).hexdigest() for x, buf in files.items()}
    base = "gifs/optimized/" + stem + "-" + sha["sourceSha256"][:12]
    path = "gifs/" + stem + ".gif"
    entry = {
        "animation": base + ".webp",
        "poster": base + "-poster.webp",
        "fallback": path,
        "width": 360,
        "height": 360,
        "frames": len(frames),
        "durationMs": sum(dt),
        "loop": 0,
        "sourceBytes": len(src),
        "animationBytes": len(webp),
        "posterBytes": len(poster),
        "sourceSha256": sha["sourceSha256"],
        "avif": base + ".avif",
        "avifBytes": len(avif),
        "fallbackBytes": len(src),
    }
    sample = dict(
        sampleId="ai-20261227-" + key,
        exerciseKey=key,
        name=action["displayName"],
        kind="ai-generated",
        role="primary",
        path=path,
        **sha,
    )
    meta = {
        "sample": sample,
        "entry": entry,
        "sequence": {
            "sampleId": sample["sampleId"],
            "motion": "hold" if hold else "eccentric" if down else "dynamic",
            "frames": len(dt),
            "durationMs": dt,
            "order": order,
        },
    }
    errors = []
    for k, buf in files.items():
        f = out / (key + "." + k)
        f.write_bytes(buf)
        if k == "poster":
            continue
        im = Image.open(io.BytesIO(buf))
        times = []
        hashes = set()
        for img in ImageSequence.Iterator(im):
            img.load()
            times.append(img.info.get("duration", 0))
            hashes.add(hashlib.sha256(img.convert("RGB").tobytes()).digest())
        if times != dt or len(hashes) < 2:
            errors.append([k, len(times), len(hashes), times])
    if not len(avif) < len(webp) <= len(src):
        errors.append("size")
    (out / (key + ".json")).write_text(
        json.dumps(meta, ensure_ascii=False), encoding="utf-8"
    )
    return key, len(src), len(webp), len(avif), errors


if __name__ == "__main__":
    select = [
        k
        for k in actions
        if any(k == p or k.startswith(p + "-") for p in sys.argv[2:])
        or len(sys.argv) == 2
    ]
    with concurrent.futures.ProcessPoolExecutor(max_workers=6) as pool:
        if not select:
            raise SystemExit("No matching exercises")
        for result in pool.map(render, select):
            print(result, flush=True)
            if result[-1]:
                raise SystemExit("Check frame timing and output sizes")
