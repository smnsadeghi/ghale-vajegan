#!/usr/bin/env python3
"""F2 verification: control sizes, read-only progress, counter, CTA states.

Reuses tools/flashcard_identity_snapshot.py (server, login, layout JS) and
tools/flashcard_f1_shots.py (identity diff, layout table) so nothing is
duplicated. Read-only against the product; state is only rendered in memory.

    py -3 tools/flashcard_f2_checks.py

Outputs:
    reports/flashcard_after_f2/*.png
    reports/flashcard_after_f2/measurements.json
"""

import io
import json
import sys
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import flashcard_identity_snapshot as f0  # noqa: E402
import flashcard_f1_shots as f1  # noqa: E402

REPO = f0.REPO
OUT = REPO / "reports" / "flashcard_after_f2"
IDENTITY_VIEWPORT = (390, 844)
SHOT_VIEWPORT = (390, 844)

STATE_JS = """
(args) => {
  const deck = studyDeck;
  const stage = studyStage;
  seenIds.clear();
  const mark = (n) => {
    for (let i = 0; i < n && i < deck.length; i++) seenIds.add(getCardId(deck[i], stage.id));
  };
  let target = 0;
  if (args.mode === 'first') { target = 0; mark(0); }
  else if (args.mode === 'mid') { target = Math.floor(deck.length / 2); mark(target); }
  else if (args.mode === 'last') { target = deck.length - 1; mark(deck.length - 1); }
  else if (args.mode === 'before_last') { target = deck.length - 2; mark(deck.length - 1); }
  else if (args.mode === 'complete') { target = deck.length - 1; mark(deck.length); }
  studyIndex = target;
  isCardFlipped = false;
  renderStudyCard();
  const btn = document.getElementById('btnStudyEnterBattle');
  return {
    mode: args.mode,
    index: studyIndex,
    total: deck.length,
    seen: seenIds.size,
    counter: document.getElementById('studyCounter').innerText,
    cta: btn.innerText.trim(),
    ctaLocked: btn.classList.contains('is-locked'),
    ratioVar: getComputedStyle(btn).getPropertyValue('--seen-ratio').trim(),
    prevDisabled: document.getElementById('btnStudyPrev').disabled,
    nextDisabled: document.getElementById('btnStudyNext').disabled
  };
}
"""

MEASURE_JS = r"""
() => {
  const round = (n) => Math.round(n * 100) / 100;
  const info = (sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return {
      w: round(r.width), h: round(r.height),
      font: cs.fontSize, minH: cs.minHeight, opacity: cs.opacity,
      pointerEvents: cs.pointerEvents, outline: cs.outlineWidth,
      color: cs.color, bg: cs.backgroundColor
    };
  };
  const segs = document.getElementById('studyProgressDots');
  const seg = segs ? segs.firstElementChild : null;
  const segCs = seg ? getComputedStyle(seg) : null;
  const span = document.querySelector('#btnStudyEnterBattle > span');
  const counterEl = document.getElementById('studyCounter');
  const ctaEl = document.getElementById('btnStudyEnterBattle');
  const before = ctaEl ? getComputedStyle(ctaEl, '::before') : null;

  // Every rendered text run inside the study view, with its computed size.
  const view = document.getElementById('viewStudy');
  const texts = [];
  const walker = document.createTreeWalker(view, NodeFilter.SHOW_TEXT, {
    acceptNode: (node) => {
      const raw = (node.nodeValue || '').trim();
      if (!raw) return NodeFilter.FILTER_REJECT;
      const el = node.parentElement;
      if (!el || el.closest('.sr-only')) return NodeFilter.FILTER_REJECT;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') return NodeFilter.FILTER_REJECT;
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    }
  });
  while (walker.nextNode()) {
    const el = walker.currentNode.parentElement;
    const cs = getComputedStyle(el);
    texts.push({
      text: walker.currentNode.nodeValue.trim().slice(0, 40),
      where: el.tagName.toLowerCase() + (el.id ? '#' + el.id : '.' + String(el.className || '').split(' ')[0]),
      size: parseFloat(cs.fontSize)
    });
  }

  return {
    back: info('#btnStudyBack'),
    prev: info('#btnStudyPrev'),
    next: info('#btnStudyNext'),
    cta: info('#btnStudyEnterBattle'),
    counter: counterEl ? {
      text: counterEl.innerText,
      font: getComputedStyle(counterEl).fontFamily,
      size: getComputedStyle(counterEl).fontSize,
      weight: getComputedStyle(counterEl).fontWeight
    } : null,
    ctaText: ctaEl ? ctaEl.innerText.trim() : null,
    ctaLocked: ctaEl ? ctaEl.classList.contains('is-locked') : null,
    ctaFill: before ? {
      transform: before.transform,
      origin: before.transformOrigin,
      content: before.content,
      duration: before.transitionDuration
    } : null,
    ctaSpan: span ? { scrollW: span.scrollWidth, clientW: span.clientWidth, clipped: span.scrollWidth > span.clientWidth + 1 } : null,
    segs: segs ? {
      count: segs.children.length,
      totalH: round(segs.getBoundingClientRect().height),
      gap: getComputedStyle(segs).gap,
      pointerEvents: getComputedStyle(segs).pointerEvents,
      ariaHidden: segs.getAttribute('aria-hidden'),
      first: seg ? {
        w: round(seg.getBoundingClientRect().width),
        h: round(seg.getBoundingClientRect().height),
        radius: segCs.borderRadius,
        border: segCs.borderTopWidth
      } : null
    } : null,
    minTextSize: texts.length ? Math.min(...texts.map(t => t.size)) : null,
    texts: texts.sort((a, b) => a.size - b.size)
  };
}
"""


def rel_lum(rgb):
    def channel(value):
        value = value / 255
        return value / 12.92 if value <= 0.04045 else ((value + 0.055) / 1.055) ** 2.4

    r, g, b = (channel(c) for c in rgb)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def mean_rgb(pixels):
    n = len(pixels)
    return tuple(round(sum(p[i] for p in pixels) / n) for i in range(3))


def contrast_from_png(data):
    """WCAG contrast between the dominant (background) pixel and the text cluster."""
    img = Image.open(io.BytesIO(data)).convert("RGB")
    pixels = list(img.getdata())
    mode_rgb = Counter(pixels).most_common(1)[0][0]
    ranked = sorted(pixels, key=rel_lum)
    span = max(1, len(ranked) // 50)
    dark = mean_rgb(ranked[:span])
    light = mean_rgb(ranked[-span:])
    l_bg = rel_lum(mode_rgb)
    l_dark, l_light = rel_lum(dark), rel_lum(light)
    fg = dark if abs(l_dark - l_bg) > abs(l_light - l_bg) else light
    l_fg = rel_lum(fg)
    hi, lo = max(l_bg, l_fg), min(l_bg, l_fg)
    return {
        "ratio": round((hi + 0.05) / (lo + 0.05), 2),
        "bg": "#%02x%02x%02x" % mode_rgb,
        "fg": "#%02x%02x%02x" % fg,
    }


def element_contrast(page, selector):
    handle = page.query_selector(selector)
    if not handle:
        return None
    try:
        return contrast_from_png(handle.screenshot(timeout=30000))
    except Exception as exc:  # pragma: no cover - diagnostics only
        return {"error": str(exc)}


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    OUT.mkdir(parents=True, exist_ok=True)
    server, port = f0.start_server()
    base_url = f"http://127.0.0.1:{port}"
    print("server:", base_url)

    payload = {
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "source": "tools/flashcard_f2_checks.py",
    }
    page_errors = []

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=f0.chrome_path(), headless=True)
            try:
                # Identity must not move: same baseline as F0/F1.
                context, page, errors = f0.new_page(browser, *IDENTITY_VIEWPORT)
                try:
                    opened = f0.open_study(page, base_url)
                    front = f0.capture_identity(page, "front", "#studyCardFront")
                    f0.set_flipped(page, True)
                    back = f0.capture_identity(page, "back", "#studyCardBack")
                    f0.set_flipped(page, False)
                    current = {
                        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
                        "source": "tools/flashcard_f2_checks.py",
                        "stage": opened,
                        "cards": {"front": front, "back": back},
                    }
                    (OUT / "identity_after_f2.json").write_text(
                        json.dumps(current, ensure_ascii=False, indent=2), encoding="utf-8"
                    )
                    checked, diffs = f1.compare_identity(f1.load_baseline(), current)
                    # F1 deleted the 100% max-height cap on purpose, so the F0
                    # baseline keeps the only allowed difference here.
                    diffs = [d for d in diffs if d[2] != "max-height"]
                    payload["identity"] = {"checked": checked, "diffs": diffs}
                    page_errors.extend(errors)
                finally:
                    context.close()

                rows = []
                viewports = {}
                for width, height in f0.VIEWPORTS:
                    vp = f"{width}x{height}"
                    context, page, errors = f0.new_page(browser, width, height)
                    try:
                        f0.open_study(page, base_url)
                        rows.append(page.evaluate(f0.LAYOUT_JS))

                        entry = {"viewports": vp}
                        entry["mid"] = page.evaluate(STATE_JS, {"mode": "mid"})
                        page.wait_for_timeout(420)
                        entry["midMeasure"] = page.evaluate(MEASURE_JS)
                        entry["contrastMid"] = {
                            "back": element_contrast(page, "#btnStudyBack"),
                            "prev": element_contrast(page, "#btnStudyPrev"),
                            "next": element_contrast(page, "#btnStudyNext"),
                            "ctaLocked": element_contrast(page, "#btnStudyEnterBattle"),
                        }

                        # The bar must not navigate: click a segment away from the
                        # current card while the deck is mid-review.
                        before = page.evaluate("() => ({ idx: studyIndex, counter: document.getElementById('studyCounter').innerText })")
                        box = page.evaluate(
                            "() => { const dots = document.querySelectorAll('#studyProgressDots .study-dot');"
                            " const el = dots[dots.length - 1]; const r = el.getBoundingClientRect();"
                            " return {x: r.x, y: r.y, width: r.width, height: r.height, dots: dots.length,"
                            " lastIdx: Number(el.dataset.idx)}; }"
                        )
                        page.mouse.click(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
                        page.wait_for_timeout(250)
                        after = page.evaluate("() => ({ idx: studyIndex, counter: document.getElementById('studyCounter').innerText })")
                        entry["segsClick"] = {
                            "before": before, "after": after, "unchanged": before == after,
                            "clickedIdx": box["lastIdx"], "dots": box["dots"],
                        }

                        entry["last"] = page.evaluate(STATE_JS, {"mode": "last"})
                        entry["lastMeasure"] = page.evaluate(MEASURE_JS)

                        entry["unlock"] = page.evaluate(
                            "() => { const b = document.getElementById('btnStudyEnterBattle');"
                            " return {cls: b.className, anim: getComputedStyle(b).animationName}; }"
                        )
                        entry["complete"] = page.evaluate(STATE_JS, {"mode": "complete"})
                        entry["unlock"]["afterOpen"] = page.evaluate(
                            "() => { const b = document.getElementById('btnStudyEnterBattle');"
                            " return {cls: b.className, anim: getComputedStyle(b).animationName}; }"
                        )
                        page.wait_for_timeout(420)
                        entry["unlock"]["afterAnimation"] = page.evaluate(
                            "() => { const b = document.getElementById('btnStudyEnterBattle');"
                            " return {cls: b.className, anim: getComputedStyle(b).animationName}; }"
                        )
                        entry["completeMeasure"] = page.evaluate(MEASURE_JS)
                        entry["contrastComplete"] = {
                            "ctaOpen": element_contrast(page, "#btnStudyEnterBattle"),
                            "prev": element_contrast(page, "#btnStudyPrev"),
                        }
                        viewports[vp] = entry
                        page_errors.extend(errors)
                    finally:
                        context.close()
                payload["layout"] = f1.layout_checks(rows)
                payload["viewports"] = viewports

                # Screenshots of the five requested states.
                context, page, errors = f0.new_page(browser, *SHOT_VIEWPORT)
                shots = {}
                try:
                    f0.open_study(page, base_url)

                    def shot(name, mode):
                        states[name] = page.evaluate(STATE_JS, {"mode": mode})
                        page.wait_for_timeout(420)
                        page.screenshot(path=str(OUT / f"{name}_{SHOT_VIEWPORT[0]}x{SHOT_VIEWPORT[1]}.png"),
                                        scale="css", timeout=120000)

                    states = {}
                    shot("state_first", "first")
                    shot("state_mid", "mid")
                    # Last card with one card still unseen: the CTA sits one
                    # step before the gate opens.
                    shot("state_last", "before_last")
                    # The sheet reads persisted progress; mirror the mid-review state.
                    page.evaluate("() => { if (typeof persistSeenIds === 'function') persistSeenIds(); }")
                    page.evaluate("() => openStudyLockedSheet(studyStage)")
                    page.wait_for_timeout(420)
                    page.screenshot(path=str(OUT / "state_locked_sheet_390x844.png"), scale="css", timeout=120000)
                    shots["sheet"] = page.evaluate(
                        "() => { const r = document.getElementById('studyLockedSheet').getBoundingClientRect();"
                        " return { count: document.getElementById('studySheetCount').innerText,"
                        " open: !document.getElementById('studyLockedSheet').classList.contains('hidden'),"
                        " font: getComputedStyle(document.getElementById('studySheetCount')).fontSize,"
                        " rect: [Math.round(r.width), Math.round(r.height)],"
                        " segs: document.querySelectorAll('#studySheetProgressSegs .study-sheet-seg').length,"
                        " seenSegs: document.querySelectorAll('#studySheetProgressSegs .study-sheet-seg.seen').length }; }"
                    )
                    page.evaluate("() => closeStudyLockedSheet()")
                    shot("state_complete", "complete")
                    shots["states"] = states
                    page_errors.extend(errors)
                finally:
                    context.close()
                payload["shots"] = shots

                # Narrow viewport: the locked label must not be clipped at 320px.
                context, page, errors = f0.new_page(browser, 320, 568)
                try:
                    f0.open_study(page, base_url)
                    narrow = page.evaluate(STATE_JS, {"mode": "before_last"})
                    page.wait_for_timeout(420)
                    page.screenshot(path=str(OUT / "state_last_320x568.png"), scale="css", timeout=120000)
                    narrow_measure = page.evaluate(MEASURE_JS)
                    payload["narrow"] = {"state": narrow, "measure": narrow_measure}
                    page_errors.extend(errors)
                finally:
                    context.close()
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()

    payload["pageErrors"] = page_errors
    (OUT / "measurements.json").write_text(
        json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    print("\n== identity vs F0 baseline ==")
    print(f'fields compared: {payload["identity"]["checked"]}, diffs: {len(payload["identity"]["diffs"])}')
    for d in payload["identity"]["diffs"][:20]:
        print("  DIFF", d)

    print("\n== layout (must match F1) ==")
    print("| viewport | card | ratio | err% | edgeΔ | deadTop | deadBottom | docScroll | chrome |")
    print("|" + "---|" * 9)
    for c in payload["layout"]:
        print(f'| {c["viewport"]} | {c["card"]} | {c["ratio"]} | {c["ratioErrPct"]} | {c["edgeDeltaMax"]} |'
              f' {c["deadTop"]} | {c["deadBottom"]} | {c["docScrolls"]} | {c["chrome"]} |')

    print("\n== interactive sizes (mid state) ==")
    print("| viewport | back | prev | next | cta locked | cta open | counter | segs | seg W×H | min text |")
    print("|" + "---|" * 10)
    for vp, e in payload["viewports"].items():
        m, c = e["midMeasure"], e["completeMeasure"]
        segs = m["segs"]
        fmt = lambda b: f'{b["w"]:.1f}×{b["h"]:.1f}'
        print(f'| {vp} | {fmt(m["back"])} | {fmt(m["prev"])} | {fmt(m["next"])} | {fmt(m["cta"])} | {fmt(c["cta"])} |'
              f' {m["counter"]["text"]} | {segs["count"]} | {segs["first"]["w"]:.1f}×{segs["first"]["h"]:.1f} |'
              f' {m["minTextSize"]}px |')

    print("\n== CTA states ==")
    for vp, e in payload["viewports"].items():
        m, l, c = e["midMeasure"], e["lastMeasure"], e["completeMeasure"]
        print(f'{vp}: mid "{m["ctaText"]}" locked={m["ctaLocked"]} ratio={e["mid"]["ratioVar"]}'
              f' fill={m["ctaFill"]["transform"]} origin={m["ctaFill"]["origin"]}')
        print(f'      last "{l["ctaText"]}" span {l["ctaSpan"]["scrollW"]}/{l["ctaSpan"]["clientW"]}'
              f' clipped={l["ctaSpan"]["clipped"]}')
        print(f'      complete "{c["ctaText"]}" locked={c["ctaLocked"]} ratio={e["complete"]["ratioVar"]}'
              f' ctaW={c["cta"]["w"]}')

    print("\n== contrast from real pixels ==")
    for vp, e in payload["viewports"].items():
        print(f'{vp}:', json.dumps({**e["contrastMid"], **e["contrastComplete"]}, ensure_ascii=False))

    print("\n== progress bar is read-only ==")
    for vp, e in payload["viewports"].items():
        c = e["segsClick"]
        print(f'{vp}: pointer-events={e["midMeasure"]["segs"]["pointerEvents"]}'
              f' aria-hidden={e["midMeasure"]["segs"]["ariaHidden"]}'
              f' gap={e["midMeasure"]["segs"]["gap"]} radius={e["midMeasure"]["segs"]["first"]["radius"]}'
              f' clicked segment {c["clickedIdx"]} of {c["dots"]} ->'
              f' index {c["before"]["idx"]}->{c["after"]["idx"]} unchanged={c["unchanged"]}')

    print("\n== one-shot unlock animation ==")
    for vp, e in payload["viewports"].items():
        u = e["unlock"]
        print(f'{vp}: locked anim={u["anim"]} | on open anim={u["afterOpen"]["anim"]}'
              f' cls={u["afterOpen"]["cls"]} | after 420ms anim={u["afterAnimation"]["anim"]}'
              f' cls={u["afterAnimation"]["cls"]}')

    print("\n== smallest text ==")
    for vp, e in payload["viewports"].items():
        small = [t for t in e["midMeasure"]["texts"] if t["size"] < 12]
        print(f'{vp}: min={e["midMeasure"]["minTextSize"]}px under12={small}')

    print("\n== screenshots ==")
    print("states:", {k: v["cta"] for k, v in payload["shots"]["states"].items()})
    print("sheet:", json.dumps(payload["shots"]["sheet"], ensure_ascii=False))
    print("narrow:", payload["narrow"]["state"]["cta"],
          "clipped:", payload["narrow"]["measure"]["ctaSpan"]["clipped"],
          f'{payload["narrow"]["measure"]["ctaSpan"]["scrollW"]}/{payload["narrow"]["measure"]["ctaSpan"]["clientW"]}')

    if page_errors:
        print("\npage errors:", page_errors)
    print("\nwrote", OUT)


if __name__ == "__main__":
    main()
