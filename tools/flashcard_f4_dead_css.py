#!/usr/bin/env python3
"""F4 verification: removing dead CSS must not move a single value or pixel.

Reuses tools/flashcard_identity_snapshot.py (static server, guest login, identity
JS) and tools/flashcard_f1_shots.py (identity diff against the F0 baseline), so
no harness logic is duplicated here.

    py -3 tools/flashcard_f4_dead_css.py capture before
    py -3 tools/flashcard_f4_dead_css.py capture after
    py -3 tools/flashcard_f4_dead_css.py compare

capture writes reports/flashcard_f4_<phase>/{front,back}_<WxH>.png,
measurements.json (identity + 3D probe). compare prints the identity diff
against the F0 baseline, the probe diff between the phases and the pixel diff.
Both phases freeze animations identically so the pixel comparison measures
layout and paint only; none of the removed rules is an animation.
"""

import hashlib
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import flashcard_identity_snapshot as f0  # noqa: E402
import flashcard_f1_shots as f1  # noqa: E402

REPO = f0.REPO
SHOT_VIEWPORTS = [(390, 844), (390, 667)]
IDENTITY_VIEWPORT = (390, 844)

FREEZE_CSS = "*, *::before, *::after { animation: none !important; }"

# Every property declared by the legacy block that F4 removes.
PROBE_PROPS = [
    "perspective",
    "-webkit-perspective",
    "perspective-origin",
    "transform-style",
    "-webkit-transform-style",
    "transform",
    "backface-visibility",
    "-webkit-backface-visibility",
    "touch-action",
    "visibility",
    "pointer-events",
    "display",
    "opacity",
    "z-index",
]
PROBE_SELECTORS = [
    "#studyCardScene",
    "#studyCard",
    "#studyCardFront",
    "#studyCardBack",
    "#studyDeckBack1",
    "#studyDeckBack1 .study-card-face",
    "#studyDeckBack2 .study-card-face",
    "#studyCardIncoming",
    "#studyCardIncoming .study-card-front",
]

PROBE_JS = """
(args) => {
  const out = {};
  for (const sel of args.selectors) {
    out[sel] = Array.from(document.querySelectorAll(sel)).map((el, i) => {
      const cs = getComputedStyle(el);
      const styles = {};
      for (const p of args.props) styles[p] = cs.getPropertyValue(p);
      return { index: i, styles };
    });
  }
  const root = getComputedStyle(document.documentElement);
  out['__rootVars'] = {
    '--study-card-aspect': root.getPropertyValue('--study-card-aspect').trim(),
    '--study-card-w': root.getPropertyValue('--study-card-w').trim(),
    '--study-card-max-w': root.getPropertyValue('--study-card-max-w').trim(),
    '--study-chrome-h': root.getPropertyValue('--study-chrome-h').trim()
  };
  return out;
}
"""


def md5(path):
    return hashlib.md5(Path(path).read_bytes()).hexdigest()


def pixel_diff(a, b):
    ia = Image.open(a).convert("RGBA")
    ib = Image.open(b).convert("RGBA")
    if ia.size != ib.size:
        return {"identical": False, "sizeA": list(ia.size), "sizeB": list(ib.size)}
    diff = ImageChops.difference(ia, ib)
    bbox = diff.getbbox()
    if bbox is None:
        return {"identical": True, "size": list(ia.size), "diffPixels": 0, "bbox": None,
                "maxDelta": 0, "md5": md5(a)}
    hist = diff.convert("L").histogram()
    return {
        "identical": False,
        "size": list(ia.size),
        "diffPixels": sum(hist[1:]),
        "bbox": list(bbox),
        "maxDelta": max(i for i, c in enumerate(hist) if c),
        "md5A": md5(a),
        "md5B": md5(b),
    }


def capture(phase):
    out = REPO / "reports" / f"flashcard_f4_{phase}"
    out.mkdir(parents=True, exist_ok=True)
    server, port = f0.start_server()
    url = f"http://127.0.0.1:{port}"
    print("server:", url)
    payload = {
        "phase": phase,
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "source": "tools/flashcard_f4_dead_css.py",
        "shots": {},
    }
    errors = []
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=f0.chrome_path(), headless=True)
            try:
                context, page, errs = f0.new_page(browser, *IDENTITY_VIEWPORT)
                try:
                    payload["stage"] = f0.open_study(page, url)
                    front = f0.capture_identity(page, "front", "#studyCardFront")
                    probe_front = page.evaluate(
                        PROBE_JS, {"props": PROBE_PROPS, "selectors": PROBE_SELECTORS}
                    )
                    f0.set_flipped(page, True)
                    back = f0.capture_identity(page, "back", "#studyCardBack")
                    probe_back = page.evaluate(
                        PROBE_JS, {"props": PROBE_PROPS, "selectors": PROBE_SELECTORS}
                    )
                    payload["identity"] = {"front": front, "back": back}
                    payload["probe"] = {"front": probe_front, "back": probe_back}
                    errors.extend(errs)
                finally:
                    context.close()

                for width, height in SHOT_VIEWPORTS:
                    context, page, errs = f0.new_page(browser, width, height)
                    try:
                        f0.open_study(page, url)
                        page.add_style_tag(content=FREEZE_CSS)
                        page.wait_for_timeout(250)
                        names = {}
                        for state in ("front", "back"):
                            if state == "back":
                                f0.set_flipped(page, True)
                            path = out / f"{state}_{width}x{height}.png"
                            page.screenshot(path=str(path), scale="css", timeout=120000)
                            names[state] = path.name
                        payload["shots"][f"{width}x{height}"] = names
                        errors.extend(errs)
                    finally:
                        context.close()
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()

    payload["pageErrors"] = errors
    (out / "measurements.json").write_text(
        json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    checked, diffs = f1.compare_identity(
        f1.load_baseline(), {"cards": payload["identity"]}
    )
    print(f"\n== identity ({phase}) vs F0 baseline ==")
    print(f"fields compared: {checked}, diffs: {len(diffs)}")
    for d in diffs[:20]:
        print("  DIFF", d)

    print(f"\n== 3D probe ({phase}) ==")
    for state in ("front", "back"):
        print(f"  [{state}]")
        for sel in PROBE_SELECTORS:
            for entry in payload["probe"][state][sel]:
                s = entry["styles"]
                print(
                    f'    {sel}[{entry["index"]}] perspective={s["perspective"]!r}'
                    f' -webkit-perspective={s["-webkit-perspective"]!r}'
                    f' transform-style={s["transform-style"]!r}'
                    f' backface={s["backface-visibility"]!r} transform={s["transform"][:38]!r}'
                    f' touch-action={s["touch-action"]!r}'
                )
    print("  rootVars:", json.dumps(payload["probe"]["front"]["__rootVars"], ensure_ascii=False))
    if errors:
        print("\npage errors:", errors)
    print("\nwrote", out.relative_to(REPO))


def compare():
    before_dir = REPO / "reports" / "flashcard_f4_before"
    after_dir = REPO / "reports" / "flashcard_f4_after"
    before = json.loads((before_dir / "measurements.json").read_text(encoding="utf-8"))
    after = json.loads((after_dir / "measurements.json").read_text(encoding="utf-8"))

    print("== identity: before vs after ==")
    checked = 0
    diffs = []
    for state in ("front", "back"):
        b_els = before["identity"][state]["elements"]
        a_els = after["identity"][state]["elements"]
        for key, b_el in b_els.items():
            a_el = a_els.get(key)
            if not b_el or not a_el:
                if b_el != a_el:
                    diffs.append([state, key, "missing"])
                continue
            if b_el["rect"] != a_el["rect"]:
                diffs.append([state, key, "rect", b_el["rect"], a_el["rect"]])
            if b_el["text"] != a_el["text"]:
                diffs.append([state, key, "text", b_el["text"], a_el["text"]])
            for prop, value in b_el["styles"].items():
                checked += 1
                if a_el["styles"].get(prop) != value:
                    diffs.append([state, key, prop, value, a_el["styles"].get(prop)])
    print(f"fields compared: {checked}, diffs: {len(diffs)}")
    for d in diffs[:30]:
        print("  DIFF", d)

    print("\n== 3D probe: before vs after ==")
    probe_checked = 0
    probe_diffs = []
    for state in ("front", "back"):
        for sel in PROBE_SELECTORS:
            b_list = before["probe"][state][sel]
            a_list = after["probe"][state][sel]
            if len(b_list) != len(a_list):
                probe_diffs.append([state, sel, "count", len(b_list), len(a_list)])
                continue
            for b_entry, a_entry in zip(b_list, a_list):
                for prop, value in b_entry["styles"].items():
                    probe_checked += 1
                    if a_entry["styles"].get(prop) != value:
                        probe_diffs.append([state, sel, b_entry["index"], prop, value,
                                            a_entry["styles"].get(prop)])
    print(f"fields compared: {probe_checked}, diffs: {len(probe_diffs)}")
    for d in probe_diffs[:30]:
        print("  DIFF", d)
    print("  rootVars before:", json.dumps(before["probe"]["front"]["__rootVars"], ensure_ascii=False))
    print("  rootVars after :", json.dumps(after["probe"]["front"]["__rootVars"], ensure_ascii=False))

    print("\n== pixels: before vs after ==")
    all_identical = True
    for viewport, names in sorted(before["shots"].items()):
        for state, name in names.items():
            result = pixel_diff(before_dir / name, after_dir / name)
            all_identical = all_identical and result["identical"]
            if result["identical"]:
                print(f'  {viewport} {state}: identical ({result["size"][0]}×{result["size"][1]}, md5 {result["md5"]})')
            else:
                print(f"  {viewport} {state}: DIFFERENT {json.dumps(result)}")

    print("\n== verdict ==")
    print(
        f'identity diffs {len(diffs)}, probe diffs {len(probe_diffs)},'
        f' pixels identical: {all_identical}'
    )


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    if len(sys.argv) < 2 or sys.argv[1] not in ("capture", "compare"):
        print(__doc__)
        raise SystemExit(2)
    if sys.argv[1] == "compare":
        compare()
        return
    if len(sys.argv) < 3 or sys.argv[2] not in ("before", "after"):
        print(__doc__)
        raise SystemExit(2)
    capture(sys.argv[2])


if __name__ == "__main__":
    main()
