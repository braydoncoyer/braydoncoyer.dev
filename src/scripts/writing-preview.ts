const listEl = document.querySelector<HTMLElement>("[data-writing-list]");
const cardEl = document.querySelector<HTMLElement>("[data-writing-card]");
const cardImgEl = cardEl?.querySelector("img");
if (!listEl || !cardEl || !cardImgEl) throw new Error("writing preview markup missing");
const list = listEl;
const card = cardEl;
const cardImg = cardImgEl;

const hoverMq = matchMedia("(hover: hover) and (pointer: fine)");
const reduceMq = matchMedia("(prefers-reduced-motion: reduce)");
const rows = [...list.querySelectorAll<HTMLAnchorElement>("[data-writing-row]")];
const loaded = new Set<string>();

let mode: "idle" | "follow" | "anchor" = "idle";
let expanded: HTMLAnchorElement | null = null;
let raf = 0;
let x = 0;
let y = 0;
let vx = 0;
let vy = 0;
let tx = 0;
let ty = 0;
let rot = 0;
let scale = 0.9;
let scaleFrom = 0;
let shown = false;

function hoverMode() {
  return hoverMq.matches;
}

function previewOf(row: HTMLAnchorElement) {
  const src = row.dataset.previewSrc;
  const srcset = row.dataset.previewSrcset;
  if (!src || !srcset) return null;
  return { src, srcset };
}

function preload(row: HTMLAnchorElement) {
  const image = previewOf(row);
  if (!image || loaded.has(image.src)) return;
  loaded.add(image.src);
  const probe = new Image();
  probe.srcset = image.srcset;
  probe.src = image.src;
}

function setCardImage(row: HTMLAnchorElement) {
  const image = previewOf(row);
  if (!image) return false;
  cardImg.srcset = image.srcset;
  cardImg.src = image.src;
  cardImg.sizes = "240px";
  return true;
}

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

function place(nx: number, ny: number) {
  const w = 240;
  const h = 135;
  tx = clamp(nx, 8, innerWidth - w - 8);
  ty = clamp(ny, 8, innerHeight - h - 8);
}

function paint() {
  card.style.transform = reduceMq.matches
    ? `translate(${tx}px, ${ty}px)`
    : `translate(${x}px, ${y}px) rotate(${rot}deg) scale(${scale})`;
}

function tick(now: number) {
  vx += (tx - x) * 0.18;
  vy += (ty - y) * 0.18;
  vx *= 0.72;
  vy *= 0.72;
  x += vx;
  y += vy;
  const target = clamp(vx * 0.45, -6, 6);
  rot += (target - rot) * 0.22;
  const t = Math.min(1, (now - scaleFrom) / 200);
  scale = shown ? 0.9 + 0.1 * (1 - (1 - t) ** 3) : 0.9;
  paint();
  raf = requestAnimationFrame(tick);
}

function showCard(row: HTMLAnchorElement, next: "follow" | "anchor") {
  if (!setCardImage(row)) return;
  const appearing = !shown;
  mode = next;
  shown = true;
  card.hidden = false;
  requestAnimationFrame(() => {
    if (shown) card.dataset.open = "true";
  });
  if (reduceMq.matches || next === "anchor") {
    x = tx;
    y = ty;
    vx = 0;
    vy = 0;
    rot = 0;
    scale = 1;
    paint();
    cancelAnimationFrame(raf);
    raf = 0;
    return;
  }
  if (appearing) {
    scale = 0.9;
    scaleFrom = performance.now();
  }
  paint();
  if (!raf) raf = requestAnimationFrame(tick);
}

function hideCard() {
  mode = "idle";
  shown = false;
  card.dataset.open = "false";
  rot = 0;
  cancelAnimationFrame(raf);
  raf = 0;
  paint();
  window.setTimeout(() => {
    if (!shown) card.hidden = true;
  }, 200);
}

function follow(event: PointerEvent) {
  place(event.clientX + 28, event.clientY - 16);
  if (reduceMq.matches) {
    x = tx;
    y = ty;
    paint();
  }
}

function anchor(row: HTMLAnchorElement) {
  const box = row.getBoundingClientRect();
  place(box.right + 28, box.top + box.height / 2 - 67);
}

function collapse() {
  if (!expanded) return;
  const panel = document.getElementById(expanded.getAttribute("aria-controls") || "");
  expanded.ariaExpanded = "false";
  expanded.closest("li")?.classList.remove("is-preview");
  if (panel) panel.hidden = true;
  expanded = null;
}

function expand(row: HTMLAnchorElement) {
  const image = previewOf(row);
  const panel = document.getElementById(row.getAttribute("aria-controls") || "");
  const img = panel?.querySelector("img");
  if (!image || !panel || !img) return false;
  collapse();
  img.srcset = image.srcset;
  img.src = image.src;
  panel.hidden = false;
  row.ariaExpanded = "true";
  row.closest("li")?.classList.add("is-preview");
  expanded = row;
  return true;
}

for (const row of rows) {
  row.addEventListener("pointerenter", (event) => {
    if (!hoverMode() || event.pointerType !== "mouse") return;
    preload(row);
    follow(event);
    x = tx;
    y = ty;
    showCard(row, "follow");
  });
  row.addEventListener("pointermove", (event) => {
    if (!hoverMode() || mode !== "follow" || reduceMq.matches) return;
    follow(event);
  });
  row.addEventListener("focus", () => {
    if (!hoverMode()) return;
    preload(row);
    anchor(row);
    showCard(row, "anchor");
  });
  row.addEventListener("click", (event) => {
    if (hoverMode() || !previewOf(row)) return;
    if (expanded === row) return;
    event.preventDefault();
    expand(row);
  });
}

list.addEventListener("pointerleave", () => {
  if (mode === "follow") hideCard();
});

list.addEventListener("focusout", (event) => {
  const next = event.relatedTarget;
  if (next instanceof Node && list.contains(next)) return;
  if (mode === "anchor") hideCard();
});

addEventListener("keydown", (event) => {
  if (event.key === "Escape" && mode !== "idle") hideCard();
});

addEventListener(
  "scroll",
  () => {
    if (mode !== "idle") hideCard();
  },
  { passive: true },
);

hoverMq.addEventListener("change", () => {
  hideCard();
  collapse();
});
