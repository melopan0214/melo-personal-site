"use strict";

const oilCompanionAssets = new URL(".", document.currentScript.src);
let oilCompanion;

function placeOilCompanion(container, hasPopcorn) {
  if (!container) return;
  if (!oilCompanion) {
    const { width, height } = oilCompanionTimeline;
    oilCompanion = document.createElement("div");
    oilCompanion.className = "page-companion";
    oilCompanion.setAttribute("aria-hidden", "true");
    oilCompanion.innerHTML = `<img class="companion-poster" alt="" width="${width}" height="${height}">
      <canvas width="${width}" height="${height}"></canvas>
      <img class="companion-hearts" alt="" width="242" height="64">`;
    container.append(oilCompanion);
    mountOilCompanion(oilCompanion, oilCompanionTimeline, hasPopcorn);
  } else if (oilCompanion.parentElement !== container) {
    container.append(oilCompanion);
  }
}

function paintOilCompanion(context, atlas, timeline, gazeX, gazeY, popcornPoster) {
  const { width, height, gridWidth, gridHeight, iris } = timeline;
  const cellWidth = width / gridWidth;
  const cellHeight = height / gridHeight;
  const eyeTop = 19;

  context.clearRect(0, 0, width, height);
  context.imageSmoothingEnabled = false;
  if (popcornPoster) {
    context.drawImage(popcornPoster, 0, 0);
    // The upper part of the atlas has a clear eye area so the movable irises can go over it.
    const bodyTop = 157;
    context.drawImage(atlas, 0, 0, width, bodyTop, 0, 0, width, bodyTop);
  } else {
    context.drawImage(atlas, 0, 0, width, height, 0, 0, width, height);
  }
  for (const origin of [11, 19]) {
    context.save();
    context.beginPath();
    context.rect((origin - 0.5) * cellWidth, eyeTop * cellHeight, 4 * cellWidth, 3 * cellHeight);
    context.clip();
    for (const [row, pixels] of iris.entries()) {
      for (let column = 0; column < pixels.length; column++) {
        const shade = pixels[origin === 11 ? column : 2 - column];
        if (shade < 0) continue;
        const x = (origin + column + gazeX * 0.82) * cellWidth;
        const y = (eyeTop + row + gazeY * 0.6) * cellHeight;
        context.fillStyle = "#" + shade.toString(16).padStart(6, "0");
        context.fillRect(Math.round(x), Math.round(y),
          Math.round(x + cellWidth) - Math.round(x), Math.round(y + cellHeight) - Math.round(y));
      }
    }
    context.restore();
  }
}

function mountOilCompanion(element, timeline, hasPopcorn) {
  const poster = element.querySelector(".companion-poster");
  const hearts = element.querySelector(".companion-hearts");
  const canvas = element.querySelector("canvas");
  const painter = canvas.getContext("2d");
  poster.src = new URL(hasPopcorn ? "popcorn.png" : "poster.png", oilCompanionAssets).href;
  if (!painter) return;

  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const atlas = new Image();
  const smiles = new Image();
  const reactionDuration = 780;
  let scheduledFrame = 0;
  let pointer = null;
  let touchTimer;
  let reactionTimer;
  let heartAnimation;
  let lastPaint = "";

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const snapGaze = (value) => Math.round(clamp(value, -1, 1) * 4) / 4 || 0;
  const ready = (image) => image.complete && image.naturalWidth > 0;

  function update() {
    scheduledFrame = 0;
    if (reactionTimer && ready(smiles) && ready(poster)) {
      if (lastPaint !== "smile") {
        painter.clearRect(0, 0, canvas.width, canvas.height);
        painter.drawImage(poster, 0, 0);
        painter.drawImage(smiles, hasPopcorn ? 96 : 0, 0, 96, 36, 60, 117, 96, 36);
        element.dataset.pose = "smile";
        lastPaint = "smile";
      }
      return;
    }
    if (motion.matches || !ready(atlas) || (hasPopcorn && !ready(poster))) {
      delete element.dataset.pose;
      lastPaint = "";
      return;
    }
    const bounds = element.getBoundingClientRect();
    const eyeX = bounds.left + bounds.width / 2;
    const eyeY = bounds.top + bounds.height * 20.5 / timeline.gridHeight;
    const gazeX = pointer ? snapGaze((pointer.x - eyeX) / (bounds.width * 0.45)) : 0;
    const gazeY = pointer ? snapGaze((pointer.y - eyeY) / (bounds.height * 0.35)) : 0;
    const appearance = `${gazeX}:${gazeY}`;
    if (appearance !== lastPaint) {
      paintOilCompanion(painter, atlas, timeline, gazeX, gazeY, hasPopcorn ? poster : null);
      element.dataset.pose = appearance;
      lastPaint = appearance;
    }
  }

  function queue() {
    if (!scheduledFrame) scheduledFrame = requestAnimationFrame(update);
  }

  function resetPointer() {
    clearTimeout(touchTimer);
    pointer = null;
    queue();
  }

  function reactToClick(event) {
    if (event.button !== 0 || event.detail === 0 || (event.pointerType && event.pointerType !== "mouse")) return;
    clearTimeout(reactionTimer);
    heartAnimation?.cancel();
    pointer = { x: event.clientX, y: event.clientY };
    element.dataset.reaction = "";
    if (!motion.matches) {
      heartAnimation = hearts.animate([
        { opacity: 0, transform: "translateY(10%) scale(.85)" },
        { opacity: 1, transform: "translateY(0) scale(1)", offset: .19 },
        { opacity: 1, transform: "translateY(-10%) scale(1)", offset: .65 },
        { opacity: 0, transform: "translateY(-22%) scale(1)" }
      ], { duration: reactionDuration, easing: "ease-out", fill: "forwards" });
    }
    reactionTimer = setTimeout(() => {
      reactionTimer = undefined;
      delete element.dataset.reaction;
      heartAnimation?.cancel();
      queue();
    }, reactionDuration);
    queue();
  }

  for (const image of [poster, atlas, smiles]) {
    image.addEventListener("load", queue, { once: true });
  }
  hearts.src = new URL("hearts.png", oilCompanionAssets).href;
  smiles.src = new URL("smile.png", oilCompanionAssets).href;
  atlas.src = new URL("companion-atlas.png", oilCompanionAssets).href;
  window.addEventListener("scroll", queue, { passive: true });
  window.addEventListener("resize", queue, { passive: true });
  motion.addEventListener("change", () => {
    heartAnimation?.cancel();
    resetPointer();
  });
  window.addEventListener("blur", resetPointer);
  window.addEventListener("click", reactToClick);
  document.documentElement.addEventListener("pointerleave", resetPointer);
  window.addEventListener("pointermove", (event) => {
    if (motion.matches || event.pointerType === "touch") return;
    clearTimeout(touchTimer);
    pointer = { x: event.clientX, y: event.clientY };
    queue();
  }, { passive: true });
  window.addEventListener("pointerup", (event) => {
    if (motion.matches || event.pointerType !== "touch") return;
    const bounds = element.getBoundingClientRect();
    if (event.clientX < bounds.left - 30 || event.clientX > bounds.right + 30
      || event.clientY < bounds.top - 30 || event.clientY > bounds.bottom + 30) return;
    clearTimeout(touchTimer);
    pointer = { x: event.clientX, y: event.clientY };
    queue();
    touchTimer = setTimeout(resetPointer, 820);
  }, { passive: true });
}

