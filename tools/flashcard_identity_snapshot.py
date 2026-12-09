#!/usr/bin/env python3
"""F0 baseline snapshot for the flashcard study layer (#viewStudy).

Read-only: measures computed styles and geometry, writes JSON + screenshots.
No product CSS/HTML/JS is touched.

Usage (from the repo root):
    py -3 tools/flashcard_identity_snapshot.py            # identity + shots + layout
    py -3 tools/flashcard_identity_snapshot.py --layout    # only the viewport table

Outputs:
    tools/baselines/flashcard_identity_390x844.json
    tools/baselines/flashcard_layout_viewports.json
    reports/flashcard_before/{front,back,drag_left}_<WxH>.png
"""

import argparse
import functools
import http.server
import json
import socketserver
import sys
import threading
from datetime import datetime, timezone
from pathlib import Path

from playwright.sync_api import sync_playwright

REPO = Path(__file__).resolve().parents[1]
BASELINE_DIR = REPO / "tools" / "baselines"
SHOTS_DIR = REPO / "reports" / "flashcard_before"

VIEWPORTS = [
    (390, 844),
    (390, 667),
    (360, 640),
    (320, 568),
    (412, 915),
    (375, 812),
]
IDENTITY_VIEWPORT = (390, 844)

CHROME_CANDIDATES = [
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
]


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    """Serves the repo with caching disabled so edits are always picked up."""

    def end_headers(self):
        self.send_header("Cache-Control", "no-store, max-age=0")
        super().end_headers()

    def log_message(self, fmt, *args):  # noqa: A003 - stdlib signature
        pass


def start_server():
    handler = functools.partial(QuietHandler, directory=str(REPO))
    httpd = socketserver.ThreadingTCPServer(("127.0.0.1", 0), handler)
    httpd.daemon_threads = True
    httpd.allow_reuse_address = True
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, httpd.server_address[1]


OPEN_STUDY_JS = """
() => {
  if (typeof dismissSplashScreen === 'function') dismissSplashScreen();
  const splash = document.getElementById('splashScreen');
  if (splash) splash.style.display = 'none';

  // Keep the first-run tutorial overlay out of the baseline shots.
  localStorage.setItem('flashcard_tutorial_seen', 'true');
  localStorage.removeItem('gv_study_hint_hidden');

  const app = window.appState;
  app.currentUserCode = '09120000000';
  app.students['09120000000'] = {
    name: 'شوالیه آزمایشی',
    grade: '10',
    xp: 120,
    account_status: 'approved'
  };

  const stages = (typeof getActiveStages === 'function' ? getActiveStages() : null) || app.stages || [];
  const stage = stages[0];
  openStudyMode(stage);

  return {
    stageId: stage && stage.id,
    stageTitle: (document.getElementById('studyStageTitle') || {}).innerText,
    deckLength: (typeof studyDeck !== 'undefined' && studyDeck) ? studyDeck.length : null,
    word: (document.getElementById('studyCardWord') || {}).innerText,
    counter: (document.getElementById('studyCounter') || {}).innerText,
    overlayHidden: document.getElementById('studyTutorialOverlay').classList.contains('hidden'),
    viewVisible: !document.getElementById('viewStudy').classList.contains('hidden')
  };
}
"""

IDENTITY_JS = r"""
(args) => {
  const round = (n) => Math.round(n * 100) / 100;
  const rectOf = (el) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return {
      x: round(r.x), y: round(r.y), width: round(r.width), height: round(r.height),
      top: round(r.top), right: round(r.right), bottom: round(r.bottom), left: round(r.left)
    };
  };
  const styleOf = (el, props) => {
    if (!el) return null;
    const cs = getComputedStyle(el);
    const out = {};
    for (const p of props) out[p] = cs.getPropertyValue(p);
    return out;
  };
  const info = (el, props) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return {
      selector: args.faceSel + ' ' + (el.id ? '#' + el.id : '.' + (el.className || '').split(' ')[0]),
      rect: rectOf(el),
      visible: el.offsetParent !== null && r.width > 0 && r.height > 0,
      text: (el.innerText || '').trim().slice(0, 120),
      styles: styleOf(el, props)
    };
  };

  const surfaceProps = [
    'background', 'background-color', 'background-image', 'border', 'border-top-width',
    'border-style', 'border-color', 'border-radius', 'box-shadow', 'padding',
    'transition', 'transition-property', 'transition-duration', 'transition-timing-function',
    'transform-style', 'transform', 'aspect-ratio', 'width', 'height', 'max-height',
    'opacity', 'z-index', 'overflow', 'touch-action'
  ];
  const wordProps = [
    'font-family', 'font-size', 'font-weight', 'line-height', 'color',
    'text-shadow', 'letter-spacing'
  ];
  const tagProps = [
    'font-family', 'font-size', 'font-weight', 'line-height', 'color',
    'background-color', 'background-image', 'border', 'border-radius', 'padding',
    'position', 'top', 'right', 'box-shadow'
  ];
  const patProps = ['opacity', 'background-size', 'background-image', 'background-repeat'];
  const blockProps = [
    'font-family', 'font-size', 'font-weight', 'line-height', 'color',
    'background-color', 'border', 'border-radius', 'padding', 'margin',
    'display', 'gap', 'max-height', 'overflow-y'
  ];

  const card = document.getElementById('studyCard');
  const front = document.getElementById('studyCardFront');
  const back = document.getElementById('studyCardBack');
  const face = args.faceSel === '#studyCardBack' ? back : front;
  const word = document.getElementById('studyCardWord');
  const tag = document.getElementById(args.faceSel === '#studyCardBack' ? 'studyCardTagBack' : 'studyCardTag');
  const pat = face ? face.querySelector('.study-card-pat') : null;
  const meaning = document.querySelector('#studyCardBack .study-meaning-item');
  const meaningKey = document.querySelector('#studyCardBack .study-meaning-key');
  const meaningVal = document.querySelector('#studyCardBack .study-meaning-val');
  const hintBlock = document.querySelector('#studyCardBack .study-hint-block');
  const hintHeader = document.querySelector('#studyCardBack .study-hint-header');
  const hintText = document.getElementById('studyHint');
  const flipHint = document.getElementById('studyFlipHint');
  const cardBackWord = document.getElementById('studyCardBackWord');

  const cardRect = card ? card.getBoundingClientRect() : null;
  const scene = document.getElementById('studyCardScene');
  const sceneRect = scene ? scene.getBoundingClientRect() : null;
  const navRow = document.querySelector('.study-nav-row');
  const navRect = navRow ? navRow.getBoundingClientRect() : null;
  const tagRect = tag ? tag.getBoundingClientRect() : null;

  const rootStyles = getComputedStyle(document.documentElement);

  return {
    state: args.state,
    faceSelector: args.faceSel,
    viewport: { width: window.innerWidth, height: window.innerHeight, dpr: window.devicePixelRatio },
    rootVars: {
      '--study-card-aspect': rootStyles.getPropertyValue('--study-card-aspect').trim(),
      '--study-card-max-w': rootStyles.getPropertyValue('--study-card-max-w').trim()
    },
    elements: {
      card: info(card, surfaceProps),
      frontFace: info(front, surfaceProps),
      backFace: info(back, surfaceProps),
      word: info(word, wordProps),
      tag: info(tag, tagProps),
      pattern: info(pat, patProps),
      meaningItem: info(meaning, blockProps),
      meaningKey: info(meaningKey, blockProps),
      meaningValue: info(meaningVal, blockProps),
      hintBlock: info(hintBlock, blockProps),
      hintHeader: info(hintHeader, blockProps),
      hintText: info(hintText, blockProps),
      flipHint: info(flipHint, blockProps),
      cardBackWord: info(cardBackWord, wordProps)
    },
    tagOffsetFromCard: (cardRect && tagRect) ? {
      top: round(tagRect.top - cardRect.top),
      right: round(cardRect.right - tagRect.right),
      bottom: round(cardRect.bottom - tagRect.bottom),
      left: round(tagRect.left - cardRect.left)
    } : null,
    derived: {
      cardWidth: cardRect ? round(cardRect.width) : null,
      cardHeight: cardRect ? round(cardRect.height) : null,
      cardAspect: (cardRect && cardRect.height) ? round(cardRect.width / cardRect.height) : null,
      deadSpaceAboveCard: (cardRect && sceneRect) ? round(cardRect.top - sceneRect.top) : null,
      deadSpaceBelowCard: (cardRect && sceneRect) ? round(sceneRect.bottom - cardRect.bottom) : null,
      cardToNavRowGap: (cardRect && navRect) ? round(navRect.top - cardRect.bottom) : null,
      wordFontToCardWidth: (cardRect && word) ? round(parseFloat(getComputedStyle(word).fontSize) / cardRect.width * 10000) / 10000 : null,
      isFlipped: card ? card.classList.contains('is-flipped') : null,
      isDragging: card ? card.classList.contains('is-dragging') : null,
      deckStackOpacity: (() => {
        const d = document.getElementById('studyDeckBack1');
        return d ? getComputedStyle(d).opacity : null;
      })()
    }
  };
}
"""

LAYOUT_JS = r"""
() => {
  const round = (n) => Math.round(n * 100) / 100;
  const rectOf = (sel) => {
    const el = typeof sel === 'string' ? document.querySelector(sel) : sel;
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return {
      x: round(r.x), y: round(r.y), width: round(r.width), height: round(r.height),
      top: round(r.top), right: round(r.right), bottom: round(r.bottom), left: round(r.left)
    };
  };
  const card = document.getElementById('studyCard');
  const cardRect = card.getBoundingClientRect();
  const sceneRect = document.getElementById('studyCardScene').getBoundingClientRect();
  const view = document.getElementById('viewStudy');
  const docEl = document.documentElement;

  return {
    viewport: { width: window.innerWidth, height: window.innerHeight, dpr: window.devicePixelRatio },
    rects: {
      viewStudy: rectOf('#viewStudy'),
      studyWindow: rectOf('#studyWindow'),
      header: rectOf('.study-header'),
      progressSegs: rectOf('#studyProgressDots'),
      cardRow: rectOf('.study-card-row'),
      scene: rectOf('#studyCardScene'),
      card: rectOf(card),
      navRow: rectOf('.study-nav-row'),
      prevBtn: rectOf('#btnStudyPrev'),
      nextBtn: rectOf('#btnStudyNext'),
      bottomAction: rectOf('.study-bottom-action'),
      cta: rectOf('#btnStudyEnterBattle')
    },
    derived: {
      cardAspect: round(cardRect.width / cardRect.height),
      deadSpaceAboveCard: round(cardRect.top - sceneRect.top),
      deadSpaceBelowCard: round(sceneRect.bottom - cardRect.bottom),
      cardToNavGap: round(document.querySelector('.study-nav-row').getBoundingClientRect().top - cardRect.bottom),
      // Vertical space between the two controls rows, ignoring the card's own stretch.
      headerToCardGap: round(cardRect.top - document.querySelector('.study-header').getBoundingClientRect().bottom),
      docScrollHeight: docEl.scrollHeight,
      docClientHeight: docEl.clientHeight,
      docScrollWidth: docEl.scrollWidth,
      docClientWidth: docEl.clientWidth,
      docScrolls: docEl.scrollHeight > docEl.clientHeight,
      viewScrollHeight: view.scrollHeight,
      viewClientHeight: view.clientHeight
    }
  };
}
"""


def chrome_path():
    for candidate in CHROME_CANDIDATES:
        if Path(candidate).exists():
            return candidate
    return None


def new_page(browser, width, height):
    context = browser.new_context(
        viewport={"width": width, "height": height},
        device_scale_factor=2,
        is_mobile=True,
        has_touch=False,
        locale="fa-IR",
    )
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    return context, page, errors


def open_study(page, base_url):
    page.goto(f"{base_url}/index.html?guest", wait_until="domcontentloaded", timeout=60000)
    page.wait_for_function(
        "typeof window.appState !== 'undefined' && typeof window.openStudyMode === 'function'",
        timeout=20000,
    )
    try:
        page.evaluate(
            "() => Promise.race([document.fonts.ready,"
            " new Promise((resolve) => setTimeout(resolve, 15000))]).then(() => true)"
        )
    except Exception:
        pass
    info = page.evaluate(OPEN_STUDY_JS)
    page.evaluate("() => { isCardFlipped = false; applyCardFlipState(); }")
    page.wait_for_timeout(450)
    return info


def set_flipped(page, flipped):
    page.evaluate(
        """(want) => {
            isCardFlipped = want;
            applyCardFlipState();
        }""",
        flipped,
    )
    page.wait_for_timeout(500)


def capture_identity(page, state, face_sel):
    return page.evaluate(IDENTITY_JS, {"state": state, "faceSel": face_sel})


def drag_left(page, distance=70):
    box = page.evaluate(
        "() => { const r = document.getElementById('studyCard').getBoundingClientRect();"
        " return {x: r.x, y: r.y, width: r.width, height: r.height}; }"
    )
    cx = box["x"] + box["width"] / 2
    cy = box["y"] + box["height"] / 2
    page.mouse.move(cx, cy)
    page.mouse.down()
    page.mouse.move(cx - distance, cy, steps=12)
    page.wait_for_timeout(150)
    return page.evaluate(
        """() => {
            const card = document.getElementById('studyCard');
            const d1 = document.getElementById('studyDeckBack1');
            return {
              isDragging: card.classList.contains('is-dragging'),
              transform: getComputedStyle(card).transform,
              opacity: getComputedStyle(card).opacity,
              deck1Opacity: d1 ? getComputedStyle(d1).opacity : null,
              deck1Word: (document.getElementById('studyDeckBack1Word') || {}).innerText,
              cardWord: (document.getElementById('studyCardWord') || {}).innerText
            };
        }"""
    )


def build_table(rows):
    header = (
        "| viewport | card W×H | ratio | header H | segs H | row→card gap | card→nav gap |"
        " nav H | prev/next W×H | CTA H | doc scroll |"
    )
    sep = "|" + "---|" * 11
    lines = [header, sep]
    for r in rows:
        rects = r["rects"]
        d = r["derived"]
        vp = f'{r["viewport"]["width"]}×{r["viewport"]["height"]}'
        card = f'{d_round(rects["card"]["width"])}×{d_round(rects["card"]["height"])}'
        nav_btn = f'{d_round(rects["prevBtn"]["width"])}×{d_round(rects["prevBtn"]["height"])}'
        lines.append(
            f"| {vp} | {card} | {d['cardAspect']} | {d_round(rects['header']['height'])} |"
            f" {d_round(rects['progressSegs']['height'])} | {d['headerToCardGap']} |"
            f" {d['cardToNavGap']} | {d_round(rects['navRow']['height'])} | {nav_btn} |"
            f" {d_round(rects['cta']['height'])} | {d['docScrolls']} |"
        )
    return "\n".join(lines)


def d_round(value):
    return round(value * 10) / 10


def main():
    # The Windows console defaults to a legacy code page that cannot print Persian.
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--identity", action="store_true", help="capture computed-style baseline")
    parser.add_argument("--shots", action="store_true", help="capture before screenshots")
    parser.add_argument("--layout", action="store_true", help="capture the 6-viewport layout table")
    args = parser.parse_args()
    run_all = not (args.identity or args.shots or args.layout)
    do_identity = run_all or args.identity
    do_shots = run_all or args.shots
    do_layout = run_all or args.layout

    BASELINE_DIR.mkdir(parents=True, exist_ok=True)
    if do_shots:
        SHOTS_DIR.mkdir(parents=True, exist_ok=True)

    httpd, port = start_server()
    base_url = f"http://127.0.0.1:{port}"
    print(f"server: {base_url}")

    identity = None
    layout_rows = []
    shot_log = []
    page_errors = []

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=chrome_path(), headless=True)
            try:
                if do_identity:
                    width, height = IDENTITY_VIEWPORT
                    context, page, errors = new_page(browser, width, height)
                    try:
                        opened = open_study(page, base_url)
                        print("opened:", json.dumps(opened, ensure_ascii=False))
                        front = capture_identity(page, "front", "#studyCardFront")
                        if do_shots:
                            page.screenshot(path=str(SHOTS_DIR / f"front_{width}x{height}.png"), scale="css")
                        set_flipped(page, True)
                        back = capture_identity(page, "back", "#studyCardBack")
                        if do_shots:
                            page.screenshot(path=str(SHOTS_DIR / f"back_{width}x{height}.png"), scale="css")
                            set_flipped(page, False)
                            drag_state = drag_left(page)
                            page.screenshot(path=str(SHOTS_DIR / f"drag_left_{width}x{height}.png"), scale="css")
                            page.mouse.up()
                            page.wait_for_timeout(350)
                            shot_log.append({
                                "viewport": f"{width}x{height}",
                                "word": opened.get("word"),
                                "counter": opened.get("counter"),
                                "overlayHidden": opened.get("overlayHidden"),
                                "drag": drag_state,
                            })
                        identity = {
                            "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
                            "source": "tools/flashcard_identity_snapshot.py",
                            "login": "index.html?guest + openStudyMode(getActiveStages()[0])",
                            "stage": opened,
                            "cards": {"front": front, "back": back},
                        }
                        page_errors.extend(errors)
                    finally:
                        context.close()

                if do_shots:
                    for width, height in [(390, 844), (390, 667)]:
                        if do_identity and (width, height) == IDENTITY_VIEWPORT:
                            continue
                        context, page, errors = new_page(browser, width, height)
                        try:
                            opened = open_study(page, base_url)
                            page.screenshot(path=str(SHOTS_DIR / f"front_{width}x{height}.png"), scale="css")
                            set_flipped(page, True)
                            page.screenshot(path=str(SHOTS_DIR / f"back_{width}x{height}.png"), scale="css")
                            set_flipped(page, False)
                            drag_state = drag_left(page)
                            page.screenshot(path=str(SHOTS_DIR / f"drag_left_{width}x{height}.png"), scale="css")
                            page.mouse.up()
                            page.wait_for_timeout(350)
                            shot_log.append({
                                "viewport": f"{width}x{height}",
                                "word": opened.get("word"),
                                "counter": opened.get("counter"),
                                "overlayHidden": opened.get("overlayHidden"),
                                "drag": drag_state,
                            })
                            page_errors.extend(errors)
                        finally:
                            context.close()

                if do_layout:
                    for width, height in VIEWPORTS:
                        context, page, errors = new_page(browser, width, height)
                        try:
                            open_study(page, base_url)
                            layout_rows.append(page.evaluate(LAYOUT_JS))
                            page_errors.extend(errors)
                        finally:
                            context.close()
            finally:
                browser.close()
    finally:
        httpd.shutdown()
        httpd.server_close()

    if identity:
        out = BASELINE_DIR / "flashcard_identity_390x844.json"
        out.write_text(json.dumps(identity, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"wrote {out.relative_to(REPO)}")

    if layout_rows:
        out = BASELINE_DIR / "flashcard_layout_viewports.json"
        out.write_text(
            json.dumps(
                {
                    "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
                    "source": "tools/flashcard_identity_snapshot.py",
                    "viewport": "front face, first card, stage واژگان ۰۱",
                    "rows": layout_rows,
                },
                ensure_ascii=False,
                indent=2,
            ),
            encoding="utf-8",
        )
        print(f"wrote {out.relative_to(REPO)}")
        print()
        print(build_table(layout_rows))

    if shot_log:
        print()
        print("drag evidence:", json.dumps(shot_log, ensure_ascii=False, indent=2))
        print(f"shots: {SHOTS_DIR.relative_to(REPO)}")

    if page_errors:
        print("page errors:", page_errors)


if __name__ == "__main__":
    main()
