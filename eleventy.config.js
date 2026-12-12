import { readFileSync } from "node:fs";

import { renderDocument } from "./reader.js";

function readData(name) {
  return JSON.parse(readFileSync(`data/${name}.json`, "utf8"));
}

export default function (config) {
  config.addWatchTarget("data/");
  config.addFilter("documentHtml", renderDocument);
  config.addGlobalData("chains", () => readData("chains"));
  config.addGlobalData("readerPages", () => {
    const chains = readData("chains");
    return readData("projects").projects.flatMap((project) => {
      const chain = chains[project.id];
      return chain.documents.map((doc) => ({ project, doc }));
    });
  });
  config.addGlobalData("catalog", () => readData("projects"));
  config.addPassthroughCopy({ "src/assets": "assets" });
  config.addPassthroughCopy({
    "node_modules/markdown-it/dist/markdown-it.min.js": "assets/vendor/markdown-it.min.js",
  });
  config.addPassthroughCopy({
    "node_modules/markdown-it/LICENSE": "assets/vendor/markdown-it-LICENSE.txt",
  });
  for (const family of ["stix-two-text", "dm-sans", "ibm-plex-mono"]) {
    const root = `node_modules/@fontsource/${family}`;
    for (const style of family === "dm-sans"
      ? ["400-normal", "600-normal"]
      : family === "stix-two-text"
        ? ["400-normal", "400-italic"]
        : ["400-normal"]) {
      const file = `${family}-latin-${style}.woff2`;
      config.addPassthroughCopy({ [`${root}/files/${file}`]: `assets/fonts/${file}` });
    }
    config.addPassthroughCopy({ [`${root}/LICENSE`]: `assets/fonts/${family}-LICENSE.txt` });
  }
  return { dir: { input: "src", output: "_site" } };
}
