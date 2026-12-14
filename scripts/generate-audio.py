"""Generate MP3 audio for listening scripts with a neural Japanese TTS voice.

Source of truth: src/data/datasets/questions/listening-scripts.json
(ttsScript segment texts). Output: public/audio/listening/<CONTENTKEY>.mp3
plus public/audio/manifest.json (voice + per-file sha256/size).

Run:  py scripts/generate-audio.py [--force]
Requires: pip package `edge_tts` and internet access to the Edge TTS
endpoint. Voice is pinned via --voice (default ja-JP-NanamiNeural);
regeneration is idempotent — existing files are skipped unless --force.
The browser TTS path remains as a fallback in the app when a file is
missing, so a failed run never breaks listening practice.
"""
import argparse
import asyncio
import hashlib
import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SCRIPTS = ROOT / 'src/data/datasets/questions/listening-scripts.json'
OUT_DIR = ROOT / 'public/audio/listening'
MANIFEST = ROOT / 'public/audio/manifest.json'


def script_text(entry: dict) -> str:
    segs = entry.get('ttsScript')
    if isinstance(segs, list):
        parts = [str(s.get('text', '')).strip() for s in segs if isinstance(s, dict)]
        return ' '.join(p for p in parts if p)
    if isinstance(segs, str):
        return segs.strip()
    lines = entry.get('lines') or []
    return ' '.join(str(l.get('japanese', '')).strip() for l in lines if l.get('japanese'))


async def synth_one(text: str, voice: str, dest: pathlib.Path) -> None:
    import edge_tts
    communicate = edge_tts.Communicate(text, voice)
    await communicate.save(str(dest))


async def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--force', action='store_true')
    ap.add_argument('--voice', default='ja-JP-NanamiNeural')
    ap.add_argument('--rate', default='-5%')
    args = ap.parse_args()

    try:
        import edge_tts  # noqa: F401
    except ImportError:
        print('edge_tts not installed. Run: py -m pip install edge-tts', file=sys.stderr)
        return 2

    entries = json.loads(SCRIPTS.read_text(encoding='utf-8'))
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    sem = asyncio.Semaphore(4)
    generated: list[str] = []

    async def job(entry):
        key = entry['contentKey']
        dest = OUT_DIR / f'{key}.mp3'
        if dest.exists() and dest.stat().st_size > 0 and not args.force:
            return
        text = script_text(entry)
        if not text:
            print(f'SKIP {key}: no tts text')
            return
        async with sem:
            import edge_tts
            await edge_tts.Communicate(text, args.voice, rate=args.rate).save(str(dest))
        generated.append(key)
        print(f'GEN {key}: {dest.stat().st_size} bytes')

    await asyncio.gather(*(job(e) for e in entries))

    files = {}
    for mp3 in sorted(OUT_DIR.glob('*.mp3')):
        data = mp3.read_bytes()
        files[f'/audio/listening/{mp3.name}'] = {
            'bytes': len(data),
            'sha256': hashlib.sha256(data).hexdigest(),
        }
    MANIFEST.parent.mkdir(parents=True, exist_ok=True)
    MANIFEST.write_text(json.dumps({
        'voice': args.voice,
        'rate': args.rate,
        'generator': 'scripts/generate-audio.py (edge-tts)',
        'files': files,
    }, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(f'Done: {len(files)} files in manifest, {len(generated)} newly generated')
    return 0


if __name__ == '__main__':
    raise SystemExit(asyncio.run(main()))
