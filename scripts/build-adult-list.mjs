// Refreshes the built-in list in rules/adult.json: node scripts/build-adult-list.mjs
import { writeFile } from "node:fs/promises";
import { HELP_SITES, HOST_KEYWORDS, buildAdultRule, downloadAdultDomains } from "../core/adultList.js";

const requestDomains = await downloadAdultDomains();
const rules = [
  buildAdultRule(1, { requestDomains }),
  buildAdultRule(2, {
    regexFilter: `^https?://[^/?#]*(${HOST_KEYWORDS})`,
    excludedRequestDomains: HELP_SITES,
  }),
];

await writeFile(new URL("../rules/adult.json", import.meta.url), `${JSON.stringify(rules)}\n`);
console.log(`Wrote ${requestDomains.length} domains.`);
