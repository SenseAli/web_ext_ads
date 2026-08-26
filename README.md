# Content vs Ads

A Manifest V3 Chrome extension that estimates how much of a page is **real content** versus **ads**, using [Mozilla Readability](https://github.com/mozilla/readability).

## What it measures

- **Content** — the main article Readability extracts, mapped back onto the live page layout.
- **Ads** — common ad slots (GPT / AdSense, Taboola, Outbrain, typical IAB iframe sizes, ad-like ids/classes).
- **Chrome / other** — nav, sidebars, footers, and leftover layout.

The toolbar badge is the content percentage. Click the icon for a breakdown. Optionally outline content (green) and ads (red) on the page.

This is an estimate. 


`vendor/Readability.js` is Mozilla’s library (Apache-2.0).
