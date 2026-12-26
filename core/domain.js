// Turns "https://www.Example.com/a" or "example.com" into "example.com"; null if it is not a website.
export const parseDomain = (input) => {
  const text = input.trim();
  if (!text) return null;

  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;

    const host = url.hostname.replace(/\.$/, "").replace(/^www\./, "");
    return host.includes(".") || host === "localhost" ? host : null;
  } catch {
    return null;
  }
};

export const isCovered = (domain, blockedDomains) =>
  blockedDomains.some((blocked) => domain === blocked || domain.endsWith(`.${blocked}`));
