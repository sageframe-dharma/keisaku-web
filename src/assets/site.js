const dialog = document.querySelector("#image-dialog");
if (dialog && typeof dialog.showModal === "function") {
  const image = dialog.querySelector("img");
  const title = dialog.querySelector("h2");
  const scroller = dialog.querySelector(".image-scroll");
  for (const link of document.querySelectorAll(".image-open")) {
    link.addEventListener("click", (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const thumbnail = link.querySelector("img");
      image.src = link.href;
      image.alt = thumbnail.alt;
      title.textContent = link.closest("figure").querySelector("h3").textContent;
      dialog.showModal();
      scroller.scrollTo(0, 0);
    });
  }
  dialog.querySelector("button").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) {
      const box = dialog.getBoundingClientRect();
      if (
        event.clientX < box.left ||
        event.clientX > box.right ||
        event.clientY < box.top ||
        event.clientY > box.bottom
      )
        dialog.close();
    }
  });
}
