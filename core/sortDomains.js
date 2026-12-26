import { getUnlockStatus } from "./unlock.js"; // the ".js" is required in the browser

const ORDER = { ready: 0, waiting: 1, blocked: 2 };

export const sortDomains = (domains, unlockRequests, now) =>
  [...domains].sort((a, b) => {
    const statusA = getUnlockStatus(unlockRequests[a], now);
    const statusB = getUnlockStatus(unlockRequests[b], now);

    if (statusA.kind !== statusB.kind) {
      return ORDER[statusA.kind] - ORDER[statusB.kind];
    }

    if (statusA.kind === "waiting") {
      return statusA.until - statusB.until;
    }

    return a.localeCompare(b);
  });
