"""Download KanjiVG stroke-order SVG data and build stroke-order.json.

Source: KanjiVG (https://kanjivg.tagaini.net), CC BY-SA 3.0.
Copyright (C) 2009-2011 Ulrich Apel and contributors. Attribute KanjiVG
when redistributing this data; see the "source" field in the output file.

Run: python scripts/generate-stroke-order.py
Requires internet access. Collects every single-codepoint kana entry from
the hiragana/katakana datasets plus all kanji dataset entries, and fails
loudly if KanjiVG stroke counts disagree with the existing datasets.
"""

import json
import re
import urllib.request
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "src" / "data"
OUTPUT = DATA / "datasets" / "writing-system" / "stroke-order.json"
# Pinned to KanjiVG HEAD (git ls-remote https://github.com/KanjiVG/kanjivg.git HEAD).
# Update this pin deliberately when regenerating, e.g. after verifying stroke counts; do not float on master.
BASE_URL = "https://raw.githubusercontent.com/KanjiVG/kanjivg/9b39713b8901dbd8ac7fc69d27935168e3e44553/kanji/{code:05x}.svg"
SVG_NS = {"svg": "http://www.w3.org/2000/svg"}


def collect_characters() -> dict[str, int]:
    chars: dict[str, int] = {}
    for name in ("hiragana", "katakana"):
        entries = json.loads(
            (DATA / "datasets" / "writing-system" / f"{name}.json").read_text(encoding="utf-8")
        )
        for entry in entries:
            if len(entry["kanaChar"]) == 1 and entry["strokeCount"] is not None:
                chars[entry["kanaChar"]] = entry["strokeCount"]
    kanji = json.loads((DATA / "datasets" / "kanji" / "kanji.json").read_text(encoding="utf-8"))
    for entry in kanji:
        chars[entry["kanjiChar"]] = entry["strokeCount"]
    return chars


def fetch_glyph(char: str, expected_strokes: int) -> tuple[str, dict]:
    url = BASE_URL.format(code=ord(char))
    svg_text = urllib.request.urlopen(url, timeout=30).read().decode("utf-8")
    root = ET.fromstring(svg_text)

    # <path> elements inside StrokePaths carry ids ending in -s1, -s2, ...
    strokes: list[str] = []
    for path in root.iter(f"{{{SVG_NS['svg']}}}path"):
        path_id = path.get("id", "")
        match = re.search(r"-s(\d+)$", path_id)
        if match:
            strokes.append(path.get("d", ""))

    numbers: list[list[float]] = []
    for text in root.iter(f"{{{SVG_NS['svg']}}}text"):
        transform = text.get("transform", "")
        coords = re.findall(r"-?\d+(?:\.\d+)?", transform)
        if len(coords) >= 2:
            numbers.append([float(coords[-2]), float(coords[-1])])

    if len(strokes) != expected_strokes or len(numbers) != expected_strokes:
        raise ValueError(
            f"{char} (U+{ord(char):04X}): expected {expected_strokes} strokes, "
            f"KanjiVG has {len(strokes)} strokes / {len(numbers)} numbers"
        )
    return char, {"strokes": strokes, "numbers": numbers}


def main() -> None:
    characters = collect_characters()
    print(f"Fetching KanjiVG data for {len(characters)} characters...")

    glyphs: dict[str, dict] = {}
    with ThreadPoolExecutor(max_workers=8) as pool:
        futures = {
            pool.submit(fetch_glyph, char, count): char
            for char, count in characters.items()
        }
        for future, char in futures.items():
            _, glyph = future.result()
            glyphs[char] = glyph

    ordered = {char: glyphs[char] for char in characters}
    payload = {
        "source": {
            "name": "KanjiVG",
            "url": "https://kanjivg.tagaini.net",
            "license": "CC BY-SA 3.0 (https://creativecommons.org/licenses/by-sa/3.0/)",
            "copyright": "Copyright (C) 2009-2011 Ulrich Apel and contributors",
            "note": "Stroke paths and stroke-number positions extracted from KanjiVG SVG files.",
        },
        "glyphs": ordered,
    }
    OUTPUT.write_text(
        json.dumps(payload, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
        newline="\n",
    )
    print(f"Wrote {len(ordered)} glyphs to {OUTPUT}")


if __name__ == "__main__":
    main()
