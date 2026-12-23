// منطق التطبيق. ترتيب الملف: التقدم المحفوظ، الصوت، الكارت، ثم الشاشات.
const app = document.getElementById("app");
const byId = Object.fromEntries(CARDS.map((card) => [card.id, card]));
const deckCards = (deckId) => CARDS.filter((card) => card.deck === deckId);
const deckOf = (card) => DECKS.find((deck) => deck.id === card.deck);
const sectionOf = (card) => deckOf(card).section;
const picture = (id, label = "") => `<svg viewBox="0 0 320 200" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>${ART[id]()}</svg>`;

// ---------- التقدم المحفوظ على الجهاز ----------
// لكل كارت: step = كم مرة "سهل"، due = رقم اليوم اللي يرجع فيه.
// لما نضيف حسابات، نغير store بس ويفضل باقي التطبيق زي ما هو.
const store = {
  key: "site-english:v1",
  load() {
    try { return JSON.parse(localStorage.getItem(this.key)) || {}; } catch { return {}; }
  },
  save(data) {
    try { localStorage.setItem(this.key, JSON.stringify(data)); } catch { toast("المتصفح مانع الحفظ، فالتقدم مش هيتسجل."); }
  },
};
const saved = store.load();
const progress = saved.cards || {};
const quizzes = saved.quizzes || {};
const saveAll = () => store.save({ cards: progress, quizzes });

const EASY_DAYS = [3, 7, 14, 30, 60];
const MASTERED = 2; // مرتين "سهل" = متقن

function today() {
  const d = new Date();
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
}
const seen = (card) => Boolean(progress[card.id]);
const isDue = (card) => seen(card) && progress[card.id].due <= today();
const mastered = (card) => seen(card) && progress[card.id].step >= MASTERED;
const nextEasy = (id) => EASY_DAYS[Math.min(progress[id]?.step || 0, EASY_DAYS.length - 1)];

function rate(id, answer) {
  const step = progress[id]?.step || 0;
  if (answer === "again") progress[id] = { step: 0, due: today() };
  if (answer === "hard") progress[id] = { step: Math.min(step, 1), due: today() + 1 };
  if (answer === "easy") progress[id] = { step: step + 1, due: today() + nextEasy(id) };
  saveAll();
}

// ---------- أدوات صغيرة ----------
const daysText = (n) => (n === 1 ? "بكرة" : n <= 10 ? `بعد ${n} أيام` : `بعد ${n} يوم`);
const cardsText = (n) => (n === 1 ? "كارت واحد" : n === 2 ? "كارتين" : n <= 10 ? `${n} كروت` : `${n} كارت`);
const shuffle = (items) => {
  const list = [...items];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
};
let toastTimer;
function toast(message) {
  const box = document.getElementById("toast");
  box.textContent = message;
  box.classList.add("on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.classList.remove("on"), 4000);
}

// ---------- النطق: صوت المتصفح نفسه، من غير أي خدمة خارجية ----------
function speak(words) {
  if (!("speechSynthesis" in window)) return toast("المتصفح ده مش بيدعم النطق. جرّب Chrome أو Safari.");
  const voices = speechSynthesis.getVoices();
  const voice = voices.find((v) => /^en[-_]US/i.test(v.lang)) || voices.find((v) => /^en/i.test(v.lang));
  if (voices.length && !voice) return toast("مفيش صوت إنجليزي متثبت على الجهاز ده.");
  const speech = new SpeechSynthesisUtterance(words.replace(/\s*\(.*?\)/, ""));
  speech.lang = "en-US";
  speech.rate = 0.85;
  if (voice) speech.voice = voice;
  speech.onerror = (e) => { if (!["canceled", "interrupted"].includes(e.error)) toast("النطق ما اشتغلش على الجهاز ده."); };
  speechSynthesis.cancel();
  speechSynthesis.speak(speech);
}
if ("speechSynthesis" in window) speechSynthesis.getVoices(); // يجهز قائمة الأصوات بدري

const speakIcon = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9zM16.500 8.500a5 5 0 0 1 0 7M19 6a9 9 0 0 1 0 12"/></svg>`;
const speakButton = (words, extra = "") => `<button class="speak ${extra}" data-say="${words}" aria-label="اسمع النطق">${speakIcon}</button>`;

// ---------- الكارت ----------
function marketTerm(card, key, label) {
  const flag = card.review.includes(key) ? `<span class="flag">● يحتاج مراجعة</span>` : "";
  return `<div><span class="small soft">${label}</span><b><bdi>${card[key]}</bdi></b>${flag}</div>`;
}
function cardView(card, open) {
  const market = card.sa ? `<div class="market">${marketTerm(card, "sa", "الدارج السعودي")}${marketTerm(card, "eg", "الدارج المصري")}</div>` : "";
  const back = `<div class="back">
    <div><p class="meaning">${card.ar}</p><p class="soft">النطق: ${card.say}</p></div>
    <p>${card.tip}</p>
    ${market}
    <div class="example"><div><p dir="ltr" lang="en">${card.ex}</p><p class="soft">${card.exAr}</p></div>${speakButton(card.ex, "dark")}</div>
  </div>`;
  return `<article class="card ${open ? "turn" : ""}">
    ${picture(card.id)}
    <div class="term" dir="ltr"><b lang="en">${card.en}</b>${speakButton(card.en)}</div>
    ${open ? back : ""}
  </article>`;
}

// ---------- الشاشات ----------
let keys = {}; // اختصارات الكيبورد للشاشة الحالية
function show(html, tab = "") {
  keys = {};
  app.innerHTML = html;
  document.body.classList.toggle("focus", !tab);
  document.querySelectorAll("nav a").forEach((a) => (a.hash === `#${tab}` ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
  window.scrollTo(0, 0);
  app.focus({ preventScroll: true });
}
const on = (selector, action) => app.querySelectorAll(selector).forEach((el) => el.addEventListener("click", () => action(el)));
const go = (tab) => (location.hash === `#${tab}` ? route() : (location.hash = tab));

function home() {
  const due = CARDS.filter(isDue);
  const learned = CARDS.filter(seen).length;
  const nextDeck = DECKS.find((deck) => deckCards(deck.id).some((card) => !seen(card)));

  let title = "إنجليزي الموقع والمكتب الفني", info = `${CARDS.length} كارت مصوّر في ${SECTIONS.length} أقسام. اختار القسم اللي يهمك، أو ابدأ من الأول.`, button = "ابدأ أول كارت";
  if (learned) { info = nextDeck ? `مفيش مراجعة مستحقة دلوقتي. كمّل: ${nextDeck.name}.` : "خلصت كل الكروت، ومفيش مراجعة مستحقة النهارده."; button = nextDeck ? "كمّل التعلم" : "راجع كل الكروت"; }
  if (due.length) { info = `عندك ${cardsText(due.length)} للمراجعة النهارده.`; button = "ابدأ المراجعة"; }

  const sectionView = (section) => {
    const decks = DECKS.filter((deck) => deck.section === section.id);
    const cards = CARDS.filter((card) => sectionOf(card) === section.id), count = cards.filter(seen).length;
    return `<article class="deck">${picture(SECTION_ART[section.id])}<div>
      <h2>${section.name}</h2><p class="small soft">${section.about}</p>
      <div class="bar"><span style="width:${(count / cards.length) * 100}%"></span></div>
      <p class="small soft">شفت ${count} من ${cards.length}</p>
      <div class="row"><button data-section="${section.id}">افتح القسم</button></div></div></article>`;
  };
  show(`<header class="hero"><div class="wrap"><div><h1>${title}</h1><p>${info}</p><button class="main" id="start">${button}</button></div>
    <div class="totals"><div><b>${learned}</b>شفته من ${CARDS.length}</div><div><b>${CARDS.filter(mastered).length}</b>أتقنته</div><div><b>${due.length}</b>للمراجعة</div></div></div></header>
    <section class="wrap section"><div class="decks sections" style="margin-top:0">${SECTIONS.map(sectionView).join("")}</div></section>`, "home");

  on("#start", () => {
    if (due.length) study(shuffle(due).slice(0, 20));
    else if (nextDeck) studyDeck(nextDeck.id);
    else study(shuffle(CARDS).slice(0, 20));
  });
  on("[data-section]", (el) => go(el.dataset.section));
}
const SECTION_ART = { execution: "asphalt-paver", consultant: "approval-stamp", office: "shop-drawing", quality: "laboratory", safety: "helmet", communication: "p-actions" };

function sectionPage(section) {
  const deckView = (deck) => {
    const cards = deckCards(deck.id), count = cards.filter(seen).length;
    return `<article class="deck">${picture(cards[0].id)}<div>
      <h2>${deck.name}</h2>
      <div class="bar"><span style="width:${(count / cards.length) * 100}%"></span></div>
      <p class="small soft">شفت ${count} من ${cards.length}${quizzes[deck.id] !== undefined ? `، وأحسن اختبار ${quizzes[deck.id]} من 10` : ""}</p>
      <div class="row"><button class="main" data-study="${deck.id}">${count === 0 ? "ابدأ" : count < cards.length ? "كمّل" : "راجع"}</button><button data-quiz="${deck.id}">اختبار</button></div>
    </div></article>`;
  };
  show(`<header class="hero"><div class="wrap" style="display:block"><button class="plain" id="up">كل الأقسام</button><h1>${section.name}</h1><p>${section.about}</p></div></header>
    <section class="wrap section"><div class="decks" style="margin-top:0">${DECKS.filter((deck) => deck.section === section.id).map(deckView).join("")}</div></section>`, "home");
  on("#up", () => go("home"));
  on("[data-study]", (el) => studyDeck(el.dataset.study));
  on("[data-quiz]", (el) => quiz(el.dataset.quiz));
}

// المستحق والجديد الأول، ولو مفيش نراجع المجموعة كلها
function studyDeck(deckId) {
  const cards = deckCards(deckId);
  const needed = cards.filter((card) => !seen(card) || isDue(card));
  study(needed.length ? needed : cards, deckId);
}

function study(cards, deckId = null) {
  const queue = cards.map((card) => card.id);
  const total = queue.length;
  const finished = new Set();

  function front() {
    if (!queue.length) return done();
    const card = byId[queue[0]];
    frame(card, false, `<div class="actions"><button class="main" id="flip">اقلب الكارت</button><p class="small soft" style="text-align:center">افتكر المعنى الأول، وبعدها اقلب.</p></div>`);
    on("#flip", back);
    keys = { " ": back };
  }
  function back() {
    const card = byId[queue[0]];
    frame(card, true, `<div class="actions rate">
      <button data-rate="again">نسيته<span>يرجع دلوقتي</span></button>
      <button data-rate="hard">صعب<span>${daysText(1)}</span></button>
      <button data-rate="easy" class="main">سهل<span>${daysText(nextEasy(card.id))}</span></button></div>`);
    const answer = (value) => {
      rate(card.id, value);
      queue.shift();
      if (value === "again") queue.splice(Math.min(3, queue.length), 0, card.id);
      else finished.add(card.id);
      front();
    };
    on("[data-rate]", (el) => answer(el.dataset.rate));
    keys = { 1: () => answer("again"), 2: () => answer("hard"), 3: () => answer("easy") };
  }
  function frame(card, open, actions) {
    show(`<div class="narrow"><div class="top"><button class="plain" id="exit">خروج</button><div class="bar"><span style="width:${(finished.size / total) * 100}%"></span></div><span class="small">${finished.size} من ${total}</span></div>${cardView(card, open)}${actions}</div>`);
    on("#exit", route);
  }
  function done() {
    show(`<div class="narrow done">${picture("preliminary-handover")}<h1>خلصت ${cardsText(total)}</h1>
      <p>${deckId ? "ثبّت المعلومة باختبار قصير من 10 أسئلة." : "الكروت الصعبة هترجعلك أسرع من السهلة."}</p>
      <div class="row">${deckId ? `<button class="main" id="quiz">ابدأ الاختبار</button>` : ""}<button id="home" class="${deckId ? "" : "main"}">رجوع للأقسام</button></div></div>`);
    on("#quiz", () => quiz(deckId));
    on("#home", route);
  }
  front();
}

// كروت رسوماتها قريبة من بعض، فما ينفعش يظهروا مع بعض كاختيارات في نفس السؤال
const SIMILAR = [["excavation", "excavator"], ["compaction", "road-roller"], ["trench", "excavation"], ["pipe-laying", "bedding"], ["prime-coat", "tack-coat"], ["site-handover", "preliminary-handover"], ["shop-drawing", "scale"], ["level", "benchmark"],
  ["crack", "alligator"], ["crack", "crack-sealing"], ["rutting", "settlement"], ["pothole", "patching"], ["pothole", "raveling"], ["thickness", "overlay"], ["tolerance", "thickness"],
  ["ready-mix", "pouring"], ["pouring", "curing"], ["cube", "strength"], ["cbr", "strength"], ["dewatering", "pump-station"], ["storm-drainage", "catch-basin"], ["storm-drainage", "sewer"],
  ["sewer", "manhole"], ["water-main", "gate-valve"], ["water-main", "pipe-laying"], ["warning-tape", "bedding"], ["warning-tape", "backfilling"], ["compaction-degree", "compaction"], ["compaction-degree", "road-roller"],
  ["trial-section", "road-roller"], ["trial-section", "compaction"], ["carriageway", "lane"], ["carriageway", "right-of-way"], ["alignment", "curbstone"], ["mock-up", "interlock"], ["final-handover", "preliminary-handover"],
  ["inspection", "wir"], ["wir", "mir"], ["approved-noted", "r-comments"], ["hazard", "near-miss"], ["proctor", "field-density"], ["rejected", "revise"], ["defective-work", "rework"], ["excavation", "embankment"]];
const similar = (a, b) => SIMILAR.some((pair) => pair.includes(a.id) && pair.includes(b.id));

// اختيارات الجمل من الجمل بس، واختيارات المصطلحات من نفس القسم
const samePool = (a, b) => (deckOf(a).phrases || deckOf(b).phrases ? Boolean(deckOf(a).phrases && deckOf(b).phrases) : sectionOf(a) === sectionOf(b));

function quiz(deckId) {
  const deck = DECKS.find((d) => d.id === deckId);
  const cards = shuffle(deckCards(deckId));
  const mistakes = [];
  let index = 0;

  // 3 أنواع: رسمة ← إنجليزي، معنى ← إنجليزي، إنجليزي ← معنى
  function question() {
    const card = cards[index], type = index % 3 === 0 && deck.noPicture ? 1 : index % 3, inEnglish = type !== 2;
    const others = shuffle(CARDS.filter((c) => c.id !== card.id && samePool(c, card) && !similar(c, card))).slice(0, 3);
    const options = shuffle([card, ...others]);
    const prompt = type === 0 ? picture(card.id, "رسمة السؤال") + `<div class="ask">إيه المصطلح المناسب للرسمة؟</div>`
      : type === 1 ? `<div class="ask">يعني إيه بالإنجليزي:<br>${card.ar}؟</div>` : `<div class="ask"><span dir="ltr" lang="en">${card.en}</span><br>معناها إيه؟</div>`;
    show(`<div class="narrow"><div class="top"><button class="plain" id="exit">خروج</button><div class="bar"><span style="width:${index * 10}%"></span></div><span class="small">${index + 1} من ${cards.length}</span></div>
      <div class="card">${prompt}</div>
      <div class="options">${options.map((c) => `<button data-id="${c.id}" ${inEnglish ? 'dir="ltr" lang="en"' : ""}>${inEnglish ? c.en : c.ar}</button>`).join("")}</div>
      <div class="actions" id="after" aria-live="polite"></div></div>`);
    on("#exit", route);
    on("[data-id]", (el) => answer(el, card));
    keys = Object.fromEntries(options.map((c, i) => [i + 1, () => app.querySelector(`[data-id="${c.id}"]`).click()]));
  }
  function answer(el, card) {
    const correct = el.dataset.id === card.id;
    app.querySelectorAll("[data-id]").forEach((b) => {
      b.disabled = true;
      if (b.dataset.id === card.id) { b.classList.add("right"); b.append(" ✓"); }
    });
    if (!correct) { el.classList.add("wrong"); el.append(" ✗"); mistakes.push(card); rate(card.id, "again"); }
    const next = () => { index++; index < cards.length ? question() : result(); };
    document.getElementById("after").innerHTML = `<p><b>${correct ? "إجابة صحيحة." : "مش دي."}</b> <bdi dir="ltr" lang="en">${card.en}</bdi> = ${card.ar}</p><button class="main" id="next">${index + 1 < cards.length ? "السؤال التالي" : "شوف النتيجة"}</button>`;
    on("#next", next);
    app.querySelector("#next").focus();
    keys = {};
  }
  function result() {
    const score = cards.length - mistakes.length;
    quizzes[deckId] = Math.max(score, quizzes[deckId] || 0);
    saveAll();
    show(`<div class="narrow done"><p class="score" dir="ltr">${score}/${cards.length}</p>
      <h1>${score === 10 ? "ممتاز، من غير ولا غلطة" : score >= 7 ? "شغل كويس" : "محتاجة مراجعة كمان مرة"}</h1>
      <p>${mistakes.length ? "المصطلحات دي رجعت لقائمة المراجعة:" : "تقدر تنتقل للمجموعة اللي بعدها."}</p>
      ${mistakes.length ? `<ul class="list" style="width:100%">${mistakes.map(row).join("")}</ul>` : ""}
      <div class="row">${mistakes.length ? `<button class="main" id="fix">راجع الأخطاء</button>` : ""}<button id="home">رجوع للأقسام</button></div></div>`);
    on("#fix", () => study(mistakes));
    on("#home", route);
    on("[data-card]", (el) => detail(el.dataset.card, result));
  }
  question();
}

const row = (card) => `<li><button data-card="${card.id}">${picture(card.id)}<span><b dir="ltr" lang="en">${card.en}</b>${card.ar}${card.review.length ? ` <span class="flag">● مراجعة</span>` : ""}</span></button></li>`;

function detail(id, goBack) {
  show(`<div class="narrow"><div class="top"><button class="plain" id="exit">رجوع</button></div>${cardView(byId[id], true)}</div>`);
  on("#exit", goBack);
}

// توحيد الحروف عشان البحث يلاقي الكلمة مهما اتكتبت
const normalize = (s) => s.toLowerCase().replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي");
let searchState = { words: "", filter: "all" };

function search() {
  const filters = [["all", "الكل"], ...SECTIONS.map((s) => [s.id, s.name]), ["review", "يحتاج مراجعة"]];
  show(`<div class="narrow"><h1>دوّر على مصطلح</h1><p class="soft" style="margin-bottom:12px">اكتب بالإنجليزي، أو بالعربي، أو بالدارج زي "شيول".</p>
    <input id="q" type="search" aria-label="بحث" placeholder="Manhole أو مستخلص" autocomplete="off">
    <div class="chips">${filters.map(([id, name]) => `<button data-filter="${id}">${name}</button>`).join("")}</div>
    <p class="small soft" id="count" role="status"></p><ul class="list" id="results"></ul></div>`, "search");
  const input = document.getElementById("q");
  input.value = searchState.words;
  const update = () => {
    searchState.words = input.value;
    const words = normalize(input.value.trim());
    const found = CARDS.filter((c) => (searchState.filter === "all" || (searchState.filter === "review" ? c.review.length : sectionOf(c) === searchState.filter))
      && normalize([c.en, c.ar, c.sa, c.eg, c.say].join(" ")).includes(words));
    document.getElementById("count").textContent = found.length ? cardsText(found.length) : "مفيش مصطلح بالاسم ده. جرّب كلمة أقصر أو اختار الكل.";
    document.getElementById("results").innerHTML = found.map(row).join("");
    app.querySelectorAll("[data-filter]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.filter === searchState.filter));
    on("[data-card]", (el) => detail(el.dataset.card, search));
  };
  input.addEventListener("input", update);
  on("[data-filter]", (el) => { searchState.filter = el.dataset.filter; update(); });
  update();
}

function progressView() {
  const review = CARDS.filter((c) => c.review.length).length;
  show(`<div class="narrow"><h1>تقدمي</h1>
    <div class="figures"><div><b>${CARDS.filter(seen).length}</b>شفته</div><div><b>${CARDS.filter(mastered).length}</b>أتقنته</div><div><b>${CARDS.filter(isDue).length}</b>للمراجعة</div></div>
    ${SECTIONS.map((section) => `<h2 class="group">${section.name}</h2>` + DECKS.filter((deck) => deck.section === section.id).map((deck) => { const n = deckCards(deck.id).filter(mastered).length; return `<div class="line"><div><h3>${deck.name}</h3><span class="soft">${n} من 10</span></div><div class="bar"><span style="width:${n * 10}%"></span></div></div>`; }).join("")).join("")}
    <p class="small soft">الشريط بيعد المصطلحات المتقنة، يعني اللي اخترت لها "سهل" مرتين. التقدم محفوظ على الجهاز ده بس.</p>
    ${review ? `<div class="notice"><h3>${cardsText(review)} فيها دارج يحتاج مراجعة</h3><p>العلامة الحمراء معناها إن الاسم الدارج لسه ما اتأكدش من أهل السوق.</p><button id="review" style="margin-top:10px">اعرضها</button></div>` : ""}
    <div id="reset" style="margin-top:26px"><button class="plain" id="ask">امسح تقدمي وابدأ من جديد</button></div></div>`, "progress");
  on("#review", () => { searchState = { words: "", filter: "review" }; go("search"); });
  on("#ask", () => {
    document.getElementById("reset").innerHTML = `<p>هيتمسح كل تقدمك ونتائج الاختبارات، ومش هيرجع.</p><div class="row" style="margin-top:10px"><button id="yes">امسح التقدم</button><button class="main" id="no">سيبه زي ما هو</button></div>`;
    on("#yes", () => {
      for (const data of [progress, quizzes]) for (const key of Object.keys(data)) delete data[key];
      saveAll();
      progressView();
      toast("اتمسح التقدم.");
    });
    on("#no", progressView);
  });
}

// ---------- التنقل والأحداث العامة ----------
function route() {
  const name = location.hash.slice(1);
  const section = SECTIONS.find((item) => item.id === name);
  if (section) return sectionPage(section);
  ({ search, progress: progressView }[name] || home)();
}
window.addEventListener("hashchange", route);
document.querySelectorAll("nav a").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); go(a.hash.slice(1)); }));
document.addEventListener("click", (e) => {
  const button = e.target.closest("[data-say]");
  if (button) speak(button.dataset.say);
});
document.addEventListener("keydown", (e) => {
  const action = keys[e.key];
  if (!action || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === " " && e.target.closest("button, a, input")) return;
  e.preventDefault();
  action();
});
route();
