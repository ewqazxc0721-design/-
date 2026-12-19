# -*- coding: utf-8 -*-
"""Verify the actual decoded delivery files and publish a deterministic byte report."""
from pathlib import Path
from PIL import Image, ImageSequence
import hashlib, json, statistics

root = Path(__file__).resolve().parents[2]
manifest = json.loads((root / '训练动作库/media-manifest.json').read_text(encoding='utf-8'))
assets = manifest['assets']
errors = []


def animation_info(file):
    durations, pixels = [], set()
    with Image.open(file) as im:
        size, fmt = im.size, im.format
        if fmt.lower() != file.suffix[1:].lower():
            raise ValueError(f'{file.name} encoding does not match extension')
        for frame in ImageSequence.Iterator(im):
            frame.load()
            durations.append(int(frame.info.get('duration', 0)))
            pixels.add(hashlib.sha256(frame.convert('RGB').tobytes()).digest())
        loop = im.info.get('loop')
    if len(pixels) < 2 or min(durations) <= 0:
        raise ValueError(f'{file.name} has no motion or invalid timing')
    if fmt == 'AVIF':
        # Pillow omits the AVIF loop count. libavif writes a repeating edit
        # list and an indefinite track duration for infinite playback.
        raw = file.read_bytes()
        start, edit = raw.index(b'tkhd'), raw.index(b'elst')
        offset, width = (32, 8) if raw[start+4] == 1 else (24, 4)
        infinite = raw[start+offset:start+offset+width] == b'\xff' * width
        if not infinite or not (raw[edit+7] & 1):
            raise ValueError(f'{file.name} does not signal infinite playback')
        loop = 0
    return size, durations, loop


for source, asset in assets.items():
    try:
        original = root / source
        if (original.stat().st_size != asset['sourceBytes'] or
                hashlib.sha256(original.read_bytes()).hexdigest() != asset['sourceSha256']):
            raise ValueError('original digest changed')
        size, delays, loop = animation_info(original)
        if (size, len(delays), sum(delays), loop) != (
                (asset['width'], asset['height']), asset['frames'], asset['durationMs'], asset['loop']):
            raise ValueError('manifest metadata mismatch')
        for field in ('animation', 'avif', 'fallback'):
            file = root / asset[field]
            if file.stat().st_size != asset.get(field+'Bytes', asset['sourceBytes']):
                raise ValueError(f'{field} size mismatch')
            if file != original and animation_info(file) != (size, delays, loop):
                raise ValueError(f'{field} size, frames, timing or loop mismatch')
        poster = root / asset['poster']
        with Image.open(poster) as image:
            image.load()
            if image.format != 'WEBP' or image.n_frames != 1 or image.size != size or poster.stat().st_size != asset['posterBytes']:
                raise ValueError('poster mismatch')
    except (OSError, ValueError, KeyError) as exc:
        errors.append({'path': source, 'error': str(exc)})

values = list(assets.values())
gif = sum(a.get('fallbackBytes', a['sourceBytes']) for a in values)
webp = sum(a['animationBytes'] for a in values)
avif = sum(a['avifBytes'] for a in values)
posters = sum(a['posterBytes'] for a in values)
# Measured from the last pre-migration manifest. The six standalone JPEGs
# were outside it and are excluded from these comparisons.
previous = dict(commit='16bba4308b69553eed2dfbe266f785b47d03b89e', manifestEntries=97,
                gifFiles=89, gifBytes=51_145_151, preferredBytes=12_448_664, posterBytes=1_012_162)
report = {
    'date': manifest['generatedOn'], 'files': len(assets),
    'animatedFiles': sum(a['frames'] > 1 for a in values),
    'stillImages': sum(a['frames'] == 1 for a in values),
    'framesPerFormat': sum(a['frames'] for a in values),
    'originalBytes': sum(a['sourceBytes'] for a in values),
    'fallbackGifBytes': gif, 'webpBytes': webp, 'optimizedBytes': avif, 'posterBytes': posters,
    'medianAvifBytes': int(statistics.median(a['avifBytes'] for a in values)),
    'maxAvifBytes': max(a['avifBytes'] for a in values),
    'previousRelease': previous,
    'preferredReductionPercent': round(100*(1-avif/previous['preferredBytes']), 1),
    'webpReductionPercent': round(100*(1-webp/previous['preferredBytes']), 1),
    'gifReductionPercent': round(100*(1-gif/previous['gifBytes']), 1),
    'preferredWithPostersReductionPercent': round(100*(1-(avif+posters)/(previous['preferredBytes']+previous['posterBytes'])), 1),
    'dimensionsTimingAndLoopErrors': errors,
}
print(json.dumps(report, ensure_ascii=False, indent=2))
if errors:
    raise SystemExit(1)
(root/'docs/exercise-media-performance.json').write_bytes((json.dumps(report, ensure_ascii=False, indent=2)+'\n').encode('utf-8'))
