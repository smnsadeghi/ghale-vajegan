#!/usr/bin/env python3
"""F5: end-to-end audit of the flashcard screen, plus the cross-layer proof.

Reuses tools/flashcard_identity_snapshot.py (server, guest login, identity JS,
layout JS) and tools/flashcard_f1_shots.py (identity diff, longest-content scan)
so no harness logic is duplicated. Read-only against the product.

    py -3 tools/verify_flashcard_layout.py audit
    py -3 tools/verify_flashcard_layout.py audit --serve <dir> --out <dir> --no-shots
    py -3 tools/verify_flashcard_layout.py cross-layer before|after [--serve <dir>]
    py -3 tools/verify_flashcard_layout.py table <before.json> <after.json>

audit: 6 viewports x 10 states. Asserts card aspect 5:7 +-0.5%, no document /
       #studyWindow scroll, every control >= 44px, no text below 12px, nothing
       outside the viewport in static states, real-pixel contrast >= 4.5, column
       edges aligned +-1px, and the last meaning / hint fitted or internally
       scrollable. Also diffs the identity snapshot against the F0 baseline.
cross-layer: map, a world-1 battle and the world-4 (شهر سوخته) boss battle,
       captured with the battle clock, ambient canvas and CSS animations frozen
       identically, so two trees can be compared pixel by pixel.
table: prints the F0 -> now comparison table for the two audit JSON files.

Outputs (git-ignored): reports/flashcard_final/, reports/flashcard_crosslayer/.
"""

import argparse
import io
import json
import sys
from datetime import datetime, timezone
from collections import Counter
from pathlib import Path

from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import flashcard_identity_snapshot as f0  # noqa: E402
import flashcard_f1_shots as f1  # noqa: E402
import flashcard_f2_checks as f2  # noqa: E402

REPO = f0.REPO
EXPECTED_RATIO = 5 / 7
ASPECT_TOLERANCE = 0.005
MIN_CONTROL_PX = 44
MIN_TEXT_PX = 12
MIN_CONTRAST = 4.5
EDGE_TOLERANCE = 1.0

STATES = [
    {"name": "first_front", "mode": "first", "flipped": False, "static": True},
    {"name": "back", "mode": "first", "flipped": True, "static": True},
    {"name": "drag_left", "mode": "mid", "flipped": False, "static": False, "drag": ("left", 40)},
    {"name": "drag_right_first", "mode": "first", "flipped": False, "static": False, "drag": ("right", 40)},
    {"name": "last_front", "mode": "last", "flipped": False, "static": True},
    {"name": "complete", "mode": "complete", "flipped": False, "static": True},
    {"name": "locked_sheet", "mode": "mid", "flipped": False, "static": True, "sheet": True},
    {"name": "longest_word", "longest": "word", "flipped": False, "static": True},
    {"name": "longest_meaning", "longest": "meaning", "flipped": True, "static": True},
    {"name": "longest_hint", "longest": "hint", "flipped": True, "static": True},
]

STATE_JS = """
(args) => {
  const deck = studyDeck || [];
  const stage = studyStage;
  if (!deck.length || !stage) return { error: 'no study deck' };
  seenIds.clear();
  const mark = (n) => {
    for (let i = 0; i < n && i < deck.length; i++) seenIds.add(getCardId(deck[i], stage.id));
  };
  let target = 0;
  if (args.mode === 'last') { target = deck.length - 1; mark(deck.length - 1); }
  else if (args.mode === 'complete') { target = deck.length - 1; mark(deck.length); }
  else { target = 0; mark(0); }
  studyIndex = target;
  isCardFlipped = !!args.flipped;
  renderStudyCard();
  if (typeof applyCardFlipState === 'function') applyCardFlipState();
  if (typeof updateStudyBattleButton === 'function') updateStudyBattleButton();
  return {
    mode: args.mode, index: studyIndex, flipped: isCardFlipped, total: deck.length,
    seen: seenIds.size,
    counter: (document.getElementById('studyCounter') || {}).innerText,
    cta: (document.getElementById('btnStudyEnterBattle') || {}).innerText,
    word: (document.getElementById('studyCardWord') || {}).innerText
  };
}
"""

MEASURE_JS = r"""
() => {
  const round = (n) => Math.round(n * 100) / 100;
  const q = (sel) => document.querySelector(sel);
  const box = (el) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return {
      x: round(r.x), y: round(r.y), w: round(r.width), h: round(r.height),
      top: round(r.top), right: round(r.right), bottom: round(r.bottom), left: round(r.left)
    };
  };
  const visible = (el) => {
    if (!el) return false;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') return false;
    const r = el.getBoundingClientRect();
    return r.width > 0.5 && r.height > 0.5;
  };
  const label = (el) => {
    const id = el.id ? '#' + el.id : '';
    const cls = String(el.className || '').trim().split(/\s+/).filter(Boolean).slice(0, 2).map(c => '.' + c).join('');
    return el.tagName.toLowerCase() + id + cls;
  };

  const docEl = document.documentElement;
  const view = document.getElementById('viewStudy');
  const win = document.getElementById('studyWindow');
  const card = document.getElementById('studyCard');
  const scene = document.getElementById('studyCardScene');
  const header = q('.study-header');
  const prog = document.getElementById('studyProgressDots');
  const cardRow = q('.study-card-row');
  const nav = q('.study-nav-row');
  const cardBox = box(card);
  const sceneBox = box(scene);
  const navBox = box(nav);

  const scrollOf = (el) => {
    if (!el) return null;
    const cs = getComputedStyle(el);
    const scrollsX = el.scrollWidth > el.clientWidth + 1;
    const scrollsY = el.scrollHeight > el.clientHeight + 1;
    return {
      scrollW: el.scrollWidth, clientW: el.clientWidth,
      scrollH: el.scrollHeight, clientH: el.clientHeight,
      overflowX: cs.overflowX, overflowY: cs.overflowY,
      scrollsX, scrollsY,
      // A gesture can push content past a hidden box; that is not a scrollbar.
      canScrollX: scrollsX && (cs.overflowX === 'auto' || cs.overflowX === 'scroll'),
      canScrollY: scrollsY && (cs.overflowY === 'auto' || cs.overflowY === 'scroll')
    };
  };

  const controls = [];
  document.querySelectorAll('#viewStudy button, #studyLockedSheet button').forEach((el) => {
    if (!visible(el)) return;
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    controls.push({
      label: label(el),
      id: el.id || null,
      w: round(r.width), h: round(r.height),
      font: parseFloat(cs.fontSize),
      pointerEvents: cs.pointerEvents,
      disabled: !!el.disabled,
      text: (el.innerText || '').trim().slice(0, 40)
    });
  });

  const vw0 = window.innerWidth;
  const vh0 = window.innerHeight;
  const texts = [];
  const seenRuns = new Set();
  // #studyLockedSheet is a sibling overlay, so each root gets its own walk.
  const collectRuns = (root) => {
    if (!root) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: (node) => {
        const raw = (node.nodeValue || '').trim();
        if (!raw) return NodeFilter.FILTER_REJECT;
        const el = node.parentElement;
        if (!el || el.closest('.sr-only')) return NodeFilter.FILTER_REJECT;
        if (!visible(el)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    while (walker.nextNode()) {
      const el = walker.currentNode.parentElement;
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      const key = label(el) + '|' + Math.round(r.x) + ',' + Math.round(r.y) + ',' + Math.round(r.width) + ',' + Math.round(r.height);
      if (seenRuns.has(key)) continue;
      seenRuns.add(key);
      // A run is measurable only if it is the topmost thing at its own centre.
      const hit = document.elementFromPoint(
        Math.min(Math.max(r.left + r.width / 2, 0), vw0),
        Math.min(Math.max(r.top + r.height / 2, 0), vh0)
      );
      const occluded = !(hit && (hit === el || el.contains(hit) || hit.contains(el)));
      // Real opacity of the rendered run (a disabled control fades its text).
      let alpha = 1;
      let node = el;
      while (node && node !== document.documentElement) {
        alpha *= parseFloat(getComputedStyle(node).opacity);
        node = node.parentElement;
      }
      const disabled = !!el.closest('button:disabled, button.is-disabled');
      // Deck-stack copies are decorative (aria-hidden), not readable content.
      const decorative = !!el.closest('[aria-hidden="true"]');
      texts.push({
        where: label(el),
        text: walker.currentNode.nodeValue.trim().slice(0, 40),
        size: parseFloat(cs.fontSize),
        color: cs.color,
        alpha: Math.round(alpha * 1000) / 1000,
        disabled,
        decorative,
        occluded,
        rect: {
          x: round(r.x), y: round(r.y), w: round(r.width), h: round(r.height),
          top: round(r.top), right: round(r.right), bottom: round(r.bottom), left: round(r.left)
        }
      });
    }
  };
  collectRuns(view);
  collectRuns(document.getElementById('studyLockedSheet'));

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const outside = [];
  view.querySelectorAll('*').forEach((el) => {
    if (!visible(el)) return;
    if (el.closest('.sr-only')) return;
    const r = el.getBoundingClientRect();
    if (r.right > vw + 0.5 || r.left < -0.5 || r.bottom > vh + 0.5 || r.top < -0.5) {
      outside.push({
        where: label(el),
        rect: { left: round(r.left), top: round(r.top), right: round(r.right), bottom: round(r.bottom) }
      });
    }
  });

  const backFace = document.getElementById('studyCardBack');
  const meanings = document.getElementById('studyMeanings');
  const hintBlock = document.getElementById('studyHintBlock');
  const hintTextEl = document.getElementById('studyHint');
  const items = document.querySelectorAll('#studyMeanings .study-meaning-item');
  const lastItem = items.length ? items[items.length - 1] : null;
  const backBox = box(backFace);
  const meaningBox = box(meanings);
  const hintBox = box(hintBlock);
  const lastItemBox = box(lastItem);

  return {
    viewport: { w: vw, h: vh, dpr: window.devicePixelRatio },
    state: {
      index: typeof studyIndex === 'number' ? studyIndex : null,
      flipped: !!isCardFlipped,
      deck: (studyDeck || []).length,
      word: (document.getElementById('studyCardWord') || {}).innerText,
      counter: (document.getElementById('studyCounter') || {}).innerText,
      cta: (document.getElementById('btnStudyEnterBattle') || {}).innerText,
      ctaLocked: (document.getElementById('btnStudyEnterBattle') || { classList: { contains: () => null } }).classList.contains('is-locked'),
      sheetOpen: (() => { const s = document.getElementById('studyLockedSheet'); return s ? !s.classList.contains('hidden') : null; })()
    },
    rects: { card: cardBox, scene: sceneBox, header: box(header), progress: box(prog), cardRow: box(cardRow), nav: navBox, cta: box(document.getElementById('btnStudyEnterBattle')) },
    // Layout size, not the transformed bbox: a rotated drag enlarges the box.
    layout: card ? { w: card.offsetWidth, h: card.offsetHeight } : null,
    ratio: (card && card.offsetHeight) ? round(card.offsetWidth / card.offsetHeight) : null,
    ratioErrPct: (card && card.offsetHeight)
      ? round(Math.abs((card.offsetWidth / card.offsetHeight) - (5 / 7)) / (5 / 7) * 100, 3)
      : null,
    deadTop: cardBox && sceneBox ? round(cardBox.top - sceneBox.top) : null,
    deadBottom: cardBox && sceneBox ? round(sceneBox.bottom - cardBox.bottom) : null,
    scroll: {
      document: scrollOf(docEl), body: scrollOf(document.body),
      window: scrollOf(win), view: scrollOf(view)
    },
    edges: {
      lefts: [box(header), box(prog), box(nav), box(cardRow)].filter(Boolean).map(b => b.left),
      rights: [box(header), box(prog), box(nav), box(cardRow)].filter(Boolean).map(b => b.right)
    },
    controls,
    texts,
    outside,
    fit: {
      back: backBox, meanings: meaningBox, hint: hintBox, lastItem: lastItemBox,
      meaningsScroll: scrollOf(meanings),
      hintScroll: scrollOf(hintBlock),
      hintTextScroll: scrollOf(hintTextEl),
      meaningsCount: items.length,
      lastItemInsideCard: (lastItemBox && backBox) ? lastItemBox.bottom <= backBox.bottom + 0.5 : null,
      hintInsideCard: (hintBox && backBox) ? hintBox.bottom <= backBox.bottom + 0.5 : null
    }
  };
}
"""

CROSS_SETUP_JS = """
() => {
  if (typeof dismissSplashScreen === 'function') dismissSplashScreen();
  const splash = document.getElementById('splashScreen');
  if (splash) splash.style.display = 'none';
  localStorage.setItem('flashcard_tutorial_seen', 'true');
  const app = window.appState;
  app.currentUserCode = '09120000000';
  const user = {
    name: 'شوالیه آزمایشی', grade: '10', xp: 120,
    account_status: 'approved', accountStatus: 'approved',
    completedStages: [], seenCards: {}
  };
  app.students['09120000000'] = user;
  const stages = (typeof getActiveStages === 'function' ? getActiveStages() : null) || app.stages || [];
  stages.forEach((st) => {
    const key = getStageKey(st);
    user.seenCards[key] = (st.words || []).map(c => getCardId(c, st.id));
  });
  app.selectedWorld = 1;
  showView('viewMap');
  return {
    stages: stages.length,
    w1: (stages.find(s => s.world === 1) || {}).id,
    hell: (stages.find(s => s.world === 4 || s.isHellMix) || {}).id
  };
}
"""

CROSS_BATTLE_JS = """
(args) => {
  const stages = (typeof getActiveStages === 'function' ? getActiveStages() : null) || appState.stages || [];
  const stage = stages.find(s => String(s.id) === String(args.id));
  if (!stage) return { error: 'stage not found', id: args.id };
  startBattleMode(stage);
  clearInterval(arenaTimerInterval);
  if (typeof stopArenaAmbient === 'function') stopArenaAmbient();
  const canvas = document.getElementById('arenaAmbientCanvas');
  if (canvas && canvas.getContext) {
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
  if (typeof BattleEffects !== 'undefined' && BattleEffects && typeof BattleEffects.stop === 'function') {
    BattleEffects.stop();
  }
  // Sprite sheets advance on a timer (playSprite), so pin every arena sprite to
  // frame 0 in both trees instead of screenshotting an arbitrary frame.
  let sprites = 0;
  document.querySelectorAll('#viewArena .sprite, #viewArena [id$="SpriteImg"]').forEach((el) => {
    if (el._spriteInterval) { clearInterval(el._spriteInterval); el._spriteInterval = null; }
    if (el._spriteTimeout) { clearTimeout(el._spriteTimeout); el._spriteTimeout = null; }
    el.style.setProperty('--col', 0);
    sprites++;
  });
  return {
    id: stage.id, title: stage.title, world: stage.world,
    view: !document.getElementById('viewArena').classList.contains('hidden'),
    timer: (document.getElementById('arenaTimer') || {}).innerText,
    spritesPinned: sprites,
    question: (document.querySelector('#viewArena .quiz-question, #viewArena .stage-question, #viewArena .q-text') || {}).innerText
  };
}
"""

# Animations and the ambient ember canvas are time-sampled, so they are frozen
# identically in both trees; the comparison then isolates layout, markup and CSS.
FREEZE_CSS = (
    "*, *::before, *::after { animation: none !important; transition: none !important; }"
    " #arenaAmbientCanvas, #fxParticlesCanvas { display: none !important; }"
)
SEED_RANDOM_JS = """
(() => {
  let seed = 20240601;
  Math.random = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
})();
"""


def serve(directory):
    """Serve any tree with the F0 cache-busting handler."""
    import functools
    import http.server
    import socketserver
    import threading

    handler = functools.partial(f0.QuietHandler, directory=str(directory))
    httpd = socketserver.ThreadingTCPServer(("127.0.0.1", 0), handler)
    httpd.daemon_threads = True
    httpd.allow_reuse_address = True
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, httpd.server_address[1]


def open_page(browser, width, height, base_url, seed_random=False):
    context, page, errors = f0.new_page(browser, width, height)
    if seed_random:
        page.add_init_script(SEED_RANDOM_JS)
    f0.open_study(page, base_url)
    return context, page, errors


def drag_hold(page, direction, distance):
    box = page.evaluate(
        "() => { const r = document.getElementById('studyCard').getBoundingClientRect();"
        " return {x: r.x, y: r.y, width: r.width, height: r.height}; }"
    )
    cx = box["x"] + box["width"] / 2
    cy = box["y"] + box["height"] / 2
    dx = -distance if direction == "left" else distance
    page.mouse.move(cx, cy)
    page.mouse.down()
    page.mouse.move(cx + dx, cy, steps=10)
    page.wait_for_timeout(120)
    return page.evaluate(
        """() => {
            const card = document.getElementById('studyCard');
            return {
              dragging: card.classList.contains('is-dragging'),
              transform: getComputedStyle(card).transform,
              opacity: getComputedStyle(card).opacity
            };
        }"""
    )


def release_drag(page):
    page.mouse.up()
    page.wait_for_timeout(420)


def parse_rgb(value):
    numbers = [int(float(n)) for n in value.replace("rgba", "").replace("rgb", "")[1:-1].split(",")[:3]]
    return tuple(numbers)


def contrast_of_crop(img, rect, color, alpha):
    """Contrast from real pixels: the rendered background is the dominant pixel
    of the element's own crop, the foreground is the element's rendered colour
    composited through its opacity chain, and the crop must actually contain that
    colour (a 13px glyph core is only a handful of pixels, so sampling glyph
    pixels directly understates the contrast)."""
    left = max(0, int(rect["left"]))
    top = max(0, int(rect["top"]))
    right = min(img.width, int(rect["right"]))
    bottom = min(img.height, int(rect["bottom"]))
    if right - left < 2 or bottom - top < 2:
        return None
    crop = img.crop((left, top, right, bottom)).convert("RGB")
    counts = Counter(crop.getdata())
    bg = counts.most_common(1)[0][0]
    fg = parse_rgb(color)
    alpha = max(0.0, min(1.0, alpha))
    if alpha < 1:
        fg = tuple(round(bg[i] + (fg[i] - bg[i]) * alpha) for i in range(3))
    present = any(sum(abs(pixel[i] - fg[i]) for i in range(3)) <= 30 for pixel in counts)
    l_bg, l_fg = f2.rel_lum(bg), f2.rel_lum(fg)
    hi, lo = max(l_bg, l_fg), min(l_bg, l_fg)
    return {
        "ratio": round((hi + 0.05) / (lo + 0.05), 2),
        "bg": "#%02x%02x%02x" % bg,
        "fg": "#%02x%02x%02x" % fg,
        "fgPresentInPixels": present,
    }


def audit(args):
    out = Path(args.out).resolve() if args.out else REPO / "reports" / "flashcard_final"
    out.mkdir(parents=True, exist_ok=True)
    serve_dir = Path(args.serve).resolve() if args.serve else REPO
    httpd, port = serve(serve_dir)
    base_url = f"http://127.0.0.1:{port}"
    print("server:", base_url, "->", serve_dir)

    payload = {
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "source": "tools/verify_flashcard_layout.py",
        "servedDir": str(serve_dir),
        "states": STATES,
        "viewports": {},
    }
    page_errors = []

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=f0.chrome_path(), headless=True)
            try:
                # Identity must equal the F0 baseline.
                if serve_dir == REPO:
                    context, page, errors = f0.new_page(browser, *f0.IDENTITY_VIEWPORT)
                    try:
                        opened = f0.open_study(page, base_url)
                        front = f0.capture_identity(page, "front", "#studyCardFront")
                        f0.set_flipped(page, True)
                        back = f0.capture_identity(page, "back", "#studyCardBack")
                        f0.set_flipped(page, False)
                        current = {"cards": {"front": front, "back": back}, "stage": opened}
                        checked, diffs = f1.compare_identity(f1.load_baseline(), current)
                        payload["identity"] = {"checked": checked, "diffs": diffs}
                        page_errors.extend(errors)
                    finally:
                        context.close()

                # Longest word / meaning / hint across the whole curriculum.
                context, page, errors = f0.new_page(browser, *f0.IDENTITY_VIEWPORT)
                try:
                    f0.open_study(page, base_url)
                    scan = page.evaluate(f1.SCAN_JS)
                    payload["targets"] = scan["best"]
                    page_errors.extend(errors)
                finally:
                    context.close()
                targets = payload["targets"]
                print("longest content:", json.dumps(targets, ensure_ascii=False))

                for width, height in f0.VIEWPORTS:
                    vp = f"{width}x{height}"
                    context, page, errors = open_page(browser, width, height, base_url)
                    rows = []
                    try:
                        for state in STATES:
                            if state.get("longest"):
                                page.evaluate(f1.OPEN_STAGE_JS, targets[state["longest"]])
                                page.evaluate(
                                    "(want) => { isCardFlipped = want; renderStudyCard();"
                                    " if (typeof applyCardFlipState === 'function') applyCardFlipState();"
                                    " if (typeof updateStudyBattleButton === 'function') updateStudyBattleButton(); }",
                                    state["flipped"],
                                )
                            else:
                                page.evaluate(STATE_JS, {"mode": state["mode"], "flipped": state["flipped"]})
                            page.wait_for_timeout(460)
                            if state.get("sheet"):
                                # The pre-layer tree may not expose the same sheet.
                                try:
                                    page.evaluate("() => openStudyLockedSheet(studyStage)")
                                except Exception as exc:
                                    print(f"  {vp}/{state['name']}: sheet unavailable ({exc})")
                                page.wait_for_timeout(420)
                            drag_info = None
                            if state.get("drag"):
                                drag_info = drag_hold(page, *state["drag"])
                            data = page.evaluate(MEASURE_JS)
                            data["name"] = state["name"]
                            data["static"] = state["static"]
                            data["drag"] = drag_info
                            if not args.no_shots and width == 390 and height == 844:
                                page.screenshot(path=str(out / f"{state['name']}_{vp}.png"), scale="css", timeout=120000)
                            elif not args.no_shots and state["name"] in ("first_front", "back", "complete", "longest_word"):
                                page.screenshot(path=str(out / f"{state['name']}_{vp}.png"), scale="css", timeout=120000)
                            shots = page.screenshot(scale="css", timeout=120000)
                            img = Image.open(__import__("io").BytesIO(shots)).convert("RGB")
                            contrasts = []
                            for run in data["texts"]:
                                # Covered runs (deck cards under the active card, the
                                # card under the open sheet) cannot be measured from
                                # pixels; they are reported, not asserted.
                                if run.get("occluded") or run.get("decorative"):
                                    continue
                                # scale="css" gives one image pixel per CSS pixel.
                                result = contrast_of_crop(img, run["rect"], run["color"], run.get("alpha", 1))
                                if result and "ratio" in result:
                                    contrasts.append({
                                        "where": run["where"], "text": run["text"],
                                        "size": run["size"], "alpha": run.get("alpha", 1),
                                        "disabled": run.get("disabled", False), **result
                                    })
                            data["contrast"] = contrasts
                            if state.get("sheet"):
                                try:
                                    page.evaluate("() => closeStudyLockedSheet()")
                                except Exception:
                                    pass
                                page.wait_for_timeout(280)
                            if state.get("drag"):
                                release_drag(page)
                            rows.append(data)
                        payload["viewports"][vp] = rows
                        page_errors.extend(errors)
                    finally:
                        context.close()
            finally:
                browser.close()
    finally:
        httpd.shutdown()
        httpd.server_close()

    payload["pageErrors"] = page_errors
    (out / "audit.json").write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")

    report = evaluate(payload)
    (out / "verdict.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print_summary(payload, report)
    print("\nwrote", out)
    return 0 if report["ok"] else 1


def evaluate(payload):
    failures = []
    per_state = []
    for vp, rows in payload["viewports"].items():
        for row in rows:
            name = row["name"]
            tag = f"{vp}/{name}"
            issues = []

            if row["ratioErrPct"] is None:
                issues.append("card not rendered")
            elif row["ratioErrPct"] > ASPECT_TOLERANCE * 100:
                issues.append(f'aspect {row["ratioErrPct"]}% off 5:7')

            sc = row["scroll"]
            for target in ("document", "window"):
                s = sc[target]
                if not s:
                    continue
                if row["static"]:
                    if s["scrollsX"] or s["scrollsY"]:
                        issues.append(f'{target} overflows x={s["scrollsX"]} y={s["scrollsY"]}')
                elif s["canScrollX"] or s["canScrollY"]:
                    issues.append(f'{target} can scroll x={s["canScrollX"]} y={s["canScrollY"]}')

            for control in row["controls"]:
                if control["w"] < MIN_CONTROL_PX or control["h"] < MIN_CONTROL_PX:
                    issues.append(f'control {control["label"]} {control["w"]}x{control["h"]} < 44')

            for run in row["texts"]:
                if run["size"] < MIN_TEXT_PX:
                    issues.append(f'text {run["size"]}px in {run["where"]}')

            if row["static"] and row["outside"]:
                for item in row["outside"]:
                    issues.append(f'outside viewport: {item["where"]} {item["rect"]}')

            # Inactive controls are exempt from the contrast minimum (WCAG 1.4.3);
            # their measured value is still reported.
            low = [c for c in row["contrast"] if c["ratio"] < MIN_CONTRAST and not c.get("disabled")]
            for item in low:
                issues.append(
                    f'contrast {item["ratio"]} < 4.5 in {item["where"]}'
                    f' ("{item["text"]}" {item["fg"]} on {item["bg"]}'
                    f' alpha {item["alpha"]} present={item["fgPresentInPixels"]})'
                )

            lefts = row["edges"]["lefts"]
            rights = row["edges"]["rights"]
            edge_delta = 0.0
            if lefts and rights:
                edge_delta = round(max(max(lefts) - min(lefts), max(rights) - min(rights)), 2)
                if edge_delta > EDGE_TOLERANCE:
                    issues.append(f"column edges off by {edge_delta}px")

            if name in ("back", "longest_meaning", "longest_hint"):
                fit = row["fit"]
                if fit["hintInsideCard"] is False:
                    hint_ok = fit["hintScroll"] and fit["hintScroll"]["overflowY"] in ("auto", "scroll")
                    if not hint_ok:
                        issues.append("hint block overflows the card without internal scroll")
                if fit["lastItemInsideCard"] is False:
                    m = fit["meaningsScroll"]
                    if not (m and m["overflowY"] in ("auto", "scroll")):
                        issues.append("last meaning overflows without an internal scroll container")

            per_state.append({
                "viewport": vp, "state": name, "issues": issues,
                "ratio": row["ratio"], "ratioErrPct": row["ratioErrPct"],
                "card": row["rects"]["card"], "edgeDelta": edge_delta,
                "minText": min((t["size"] for t in row["texts"]), default=None),
                "minContrast": min((c["ratio"] for c in row["contrast"]), default=None),
                "controls": len(row["controls"]),
            })
            failures.extend(f"{tag}: {issue}" for issue in issues)

    identity = payload.get("identity")
    if identity and identity["diffs"]:
        failures.extend(f"identity: {d}" for d in identity["diffs"])

    return {"ok": not failures, "failures": failures, "perState": per_state,
            "identity": identity}


def print_summary(payload, report):
    if payload.get("identity"):
        print(f'\n== identity vs F0 baseline: {payload["identity"]["checked"]} fields,'
              f' {len(payload["identity"]["diffs"])} diffs ==')
        for d in payload["identity"]["diffs"][:20]:
            print("  DIFF", d)

    print("\n== per state ==")
    print("| viewport | state | ratio | err% | card WxH | edgeΔ | minText | minContrast | issues |")
    print("|" + "---|" * 9)
    for row in report["perState"]:
        card = row["card"]
        card_s = f'{card["w"]:.1f}×{card["h"]:.1f}' if card else "-"
        issues = "; ".join(row["issues"]) if row["issues"] else "ok"
        print(f'| {row["viewport"]} | {row["state"]} | {row["ratio"]} | {row["ratioErrPct"]} | {card_s} |'
              f' {row["edgeDelta"]} | {row["minText"]} | {row["minContrast"]} | {issues} |')

    print("\n== verdict ==")
    print(f'states checked: {len(report["perState"])}, failures: {len(report["failures"])}')
    for failure in report["failures"][:60]:
        print("  FAIL", failure)
    if payload.get("pageErrors"):
        print("page errors:", payload["pageErrors"])


def cross_layer(tag, serve_dir):
    out = REPO / "reports" / "flashcard_crosslayer" / tag
    out.mkdir(parents=True, exist_ok=True)
    httpd, port = serve(serve_dir)
    base_url = f"http://127.0.0.1:{port}"
    print(f"server: {base_url} -> {serve_dir}")
    payload = {"tag": tag, "servedDir": str(serve_dir), "shots": {}}
    errors = []
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=f0.chrome_path(), headless=True)
            try:
                context, page, errs = f0.new_page(browser, 390, 844)
                page.add_init_script(SEED_RANDOM_JS)
                try:
                    page.goto(f"{base_url}/index.html?guest", wait_until="domcontentloaded", timeout=60000)
                    page.wait_for_function(
                        "typeof window.appState !== 'undefined' && typeof showView === 'function'",
                        timeout=20000,
                    )
                    page.evaluate(
                        "() => Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 15000))]).then(() => true)"
                    )
                    setup = page.evaluate(CROSS_SETUP_JS)
                    payload["setup"] = setup
                    page.add_style_tag(content=FREEZE_CSS)
                    page.wait_for_timeout(500)
                    page.screenshot(path=str(out / "map_390x844.png"), scale="css", timeout=120000)
                    payload["shots"]["map"] = {"view": page.evaluate(
                        "() => !document.getElementById('viewMap').classList.contains('hidden')")}

                    for name, stage_id in (("battle_w1", setup.get("w1")), ("battle_w4_scorched", setup.get("hell"))):
                        info = page.evaluate(CROSS_BATTLE_JS, {"id": stage_id})
                        page.add_style_tag(content=FREEZE_CSS)
                        page.wait_for_timeout(600)
                        page.screenshot(path=str(out / f"{name}_390x844.png"), scale="css", timeout=120000)
                        payload["shots"][name] = info
                    errors.extend(errs)
                finally:
                    context.close()
            finally:
                browser.close()
    finally:
        httpd.shutdown()
        httpd.server_close()

    payload["pageErrors"] = errors
    (out / "measurements.json").write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(payload["shots"], ensure_ascii=False, indent=2))
    if errors:
        print("page errors:", errors)
    print("wrote", out)
    return 0


def cross_compare():
    """Pixel diff of the three non-flashcard screens between the two trees."""
    root = REPO / "reports" / "flashcard_crosslayer"
    before_dir, after_dir = root / "before", root / "after"
    print("| screen | size | identical | differing px | bbox | max delta |")
    print("|" + "---|" * 6)
    all_same = True
    for shot in sorted(before_dir.glob("*.png")):
        twin = after_dir / shot.name
        if not twin.exists():
            print(f"| {shot.stem} | - | missing in after | - | - | - |")
            all_same = False
            continue
        a = Image.open(shot).convert("RGB")
        b = Image.open(twin).convert("RGB")
        if a.size != b.size:
            print(f"| {shot.stem} | {a.size} vs {b.size} | False | - | - | - |")
            all_same = False
            continue
        diff = ImageChops.difference(a, b)
        bbox = diff.getbbox()
        if bbox is None:
            print(f"| {shot.stem} | {a.size[0]}×{a.size[1]} | True | 0 | - | 0 |")
            continue
        all_same = False
        hist = diff.convert("L").histogram()
        print(f"| {shot.stem} | {a.size[0]}×{a.size[1]} | False | {sum(hist[1:])} | {bbox} |"
              f" {max(i for i, c in enumerate(hist) if c)} |")
    print(f"\nall three screens identical: {all_same}")
    return 0 if all_same else 1


def table(before_path, after_path):
    before = json.loads(Path(before_path).read_text(encoding="utf-8"))
    after = json.loads(Path(after_path).read_text(encoding="utf-8"))

    def pick(payload, vp, name):
        for row in payload["viewports"][vp]:
            if row["name"] == name:
                return row
        return None

    print("| viewport | card W×H before → after | deadTop | deadBottom | prev/next H | CTA H | bottom bar H |")
    print("|" + "---|" * 7)
    for vp in before["viewports"]:
        b = pick(before, vp, "first_front")
        a = pick(after, vp, "first_front")
        if not b or not a:
            continue
        fmt = lambda r: f'{r["w"]:.1f}×{r["h"]:.1f}' if r else "-"
        ctl = lambda row, cid: next((c["h"] for c in row["controls"] if c["id"] == cid), None)
        print(
            f'| {vp} | {fmt(b["rects"]["card"])} → {fmt(a["rects"]["card"])} |'
            f' {b["deadTop"]} → {a["deadTop"]} | {b["deadBottom"]} → {a["deadBottom"]} |'
            f' {ctl(b, "btnStudyPrev")} → {ctl(a, "btnStudyPrev")} |'
            f' {ctl(b, "btnStudyEnterBattle")} → {ctl(a, "btnStudyEnterBattle")} |'
            f' {b["rects"]["nav"]["h"] if b["rects"]["nav"] else "-"} →'
            f' {a["rects"]["nav"]["h"] if a["rects"]["nav"] else "-"} |'
        )
    return 0


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=["audit", "cross-layer", "cross-compare", "table"])
    parser.add_argument("extra", nargs="*", help="cross-layer tag, or the two audit JSON files for table")
    parser.add_argument("--serve", help="directory to serve instead of this repo")
    parser.add_argument("--out", help="output directory for audit artefacts")
    parser.add_argument("--no-shots", action="store_true", help="measure only")
    args = parser.parse_args()

    if args.mode == "audit":
        return audit(args)
    if args.mode == "cross-compare":
        return cross_compare()
    if args.mode == "table":
        if len(args.extra) != 2:
            parser.error("table needs <before.json> <after.json>")
        return table(*args.extra)
    if len(args.extra) != 1 or args.extra[0] not in ("before", "after"):
        parser.error("cross-layer needs a tag: before|after")
    serve_dir = Path(args.serve).resolve() if args.serve else REPO
    return cross_layer(args.extra[0], serve_dir)


if __name__ == "__main__":
    raise SystemExit(main())
