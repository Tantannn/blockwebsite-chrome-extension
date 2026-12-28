import { parseDomain } from "./domain.js";
import { OPEN_MS, getUnlockStatus, isOpen } from "./unlock.js";

export const ADULT_TARGET = "@adult";

const KEYS = ["blockedUrls", "adultBlock", "unlockRequests", "openUntil"];

export const readState = async () => {
  const stored = await chrome.storage.local.get(KEYS);
  const domains = (stored.blockedUrls ?? []).map(parseDomain).filter(Boolean);
  return {
    domains: [...new Set(domains)],
    adultBlock: stored.adultBlock ?? true,
    unlockRequests: stored.unlockRequests ?? {},
    openUntil: stored.openUntil ?? {},
  };
};

// The lock is shared by all extension pages, so two of them cannot overwrite each other.
const mutate = (change) =>
  navigator.locks.request("state", async () => {
    const patch = change(await readState());
    if (patch) await chrome.storage.local.set(patch);
    return Boolean(patch);
  });

const without = (requests, target) =>
  Object.fromEntries(Object.entries(requests).filter(([key]) => key !== target));

export const isBlocked = (state, target) =>
  target === ADULT_TARGET ? state.adultBlock : state.domains.includes(target);

export const statusOf = (state, target, now = Date.now()) => {
  const until = state.openUntil[target];
  return isOpen(until, now) ? { kind: "open", until } : getUnlockStatus(state.unlockRequests[target], now);
};

// The sites to block right now: everything on the list that is not open.
export const closedDomains = ({ domains, openUntil }, now = Date.now()) =>
  domains.filter((domain) => !isOpen(openUntil[domain], now));

// Adding a site that is open right now blocks it again at once.
export const addDomain = (domain) =>
  mutate(({ domains, openUntil }) => {
    if (!domains.includes(domain)) return { blockedUrls: [...domains, domain] };
    return domain in openUntil ? { openUntil: without(openUntil, domain) } : null;
  });

export const removeEndedOpenings = () =>
  mutate(({ openUntil }) => {
    const now = Date.now();
    const current = Object.entries(openUntil).filter(([, until]) => isOpen(until, now));
    return current.length < Object.keys(openUntil).length ? { openUntil: Object.fromEntries(current) } : null;
  });

export const enableAdultBlock = () => mutate(() => ({ adultBlock: true }));

export const requestUnlock = (target) =>
  mutate((state) => {
    if (!isBlocked(state, target) || statusOf(state, target).kind !== "blocked") return null;
    return { unlockRequests: { ...state.unlockRequests, [target]: Date.now() } };
  });

export const cancelUnlock = (target) =>
  mutate(({ unlockRequests }) => ({ unlockRequests: without(unlockRequests, target) }));

// Returns false when the 24h wait is not over or the confirm window has passed.
export const confirmUnlock = (target) =>
  mutate((state) => {
    if (statusOf(state, target).kind !== "ready") return null;

    const unlockRequests = without(state.unlockRequests, target);
    return target === ADULT_TARGET
      ? { adultBlock: false, unlockRequests }
      : { openUntil: { ...state.openUntil, [target]: Date.now() + OPEN_MS }, unlockRequests };
  });
