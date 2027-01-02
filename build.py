#!/usr/bin/env python3
"""Build the deployable single-file index.html from src/.

Source layout:
- src/index.template.html: page markup with CSS/JS placeholders
  (the network-map SVG also lives here so tools/generate_network_map.py
  can regenerate it; at build time it is lifted out of the markup and
  embedded as a JS string, so the homepage DOM carries none of its
  ~440 SVG nodes until the map page is first opened)
- src/css/app.css: all styles
- src/js/data/*.js: station, fare, timetable and translation data
- src/js/*.js: simulator, routing, fare, timetable and i18n logic

The generated index.html stays self-contained for EdgeOne/GitHub Pages and
for opening as a local file. Build output is losslessly slimmed (comments
and redundant whitespace stripped); src/ stays readable. Do not edit
index.html directly; edit src/ and run: python3 build.py

Also builds timetable.html, a standalone indexable timetable page
(src/timetable.template.html) reusing the timetable section extracted
from the index template plus the same CSS and the timetable subset of
the JS modules, so search engines can index it and visitors can return
to the homepage. Do not edit timetable.html directly either.
"""

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent

# None marks where the lazy network-map SVG string is injected
# (it must exist before router-map.js runs).
JS_FILES = [
    "src/js/00-helpers.js",
    "src/js/data/bannan-line.js",
    "src/js/simulator.js",
    "src/js/data/lines.js",
    "src/js/line-loader.js",
    None,
    "src/js/router-map.js",
    "src/js/data/fare-network.js",
    "src/js/fare.js",
    "src/js/data/timetable-config.js",
    "src/js/data/timetable-real-a.js",
    "src/js/data/timetable-firstlast.js",
    "src/js/data/timetable-real.js",
    "src/js/timetable.js",
    "src/js/data/i18n-translations.js",
    "src/js/i18n.js",
]


def read(relative: str) -> str:
    return (ROOT / relative).read_text(encoding="utf-8").rstrip() + "\n"


def strip_js_comments(src: str) -> str:
    """Remove /* */ and // comments, respecting strings, template
    literals (with ${} nesting) and regex literals."""
    out = []
    i, n = 0, len(src)
    # stack frames: ("tpl",) inside template literal text,
    # ("expr", brace_depth) inside a ${ } substitution
    stack = []
    prev = ""  # last significant char emitted (for regex detection)
    while i < n:
        c = src[i]
        if stack and stack[-1][0] == "tpl":
            if c == "\\":
                out.append(src[i:i + 2]); i += 2; continue
            if c == "`":
                stack.pop(); out.append(c); prev = "`"; i += 1; continue
            if c == "$" and src[i + 1:i + 2] == "{":
                stack.append(("expr", 1)); out.append("${"); i += 2; continue
            out.append(c); i += 1; continue
        if c in "\"'":
            j = i + 1
            while j < n:
                if src[j] == "\\":
                    j += 2; continue
                if src[j] == c or src[j] == "\n":
                    break
                j += 1
            out.append(src[i:j + 1]); prev = c; i = j + 1; continue
        if c == "`":
            stack.append(("tpl",)); out.append(c); i += 1; continue
        if c == "/" and src[i + 1:i + 2] == "*":
            j = src.find("*/", i + 2)
            j = n if j < 0 else j + 2
            # keep a space/newline so tokens on either side stay separate
            out.append("\n" if "\n" in src[i:j] else " ")
            i = j; continue
        if c == "/" and src[i + 1:i + 2] == "/":
            j = src.find("\n", i)
            i = n if j < 0 else j; continue
        if c == "/" and not (prev.isalnum() or prev in "_$)]}"):
            # regex literal: copy through closing slash + flags
            j = i + 1; in_class = False
            while j < n:
                ch = src[j]
                if ch == "\\":
                    j += 2; continue
                if ch == "[":
                    in_class = True
                elif ch == "]":
                    in_class = False
                elif ch == "/" and not in_class:
                    break
                elif ch == "\n":
                    break
                j += 1
            while j + 1 < n and src[j + 1].isalpha():
                j += 1
            out.append(src[i:j + 1]); prev = "/"; i = j + 1; continue
        if stack and stack[-1][0] == "expr":
            if c == "{":
                stack[-1] = ("expr", stack[-1][1] + 1)
            elif c == "}":
                depth = stack[-1][1] - 1
                if depth == 0:
                    stack.pop(); out.append(c); i += 1; continue
                stack[-1] = ("expr", depth)
        out.append(c)
        if not c.isspace():
            prev = c
        i += 1
    return "".join(out)


def slim_js(src: str) -> str:
    src = strip_js_comments(src)
    lines = [ln.strip() for ln in src.splitlines()]
    return "\n".join(ln for ln in lines if ln) + "\n"


def slim_css(src: str) -> str:
    src = re.sub(r"/\*.*?\*/", "", src, flags=re.S)
    src = re.sub(r"\s+", " ", src)
    src = re.sub(r"\s*([{};,>])\s*", r"\1", src)
    src = src.replace(";}", "}")
    return src.strip() + "\n"


def slim_html(src: str) -> str:
    # Drop indentation and blank lines only; inline spacing is untouched.
    lines = [ln.strip() for ln in src.splitlines()]
    return "\n".join(ln for ln in lines if ln) + "\n"


def extract_network_svg(template: str):
    """Lift the network-map SVG out of the markup for lazy injection."""
    start = template.index('<svg id="network-svg"')
    end = template.index("</svg>", start) + len("</svg>")
    svg = template[start:end]
    # SVG text nodes are station names; inter-element whitespace is free
    # to drop, attribute spacing is already single-spaced by the generator.
    svg = re.sub(r">\s+<", "><", svg)
    template = template[:start] + "<!-- network map: lazy-rendered on first open -->" + template[end:]
    return template, svg


# JS subset the standalone timetable page needs (same modules, no copy).
TIMETABLE_JS_FILES = [
    "src/js/00-helpers.js",
    "src/js/data/bannan-line.js",
    "src/js/data/lines.js",
    "src/js/data/timetable-config.js",
    "src/js/data/timetable-real-a.js",
    "src/js/data/timetable-firstlast.js",
    "src/js/data/timetable-real.js",
    "src/js/timetable.js",
    "src/js/data/i18n-translations.js",
    "src/js/i18n.js",
]


def extract_timetable_section(template: str) -> str:
    """Lift the timetable view markup out of the index template so the
    standalone page reuses exactly the same controls."""
    start = template.index('<div id="timetable-view" hidden>')
    end = template.index('<div id="about-view"', start)
    section = template[start:end].rstrip()
    section = section.replace('<div id="timetable-view" hidden>',
                              '<div id="timetable-view">', 1)
    section = section.replace(
        '<button type="button" class="back-btn" id="btn-home-timetable" data-i18n="back">← 返回主頁</button>',
        '<a class="back-btn" href="./" data-i18n="back">← 返回主頁</a>', 1)
    return section


def build_timetable(index_template: str, css: str) -> None:
    template = read("src/timetable.template.html")
    for placeholder in ("/*__APP_CSS__*/", "<!--__TT_SECTION__-->", "/*__APP_JS__*/"):
        if template.count(placeholder) != 1:
            raise SystemExit(f"timetable template must contain exactly one {placeholder}")
    section = extract_timetable_section(index_template)
    # $ is defined by simulator.js on the index page; define it here.
    js = "const $=id=>document.getElementById(id);\n" + "".join(
        slim_js(read(path)) for path in TIMETABLE_JS_FILES)
    html = slim_html(template)
    html = html.replace("/*__APP_CSS__*/", css.rstrip())
    html = html.replace("<!--__TT_SECTION__-->", slim_html(section).rstrip())
    html = html.replace("/*__APP_JS__*/", js.rstrip())
    html = html.replace(
        "<!DOCTYPE html>",
        "<!DOCTYPE html>\n<!-- Generated from src/ by build.py. Do not edit timetable.html directly. -->",
        1,
    )
    (ROOT / "timetable.html").write_text(html, encoding="utf-8")
    print(f"built timetable.html ({len(html.encode('utf-8'))} bytes) from "
          f"{len(TIMETABLE_JS_FILES)} JS modules + extracted timetable section")


def main() -> None:
    template = read("src/index.template.html")
    css = slim_css(read("src/css/app.css"))

    if template.count("/*__APP_CSS__*/") != 1:
        raise SystemExit("template must contain exactly one /*__APP_CSS__*/ placeholder")
    if template.count("/*__APP_JS__*/") != 1:
        raise SystemExit("template must contain exactly one /*__APP_JS__*/ placeholder")

    template, svg = extract_network_svg(template)
    svg_js = (
        "/* Network-map SVG, injected as DOM only when the map page is\n"
        "   first opened (router-map.js); freed right after injection. */\n"
        "var NETWORK_SVG=" + json.dumps(svg, ensure_ascii=False) + ";\n"
    )

    parts = []
    for path in JS_FILES:
        parts.append(svg_js if path is None else slim_js(read(path)))
    js = "".join(parts)

    html = slim_html(template)
    html = html.replace("/*__APP_CSS__*/", css.rstrip())
    html = html.replace("/*__APP_JS__*/", js.rstrip())
    html = html.replace(
        "<!DOCTYPE html>",
        "<!DOCTYPE html>\n<!-- Generated from src/ by build.py. Do not edit index.html directly. -->",
        1,
    )
    (ROOT / "index.html").write_text(html, encoding="utf-8")
    print(f"built index.html ({len(html.encode('utf-8'))} bytes) from "
          f"{len(JS_FILES) - 1} JS modules + lazy network SVG ({len(svg.encode('utf-8'))} bytes)")
    build_timetable(read("src/index.template.html"), css)


if __name__ == "__main__":
    main()
