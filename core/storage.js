import { parseDomain } from "./domain.js";
import { getUnlockStatus } from "./unlock.js";

export const ADULT_TARGET = "@adult";

const KEYS = ["blockedUrls", "adultBlock", "unlockRequests"];

export const readState = async () => {
  const stored = await chrome.storage.local.get(KEYS);
  const domains = (stored.blockedUrls ?? []).map(parseDomain).filter(Boolean);
  return {
    domains: [...new Set(domains)],
    adultBlock: stored.adultBlock ?? true,
    unlockRequests: stored.unlockRequests ?? {},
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

export const statusOf = (state, target, now = Date.now()) =>
  getUnlockStatus(state.unlockRequests[target], now);

export const addDomain = (domain) =>
  mutate(({ domains }) => (domains.includes(domain) ? null : { blockedUrls: [...domains, domain] }));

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
      : { blockedUrls: state.domains.filter((domain) => domain !== target), unlockRequests };
  });
