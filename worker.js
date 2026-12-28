import { buildAdultRule, buildAllowRule, downloadAdultDomains, isAdultHost } from "./core/adultList.js";
import { isCovered, parseDomain } from "./core/domain.js";
import { ADULT_BLOCKED_PAGE, blockedPageFor, buildRules } from "./core/rules.js";
import { closedDomains, readState, removeEndedOpenings } from "./core/storage.js";

const LIST_ALARM = "adult-list";
const REBLOCK_ALARM = "reblock";
const CHECK_EVERY_MINUTES = 24 * 60;
const LIST_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
// Far above the ids of the per-site rules, which count up from 1.
const ADULT_RULE_ID = 1_000_000;
const ALLOW_RULE_ID = 1_000_001;

let adultDomainsCache = null;

const scheduleReblock = async ({ openUntil }) => {
  const endTimes = Object.values(openUntil);
  if (endTimes.length > 0) await chrome.alarms.create(REBLOCK_ALARM, { when: Math.min(...endTimes) });
};

const syncRules = async () => {
  const state = await readState();
  const { adultBlock } = state;
  const currentRules = await chrome.declarativeNetRequest.getDynamicRules();
  const currentIds = currentRules.map((rule) => rule.id);

  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: currentIds.filter((id) => id !== ADULT_RULE_ID || !adultBlock),
    addRules: [...buildRules(closedDomains(state)), buildAllowRule(ALLOW_RULE_ID)],
  });
  await chrome.declarativeNetRequest.updateEnabledRulesets(
    adultBlock ? { enableRulesetIds: ["adult"] } : { disableRulesetIds: ["adult"] },
  );
  await scheduleReblock(state);
};

// Runs one at a time: overlapping syncs would add rules with the same ids.
let queue = Promise.resolve();
const enqueue = (task) => {
  queue = queue.then(task).catch((error) => console.error("Could not update block rules:", error));
};

// Tabs already showing a newly blocked site are reloaded so the block applies at once.
const reloadTabsOf = async (domains) => {
  if (domains.length === 0) return;
  const tabs = await chrome.tabs.query({
    url: domains.map((domain) => `*://*.${domain}/*`),
  });
  await Promise.all(tabs.map((tab) => chrome.tabs.reload(tab.id)));
};

const isListFresh = async () => {
  const { adultListUpdatedAt = 0 } = await chrome.storage.local.get("adultListUpdatedAt");
  const rules = await chrome.declarativeNetRequest.getDynamicRules({
    ruleIds: [ADULT_RULE_ID],
  });
  return rules.length > 0 && Date.now() - adultListUpdatedAt < LIST_MAX_AGE_MS;
};

const installAdultList = async (requestDomains) => {
  // The block may have been turned off during the download.
  const { adultBlock } = await readState();
  if (!adultBlock) return;

  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: [ADULT_RULE_ID],
    addRules: [buildAdultRule(ADULT_RULE_ID, { requestDomains })],
  });
  adultDomainsCache = null;
  await chrome.storage.local.set({ adultListUpdatedAt: Date.now() });
};

// Checked daily but downloaded weekly, so a failed download is retried the next day.
const refreshAdultList = async () => {
  const { adultBlock } = await readState();
  if (!adultBlock || (await isListFresh())) return;

  try {
    const domains = await downloadAdultDomains();
    enqueue(() => installAdultList(domains));
  } catch (error) {
    console.warn("Keeping the current adult list:", error);
  }
};

const ensureListAlarm = async () => {
  if (await chrome.alarms.get(LIST_ALARM)) return;
  await chrome.alarms.create(LIST_ALARM, {
    delayInMinutes: 1,
    periodInMinutes: CHECK_EVERY_MINUTES,
  });
};

const loadAdultDomains = async () => {
  const response = await fetch(chrome.runtime.getURL("rules/adult.json"));
  const rules = [
    ...(await response.json()),
    ...(await chrome.declarativeNetRequest.getDynamicRules({
      ruleIds: [ADULT_RULE_ID],
    })),
  ];
  adultDomainsCache = rules.flatMap((rule) => rule.condition.requestDomains ?? []);
  return adultDomainsCache;
};

const getAdultDomains = async () => adultDomainsCache ?? loadAdultDomains();

const findBlockedPage = async (url) => {
  const host = parseDomain(url);
  if (host === null) return null;

  const state = await readState();
  const blockedDomain = closedDomains(state).find((domain) => isCovered(host, [domain]));
  if (blockedDomain) return blockedPageFor(blockedDomain);

  return state.adultBlock && isAdultHost(host, await getAdultDomains()) ? ADULT_BLOCKED_PAGE : null;
};

// A site's service worker can answer a page load before the rules see it, so check opened pages too.
const guardPage = async ({ tabId, frameId, url }) => {
  if (frameId !== 0) return;

  const page = await findBlockedPage(url);
  if (page === null) return;

  // Extension pages cannot open in private tabs.
  const { incognito } = await chrome.tabs.get(tabId);
  await chrome.tabs.update(tabId, {
    url: incognito ? "about:blank" : chrome.runtime.getURL(page),
  });
};

chrome.webNavigation.onCommitted.addListener(
  (details) => guardPage(details).catch((error) => console.error("Could not check the page:", error)),
  { url: [{ schemes: ["http", "https"] }] },
);

enqueue(removeEndedOpenings);
enqueue(syncRules);
ensureListAlarm();

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === LIST_ALARM) refreshAdultList();
  if (alarm.name === REBLOCK_ALARM) {
    enqueue(removeEndedOpenings);
    enqueue(syncRules);
  }
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== "local" || !(changes.blockedUrls || changes.adultBlock || changes.openUntil)) return;

  const before = changes.blockedUrls?.oldValue ?? [];
  const added = (changes.blockedUrls?.newValue ?? []).filter((domain) => !before.includes(domain));
  const stillOpen = changes.openUntil?.newValue ?? {};
  const closedAgain = Object.keys(changes.openUntil?.oldValue ?? {}).filter((domain) => !(domain in stillOpen));

  enqueue(syncRules);
  enqueue(() => reloadTabsOf([...added, ...closedAgain]));
});
