# Cookie Rejector Pruva: privacy policy

Cookie Rejector Pruva does not collect, transmit, sell or share personal data.

## What is stored

The extension uses Chrome's built-in extension storage:

| Value | Storage area | Purpose |
| --- | --- | --- |
| `enabled` | Chrome sync storage | Whether the extension is switched on |
| `mode` | Chrome sync storage | Preferred action: `reject` or `necessary` first |
| `totalActions` | Local storage | Number of banners handled |
| `lastActionAt` | Local storage | Time of the most recent action |

If you use Chrome Sync, Chrome may synchronise the two settings between your own signed-in browsers. This is handled by Chrome itself; the extension never sends them anywhere.

## What is not collected

- No account identifiers
- No form data
- No page content
- No browsing history
- No analytics or telemetry

## Network behaviour

The extension makes no network requests. No remote code is downloaded or run.

## Permissions

- `storage`: saves the settings and counters described above.
- Access to all sites: cookie banners can appear on any website.
- Content script in all frames: many consent platforms render inside iframes.
- Run at document start: improves reliability for banners that load early.

## Contact

Questions about this policy: [open an issue](https://github.com/flovearth/pruva-cookie-rejector/issues) or email [info@phasezero.uk](mailto:info@phasezero.uk).
