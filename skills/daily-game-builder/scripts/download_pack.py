"""Fetch selected question packs into the current project. Python 3.10+."""
import argparse
import hashlib
import json
import os
from pathlib import Path
from tempfile import NamedTemporaryFile
from urllib.request import urlopen

LOCK = json.loads(Path(__file__).with_name('packs.lock.json').read_text(encoding='utf8'))
BASE = "https://raw.githubusercontent.com/diaozxin007/daily-game-toolkit/" + LOCK['commit']
PACKS = ('geography', 'history', 'books','books-classic', 'movies','movies-classic', 'soccer', 'basketball',
         'baseball', 'american-football')


def read(path):
    with urlopen(f'{BASE}/{path}', timeout=45) as response:
        return response.read()


def fetch(name, folder, info):
    path = folder / f'{name}.json'
    existing = path.exists()
    data = path.read_bytes() if existing else read(f'bank/{name}.json')
    if hashlib.sha256(data).hexdigest() != info['sha256']:
        if existing:
            raise ValueError(f'{path} differs from the published pack. Use another --dir.')
        raise ValueError(f'{name}: SHA-256 mismatch. Nothing saved.')
    rows = json.loads(data)
    if not isinstance(rows, list) or not rows or len(rows) != info['questions']:
        raise ValueError(f'{name}: invalid question count or format.')
    if not existing:
        folder.mkdir(parents=True, exist_ok=True)
        with NamedTemporaryFile(dir=folder) as tmp:
            tmp.write(data)
            tmp.flush()
            os.link(tmp.name, path)
    print('Reused' if existing else 'Saved', path, len(rows), 'questions')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('packs', nargs='+', choices=PACKS)
    parser.add_argument('--dir', type=Path, default=Path('bank'))
    args = parser.parse_args()
    try:
        manifest = LOCK['packs']
        for name in dict.fromkeys(args.packs):
            fetch(name, args.dir, manifest[name])
    except (OSError, ValueError, KeyError, TypeError) as exc:
        parser.exit(1, f'Pack download failed: {exc}. Check access to {BASE}\n')


if __name__ == '__main__':
    main()
