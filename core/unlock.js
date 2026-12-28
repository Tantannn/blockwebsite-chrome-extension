const HOUR_MS = 60 * 60 * 1000;

export const WAIT_MS = 24 * HOUR_MS;
export const CONFIRM_WINDOW_MS = 24 * HOUR_MS;
export const OPEN_MS = HOUR_MS;

// Lifecycle: blocked -> waiting (24h) -> ready (24h window) -> blocked again if not confirmed.
// A confirmed site is open for OPEN_MS, then blocked again; see isOpen.
export const getUnlockStatus = (requestedAt, now) => {
  if (requestedAt === undefined) return { kind: "blocked" };

  const readyAt = requestedAt + WAIT_MS;
  if (now < readyAt) return { kind: "waiting", until: readyAt };

  const expiresAt = readyAt + CONFIRM_WINDOW_MS;
  return now < expiresAt ? { kind: "ready", until: expiresAt } : { kind: "blocked" };
};

export const formatDuration = (ms) => {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const pad = (value) => String(value).padStart(2, "0");
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  return `${pad(hours)}:${pad(minutes)}:${pad(totalSeconds % 60)}`;
};

export const isOpen = (openUntil, now) => openUntil !== undefined && openUntil > now;
