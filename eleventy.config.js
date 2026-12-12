import { readFileSync } from "node:fs";

export default function (config) {
  config.addGlobalData("catalog", () => JSON.parse(readFileSync("data/projects.json", "utf8")));
  config.addPassthroughCopy({ "src/assets": "assets" });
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
