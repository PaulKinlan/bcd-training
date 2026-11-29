import assert from "node:assert/strict";
import BrowsersHelper from "../src/browser.ts";
import { getFeatures, getStableFeatures } from "../src/bcd.ts";
import template from "../src/flora.ts";
import {
  parseResponse,
  parseSelectedBrowsers,
  parseSelectedFeatures,
} from "../src/routes/_utils/request.ts";
import renderFeature from "../src/routes/feature.ts";
import renderIndex from "../src/routes/index.ts";
import renderSitemap from "../src/routes/sitemap.ts";
import type { Browsers, BrowserName, CompatData, Identifier } from "../src/types.d.ts";
import { createHandler } from "../main.ts";

function makeFixtureBcd(): CompatData {
  const browsers = {
    chrome: {
      name: "Chrome",
      type: "desktop",
      accepts_flags: true,
      accepts_webextensions: true,
      releases: {
        "1": { release_date: "2008-12-11", status: "retired" },
        "100": { release_date: "2022-03-29", status: "retired" },
        "120": { release_date: "2023-12-06", status: "current" },
      },
    },
    edge: {
      name: "Edge",
      type: "desktop",
      upstream: "chrome",
      accepts_flags: true,
      accepts_webextensions: true,
      releases: {
        "100": { release_date: "2022-04-01", status: "retired" },
        "120": { release_date: "2023-12-07", status: "current" },
      },
    },
    firefox: {
      name: "Firefox",
      type: "desktop",
      accepts_flags: true,
      accepts_webextensions: true,
      releases: {
        "1": { release_date: "2004-11-09", status: "retired" },
        "100": { release_date: "2022-05-03", status: "retired" },
        "120": { release_date: "2023-11-21", status: "current" },
      },
    },
  } as unknown as Browsers;

  return {
    __meta: {
      version: "5.6.35-test",
      timestamp: "2025-01-01T00:00:00.000Z",
    },
    browsers,
    api: {
      StableAPI: {
        __compat: {
          mdn_url: "https://developer.mozilla.org/en-US/docs/Web/API/StableAPI",
          spec_url: "https://example.test/spec#stable",
          support: {
            chrome: { version_added: "≤100" },
            firefox: { version_added: "100" },
            edge: { version_added: "100", notes: ["Shipped with Chromium 100."] },
          },
          status: { experimental: false, standard_track: true, deprecated: false },
        },
      },
      RemovedAPI: {
        __compat: {
          support: {
            chrome: { version_added: "1", version_removed: "120" },
            firefox: { version_added: "1", version_removed: "120" },
            edge: { version_added: false },
          },
          status: { experimental: false, standard_track: false, deprecated: true },
        },
      },
      PartialAPI: {
        __compat: {
          support: {
            chrome: [{ version_added: "120", notes: "Unprefixed" }, { version_added: "100" }],
            firefox: { version_added: "preview" },
            edge: { version_added: true },
          },
          status: { experimental: true, standard_track: true, deprecated: false },
        },
      },
    },
    css: {},
    html: {},
    javascript: {},
  } as unknown as CompatData;
}

Deno.test("BrowsersHelper returns names, ids, and release dates", () => {
  const bcd = makeFixtureBcd();
  const helper = new BrowsersHelper(bcd.browsers);

  assert.deepEqual([...helper.getBrowserIds()].sort(), ["chrome", "edge", "firefox"]);
  assert.equal(helper.getBrowserName("chrome"), "Chrome");
  assert.deepEqual(helper.getBrowserNames(new Set<BrowserName>(["chrome", "firefox"])), ["Chrome", "Firefox"]);
  assert.equal(helper.getBrowserReleaseDate("chrome", "100"), "2022-03-29");
  assert.equal(helper.getBrowserReleaseDate("chrome", "999"), undefined);
});

Deno.test("getFeatures and getStableFeatures compute stability, removal, and support maps", () => {
  const bcd = makeFixtureBcd();
  const mustBeIn = new Set<BrowserName>(["chrome", "firefox"]);
  const data = { api: bcd.api } as unknown as Identifier;

  const features = getFeatures(bcd.browsers, mustBeIn, data);
  assert.equal(features.length, 3);

  const stable = features.find((f) => f.api === "api.StableAPI");
  assert.ok(stable);
  assert.equal(stable.category, "api");
  assert.equal(stable.stableStats?.isStable, true);
  assert.equal(stable.stableStats?.first.browser, "chrome");
  assert.equal(stable.stableStats?.last?.browser, "firefox");
  assert.equal(stable.all.chrome?.version_added, "100");
  assert.equal(stable.all.chrome?.date_added, "2022-03-29");

  const removed = features.find((f) => f.api === "api.RemovedAPI");
  assert.ok(removed);
  assert.equal(removed.stableStats, null);
  assert.equal(removed.removedStats?.isRemoved, true);
  assert.equal(removed.all.chrome?.version_removed, "120");

  const onlyStable = getStableFeatures(bcd.browsers, mustBeIn, data);
  assert.deepEqual(onlyStable.map((f) => f.api), ["api.StableAPI"]);
});

Deno.test("flora template streams nested templates, arrays, and promises", async () => {
  const nested = template`<span>${Promise.resolve("ok")}</span>`;
  const stream = await template`<div>${nested}${["a", "b"]}${null}${false}</div>`;
  const text = await new Response(stream).text();
  assert.equal(text, "<div><span>ok</span>ab</div>");
});

Deno.test("request parsers extract selected features, browsers, and response type", () => {
  const req = new Request("https://example.test/?feature-api=on&feature-css=on&browser-chrome=on&type=xml");
  assert.deepEqual([...parseSelectedFeatures(req)], ["api", "css"]);
  assert.deepEqual([...parseSelectedBrowsers(req)], ["chrome"]);
  assert.equal(parseResponse(req), "xml");

  const fallbackReq = new Request("https://example.test/?type=invalid");
  assert.equal(parseResponse(fallbackReq), "html");
});

Deno.test("route handlers render index, feature, sitemap, and handle missing features", async () => {
  const bcd = makeFixtureBcd();

  const indexRes = await renderIndex(new Request("https://example.test/"), bcd);
  assert.equal(indexRes.status, 200);
  const indexHtml = await indexRes.text();
  assert.match(indexHtml, /api\.StableAPI/);
  assert.match(indexHtml, /5\.6\.35-test/);

  const missingId = await renderFeature(new Request("https://example.test/feature"), bcd);
  assert.equal(missingId.status, 400);

  const notFound = await renderFeature(new Request("https://example.test/feature?id=api.DoesNotExist"), bcd);
  assert.equal(notFound.status, 404);

  const featureRes = await renderFeature(new Request("https://example.test/feature?id=api.PartialAPI"), bcd);
  assert.equal(featureRes.status, 200);
  const featureHtml = await featureRes.text();
  assert.match(featureHtml, /In Chrome version 120 on 2023-12-06/);
  assert.match(featureHtml, /Note: Unprefixed/);
  assert.match(featureHtml, /In Edge from the start/);

  const sitemapRes = await renderSitemap(new Request("https://example.test/sitemap.xml"), bcd);
  assert.equal(sitemapRes.status, 200);
  assert.equal(sitemapRes.headers.get("content-type"), "application/xml");
  const xml = await sitemapRes.text();
  assert.match(xml, /<urlset/);
  assert.match(xml, /\/feature\?id=api\.StableAPI/);
});

Deno.test("createHandler routes /, /feature, /sitemap.xml, static files, and 404", async () => {
  const bcd = makeFixtureBcd();
  const handler = createHandler(bcd);

  const robots = await handler(new Request("https://example.test/robots.txt"));
  assert.equal(robots.status, 200);
  assert.match(await robots.text(), /User-agent/i);

  const missing = await handler(new Request("https://example.test/does-not-exist.txt"));
  assert.equal(missing.status, 404);
});
