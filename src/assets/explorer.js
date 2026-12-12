(() => {
  const explorer = document.getElementById("explorer");
  if (!explorer) return;

  const menu = explorer.querySelector(".kx-index-links");
  const choice = explorer.querySelector("#kx-choice");
  const links = Array.from(menu.querySelectorAll(".kx-project"));
  const records = links.map((link) => document.getElementById(link.hash.slice(1)));
  if (!links.length || records.some((record) => !record)) return;

  let currentView = "chain";
  menu.setAttribute("role", "tablist");
  menu.setAttribute("aria-orientation", "vertical");

  function readDocument(record, requestedId) {
    const options = Array.from(record.querySelectorAll(".kx-doc-choice option"));
    if (!options.length) return "";
    const doc = options.find((item) => item.value === requestedId) || options[0];
    const selected = doc.closest("select");
    selected.value = doc.value;
    const planned = record.querySelector(".kx-planned");
    if (planned) planned.hidden = selected.dataset.slot !== "5";
    record.dataset.document = doc.value;
    for (const picker of record.querySelectorAll(".kx-doc-choice")) {
      picker.hidden =
        !picker.contains(doc) || (selected.length < 2 && selected.dataset.slot !== "5");
    }
    for (const stage of record.querySelectorAll("a.kx-stage")) {
      if (stage.dataset.slot === selected.dataset.slot) stage.setAttribute("aria-current", "true");
      else stage.removeAttribute("aria-current");
    }

    const reader = record.querySelector(".kx-reader");
    reader.hidden = false;
    reader.querySelector(".kx-reading").textContent = doc.dataset.label;
    reader.querySelector(".kx-full").href = doc.dataset.file;
    reader.querySelector(".kx-original").href = doc.dataset.source;
    if (reader.querySelector("iframe")?.getAttribute("src") !== doc.dataset.file) {
      const frame = document.createElement("iframe");
      frame.name = `reader-${record.dataset.project}`;
      frame.title = `${record.querySelector("h3").textContent} · ${doc.dataset.label} · ${doc.dataset.title}`;
      frame.setAttribute("src", doc.dataset.file);
      reader.querySelector(".kx-page").replaceChildren(frame);
    }
    return doc.value;
  }

  function show(index, view, documentId) {
    const record = records[index];
    currentView = view;
    links.forEach((link, i) => {
      const active = i === index;
      link.setAttribute("aria-selected", String(active));
      link.tabIndex = active ? 0 : -1;
      records[i].hidden = !active;
      link.hash = view === "summary" ? records[i].id : `chain-${records[i].dataset.project}`;
    });
    choice.value = record.id;
    for (const link of record.querySelectorAll(".kx-view")) {
      if (link.dataset.view === view) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    }
    record.querySelector(".kx-chain").hidden = view !== "chain";
    record.querySelector(".kx-summary").hidden = view !== "summary";
    if (view === "summary") return `#${record.id}`;
    const id = readDocument(record, documentId || record.dataset.document);
    return id ? `#read-${record.dataset.project}--${id}` : `#chain-${record.dataset.project}`;
  }

  function select(index, view = currentView, documentId) {
    const hash = show(index, view, documentId);
    if (hash !== location.hash) {
      // A fragment navigation also works for pages opened from disk.
      try {
        history.pushState(null, "", hash);
      } catch {
        location.hash = hash;
      }
    }
  }

  function normalClick(event) {
    return !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
  }

  links.forEach((link, index) => {
    const record = records[index];
    link.setAttribute("role", "tab");
    link.setAttribute("aria-controls", record.id);
    record.setAttribute("role", "tabpanel");
    record.setAttribute("aria-labelledby", link.id);
    record.tabIndex = 0;

    link.addEventListener("click", (event) => {
      if (!normalClick(event)) return;
      event.preventDefault();
      select(index);
    });

    link.addEventListener("keydown", (event) => {
      let next = index;
      switch (event.key) {
        case "ArrowDown":
          next = (index + 1) % links.length;
          break;
        case "ArrowUp":
          next = (index - 1 + links.length) % links.length;
          break;
        case "Home":
          next = 0;
          break;
        case "End":
          next = links.length - 1;
          break;
        case " ":
          break;
        default:
          return;
      }
      event.preventDefault();
      select(next);
      links[next].focus();
    });

    for (const control of record.querySelectorAll(".kx-view")) {
      if (control.dataset.view === "summary") control.hash = record.id;
      control.addEventListener("click", (event) => {
        if (!normalClick(event)) return;
        event.preventDefault();
        select(index, control.dataset.view);
      });
    }
    for (const stage of record.querySelectorAll("a.kx-stage")) {
      const picker = record.querySelector(
        `.kx-doc-choice select[data-slot="${stage.dataset.slot}"]`,
      );
      stage.addEventListener("click", (event) => {
        if (!normalClick(event)) return;
        event.preventDefault();
        select(index, "chain", picker.value);
      });
      picker.addEventListener("change", () => select(index, "chain", picker.value));
    }
  });

  choice.addEventListener("change", () => select(choice.selectedIndex));

  const defaultIndex = Math.max(
    0,
    records.findIndex((record) => record.dataset.project === "sharibako"),
  );
  function selectFromAddress() {
    const address = location.hash.slice(1);
    for (const [index, record] of records.entries()) {
      const id = record.dataset.project;
      if (address === record.id) return show(index, "summary");
      if (address === `chain-${id}`) return show(index, "chain");
      if (address.startsWith(`read-${id}--`))
        return show(index, "chain", address.slice(id.length + 7));
    }
    if (!address || address === "explorer") return show(defaultIndex, "chain", "k1");
  }

  explorer.classList.add("kx-ready");
  if (!selectFromAddress()) show(defaultIndex, "chain", "k1");
  if (location.hash.startsWith("#read-")) explorer.scrollIntoView();
  window.addEventListener("hashchange", selectFromAddress);
})();
