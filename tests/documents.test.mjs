import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { renderDocument } from "../reader.js";

test("each available chain entry has a local reading page at its public revision", async () => {
  const chains = JSON.parse(await readFile("data/chains.json", "utf8"));
  const { projects } = JSON.parse(await readFile("data/projects.json", "utf8"));
  for (const project of projects) {
    const paths = new Set();
    for (const doc of chains[project.id].documents) {
      assert.ok(!paths.has(doc.id));
      paths.add(doc.id);
      assert.match(doc.id, /^[a-z0-9][a-z0-9.-]*$/);
      assert.ok(doc.source.startsWith(`${project.repository}/blob/${project.revision}/`));
      assert.ok(doc.body.trim().length > 20);
      const page = await readFile(`_site/documents/${project.id}/${doc.id}.html`, "utf8");
      assert.ok(page.includes(`href="${doc.source}"`));
      assert.ok(page.includes(`index.html#read-${project.id}--${doc.id}`));
    }
  }
});

test("references to another included document reopen the project explorer", () => {
  const page = {
    project: { id: "sample", repository: "https://github.com/example/public", revision: "a" },
    doc: { id: "seed", path: "process/seed.md" },
  };
  const chain = { documents: [{ id: "design", path: "process/design.md" }] };
  const html = renderDocument(
    "## Choices\n\nRead the [design](design.md) and [license](../LICENSE).",
    page,
    chain,
  );
  assert.match(html, /href="..\/..\/index.html#read-sample--design" target="_top"/);
  assert.match(html, /https:\/\/github.com\/example\/public\/blob\/a\/LICENSE/);
  assert.match(html, /<h2>Choices<\/h2>/);
});
