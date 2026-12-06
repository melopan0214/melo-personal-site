"use strict";

if (document.body.matches('[data-page="home"], .cover-collection')) {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (context) {
    canvas.className = "starfield";
    canvas.setAttribute("aria-hidden", "true");
    document.body.prepend(canvas);
    document.body.classList.add("has-starfield");
    startStarfield(canvas, context);
  }
}

function startStarfield(canvas, context) {
  const turn = Math.PI * 2;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const textAreas = [
    ".welcome-title span", ".choices-heading", ".choice-layer",
    ".choices:not(.has-scroll-stage) .choice-title",
    ".inner-heading h1", ".inner-heading p", ".inner-heading time",
    ".entry-copy p", ".entry-copy h2"
  ].join(", ");
  const solidAreas = [
    ".scroll-cue", ".has-scroll-stage .choice-link", ".languages", ".inner-heading .text-link",
    ".inner-heading .sample", ".diary-typing-controls button", ".diary-card",
    ".page-companion", ".companion-hearts"
  ].join(", ");
  const boldPixelText = [
    ".welcome-title span", ".choices-heading", ".choice-layer", ".choice-title",
    ".inner-heading h1", ".entry-copy h2", ".languages button", ".inner-heading .text-link",
    ".diary-typing-controls button", '.diary-card[data-face-up="true"] .diary-card-front > span:first-child'
  ].join(", ");
  const range = document.createRange();
  let width = 0;
  let height = 0;
  let scale = 1;
  let stars = [];
  let frame = 0;
  let angle = 0;
  let stationaryAngle = 0;
  let pointer = null;
  let glowingText = null;

  function resize(nextWidth, nextHeight, nextScale) {
    width = nextWidth;
    height = nextHeight;
    scale = nextScale;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    context.setTransform(scale, 0, 0, scale, 0, 0);

    // Give each grid cell one star, with a repeatable offset, size and starting angle.
    let seed = 7053;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const columns = Math.max(4, Math.round(width / 88));
    const rows = Math.max(3, Math.round(height / 83));
    stars = [];
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        stars.push({
          x: (column + .16 + random() * .68) * width / columns,
          y: (row + .16 + random() * .68) * height / rows,
          radius: (2.1 + random() ** 2 * 5.9) * 1.3,
          opacity: .48 + random() * .42,
          tilt: random() * turn,
          dim: 0
        });
      }
    }
  }

  function measureContent() {
    const rectangles = [...document.querySelectorAll(solidAreas)].map((element) => element.getBoundingClientRect());
    let hoveredText = null;
    let hoverOpacity = 0;
    const selectors = pointer ? `${textAreas}, ${boldPixelText}` : textAreas;
    for (const element of document.querySelectorAll(selectors)) {
      const opacity = element.classList.contains("choice-layer") ? Number(getComputedStyle(element).opacity) : 1;
      if (opacity < .02) continue;
      range.selectNodeContents(element);
      const fullText = [...range.getClientRects()];
      if (element.matches(textAreas)) rectangles.push(...fullText);
      if (!pointer || opacity <= hoverOpacity || !element.matches(boldPixelText)) continue;
      if (fullText.some((rect) => rect.width && rect.height && pointer.x >= rect.left
        && pointer.x <= rect.right && pointer.y >= rect.top && pointer.y <= rect.bottom)) {
        hoveredText = element;
        hoverOpacity = opacity;
      }
    }
    if (hoveredText !== glowingText) {
      if (glowingText) glowingText.dataset.starGlow = "off";
      if (hoveredText) hoveredText.dataset.starGlow = "on";
      glowingText = hoveredText;
    }
    return rectangles.filter((rect) => rect.width && rect.height && rect.bottom > -42 && rect.top < height + 42);
  }

  function isNearContent(star, rect) {
    const x = Math.max(rect.left - star.x, 0, star.x - rect.right);
    const y = Math.max(rect.top - star.y, 0, star.y - rect.bottom);
    return Math.hypot(x, y) < 18 + star.tilt / turn * 13 + star.radius;
  }

  function draw() {
    frame = 0;
    const nextScale = Math.min(window.devicePixelRatio || 1, 2);
    if (width !== canvas.clientWidth || height !== canvas.clientHeight || scale !== nextScale) {
      resize(canvas.clientWidth, canvas.clientHeight, nextScale);
    }
    const scroller = document.scrollingElement;
    const distance = scroller.scrollHeight - scroller.clientHeight;
    const progress = distance > 0 ? Math.max(0, Math.min(1, window.scrollY / distance)) : 0;
    const target = reducedMotion.matches ? 0 : distance > 0 ? progress * turn : stationaryAngle;
    const difference = target - angle;
    const moving = !reducedMotion.matches && Math.abs(difference) > .002;
    angle = moving ? angle + difference * .18 : target;

    const reserved = measureContent();
    let dimming = false;
    context.clearRect(0, 0, width, height);
    context.fillStyle = "#fff";
    for (const star of stars) {
      const proximity = glowingText && pointer ? Math.max(0, 1 - Math.hypot(star.x - pointer.x, star.y - pointer.y) / 155) : 0;
      const targetDim = .64 * proximity * proximity * (3 - 2 * proximity);
      if (!reducedMotion.matches && Math.abs(targetDim - star.dim) > .002) {
        star.dim += (targetDim - star.dim) * .19;
        dimming = true;
      } else {
        star.dim = targetDim;
      }
      if (reserved.some((rect) => isNearContent(star, rect))) continue;

      context.globalAlpha = star.opacity * (1 - star.dim);
      context.beginPath();
      for (let point = 0; point < 10; point++) {
        const direction = star.tilt + angle + point * Math.PI / 5;
        const radius = point % 2 ? star.radius * .46 : star.radius;
        const x = star.x + Math.cos(direction) * radius;
        const y = star.y + Math.sin(direction) * radius;
        if (point === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      }
      context.closePath();
      context.fill();
    }
    if (moving || dimming) queue();
  }

  function queue() {
    if (!frame) frame = requestAnimationFrame(draw);
  }

  window.addEventListener("scroll", queue, { passive: true });
  window.addEventListener("resize", queue, { passive: true });
  window.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse") return;
    pointer = { x: event.clientX, y: event.clientY };
    queue();
  }, { passive: true });
  function resetPointer() {
    pointer = null;
    queue();
  }
  document.documentElement.addEventListener("pointerleave", resetPointer);
  window.addEventListener("blur", resetPointer);
  window.addEventListener("click", queue);
  document.addEventListener("transitionend", (event) => {
    if (event.target.matches(".diary-card-turn")) queue();
  });
  window.addEventListener("wheel", (event) => {
    const scroller = document.scrollingElement;
    if (reducedMotion.matches || event.ctrlKey || scroller.scrollHeight > scroller.clientHeight) return;
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? height : 1;
    stationaryAngle += event.deltaY * unit * turn / 1600;
    queue();
  }, { passive: true });
  reducedMotion.addEventListener("change", queue);
  new ResizeObserver(queue).observe(document.body);
  new MutationObserver(queue).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  document.fonts?.addEventListener("loadingdone", queue);
  queue();
}
