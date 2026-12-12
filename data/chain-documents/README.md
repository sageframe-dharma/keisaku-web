# Sources for the document reader

The reader uses the six public Git revisions in `data/projects.json`. Keisaku’s chain reader inspected fresh anonymous checkouts of those revisions. Each document in `data/chains.json` points to a tracked Markdown file at its project’s pinned commit.

The `body` field holds consecutive source lines, and the `source` link opens those lines on GitHub. Seven entries reproduce the entire document. Entries marked `excerpt` contain a selected passage. Every passage excludes the enclosing file’s trailing newline.

## How to read the inventory

K1 through K4 and K6 group the project documents by purpose. K5 lists the Ho files. A planned Ho with no corresponding file appears only in the `planned` array. A missing slot has no document at the public revision. A Ho’s `status` is the value recorded in its own file.

pālana publishes a sanitized process directory. Keisaku ordinarily reads its separate canonical directory. For this demo the chain reader was pointed explicitly at the published copy. In the *, Actually engine repository, six Ho files use the older layout directly inside the process directory. The demo includes these tracked files alongside the reader’s results. The seed and design in that repository identify Peko, the guide-authoring component, as their subject.

Sharibako’s three numbered design amendments sit beside the base design and have their own entries in K2. The Ho System repository includes examples from other projects. The reader lists only the project’s own documents.
