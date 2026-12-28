# Cookie Rejector Pruva - Chrome Web Store Review Notes

## Single Purpose

Cookie Rejector Pruva automatically rejects non-essential cookie consent banners on websites.

## Why broad page access is required

Cookie banners are implemented by many different CMP providers and custom site code, across arbitrary domains. Restricting host scope would break core functionality.

## Why `all_frames` is required

A large share of CMP interfaces render inside iframes. Without frame execution, reject actions would fail on those sites.

## Why `document_start` is used

Some consent banners render very early. Running at document start helps the extension detect and process them before user interaction.

## Data handling summary

- No external data transmission
- No analytics or trackers in extension code
- Settings in Chrome sync storage, counters in local storage; nothing leaves the browser through the extension
- No remote code execution

## User controls

- Toggle extension on/off in popup
- Select action mode in popup (`reject` first or `necessary` first)
