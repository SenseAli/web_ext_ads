(() => {
  const GRID_STEP = 24;
  const MIN_BOX_AREA = 400;

  const AD_SELECTORS = [
    "ins.adsbygoogle",
    "[id^='div-gpt-ad']",
    "[id^='google_ads']",
    "[id*='google_ads_iframe']",
    "iframe[id^='google_ads']",
    "iframe[src*='googlesyndication']",
    "iframe[src*='doubleclick.net']",
    "iframe[src*='adnxs.com']",
    "iframe[src*='amazon-adsystem']",
    "iframe[src*='taboola']",
    "iframe[src*='outbrain']",
    "iframe[src*='criteo']",
    "iframe[src*='adservice']",
    "iframe[src*='adserver']",
    "[data-ad-slot]",
    "[data-ad-client]",
    "[data-google-query-id]",
    "[id*='taboola' i]",
    "[class*='taboola' i]",
    "[id*='outbrain' i]",
    "[class*='outbrain' i]",
    "[aria-label*='advertisement' i]",
    "[aria-label='Ads']",
    ".advertisement",
    ".Advertisement",
  ];

  const AD_TOKEN_RE =
    /(^|[^a-z0-9])(ad|ads|advert|adverts|advertisement|sponsor|sponsored|promo)s?([^a-z0-9]|$)/i;
  const FALSE_AD_RE =
    /\b(pad|shadow|header|breadcrumb|load|radio|badge|download|thread|head|read|grad)\b/i;

  const AD_SIZES = new Set([
    "300x250",
    "728x90",
    "160x600",
    "320x50",
    "320x100",
    "300x600",
    "970x90",
    "970x250",
    "336x280",
    "250x250",
    "120x600",
    "468x60",
  ]);

  function analyze() {
    const clone = document.cloneNode(true);
    let parsed = null;
    try {
      parsed = new Readability(clone, { charThreshold: 80 }).parse();
    } catch {
      parsed = null;
    }

    const articleText = normalize(parsed?.textContent || "");
    const pageText = normalize(document.body?.innerText || "");
    const contentRoot = articleText ? findContentRoot(articleText) : null;
    const adElements = findAdElements(contentRoot);

    const pageW = Math.max(
      document.documentElement.scrollWidth,
      document.body?.scrollWidth || 0,
      1
    );
    const pageH = Math.max(
      document.documentElement.scrollHeight,
      document.body?.scrollHeight || 0,
      1
    );

    const cols = Math.max(1, Math.ceil(pageW / GRID_STEP));
    const rows = Math.max(1, Math.ceil(pageH / GRID_STEP));
    const grid = new Uint8Array(cols * rows);

    paint(grid, cols, rows, pageW, pageH, occupiedRects(), 1);
    paint(grid, cols, rows, pageW, pageH, rectsFor(contentRoot ? [contentRoot] : []), 2);
    paint(grid, cols, rows, pageW, pageH, rectsFor(adElements), 3);

    let occupied = 0;
    let contentCells = 0;
    let adCells = 0;
    for (let i = 0; i < grid.length; i++) {
      const v = grid[i];
      if (!v) continue;
      occupied += 1;
      if (v === 3) adCells += 1;
      else if (v === 2) contentCells += 1;
    }

    const otherCells = Math.max(0, occupied - contentCells - adCells);
    const denom = occupied || 1;
    let contentPct = (contentCells / denom) * 100;
    let adPct = (adCells / denom) * 100;
    let otherPct = (otherCells / denom) * 100;

    if (!contentRoot && articleText && pageText) {
      const textShare = Math.min(1, articleText.length / Math.max(pageText.length, 1));
      contentPct = textShare * 100;
      adPct = Math.min(adPct, 100 - contentPct);
      otherPct = Math.max(0, 100 - contentPct - adPct);
    }

    const total = contentPct + adPct + otherPct || 1;
    contentPct = (contentPct / total) * 100;
    adPct = (adPct / total) * 100;
    otherPct = (otherPct / total) * 100;

    return {
      ok: true,
      readable: Boolean(parsed && articleText.length > 40),
      title: parsed?.title || document.title || "",
      byline: parsed?.byline || "",
      excerpt: parsed?.excerpt || "",
      contentPct,
      adPct,
      otherPct,
      contentChars: articleText.length,
      pageChars: pageText.length,
      adCount: adElements.length,
      contentRootHint: describe(contentRoot),
      adHints: adElements.slice(0, 8).map(describe),
    };
  }

  function highlight(on) {
    clearHighlight();
    if (!on) return;

    const result = analyze();
    const clone = document.cloneNode(true);
    let parsed = null;
    try {
      parsed = new Readability(clone, { charThreshold: 80 }).parse();
    } catch {
      parsed = null;
    }
    const root = findContentRoot(normalize(parsed?.textContent || ""));
    const ads = findAdElements(root);

    if (root) root.classList.add("cvs-highlight-content");
    for (const el of ads) el.classList.add("cvs-highlight-ad");

    if (!document.getElementById("cvs-highlight-style")) {
      const style = document.createElement("style");
      style.id = "cvs-highlight-style";
      style.textContent = `
        .cvs-highlight-content { outline: 3px solid #2ecc71 !important; outline-offset: 2px !important; }
        .cvs-highlight-ad { outline: 3px solid #e74c3c !important; outline-offset: 2px !important; }
      `;
      document.documentElement.appendChild(style);
    }

    return result;
  }

  function clearHighlight() {
    document
      .querySelectorAll(".cvs-highlight-content, .cvs-highlight-ad")
      .forEach((el) => {
        el.classList.remove("cvs-highlight-content", "cvs-highlight-ad");
      });
  }

  function findContentRoot(articleText) {
    if (!articleText) return null;
    const selectors =
      "article, main, [role='main'], .post, .entry-content, .article-body, .story-body, .post-content, #content";
    const preferred = [...document.querySelectorAll(selectors)];
    const extras = [...document.querySelectorAll("div, section")].filter((el) => {
      const len = (el.innerText || "").length;
      return len > 400 && len < articleText.length * 3;
    });
    const candidates = unique([...preferred, ...extras.slice(0, 80)]);

    let best = null;
    let bestScore = 0;
    for (const el of candidates) {
      if (!isVisible(el)) continue;
      const text = normalize(el.innerText || "");
      if (text.length < 80) continue;
      const score = overlap(text, articleText);
      const specificity = 1 / Math.sqrt(Math.max(text.length, 1));
      const combined = score - Math.abs(text.length - articleText.length) / Math.max(articleText.length, 1) * 0.2 + specificity * 0.01;
      if (combined > bestScore) {
        bestScore = combined;
        best = el;
      }
    }
    return bestScore > 0.18 ? best : null;
  }

  function findAdElements(contentRoot) {
    const found = new Set();
    for (const selector of AD_SELECTORS) {
      try {
        document.querySelectorAll(selector).forEach((el) => found.add(el));
      } catch {
        /* invalid selector */
      }
    }

    const scan = document.querySelectorAll("iframe, aside, div, ins, section, span");
    for (const el of scan) {
      if (looksLikeAd(el)) found.add(el);
    }

    return [...found].filter((el) => {
      if (!isVisible(el)) return false;
      const area = boxArea(el);
      if (area < MIN_BOX_AREA && el.tagName !== "IFRAME") return false;
      if (contentRoot && contentRoot.contains(el) && el !== contentRoot) {
        return looksLikeAd(el);
      }
      return true;
    });
  }

  function looksLikeAd(el) {
    const id = el.id || "";
    const cls = el.className && typeof el.className === "string" ? el.className : "";
    const role = (el.getAttribute("role") || "").toLowerCase();
    const label = (el.getAttribute("aria-label") || "").toLowerCase();
    const src = (el.src || el.getAttribute("src") || "").toLowerCase();

    if (role === "complementary" && AD_TOKEN_RE.test(cls + " " + id)) return true;
    if (label.includes("advert") || label === "ads" || label.includes("sponsored")) return true;
    if (AD_TOKEN_RE.test(id) && !FALSE_AD_RE.test(id)) return true;
    if (AD_TOKEN_RE.test(cls) && !FALSE_AD_RE.test(cls)) return true;

    if (el.tagName === "IFRAME") {
      const sizeKey = `${Math.round(el.offsetWidth)}x${Math.round(el.offsetHeight)}`;
      if (AD_SIZES.has(sizeKey)) return true;
      if (/ads?|doubleclick|googlesyndication|adnxs|taboola|outbrain|criteo/.test(src)) {
        return true;
      }
    }
    return false;
  }

  function occupiedRects() {
    const nodes = document.querySelectorAll(
      "p, h1, h2, h3, h4, li, img, video, iframe, article, aside, figure, table, pre, blockquote, nav, header, footer, [role='main']"
    );
    return rectsFor(nodes);
  }

  function rectsFor(elements) {
    const rects = [];
    for (const el of elements) {
      if (!el || !isVisible(el)) continue;
      const r = docRect(el);
      if (r.w * r.h < MIN_BOX_AREA) continue;
      rects.push(r);
    }
    return rects;
  }

  function paint(grid, cols, rows, pageW, pageH, rects, kind) {
    for (const r of rects) {
      const x0 = clamp(Math.floor(r.x / GRID_STEP), 0, cols - 1);
      const y0 = clamp(Math.floor(r.y / GRID_STEP), 0, rows - 1);
      const x1 = clamp(Math.ceil((r.x + r.w) / GRID_STEP), 1, cols);
      const y1 = clamp(Math.ceil((r.y + r.h) / GRID_STEP), 1, rows);
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const i = y * cols + x;
          if (kind >= grid[i]) grid[i] = kind;
        }
      }
    }
  }

  function docRect(el) {
    const r = el.getBoundingClientRect();
    return {
      x: r.left + window.scrollX,
      y: r.top + window.scrollY,
      w: r.width,
      h: r.height,
    };
  }

  function boxArea(el) {
    const r = el.getBoundingClientRect();
    return Math.max(0, r.width) * Math.max(0, r.height);
  }

  function isVisible(el) {
    if (!(el instanceof Element)) return false;
    const style = window.getComputedStyle(el);
    if (
      style.display === "none" ||
      style.visibility === "hidden" ||
      style.opacity === "0"
    ) {
      return false;
    }
    const r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1;
  }

  function normalize(text) {
    return (text || "").replace(/\s+/g, " ").trim();
  }

  function overlap(a, b) {
    const aWords = new Set(a.toLowerCase().split(" ").filter((w) => w.length > 3));
    const bWords = new Set(b.toLowerCase().split(" ").filter((w) => w.length > 3));
    if (!aWords.size || !bWords.size) return 0;
    let hit = 0;
    for (const w of aWords) if (bWords.has(w)) hit += 1;
    return hit / Math.min(aWords.size, bWords.size);
  }

  function unique(items) {
    return [...new Set(items)];
  }

  function clamp(n, min, max) {
    return Math.max(min, Math.min(max, n));
  }

  function describe(el) {
    if (!el) return "";
    const id = el.id ? `#${el.id}` : "";
    const cls = typeof el.className === "string" && el.className
      ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".")
      : "";
    return `${el.tagName.toLowerCase()}${id}${cls}`.slice(0, 80);
  }

  window.ContentVsAds = { analyze, highlight, clearHighlight };
})();
