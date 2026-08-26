const state = { last: null, highlighted: false };

function runAnalysis() {
  if (typeof ContentVsAds === "undefined") {
    return { ok: false, error: "Analyzer failed to load on this page." };
  }
  const result = ContentVsAds.analyze();
  state.last = result;
  chrome.runtime.sendMessage({
    type: "BADGE",
    contentPct: result.contentPct,
    adPct: result.adPct,
  });
  return result;
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "ANALYZE") {
    sendResponse(runAnalysis());
    return;
  }
  if (message?.type === "HIGHLIGHT") {
    state.highlighted = Boolean(message.on);
    const result = ContentVsAds.highlight(state.highlighted);
    sendResponse({ ok: true, highlighted: state.highlighted, result });
    return;
  }
});

function schedule() {
  try {
    runAnalysis();
  } catch (err) {
    console.warn("Content vs Ads:", err);
  }
}

if (document.readyState === "complete") {
  setTimeout(schedule, 800);
} else {
  window.addEventListener("load", () => setTimeout(schedule, 800), { once: true });
}

let timer = 0;
const observer = new MutationObserver(() => {
  window.clearTimeout(timer);
  timer = window.setTimeout(schedule, 2500);
});
observer.observe(document.documentElement, { childList: true, subtree: true });
