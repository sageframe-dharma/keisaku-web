import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import libCoverage from "istanbul-lib-coverage";
import { chromium } from "playwright";
import v8ToIstanbul from "v8-to-istanbul";

const out = resolve("_site");
const projects = JSON.parse(await readFile("data/projects.json", "utf8")).projects;
const types = {
  ".css": "text/css",
  ".html": "text/html",
  ".js": "text/javascript",
  ".png": "image/png",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
};
const server = createServer(async (req, res) => {
  const path = resolve(out, `.${req.url === "/" ? "/index.html" : req.url}`);
  try {
    assert.ok(path.startsWith(`${out}/`));
    const bytes = await readFile(path);
    res.writeHead(200, { "Content-Type": types[extname(path)] });
    res.end(bytes);
  } catch {
    res.writeHead(404).end();
  }
});

test("public project site", async (t) => {
  await new Promise((ready) => server.listen(0, "127.0.0.1", ready));
  t.after(() => server.close());
  const url = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL });
  t.after(() => browser.close());
  const context = await browser.newContext({ viewport: { width: 1280, height: 850 } });
  const page = await context.newPage();
  const faults = [];
  page.on("pageerror", (error) => faults.push(error.message));
  page.on("response", (response) => {
    if (!response.ok()) faults.push(response.url());
  });
  await page.coverage.startJSCoverage({ resetOnNavigation: false });
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);

  await t.test("every project links its displayed facts to public source revisions", async () => {
    assert.equal(await page.getByRole("tab").count(), projects.length);
    for (const entry of projects) {
      await page.getByRole("tab", { name: entry.name, exact: true }).click();
      const record = page.getByRole("tabpanel");
      assert.equal(await record.locator("h3").textContent(), entry.name);
      assert.ok((await record.textContent()).includes(entry.updated));
      assert.equal(
        await record.locator(".kx-facts a").getAttribute("href"),
        `${entry.repository}/commit/${entry.revision}`,
      );
      assert.equal(await record.locator(".kx-session-fields").count(), entry.stage ? 1 : 0);
      await record.locator("summary").click();
      const links = await record
        .locator(".kx-sources a")
        .evaluateAll((items) => items.map((a) => a.href));
      assert.deepEqual(
        links,
        entry.sources.map((s) => s.url),
      );
      for (const link of links)
        assert.match(
          link,
          /^https:\/\/github\.com\/sageframe-no-kaji\/[\w-]+\/(?:commit|blob)\/[a-f0-9]{40}/,
        );
    }
  });

  await t.test("keyboard selection, direct links and phone layout", async () => {
    await page.getByRole("tab", { selected: true }).press("Home");
    await page.getByRole("tab", { selected: true }).press("ArrowUp");
    assert.equal(
      await page.getByRole("tabpanel").getAttribute("id"),
      `record-${projects.at(-1).id}`,
    );
    await page.getByRole("tab", { selected: true }).press("ArrowDown");
    await page.getByRole("tab", { selected: true }).press("End");
    await page.getByRole("tab", { selected: true }).press("Space");
    for (const width of [320, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      assert.ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      );
      if (width < 600) {
        await page.locator("#kx-choice").selectOption("record-star-actually");
        assert.equal(await page.getByRole("tabpanel").getAttribute("id"), "record-star-actually");
      }
    }
    await page.goto(`${url}/#record-sharibako`);
    assert.equal(await page.getByRole("tabpanel").getAttribute("id"), "record-sharibako");
  });

  await t.test("both dashboard photographs enlarge and close", async () => {
    for (const [i, link] of (await page.locator(".image-open").all()).entries()) {
      await link.click();
      const dialog = page.getByRole("dialog");
      assert.ok(await dialog.isVisible());
      assert.ok(
        await dialog.locator("img").evaluate(async (image) => {
          await image.decode();
          return image.naturalWidth > 1000;
        }),
      );
      if (i === 0) await page.keyboard.press("Escape");
      else await dialog.getByRole("button").click();
      assert.equal(await dialog.count(), 0);
    }
    await page.locator(".image-open").first().click();
    await page.mouse.click(0, 0);
    assert.equal(await page.getByRole("dialog").count(), 0);
  });

  await t.test("desktop and phone accessibility checks", async () => {
    for (const width of [1280, 390]) {
      await page.setViewportSize({ width, height: 850 });
      const result = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze();
      assert.deepEqual(
        result.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target) })),
        [],
      );
    }
  });

  await t.test("offline file and script-free reading", async () => {
    const file = pathToFileURL(resolve(out, "index.html")).href;
    const direct = await browser.newPage();
    await direct.goto(`${file}#record-m4bmaker`);
    assert.equal(await direct.getByRole("tabpanel").getAttribute("id"), "record-m4bmaker");
    await direct.getByRole("tab", { name: "Sharibako" }).click();
    assert.equal(await direct.getByRole("tabpanel").getAttribute("id"), "record-sharibako");
    const plain = await browser.newPage({ javaScriptEnabled: false });
    await plain.goto(file);
    for (const article of await plain.locator(".kx-record").all())
      assert.ok(await article.isVisible());
    for (const image of await plain.locator("figure img").all()) {
      const src = await image.getAttribute("src");
      assert.ok((await stat(fileURLToPath(new URL(src, file)))).size > 0);
    }
    await plain.close();
    await direct.close();
  });

  await t.test("browser scripts exceed the 90 percent line coverage floor", async () => {
    const map = libCoverage.createCoverageMap({});
    const scripts = await page.coverage.stopJSCoverage();
    for (const script of scripts.filter(
      (s) => s.url.startsWith(`${url}/assets/`) && s.url.endsWith(".js"),
    )) {
      const filename = resolve(out, new URL(script.url).pathname.slice(1));
      const converter = v8ToIstanbul(filename, 0, { source: script.source });
      await converter.load();
      converter.applyCoverage(script.functions);
      map.merge(converter.toIstanbul());
    }
    assert.equal(map.files().length, 2);
    const lines = map.getCoverageSummary().lines;
    t.diagnostic(`Browser script line coverage ${lines.pct}% (${lines.covered}/${lines.total})`);
    assert.ok(lines.pct >= 90);
  });
  assert.deepEqual(faults, []);
});
