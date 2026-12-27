# -*- coding: utf-8 -*-
"""Read-only GitHub Pages checks against the local Git commit, including every delivery format."""
import argparse
import concurrent.futures
import hashlib
import http.client
import json
from pathlib import Path
import subprocess
import threading
import time
import urllib.parse
import urllib.request

ROOT = Path(__file__).resolve().parents[2]
BASE = 'https://ewqazxc0721-design.github.io/-/'
RUNTIME = [
    'index.html', 'index-liquid-glass-functional.html', 'sw.js',
    'exercise-media.js', 'exercise-media.css', 'training-app.js',
    'training-core.js', 'training-ui.js', 'mcp-plan.js',
    '训练动作库/actions.json', '训练动作库/media-manifest.json',
    'media-review/2026-12-19-ai/release-review.json',
    'media-review/2026-12-19-ai/generation.json',
    'media-review/2026-12-27-anatomy/release-review.json',
    'media-review/2026-12-27-anatomy/generation.json',
]
IMAGE_TYPES = {'.avif': 'image/avif', '.gif': 'image/gif', '.webp': 'image/webp'}
local = threading.local()


def git(*args):
    return subprocess.check_output(['git', *args], cwd=ROOT)


def fetch(path, attempt):
    # Reuse connections for the image inventory. Fall back to the system proxy if needed.
    headers = {'Cache-Control': 'no-cache', 'User-Agent': 'exercise-library-release-check'}
    if attempt > 0:
        request = urllib.request.Request(BASE + path, headers=headers)
        with urllib.request.urlopen(request, timeout=30) as response:
            return response.status, response.headers.get_content_type(), response.read()
    url = urllib.parse.urlsplit(BASE)
    if not getattr(local, 'connection', None):
        local.connection = http.client.HTTPSConnection(url.hostname, timeout=20)
    connection = local.connection
    try:
        connection.request('GET', url.path + path, headers=headers)
        response = connection.getresponse()
        return response.status, response.headers.get_content_type(), response.read()
    except Exception:
        connection.close()
        local.connection = None
        raise


def check(name, expected, revision):
    mime = IMAGE_TYPES.get(Path(name).suffix)
    for attempt in range(4):
        path = urllib.parse.quote(name, safe='/') + '?release=' + revision[:12] + '-' + str(attempt)
        try:
            code, content_type, data = fetch(path, attempt)
            if code != 200:
                raise ValueError('HTTP ' + str(code))
            if hashlib.sha256(data).hexdigest() != expected:
                raise ValueError('deployed bytes differ')
            if mime and content_type != mime:
                raise ValueError('unexpected Content-Type ' + content_type)
            return dict(path=name, status=code, bytes=len(data), sha256=expected,
                        contentType=content_type, attempts=attempt+1)
        except (OSError, ValueError, http.client.HTTPException) as exc:
            if attempt == 3:
                return dict(path=name, error=str(exc), attempts=attempt+1)
            time.sleep(1.5 * (attempt + 1))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--output', type=Path, help='Optional local JSON report')
    args = parser.parse_args()
    revision = git('rev-parse', 'HEAD').decode('ascii').strip()
    # Read committed bytes so autocrlf and unrelated worktree edits cannot skew comparisons.
    runtime = {name: git('show', revision + ':' + name) for name in RUNTIME}
    manifest = json.loads(runtime['训练动作库/media-manifest.json'])
    media = set()
    for source, item in manifest['assets'].items():
        media.add(source)
        media.update(item[key] for key in ('animation', 'avif', 'poster', 'fallback'))
    wanted = {name: hashlib.sha256(data).hexdigest() for name, data in runtime.items()}
    with subprocess.Popen(['git', 'cat-file', '--batch'], cwd=ROOT, stdin=subprocess.PIPE, stdout=subprocess.PIPE) as proc:
        for name in sorted(media):
            if not name.startswith('gifs/') or Path(name).suffix not in IMAGE_TYPES or '\n' in name:
                raise ValueError(name)
            proc.stdin.write((revision + ':' + name + '\n').encode('utf-8'))
            proc.stdin.flush()
            header = proc.stdout.readline().split()
            if len(header) != 3 or header[1] != b'blob':
                raise ValueError('Missing committed blob ' + name)
            raw = proc.stdout.read(int(header[2]))
            if proc.stdout.read(1) != b'\n':
                raise ValueError('Bad git stream')
            wanted[name] = hashlib.sha256(raw).hexdigest()
        proc.stdin.close()
    result = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
        tasks = [pool.submit(check, name, digest, revision) for name, digest in wanted.items()]
        for task in concurrent.futures.as_completed(tasks):
            row = task.result()
            result.append(row)
            if 'error' in row:
                print(row, flush=True)
            if len(result) % 50 == 0:
                print(f'{len(result)} / {len(wanted)}', flush=True)
    failed = [r for r in result if 'error' in r]
    summary = dict(base=BASE, commit=revision, runtime=len(runtime), media=len(media),
                   deliveredBytes=sum(r.get('bytes', 0) for r in result), failures=len(failed),
                   verified=len(result)-len(failed), mutatedUserData=False)
    if args.output:
        report = dict(**summary, checks=sorted(result, key=lambda r: r['path']))
        args.output.write_bytes((json.dumps(report, ensure_ascii=False, indent=2)+'\n').encode('utf-8'))
    print(json.dumps(summary, ensure_ascii=False))
    if failed:
        raise SystemExit(1)


if __name__ == '__main__':
    main()
