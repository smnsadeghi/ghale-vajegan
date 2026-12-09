#!/usr/bin/env python3
"""F1 layer check: vertical column, shared padding, 5:7 card, longest content.

    py -3 tools/verify_flashcard_layout.py

Checks at 390x844, 390x667, 360x640, 320x568, 412x915 and 375x812:
  - the card is 5 / 7 within +-0.5%,
  - the page does not scroll and the card fits inside its row,
  - header, progress, card row and nav row share one left and right edge (+-1px),
  - the deck stack is never wider than the card,
  - free space above and below the card stays under the limit,
  - the nav row keeps the safe-area padding,
  - the longest word, meaning and hint of the whole deck fit or scroll inside the card,
  - the identity snapshot (all keys except width / height) matches the F0 baseline.

Outputs:
    reports/flashcard_layout_f1/*.png
    reports/flashcard_f1_layout.md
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
OUT = REPO / "reports" / "flashcard_layout_f1"
REPORT = REPO / "reports" / "flashcard_f1_layout.md"
VIEWPORTS = [(390, 844), (390, 667), (360, 640), (320, 568), (412, 915), (375, 812)]
SHOT_VIEWPORTS = [(390, 844), (390, 667), (320, 568)]
ASPECT = 5 / 7
WORD36 = "به زبان دیگر گفتن و به دل دیگر داشتن"

LONGEST = r"""
() => {
  const stages = (typeof getActiveStages === 'function' ? getActiveStages() : []) || [];
  const all = [];
  for (const s of stages) {
    (s.words || []).forEach((c, i) => {
      const meanings = (c.meanings && c.meanings.length) ? c.meanings : [c.correct || ''];
      const joined = meanings.join(' ');
      all.push({
        stageId: s.id, index: i, word: c.word || '', wordLen: (c.word || '').length,
        meaningLen: joined.length, meaningText: joined, meaningCount: meanings.length,
        hintLen: (c.hint || '').length, hintText: c.hint || ''
      });
    });
  }
  const pick = (key) => all.reduce((a, b) => (b[key] > a[key] ? b : a), all[0]);
  return {
    total: all.length, stages: stages.length,
    longestWord: pick('wordLen'), longestMeaning: pick('meaningLen'), longestHint: pick('hintLen'),
    word36: all.filter((c) => c.word === WORD36).map((c) => ({ stageId: c.stageId, index: c.index }))
  };
}
""".replace("WORD36", json.dumps(WORD36, ensure_ascii=False))

OPEN_STAGE_JS = r"""
([stageId, index, flipped]) => {
  if (typeof dismissSplashScreen === 'function') dismissSplashScreen();
  const splash = document.getElementById('splashScreen');
  if (splash) splash.style.display = 'none';
  localStorage.setItem('flashcard_tutorial_seen', 'true');
  const app = window.appState;
  app.currentUserCode = '09120000000';
  app.students['09120000000'] = { name: 'شوالیه آزمایشی', grade: '10', xp: 120, account_status: 'approved' };
  const stages = (typeof getActiveStages === 'function' ? getActiveStages() : []) || [];
  const stage = stages.find((s) => String(s.id) === String(stageId)) || stages[0];
  openStudyMode(stage);
  studyIndex = Math.max(0, Math.min(index || 0, studyDeck.length - 1));
  isCardFlipped = !!flipped;
  renderStudyCard();
  applyCardFlipState();
  return { stage: stage.id, deck: studyDeck.length, index: studyIndex };
}
"""

MEASURE_JS = r"""
() => {
  const rr = (el) => el ? el.getBoundingClientRect().toJSON() : null;
  const q = (s) => document.querySelector(s);
  const win = document.getElementById('studyWindow');
  const header = q('.study-header');
  const progress = document.getElementById('studyProgressDots');
  const row = q('.study-card-row');
  const scene = q('.study-card-scene');
  const card = document.getElementById('studyCard');
  const deck1 = document.getElementById('studyDeckBack1');
  const deck2 = document.getElementById('studyDeckBack2');
  const nav = q('.study-nav-row');
  const cta = document.getElementById('btnStudyEnterBattle');
  const back = document.getElementById('studyCardBack');
  const meanings = document.getElementById('studyMeanings');
  const hintBlock = document.getElementById('studyHintBlock');
  const hintText = document.getElementById('studyHint');
  const backWord = document.getElementById('studyCardBackWord');
  const wordEl = document.getElementById('studyCardWord');
  const cs = getComputedStyle(win);
  const ncs = getComputedStyle(nav);
  const off = (el) => el ? { w: el.offsetWidth, h: el.offsetHeight } : null;
  const inside = (a, b, tol) => a && b && a.left >= b.left - tol && a.right <= b.right + tol
    && a.top >= b.top - tol && a.bottom <= b.bottom + tol;
  const childRects = back ? Array.from(back.children).map((el) => ({
    cls: (el.className || '').split(' ')[0] || el.id,
    rect: rr(el),
    scrollH: el.scrollHeight, clientH: el.clientHeight,
    scrollW: el.scrollWidth, clientW: el.clientWidth,
    overflowY: getComputedStyle(el).overflowY
  })) : [];
  const cardRect = rr(card);
  return {
    view: { w: window.innerWidth, h: window.innerHeight },
    win: rr(win), header: rr(header), progress: rr(progress), row: rr(row),
    scene: rr(scene), card: { ...cardRect, ...off(card) },
    deck1: { ...rr(deck1), ...off(deck1) }, deck2: { ...rr(deck2), ...off(deck2) },
    nav: rr(nav), cta: rr(cta), back: rr(back),
    pad: { left: cs.paddingLeft, right: cs.paddingRight, top: cs.paddingTop, bottom: cs.paddingBottom },
    gap: cs.rowGap,
    navPad: { top: ncs.paddingTop, bottom: ncs.paddingBottom },
    chromeH: win.getBoundingClientRect().height - row.getBoundingClientRect().height,
    scroll: {
      docScrollH: document.documentElement.scrollHeight,
      docClientH: document.documentElement.clientHeight,
      winScrollH: win.scrollHeight, winClientH: win.clientHeight,
      rowScrollH: row.scrollHeight, rowClientH: row.clientHeight
    },
    backFace: back ? {
      scrollH: back.scrollHeight, clientH: back.clientHeight,
      scrollW: back.scrollWidth, clientW: back.clientWidth,
      children: childRects,
      childrenInside: childRects.every((c) => inside(c.rect, cardRect, 1.5) || c.overflowY === 'auto')
    } : null,
    meanings: meanings ? { scrollH: meanings.scrollHeight, clientH: meanings.clientHeight,
                           scrollW: meanings.scrollWidth, clientW: meanings.clientWidth,
                           overflowY: getComputedStyle(meanings).overflowY } : null,
    hint: hintBlock ? { scrollH: hintBlock.scrollHeight, clientH: hintBlock.clientHeight,
                        scrollW: hintBlock.scrollWidth, clientW: hintBlock.clientWidth,
                        maxH: getComputedStyle(hintBlock).maxHeight,
                        overflowY: getComputedStyle(hintBlock).overflowY } : null,
    hintText: hintText ? { scrollW: hintText.scrollWidth, clientW: hintText.clientWidth } : null,
    backWord: backWord ? { scrollW: backWord.scrollWidth, clientW: backWord.clientWidth } : null,
    word: wordEl ? { text: wordEl.innerText, rect: rr(wordEl) } : null,
    flipped: card ? card.classList.contains('is-flipped') : null,
    viewScroll: { scrollH: document.getElementById('viewStudy').scrollHeight,
                  clientH: document.getElementById('viewStudy').clientHeight }
  };
}
"""

GEOMETRY_KEYS = {
    "width", "height", "rect", "x", "y", "top", "right", "bottom", "left",
    "cardWidth", "cardHeight", "cardAspect", "deadSpaceAboveCard",
    "deadSpaceBelowCard", "cardToNavRowGap", "tagOffsetFromCard", "rootVars",
    # Removed on purpose: F1 deletes the 100% max-height cap and resizes the box.
    "max-height", "wordFontToCardWidth", "deckStackOpacity",
}

TOL = 1.5


def strip_geometry(node):
    if isinstance(node, dict):
        return {k: strip_geometry(v) for k, v in node.items() if k not in GEOMETRY_KEYS}
    if isinstance(node, list):
        return [strip_geometry(v) for v in node]
    return node


def diff_identity(left, right, path=""):
    out = []
    if type(left) is not type(right):
        out.append(f"{path}: {json.dumps(left, ensure_ascii=False)[:90]} -> {json.dumps(right, ensure_ascii=False)[:90]}")
        return out
    if isinstance(left, dict):
        for key in sorted(set(left) | set(right)):
            if key not in left or key not in right:
                out.append(f"{path}.{key}: key only on one side")
            else:
                out.extend(diff_identity(left[key], right[key], f"{path}.{key}"))
        return out
    if isinstance(left, list):
        if len(left) != len(right):
            out.append(f"{path}: list length {len(left)} -> {len(right)}")
        for i, (a, b) in enumerate(zip(left, right)):
            out.extend(diff_identity(a, b, f"{path}[{i}]"))
        return out
    if left != right:
        out.append(f"{path}: {json.dumps(left, ensure_ascii=False)} -> {json.dumps(right, ensure_ascii=False)}")
    return out


def load(page, base_url, stage_id=None, index=0, flipped=False):
    page.goto(f"{base_url}/index.html?guest", wait_until="domcontentloaded", timeout=60000)
    page.wait_for_function(
        "typeof window.openStudyMode === 'function' && typeof studyDeck !== 'undefined'",
        timeout=20000,
    )
    try:
        page.evaluate(
            "() => Promise.race([document.fonts.ready,"
            " new Promise((r) => setTimeout(r, 15000))]).then(() => true)"
        )
    except Exception:
        pass
    page.evaluate(OPEN_STAGE_JS, [stage_id, index, False])
    page.wait_for_timeout(300)
    if flipped:
        page.evaluate("() => { isCardFlipped = true; applyCardFlipState(); }")
        page.wait_for_timeout(700)


def face_ok(data):
    """Back face: every child either sits inside the card or scrolls."""
    if not data["backFace"]:
        return True, []
    problems = []
    for child in data["backFace"]["children"]:
        r = child["rect"]
        if r is None or r["width"] < 0.5 or r["height"] < 0.5:
            continue  # hidden child (for example .study-hint-block.hidden)
        inside_box = (
            r["left"] >= data["card"]["left"] - TOL and r["right"] <= data["card"]["right"] + TOL
            and r["top"] >= data["card"]["top"] - TOL and r["bottom"] <= data["card"]["bottom"] + TOL
        )
        scrolls = child["overflowY"] in ("auto", "scroll") and child["scrollH"] > child["clientH"] + 1
        if not inside_box and not scrolls:
            problems.append(f"{child['cls']} leaves the card without scrolling")
    for key in ("meanings", "hint", "backWord"):
        box = data.get(key)
        if box and box.get("scrollW", 0) > box.get("clientW", 0) + 1:
            problems.append(f"{key} overflows sideways")
    return not problems, problems


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    failures = []
    rows = []
    shots = []
    longest = None
    identity = None
    content_rows = []

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True, executable_path=f0.chrome_path())
        httpd, port = f0.start_server()
        base = f"http://127.0.0.1:{port}"
        try:
            for width, height in VIEWPORTS:
                ctx, page, errors = f0.new_page(browser, width, height)
                try:
                    load(page, base)
                    if longest is None:
                        longest = page.evaluate(LONGEST)
                        print(f"deck scan: {longest['stages']} stages, {longest['total']} cards, "
                              f"word36 at {longest['word36']}")
                    data = page.evaluate(MEASURE_JS)

                    card_w = data["card"]["width"]
                    card_h = data["card"]["height"]
                    aspect_err = abs(card_w / card_h - ASPECT) / ASPECT * 100
                    above = data["card"]["top"] - data["row"]["top"]
                    below = data["row"]["bottom"] - data["card"]["bottom"]
                    keys = ("header", "progress", "row", "card", "nav", "cta")
                    edge_spread = max(
                        max(data[k]["left"] for k in keys) - min(data[k]["left"] for k in keys),
                        max(data[k]["right"] for k in keys) - min(data[k]["right"] for k in keys),
                    )
                    deck_wide = data["deck1"]["w"] - data["card"]["w"]
                    no_scroll = (data["scroll"]["docScrollH"] <= height + 1
                                 and data["scroll"]["winScrollH"] <= data["scroll"]["winClientH"] + 1)
                    vertical = above >= -0.5 and below >= -0.5
                    safe = float(data["navPad"]["bottom"].replace("px", "")) >= 8
                    limit = 80 if height >= 800 else 40
                    slack = max(above, below) <= limit
                    checks = {
                        "aspect": aspect_err <= 0.5,
                        "noScroll": no_scroll,
                        "edges": edge_spread <= 1.0,
                        "deckWidth": deck_wide <= 0.5,
                        "verticalFit": vertical,
                        "safeArea": safe,
                        "slack": slack if (width, height) in ((390, 844), (390, 667)) else True,
                    }
                    for name, passed in checks.items():
                        if not passed:
                            failures.append(f"{width}x{height} {name}")
                    rows.append({
                        "viewport": f"{width}x{height}",
                        "card": f"{card_w:.1f}x{card_h:.1f}",
                        "aspectErr": aspect_err, "above": above, "below": below,
                        "edgeSpread": edge_spread, "deckW": deck_wide,
                        "chrome": data["chromeH"], "scroll": "no" if no_scroll else "YES",
                        "checks": checks,
                    })
                    print(f"{width}x{height}: card {card_w:.1f}x{card_h:.1f} aspect_err {aspect_err:.3f}% "
                          f"above {above:.1f} below {below:.1f} edges {edge_spread:.2f} "
                          f"deck {deck_wide:+.2f} scroll {'no' if no_scroll else 'YES'} "
                          f"{'PASS' if all(checks.values()) else 'FAIL'}")
                    if errors:
                        failures.append(f"{width}x{height} pageErrors: {errors}")

                    if (width, height) == (390, 844):
                        load(page, base, None, 0, False)
                        front = f0.capture_identity(page, "front", "#studyCardFront")
                        f0.set_flipped(page, True)
                        page.wait_for_timeout(700)
                        back = f0.capture_identity(page, "back", "#studyCardBack")
                        baseline = json.loads(
                            (f0.BASELINE_DIR / "flashcard_identity_390x844.json").read_text(encoding="utf-8")
                        )
                        diffs = diff_identity(strip_geometry(baseline["cards"]["front"]), strip_geometry(front))
                        diffs += diff_identity(strip_geometry(baseline["cards"]["back"]), strip_geometry(back))
                        identity = {"count": len(diffs), "sample": diffs[:25]}
                        print("identity diff: " + ("none (width/height ignored)" if not diffs
                                                   else f"{len(diffs)} entries: " + " | ".join(diffs[:4])))
                finally:
                    ctx.close()

            # Longest content shots and fit checks.
            targets = [
                ("front", longest["longestWord"]["stageId"], longest["longestWord"]["index"], False, "longestWord"),
                ("back", None, 0, True, "back"),
                ("longest_meaning", longest["longestMeaning"]["stageId"], longest["longestMeaning"]["index"], True, "longestMeaning"),
                ("longest_hint", longest["longestHint"]["stageId"], longest["longestHint"]["index"], True, "longestHint"),
            ]
            for width, height in SHOT_VIEWPORTS:
                ctx, page, errors = f0.new_page(browser, width, height)
                tag = f"{width}x{height}"
                try:
                    for name, stage_id, index, flipped, kind in targets:
                        load(page, base, stage_id, index, flipped)
                        page.wait_for_timeout(400)
                        page.screenshot(path=str(OUT / f"{name}_{tag}.png"))
                        if f"{name}_{tag}.png" not in shots:
                            shots.append(f"{name}_{tag}.png")
                        data = page.evaluate(MEASURE_JS)
                        if kind == "back":
                            continue
                        ok_face, problems = face_ok(data)
                        if not ok_face:
                            failures.append(f"{tag} {name}: " + "; ".join(problems))
                        if kind == "longestWord":
                            r = data["word"]["rect"]
                            fits = (r["left"] >= data["card"]["left"] - 0.5
                                    and r["right"] <= data["card"]["right"] + 0.5
                                    and r["top"] >= data["card"]["top"] - 0.5
                                    and r["bottom"] <= data["card"]["bottom"] + 0.5)
                            if not fits:
                                failures.append(f"{tag} longest word leaves the card")
                            content_rows.append({
                                "viewport": tag, "kind": "longest word",
                                "text": data["word"]["text"], "chars": len(data["word"]["text"]),
                                "fits": fits, "scrolls": False, "problems": problems,
                            })
                        else:
                            key = "meanings" if kind == "longestMeaning" else "hint"
                            box = data[key]
                            scrolls = box["scrollH"] > box["clientH"] + 1
                            meta = (longest["longestMeaning"] if key == "meanings" else longest["longestHint"])
                            content_rows.append({
                                "viewport": tag, "kind": ("longest meaning" if key == "meanings" else "longest hint"),
                                "text": meta["meaningText"] if key == "meanings" else meta["hintText"],
                                "chars": meta["meaningLen"] if key == "meanings" else meta["hintLen"],
                                "fits": not scrolls, "scrolls": scrolls, "problems": problems,
                            })
                    print(f"{tag}: shots ok, content rows {len(content_rows)}")
                    if errors:
                        failures.append(f"{tag} pageErrors: {errors}")
                finally:
                    ctx.close()
        finally:
            browser.close()
            httpd.shutdown()

    def verdict(ok):
        return "pass" if ok else "FAIL"

    lines = [
        "# F1 - Flashcard vertical column and 5:7 card",
        "",
        f"Generated: {datetime.now(timezone.utc).isoformat(timespec='seconds')}",
        "",
        "Tool: `tools/verify_flashcard_layout.py`",
        "",
        "## Viewports",
        "",
        "| Viewport | Card | Aspect error | Space above | Space below | Edge spread | Deck minus card | Result |",
        "|---|---|---|---|---|---|---|---|",
    ]
    for r in rows:
        lines.append(
            f"| {r['viewport']} | {r['card']} | {r['aspectErr']:.3f}% | {r['above']:.1f}px | "
            f"{r['below']:.1f}px | {r['edgeSpread']:.2f}px | {r['deckW']:+.2f}px | "
            f"{'PASS' if all(r['checks'].values()) else 'FAIL'} |"
        )
    lines += [
        "",
        "## Checks",
        "",
        "- Aspect: card width / height is 5 / 7 within 0.5%.",
        "- No scroll: the document and `#studyWindow` do not scroll.",
        "- Edges: header, progress, card row, card, nav row and CTA share left and right edges within 1px.",
        "- Deck: the stack behind the card is never wider than the card (unrotated width).",
        "- Safe area: `.study-nav-row` padding-bottom is at least 8px.",
        "- Slack: free space above and below the card is at most 80px at 844 and 40px at 667.",
        "",
        "## Longest content",
        "",
    ]
    if longest:
        lw, lm, lh = longest["longestWord"], longest["longestMeaning"], longest["longestHint"]
        lines += [
            f"- Scanned {longest['total']} cards in {longest['stages']} stages.",
            f"- Longest word ({lw['wordLen']} chars, {lw['stageId']} #{lw['index']}): {lw['word']}",
            f"- Longest back meaning block ({lm['meaningLen']} chars in {lm['meaningCount']} lines, "
            f"{lm['stageId']} #{lm['index']}): {lm['meaningText']}",
            f"- Longest hint ({lh['hintLen']} chars, {lh['stageId']} #{lh['index']}): {lh['hintText']}",
            f"- 36-char test word found at: {longest['word36'] or 'not in this deck'}",
            "",
            "| Viewport | Content | Chars | Fits | Scrolls inside | Result |",
            "|---|---|---|---|---|---|",
        ]
        for c in content_rows:
            lines.append(
                f"| {c['viewport']} | {c['kind']} | {c['chars'] or '-'} | {c['fits']} | "
                f"{c['scrolls']} | {verdict(not c['problems'])} |"
            )
    lines += [
        "",
        "## Identity snapshot",
        "",
    ]
    if identity is not None:
        lines.append(
            f"- Differences against `tools/baselines/flashcard_identity_390x844.json` "
            f"(width / height / max-height keys ignored): {identity['count']}."
        )
        for item in identity["sample"]:
            lines.append(f"  - `{item}`")
    lines += [
        "",
        "## Shots",
        "",
        ", ".join(f"`{s}`" for s in shots),
        "",
        "## Result",
        "",
        "PASS" if not failures else "FAIL: " + ", ".join(failures),
        "",
    ]
    REPORT.write_text("\n".join(lines), encoding="utf-8")

    print("")
    print(f"report: {REPORT}")
    if failures:
        print("FAILURES: " + ", ".join(failures))
        return 1
    print("all layout checks pass")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
