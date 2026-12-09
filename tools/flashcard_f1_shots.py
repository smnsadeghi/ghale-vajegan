#!/usr/bin/env python3
"""F1 verification: "after" screenshots, identity diff and layout checks.

Reuses tools/flashcard_identity_snapshot.py (server, login, identity JS) so the
harness is not duplicated. Read-only against the product.

    py -3 tools/flashcard_f1_shots.py
"""

import json
import sys
from datetime import datetime, timezone
from pathlib import Path

from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import flashcard_identity_snapshot as f0  # noqa: E402

REPO = f0.REPO
OUT = REPO / "reports" / "flashcard_after_f1"
BASELINE = REPO / "tools" / "baselines" / "flashcard_identity_390x844.json"
IDENTITY_VIEWPORT = (390, 844)
SHOT_VIEWPORTS = [(390, 844), (390, 667), (320, 568)]
STYLE_EXCLUDE = {"width", "height"}

OPEN_STAGE_JS = """
(args) => {
  const stages = (typeof getActiveStages === 'function' ? getActiveStages() : null) || appState.stages || [];
  const stage = stages.find(s => String(s.id) === String(args.stageId));
  if (!stage) return { error: 'stage not found', ids: stages.map(s => s.id) };
  openStudyMode(stage);
  studyIndex = Math.max(0, Math.min(args.index || 0, studyDeck.length - 1));
  renderStudyCard();
  return {
    stageId: stage.id,
    deck: studyDeck.length,
    index: studyIndex,
    word: document.getElementById('studyCardWord').innerText,
    counter: document.getElementById('studyCounter').innerText
  };
}
"""

SCAN_JS = """
() => {
  const stages = (typeof getActiveStages === 'function' ? getActiveStages() : null) || appState.stages || [];
  const len = (s) => Array.from(s || '').length;
  const best = {
    word: { len: 0, stageId: null, index: -1, text: '' },
    hint: { len: 0, stageId: null, index: -1, text: '' },
    meaning: { len: 0, stageId: null, index: -1, text: '' }
  };
  stages.forEach((st) => {
    openStudyMode(st);
    (studyDeck || []).forEach((c, i) => {
      const meanings = (c.meanings && c.meanings.length ? c.meanings : [c.correct || '']).join(' ');
      if (len(c.word) > best.word.len) best.word = { len: len(c.word), stageId: st.id, index: i, text: c.word };
      if (len(c.hint) > best.hint.len) best.hint = { len: len(c.hint), stageId: st.id, index: i, text: c.hint };
      if (len(meanings) > best.meaning.len) best.meaning = { len: len(meanings), stageId: st.id, index: i, text: meanings };
    });
  });
  return { stages: stages.length, best };
}
"""

MEASURE_JS = r"""
() => {
  const round = (n) => Math.round(n * 100) / 100;
  const box = (sel) => {
    const el = typeof sel === 'string' ? document.querySelector(sel) : sel;
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { width: round(r.width), height: round(r.height), top: round(r.top), bottom: round(r.bottom), left: round(r.left), right: round(r.right) };
  };
  const flow = (el) => {
    if (!el) return null;
    const cs = getComputedStyle(el);
    return {
      display: cs.display,
      overflowY: cs.overflowY,
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight,
      scrolls: el.scrollHeight > el.clientHeight + 1
    };
  };
  const cardEl = document.getElementById('studyCard');
  const back = document.getElementById('studyCardBack');
  const word = document.getElementById('studyCardWord');
  const backWord = document.getElementById('studyCardBackWord');
  const meanings = document.getElementById('studyMeanings');
  const hintBlock = document.getElementById('studyHintBlock');
  const hint = document.getElementById('studyHint');
  const doc = document.documentElement;
  const card = box(cardEl);
  return {
    card,
    ratio: round(card.width / card.height),
    deck: box(document.getElementById('studyDeckBack1')),
    flipped: cardEl.classList.contains('is-flipped'),
    word: word.innerText,
    wordChars: Array.from(word.innerText).length,
    wordFlow: flow(word),
    wordFont: getComputedStyle(word).fontSize,
    backWord: backWord.innerText,
    backFace: flow(back),
    meaningsText: (meanings.innerText || '').trim(),
    meaningsFlow: flow(meanings),
    hintText: (hint.innerText || '').trim(),
    hintChars: Array.from(hint.innerText || '').length,
    hintBlock: flow(hintBlock),
    doc: {
      scrollHeight: doc.scrollHeight,
      clientHeight: doc.clientHeight,
      scrollWidth: doc.scrollWidth,
      clientWidth: doc.clientWidth,
      scrolls: doc.scrollHeight > doc.clientHeight
    }
  };
}
"""


def load_baseline():
    return json.loads(BASELINE.read_text(encoding="utf-8"))


def compare_identity(baseline, current):
    diffs = []
    checked = 0
    for state in ("front", "back"):
        b_els = baseline["cards"][state]["elements"]
        c_els = current["cards"][state]["elements"]
        for key, b_el in b_els.items():
            c_el = c_els.get(key)
            if not b_el or not c_el:
                continue
            for prop, value in b_el["styles"].items():
                if prop in STYLE_EXCLUDE:
                    continue
                checked += 1
                if c_el["styles"].get(prop) != value:
                    diffs.append([state, key, prop, value, c_el["styles"].get(prop)])
    return checked, diffs


def ratio_error(width, height):
    target = 5 / 7
    return round(abs((width / height) - target) / target * 100, 3)


def layout_checks(rows):
    checks = []
    for row in rows:
        vp = f'{row["viewport"]["width"]}×{row["viewport"]["height"]}'
        r = row["rects"]
        d = row["derived"]
        card = r["card"]
        lefts = [r["header"]["left"], r["progressSegs"]["left"], r["navRow"]["left"], r["cardRow"]["left"]]
        rights = [r["header"]["right"], r["progressSegs"]["right"], r["navRow"]["right"], r["cardRow"]["right"]]
        checks.append({
            "viewport": vp,
            "card": f'{round(card["width"], 1)}×{round(card["height"], 1)}',
            "ratio": d["cardAspect"],
            "ratioErrPct": ratio_error(card["width"], card["height"]),
            "headerW": round(r["header"]["width"], 1),
            "progressW": round(r["progressSegs"]["width"], 1),
            "navW": round(r["navRow"]["width"], 1),
            "cardW": round(card["width"], 1),
            "edgeDeltaMax": round(max(max(lefts) - min(lefts), max(rights) - min(rights)), 2),
            "deadTop": round(card["top"] - r["progressSegs"]["bottom"], 1),
            "deadBottom": round(r["navRow"]["top"] - card["bottom"], 1),
            "docScrolls": d["docScrolls"],
            "chrome": round(row["viewport"]["height"] - r["cardRow"]["height"], 1),
            "prevBtn": f'{round(r["prevBtn"]["width"], 1)}×{round(r["prevBtn"]["height"], 1)}',
            "cta": f'{round(r["cta"]["width"], 1)}×{round(r["cta"]["height"], 1)}',
            "nextBtn": f'{round(r["nextBtn"]["width"], 1)}×{round(r["nextBtn"]["height"], 1)}',
            "navH": round(r["navRow"]["height"], 1),
        })
    return checks


def run_viewport_shots(browser, url, width, height, targets):
    context, page, errors = f0.new_page(browser, width, height)
    result = {}
    try:
        opened = f0.open_study(page, url)
        page.screenshot(path=str(OUT / f"front_{width}x{height}.png"), scale="css", timeout=120000)
        f0.set_flipped(page, True)
        page.screenshot(path=str(OUT / f"back_{width}x{height}.png"), scale="css", timeout=120000)
        result["back"] = page.evaluate(MEASURE_JS)
        result["back"]["stage"] = opened

        f0.set_flipped(page, False)
        info_word = page.evaluate(OPEN_STAGE_JS, targets["word"])
        page.wait_for_timeout(300)
        page.screenshot(path=str(OUT / f"longest_word_{width}x{height}.png"), scale="css", timeout=120000)
        result["longest_word"] = page.evaluate(MEASURE_JS)
        result["longest_word"]["open"] = info_word

        info_hint = page.evaluate(OPEN_STAGE_JS, targets["hint"])
        page.wait_for_timeout(300)
        f0.set_flipped(page, True)
        page.screenshot(path=str(OUT / f"longest_hint_{width}x{height}.png"), scale="css", timeout=120000)
        result["longest_hint"] = page.evaluate(MEASURE_JS)
        result["longest_hint"]["open"] = info_hint

        f0.set_flipped(page, False)
        info_meaning = page.evaluate(OPEN_STAGE_JS, targets["meaning"])
        page.wait_for_timeout(300)
        f0.set_flipped(page, True)
        result["longest_meaning"] = page.evaluate(MEASURE_JS)
        result["longest_meaning"]["open"] = info_meaning
    finally:
        context.close()
    return result, errors


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    OUT.mkdir(parents=True, exist_ok=True)
    server, port = f0.start_server()
    base_url = f"http://127.0.0.1:{port}"
    print("server:", base_url)

    payload = {
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "source": "tools/flashcard_f1_shots.py",
    }
    page_errors = []

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=f0.chrome_path(), headless=True)
            try:
                # Identity snapshot after F1 + diff against the F0 baseline.
                context, page, errors = f0.new_page(browser, *IDENTITY_VIEWPORT)
                try:
                    opened = f0.open_study(page, base_url)
                    front = f0.capture_identity(page, "front", "#studyCardFront")
                    f0.set_flipped(page, True)
                    back = f0.capture_identity(page, "back", "#studyCardBack")
                    current = {
                        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
                        "source": "tools/flashcard_f1_shots.py",
                        "stage": opened,
                        "cards": {"front": front, "back": back},
                    }
                    (OUT / "identity_after.json").write_text(
                        json.dumps(current, ensure_ascii=False, indent=2), encoding="utf-8"
                    )
                    checked, diffs = compare_identity(load_baseline(), current)
                    payload["identity"] = {"checked": checked, "diffs": diffs}
                    page_errors.extend(errors)
                finally:
                    context.close()

                # Layout across the six F0 viewports.
                rows = []
                deck_checks = []
                for width, height in f0.VIEWPORTS:
                    context, page, errors = f0.new_page(browser, width, height)
                    try:
                        f0.open_study(page, base_url)
                        row = page.evaluate(f0.LAYOUT_JS)
                        rows.append(row)
                        deck = page.evaluate(
                            "() => { const d = document.getElementById('studyDeckBack1');"
                            " const c = document.getElementById('studyCard');"
                            " return {deckW: parseFloat(getComputedStyle(d).width), cardW: parseFloat(getComputedStyle(c).width),"
                            " deckOffsetW: d.offsetWidth, cardOffsetW: c.offsetWidth,"
                            " deckOffsetH: d.offsetHeight, cardOffsetH: c.offsetHeight}; }"
                        )
                        deck_checks.append({"viewport": f"{width}x{height}", **deck})
                        page_errors.extend(errors)
                    finally:
                        context.close()
                payload["layout"] = layout_checks(rows)
                payload["deck"] = deck_checks

                # "After" screenshots + long content measurements.
                context, page, errors = f0.new_page(browser, *IDENTITY_VIEWPORT)
                try:
                    f0.open_study(page, base_url)
                    targets_raw = page.evaluate(SCAN_JS)
                    page_errors.extend(errors)
                finally:
                    context.close()
                targets = targets_raw["best"]
                payload["targets"] = targets
                print("\n== scanned longest content across", targets_raw["stages"], "stages ==")
                for kind in ("word", "meaning", "hint"):
                    item = targets[kind]
                    print(f'  {kind}: {item["len"]} chars in stage {item["stageId"]} card {item["index"] + 1} -> {item["text"]}')

                shots = {}
                for width, height in SHOT_VIEWPORTS:
                    shots[f"{width}x{height}"], errors = run_viewport_shots(
                        browser, base_url, width, height, targets
                    )
                    page_errors.extend(errors)
                payload["shots"] = shots
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()

    payload["pageErrors"] = page_errors
    (OUT / "measurements.json").write_text(
        json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    print("\n== identity vs baseline ==")
    print(f'fields compared: {payload["identity"]["checked"]}, diffs: {len(payload["identity"]["diffs"])}')
    for d in payload["identity"]["diffs"][:40]:
        print("  DIFF", d)

    print("\n== layout ==")
    header = ("| viewport | card | ratio | err% | headerW | progressW | navW | edgeΔ | deadTop | deadBottom"
              " | docScroll | chrome | prev | cta | next |")
    print(header)
    print("|" + "---|" * 16)
    for c in payload["layout"]:
        print(
            f'| {c["viewport"]} | {c["card"]} | {c["ratio"]} | {c["ratioErrPct"]} | {c["headerW"]} |'
            f' {c["progressW"]} | {c["navW"]} | {c["edgeDeltaMax"]} | {c["deadTop"]} | {c["deadBottom"]} |'
            f' {c["docScrolls"]} | {c["chrome"]} | {c["prevBtn"]} | {c["cta"]} | {c["nextBtn"]} |'
        )

    print("\n== deck stack vs card ==")
    for d in payload["deck"]:
        print(
            f'{d["viewport"]}: deck layout {d["deckOffsetW"]}×{d["deckOffsetH"]} vs card'
            f' {d["cardOffsetW"]}×{d["cardOffsetH"]} (deck wider: {d["deckOffsetW"] > d["cardOffsetW"]})'
        )

    print("\n== long content ==")
    for vp, states in payload["shots"].items():
        for name in ("back", "longest_word", "longest_hint", "longest_meaning"):
            s = states[name]
            m = s["meaningsFlow"]
            h = s["hintBlock"]
            print(
                f'{vp} {name}: wordChars={s["wordChars"]} wordScrolls={s["wordFlow"]["scrolls"]}'
                f' ratio={s["ratio"]} docScrolls={s["doc"]["scrolls"]}'
                f' meanings={m["scrollHeight"]}/{m["clientHeight"]} scrolls={m["scrolls"]}'
                f' hint={h["scrollHeight"]}/{h["clientHeight"]} scrolls={h["scrolls"]}'
                f' hintChars={s["hintChars"]}'
            )
        print(f'  word: {states["longest_word"]["word"]}')
        print(f'  hint: {states["longest_hint"]["hintText"][:90]}')
        print(f'  meaning: {states["longest_meaning"]["meaningsText"][:90]}')

    if page_errors:
        print("\npage errors:", page_errors)
    print("\nwrote", OUT)


if __name__ == "__main__":
    main()
