"use strict";

{
  const choices = document.querySelector("#choices");
  const stage = choices.querySelector(".choice-stage");
  const feature = choices.querySelector(".choice-feature");
  const links = [...choices.querySelectorAll(".choice-link")];
  const staticChoices = matchMedia("(prefers-reduced-motion: reduce), (forced-colors: active), (max-height: 30rem)");
  const layers = links.map(() => {
    const layer = document.createElement("span");
    layer.className = "choice-layer";
    layer.setAttribute("aria-hidden", "true");
    feature.append(layer);
    return layer;
  });
  let frame = 0;

  function paint() {
    frame = 0;
    if (staticChoices.matches) return;

    const distance = Math.max(1, choices.offsetHeight - stage.offsetHeight);
    const progress = Math.min(1, Math.max(0, -choices.getBoundingClientRect().top / distance));
    const position = progress * (links.length - 1);
    const left = Math.min(links.length - 2, Math.floor(position));
    // Keep the title steady at the beginning and end of each handoff.
    const ramp = Math.min(1, Math.max(0, (position - left - 0.24) / 0.52));
    const blend = ramp * ramp * (3 - 2 * ramp);
    const active = left + Number(blend >= 0.5);

    layers.forEach((layer, index) => {
      const opacity = index === left ? 1 - blend : index === left + 1 ? blend : 0;
      const shift = index === left ? -0.9 * blend : 0.9 * (1 - blend);
      layer.style.setProperty("--layer-opacity", opacity);
      layer.style.setProperty("--layer-shift", `${shift}em`);
      links[index].classList.toggle("is-current", index === active);
    });
    if (feature.href !== links[active].href) feature.href = links[active].href;
    const label = layers[active].textContent;
    if (feature.getAttribute("aria-label") !== label) feature.setAttribute("aria-label", label);
  }

  function queuePaint() {
    if (!staticChoices.matches && !frame) frame = requestAnimationFrame(paint);
  }

  function refreshText() {
    links.forEach((link, index) => {
      layers[index].textContent = link.textContent.trim();
    });
    queuePaint();
  }

  function syncMode() {
    choices.classList.toggle("has-scroll-stage", !staticChoices.matches);
    feature.hidden = staticChoices.matches;
    if (staticChoices.matches) {
      cancelAnimationFrame(frame);
      frame = 0;
      return;
    }
    paint();
  }

  refreshText();
  syncMode();
  // Language changes update the existing links. Use those labels for the stage too.
  new MutationObserver(refreshText).observe(choices.querySelector(".choice-list"), {
    childList: true,
    subtree: true
  });
  staticChoices.addEventListener("change", syncMode);
  window.addEventListener("scroll", queuePaint, { passive: true });
  window.addEventListener("resize", queuePaint);
}
