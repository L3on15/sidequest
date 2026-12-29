const PER_LEVEL = 200, BONUS = 20, BOSS_XP = 60;
const TITLES = ["Staubfänger", "Putzlehrling", "Wischkrieger", "Katzenflüsterer", "Haushaltsheld", "Ordnungsmagier", "Legende der WG"];
const ROOM_BONUS = 20;
// Rahmen um Pookie, je höher das Level.
const FRAMES = ["#9aa0b8", "#b8f35a", "#5ad1f3", "#ff7eb6", "#ffcf5a"];
// Fundstücke aus den Truhen: [Zeichen, Name, Seltenheit]
const ITEMS = [["🎀","Schleife",0],["🧶","Wollknäuel",0],["🐟","Goldfischli",0],["🧢","Kappe",0],["🧣","Schal",0],["🕶️","Sonnenbrille",1],["🎩","Zylinder",1],["🪄","Zauberstab",1],["🛡️","Schild",1],["👑","Krone",2],["🐉","Haustier-Drache",2],["🌈","Regenbogen",2]];
const RARITY = ["gewöhnlich", "selten", "legendär"];
const TABS = [["today", "⚔️", "Heute"], ["week", "🗓️", "Woche"], ["quests", "📜", "Quests"], ["hero", "🏆", "Held"], ["setup", "⚙️", "Mehr"]];
let S = { log: {}, xp: 0, spent: 0, bonus: {}, boss: {}, start: START, first: {}, on: {}, custom: [], rewards: [
  { name: "Lieblingssnack", cost: 100 }, { name: "Serienabend ohne schlechtes Gewissen", cost: 250 }, { name: "Essen bestellen", cost: 500 }], vapid: null, sub: null, copied: "", items: {}, chests: {}, gift: 0, mute: false, todos: [], petName: "Pookie", petPhoto: "", roomBonus: {}, bundle: false, claimed: {}, moved: {} };
let tab = "today", lateOpen = false;

const $ = id => document.getElementById(id);
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.filter(k => k != null)); return e; };
const btn = (cls, text, onclick) => { const b = el("button", cls, text); b.onclick = onclick; return b; };
const today = () => { const d = new Date(); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAYMS; };
const fmt = (day, o) => new Date(day * DAYMS).toLocaleDateString("de-DE", { ...o, timeZone: "UTC" });
const doneOn = (day, id) => S.log[day]?.[id] != null;
const doneDay = (id, from, to) => { for (let d = from; d <= to; d++) if (doneOn(d, id)) return d; return null; };
const save = () => { try { localStorage.setItem("sidequest", JSON.stringify(S)); $("note").textContent = ""; } catch { $("note").textContent = "Speichern hat nicht geklappt."; } };
const coins = () => S.xp + S.gift - S.spent;
let audio;
function chime(notes) {
  if (S.mute) return;
  try {
    audio ||= new AudioContext(); audio.resume();
    notes.forEach((f, i) => {
      const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * .08;
      o.type = "triangle"; o.frequency.value = f; g.gain.setValueAtTime(.12, t); g.gain.exponentialRampToValueAtTime(.001, t + .2);
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .22);
    });
  } catch {}
}
// Truhe: einmal pro komplett erledigtem Tag. Münzen oder ein Fundstück, seltene seltener.
function openChest(at) {
  const day = today(); if (!S.bonus[day] || S.chests[day]) return;
  const roll = Math.random(), rarity = roll < .08 ? 2 : roll < .3 ? 1 : 0;
  const fresh = ITEMS.filter(x => x[2] === rarity && !S.items[x[0]]);
  let loot;
  if (Math.random() < .65 && fresh.length) { const [icon, name] = fresh[Math.floor(Math.random() * fresh.length)]; S.items[icon] = true; loot = { icon, text: name + " (" + RARITY[rarity] + ")" }; }
  else { const n = [30, 75, 200][rarity]; S.gift += n; loot = { icon: "🪙", text: n + " Münzen" }; }
  S.chests[day] = loot; save(); render(); chime([523, 659, 784, 1047]); celebrate(loot.icon + " " + loot.text, at);
}
const level = () => Math.floor(S.xp / PER_LEVEL) + 1;
const streak = () => { let d = today(), n = 0; const has = x => Object.keys(S.log[x] || {}).length; if (!has(d)) d--; while (has(d)) { n++; d--; } return n; };

const isoOf = day => new Date(day * DAYMS).toISOString().slice(0, 10);
const doneEver = id => Object.keys(S.log).find(d => S.log[d][id] != null);
// Einmalige To-dos: ab ihrem Datum sichtbar, bis sie erledigt sind (am Tag des Abhakens noch durchgestrichen).
function todoSection(v, root) {
  const day = v.day, items = S.todos.map(t => ({ ...t, icon: "📌", xp: 15, due: dayNumber(t.date), doneAt: doneEver(t.id) }))
    .filter(t => t.doneAt == null || +t.doneAt === day).sort((a, b) => a.due - b.due || (a.time || "").localeCompare(b.time || ""));
  const remove = t => btn("chip", "✕", () => { S.todos = S.todos.filter(x => x.id !== t.id); save(); render(); });
  root.append(title("Einmalige To-dos"));
  for (const t of items) {
    const when = (t.due < day ? "seit " : "") + (t.due === day ? "heute" : fmt(t.due, { weekday: "short", day: "numeric", month: "numeric" })) + (t.time ? " · " + t.time + " Uhr" : "");
    const del = remove(t); del.ariaLabel = t.name + " löschen";
    const card = t.due <= day ? quest(t, when + " · +15 XP") : el("div", "q", el("span", "e", "🕓"), el("span", "n", t.name, el("small", "", when)));
    card.style.cssText = "margin:0;flex:1";
    const line = el("div", "todo", card, t.doneAt == null ? mover(t.name, to => { S.todos.find(x => x.id === t.id).date = isoOf(to); }) : "", del); root.append(line);
  }
  const name = el("input"), date = el("input"), time = el("input");
  name.placeholder = "Was steht an?"; name.maxLength = 60; date.type = "date"; date.value = isoOf(day); time.type = "time"; time.ariaLabel = "Uhrzeit für den Push (optional)"; date.ariaLabel = "Datum";
  root.append(el("div", "card form", name, date, el("p", "sub", "Uhrzeit für den Push (optional)"), time, btn("main", "To-do hinzufügen", () => {
    if (!name.value.trim() || !date.value) return;
    S.todos.push({ id: "t" + Date.now(), name: name.value.trim(), date: date.value, time: time.value }); save(); render(); chime([523, 784]);
  })));
}
// Heute: geplante Quests, Nachholen aus dieser Woche und alles sonst heute Erledigte.
function view() {
  const day = today(), monday = weekStart(day), week = weekPlan(monday, S), now = timedPlan(day, S);
  // Eine Wochenquest, die schon an einem anderen Tag erledigt wurde, muss heute nicht nochmal.
  const planned = now.quests.filter(x => !x.weeks || doneOn(day, x.id) || doneDay(x.id, monday, day - 1) == null);
  const late = [];
  for (const d of week.slice(0, day - monday)) for (const x of d.quests)
    if (x.weeks && (doneOn(day, x.id) || doneDay(x.id, monday, day - 1) == null) && !late.some(l => l.id === x.id)) late.push({ ...x, from: d.day });
  const extra = allQuests(S).filter(x => doneOn(day, x.id) && ![...planned, ...late].some(p => p.id === x.id));
  const rooms = weekPlan(monday, { ...S, moved: {} }).flatMap(d => d.quests).filter(x => x.room);
  return { day, monday, week, shift: now.shift, planned, late, extra, rooms, roomsDone: rooms.filter(x => doneDay(x.id, monday, monday + 6) != null).length };
}
function celebrate(text, at) {
  const p = $("pop"); p.textContent = text; p.classList.remove("go"); void p.offsetWidth; p.classList.add("go");
  const r = at?.getBoundingClientRect(); if (!r) return;
  for (let i = 0; i < 24; i++) {
    const c = el("i", "conf");
    c.style.cssText = `left:${r.right - 30}px;top:${r.top + r.height / 2}px;background:${["#b8f35a", "#5ad1f3", "#ffcf5a", "#ff7eb6"][i % 4]};--x:${(Math.random() - .7) * 260}px;--y:${(Math.random() - .5) * 280}px`;
    document.body.append(c); setTimeout(() => c.remove(), 950);
  }
}
function toggle(x, at) {
  const day = today(), before = level(), log = S.log[day] ||= {};
  let msg = "", sound = [330];
  if (log[x.id] != null) { S.xp -= log[x.id]; delete log[x.id]; }
  else {
    // Combo: jede weitere Quest am selben Tag bringt 2 XP mehr (höchstens 10). Gold zählt doppelt.
    const combo = Object.keys(log).length, gold = goldId(day, timedPlan(day, S).quests) === x.id;
    const xp = x.xp * (gold ? 2 : 1) + Math.min(combo, 5) * 2;
    log[x.id] = xp; S.xp += xp; msg = (gold ? "🌟 " : "") + "+" + xp + " XP" + (combo ? " · Combo ×" + (combo + 1) : "");
    sound = [523 + Math.min(combo, 5) * 60, 784 + Math.min(combo, 5) * 80];
  }
  const v = view();
  // Boni: ganzer Tag erledigt, Wochenboss besiegt. Beide werden beim Zurücknehmen wieder abgezogen.
  for (const [book, key, amount, met, text] of [
    [S.bonus, day, BONUS, v.planned.length > 0 && v.planned.every(p => doneOn(day, p.id)), "Tag geschafft! +" + BONUS],
    [S.boss, v.monday, BOSS_XP, v.rooms.length > 0 && v.roomsDone === v.rooms.length, "Boss besiegt! +" + BOSS_XP]]) {
    if (met && !book[key]) { book[key] = amount; S.xp += amount; msg = text + " XP"; }
    else if (!met && book[key]) { S.xp -= book[key]; delete book[key]; }
  }
  if (x.room) {
    const key = v.monday + "-" + x.room, met = v.rooms.filter(r => r.room === x.room).every(r => doneDay(r.id, v.monday, v.monday + 6) != null);
    if (met && !S.roomBonus[key]) { S.roomBonus[key] = ROOM_BONUS; S.xp += ROOM_BONUS; msg = ROOMS[x.room][1] + " blitzblank! +" + ROOM_BONUS; sound = [523, 659, 784, 1047]; }
    else if (!met && S.roomBonus[key]) { S.xp -= S.roomBonus[key]; delete S.roomBonus[key]; }
  }
  S.xp = Math.max(0, S.xp);
  if (level() > before) msg = "Level " + level() + "! 🎉";
  save(); render(); chime(sound);
  if (msg) celebrate(msg, at);
}
function quest(x, meta, gold) {
  const done = doneOn(today(), x.id);
  const b = el("button", "q" + (done ? " done" : "") + (gold ? " gold" : ""), el("span", "e", x.icon), el("span", "n", x.name, el("small", "", meta)), el("span", "c", done ? "✓" : ""));
  b.setAttribute("aria-pressed", done);
  b.onclick = () => toggle(x, b);
  return b;
}
// Verschieben: ein Blatt mit den Zielen. items = [{ id, from }] oder ein einmaliges To-do.
function moveQuest(id, from, to) {
  const hit = Object.keys(S.moved).filter(k => S.moved[k] === from && k.slice(k.indexOf("-") + 1) === id);
  for (const key of [...hit, from + "-" + id]) { if (+key.slice(0, key.indexOf("-")) === to) delete S.moved[key]; else S.moved[key] = to; }
}
function askMove(name, apply) {
  const day = today(), free = [...Array(28)].map((_, i) => day + 1 + i).find(d => shiftOn(d, S.start) === "-");
  const sheet = el("dialog", "card"), date = el("input");
  date.type = "date"; date.min = isoOf(day); date.value = isoOf(day + 1); date.ariaLabel = "Neues Datum";
  const go = to => { sheet.close(); apply(to); save(); render(); celebrate("Verschoben auf " + fmt(to, { weekday: "short", day: "numeric", month: "numeric" })); };
  sheet.append(el("b", "", "⏭ " + name), btn("main", "Morgen", () => go(day + 1)), btn("ghost", "Nächster freier Tag (" + fmt(free, { weekday: "short", day: "numeric", month: "numeric" }) + ")", () => go(free)),
    date, btn("ghost", "Auf dieses Datum", () => { if (date.value && dayNumber(date.value) >= day) go(dayNumber(date.value)); }), btn("ghost", "Abbrechen", () => sheet.close()));
  sheet.onclose = () => sheet.remove();
  document.body.append(sheet); sheet.showModal();
}
function mover(label, apply) { const b = btn("chip", "⏭", () => askMove(label, apply)); b.ariaLabel = label + " verschieben"; return b; }
function movable(x, meta, from, gold) {
  const card = quest(x, meta, gold);
  if (doneOn(today(), x.id)) return card;
  card.style.cssText = "margin:0;flex:1";
  return el("div", "todo", card, mover(x.name, to => moveQuest(x.id, from, to)));
}
const title = text => el("h2", "", text);
const bar = share => { const i = el("i"); i.style.width = Math.round(share * 100) + "%"; return el("div", "bar", i); };

// Raum-Schritte gebündelt unter dem Raumnamen, alles andere darunter.
function grouped(list, meta) {
  const out = [], v = view();
  for (const [room, [icon, label]] of Object.entries(ROOMS)) {
    const steps = list.filter(x => x.room === room);
    if (!steps.length) continue;
    const all = v.rooms.filter(x => x.room === room), done = all.filter(x => doneDay(x.id, v.monday, v.monday + 6) != null).length;
    // Frühere Schritte, die noch offen sind und hier nicht stehen, gehören zuerst erledigt.
    const order = ROOMS[room][2].map(s => room + "-" + s[0]);
    const first = all.filter(x => !steps.some(s => s.id === x.id) && order.indexOf(x.id) < order.indexOf(steps[0].id) && doneDay(x.id, v.monday, v.monday + 6) == null)
      .sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
    const open = steps.filter(x => !doneOn(v.day, x.id));
    out.push(el("h3", "", icon + " " + label, el("span", "sub", done + "/" + all.length, " ", open.length ? mover("Raum " + label, to => open.forEach(x => moveQuest(x.id, x.from ?? v.day, to))) : "")), bar(done / all.length),
      first.length ? el("p", "sub", "Vorher noch offen: " + first.map(x => x.name).join(", ")) : "", ...steps.map(meta));
  }
  const rest = list.filter(x => !x.room);
  if (rest.length) out.push(el("h3", "", "Außerdem"), ...rest.map(meta));
  return out;
}
// Foto verkleinern und nur auf diesem Gerät speichern.
async function choosePhoto(file) {
  try {
    const img = await createImageBitmap(file), side = Math.min(img.width, img.height), c = document.createElement("canvas");
    c.width = c.height = 480;
    c.getContext("2d").drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 480, 480);
    S.petPhoto = c.toDataURL("image/jpeg", .82); save(); render();
  } catch { $("note").textContent = "Das Foto ließ sich nicht laden."; }
}
// Tages-Challenge: wechselt täglich, an Schichttagen kürzer (5 statt 15 Minuten).
const CHALLENGES = [["⚡", "Blitzrunde: Räum auf, so viel du schaffst"], ["🎵", "Aufräumen, solange deine Lieblingssongs laufen"], ["🧺", "Alles, was rumliegt, zurück an seinen Platz"],
  ["📵", "Handy weg und eine Quest am Stück durchziehen"], ["🗑️", "Ausmist-Jagd: Finde Dinge, die wegkönnen"], ["✨", "Nimm dir eine Fläche vor und mach sie komplett frei"], ["🐾", "Pookie-Zeit: Spielen ohne Ablenkung"]];
let timerEnd = 0, timer;
const clock = () => { const s = Math.max(0, Math.round((timerEnd - Date.now()) / 1000)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
function startTimer(minutes) {
  timerEnd = Date.now() + minutes * 60000; chime([440, 660]); clearInterval(timer);
  timer = setInterval(() => {
    const e = $("clock"); if (e) e.textContent = "⏱️ " + clock();
    if (Date.now() >= timerEnd) { clearInterval(timer); timerEnd = 0; chime([784, 988, 1175]); celebrate("Zeit ist um! ⏰"); render(); }
  }, 500);
  render();
}
function challengeSection(v, root) {
  const [icon, text] = CHALLENGES[v.day % CHALLENGES.length], minutes = v.shift === "-" ? 15 : 5;
  const x = { id: "challenge", icon, name: text, xp: 25 };
  const card = quest(x, minutes + " Minuten · +25 XP"), start = btn("ghost", timerEnd ? "⏱️ " + clock() : "Timer starten (" + minutes + " Min.)", () => startTimer(minutes));
  start.id = "clock";
  root.append(title("Challenge des Tages"), card, doneOn(v.day, "challenge") ? "" : start);
  // Wochen-Challenges zählen automatisch mit; die Belohnung holst du selbst ab.
  const days = [0, 1, 2, 3, 4, 5, 6].map(i => Object.keys(S.log[v.monday + i] || {}));
  const goals = [["w30", "🏅", "30 Quests in dieser Woche", days.flat().length, 30, 60], ["d5", "📆", "An 5 Tagen mindestens eine Quest", days.filter(d => d.length).length, 5, 50],
    ["ch3", "🎯", "3 Tages-Challenges schaffen", days.filter(d => d.includes("challenge")).length, 3, 50]];
  root.append(title("Wochen-Challenges"), el("div", "card", ...goals.map(([id, i, name, have, need, xp]) => {
    const key = v.monday + "-" + id, got = S.claimed[key], claim = btn("chip", got ? "✓" : "+" + xp + " XP", () => { S.claimed[key] = xp; S.xp += xp; save(); render(); chime([659, 880, 1047]); celebrate("+" + xp + " XP 🏅"); });
    claim.disabled = got || have < need; claim.style.opacity = claim.disabled ? .45 : 1;
    return el("div", "row", el("div", "grow", i + " " + name, bar(Math.min(1, have / need)), el("span", "sub", Math.min(have, need) + "/" + need)), claim);
  })));
}
const PAGES = {
  today(v, root) {
    const done = v.planned.filter(x => doneOn(v.day, x.id)).length;
    const ring = el("div", "ring", el("div", "", done + "/" + v.planned.length)); ring.style.setProperty("--p", v.planned.length ? done / v.planned.length * 100 : 100);
    root.append(el("h1", "", SHIFTS[v.shift].name), el("p", "sub", fmt(v.day, { weekday: "long", day: "numeric", month: "long" }) + " · morgen: " + SHIFTS[shiftOn(v.day + 1, S.start)].short),
      el("div", "card hero", ring, el("div", "", el("b", "", "Level " + level() + " · " + TITLES[Math.min(TITLES.length - 1, Math.floor((level() - 1) / 3))]),
        el("div", "chips", el("span", "chip", "⚡ " + S.xp + " XP"), el("span", "chip", "🔥 " + streak() + " Tage"), el("span", "chip", "🪙 " + coins())), bar(S.xp % PER_LEVEL / PER_LEVEL))));
    // Begleiter: wächst mit dem Level, seine Laune hängt vom heutigen Fortschritt ab.
    const share = v.planned.length ? done / v.planned.length : 1;
    const mood = S.petName + (share === 1 ? " schnurrt. Du bist großartig!" : share >= .5 ? ": Mehr als die Hälfte, weiter so!" : done ? " schaut dir neugierig zu." : " wartet auf euer Abenteuer …");
    const pet = btn("pet", S.petPhoto ? "" : "🐱", () => { chime([880, 988]); celebrate(share === 1 ? "💖" : "🐾", pet); });
    pet.ariaLabel = S.petName + " streicheln";
    if (S.petPhoto) { const img = el("img"); img.src = S.petPhoto; img.alt = S.petName; pet.append(img); pet.classList.add("photo"); pet.style.borderColor = FRAMES[Math.min(FRAMES.length - 1, Math.floor((level() - 1) / 3))]; }
    else root.append(btn("ghost", "📷 Foto von " + S.petName + " auswählen", () => { tab = "setup"; render(); }));
    root.append(el("div", "card stage", el("div", "bubble", mood), pet, el("div", "loot", Object.keys(S.items).join(" "))));
    if (S.bonus[v.day]) {
      const got = S.chests[v.day];
      const chest = got ? el("p", "card", "Heutige Beute: " + got.icon + " " + got.text) : btn("chest", "🎁 Beutetruhe öffnen", () => openChest(chest));
      root.append(chest);
    }
    if (v.rooms.length) {
      const left = v.rooms.length - v.roomsDone;
      root.append(title("Wochenboss"), el("div", "card", el("b", "", left ? "👾 Der Staubkoloss" : "🏆 Staubkoloss besiegt"),
        el("p", "sub", left ? `Noch ${left} von ${v.rooms.length} Putz-Schritten bis Sonntag · ${BOSS_XP} XP Beute` : "Die ganze Wohnung ist diese Woche sauber."), bar(left / v.rooms.length)));
    }
    challengeSection(v, root);
    root.append(title(done === v.planned.length ? "Alles erledigt 🎉" : "Deine Quests"), ...grouped(v.planned, x => { const gold = x.id === goldId(v.day, timedPlan(v.day, S).quests); return movable(x, `${x.at} Uhr · ${gold ? "🌟 doppelte XP: +" + x.xp * 2 : "+" + x.xp + " XP"}`, v.day, gold); }));
    if (v.extra.length) root.append(title("Bonus"), ...v.extra.map(x => quest(x, `+${x.xp} XP`)));
    todoSection(v, root);
    // Nachholen steht ganz unten und ist zugeklappt, damit heute übersichtlich bleibt.
    if (v.late.length) {
      const open = v.late.filter(x => !doneOn(v.day, x.id)).length;
      const box = el("details", "", el("summary", "card", "⏳ Nachholen (" + open + ")"), ...grouped(v.late, x => movable(x, `von früher in der Woche · +${x.xp} XP`, x.from)));
      box.open = lateOpen; box.ontoggle = () => { lateOpen = box.open; };
      root.append(box);
    }
  },
  week(v, root) {
    root.append(el("h1", "", "Deine Woche"), el("p", "sub", "Freie Tage tragen mehr, Schichttage weniger."));
    for (const d of weekPlan(v.monday, S).concat(weekPlan(v.monday + 7, S)).filter(d => d.day >= v.day).slice(0, 8))
      root.append(title(fmt(d.day, { weekday: "long", day: "numeric", month: "numeric" }) + " · " + SHIFTS[d.shift].short),
        el("div", "card", ...(d.quests.length ? d.quests.map(x => el("div", "row", el("span", "", x.icon + " " + (x.room ? ROOMS[x.room][1] + ": " : "") + x.name), el("span", "", el("span", "sub", "+" + x.xp + " "), mover(x.name, to => moveQuest(x.id, d.day, to))))) : [el("p", "sub", "Nichts geplant")])));
    const cal = el("div", "grid"); cal.style.gridTemplateColumns = "repeat(7,1fr)";
    for (let d = v.monday; d < v.monday + 35; d++) cal.append(el("div", "badge card", fmt(d, { day: "numeric", month: "numeric" }), el("br"), SHIFTS[shiftOn(d, S.start)].short));
    root.append(title("Schichtkalender"), cal);
  },
  quests(v, root) {
    root.append(el("h1", "", "Alle Quests"), el("p", "sub", "Antippen erledigt. Der Haken rechts schaltet eine Quest für den Plan an oder aus."));
    const all = allQuests(S);
    for (const cat of [...new Set(all.map(x => x.cat))]) {
      root.append(title(cat));
      for (const x of all.filter(x => x.cat === cat)) {
        const on = S.on[x.id] ?? !x.off, check = el("input"); check.type = "checkbox"; check.checked = on; check.ariaLabel = x.name + " aktiv";
        check.onchange = () => { S.on[x.id] = check.checked; save(); render(); };
        const card = quest(x, (x.every ? (x.every === 1 ? "täglich" : "alle " + x.every + " Tage") : x.weeks === 1 ? "wöchentlich" : "alle " + x.weeks + " Wochen") + " · +" + x.xp + " XP");
        card.style.margin = 0; card.disabled = !on;
        const line = el("div", "", card, check); line.style.cssText = "display:flex;gap:12px;align-items:center;margin-bottom:8px";
        root.append(line);
        if (x.cat === "Eigene") root.append(btn("ghost", "„" + x.name + "“ löschen", () => { S.custom = S.custom.filter(c => c.id !== x.id); save(); render(); }));
      }
    }
    const name = el("input"), rhythm = el("select"); name.placeholder = "Name der Quest"; name.maxLength = 60;
    for (const [value, text] of [["every:1", "täglich"], ["every:3", "alle 3 Tage"], ["weeks:1", "wöchentlich"], ["weeks:4", "monatlich"]]) { const o = el("option", "", text); o.value = value; rhythm.append(o); }
    root.append(title("Eigene Quest"), el("div", "card", name, " ", rhythm, btn("main", "Hinzufügen", () => {
      if (!name.value.trim()) return;
      const [key, n] = rhythm.value.split(":"); S.custom.push({ id: "c" + Date.now(), name: name.value.trim(), [key]: +n }); save(); render();
    })));
  },
  hero(v, root) {
    const entries = Object.values(S.log).flatMap(l => Object.keys(l)), count = ids => entries.filter(id => ids.includes(id)).length;
    const week = [6, 5, 4, 3, 2, 1, 0].map(i => ({ day: v.day - i, xp: Object.values(S.log[v.day - i] || {}).reduce((a, b) => a + b, 0) })), max = Math.max(50, ...week.map(w => w.xp));
    root.append(el("h1", "", "Dein Held"), title("Letzte 7 Tage"), el("div", "card chart", ...week.map(w => { const i = el("i"); i.style.height = w.xp / max * 75 + "%"; return el("div", "", String(w.xp), i, fmt(w.day, { weekday: "short" })); })));
    const badges = [["🌱", "Erste Quest", entries.length >= 1], ["🔥", "3 Tage Serie", streak() >= 3], ["☄️", "14 Tage Serie", streak() >= 14],
      ["👾", "Erster Boss", Object.keys(S.boss).length >= 1], ["🐉", "10 Bosse", Object.keys(S.boss).length >= 10], ["🐈", "25 Katzen-Quests", count(QUESTS.filter(x => x.cat === "Katzen").map(x => x.id)) >= 25],
      ["🧽", "100 Putz-Schritte", count(QUESTS.filter(x => x.room).map(x => x.id)) >= 100], ["💯", "100 Quests", entries.length >= 100], ["👑", "Level 10", level() >= 10]];
    root.append(title("Abzeichen"), el("div", "grid", ...badges.map(([icon, text, got]) => el("div", "card badge" + (got ? "" : " locked"), el("b", "", icon), text))));
    root.append(title("Sammlung " + Object.keys(S.items).length + "/" + ITEMS.length), el("div", "grid", ...ITEMS.map(([icon, name, r]) => el("div", "card badge" + (S.items[icon] ? "" : " locked"), el("b", "", S.items[icon] ? icon : "❔"), S.items[icon] ? name : RARITY[r]))));
    root.append(title("Belohnungen · 🪙 " + coins()), ...S.rewards.map((r, i) => {
      const buy = btn("chip", "🪙 " + r.cost, () => { S.spent += r.cost; save(); render(); chime([659, 880]); celebrate("Gönn dir! 🎁", buy); }); buy.disabled = coins() < r.cost; buy.style.opacity = buy.disabled ? .4 : 1;
      return el("div", "row", el("span", "", "🎁 " + r.name), el("span", "", buy, btn("", "✕", () => { S.rewards.splice(i, 1); save(); render(); })));
    }));
    const name = el("input"), cost = el("input"); name.placeholder = "Neue Belohnung"; cost.type = "number"; cost.value = 200; cost.style.width = "90px";
    root.append(el("div", "card", name, " ", cost, btn("ghost", "Hinzufügen", () => { if (name.value.trim() && cost.value > 0) { S.rewards.push({ name: name.value.trim(), cost: +cost.value }); save(); render(); } })));
  },
  setup(v, root) {
    root.append(el("h1", "", "Mehr"), title("Erste Erinnerung je Schicht"), el("p", "sub", "Jede weitere Quest folgt mit Abstand, jede mit eigenem Push."),
      el("div", "card", ...Object.entries(SHIFTS).map(([key, s]) => {
        const input = el("input"); input.type = "time"; input.value = S.first[key] || s.first; input.onchange = () => { if (input.value) { S.first[key] = input.value; save(); render(); } };
        return el("label", "row", s.name, input);
      })));
    const date = el("input"); date.type = "date"; date.value = S.start; date.onchange = () => { if (date.value) { S.start = date.value; save(); render(); } };
    root.append(title("Schichtplan"), el("div", "card", el("label", "row", "1. Tag des 3er-Frühblocks", date)), title("Push"));
    const standalone = navigator.standalone || matchMedia("(display-mode: standalone)").matches;
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !standalone)
      root.append(el("p", "card", "Push geht erst, wenn die App auf dem Home-Bildschirm liegt: in Safari auf „Teilen“, dann „Zum Home-Bildschirm“, und über das Icon öffnen."));
    else {
      root.append(btn("main", S.sub ? "Push neu verbinden" : "Push einschalten", enablePush));
      if (S.sub) {
        const config = pushConfig(), area = el("textarea"); area.readOnly = true; area.value = config;
        const copy = btn("main", "Code kopieren", async () => { try { await navigator.clipboard.writeText(config); S.copied = config; save(); render(); celebrate("Kopiert"); } catch { area.select(); } });
        const link = el("a", "", "GitHub-Secret öffnen"); link.href = "https://github.com/L3on15/sidequest/settings/secrets/actions";
        root.append(area, copy, el("ol", "", el("li", "", link), el("li", "", "PUSH_CONFIG neu anlegen oder ersetzen, Code einfügen, speichern."), el("li", "", "Zum Testen unter Actions „Erinnerungen“ → „Run workflow“.")), el("p", "sub", "Gib diesen Code niemandem."));
      }
    }
    const sound = el("input"); sound.type = "checkbox"; sound.checked = !S.mute; sound.onchange = () => { S.mute = !sound.checked; save(); chime([523, 784]); };
    const petName = el("input"), photo = el("input"); petName.value = S.petName; petName.maxLength = 20; petName.onchange = () => { S.petName = petName.value.trim() || "Pookie"; save(); render(); };
    photo.type = "file"; photo.accept = "image/*"; photo.onchange = () => photo.files[0] && choosePhoto(photo.files[0]);
    root.append(title("Begleiterin"), el("div", "card form", el("label", "row", "Name", petName), el("p", "sub", "Foto (bleibt nur auf diesem iPhone)"), photo));
    const bundle = el("input"); bundle.type = "checkbox"; bundle.checked = S.bundle; bundle.onchange = () => { S.bundle = bundle.checked; save(); render(); };
    root.append(title("Weniger Pushes"), el("div", "card", el("label", "row", "Ein Push pro Raum statt pro Schritt", bundle)));
    root.append(title("Spiel"), el("div", "card", el("label", "row", "Soundeffekte", sound)));
    const restore = el("textarea"); restore.placeholder = "Sicherung hier einfügen";
    root.append(title("Sicherung"), el("p", "sub", "Dein Fortschritt liegt nur auf diesem iPhone."),
      btn("ghost", "Sicherung kopieren", async () => { const { vapid, sub, copied, ...data } = S; try { await navigator.clipboard.writeText(JSON.stringify(data)); celebrate("Kopiert"); } catch { restore.value = JSON.stringify(data); } }),
      restore, btn("ghost", "Sicherung einspielen", () => {
        try { const data = JSON.parse(restore.value); if (typeof data.xp !== "number" || !data.log) throw 0; S = { ...S, ...data }; save(); render(); }
        catch { $("note").textContent = "Das ist keine gültige Sicherung."; }
      }));
  },
};
const pushConfig = () => JSON.stringify({ ...S.vapid, subscription: S.sub, start: S.start, first: S.first, on: S.on, custom: S.custom, todos: S.todos.filter(t => dayNumber(t.date) >= today()), bundle: S.bundle || undefined, moved: upcomingMoves(S.moved), tz: Intl.DateTimeFormat().resolvedOptions().timeZone });
const upcomingMoves = moved => Object.fromEntries(Object.entries(moved || {}).filter(([, to]) => to >= today()));
// Abgelaufene To-dos und Verschiebungen zählen nicht als Änderung.
function changed() {
  try {
    const old = JSON.parse(S.copied), now = JSON.parse(pushConfig());
    const todos = (old.todos || []).filter(t => dayNumber(t.date) >= today());
    delete old.todos;
    old.moved = upcomingMoves(old.moved); now.moved = upcomingMoves(now.moved);
    const nowTodos = now.todos; delete now.todos;
    return JSON.stringify(old) !== JSON.stringify(now) || JSON.stringify(todos) !== JSON.stringify(nowTodos);
  } catch { return true; }
}
const b64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64 = text => Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
// Das Schlüsselpaar entsteht auf dem Gerät; der private Teil kommt nur in dein GitHub-Secret.
async function enablePush() {
  try {
    if (await Notification.requestPermission() !== "granted") throw new Error("Mitteilungen wurden nicht erlaubt.");
    if (!S.vapid) {
      const k = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
      S.vapid = { publicKey: b64(await crypto.subtle.exportKey("raw", k.publicKey)), privateKey: (await crypto.subtle.exportKey("jwk", k.privateKey)).d };
      save();
    }
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: unb64(S.vapid.publicKey) });
    S.sub = sub.toJSON(); save(); render();
  } catch (e) { $("note").textContent = "Push ging nicht: " + e.message; }
}
function render() {
  const root = $("view"), v = view();
  root.replaceChildren();
  if (S.sub && S.copied && changed()) root.append(btn("ghost", "⚠️ Einstellungen geändert: Push-Code neu kopieren", () => { tab = "setup"; render(); }));
  PAGES[tab](v, root);
  document.querySelector("nav").replaceChildren(...TABS.map(([id, icon, text]) => {
    const b = btn("", text, () => { tab = id; render(); scrollTo(0, 0); }); b.prepend(el("span", "", icon)); b.setAttribute("aria-selected", id === tab); return b;
  }));
}
// Stand der ersten Version übernehmen (XP, Push, Startdatum, heutige Haken).
try {
  const old = JSON.parse(localStorage.getItem("sidequest") || "{}");
  if (!old.log && old.done) {
    old.log = {};
    for (const [id, d] of Object.entries(old.done)) (old.log[d] ||= {})[id] = QUESTS.find(x => x.id === id)?.xp || 0;
    delete old.done; delete old.prev; delete old.days; delete old.times; delete old.bonusDay; delete old.extra; delete old.extraDay;
    if (old.sub) old.copied = "alt";
  }
  S = { ...S, ...old };
} catch {}
document.addEventListener("visibilitychange", () => { if (!document.hidden) render(); });
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");
navigator.storage?.persist?.();
render();
