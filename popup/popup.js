import { isCovered, parseDomain } from "../core/domain.js";
import { sortDomains } from "../core/sortDomains.js";
import {
  ADULT_TARGET,
  addDomain,
  cancelUnlock,
  closedDomains,
  enableAdultBlock,
  readState,
  statusOf,
} from "../core/storage.js";
import { formatDuration } from "../core/unlock.js";

const byId = (id) => document.getElementById(id);

const isAllowedIncognitoAccess = await chrome.extension.isAllowedIncognitoAccess();

let currentDomain = null;
let state = await readState();

const openUnlockPage = async (target) => {
  await chrome.tabs.create({
    url: chrome.runtime.getURL(
      `unlock/unlock.html?target=${encodeURIComponent(target)}`,
    ),
  });
  window.close();
};

// What each unlock status shows, and what its button does.
const STATUS_VIEWS = {
  blocked: { text: () => "", label: "Delete", run: openUnlockPage },
  waiting: {
    text: (left) => `Unlocks in ${left}`,
    label: "Keep blocked",
    run: cancelUnlock,
  },
  ready: {
    text: (left) => `Confirm within ${left}`,
    label: "Confirm",
    run: openUnlockPage,
  },
  open: {
    text: (left) => `Open for ${left}`,
    label: "Block now",
    run: addDomain,
  },
};

const viewOf = (target) => {
  const status = statusOf(state, target);
  const view = STATUS_VIEWS[status.kind];
  return {
    ...view,
    kind: status.kind,
    text: view.text(formatDuration((status.until ?? 0) - Date.now())),
  };
};

const createRow = (domain) => {
  const view = viewOf(domain);
  const row = document.createElement("li");
  row.dataset.domain = domain;
  row.dataset.kind = view.kind;

  const site = document.createElement("span");
  site.className = "site";
  site.textContent = domain;

  const status = document.createElement("span");
  status.className = "status muted";
  status.textContent = view.text;
  site.append(status);

  const button = document.createElement("button");
  button.textContent = view.label;
  button.setAttribute("aria-label", `${view.label}: ${domain}`);
  button.addEventListener("click", () => view.run(domain));

  row.append(site, button);
  return row;
};

const renderCurrent = () => {
  const button = byId("blockCurrent");
  byId("currentSite").textContent = currentDomain ?? "Not a website";

  const alreadyBlocked =
    currentDomain !== null && isCovered(currentDomain, closedDomains(state));
  button.disabled = currentDomain === null || alreadyBlocked;
  button.textContent = alreadyBlocked ? "Already blocked" : "Block this site";
};

// The adult section is optional: leaving it out of popup.html hides the off switch.
const renderAdult = () => {
  const button = byId("adultButton");
  if (button === null) return;

  if (!state.adultBlock) {
    byId("adultStatus").textContent = "Not blocked";
    button.textContent = "Turn on";
    return;
  }
  const view = viewOf(ADULT_TARGET);
  byId("adultStatus").textContent = view.text || "Blocked";
  button.textContent = view.kind === "blocked" ? "Turn off" : view.label;
};

const render = () => {
  renderCurrent();
  renderAdult();
  byId("count").textContent = state.domains.length || "";
  byId("empty").hidden = state.domains.length > 0;
  const sorted = sortDomains(state.domains, state.unlockRequests, Date.now());
  byId("blockedList").replaceChildren(...sorted.map(createRow));
};

// Updates countdown text in place so keyboard focus is kept; rebuilds only when a status changes.
const tick = () => {
  renderAdult();
  for (const row of byId("blockedList").children) {
    const view = viewOf(row.dataset.domain);
    if (view.kind !== row.dataset.kind) {
      render();
      return;
    }
    row.querySelector(".status").textContent = view.text;
  }
};

const showMessage = (text) => {
  byId("message").textContent = text;
  byId("message").hidden = text === "";
};

// Resolves to true only for the Block button; Cancel and Esc both mean no.
const askConfirm = (domain) =>
  new Promise((resolve) => {
    const dialog = byId("confirmDialog");
    byId("confirmTitle").textContent = `Block ${domain}?`;
    dialog.returnValue = "";
    dialog.addEventListener(
      "close",
      () => resolve(dialog.returnValue === "block"),
      { once: true },
    );
    dialog.showModal();
  });

const confirmAndBlock = async (domain) => {
  const isConfirmed = await askConfirm(domain);
  if (isConfirmed) await addDomain(domain);
  return isConfirmed;
};

byId("blockCurrent").addEventListener("click", () =>
  confirmAndBlock(currentDomain),
);

byId("addForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const input = byId("addInput");
  const domain = parseDomain(input.value);
  if (domain === null) {
    showMessage(
      "That is not a website address. Try something like youtube.com.",
    );
    return;
  }
  if (isCovered(domain, closedDomains(state))) {
    showMessage(`${domain} is already blocked.`);
    return;
  }
  showMessage("");
  if (await confirmAndBlock(domain)) input.value = "";
});

byId("adultButton")?.addEventListener("click", () =>
  state.adultBlock
    ? viewOf(ADULT_TARGET).run(ADULT_TARGET)
    : enableAdultBlock(),
);

chrome.storage.onChanged.addListener(async () => {
  state = await readState();
  render();
});

const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
currentDomain = parseDomain(tab?.url ?? "");
render();
setInterval(tick, 1000);

byId("incognitoWarning").hidden = isAllowedIncognitoAccess;
byId("incognitoWarningBtn").addEventListener("click", () =>
  chrome.tabs.create({ url: `chrome://extensions/?id=${chrome.runtime.id}` }),
);
