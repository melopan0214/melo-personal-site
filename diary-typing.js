"use strict";

function startDiaryTyping(root, locale) {
  const button = root.querySelector("[data-diary-show]");
  const motion = matchMedia("(prefers-reduced-motion: reduce), (forced-colors: active)");
  const paragraphs = [...root.querySelectorAll("#diary-paragraphs p")]
    .filter((paragraph) => paragraph.textContent.length > 0);
  button.hidden = false;
  if (motion.matches || paragraphs.length === 0) {
    button.setAttribute("aria-disabled", "true");
    return;
  }

  const segmenter = typeof Intl.Segmenter === "function"
    ? new Intl.Segmenter(locale, { granularity: "grapheme" })
    : null;
  const rows = paragraphs.map((paragraph) => {
    const fullText = paragraph.textContent;
    const characters = segmenter
      ? Array.from(segmenter.segment(fullText), (item) => item.segment)
      : Array.from(fullText);
    const source = document.createElement("span");
    source.className = "diary-typing-source";
    source.textContent = fullText;

    // Keep one complete copy for assistive tech and reserve the final line wraps.
    const visual = document.createElement("span");
    visual.setAttribute("aria-hidden", "true");
    const typed = document.createTextNode("");
    const tail = document.createElement("span");
    tail.className = "diary-typing-tail";
    tail.textContent = fullText;
    visual.append(typed, tail);
    paragraph.replaceChildren(source, visual);
    return { paragraph, fullText, characters, typed, tail };
  });

  const listeners = new AbortController();
  const caret = document.createElement("span");
  caret.className = "diary-typing-caret";
  let rowIndex = 0;
  let characterIndex = 0;
  let timer;

  function stop() {
    clearTimeout(timer);
    listeners.abort();
  }

  function showFull() {
    stop();
    for (const row of rows) row.paragraph.textContent = row.fullText;
    button.setAttribute("aria-disabled", "true");
  }

  function typeCharacter() {
    const row = rows[rowIndex];
    const character = row.characters[characterIndex];
    row.typed.appendData(character);
    row.tail.firstChild.deleteData(0, character.length);
    characterIndex += 1;

    if (characterIndex === row.characters.length) {
      rowIndex += 1;
      characterIndex = 0;
      if (rowIndex === rows.length) {
        showFull();
        return;
      }
      timer = setTimeout(() => {
        rows[rowIndex].tail.before(caret);
        typeCharacter();
      }, 250);
      return;
    }
    timer = setTimeout(typeCharacter, /[。？！….!?]/u.test(character) ? 155 : 34);
  }

  button.addEventListener("click", showFull, { signal: listeners.signal });
  motion.addEventListener("change", () => {
    if (motion.matches) showFull();
  }, { signal: listeners.signal });
  rows[0].tail.before(caret);
  timer = setTimeout(typeCharacter, 120);
  return stop;
}
