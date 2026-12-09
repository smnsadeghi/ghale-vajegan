#!/usr/bin/env python3
"""S1 layer check: the look of the swipe delivery between study cards.

Runs the same matrix twice, against the current index.html ("after") and the
snapshot of it from git HEAD ("before"), and asserts:

  index +-1 / seenIds unchanged / final face is front / no blank frame /
  deck1 == new card at the swap moment (<=1px) / drag opacity == 1 /
  reduced motion animates opacity only.

    py -3 tools/verify_flashcard_swipe.py

Outputs:
    reports/flashcard_swipe_s1/measurements.json
    reports/flashcard_swipe_s1/frames/frame_00..05.png
    reports/flashcard_swipe_s1/{before,after}_back_left_<WxH>.png
    reports/flashcard_s1_swipe.md
"""

import json
import subprocess
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import flashcard_identity_snapshot as f0  # noqa: E402

REPO = f0.REPO
OUT = REPO / "reports" / "flashcard_swipe_s1"
FRAMES = OUT / "frames"
REPORT = REPO / "reports" / "flashcard_s1_swipe.md"
BEFORE_SNAPSHOT = OUT / "before_index.html"
VIEWPORTS = [(390, 844), (390, 667)]

STATES = [
    {"name": "front", "stage": "g10_w1_s1", "flipped": False,
     "left": 0, "right": 2, "start": "#studyCardFront"},
    {"name": "back", "stage": "g10_w1_s1", "flipped": True,
     "left": 0, "right": 2, "start": "#studyCardBack .study-card-back-header"},
    {"name": "back_longest", "stage": "g10_w1_s2", "flipped": True,
     "left": 0, "right": 1, "start": "#studyCardBack .study-card-back-header"},
]

RESET_JS = """
([stageId, index, flipped]) => {
  const stages = (typeof getActiveStages === 'function' ? getActiveStages() : null) || appState.stages || [];
  const stage = stages.find(s => String(s.id) === String(stageId));
  if (!stage) return { error: 'stage not found', id: stageId };
  openStudyMode(stage);
  studyIndex = Math.max(0, Math.min(index, studyDeck.length - 1));
  isCardFlipped = false;
  isAnimatingSwipe = false;
  isFlipping = false;
  renderStudyCard();
  if (flipped) {
    isCardFlipped = true;
    applyCardFlipState();
  }
  return {
    deck: studyDeck.length,
    index: studyIndex,
    flipped: isCardFlipped,
    word: studyDeck[studyIndex] ? studyDeck[studyIndex].word : null,
    meaningLength: (() => {
      const c = studyDeck[studyIndex];
      if (!c) return 0;
      return (c.meanings && c.meanings.length ? c.meanings.join(' ') : (c.correct || '')).length;
    })()
  };
}
"""

TUTORIAL_JS = """
() => {
  try {
    localStorage.setItem('flashcard_tutorial_seen', 'true');
    localStorage.setItem('gv_study_swipe_nudge_done', 'true');
  } catch (e) {}
  if (typeof dismissStudyTutorial === 'function') dismissStudyTutorial();
  const t = document.getElementById('studyTutorialOverlay');
  return { tutorialHidden: !t || t.classList.contains('hidden') };
}
"""

INSTRUMENT_JS = """
() => {
  if (window.__swipeInstalled) return true;
  window.__swipeInstalled = true;
  window.__swipeSampler = false;
  window.__swipeSamples = [];
  window.__swipeRelease = null;
  window.addEventListener('pointerup', () => { window.__swipeRelease = performance.now(); }, true);
  window.addEventListener('pointercancel', () => { window.__swipeRelease = performance.now(); }, true);
  return true;
}
"""

SAMPLER_JS = """
() => {
  window.__swipeSamples = [];
  window.__swipeRelease = null;
  if (window.__swipeSampler) return true;
  window.__swipeSampler = true;
  const tick = () => {
    const card = document.getElementById('studyCard');
    const d1 = document.getElementById('studyDeckBack1');
    const cs = card ? getComputedStyle(card) : null;
    window.__swipeSamples.push({
      t: performance.now(),
      index: studyIndex,
      flipped: isCardFlipped,
      card: cs ? parseFloat(cs.opacity) : 0,
      deck1: d1 ? parseFloat(getComputedStyle(d1).opacity) : 0,
      x: card ? card.getBoundingClientRect().x : null
    });
    if (window.__swipeSampler) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return true;
}
"""

STATE_JS = """
() => {
  const card = document.getElementById('studyCard');
  const d1 = document.getElementById('studyDeckBack1');
  const inc = document.getElementById('studyCardIncoming');
  const cs = card ? getComputedStyle(card) : null;
  return {
    index: studyIndex,
    flipped: isCardFlipped,
    flippedClass: !!(card && card.classList.contains('is-flipped')),
    pressed: card ? card.getAttribute('aria-pressed') : null,
    opacity: cs ? parseFloat(cs.opacity) : null,
    overlay: card ? parseFloat(getComputedStyle(card, '::before').opacity) : null,
    prevClass: !!(card && card.classList.contains('is-prev-pressing')),
    cardX: card ? card.getBoundingClientRect().x : null,
    deck1Opacity: d1 ? parseFloat(getComputedStyle(d1).opacity) : 0,
    deck1X: d1 ? d1.getBoundingClientRect().x : null,
    incomingX: inc ? inc.getBoundingClientRect().x : null,
    incomingDisplay: inc ? getComputedStyle(inc).display : null,
    seen: Array.from(seenIds).sort(),
    transitionProperty: cs ? cs.transitionProperty : null,
    transitionDuration: cs ? cs.transitionDuration : null
  };
}
"""

SWAP_JS = "() => window.__studySwipeSwap || null"


def before_html():
    """The pre-change index.html: saved once, else read from git HEAD."""
    if BEFORE_SNAPSHOT.exists():
        return BEFORE_SNAPSHOT.read_text(encoding="utf-8")
    try:
        out = subprocess.run(
            ["git", "show", "HEAD:index.html"], cwd=str(REPO),
            capture_output=True, check=True,
        )
    except Exception as exc:  # pragma: no cover
        print("no before snapshot:", exc)
        return None
    text = out.stdout.decode("utf-8")
    BEFORE_SNAPSHOT.parent.mkdir(parents=True, exist_ok=True)
    BEFORE_SNAPSHOT.write_text(text, encoding="utf-8")
    return text


def point_for(page, selector):
    return page.evaluate(
        """(sel) => {
            const el = document.querySelector(sel);
            if (!el) return null;
            const r = el.getBoundingClientRect();
            const card = document.getElementById('studyCard').getBoundingClientRect();
            const x = r.x + r.width / 2, y = r.y + r.height / 2;
            if (x < card.x || x > card.right || y < card.y || y > card.bottom) return null;
            return { x, y, w: r.width, h: r.height };
        }""",
        selector,
    )


def touch_steps(cdp, x, y, dx, steps, total_ms):
    cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y, "id": 1}]})
    for i in range(1, steps + 1):
        cdp.send("Input.dispatchTouchEvent", {
            "type": "touchMove",
            "touchPoints": [{"x": x + dx * i / steps, "y": y, "id": 1}],
        })
        time.sleep(total_ms / steps / 1000.0)


def mouse_steps(page, x, y, dx, steps, total_ms):
    page.mouse.move(x, y)
    page.mouse.down()
    for i in range(1, steps + 1):
        page.mouse.move(x + dx * i / steps, y, steps=1)
        time.sleep(total_ms / steps / 1000.0)


def do_phase(browser, label, base_url, html_override):
    context = browser.new_context(
        viewport={"width": 390, "height": 844}, device_scale_factor=2,
        is_mobile=True, has_touch=True, locale="fa-IR",
        service_workers="block",
    )
    if html_override is not None:
        context.route(
            "**/index.html*",
            lambda route: route.fulfill(
                status=200, content_type="text/html; charset=utf-8", body=html_override
            ),
        )
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)[:200]))
    cdp = context.new_cdp_session(page)

    page.goto(f"{base_url}/index.html?guest", wait_until="domcontentloaded", timeout=60000)
    page.wait_for_function(
        "typeof window.appState !== 'undefined' && typeof window.openStudyMode === 'function'",
        timeout=20000,
    )
    page.evaluate(TUTORIAL_JS)
    page.evaluate(INSTRUMENT_JS)
    page.wait_for_timeout(300)

    rows = []
    longest = None

    for state in STATES:
        for direction, sign in (("left", -1), ("right", 1)):
            index = state["left"] if direction == "left" else state["right"]
            expected = 1 if direction == "left" else -1
            for mode in ("touch", "mouse"):
                page.evaluate(RESET_JS, [state["stage"], index, state["flipped"]])
                page.wait_for_timeout(500)

                if state["name"] == "back_longest" and direction == "left" and mode == "touch":
                    info = page.evaluate(
                        "() => { const c = studyDeck[studyIndex];"
                        " return { len: (c.meanings && c.meanings.length ? c.meanings.join(' ') : (c.correct || '')).length,"
                        " word: c.word, deck: studyDeck.length }; }"
                    )
                    longest = info

                pt = point_for(page, state["start"])
                if not pt:
                    rows.append({"error": "start point not found", "state": state["name"]})
                    continue

                before = page.evaluate(STATE_JS)
                page.evaluate("() => { window.__studySwipeSwap = null; }")
                page.evaluate(SAMPLER_JS)

                if mode == "touch":
                    touch_steps(cdp, pt["x"], pt["y"], sign * 80, 8, 120)
                else:
                    mouse_steps(page, pt["x"], pt["y"], sign * 80, 8, 120)
                time.sleep(0.03)
                drag = page.evaluate(STATE_JS)

                if mode == "touch":
                    cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
                else:
                    page.mouse.up()

                page.wait_for_timeout(700)
                after = page.evaluate(STATE_JS)
                samples = page.evaluate("() => window.__swipeSamples")
                release = page.evaluate("() => window.__swipeRelease")
                swap = page.evaluate(SWAP_JS)
                page.evaluate("() => { window.__swipeSampler = false; }")

                window = [s for s in samples if release is not None and release <= s["t"] <= release + 450]
                blank = [s for s in window if not (s["card"] > 0.3 or s["deck1"] > 0.5)]
                window0 = [(s["t"] - release) if release else None for s in window]

                swap_gap = None
                if swap:
                    swap_gap = round(max(swap["x"], swap["y"], swap["w"], swap["h"]), 2)

                seen_ok = before["seen"] == after["seen"]
                final_front = (not after["flipped"]) and (not after["flippedClass"]) and after["pressed"] == "false"

                checks = {
                    "index": (after["index"] - before["index"]) == expected,
                    "seen": seen_ok,
                    "front": final_front,
                    "noBlank": len(blank) == 0 and len(window) > 0,
                    "swap": swap_gap is not None and swap_gap <= 1.0,
                    "dragOpacity": drag["opacity"] == 1,
                }
                rows.append({
                    "state": state["name"], "direction": direction, "mode": mode,
                    "indexBefore": before["index"], "indexAfter": after["index"],
                    "delta": after["index"] - before["index"], "expected": expected,
                    "seenBefore": before["seen"], "seenAfter": after["seen"],
                    "finalFront": final_front,
                    "frames": len(window), "blankFrames": len(blank),
                    "firstFrameMs": round(window0[0], 1) if window0 else None,
                    "lastFrameMs": round(window0[-1], 1) if window0 else None,
                    "minCard": min([s["card"] for s in window], default=None),
                    "minDeck1": min([s["deck1"] for s in window], default=None),
                    "swapGapPx": swap_gap,
                    "dragOpacity": drag["opacity"],
                    "overlayOpacity": drag["overlay"],
                    "prevClass": drag["prevClass"],
                    "deck1DuringDrag": drag["deck1Opacity"],
                    "checks": checks,
                    "pass": all(checks.values()),
                })

    # ---- reduced motion -----------------------------------------------------
    reduced = {}
    rctx = browser.new_context(
        viewport={"width": 390, "height": 844}, device_scale_factor=2,
        is_mobile=True, has_touch=True, locale="fa-IR",
        reduced_motion="reduce", service_workers="block",
    )
    if html_override is not None:
        rctx.route(
            "**/index.html*",
            lambda route: route.fulfill(
                status=200, content_type="text/html; charset=utf-8", body=html_override
            ),
        )
    rpage = rctx.new_page()
    rpage.goto(f"{base_url}/index.html?guest", wait_until="domcontentloaded", timeout=60000)
    rpage.wait_for_function(
        "typeof window.appState !== 'undefined' && typeof window.openStudyMode === 'function'",
        timeout=20000,
    )
    rpage.evaluate(TUTORIAL_JS)
    rpage.evaluate(INSTRUMENT_JS)
    rcdp = rctx.new_cdp_session(rpage)
    rpage.evaluate(RESET_JS, ["g10_w1_s1", 0, True])
    rpage.wait_for_timeout(500)
    rpt = point_for(rpage, "#studyCardBack .study-card-back-header")
    rpage.evaluate(SAMPLER_JS)
    rstart = rpage.evaluate(STATE_JS)
    touch_steps(rcdp, rpt["x"], rpt["y"], -80, 8, 120)
    time.sleep(0.03)
    rdrag = rpage.evaluate(STATE_JS)
    rcdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    rpage.wait_for_timeout(700)
    rafter = rpage.evaluate(STATE_JS)
    rsamples = rpage.evaluate("() => window.__swipeSamples")
    rrelease = rpage.evaluate("() => window.__swipeRelease")
    rpage.evaluate("() => { window.__swipeSampler = false; }")
    rwin = [s for s in rsamples if rrelease is not None and rrelease <= s["t"] <= rrelease + 450]
    rx = [abs(s["x"] - rstart["cardX"]) for s in rwin if s["x"] is not None]
    prop = rdrag["transitionProperty"] or ""
    dur = rdrag["transitionDuration"] or ""
    reduced = {
        "transitionProperty": prop,
        "transitionDuration": dur,
        "maxCardMovePx": round(max(rx), 2) if rx else None,
        "opacityMin": min([s["card"] for s in rwin], default=None),
        "opacityEnd": rafter["opacity"],
        "delta": rafter["index"] - rstart["index"],
        "finalFront": (not rafter["flipped"]) and (not rafter["flippedClass"]),
        "frames": len(rwin),
        "checks": {
            "opacityOnly": ("opacity" in prop) and ("0.12s" in dur),
            "noTravel": bool(rx) and max(rx) <= 1.0,
            "swap": (rafter["index"] - rstart["index"]) == 1,
            "front": (not rafter["flipped"]) and (not rafter["flippedClass"]),
            "crossfade": bool(rwin) and min([s["card"] for s in rwin], default=1) < 0.6,
        },
    }
    reduced["pass"] = all(reduced["checks"].values())
    rctx.close()

    # ---- filmstrip (back + left, touch) ------------------------------------
    # Freeze the transitions at fixed times so each frame is a known pose.
    page.evaluate(RESET_JS, ["g10_w1_s1", 0, True])
    page.wait_for_timeout(500)
    fpt = point_for(page, "#studyCardBack .study-card-back-header")
    cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": fpt["x"], "y": fpt["y"], "id": 1}]})
    for i in range(1, 9):
        cdp.send("Input.dispatchTouchEvent", {
            "type": "touchMove",
            "touchPoints": [{"x": fpt["x"] - 80 * i / 8, "y": fpt["y"], "id": 1}],
        })
        time.sleep(0.015)
    cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    time.sleep(0.02)
    page.evaluate(
        "() => { clearTimeout(window.__studySwipeAnimTimer); clearTimeout(window.__swipeSafetyTimer);"
        " const ids = ['studyCard', 'studyDeckBack1', 'studyDeckBack2'];"
        " window.__frozen = document.getAnimations().filter(a => a.effect && a.effect.target && ids.includes(a.effect.target.id));"
        " window.__frozen.forEach(a => a.pause()); }"
    )
    frames = []
    for i, at in enumerate([16, 35, 60, 90, 130, 200]):
        page.evaluate(
            "(t) => window.__frozen.forEach(a => { try { a.currentTime = t; } catch (e) {} })", at
        )
        page.wait_for_timeout(40)
        name = f"frame_{i:02d}.png"
        page.screenshot(path=str(FRAMES / name), scale="css", timeout=60000)
        frames.append({"file": name, "ms": at})
    context.close()

    # ---- before/after stills at two viewports ------------------------------
    shots = []
    for width, height in VIEWPORTS:
        sctx = browser.new_context(
            viewport={"width": width, "height": height}, device_scale_factor=2,
            is_mobile=True, has_touch=True, locale="fa-IR",
            service_workers="block",
        )
        if html_override is not None:
            sctx.route(
                "**/index.html*",
                lambda route: route.fulfill(
                    status=200, content_type="text/html; charset=utf-8", body=html_override
                ),
            )
        spage = sctx.new_page()
        spage.goto(f"{base_url}/index.html?guest", wait_until="domcontentloaded", timeout=60000)
        spage.wait_for_function(
            "typeof window.appState !== 'undefined' && typeof window.openStudyMode === 'function'",
            timeout=20000,
        )
        spage.evaluate(TUTORIAL_JS)
        scdp = sctx.new_cdp_session(spage)
        spage.evaluate(RESET_JS, ["g10_w1_s1", 0, True])
        spage.wait_for_timeout(500)
        pt = point_for(spage, "#studyCardBack .study-card-back-header")
        scdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": pt["x"], "y": pt["y"], "id": 1}]})
        for i in range(1, 9):
            scdp.send("Input.dispatchTouchEvent", {
                "type": "touchMove",
                "touchPoints": [{"x": pt["x"] - 80 * i / 8, "y": pt["y"], "id": 1}],
            })
            time.sleep(0.012)
        scdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        spage.wait_for_timeout(50)
        spage.evaluate(
            "() => { clearTimeout(window.__studySwipeAnimTimer); clearTimeout(window.__swipeSafetyTimer);"
            " const ids = ['studyCard', 'studyDeckBack1', 'studyDeckBack2'];"
            " document.getAnimations()"
            "   .filter(a => a.effect && a.effect.target && ids.includes(a.effect.target.id))"
            "   .forEach(a => { a.pause(); try { a.currentTime = 110; } catch (e) {} }); }"
        )
        spage.wait_for_timeout(50)
        name = f"{label}_back_left_{width}x{height}.png"
        spage.screenshot(path=str(OUT / name), scale="css", timeout=60000)
        shots.append({"file": name, "viewport": f"{width}x{height}"})
        sctx.close()

    return {
        "label": label,
        "rows": rows,
        "reduced": reduced,
        "longest": longest,
        "errors": errors,
        "frames": frames,
        "shots": shots,
    }


def table(phase):
    lines = [
        "| state | dir | input | Δindex | seen | final | frames | blank | swap px | drag opacity |",
        "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
    ]
    for r in phase["rows"]:
        if "error" in r:
            lines.append(f"| {r.get('state')} | - | - | {r['error']} | | | | | | |")
            continue
        ok = lambda b: "pass" if b else "FAIL"
        lines.append(
            f"| {r['state']} | {r['direction']} | {r['mode']} | "
            f"{r['delta']:+d} ({ok(r['checks']['index'])}) | "
            f"{ok(r['checks']['seen'])} | {ok(r['checks']['front'])} | "
            f"{r['frames']} | {r['blankFrames']} ({ok(r['checks']['noBlank'])}) | "
            f"{r['swapGapPx']} ({ok(r['checks']['swap'])}) | "
            f"{r['dragOpacity']} ({ok(r['checks']['dragOpacity'])}) |"
        )
    return "\n".join(lines)


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    OUT.mkdir(parents=True, exist_ok=True)
    FRAMES.mkdir(parents=True, exist_ok=True)

    server, port = f0.start_server()
    base_url = f"http://127.0.0.1:{port}"
    print("server:", base_url)

    import hashlib

    old_html = before_html()
    old_hash = None
    if old_html is not None:
        old_hash = hashlib.sha256(old_html.encode("utf-8")).hexdigest()[:12]
    new_html = (REPO / "index.html").read_text(encoding="utf-8")
    new_hash = hashlib.sha256(new_html.encode("utf-8")).hexdigest()[:12]

    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=f0.chrome_path(), headless=True)
        before = do_phase(browser, "before", base_url, old_html) if old_html else None
        after = do_phase(browser, "after", base_url, None)
        browser.close()
    server.shutdown()
    server.server_close()

    data = {
        "when": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "hashes": {"before": old_hash, "after": new_hash},
        "before": before,
        "after": after,
    }
    (OUT / "measurements.json").write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")

    def summary(phase):
        rows = phase["rows"]
        return {
            "runs": len(rows),
            "pass": sum(1 for r in rows if r.get("pass")),
            "blankRuns": sum(1 for r in rows if r.get("blankFrames", 0) > 0),
            "swapMax": max([r.get("swapGapPx") or 0 for r in rows], default=0),
            "dragMin": min([r.get("dragOpacity") or 0 for r in rows], default=0),
        }

    lines = [
        "# S1 — swipe delivery appearance",
        "",
        f"Run: {data['when']}  ",
        f"index.html before `{old_hash}` / after `{new_hash}`  ",
        f"Viewport 390×844, touch via CDP + mouse, 80px travel, 8 steps.",
        "",
        "## After the change",
        "",
        table(after),
        "",
        f"Reduced motion: transition `{after['reduced']['transitionProperty']}` / "
        f"`{after['reduced']['transitionDuration']}`, max card move "
        f"{after['reduced']['maxCardMovePx']}px, opacity min "
        f"{after['reduced']['opacityMin']}, delta {after['reduced']['delta']:+d}, "
        f"front={after['reduced']['finalFront']} → "
        f"{'pass' if after['reduced']['pass'] else 'FAIL'}.",
        "",
    ]
    if before:
        lines += [
            "## Before the change (git HEAD snapshot)",
            "",
            table(before),
            "",
        ]
    lines += [
        "## Summary",
        "",
        "| phase | runs | pass | runs with blank frames | max swap gap | min drag opacity |",
        "| --- | --- | --- | --- | --- | --- |",
    ]
    for phase in [before, after]:
        if not phase:
            continue
        s = summary(phase)
        lines.append(
            f"| {phase['label']} | {s['runs']} | {s['pass']}/{s['runs']} | "
            f"{s['blankRuns']} | {s['swapMax']}px | {s['dragMin']} |"
        )

    if after.get("longest"):
        lines += ["", f"Longest back card: `{after['longest']['word']}` — "
                      f"{after['longest']['len']} characters, deck {after['longest']['deck']}."]

    lines += [
        "",
        "## Frames",
        "",
        "Filmstrip (back + swipe left, 6 frames): "
        + ", ".join(f"`{f['file']}@{f['ms']}ms`" for f in after["frames"]),
        "",
        "Still at +110ms: "
        + ", ".join(f"`{s['file']}`" for s in after["shots"]),
    ]
    if before:
        lines[-1] += " | before: " + ", ".join(f"`{s['file']}`" for s in before["shots"])
    lines += [
        "",
        "## Changed files",
        "",
        "- `index.html`: stack reveal and one 260ms timeline in `flyCardAndAdvance(1)`, "
        "deck1 lift to identity, opaque still card with a 0.2 dark layer on `dir = -1`, "
        "120ms stack fade.",
        "- `tests/flashcard_streamlined.test.mjs`: test 7 now asserts the opaque card "
        "and the `is-prev-pressing` layer instead of `opacity 0.7`.",
        "- `tools/verify_flashcard_swipe.py`: this check.",
        "",
        "Page errors (after): " + (", ".join(after["errors"]) if after["errors"] else "none"),
    ]
    if before and before["errors"]:
        lines.append("Page errors (before): " + ", ".join(before["errors"]))
    REPORT.write_text("\n".join(lines) + "\n", encoding="utf-8")

    print("\n".join(lines))
    print("\nwrote", REPORT)
    failed = [r for r in after["rows"] if not r.get("pass")]
    print("after pass:", len(after["rows"]) - len(failed), "/", len(after["rows"]))
    if failed:
        sys.exit(1)


if __name__ == "__main__":
    main()
