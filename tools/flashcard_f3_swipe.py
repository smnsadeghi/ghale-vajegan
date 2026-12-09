#!/usr/bin/env python3
"""F3 verification: drag opacity and the pointer gesture contract.

Drives the real study card with Playwright mouse input and reads the products'
own state after each gesture. Read-only against the product.

    py -3 tools/flashcard_f3_swipe.py

Outputs:
    reports/flashcard_after_f3/drag_left_390x844.png
    reports/flashcard_after_f3/measurements.json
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

OUT = f0.REPO / "reports" / "flashcard_after_f3"
VIEWPORT = (390, 844)

RESET_JS = """
() => {
  studyIndex = 0;
  isCardFlipped = false;
  isAnimatingSwipe = false;
  isFlipping = false;
  applyCardFlipState();
  renderStudyCard();
  return { index: studyIndex, flipped: isCardFlipped, cards: studyDeck.length };
}
"""

STATE_JS = """
() => {
  const card = document.getElementById('studyCard');
  return {
    index: studyIndex,
    flipped: isCardFlipped,
    word: (document.getElementById('studyCardWord') || {}).innerText,
    opacity: getComputedStyle(card).opacity,
    inlineOpacity: card.style.opacity,
    transform: card.style.transform,
    incomingVisible: (() => {
      const inc = document.getElementById('studyCardIncoming');
      return inc ? inc.style.display !== 'none' : false;
    })()
  };
}
"""

REDUCED_JS = """
() => {
  const card = document.getElementById('studyCard');
  const cs = getComputedStyle(card);
  return { transitionProperty: cs.transitionProperty, transitionDuration: cs.transitionDuration,
           opacity: cs.opacity, index: studyIndex, flipped: isCardFlipped };
}
"""


def card_center(page):
    return page.evaluate(
        "() => { const r = document.getElementById('studyCard').getBoundingClientRect();"
        " return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }"
    )


def gesture(page, dx, hold_ms=0, steps=1, sample=False, shot_path=None):
    """Press on the card, move dx px over hold_ms, optionally sample, release."""
    centre = card_center(page)
    page.mouse.move(centre["x"], centre["y"])
    page.mouse.down()
    started = time.perf_counter()
    if steps <= 1:
        page.mouse.move(centre["x"] + dx, centre["y"])
        if hold_ms:
            time.sleep(hold_ms / 1000)
    else:
        for step in range(1, steps + 1):
            page.mouse.move(centre["x"] + dx * step / steps, centre["y"])
            time.sleep(hold_ms / 1000 / steps)
    mid = None
    if sample:
        page.wait_for_timeout(90)  # let the drag frame paint
        mid = page.evaluate(STATE_JS)
    if shot_path is not None:
        page.wait_for_timeout(90)
        page.screenshot(path=str(shot_path), scale="css", timeout=120000)
        mid = page.evaluate(STATE_JS)
    page.mouse.up()
    wall_ms = round((time.perf_counter() - started) * 1000, 1)
    page.wait_for_timeout(500)
    final = page.evaluate(STATE_JS)
    return {
        "dx": dx,
        "holdMs": hold_ms,
        "steps": steps,
        "wallMs": wall_ms,
        "speedPxPerMs": round(abs(dx) / wall_ms, 3) if wall_ms else None,
        "mid": mid,
        "final": final,
    }


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    OUT.mkdir(parents=True, exist_ok=True)
    server, port = f0.start_server()
    base_url = f"http://127.0.0.1:{port}"
    print("server:", base_url)

    payload = {
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "source": "tools/flashcard_f3_swipe.py",
        "viewport": f"{VIEWPORT[0]}x{VIEWPORT[1]}",
    }
    page_errors = []

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=f0.chrome_path(), headless=True)
            context, page, errors = f0.new_page(browser, *VIEWPORT)
            try:
                opened = f0.open_study(page, base_url)
                payload["stage"] = opened
                print("opened:", opened["stageId"], "cards:", opened["deckLength"])

                scenarios = {}

                def run(name, dx, hold_ms=0, steps=1, sample=False, shot=None, expect_index=0, start_index=0):
                    page.evaluate(RESET_JS)
                    if start_index:
                        page.evaluate("() => { studyIndex = 1; isCardFlipped = false; renderStudyCard(); }")
                    result = gesture(page, dx, hold_ms=hold_ms, steps=steps, sample=sample, shot_path=shot)
                    result["expectedIndex"] = expect_index
                    result["startIndex"] = start_index
                    scenarios[name] = result
                    return result

                # 1. Tap without movement must flip the card.
                run("tap", 0)
                # 2. 8px of jitter is still a tap (inside the 12px slop).
                run("jitter_8px", 8)
                # 3. 20px moved slowly is neither tap nor swipe: spring back only.
                run("slow_20px", 20, hold_ms=400, steps=4)
                # 4. 40px flicked fast advances (28px rule at >= 0.5px/ms).
                run("fast_40px", -40, expect_index=1)
                # 5. 80px of slow travel advances by distance alone.
                run("slow_80px", -80, hold_ms=400, steps=8, expect_index=1)
                # 6. Right drag on the first card is a rubber band.
                run("right_80px_first_card", 80, hold_ms=400, steps=8)
                # 6b. Right drag from card 2 walks back to card 1 via the incoming card.
                run("right_80px_second_card", 80, hold_ms=400, steps=8, start_index=1, expect_index=0)
                # 7. Mid-drag evidence: opacity stays 1 and the back card's word
                #    must not be readable through the top card.
                run("drag_left_110px", -110, hold_ms=180, steps=6, sample=True,
                    shot=OUT / "drag_left_390x844.png", expect_index=1)

                payload["scenarios"] = scenarios
                page_errors.extend(errors)
            finally:
                context.close()

            # Reduced motion: instant transforms, 120ms opacity crossfade.
            context, page, errors = f0.new_page(browser, *VIEWPORT)
            try:
                f0.open_study(page, base_url)
                page.emulate_media(reduced_motion="reduce")
                page.wait_for_timeout(200)
                before = page.evaluate(REDUCED_JS)
                page.evaluate(RESET_JS)
                centre = card_center(page)
                page.mouse.move(centre["x"], centre["y"])
                page.mouse.down()
                for step in range(1, 9):
                    page.mouse.move(centre["x"] - 80 * step / 8, centre["y"])
                    time.sleep(0.05)
                page.mouse.up()
                page.wait_for_timeout(60)
                mid_fade = page.evaluate(REDUCED_JS)
                page.wait_for_timeout(420)
                after = page.evaluate(REDUCED_JS)
                payload["reducedMotion"] = {"before": before, "duringFade": mid_fade, "after": after}
                page_errors.extend(errors)
            finally:
                context.close()
            browser.close()
    finally:
        server.shutdown()
        server.server_close()

    payload["pageErrors"] = page_errors
    (OUT / "measurements.json").write_text(
        json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    print("\n== gesture contract ==")
    print("| scenario | dx | wall ms | speed px/ms | index from→to | flipped | outcome |")
    print("|" + "---|" * 7)
    for name, r in payload["scenarios"].items():
        f = r["final"]
        outcome = []
        if f["flipped"]:
            outcome.append("flip")
        if f["index"] != r["startIndex"]:
            outcome.append(f"card {f['index'] + 1}")
        if not outcome:
            outcome.append("spring back")
        print(f'| {name} | {r["dx"]} | {r["wallMs"]} | {r["speedPxPerMs"]} |'
              f' {r["startIndex"] + 1}→{f["index"] + 1} | {f["flipped"]} | {", ".join(outcome)} |')

    print("\n== opacity during drag ==")
    for name, r in payload["scenarios"].items():
        if r["mid"]:
            print(f'{name}: opacity={r["mid"]["opacity"]} inline={r["mid"]["inlineOpacity"]}'
                  f' transform={r["mid"]["transform"]} word={r["mid"]["word"]}')

    print("\n== reduced motion ==")
    print("before:", json.dumps(payload["reducedMotion"]["before"], ensure_ascii=False))
    print("during 120ms fade:", json.dumps(payload["reducedMotion"]["duringFade"], ensure_ascii=False))
    print("after:", json.dumps(payload["reducedMotion"]["after"], ensure_ascii=False))

    if page_errors:
        print("\npage errors:", page_errors)
    print("\nwrote", OUT)


if __name__ == "__main__":
    main()
