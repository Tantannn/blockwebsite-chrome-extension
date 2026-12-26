import assert from "node:assert/strict";
import { afterEach, mock, test } from "node:test";
import { downloadAdultDomains, isAdultHost, parseHosts } from "../core/adultList.js";

afterEach(() => mock.restoreAll());

test("parseHosts drops comments, www, subdomains of listed sites and help sites", () => {
  const text = [
    "# comment", "127.0.0.1 localhost", "0.0.0.0 0.0.0.0", "0.0.0.0 www.b.com",
    "0.0.0.0 b.com", "0.0.0.0 cdn.b.com", "0.0.0.0 a.com", "0.0.0.0 yourbrainonporn.com",
  ].join("\r\n");
  assert.deepEqual(parseHosts(text), ["a.com", "b.com"]);
});

test("isAdultHost checks the list and keywords, but not allowed sites", () => {
  assert.ok(isAdultHost("m.listed.com", ["listed.com"]));
  assert.ok(isAdultHost("new-porn-site.com", []));
  assert.ok(!isAdultHost("yourbrainonporn.com", []));
  assert.ok(!isAdultHost("www.1337x.to", ["1337x.to"]));
  assert.ok(!isAdultHost("example.com", ["listed.com"]));
});

test("downloadAdultDomains rejects HTTP errors and tiny lists", async () => {
  mock.method(globalThis, "fetch", async () => new Response("", { status: 500 }));
  await assert.rejects(downloadAdultDomains(), /HTTP 500/);
  mock.restoreAll();
  mock.method(globalThis, "fetch", async () => new Response("0.0.0.0 a.com\n"));
  await assert.rejects(downloadAdultDomains(), /only 1 domains/);
});
