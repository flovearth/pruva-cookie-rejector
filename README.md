<p align="center">
  <img src="icons/icon128.png" width="96" height="96" alt="Cookie Rejector Pruva logo">
</p>

# Cookie Rejector Pruva

A Chrome extension that automatically rejects non-essential cookies on cookie consent banners, so you do not have to click "Reject all" on every website, and do not accidentally accept tracking you did not want.

## Why I built it

Most websites in the UK and EU show a cookie consent banner, and many are designed to make "Accept all" the easiest option. Rejecting tracking usually takes more clicks, sometimes through a "Manage preferences" panel, every time you visit a new site. As a result, many people end up accepting cookies they would rather refuse.

I built Cookie Rejector Pruva as a personal privacy-engineering project. It makes the privacy-friendly choice the default, without collecting any data itself.

## What it does

- **Rejects automatically:** finds the consent banner and clicks "Reject all" or the equivalent.
- **Two modes:** *Reject all first* (default) or *Necessary only first*, for banners that only offer a necessary-cookies option.
- **Handles "Manage preferences" panels:** when there is no reject button, it opens the settings panel, switches off optional categories (analytics, marketing, advertising, personalisation, performance) and keeps strictly necessary cookies.
- **Works with common consent platforms:** targets OneTrust, Cookiebot, Didomi, Quantcast, Sourcepoint, Usercentrics, TrustArc, Osano, consentmanager and others, and falls back to matching button text.
- **Works on modern pages:** runs inside iframes and shadow DOM, and watches the page for banners that appear late.
- **English and Turkish:** recognises reject, manage and preference wording in both languages.
- **Popup controls:** turn it on or off, choose the mode, and see how many banners it has handled.

## Designed to be safe

Clicking automatically on someone else's website needs guardrails. The extension:

- only acts on elements in a cookie or consent context: a dialog, or an element whose ID, class, label or nearby text refers to cookies or consent;
- refuses to click anything labelled like *Sign in*, *Log in*, *Register*, *Checkout*, *Buy now*, *Pay now* or *Subscribe*;
- never follows links to another domain;
- never clicks the same element twice, and stops after a fixed number of attempts per page, so it cannot loop.

## Privacy

The extension makes **no network requests**, loads **no remote code** and includes **no analytics or tracking**. Page content and browsing history never leave your browser. See the full [privacy policy](PRIVACY_POLICY.md).

| Permission | Why it is needed |
| --- | --- |
| `storage` | Saves your settings and a local counter of handled banners |
| Access to all sites | Cookie banners can appear on any website |
| All frames | Many consent platforms render their banner inside an iframe |
| Run at document start | Catches banners that appear as soon as the page loads |

## Install (developer mode)

1. Download or clone this repository.
2. Open `chrome://extensions` in Chrome.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and select the repository folder.

It also works in other Chromium-based browsers that support Manifest V3, such as Edge and Brave.

## How it works

| File | Responsibility |
| --- | --- |
| `manifest.json` | Manifest V3 configuration and permissions |
| `content/selectors.js` | Selectors for known consent platforms, and reject/manage wording in English and Turkish |
| `content/main.js` | Banner detection, safety checks, click logic and retries |
| `background.js` | Settings defaults, the action counter and the toolbar badge |
| `popup/` | On/off switch, mode selection and statistics |
| `icons/`, `assets/` | Extension icons and the source artwork |

For each page, the content script:

1. finds a consent banner using known platform selectors, then generic cookie and consent patterns, including inside shadow DOM and iframes;
2. switches off optional cookie categories if toggles are visible;
3. clicks the best reject (or necessary-only) button, matched by selector first and by text second;
4. if no such button exists, opens the preferences panel and tries again;
5. watches the page for changes and retries a limited number of times for late banners.

## Limitations

- Some websites use custom or deliberately obscured consent flows that still need a manual click.
- Rejecting cookies can occasionally change how a site behaves. Use the popup to turn the extension off if needed.
- Automatic text matching currently covers English and Turkish only.

## Author

Built by [Feyz Sari](https://www.phasezero.uk), Cloud Platform & DevOps Engineer.
[GitHub](https://github.com/flovearth) · [LinkedIn](https://www.linkedin.com/in/feyzsari)

## Licence

[MIT](LICENSE)
