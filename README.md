# URL Blocker

Blocks distracting and adult websites in Edge and Chrome, and makes unblocking slow on purpose.

## Install

1. Open `edge://extensions` or `chrome://extensions` and turn on Developer mode.
2. Click **Load unpacked** and pick this folder.
3. For private windows, open the extension's details and allow InPrivate / Incognito.

After changing or updating the files, click **Reload** on the extension. A browser restart alone can keep running the old `worker.js`.

## How unblocking works

Solve 20 codes and type a text, wait 24 hours, then do the challenge again within the next 24 hours.
The site then opens for 1 hour and is blocked again by itself.
If you miss that window, the site stays blocked. The numbers are in `core/unlock.js` and `core/challenge.js`.

## Block adult sites on the whole PC (optional)

The extension only covers the browser. Cloudflare's family DNS also covers other browsers and apps.
In Windows 11, open Settings > Network & internet > your connection > DNS server assignment > Edit > Manual:

- IPv4: `1.1.1.3` and `1.0.0.3`
- IPv6: `2606:4700:4700::1113` and `2606:4700:4700::1003`

Check it with `nslookup nudity.testcategory.com`. The answer should be `0.0.0.0`.

### Allow a site that is blocked by mistake

1. If the extension blocks it, add it to `ALLOWED_SITES` in `core/adultList.js` and click **Reload**.
2. If the DNS blocks it (`Resolve-DnsName <site>` shows `0.0.0.0`), let Windows use normal DNS for that site only.
   Open PowerShell with **Run as administrator** (the title starts with "Administrator:") and run:

```powershell
$sites = "1337x.to", "thepiratebay.org", "fitgirl-repacks.site"
foreach ($s in $sites) {
  Add-DnsClientNrptRule -Namespace $s, ".$s" -NameServers "1.1.1.1", "1.0.0.1" -Comment "URL Blocker allow"
}
Clear-DnsClientCache
Resolve-DnsName 1337x.to -Type A
```

The last line should show a real address. Then close the browser completely and open it again.
A `PermissionDenied` error means the window is not running as administrator.

To undo it, also as administrator:

```powershell
Get-DnsClientNrptRule | Where-Object Comment -eq "URL Blocker allow" | Remove-DnsClientNrptRule -Force
```

## Development

- Tests: `node --test tests/*.mjs`
- The adult list updates itself weekly. To refresh the built-in fallback: `node scripts/build-adult-list.mjs`, then reload the extension.

The adult list comes from [StevenBlack/hosts](https://github.com/StevenBlack/hosts) (MIT, see `rules/LICENSE-StevenBlack.txt`).
