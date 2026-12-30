#!/usr/bin/env python3
"""Build the deployable single-file index.html from src/.

Source layout:
- src/index.template.html: page markup with CSS/JS placeholders
- src/css/app.css: all styles
- src/js/data/*.js: station, fare, timetable and translation data
- src/js/*.js: simulator, routing, fare, timetable and i18n logic

The generated index.html stays self-contained for EdgeOne/GitHub Pages and
for opening as a local file. Do not edit index.html directly; edit src/ and
run: python3 build.py
"""

from pathlib import Path

ROOT = Path(__file__).resolve().parent

JS_FILES = [
    "src/js/00-helpers.js",
    "src/js/data/bannan-line.js",
    "src/js/simulator.js",
    "src/js/data/lines.js",
    "src/js/line-loader.js",
    "src/js/router-map.js",
    "src/js/data/fare-network.js",
    "src/js/fare.js",
    "src/js/data/timetable-config.js",
    "src/js/timetable.js",
    "src/js/data/i18n-translations.js",
    "src/js/i18n.js",
]


def read(relative: str) -> str:
    return (ROOT / relative).read_text(encoding="utf-8").rstrip() + "\n"


def main() -> None:
    template = read("src/index.template.html")
    css = read("src/css/app.css")
    js = "\n".join(read(path) for path in JS_FILES)

    if template.count("/*__APP_CSS__*/") != 1:
        raise SystemExit("template must contain exactly one /*__APP_CSS__*/ placeholder")
    if template.count("/*__APP_JS__*/") != 1:
        raise SystemExit("template must contain exactly one /*__APP_JS__*/ placeholder")

    html = template.replace("/*__APP_CSS__*/", css.rstrip())
    html = html.replace("/*__APP_JS__*/", js.rstrip())
    html = html.replace(
        "<!DOCTYPE html>",
        "<!DOCTYPE html>\n<!-- Generated from src/ by build.py. Do not edit index.html directly. -->",
        1,
    )
    (ROOT / "index.html").write_text(html, encoding="utf-8")
    print(f"built index.html ({len(html.encode('utf-8'))} bytes) from {len(JS_FILES)} JS modules")


if __name__ == "__main__":
    main()
