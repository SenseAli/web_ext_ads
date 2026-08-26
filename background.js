chrome.runtime.onMessage.addListener((message, sender) => {
  if (message?.type !== "BADGE") return;

  const tabId = sender.tab?.id;
  if (!tabId) return;

  const pct = Number.isFinite(message.contentPct)
    ? Math.max(0, Math.min(100, Math.round(message.contentPct)))
    : null;

  chrome.action.setBadgeText({
    tabId,
    text: pct == null ? "" : String(pct),
  });

  chrome.action.setBadgeBackgroundColor({
    tabId,
    color: badgeColor(pct),
  });

  chrome.action.setTitle({
    tabId,
    title:
      pct == null
        ? "Content vs Ads"
        : `${pct}% real content · ${Math.round(message.adPct || 0)}% ads`,
  });
});

function badgeColor(pct) {
  if (pct == null) return "#5b6573";
  if (pct >= 60) return "#1f8a4c";
  if (pct >= 35) return "#c47d12";
  return "#c23b2e";
}
