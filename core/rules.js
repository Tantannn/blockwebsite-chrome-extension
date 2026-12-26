export const ADULT_BLOCKED_PAGE = "/blocked/blocked.html";
export const blockedPageFor = (domain) => `${ADULT_BLOCKED_PAGE}?site=${encodeURIComponent(domain)}`;

// requestDomains matches the domain and its subdomains, never a lookalike such as netflix.com for x.com.
export const buildRules = (domains) =>
  domains.map((domain, index) => ({
    id: index + 1,
    priority: 3,
    action: {
      type: "redirect",
      redirect: { extensionPath: blockedPageFor(domain) },
    },
    condition: { requestDomains: [domain], resourceTypes: ["main_frame"] },
  }));
