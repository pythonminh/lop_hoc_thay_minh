/* Preserve original navigation DOM nodes and event handlers; collapse only presentation. */
(() => {
  "use strict";
  const top = document.querySelector(".top");
  const btn = document.getElementById("navMoreBtn");
  const menu = document.getElementById("navMore");
  if (!top || !btn || !menu) return;
  const compact = matchMedia("(max-width:760px), (max-width:900px) and (pointer:coarse)");
  const setOpen = (open, focus = false) => {
    const visible = compact.matches && open;
    menu.classList.toggle("open", visible);
    btn.setAttribute("aria-expanded", String(visible));
    if (focus && compact.matches) btn.focus();
  };
  top.dataset.compactNav = "";
  btn.addEventListener("click", () => setOpen(btn.getAttribute("aria-expanded") !== "true"));
  document.addEventListener("pointerdown", e => {
    if (!menu.contains(e.target) && !btn.contains(e.target)) setOpen(false);
  });
  menu.addEventListener("click", e => {
    if (e.target.closest("a,button")) setOpen(false);
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && btn.getAttribute("aria-expanded") === "true") {
      e.preventDefault(); setOpen(false, true);
    }
  });
  window.addEventListener("hashchange", () => setOpen(false));
  if (compact.addEventListener) compact.addEventListener("change", () => setOpen(false));
  else compact.addListener(() => setOpen(false));
})();
