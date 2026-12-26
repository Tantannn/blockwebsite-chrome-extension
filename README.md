# URL Blocker

Blocks distracting and adult websites in Edge and Chrome, and makes unblocking slow on purpose.

## Install

1. Open `edge://extensions` or `chrome://extensions` and turn on Developer mode.
2. Click **Load unpacked** and pick this folder.
3. For private windows, open the extension's details and allow InPrivate / Incognito.

After changing or updating the files, click **Reload** on the extension. A browser restart alone can keep running the old `worker.js`.

## How unblocking works

Solve 20 codes and type a text, wait 24 hours, then do the challenge again within the next 24 hours.
If you miss that window, the site stays blocked. The numbers are in `core/unlock.js` and `core/challenge.js`.

## Development

- Tests: `node --test tests/*.mjs`
- The adult list updates itself weekly. To refresh the built-in fallback: `node scripts/build-adult-list.mjs`, then reload the extension.

The adult list comes from [StevenBlack/hosts](https://github.com/StevenBlack/hosts) (MIT, see `rules/LICENSE-StevenBlack.txt`).
