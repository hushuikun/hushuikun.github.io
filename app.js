const list = document.querySelector("#timeline-list");
const filters = document.querySelector("#year-filters");
const count = document.querySelector("#entry-count");
const dialog = document.querySelector("#memory-dialog");
const dialogMedia = dialog.querySelector("#dialog-media");
const dialogImageWrap = dialog.querySelector(".dialog-image-wrap");
const dialogPrev = dialog.querySelector(".dialog-nav-prev");
const dialogNext = dialog.querySelector(".dialog-nav-next");
const dialogCurrent = dialog.querySelector("#dialog-current");
const dialogTotal = dialog.querySelector("#dialog-total");
const dialogDots = dialog.querySelector("#dialog-dots");
const dialogDate = dialog.querySelector(".dialog-date");
const dialogLocation = dialog.querySelector(".dialog-location");
const dialogTitle = dialog.querySelector("#dialog-title");
const dialogText = dialog.querySelector(".dialog-text");
const memories = Array.isArray(window.MEMORIES) ? window.MEMORIES : [];
const memoirList = document.querySelector("#memoir-list");
const memoirs = Array.isArray(window.MEMOIRS) ? window.MEMOIRS : [];
const tabs = [...document.querySelectorAll('[role="tab"]')];
const panels = tabs.map((tab) => document.getElementById(tab.getAttribute("aria-controls")));

const spotlight = document.querySelector("#spotlight");
const spotlightKicker = document.querySelector("#spotlight-kicker");
const spotlightCard = document.querySelector("#spotlight-card");
const spotlightDate = document.querySelector("#spotlight-date");
const spotlightText = document.querySelector("#spotlight-text");
const spotlightShuffle = document.querySelector("#spotlight-shuffle");

const searchInput = document.querySelector("#search-input");
const searchClear = document.querySelector("#search-clear");
const tagFilters = document.querySelector("#tag-filters");

const state = {
  year: "all",
  tag: "all",
  query: "",
  spotlightDate: null,
  lib: "memory",
};

const make = (tag, className, text) => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
};

const getDateParts = (date) => {
  const [year, month, day] = date.split("-");
  return { year, month, day };
};

const formatDate = (date) => {
  const parsed = new Date(`${date}T12:00:00`);
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(parsed);
};

const parseDate = (date) => new Date(`${date}T12:00:00`);

const daysAgo = (date) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const then = parseDate(date);
  then.setHours(0, 0, 0, 0);
  return Math.max(0, Math.round((today - then) / 86400000));
};

const tagsOf = (memory) => (Array.isArray(memory.tags) ? memory.tags : []);

const textLength = (memory) => (memory.text || "").replace(/\s/g, "").length;

const allTags = () => {
  const counts = new Map();
  memories.forEach((memory) => {
    tagsOf(memory).forEach((tag) => counts.set(tag, (counts.get(tag) || 0) + 1));
  });
  const pinnedLast = new Set(["游戏"]);
  return [...counts.entries()].sort((a, b) => {
    const pa = pinnedLast.has(a[0]) ? 1 : 0;
    const pb = pinnedLast.has(b[0]) ? 1 : 0;
    if (pa !== pb) return pa - pb;
    return b[1] - a[1] || a[0].localeCompare(b[0], "zh");
  });
};

function memoryImages(memory) {
  if (Array.isArray(memory.images) && memory.images.length) return memory.images;
  return memory.image ? [memory.image] : [];
}

let dialogImages = [];
let dialogIndex = 0;
let dialogScrollFrame = 0;
let dialogDrag = null;

function renderDialogDots() {
  dialogDots.replaceChildren();
  if (dialogImages.length <= 1) return;
  dialogImages.forEach((_, index) => {
    const dot = document.createElement("button");
    dot.type = "button";
    dot.className = "dialog-dot";
    dot.setAttribute("aria-label", `第 ${index + 1} 张图片`);
    dot.addEventListener("click", () => goToImage(index));
    dialogDots.append(dot);
  });
}

function updateDialogIndex(index) {
  const total = dialogImages.length;
  if (!total) return;
  dialogIndex = Math.max(0, Math.min(total - 1, index));
  dialogCurrent.textContent = String(dialogIndex + 1);
  dialogTotal.textContent = String(total);
  dialogPrev.disabled = dialogIndex === 0;
  dialogNext.disabled = dialogIndex === total - 1;
  [...dialogDots.querySelectorAll(".dialog-dot")].forEach((dot, i) => {
    const active = i === dialogIndex;
    dot.classList.toggle("is-active", active);
    dot.setAttribute("aria-current", String(active));
  });
}

function goToImage(index, behavior = "auto") {
  const total = dialogImages.length;
  if (!total) return;
  const target = Math.max(0, Math.min(total - 1, index));
  const width = dialogImageWrap.clientWidth;
  dialogImageWrap.scrollTo({ left: target * width, behavior });
  updateDialogIndex(target);
}

function syncDialogIndex() {
  if (dialogImages.length <= 1 || dialogScrollFrame) return;
  dialogScrollFrame = requestAnimationFrame(() => {
    dialogScrollFrame = 0;
    const width = dialogImageWrap.clientWidth;
    if (!width) return;
    updateDialogIndex(Math.round(dialogImageWrap.scrollLeft / width));
  });
}

function openMemory(memory, startIndex = 0) {
  const active = document.activeElement;
  dialogTrigger = active instanceof HTMLElement && active !== document.body ? active : null;
  const imgs = memoryImages(memory);
  const initialIndex = imgs.length ? Math.max(0, Math.min(imgs.length - 1, startIndex)) : 0;
  dialogImages = imgs;
  dialogIndex = initialIndex;
  dialogImageWrap.replaceChildren();
  imgs.forEach((src, index) => {
    const img = document.createElement("img");
    img.className = "dialog-image";
    img.src = src;
    img.alt = memory.alt || memory.title || "时间线照片";
    img.draggable = false;
    if (index > 0) img.loading = "lazy";
    dialogImageWrap.append(img);
  });
  const isMulti = imgs.length > 1;
  dialogMedia.hidden = imgs.length === 0;
  dialogMedia.classList.toggle("is-multi", isMulti);
  dialogImageWrap.classList.toggle("is-multi", isMulti);
  dialogImageWrap.scrollLeft = 0;
  dialogCurrent.textContent = String(initialIndex + 1);
  dialogTotal.textContent = String(imgs.length);
  renderDialogDots();
  updateDialogIndex(initialIndex);
  dialogDate.textContent = [formatDate(memory.date), memory.time].filter(Boolean).join(" ");
  dialogLocation.textContent = memory.location || "";
  dialogLocation.hidden = !memory.location;
  dialogTitle.textContent = memory.title || (imgs.length ? "照片" : "那天的记录");
  renderMemoryText(dialogText, memory.text || "");
  dialogText.hidden = !memory.text;
  dialog.showModal();
  dialogImageWrap.scrollLeft = initialIndex * dialogImageWrap.clientWidth;
  updateDialogIndex(initialIndex);
}

/* ---------------------------------------------------------------- spotlight */

function pickSpotlight() {
  if (!memories.length) return null;
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  const md = `${month}-${day}`;

  const sameDay = memories.filter(
    (memory) => memory.date.slice(5) === md && parseDate(memory.date).getFullYear() !== today.getFullYear()
  );

  if (sameDay.length) {
    const memory = sameDay[Math.floor(Math.random() * sameDay.length)];
    const years = today.getFullYear() - parseDate(memory.date).getFullYear();
    return { memory, kicker: `${years} 年前的今天` };
  }

  const pool = memories.filter((memory) => daysAgo(memory.date) >= 1 && memory.date !== state.spotlightDate);
  const candidates = pool.length ? pool : memories;
  const memory = candidates[Math.floor(Math.random() * candidates.length)];
  const days = daysAgo(memory.date);
  const kicker = days === 0 ? "今天" : days === 1 ? "昨天" : `${days} 天前`;
  return { memory, kicker };
}

function renderSpotlight(force) {
  if (!memories.length || state.query || state.tag !== "all") {
    spotlight.hidden = true;
    return;
  }
  if (!force && state.spotlightMemory === undefined) {
    state.spotlightMemory = pickSpotlight();
  } else if (force) {
    state.spotlightMemory = pickSpotlight();
  }
  const picked = state.spotlightMemory;
  if (!picked) {
    spotlight.hidden = true;
    return;
  }
  spotlight.hidden = false;
  spotlightKicker.textContent = picked.kicker;
  spotlightDate.textContent = formatDate(picked.memory.date);
  const text = (picked.memory.text || "").replace(/\s+/g, " ").trim();
  spotlightText.textContent = text.length > 96 ? `${text.slice(0, 96)}…` : text;
  state.spotlightDate = picked.memory.date;
  spotlightCard.onclick = () => openMemory(picked.memory);
}

/* ---------------------------------------------------------------- filters */

function createFilter(label, value, active, onClick) {
  const button = make("button", "filter-button", label);
  button.type = "button";
  button.dataset.value = value;
  button.setAttribute("aria-pressed", String(active));
  button.addEventListener("click", onClick);
  return button;
}

function renderFilters() {
  filters.replaceChildren();
  filters.append(
    createFilter("全部", "all", state.year === "all", () => {
      state.year = "all";
      renderFilters();
      renderMemories();
    })
  );
  const years = [...new Set(memories.map((memory) => getDateParts(memory.date).year))].sort().reverse();
  years.forEach((year) =>
    filters.append(
      createFilter(year, year, state.year === year, () => {
        state.year = year;
        renderFilters();
        renderMemories();
      })
    )
  );
}

function renderTagFilters() {
  const tags = allTags();
  tagFilters.replaceChildren();
  if (!tags.length) {
    tagFilters.hidden = true;
    return;
  }
  tagFilters.hidden = false;
  tagFilters.append(
    createFilter("全部", "all", state.tag === "all", () => {
      state.tag = "all";
      renderTagFilters();
      renderMemories();
      renderSpotlight();
    })
  );
  tags.forEach(([tag, n]) => {
    const chip = createFilter(`${tag}`, "tag", state.tag === tag, () => {
      state.tag = state.tag === tag ? "all" : tag;
      renderTagFilters();
      renderMemories();
      renderSpotlight();
    });
    chip.classList.add("tag-button");
    chip.append(make("span", "tag-count", String(n)));
    tagFilters.append(chip);
  });
}

function matchesQuery(memory) {
  if (!state.query) return true;
  const q = state.query.toLowerCase();
  const haystack = [
    memory.text || "",
    memory.title || "",
    memory.alt || "",
    memory.location || "",
    ...tagsOf(memory),
  ]
    .join(" ")
    .toLowerCase();
  return haystack.includes(q);
}

function appendHighlighted(element, text, query) {
  if (!query) {
    element.textContent = text;
    return;
  }
  const lower = text.toLowerCase();
  const q = query.toLowerCase();
  let cursor = 0;
  let index = lower.indexOf(q);
  while (index !== -1) {
    if (index > cursor) element.append(document.createTextNode(text.slice(cursor, index)));
    const mark = make("mark", "search-hit", text.slice(index, index + q.length));
    element.append(mark);
    cursor = index + q.length;
    index = lower.indexOf(q, cursor);
  }
  if (cursor < text.length) element.append(document.createTextNode(text.slice(cursor)));
}

function renderMemoryText(element, text, query = "") {
  const content = document.createDocumentFragment();
  let cursor = 0;
  const urls = /https?:\/\/[^\s<>"'，。！？；、（）《》]+/g;
  for (const { 0: url, index } of text.matchAll(urls)) {
    const before = document.createDocumentFragment();
    appendHighlighted(before, text.slice(cursor, index), query);
    content.append(before);
    const link = make("a");
    link.href = url;
    appendHighlighted(link, url, query);
    content.append(link);
    cursor = index + url.length;
  }
  const after = document.createDocumentFragment();
  appendHighlighted(after, text.slice(cursor), query);
  content.append(after);
  element.replaceChildren(content);
}

/* ---------------------------------------------------------------- timeline */

function createMemory(memory, index) {
  const { year, month, day } = getDateParts(memory.date);
  const row = make("div", "timeline-row");
  row.dataset.date = memory.date;
  const date = make("div", "timeline-date");
  date.append(make("span", "timeline-year", year));
  date.append(make("span", "timeline-day", `${month}.${day}`));
  if (memory.time) date.append(make("span", "timeline-time", memory.time));

  const imgs = memoryImages(memory);
  const hasImage = imgs.length > 0;
  const article = make("article", "memory-card");
  article.classList.toggle("is-text-only", !hasImage);
  article.classList.toggle("is-reversed", hasImage && index % 2 === 1);
  if (hasImage) {
    const media = make("div", "memory-media");
    const frame = make("button", "memory-frame");
    frame.type = "button";
    frame.setAttribute("aria-label", `打开 ${memory.title || "照片"}`);
    const image = document.createElement("img");
    image.src = imgs[0];
    image.alt = memory.alt || memory.title || "时间线照片";
    image.loading = "lazy";
    image.draggable = false;
    frame.append(image);
    let cardIndex = 0;
    let countBadge = null;
    if (imgs.length > 1) {
      countBadge = make("span", "frame-count", `1 / ${imgs.length}`);
      frame.append(countBadge);
    }
    const indicator = make("span", "frame-open");
    indicator.setAttribute("aria-hidden", "true");
    const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    icon.setAttribute("viewBox", "0 0 24 24");
    icon.setAttribute("aria-hidden", "true");
    icon.setAttribute("focusable", "false");
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", "M7 17 17 7M7 7h10v10");
    path.setAttribute("fill", "none");
    path.setAttribute("stroke", "currentColor");
    path.setAttribute("stroke-width", "2");
    path.setAttribute("stroke-linecap", "round");
    path.setAttribute("stroke-linejoin", "round");
    icon.append(path);
    indicator.append(icon);
    frame.append(indicator);
    frame.addEventListener("click", () => openMemory(memory, cardIndex));
    media.append(frame);

    if (imgs.length > 1) {
      const createNav = (direction, label, className) => {
        const button = make("button", `frame-nav ${className}`);
        button.type = "button";
        button.setAttribute("aria-label", label);
        const navIcon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        navIcon.setAttribute("viewBox", "0 0 24 24");
        navIcon.setAttribute("aria-hidden", "true");
        navIcon.setAttribute("focusable", "false");
        const navPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
        navPath.setAttribute("d", direction < 0 ? "m15 5-7 7 7 7" : "m9 5 7 7-7 7");
        navPath.setAttribute("fill", "none");
        navPath.setAttribute("stroke", "currentColor");
        navPath.setAttribute("stroke-width", "1.8");
        navPath.setAttribute("stroke-linecap", "round");
        navPath.setAttribute("stroke-linejoin", "round");
        navIcon.append(navPath);
        button.append(navIcon);
        button.addEventListener("click", (event) => {
          event.stopPropagation();
          cardIndex = (cardIndex + direction + imgs.length) % imgs.length;
          image.src = imgs[cardIndex];
          image.alt = memory.alt || memory.title || "时间线照片";
          if (countBadge) countBadge.textContent = `${cardIndex + 1} / ${imgs.length}`;
        });
        return button;
      };
      media.append(createNav(-1, "上一张图片", "frame-nav-prev"));
      media.append(createNav(1, "下一张图片", "frame-nav-next"));
    }

    article.append(media);
  }

  const copy = make("div", "memory-copy");  if (memory.title) {
    const title = make("h3", "memory-title");
    appendHighlighted(title, memory.title, state.query);
    copy.append(title);
  }
  if (memory.text) {
    const text = make("p", "memory-text");
    renderMemoryText(text, memory.text, state.query);
    copy.append(text);
  }
  if (memory.location) copy.append(make("p", "memory-location", memory.location));

  const tags = tagsOf(memory);
  if (tags.length) {
    const tagRow = make("div", "memory-tags");
    tags.forEach((tag) => {
      const chip = make("button", "memory-tag", tag);
      chip.type = "button";
      chip.addEventListener("click", () => {
        state.tag = state.tag === tag ? "all" : tag;
        renderTagFilters();
        renderMemories();
        renderSpotlight();
        document.querySelector("#timeline-panel").scrollIntoView({ behavior: "smooth", block: "start" });
      });
      tagRow.append(chip);
    });
    copy.append(tagRow);
  }

  article.append(copy);
  row.append(date, article);
  return row;
}

function currentMemories() {
  return memories
    .filter((memory) => state.year === "all" || getDateParts(memory.date).year === state.year)
    .filter((memory) => state.tag === "all" || tagsOf(memory).includes(state.tag))
    .filter(matchesQuery)
    .sort((a, b) => b.date.localeCompare(a.date));
}

function renderMemories() {
  const visible = currentMemories();
  list.replaceChildren();
  list.classList.toggle("is-empty", visible.length === 0);
  visible.forEach((memory, index) => list.append(createMemory(memory, index)));
  if (visible.length === 0) list.append(make("p", "empty-state", "没有找到匹配的记录"));
  count.textContent = String(visible.length).padStart(2, "0");
}

/* ---------------------------------------------------------------- memoirs */

const LIB_KINDS = [
  { key: "memory", label: "记忆" },
  { key: "music", label: "音乐" },
  { key: "film", label: "影视" },
  { key: "game", label: "游戏" },
];

const libTabs = document.querySelector("#lib-tabs");
const kindOf = (item) => item.kind || "memory";
const libCount = (kind) => memoirs.filter((item) => kindOf(item) === kind).length;

function libYear(item) {
  const raw = item.year ? String(item.year) : item.date ? item.date.slice(0, 7) : "";
  return raw.replace("-", ".");
}

function libSortKey(item) {
  if (item.date) return item.date;
  if (item.year) return String(item.year);
  return "";
}

function renderLibTabs() {
  libTabs.replaceChildren();
  LIB_KINDS.forEach(({ key, label }) => {
    const button = make("button", "lib-tab", label);
    button.type = "button";
    button.dataset.kind = key;
    button.setAttribute("aria-pressed", String(state.lib === key));
    button.append(make("span", "lib-count", String(libCount(key))));
    button.addEventListener("click", () => {
      state.lib = key;
      renderLibTabs();
      renderMemoirs();
    });
    libTabs.append(button);
  });
}

function createLibEntry(item, kind) {
  const article = make("article", "memoir-entry lib-entry lib-" + kind);
  if (kind === "memory" && typeof item.order === "number") article.dataset.order = item.order;
  const year = kind === "memory" ? "" : libYear(item);
  if (year) {
    article.append(make("span", "lib-year", year));
  } else {
    article.classList.add("is-plain");
  }

  const body = make("div", "memoir-body");
  if (kind === "memory") {
    if (item.text) body.append(make("p", "memoir-text", item.text));
  } else {
    const label = LIB_KINDS.find((k) => k.key === kind).label;
    body.append(make("span", "lib-kind lib-kind-" + kind, label));
    if (item.title) body.append(make("h2", "memoir-title lib-title", item.title));
    const sub = item.creator || "";
    if (sub) body.append(make("p", "lib-sub", sub));
    if (item.note) body.append(make("p", "memoir-text lib-note", item.note));

    const refs = relatedRefs(item);
    if (refs.timeline.length || refs.memories.length) {
      const box = make("p", "lib-related");
      box.append(make("span", "lib-related-label", "相关记录"));
      refs.timeline.forEach(({ date }) => {
        const chip = make("button", "lib-ref", date);
        chip.type = "button";
        chip.addEventListener("click", () => goTimelineDate(date));
        box.append(chip);
      });
      refs.memories.forEach(({ order }) => {
        const chip = make("button", "lib-ref", "记忆 " + order);
        chip.type = "button";
        chip.addEventListener("click", () => goMemory(order));
        box.append(chip);
      });
      body.append(box);
    }
  }
  article.append(body);
  return article;
}

function relatedRefs(item) {
  const terms = [];
  if (item.title) terms.push(item.title.replace(/[《》]/g, ""));
  if (Array.isArray(item.aliases)) terms.push(...item.aliases);
  const dates = new Set();
  memories.forEach((memory) => {
    const text = memory.text || "";
    if (terms.some((term) => term && text.includes(term))) dates.add(memory.date);
  });
  if (Array.isArray(item.related)) item.related.forEach((date) => dates.add(date));
  const orders = new Set();
  memoirs.forEach((memory) => {
    if (kindOf(memory) !== "memory") return;
    const text = memory.text || "";
    if (terms.some((term) => term && text.includes(term))) orders.add(memory.order);
  });
  return {
    timeline: [...dates].sort().reverse().map((date) => ({ date })),
    memories: [...orders].sort((a, b) => b - a).map((order) => ({ order })),
  };
}

function goTimelineDate(date) {
  state.year = "all";
  state.tag = "all";
  state.query = "";
  if (searchInput) searchInput.value = "";
  if (searchClear) searchClear.hidden = true;
  renderFilters();
  renderTagFilters();
  renderMemories();
  selectTab(document.querySelector("#timeline-tab"));
  const row = document.querySelector(`.timeline-row[data-date="${date}"]`);
  if (!row) return;
  row.scrollIntoView({ behavior: "smooth", block: "center" });
  row.classList.add("is-flash");
  setTimeout(() => row.classList.remove("is-flash"), 1700);
}

function goMemory(order) {
  state.lib = "memory";
  renderLibTabs();
  renderMemoirs();
  selectTab(document.querySelector("#memoirs-tab"));
  const entry = document.querySelector(`.lib-entry[data-order="${order}"]`);
  if (!entry) return;
  entry.scrollIntoView({ behavior: "smooth", block: "center" });
  entry.classList.add("is-flash");
  setTimeout(() => entry.classList.remove("is-flash"), 1700);
}

function renderMemoirs() {
  const kind = state.lib;
  const visible = memoirs
    .filter((item) => kindOf(item) === kind)
    .sort((a, b) => {
      if (kind === "memory") return (b.order || 0) - (a.order || 0);
      return libSortKey(b).localeCompare(libSortKey(a));
    });
  memoirList.replaceChildren();
  if (!visible.length) {
    memoirList.append(make("p", "empty-state", "还没有记录"));
    return;
  }
  visible.forEach((item) => memoirList.append(createLibEntry(item, kind)));
}

/* ---------------------------------------------------------------- stats */

let statsRendered = false;
let heatmapYear = null;

function uniqueDays() {
  const counts = new Map();
  memories.forEach((memory) => {
    counts.set(memory.date, (counts.get(memory.date) || 0) + 1);
  });
  return counts;
}

function streakInfo() {
  const days = [...uniqueDays().keys()].sort();
  if (!days.length) return { current: 0, longest: 0 };
  const daySet = new Set(days);
  let longest = 1;
  let run = 1;
  const ms = 86400000;
  for (let i = 1; i < days.length; i++) {
    const diff = Math.round((parseDate(days[i]) - parseDate(days[i - 1])) / ms);
    run = diff === 1 ? run + 1 : 1;
    if (run > longest) longest = run;
  }
  let current = 0;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const cursor = new Date(today);
  const fmt = (d) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  if (!daySet.has(fmt(cursor))) cursor.setDate(cursor.getDate() - 1);
  while (daySet.has(fmt(cursor))) {
    current++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return { current, longest };
}

function renderStatsCards() {
  const grid = document.querySelector("#stats-grid");
  const totalChars = memories.reduce((sum, memory) => sum + textLength(memory), 0);
  const days = uniqueDays().size;
  const streak = streakInfo();
  const photoCount = memories.reduce((sum, memory) => sum + memoryImages(memory).length, 0);
  const avg = days ? Math.round(totalChars / memories.length) : 0;

  const cards = [
    { value: String(memories.length), label: "条记录", note: `${days} 天有记录` },
    { value: totalChars.toLocaleString("zh-CN"), label: "总字数", note: `平均每条 ${avg} 字` },
    { value: `${streak.current}`, label: "当前连续", note: `最长 ${streak.longest} 天` },
    { value: `${photoCount}`, label: "张照片", note: "时间线里的画面" },
  ];

  grid.replaceChildren();
  cards.forEach((card) => {
    const item = make("div", "stat-card");
    item.append(make("strong", "stat-value", card.value));
    item.append(make("span", "stat-label", card.label));
    item.append(make("span", "stat-note", card.note));
    grid.append(item);
  });
}

function renderHeatmap(year) {
  heatmapYear = year;
  const grid = document.querySelector("#heatmap-grid");
  const monthsRow = document.querySelector("#heatmap-months");
  const yearsWrap = document.querySelector("#heatmap-years");
  const ms = 86400000;

  const counts = new Map();
  memories.forEach((memory) => {
    const y = parseDate(memory.date).getFullYear();
    if (y !== year) return;
    counts.set(memory.date, (counts.get(memory.date) || 0) + textLength(memory));
  });

  const jan1 = new Date(year, 0, 1);
  const dec31 = new Date(year, 11, 31);
  const start = new Date(jan1);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));

  const totalDays = Math.round((dec31 - start) / ms) + 1;
  const weeks = Math.ceil(totalDays / 7);

  grid.replaceChildren();
  grid.style.setProperty("--weeks", String(weeks));
  monthsRow.style.setProperty("--weeks", String(weeks));

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(
    today.getDate()
  ).padStart(2, "0")}`;

  for (let i = 0; i < weeks * 7; i++) {
    const date = new Date(start);
    date.setDate(start.getDate() + i);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
      date.getDate()
    ).padStart(2, "0")}`;
    const cell = make("i", "heat-cell");
    if (date.getFullYear() !== year) {
      cell.classList.add("is-outside");
      cell.setAttribute("aria-hidden", "true");
    } else {
      const chars = counts.get(key) || 0;
      const level = chars === 0 ? 0 : chars <= 30 ? 1 : chars <= 80 ? 2 : chars <= 160 ? 3 : 4;
      cell.classList.add(`lvl-${level}`);
      if (key === todayKey) cell.classList.add("is-today");
      const [y, m, d] = key.split("-").map(Number);
      cell.title = `${y} 年 ${m} 月 ${d} 日 · ${chars} 字`;
    }
    grid.append(cell);
  }

  monthsRow.replaceChildren();
  for (let m = 0; m < 12; m++) {
    const first = new Date(year, m, 1);
    const week = Math.floor(Math.round((first - start) / ms) / 7);
    const label = make("span", "heat-month", String(m + 1));
    label.style.gridColumn = String(week + 1);
    monthsRow.append(label);
  }

  yearsWrap.replaceChildren();
  const years = [...new Set(memories.map((memory) => parseDate(memory.date).getFullYear()))].sort((a, b) => b - a);
  if (!years.includes(year)) years.unshift(year);
  years.forEach((y) => {
    const button = make("button", "stats-year", String(y));
    button.type = "button";
    button.setAttribute("aria-pressed", String(y === year));
    button.addEventListener("click", () => renderHeatmap(y));
    yearsWrap.append(button);
  });

  renderMonthBars(year);
}

function renderMonthBars(year) {
  const wrap = document.querySelector("#month-bars");
  const sums = new Array(12).fill(0);
  memories.forEach((memory) => {
    const d = parseDate(memory.date);
    if (d.getFullYear() === year) sums[d.getMonth()] += textLength(memory);
  });
  const max = Math.max(1, ...sums);
  wrap.replaceChildren();
  sums.forEach((sum, index) => {
    const bar = make("div", "month-bar");
    const fill = make("i", "month-bar-fill");
    fill.style.height = `${Math.round((sum / max) * 100)}%`;
    bar.append(fill);
    bar.append(make("span", "month-bar-label", `${index + 1}`));
    bar.title = `${year} 年 ${index + 1} 月 · ${sum} 字`;
    wrap.append(bar);
  });
}

const STOP_WORDS = new Set([
  "今天", "昨天", "明天", "晚上", "早上", "上午", "中午", "下午", "时候", "现在", "已经", "还是",
  "就是", "没有", "什么", "因为", "所以", "但是", "然后", "而且", "不过", "还有", "一起", "自己",
  "我们", "你们", "他们", "她们", "一个", "一下", "一点", "有点", "真的", "特别", "比较", "觉得",
  "知道", "这个", "那个", "这么", "那么", "可以", "可能", "应该", "需要", "开始", "最后", "之后",
  "之前", "起来", "出来", "下来", "回来", "回去", "到家", "回家", "上班", "下班", "公司", "一天",
  "两天", "几天", "东西", "事情", "地方", "时间", "一直", "不是", "就是", "也是", "都是", "我要",
  "我就", "我又", "她还", "我就", "让我", "给我", "跟他", "和她", "于是", "结果", "发现", "看到",
  "看见", "买了", "去了", "吃了", "玩了", "晚上", "今天", "因为", "所以", "两个", "一下", "真的",
]);

function topWords(limit = 18) {
  const counts = new Map();
  const text = memories.map((memory) => memory.text || "").join("\n");
  const accept = (word) => {
    const w = word.trim();
    if (w.length < 2 || w.length > 6) return null;
    if (STOP_WORDS.has(w)) return null;
    if (/^[0-9a-zA-Z]+$/.test(w) && w.length < 2) return null;
    if (/^[0-9]+$/.test(w)) return null;
    return w;
  };

  if (typeof Intl !== "undefined" && Intl.Segmenter) {
    const segmenter = new Intl.Segmenter("zh-CN", { granularity: "word" });
    for (const part of segmenter.segment(text)) {
      if (!part.isWordLike) continue;
      const word = accept(part.segment);
      if (word) counts.set(word, (counts.get(word) || 0) + 1);
    }
  } else {
    for (const chunk of text.replace(/[^\u4e00-\u9fa5]/g, " ").split(/\s+/)) {
      for (let i = 0; i < chunk.length - 1; i++) {
        const word = accept(chunk.slice(i, i + 2));
        if (word) counts.set(word, (counts.get(word) || 0) + 1);
      }
    }
  }

  return [...counts.entries()]
    .filter(([, n]) => n >= 2)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "zh"))
    .slice(0, limit);
}

function renderWordCloud() {
  const wrap = document.querySelector("#word-cloud");
  const words = topWords();
  wrap.replaceChildren();
  if (!words.length) {
    wrap.append(make("p", "empty-state", "记录再多一些，这里会有词云"));
    return;
  }
  const max = words[0][1];
  const min = words[words.length - 1][1];
  words.forEach(([word, n], index) => {
    const ratio = max === min ? 0.6 : (n - min) / (max - min);
    const chip = make("span", "word-chip", word);
    chip.style.fontSize = `${13 + ratio * 15}px`;
    chip.style.opacity = String(0.62 + ratio * 0.38);
    chip.classList.add(["c1", "c2", "c3"][index % 3]);
    chip.title = `${n} 次`;
    chip.append(make("sup", "word-count", String(n)));
    wrap.append(chip);
  });
}

function renderStats() {
  renderStatsCards();
  const years = [...new Set(memories.map((memory) => parseDate(memory.date).getFullYear()))].sort((a, b) => b - a);
  const year = heatmapYear || years[0] || new Date().getFullYear();
  renderHeatmap(year);
  renderWordCloud();
  statsRendered = true;
}

/* ---------------------------------------------------------------- tabs */

function selectTab(selectedTab, updateHash = true) {
  tabs.forEach((tab, index) => {
    const active = tab === selectedTab;
    tab.setAttribute("aria-selected", String(active));
    tab.tabIndex = active ? 0 : -1;
    panels[index].hidden = !active;
  });
  if (selectedTab.id === "stats-tab" && !statsRendered) renderStats();
  if (selectedTab.id === "game-tab") {
    const gameFrame = document.querySelector(".game-frame");
    if (gameFrame && gameFrame.getAttribute("src") === null && gameFrame.dataset.src) {
      gameFrame.addEventListener("load", () => {
        const page = gameFrame.contentDocument;
        const main = page?.querySelector("main");
        if (!main || !window.ResizeObserver) return;
        page.body.classList.add("embedded");
        new ResizeObserver(() => {
          if (main.offsetHeight) gameFrame.style.height = main.offsetHeight + "px";
        }).observe(main);
      }, { once: true });
      gameFrame.src = gameFrame.dataset.src;
    }
  }
  if (updateHash) {
    const panel = selectedTab.getAttribute("aria-controls");
    history.replaceState(null, "", `#${panel.replace("-panel", "")}`);
  }
}

dialog.querySelector(".dialog-close").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close();
});

dialogPrev.addEventListener("click", () => goToImage(dialogIndex - 1));
dialogNext.addEventListener("click", () => goToImage(dialogIndex + 1));

dialog.addEventListener("keydown", (event) => {
  if (dialogImages.length <= 1) return;
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  event.preventDefault();
  goToImage(dialogIndex + (event.key === "ArrowRight" ? 1 : -1));
});

dialogImageWrap.addEventListener("scroll", syncDialogIndex, { passive: true });

dialogImageWrap.addEventListener("pointerdown", (event) => {
  if (!dialogImageWrap.classList.contains("is-multi")) return;
  if (event.pointerType !== "mouse" || event.button !== 0) return;
  dialogDrag = {
    pointerId: event.pointerId,
    startX: event.clientX,
    startLeft: dialogImageWrap.scrollLeft,
  };
  dialogImageWrap.classList.add("is-dragging");
  dialogImageWrap.setPointerCapture(event.pointerId);
  event.preventDefault();
});

dialogImageWrap.addEventListener("pointermove", (event) => {
  if (!dialogDrag || event.pointerId !== dialogDrag.pointerId) return;
  event.preventDefault();
  dialogImageWrap.scrollLeft = dialogDrag.startLeft - (event.clientX - dialogDrag.startX);
});

function endDialogDrag(event) {
  if (!dialogDrag || event.pointerId !== dialogDrag.pointerId) return;
  const width = dialogImageWrap.clientWidth;
  const target = width ? Math.round(dialogImageWrap.scrollLeft / width) : 0;
  if (dialogImageWrap.hasPointerCapture(event.pointerId)) {
    dialogImageWrap.releasePointerCapture(event.pointerId);
  }
  dialogDrag = null;
  dialogImageWrap.classList.remove("is-dragging");
  goToImage(target);
}

dialogImageWrap.addEventListener("pointerup", endDialogDrag);
dialogImageWrap.addEventListener("pointercancel", endDialogDrag);

// 关闭弹窗后不要让焦点落在整块时间线上（会出现浏览器默认的蓝色焦点框）
let dialogTrigger = null;
let pointerMode = false;
document.addEventListener("pointerdown", () => { pointerMode = true; }, true);
document.addEventListener("keydown", () => { pointerMode = false; }, true);
dialog.addEventListener("close", () => {
  if (!pointerMode && dialogTrigger && document.contains(dialogTrigger)) {
    dialogTrigger.focus({ preventScroll: true });
  } else {
    const active = document.activeElement;
    if (active && active !== document.body) active.blur();
  }
  dialogTrigger = null;
  dialogImages = [];
  dialogIndex = 0;
  dialogImageWrap.replaceChildren();
  dialogImageWrap.classList.remove("is-multi", "is-dragging");
  dialogMedia.classList.remove("is-multi");
  dialogMedia.hidden = true;
  dialogDots.replaceChildren();
  dialogDrag = null;
});

searchInput.addEventListener("input", () => {
  state.query = searchInput.value.trim();
  searchClear.hidden = !state.query;
  renderMemories();
  renderSpotlight();
});

searchClear.addEventListener("click", () => {
  searchInput.value = "";
  state.query = "";
  searchClear.hidden = true;
  renderMemories();
  renderSpotlight();
  searchInput.focus();
});

searchInput.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    searchInput.value = "";
    state.query = "";
    searchClear.hidden = true;
    renderMemories();
    renderSpotlight();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "/" && document.activeElement !== searchInput) {
    const panel = document.querySelector("#timeline-panel");
    if (!panel.hidden) {
      event.preventDefault();
      searchInput.focus();
    }
  }
});

spotlightShuffle.addEventListener("click", () => renderSpotlight(true));

const libParam = new URLSearchParams(location.search).get("lib");
if (libParam && LIB_KINDS.some((k) => k.key === libParam)) state.lib = libParam;
renderFilters();
renderTagFilters();
renderSpotlight();
renderMemories();
renderLibTabs();
renderMemoirs();

(() => {
  const id = location.hash.replace("#", "");
  if (!id) return;
  const panelId = id.endsWith("-panel") ? id : `${id}-panel`;
  const tab = tabs.find((item) => item.getAttribute("aria-controls") === panelId);
  if (tab) selectTab(tab, false);
})();

tabs.forEach((tab, index) => {
  tab.addEventListener("click", () => selectTab(tab));
  tab.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const direction = event.key === "ArrowRight" ? 1 : -1;
    const next = tabs[(index + direction + tabs.length) % tabs.length];
    selectTab(next);
    next.focus();
  });
});

// 访问统计：页面只读构建时的快照（见 .github/workflows/pages.yml），
// 计数本身由 head 里的 Stats4U 隐形计数器完成
(() => {
  const todayEl = document.querySelector("#visit-today");
  const totalEl = document.querySelector("#visit-total");
  if (!todayEl || !totalEl) return;
  const fmt = (value) => Number(value || 0).toLocaleString("zh-CN");
  fetch(`./data/visits.json?v=${Date.now()}`, { cache: "no-store" })
    .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
    .then((data) => {
      todayEl.textContent = fmt(data.today && data.today.visitors);
      totalEl.textContent = fmt(data.total);
    })
    .catch(() => {
      todayEl.textContent = "—";
      totalEl.textContent = "—";
    });
})();
