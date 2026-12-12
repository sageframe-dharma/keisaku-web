(() => {
  const explorer = document.getElementById("explorer");
  if (!explorer) return;

  const menu = explorer.querySelector(".kx-index-links");
  const choice = explorer.querySelector("select");
  const links = Array.from(menu.querySelectorAll(".kx-project"));
  const records = links.map((link) => document.getElementById(link.hash.slice(1)));

  if (!links.length || records.some((record) => !record)) return;

  menu.setAttribute("role", "tablist");
  menu.setAttribute("aria-orientation", "vertical");

  function show(index) {
    links.forEach((link, i) => {
      const active = i === index;
      link.setAttribute("aria-selected", String(active));
      link.tabIndex = active ? 0 : -1;
      records[i].hidden = !active;
    });
    choice.value = records[index].id;
  }

  function select(index) {
    show(index);
    // Some browsers restrict history changes on local files.
    try {
      history.replaceState(history.state, "", links[index].hash);
    } catch {
      // Selection also works when the browser keeps the original URL.
    }
  }

  links.forEach((link, i) => {
    link.setAttribute("role", "tab");
    link.setAttribute("aria-controls", records[i].id);
    records[i].setAttribute("role", "tabpanel");
    records[i].setAttribute("aria-labelledby", link.id);
    records[i].tabIndex = 0;

    link.addEventListener("click", (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      select(i);
    });

    link.addEventListener("keydown", (event) => {
      let index = i;
      switch (event.key) {
        case "ArrowDown":
          index = (i + 1) % links.length;
          break;
        case "ArrowUp":
          index = (i - 1 + links.length) % links.length;
          break;
        case "Home":
          index = 0;
          break;
        case "End":
          index = links.length - 1;
          break;
        case " ":
          break;
        default:
          return;
      }
      event.preventDefault();
      select(index);
      links[index].focus();
    });
  });

  choice.addEventListener("change", () => select(choice.selectedIndex));

  function selectFromAddress() {
    const index = links.findIndex((link) => link.hash === location.hash);
    if (index !== -1) show(index);
  }

  show(0);
  selectFromAddress();
  explorer.classList.add("kx-ready");
  window.addEventListener("hashchange", selectFromAddress);
})();
