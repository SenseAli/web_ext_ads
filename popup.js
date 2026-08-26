const $ = (id) => document.getElementById(id);

document.addEventListener("DOMContentLoaded", async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id || !isHttp(tab.url)) {
    showError("Open a normal http(s) page to measure content vs ads.");
    return;
  }

  try {
    const result = await chrome.tabs.sendMessage(tab.id, { type: "ANALYZE" });
    render(result);
  } catch {
    showError("Could not reach this page. Reload the tab and try again.");
  }

  $("highlight").addEventListener("change", async (event) => {
    try {
      await chrome.tabs.sendMessage(tab.id, {
        type: "HIGHLIGHT",
        on: event.target.checked,
      });
    } catch {
      event.target.checked = false;
    }
  });
});

function isHttp(url) {
  return /^https?:/i.test(url || "");
}

function render(result) {
  if (!result?.ok) {
    showError(result?.error || "Nothing to measure on this page.");
    return;
  }

  const content = Math.round(result.contentPct);
  const ads = Math.round(result.adPct);
  const other = Math.max(0, 100 - content - ads);

  $("page-title").textContent = result.title || "This page";
  $("big-number").textContent = `${content}%`;
  $("pct-content").textContent = `${content}%`;
  $("pct-ads").textContent = `${ads}%`;
  $("pct-other").textContent = `${other}%`;
  $("bar-content").style.width = `${content}%`;
  $("bar-ads").style.width = `${ads}%`;
  $("bar-other").style.width = `${other}%`;
  $("stat-content-chars").textContent = formatCount(result.contentChars) + " chars";
  $("stat-page-chars").textContent = formatCount(result.pageChars) + " chars";
  $("stat-ads").textContent = String(result.adCount);

  if (!result.readable) {
    $("status").textContent =
      "Readability could not extract a clear article. Percentages are a best-effort layout split.";
  } else {
    $("status").textContent = result.byline
      ? result.byline
      : "Mozilla Readability identified the main article on this page.";
  }
}

function showError(message) {
  $("page-title").textContent = "Unavailable";
  $("status").textContent = message;
  $("status").classList.add("error");
}

function formatCount(n) {
  return Number(n || 0).toLocaleString();
}
