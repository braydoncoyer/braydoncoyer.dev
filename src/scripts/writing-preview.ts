const lists = [...document.querySelectorAll<HTMLElement>("[data-preview-list]")];
const cardEl = document.querySelector<HTMLElement>("[data-writing-card]");
const cardImgEl = cardEl?.querySelector("img");
if (!lists.length || !cardEl || !cardImgEl) throw new Error("preview");
const card = cardEl;
const cardImg = cardImgEl;
const spaceEl = card.querySelector<HTMLElement>("[data-preview-space]");
const pillEl = card.querySelector<HTMLElement>("[data-preview-pill]");
const pillLabelEl = card.querySelector<HTMLElement>("[data-preview-pill-label]");

const hoverMq = matchMedia("(hover: hover) and (pointer: fine)");
const reduceMq = matchMedia("(prefers-reduced-motion: reduce)");
const loaded = new Set<string>();

const SHOW_MS = 60;
const HIDE_MS = 80;
const EXIT_MS = 150;
const STIFF = 170;
const MASS = 0.7;
const DAMP = 2 * Math.sqrt(STIFF * MASS);

let mode: "idle" | "follow" | "anchor" = "idle";
let expanded: HTMLElement | null = null;
let active: HTMLElement | null = null;
let inside = false;
let raf = 0;
let showTimer = 0;
let hideTimer = 0;
let lastT = 0;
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

function previewOf(row: HTMLElement) {
  const kind = row.dataset.previewKind || (row.dataset.previewSrc ? "image" : "");
  if (!kind) return null;
  if (kind !== "audio" && (!row.dataset.previewSrc || !row.dataset.previewSrcset)) return null;
  return {
    kind,
    src: row.dataset.previewSrc || "",
    srcset: row.dataset.previewSrcset || "",
    icon: row.dataset.previewIcon || "",
    label: row.dataset.previewLabel || "",
    title: row.dataset.previewTitle || "",
    date: row.dataset.previewDate || "",
    venue: row.dataset.previewVenue || "",
  };
}

function preload(row: HTMLElement) {
  const image = previewOf(row);
  if (!image?.src || loaded.has(image.src)) return;
  loaded.add(image.src);
  const probe = new Image();
  probe.srcset = image.srcset;
  probe.src = image.src;
}

function setCardImage(row: HTMLElement) {
  const preview = previewOf(row);
  if (!preview) return false;
  if (preview.kind === "audio") {
    card.dataset.previewFace = "space";
    cardImg.removeAttribute("src");
    cardImg.removeAttribute("srcset");
    if (spaceEl) {
      spaceEl.hidden = false;
      const venue = spaceEl.querySelector("[data-preview-space-venue]");
      const date = spaceEl.querySelector("[data-preview-space-date]");
      const title = spaceEl.querySelector("[data-preview-space-title]");
      if (venue) venue.textContent = preview.venue;
      if (date) date.textContent = preview.date;
      if (title) title.textContent = preview.title;
    }
  } else {
    card.dataset.previewFace = "image";
    if (spaceEl) spaceEl.hidden = true;
    if (cardImg.src !== preview.src) {
      cardImg.srcset = preview.srcset;
      cardImg.src = preview.src;
      cardImg.sizes = "240px";
    }
  }
  if (pillEl && pillLabelEl) {
    if (preview.label) {
      pillEl.hidden = false;
      pillLabelEl.textContent = preview.label;
      card.dataset.previewIcon = preview.icon;
    } else {
      pillEl.hidden = true;
      delete card.dataset.previewIcon;
    }
  }
  return true;
}

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

function place(nx: number, ny: number) {
  tx = clamp(nx, 8, innerWidth - 240 - 8);
  ty = clamp(ny, 8, innerHeight - 135 - 8);
}

function paint() {
  card.style.transform = reduceMq.matches
    ? `translate(${tx}px, ${ty}px)`
    : `translate(${x}px, ${y}px) rotate(${rot}deg) scale(${scale})`;
}

function tick(now: number) {
  const dt = Math.min(0.032, (now - (lastT || now - 16)) / 1000);
  lastT = now;
  const steps = Math.max(1, Math.ceil(dt / 0.004));
  const step = dt / steps;
  for (let i = 0; i < steps; i++) {
    vx += ((STIFF * (tx - x) - DAMP * vx) / MASS) * step;
    vy += ((STIFF * (ty - y) - DAMP * vy) / MASS) * step;
    x += vx * step;
    y += vy * step;
  }
  const goal = clamp(vx * 0.0065, -6, 6);
  rot += (goal - rot) * (1 - Math.exp(-dt * 12));
  const t = Math.min(1, (now - scaleFrom) / 200);
  scale = shown ? 0.9 + 0.1 * (1 - (1 - t) ** 3) : 0.9;
  paint();
  raf = requestAnimationFrame(tick);
}

function clearTimers() {
  clearTimeout(showTimer);
  clearTimeout(hideTimer);
  showTimer = 0;
  hideTimer = 0;
}

function showCard(row: HTMLElement, next: "follow" | "anchor") {
  if (!setCardImage(row)) return;
  const appearing = !shown;
  mode = next;
  active = row;
  shown = true;
  card.hidden = false;
  card.style.transitionDuration = "";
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
    lastT = 0;
    return;
  }
  if (appearing) {
    x = tx;
    y = ty;
    vx = 0;
    vy = 0;
    rot = 0;
    scale = 0.9;
    scaleFrom = performance.now();
    lastT = 0;
  }
  paint();
  if (!raf) raf = requestAnimationFrame(tick);
}

function hideCard() {
  clearTimers();
  mode = "idle";
  active = null;
  shown = false;
  card.dataset.open = "false";
  card.style.transitionDuration = `${EXIT_MS}ms`;
  rot = 0;
  cancelAnimationFrame(raf);
  raf = 0;
  lastT = 0;
  paint();
  window.setTimeout(() => {
    if (!shown) card.hidden = true;
  }, EXIT_MS);
}

function follow(clientX: number, clientY: number) {
  if (reduceMq.matches && shown) return;
  place(clientX + 28, clientY - 16);
}

function anchor(row: HTMLElement) {
  const box = row.getBoundingClientRect();
  place(box.right + 28, box.top + box.height / 2 - 67);
}

function rowFrom(node: EventTarget | null) {
  return node instanceof Element ? node.closest<HTMLElement>("[data-preview-row]") : null;
}

function scheduleShow(row: HTMLElement) {
  clearTimeout(hideTimer);
  hideTimer = 0;
  if (shown && mode === "follow") {
    setCardImage(row);
    active = row;
    return;
  }
  if (showTimer && active === row) return;
  active = row;
  clearTimeout(showTimer);
  showTimer = window.setTimeout(() => {
    showTimer = 0;
    if (inside && active === row) showCard(row, "follow");
  }, SHOW_MS);
}

function scheduleHide(force = false) {
  clearTimeout(showTimer);
  showTimer = 0;
  if (!shown && mode !== "follow") return;
  clearTimeout(hideTimer);
  hideTimer = window.setTimeout(() => {
    hideTimer = 0;
    if (!inside || force) hideCard();
  }, HIDE_MS);
}

function collapse() {
  if (!expanded) return;
  const panel = document.getElementById(expanded.getAttribute("aria-controls") || "");
  expanded.ariaExpanded = "false";
  expanded.closest("li")?.classList.remove("is-preview");
  if (panel) panel.hidden = true;
  expanded = null;
}

function expand(row: HTMLElement) {
  const preview = previewOf(row);
  const panel = document.getElementById(row.getAttribute("aria-controls") || "");
  if (!preview || !panel) return false;
  const img = panel.querySelector("img");
  if (preview.kind !== "audio" && !img) return false;
  collapse();
  if (img && preview.src) {
    img.srcset = preview.srcset;
    img.src = preview.src;
  }
  panel.hidden = false;
  row.ariaExpanded = "true";
  row.closest("li")?.classList.add("is-preview");
  expanded = row;
  return true;
}

for (const list of lists) {
  list.addEventListener("pointermove", (event) => {
    if (!hoverMode() || event.pointerType !== "mouse") return;
    inside = true;
    const row = rowFrom(event.target);
    if (row && previewOf(row)) {
      preload(row);
      scheduleShow(row);
    } else if (row) {
      scheduleHide(true);
    } else if (shown || showTimer) {
      clearTimeout(hideTimer);
      hideTimer = 0;
    }
    if (mode === "follow" || showTimer) follow(event.clientX, event.clientY);
  });

  list.addEventListener("pointerleave", (event) => {
    if (!hoverMode() || event.pointerType !== "mouse") return;
    inside = false;
    scheduleHide();
  });

  for (const row of list.querySelectorAll<HTMLElement>("[data-preview-row]")) {
    row.addEventListener("focus", () => {
      if (!hoverMode() || !row.matches(":focus-visible")) return;
      clearTimers();
      preload(row);
      anchor(row);
      showCard(row, "anchor");
    });
    row.addEventListener("click", (event) => {
      if (hoverMode()) return;
      if (!previewOf(row)) {
        collapse();
        return;
      }
      if (expanded === row) return;
      event.preventDefault();
      expand(row);
    });
  }

  list.addEventListener("focusout", (event) => {
    const next = event.relatedTarget;
    if (next instanceof Node && lists.some((item) => item.contains(next))) return;
    if (mode === "anchor") hideCard();
  });
}

addEventListener("keydown", (event) => {
  if (event.key === "Escape" && (mode !== "idle" || showTimer)) hideCard();
});

addEventListener(
  "scroll",
  () => {
    if (mode === "anchor" && active?.matches(":focus-visible")) anchor(active);
    else if (mode !== "idle" || showTimer) hideCard();
  },
  { passive: true },
);

hoverMq.addEventListener("change", () => {
  hideCard();
  collapse();
});
