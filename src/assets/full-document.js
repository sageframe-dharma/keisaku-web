// Only a request from the reader loads the full source. The local passage
// stays available when the public source cannot be reached.
(() => {
  const controls = document.querySelector(".reading-options");
  if (!controls || !window.markdownit) return;
  const button = controls.querySelector("button");
  const status = controls.querySelector(".feedback");
  const origin = document.querySelector(".origin");
  const initialOrigin = origin.textContent;
  const snapshot = document.getElementById("snapshot");
  const full = document.getElementById("full-text");
  controls.hidden = false;

  function displayFull(show) {
    full.hidden = !show;
    snapshot.hidden = show;
    button.setAttribute("aria-expanded", String(show));
    button.textContent = show ? "Return to excerpt" : "Read full document";
    origin.textContent = show
      ? initialOrigin.replace("Source excerpt", "Full document")
      : initialOrigin;
    status.textContent = "";
  }

  function render(text) {
    // Repository Markdown is untrusted input. Disable embedded HTML and
    // images; normal links resolve against the original pinned document.
    const md = window.markdownit({ html: false });
    md.renderer.rules.image = (tokens, i) => md.utils.escapeHtml(tokens[i].content);
    const frontMatter = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text);
    if (frontMatter) {
      const details = document.createElement("details");
      const label = document.createElement("summary");
      label.textContent = "Document metadata";
      const value = document.createElement("pre");
      value.textContent = frontMatter[1];
      details.append(label, value);
      full.append(details);
    }
    const tokens = md.parse(text.slice(frontMatter?.[0].length ?? 0), {});
    for (const token of tokens) {
      if (token.type === "heading_open" || token.type === "heading_close") {
        token.tag = `h${Math.max(Number(token.tag.slice(1)), 2)}`;
      }
      for (const child of token.children ?? []) {
        if (child.type !== "link_open") continue;
        try {
          const link = new URL(child.attrGet("href"), button.dataset.original);
          child.attrs =
            link.protocol === "https:"
              ? [
                  ["href", link.href],
                  ["target", "_blank"],
                  ["rel", "noopener noreferrer"],
                ]
              : [];
        } catch {
          child.attrs = [];
        }
      }
    }
    const body = document.createElement("div");
    body.innerHTML = md.renderer.render(tokens, md.options, {});
    full.append(body);
  }

  button.addEventListener("click", async () => {
    if (full.childElementCount) {
      displayFull(full.hidden);
      return;
    }
    button.disabled = true;
    status.textContent = "Loading from GitHub…";
    try {
      const response = await fetch(button.dataset.raw, {
        credentials: "omit",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) throw Error("Source unavailable");
      render(await response.text());
      displayFull(true);
    } catch {
      full.replaceChildren();
      status.textContent =
        "Couldn’t load the full document from GitHub. The excerpt is still shown.";
    } finally {
      button.disabled = false;
    }
  });
})();
