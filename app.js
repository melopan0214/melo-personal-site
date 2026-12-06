"use strict";

const copy = {
  ja: {
    title: "めろの個人サイト",
    album: "思い出のアルバム",
    backAlbum: "アルバムに戻る",
    backHome: "目次に戻る",
    empty: "ここにはまだ何もありません。",
    sample: "サンプル",
    skip: "本文へ",
    language: "表示言語",
    diary: "日記",
    diaryOpenCard: (number) => `日記カード ${number} をめくる`,
    diaryReadEntry: (date) => `${date}の日記を読む`,
    diaryInstructions: "カードをめくって、日付をもう一度押すと日記が読めます。",
    backToCards: "日記カードに戻る",
    showFullDiary: "全文を表示",
    message: "伝えたいこと",
    making: "このサイトの作り方"
  },
  zh: {
    title: "melo的个人网页",
    welcomeFirst: "感谢你",
    welcomeSecond: "来看我的网页。",
    scroll: "向下滑动",
    choose: "想从哪里读起？",
    album: "回忆相册",
    backAlbum: "返回相册",
    backHome: "返回目录",
    empty: "这里还没有内容。",
    sample: "示例",
    skip: "跳到正文",
    language: "显示语言",
    diary: "我的日记",
    diaryOpenCard: (number) => `翻开日记卡牌 ${number}`,
    diaryReadEntry: (date) => `阅读${date}的日记`,
    diaryInstructions: "点一下翻牌，再点日期读日记。",
    backToCards: "返回日记卡牌",
    showFullDiary: "显示全文",
    message: "想说的话",
    making: "这个网站是怎么做的"
  }
};

const app = document.querySelector("#app");
const { page, memory: slug } = document.body.dataset;
const memory = scrapbook.memories.find((story) => story.slug === slug);
const base = new URL(".", document.querySelector('script[src$="app.js"]').src);
const sections = ["diary", "message"];
const originalHomeCopy = Array.from(document.querySelectorAll("[data-home-copy]"), (node) => ({
  node,
  text: node.textContent
}));
const languageKey = "letter-scrapbook-language";
const params = new URLSearchParams(location.search);
const requestedLanguage = params.get("lang");
const requestedTopic = params.get("topic");
const diaryEntry = diaryEntries.find((entry) => entry.id === params.get("day"));
const normalizedTopic = requestedTopic === "reflection" ? "diary" : requestedTopic;
const availableTopics = page === "album" ? [...sections, "making"] : sections;
const topic = availableTopics.includes(normalizedTopic) ? normalizedTopic : "";
const coverCollection = page === "diary" || (page === "album" && Boolean(topic));
let language = requestedLanguage === "ja" || requestedLanguage === "zh"
  ? requestedLanguage
  : getSavedLanguage();
let stopDiaryTyping;

function getSavedLanguage() {
  try {
    return localStorage.getItem(languageKey) === "zh" ? "zh" : "ja";
  } catch {
    return "ja";
  }
}

function escapeHtml(value) {
  const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return String(value).replace(/[&<>"']/g, (character) => entities[character]);
}

function pageUrl(path, hash = "", filter = "") {
  const file = base.protocol === "file:" ? "index.html" : "";
  const url = new URL(path + file, base);
  url.searchParams.set("lang", language);
  if (filter) url.searchParams.set("topic", filter);
  url.hash = hash;
  return url.href;
}

function route(path, hash, filter) {
  return escapeHtml(pageUrl(path, hash, filter));
}

function dateLine(date) {
  if (!date) return "";
  return `<time datetime="${escapeHtml(date)}">${escapeHtml(date.replaceAll("-", "."))}</time>`;
}

function paragraphs(lines) {
  return lines.map((line) => {
    if (Array.isArray(line)) {
      const [speaker, dialogue] = line;
      return `<p><strong>${escapeHtml(speaker)}</strong>${escapeHtml(dialogue)}</p>`;
    }
    return `<p>${escapeHtml(line)}</p>`;
  }).join("");
}

function photoFrame(story) {
  if (story.photo) {
    const src = escapeHtml(new URL(story.photo.src, base).href);
    const alt = escapeHtml(story.photo.alt[language] ?? "");
    return `<div class="photo-frame ${story.shape}"><img src="${src}" alt="${alt}"></div>`;
  }
  return `<div class="photo-frame ${story.shape}" aria-hidden="true">
    <span class="photo-mat motif-${story.slug}"></span>
  </div>`;
}

function header(t) {
  return `<a class="skip" href="#main">${t.skip}</a>
    <header class="topbar">
      <nav class="languages" aria-label="${t.language}">
        <button type="button" data-language="ja" lang="ja" aria-pressed="${language === "ja"}">日本語</button>
        <button type="button" data-language="zh" lang="zh-Hans" aria-pressed="${language === "zh"}">中文</button>
      </nav>
    </header>`;
}

function album(t) {
  const stories = topic
    ? scrapbook.memories.filter((story) => story[language][topic]?.length)
    : scrapbook.memories;
  const cards = stories.map((story) => `
    <li id="${story.slug}">
      <a class="memory-card" href="${route(`memories/${story.slug}/`, topic, topic)}">
        ${photoFrame(story)}
        <div class="card-caption">
          <h2>${escapeHtml(story[language].title)}</h2>
          ${dateLine(story.date)}
        </div>
      </a>
    </li>`).join("");
  return `<main id="main" tabindex="-1" class="album">
    <div class="inner-heading">
      <a class="text-link" href="${route("", "choices")}">${t.backHome}</a>
      <h1>${topic ? t[topic] : t.album}</h1>
      <span class="sample">${t.sample}</span>
    </div>
    ${cards ? `<ul class="album-grid">${cards}</ul>` : `<p class="album-empty">${t.empty}</p>`}
  </main>`;
}

function readingPage(t, heading, words) {
  return `<main id="main" tabindex="-1" class="entry site-reading ${coverCollection ? "cover-reading" : ""}">
    <div class="inner-heading">
      <a class="text-link" href="${route("", "choices")}">${t.backHome}</a>
      <h1>${heading}</h1>
    </div>
    <div class="entry-copy">
      <div class="entry-section">${words.length ? paragraphs(words) : `<p>${t.empty}</p>`}</div>
    </div>
  </main>`;
}

function diarySubtitle(parts) {
  return parts.map((part) => `<span>${escapeHtml(part)}</span>`).join(" ");
}

function diaryDeck(t) {
  const back = escapeHtml(new URL("assets/diary-card-back.png", base).href);
  const cards = diaryEntries.map((entry, index) => {
    const cardId = `card-${entry.id}`;
    const faceUp = location.hash === `#${cardId}`;
    const subtitle = entry.subtitle[language];
    const entryUrl = new URL(pageUrl("diary/"));
    entryUrl.searchParams.set("day", entry.id);
    return `<li id="${cardId}">
      <div class="diary-card" data-face-up="${faceUp}">
        <span class="diary-card-turn" aria-hidden="true">
          <span class="diary-card-face diary-card-back"><img src="${back}" alt="" draggable="false"></span>
          <span class="diary-card-face diary-card-front">
            <span>${entry.date}</span>
            <span class="diary-subtitle">${diarySubtitle(subtitle)}</span>
          </span>
        </span>
        <button class="diary-card-hit" type="button" data-diary-card aria-label="${t.diaryOpenCard(index + 1)}" ${faceUp ? "hidden" : ""}></button>
        <a class="diary-card-hit" href="${escapeHtml(entryUrl.href)}" aria-label="${t.diaryReadEntry(entry.date)} · ${escapeHtml(subtitle.join(" "))}" ${faceUp ? "" : "hidden"}></a>
      </div>
    </li>`;
  }).join("");
  return `<main id="main" tabindex="-1" class="album diary-deck">
    <div class="inner-heading">
      <a class="text-link" href="${route("", "choices")}">${t.backHome}</a>
      <h1 data-diary-title>${t.diary}</h1>
      <p class="diary-instructions">${t.diaryInstructions}</p>
    </div>
    <ul class="diary-card-grid">${cards}</ul>
  </main>`;
}

function diaryEntryPage(t) {
  const entry = diaryEntry;
  const back = route("album/", entry ? `card-${entry.id}` : "", "diary");
  return `<main id="main" tabindex="-1" class="entry cover-reading diary-reading">
    <article>
      <div class="inner-heading">
        <a class="text-link" href="${back}">${t.backToCards}</a>
        <h1 data-diary-title>${entry ? entry.date : t.diary}</h1>
        ${entry ? `<p class="diary-subtitle">${diarySubtitle(entry.subtitle[language])}</p>` : ""}
      </div>
      <div class="entry-copy">
        ${entry ? `<div class="diary-typing-controls">
          <button type="button" data-diary-show aria-controls="diary-paragraphs" hidden>${t.showFullDiary}</button>
        </div>` : ""}
        <div class="entry-section" id="diary-paragraphs">${entry ? paragraphs(entry[language]) : `<p>${t.empty}</p>`}</div>
      </div>
    </article>
  </main>`;
}

function collectionPage(t) {
  if (topic === "diary") return diaryDeck(t);
  if (topic === "message" || topic === "making") {
    return readingPage(t, t[topic], siteWriting[topic][language]);
  }
  return album(t);
}

function memoryPage(t) {
  const story = memory[language];
  const albumLink = route("album/", memory.slug, topic);
  const visibleSections = topic && story[topic]?.length ? [topic] : sections;
  const storySections = visibleSections
    .filter((section) => story[section]?.length)
    .map((section) => `<section class="entry-section" aria-labelledby="${section}">
      <h2 id="${section}" tabindex="-1">${t[section]}</h2>${paragraphs(story[section])}
    </section>`).join("");
  return `<main id="main" tabindex="-1" class="entry">
    <article>
      <div class="inner-heading">
        <a class="text-link" href="${albumLink}">${t.backAlbum}</a>
        <h1>${escapeHtml(story.title)}</h1>
        <div class="entry-meta"><span class="sample">${t.sample}</span>${dateLine(memory.date)}</div>
      </div>
      ${photoFrame(memory)}
      <div class="entry-copy">
        ${storySections}
        <a class="action" href="${albumLink}">${t.backAlbum}</a>
      </div>
    </article>
  </main>`;
}

function render() {
  stopDiaryTyping?.();
  const t = copy[language];
  const title = page === "diary"
    ? diaryEntry?.date || t.diary
    : memory ? memory[language].title : page === "album" ? t[topic] || t.album : t.title;
  document.documentElement.lang = language === "zh" ? "zh-Hans" : "ja";
  document.body.classList.toggle("cover-collection", coverCollection);
  document.title = title === t.title ? title : `${title} · ${t.title}`;
  if (page === "home") {
    app.innerHTML = header(t);
    for (const { node, text } of originalHomeCopy) {
      node.textContent = language === "ja" ? text : t[node.dataset.homeCopy];
    }
    for (const link of document.querySelectorAll(".choice-link")) {
      link.href = pageUrl("album/", "", link.dataset.topic);
    }
  } else {
    const content = page === "diary" ? diaryEntryPage(t) : memory ? memoryPage(t) : collectionPage(t);
    app.innerHTML = header(t) + content;
    const heading = app.querySelector("[data-diary-title]");
    if (heading && document.fonts) {
      const { fontWeight, fontSize, fontFamily } = getComputedStyle(heading);
      const font = `${fontWeight} ${fontSize} ${fontFamily}`;
      if (!document.fonts.check(font, heading.textContent)) {
        // Keep the heading's space while its local pixel font loads, avoiding a fallback flash.
        heading.dataset.fontPending = "";
        const reveal = () => { delete heading.dataset.fontPending; };
        document.fonts.load(font, heading.textContent).then(reveal, reveal);
      }
    }
    if (page === "diary" && diaryEntry) stopDiaryTyping = startDiaryTyping(app, language);
  }
  const companionSlot = document.querySelector(page === "home" ? ".welcome-cover" : "#main .inner-heading");
  placeOilCompanion(companionSlot, page === "diary" && diaryEntry?.id === "11-26");
}

function switchLanguage(button) {
  if (button.dataset.language === language) return;
  const scrollPosition = window.scrollY;
  language = button.dataset.language;
  try {
    localStorage.setItem(languageKey, language);
  } catch {
    // The URL still carries the selected language when browser storage is unavailable.
  }
  const url = new URL(location.href);
  url.searchParams.set("lang", language);
  if (url.protocol === "file:") {
    // Browsers allow fragment changes, but restrict history rewrites of file URL queries.
    location.replace(url.href);
    return;
  }
  history.replaceState(history.state, "", url);
  render();
  app.querySelector(`[data-language="${language}"]`).focus({ preventScroll: true });
  window.scrollTo(0, scrollPosition);
}

app.addEventListener("click", (event) => {
  const button = event.target.closest("[data-language]");
  if (button) switchLanguage(button);
  const trigger = event.target.closest("[data-diary-card]");
  if (!trigger) return;
  const card = trigger.closest("[data-face-up]");
  const entryLink = card.querySelector("a");
  card.dataset.faceUp = "true";
  trigger.hidden = true;
  entryLink.hidden = false;
  entryLink.focus({ preventScroll: true });
});

render();
if (page === "home" && location.hash === "#letter") {
  const url = new URL(location.href);
  url.hash = "choices";
  history.replaceState(history.state, "", url);
}
if (location.hash) {
  const anchorId = location.hash === "#reflection" && memory ? "diary" : location.hash.slice(1);
  const anchor = document.getElementById(anchorId);
  if (anchor) requestAnimationFrame(() => anchor.scrollIntoView());
}
