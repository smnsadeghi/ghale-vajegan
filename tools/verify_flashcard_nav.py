#!/usr/bin/env python3
"""S2 layer check: hidden Prev/Next, CTA-only row, keyboard, tutorial guide.

    py -3 tools/verify_flashcard_nav.py

Checks at 390x844, 390x667 and 360x640:
  - #btnStudyPrev / #btnStudyNext are in the DOM but not shown,
  - the nav row shows only the 48px full-width CTA,
  - ArrowLeft / ArrowRight still move the index,
  - the rubber-band at the first and last card keeps the index,
  - the one-time tutorial shows both swipe directions with real text,
    stays static under reduced motion, and closes on a tap.

Outputs:
    reports/flashcard_nav_s2/tutorial_<WxH>.png
    reports/flashcard_nav_s2/controls_<WxH>.png
    reports/flashcard_s2_nav.md
"""

import json
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import flashcard_identity_snapshot as f0  # noqa: E402

REPO = f0.REPO
OUT = REPO / "reports" / "flashcard_nav_s2"
REPORT = REPO / "reports" / "flashcard_s2_nav.md"
VIEWPORTS = [(390, 844), (390, 667), (360, 640)]

OPEN_JS = """
([stageId, index]) => {
  if (typeof dismissSplashScreen === 'function') dismissSplashScreen();
  const splash = document.getElementById('splashScreen');
  if (splash) splash.style.display = 'none';
  const app = window.appState;
  app.currentUserCode = '09120000000';
  app.students['09120000000'] = { name: 'شوالیه آزمایشی', grade: '10', xp: 120, account_status: 'approved' };
  const stages = (typeof getActiveStages === 'function' ? getActiveStages() : null) || app.stages || [];
  const stage = stages.find(s => String(s.id) === String(stageId)) || stages[0];
  openStudyMode(stage);
  studyIndex = Math.max(0, Math.min(index || 0, studyDeck.length - 1));
  renderStudyCard();
  return { stage: stage.id, deck: studyDeck.length, index: studyIndex };
}
"""

NAV_JS = """
() => {
  const row = document.querySelector('.study-nav-row');
  const prev = document.getElementById('btnStudyPrev');
  const next = document.getElementById('btnStudyNext');
  const cta = document.getElementById('btnStudyEnterBattle');
  const box = (el) => el ? el.getBoundingClientRect().toJSON() : null;
  const kids = row ? Array.from(row.children).filter(el => {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0.5;
  }).map(el => el.id) : [];
  const dots = document.getElementById('studyProgressDots');
  return {
    inDom: !!(prev && next),
    prevDisplay: prev ? getComputedStyle(prev).display : null,
    nextDisplay: next ? getComputedStyle(next).display : null,
    prevBox: box(prev), nextBox: box(next),
    ctaBox: box(cta), rowBox: box(row),
    ctaVisible: cta ? getComputedStyle(cta).display !== 'none' : false,
    visibleKids: kids,
    dotsDirection: dots ? getComputedStyle(dots).direction : null,
    dotsFlex: dots ? getComputedStyle(dots).flexDirection : null,
    index: studyIndex,
    flipped: isCardFlipped
  };
}
"""

TUTORIAL_JS = """
() => {
  const o = document.getElementById('studyTutorialOverlay');
  const panel = o.querySelector('.study-tutorial-panel');
  const arrow = o.querySelector('.study-tutorial-arrow');
  const pc = panel ? getComputedStyle(panel) : null;
  const ac = arrow ? getComputedStyle(arrow) : null;
  return {
    hidden: o.classList.contains('hidden'),
    display: getComputedStyle(o).display,
    text: o.innerText.replace(/\\s+/g, ' ').trim(),
    rows: Array.from(o.querySelectorAll('.study-tutorial-row span')).map(s => s.innerText.trim()),
    title: o.getAttribute('title'),
    font: pc ? pc.fontFamily : null,
    panelDuration: pc ? pc.animationDuration : null,
    panelIterations: pc ? pc.animationIterationCount : null,
    arrowName: ac ? ac.animationName : null,
    arrowDuration: ac ? ac.animationDuration : null,
    arrowIterations: ac ? ac.animationIterationCount : null,
    seenFlag: localStorage.getItem('flashcard_tutorial_seen')
  };
}
"""

KEY_JS = """
() => ({ index: studyIndex, flipped: isCardFlipped, animating: isAnimatingSwipe,
         cardX: document.getElementById('studyCard').getBoundingClientRect().x })
"""


def point_for(page, selector):
    return page.evaluate(
        """(sel) => {
            const el = document.querySelector(sel);
            if (!el) return null;
            const r = el.getBoundingClientRect();
            const card = document.getElementById('studyCard').getBoundingClientRect();
            const x = r.x + r.width / 2, y = r.y + r.height / 2;
            if (x < card.x || x > card.right || y < card.y || y > card.bottom) return null;
            return { x, y };
        }""",
        selector,
    )


def swipe(page, cdp, x, y, dx, steps=8, total_ms=120):
    cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y, "id": 1}]})
    for i in range(1, steps + 1):
        cdp.send("Input.dispatchTouchEvent", {
            "type": "touchMove",
            "touchPoints": [{"x": x + dx * i / steps, "y": y, "id": 1}],
        })
        time.sleep(total_ms / steps / 1000.0)
    cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})


def new_context(browser, width, height, reduced=False):
    return browser.new_context(
        viewport={"width": width, "height": height}, device_scale_factor=2,
        is_mobile=True, has_touch=True, locale="fa-IR",
        reduced_motion="reduce" if reduced else "no-preference",
        service_workers="block",
    )


def load(page, base):
    page.goto(f"{base}/index.html?guest", wait_until="domcontentloaded", timeout=60000)
    page.wait_for_function(
        "typeof window.appState !== 'undefined' && typeof window.openStudyMode === 'function'",
        timeout=20000,
    )
    page.wait_for_timeout(200)


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    OUT.mkdir(parents=True, exist_ok=True)
    server, port = f0.start_server()
    base = f"http://127.0.0.1:{port}"
    print("server:", base)

    rows = []
    tutorial_shots = []
    control_shots = []

    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=f0.chrome_path(), headless=True)

        # ---- navigation at three viewports --------------------------------
        for width, height in VIEWPORTS:
            ctx = new_context(browser, width, height)
            page = ctx.new_page()
            cdp = ctx.new_cdp_session(page)
            errors = []
            page.on("pageerror", lambda exc: errors.append(str(exc)[:160]))
            load(page, base)
            page.evaluate("() => { localStorage.setItem('flashcard_tutorial_seen', 'true');"
                          " if (typeof dismissStudyTutorial === 'function') dismissStudyTutorial(); }")
            page.evaluate(OPEN_JS, ["g10_w1_s1", 0])
            page.wait_for_timeout(500)

            nav = page.evaluate(NAV_JS)
            page.screenshot(path=str(OUT / f"controls_{width}x{height}.png"), scale="css", timeout=60000)
            control_shots.append(f"controls_{width}x{height}.png")

            before = page.evaluate(KEY_JS)
            page.keyboard.press("ArrowLeft")
            page.wait_for_timeout(600)
            after_left = page.evaluate(KEY_JS)
            page.keyboard.press("ArrowRight")
            page.wait_for_timeout(600)
            after_right = page.evaluate(KEY_JS)

            # Rubber-band: right swipe on the first card.
            page.evaluate(OPEN_JS, ["g10_w1_s1", 0])
            page.wait_for_timeout(500)
            pt = point_for(page, "#studyCardFront")
            swipe(page, cdp, pt["x"], pt["y"], 80)
            page.wait_for_timeout(800)
            first_card = page.evaluate(KEY_JS)

            # Rubber-band: left swipe on the last card.
            last = page.evaluate("() => studyDeck.length - 1")
            page.evaluate(OPEN_JS, ["g10_w1_s1", last])
            page.wait_for_timeout(500)
            pt = point_for(page, "#studyCardFront")
            swipe(page, cdp, pt["x"], pt["y"], -80)
            page.wait_for_timeout(800)
            last_card = page.evaluate(KEY_JS)

            checks = {
                "inDom": nav["inDom"],
                "prevHidden": nav["prevDisplay"] == "none" and nav["prevBox"]["width"] == 0,
                "nextHidden": nav["nextDisplay"] == "none" and nav["nextBox"]["width"] == 0,
                "ctaOnly": nav["visibleKids"] == ["btnStudyEnterBattle"],
                "ctaFull": nav["ctaVisible"] and abs(nav["ctaBox"]["width"] - nav["rowBox"]["width"]) <= 1,
                "cta48": abs(nav["ctaBox"]["height"] - 48) <= 0.5,
                "arrowLeft": after_left["index"] == before["index"] + 1,
                "arrowRight": after_right["index"] == after_left["index"] - 1,
                "bandFirst": first_card["index"] == 0 and not first_card["animating"],
                "bandLast": last_card["index"] == last and not last_card["animating"],
                "rtlDots": nav["dotsDirection"] == "rtl",
            }
            rows.append({
                "viewport": f"{width}x{height}", "nav": nav,
                "index": {"start": before["index"], "afterLeft": after_left["index"],
                          "afterRight": after_right["index"]},
                "band": {"first": first_card["index"], "last": last_card["index"], "lastIndex": last},
                "checks": checks, "pass": all(checks.values()), "errors": errors,
            })
            ctx.close()

        # ---- tutorial: normal motion, fresh storage ------------------------
        tut = {}
        for width, height in VIEWPORTS:
            ctx = new_context(browser, width, height)
            page = ctx.new_page()
            load(page, base)
            page.evaluate(OPEN_JS, ["g10_w1_s1", 0])
            page.wait_for_timeout(350)
            info = page.evaluate(TUTORIAL_JS)
            shot = f"tutorial_{width}x{height}.png"
            page.screenshot(path=str(OUT / shot), scale="css", timeout=60000)
            if width == 390 and height == 844:
                tutorial_shots.append(shot)
                page.mouse.click(width / 2, height / 2)
                page.wait_for_timeout(300)
                after_tap = page.evaluate(TUTORIAL_JS)
                page.evaluate("() => openStudyMode(getActiveStages().find(s => s.id === 'g10_w1_s1'))")
                page.wait_for_timeout(300)
                reopened = page.evaluate(TUTORIAL_JS)
                tut["afterTap"] = after_tap
                tut["reopened"] = reopened
            tut[f"{width}x{height}"] = info
            ctx.close()

        normal = tut["390x844"]
        checks = {
            "shown": not normal["hidden"] and normal["display"] != "none",
            "text": ("به چپ بکش: کارت بعدی" in normal["text"]
                     and "به راست بکش: کارت قبلی" in normal["text"]
                     and "بزن: دیدن معنی" in normal["text"]),
            "font": "Vazirmatn" in (normal["font"] or ""),
            "short": normal["panelDuration"] == "0.24s" and normal["panelIterations"] == "1"
                     and normal["arrowDuration"] == "0.46s" and normal["arrowIterations"] == "1",
            "closes": tut["afterTap"]["hidden"],
            "once": tut["reopened"]["hidden"] and tut["reopened"]["seenFlag"] == "true",
        }
        tut_checks = checks

        # ---- tutorial under reduced motion --------------------------------
        rctx = new_context(browser, 390, 844, reduced=True)
        rpage = rctx.new_page()
        load(rpage, base)
        rpage.evaluate(OPEN_JS, ["g10_w1_s1", 0])
        rpage.wait_for_timeout(350)
        rinfo = rpage.evaluate(TUTORIAL_JS)
        reduced_checks = {
            "shown": not rinfo["hidden"],
            "static": rinfo["arrowName"] == "none" and rinfo["panelIterations"] in ("1", "0"),
            "text": "به چپ بکش: کارت بعدی" in rinfo["text"],
        }
        rctx.close()
        browser.close()

    server.shutdown()
    server.server_close()

    data = {
        "when": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "viewports": rows,
        "tutorial": tut,
        "tutorialChecks": tut_checks,
        "reduced": rinfo,
        "reducedChecks": reduced_checks,
    }
    (OUT / "measurements.json").write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")

    lines = [
        "# S2 — hidden Prev/Next, CTA-only row, tutorial guide",
        "",
        f"Run: {data['when']}",
        "",
        "| viewport | prev | next | CTA | ArrowLeft | ArrowRight | band first | band last | RTL dots | pass |",
        "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
    ]
    for r in rows:
        c = r["checks"]
        ok = lambda b: "pass" if b else "FAIL"
        lines.append(
            f"| {r['viewport']} | {ok(c['prevHidden'])} | {ok(c['nextHidden'])} | "
            f"{'full' if c['ctaFull'] else 'FAIL'} / {r['nav']['ctaBox']['width']:.1f}×"
            f"{r['nav']['ctaBox']['height']:.1f} ({ok(c['ctaOnly'] and c['cta48'])}) | "
            f"{r['index']['afterLeft']} ({ok(c['arrowLeft'])}) | "
            f"{r['index']['afterRight']} ({ok(c['arrowRight'])}) | "
            f"{r['band']['first']} ({ok(c['bandFirst'])}) | "
            f"{r['band']['last']} ({ok(c['bandLast'])}) | "
            f"{ok(c['rtlDots'])} | {ok(r['pass'])} |"
        )
    lines += [
        "",
        "## Tutorial",
        "",
        f"Text: {normal['text']}",
        "",
        f"Font: {normal['font']}",
        "",
        f"Panel: {normal['panelDuration']} × {normal['panelIterations']}; "
        f"arrow: {normal['arrowDuration']} × {normal['arrowIterations']}.",
        "",
        "| claim | result |",
        "| --- | --- |",
    ]
    for k, v in tut_checks.items():
        lines.append(f"| {k} | {'pass' if v else 'FAIL'} |")
    lines += [
        "",
        f"Reduced motion: shown={not rinfo['hidden']}, arrow animation "
        f"`{rinfo['arrowName']}` → {'pass' if all(reduced_checks.values()) else 'FAIL'}.",
        "",
        "Screenshots: " + ", ".join(f"`{s}`" for s in tutorial_shots)
        + " ; controls: " + ", ".join(f"`{s}`" for s in control_shots),
        "",
        "## Code that still references the buttons",
        "",
        "- `index.html`: the markup, the `disabled` bookkeeping in `renderStudyCard`, and "
        "both click handlers stay. The handlers are no longer reachable by pointer; the "
        "keyboard path is a separate listener on `document`.",
        "- `tests/flashcard_card_proportions.test.mjs` test 1 only checks the markup "
        "strings; its title and messages now say 'in markup' instead of 'visible'. "
        "No test asserts that the buttons are visible.",
        "- `tools/flashcard_f2_checks.py` and `tools/flashcard_identity_snapshot.py` "
        "still measure the two buttons, so they now record a 0x0 box. They are not "
        "part of the S2 gate.",
        "",
        "## Tests updated",
        "",
        "- `tests/flashcard_card_proportions.test.mjs` test 8: now asserts the new guide "
        "text and the one-shot 240ms/460ms cues, and that the old 6.4s loops are gone. "
        "Test 1 only had its title and messages reworded; its assertions are unchanged.",
        "",
        f"Page errors: {[e for r in rows for e in r['errors']] or 'none'}",
    ]
    REPORT.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines))

    failed = [r for r in rows if not r["pass"]]
    if failed or not all(tut_checks.values()) or not all(reduced_checks.values()):
        sys.exit(1)


if __name__ == "__main__":
    main()
