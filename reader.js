import MarkdownIt from "markdown-it";

// A public document can contain paths meant for the author's workstation.
// Resolve relative links against its pinned repository directory.
const markdown = new MarkdownIt({ html: false });
markdown.renderer.rules.image = (tokens, index) => markdown.utils.escapeHtml(tokens[index].content);

function documentLink(href, { project, doc }, chain) {
  const revision = `${project.repository}/blob/${project.revision}/`;
  const url = new URL(href, revision + doc.path);
  if (url.protocol !== "https:") return null;
  if (url.href.startsWith(revision)) {
    const path = decodeURIComponent(url.href.slice(revision.length).split(/[?#]/, 1)[0]);
    const linked = chain.documents.find((candidate) => candidate.path === path);
    if (linked && linked.id !== doc.id && !url.hash) {
      return { href: `../../index.html#read-${project.id}--${linked.id}`, target: "_top" };
    }
  }
  return { href: url.href, target: "_blank" };
}

export function renderDocument(body, page, chain) {
  const frontMatter = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(body);
  const metadata = frontMatter
    ? `<details><summary>Document metadata</summary><pre>${markdown.utils.escapeHtml(frontMatter[1])}</pre></details>`
    : "";
  const tokens = markdown.parse(body.slice(frontMatter?.[0].length ?? 0), {});
  for (const token of tokens) {
    if (token.type === "heading_open" || token.type === "heading_close") {
      token.tag = `h${Math.max(Number(token.tag.slice(1)), 2)}`;
    }
    for (const child of token.children ?? []) {
      if (child.type !== "link_open") continue;
      const link = documentLink(child.attrGet("href"), page, chain);
      child.attrs = link
        ? [
            ["href", link.href],
            ["target", link.target],
            ["rel", "noopener noreferrer"],
          ]
        : [];
    }
  }
  return metadata + markdown.renderer.render(tokens, markdown.options, {});
}
