import { isCovered } from "./domain.js";
import { ADULT_BLOCKED_PAGE } from "./rules.js";

const SOURCE = "https://raw.githubusercontent.com/StevenBlack/hosts/master/alternates/porn-only/hosts";
const DOWNLOAD_TIMEOUT_MS = 20_000;
export const MIN_DOMAINS = 10_000;
// Never blocked as adult sites, even when the downloaded list has them.
export const ALLOWED_SITES = ["yourbrainonporn.com", "1337x.to", "thepiratebay.org", "fitgirl-repacks.site"];
// Catches new sites the list does not know yet. Kept to words that rarely appear in normal hostnames.
export const HOST_KEYWORDS = "porn|xvideo|xnxx|xhamster|hentai";

export const isAdultHost = (host, adultDomains) =>
  !isCovered(host, ALLOWED_SITES) && (new RegExp(HOST_KEYWORDS).test(host) || isCovered(host, adultDomains));

export const parseHosts = (text) => {
  const hosts = [...text.matchAll(/^0\.0\.0\.0\s+([a-z0-9.-]+\.[a-z0-9-]+)\s*$/gm)]
    .map(([, host]) => host.replace(/^www\./, ""))
    .filter((host) => host !== "0.0.0.0" && !isCovered(host, ALLOWED_SITES));

  // A parent domain already covers its subdomains.
  const all = new Set(hosts);
  const hasListedParent = (host) => {
    const labels = host.split(".");
    return labels.some((_, index) => index > 0 && all.has(labels.slice(index).join(".")));
  };
  return [...all].filter((host) => !hasListedParent(host)).sort();
};

// Throws on a failed or suspiciously small download, so callers keep the list they have.
export const downloadAdultDomains = async () => {
  const response = await fetch(SOURCE, { cache: "no-cache", signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS) });
  if (!response.ok) throw new Error(`Adult list download failed: HTTP ${response.status}`);

  const domains = parseHosts(await response.text());
  if (domains.length < MIN_DOMAINS) throw new Error(`Adult list has only ${domains.length} domains; ignoring it.`);
  return domains;
};

// Beats the adult rules (priority 1) and loses to the user's own blocked sites (priority 3).
export const buildAllowRule = (id) => ({
  id,
  priority: 2,
  action: { type: "allow" },
  condition: { requestDomains: ALLOWED_SITES, resourceTypes: ["main_frame", "sub_frame"] },
});

export const buildAdultRule = (id, condition) => ({
  id,
  priority: 1,
  action: { type: "redirect", redirect: { extensionPath: ADULT_BLOCKED_PAGE } },
  condition: { ...condition, resourceTypes: ["main_frame", "sub_frame"] },
});
