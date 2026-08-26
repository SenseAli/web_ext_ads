# Content vs Ads

A Manifest V3 Chrome extension that estimates how much of a page is **real content** versus **ads**, using [Mozilla Readability](https://github.com/mozilla/readability).

## What it measures

- **Content** — the main article Readability extracts, mapped back onto the live page layout.
- **Ads** — common ad slots (GPT / AdSense, Taboola, Outbrain, typical IAB iframe sizes, ad-like ids/classes).
- **Chrome / other** — nav, sidebars, footers, and leftover layout.

The toolbar badge is the content percentage. Click the icon for a breakdown. Optionally outline content (green) and ads (red) on the page.

This is an estimate. Lazy-loaded ads, custom widgets, and unusual layouts will shift the numbers.

## Load in Chrome

1. Open `chrome://extensions`
2. Turn on **Developer mode**
3. Click **Load unpacked**
4. Select this folder (`content-vs-ads`)
5. Open an article page and click the extension icon

`vendor/Readability.js` is Mozilla’s library (Apache-2.0).
