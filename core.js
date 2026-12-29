// Gemeinsame Logik von App und Push-Versand. Der Plan hängt nur von Datum und Einstellungen ab,
// deshalb kennt der Push-Versand dieselben Quests wie die App.
const PATTERN = "FFFSSNN---FFSSNNN--FFSSSNN--"; // ab dem 1. Tag des 3er-Frühblocks: F früh, S spät, N Nacht, - frei
const SHIFTS = {
  F: { name: "Frühschicht", short: "Früh", energy: 3, first: "15:00", gap: 60 },
  S: { name: "Spätschicht", short: "Spät", energy: 3, first: "09:00", gap: 45 },
  N: { name: "Nachtschicht", short: "Nacht", energy: 2, first: "14:00", gap: 60 },
  "-": { name: "Frei", short: "Frei", energy: 13, first: "10:00", gap: 45 },
};
const START = "2027-01-08";
// every: Tage (fester Takt) · weeks: alle n Wochen, auf den passendsten Tag verteilt · off: erst nach dem Einschalten aktiv
const q = (id, icon, name, cat, xp, effort, o) => ({ id, icon, name, cat, xp, effort, ...o });
// Putzliste: jeder Raum in kleinen Schritten, in sinnvoller Reihenfolge (aufräumen, Staub, putzen, saugen). [Kürzel, Name, XP, Aufwand]
const ROOMS = {
  wohn: ["🛋️", "Wohnzimmer", [["spielzeug", "Pookies Spielzeug durchwechseln", 5, 0.5], ["kissen", "Kissen und Decken aufschütteln", 5, 0.5], ["staub", "Staub wischen", 10, 1], ["couch", "Couch absaugen", 10, 0.5], ["kratz", "Kratzbaum und Hängematte absaugen", 10, 0.5], ["futter", "Futterplatz sauber wischen", 5, 0.5], ["teppich", "Spielteppich und Fensterplatz absaugen", 10, 0.5], ["saugen", "Saugen", 10, 1]]],
  kueche: ["🍳", "Küche", [["muell", "Müll rausbringen", 5, 0.5], ["spuel", "Spülmaschine reinigen", 15, 1], ["herd", "Kochfeld und Spüle putzen", 10, 1], ["wischen", "Flächen und Fronten feucht abwischen", 10, 1], ["saugen", "Saugen, auch den Teppich", 10, 1]]],
  gang: ["🚪", "Gang", [["staub", "Staub wischen, auch an der Decke", 15, 1], ["spiegel", "Spiegel putzen", 5, 0.5], ["stufen", "Treppenstufen absaugen", 10, 0.5], ["treppe", "Ecke unter der Treppe absaugen", 10, 0.5], ["saugen", "Staubsaugen", 10, 1]]],
  buero: ["💻", "Büro", [["tisch", "Schreibtisch freiräumen", 10, 0.5], ["muell", "Müll rausbringen", 5, 0.5], ["staub", "Staub wischen", 10, 1], ["rad", "Pookies Laufrad absaugen", 10, 0.5], ["saugen", "Saugen", 10, 1]]],
  bad: ["🛁", "Bad", [["muell", "Müll rausbringen", 5, 0.5], ["abfluss", "Abflüsse reinigen", 10, 0.5], ["dusche", "Dusche und Duschwand putzen", 15, 1.5], ["wc", "Toilette putzen, evtl. neuen WC-Stein", 15, 1], ["armatur", "Armaturen mit Reiniger säubern", 10, 0.5], ["spiegel", "Spiegel putzen", 5, 0.5], ["wischen", "Alles feucht abwischen", 10, 1], ["teppich", "Teppich saugen", 5, 0.5], ["tuch", "ALLE Handtücher wechseln", 10, 0.5]]],
  schlaf: ["🛏️", "Schlafzimmer", [["bett", "Bett machen", 5, 0.5], ["fell", "Felle und Auflage ausschütteln", 5, 0.5], ["schmink", "Schminktisch aufräumen, Spiegel putzen", 10, 0.5], ["staub", "Staub wischen", 10, 1], ["kratz", "Kratzbaum oben absaugen", 10, 0.5], ["saugen", "Saugen", 10, 1]]],
};
const QUESTS = [
  q("klo-clean", "🐾", "Katzenklo sauber machen", "Katzen", 5, 1, { every: 1 }),
  q("brunnen", "⛲", "Katzenbrunnen neu", "Katzen", 10, 1, { every: 3 }),
  q("klo", "🧺", "Katzenklo neu machen", "Katzen", 30, 2, { weeks: 4 }),
  q("napf", "🥣", "Näpfe gründlich spülen", "Katzen", 10, 1, { weeks: 1 }),
  q("spiel", "🧶", "10 Minuten mit den Katzen spielen", "Katzen", 10, 1, { every: 2 }),
  q("geschirr", "🍽️", "Geschirr / Spülmaschine", "Haushalt", 5, 1, { every: 1 }),
  q("waesche", "👕", "Wäsche waschen", "Haushalt", 15, 2, { weeks: 1 }),
  q("waesche2", "🧦", "Wäsche zusammenlegen und wegräumen", "Haushalt", 15, 2, { weeks: 1 }),
  q("bett", "🛌", "Bett frisch beziehen", "Haushalt", 20, 2, { weeks: 2 }),
  q("kuehl", "🧊", "Kühlschrank ausmisten", "Haushalt", 20, 2, { weeks: 2 }),
  q("pfand", "♻️", "Pfand und Altglas wegbringen", "Haushalt", 15, 2, { weeks: 2 }),
  q("fenster", "🪟", "Fenster putzen", "Haushalt", 40, 4, { weeks: 8 }),
  q("ofen", "🔥", "Backofen reinigen", "Haushalt", 30, 3, { weeks: 6 }),
  q("wama", "🫧", "Waschmaschine reinigen", "Haushalt", 20, 2, { weeks: 8 }),
  q("papier", "📄", "Post und Papierkram", "Haushalt", 20, 2, { weeks: 2 }),
  q("lueften", "💨", "Stoßlüften", "Für dich", 5, 0, { every: 1, off: true }),
  q("wasser", "💧", "Genug Wasser trinken", "Für dich", 5, 0, { every: 1, off: true }),
  q("walk", "🚶", "20 Minuten spazieren", "Für dich", 15, 1, { every: 2, off: true }),
  q("sport", "💪", "Sport oder Dehnen", "Für dich", 25, 2, { every: 3, off: true }),
  q("lesen", "📚", "15 Minuten lesen", "Für dich", 10, 0, { every: 1, off: true }),
  q("pflanzen", "🪴", "Pflanzen gießen", "Haushalt", 10, 1, { every: 3, off: true }),
  q("einkauf", "🛒", "Wocheneinkauf", "Haushalt", 20, 3, { weeks: 1, off: true }),
  ...Object.entries(ROOMS).flatMap(([room, [icon, label, steps]]) => steps.map(([key, name, xp, effort]) => q(room + "-" + key, icon, name, label, xp, effort, { weeks: 1, room }))),
];

const DAYMS = 86400000;
const dayNumber = iso => Date.parse(iso + "T00:00:00Z") / DAYMS;
const shiftOn = (day, start) => PATTERN[(((day - dayNumber(start || START)) % 28) + 28) % 28];
const weekStart = day => day - (((day + 3) % 7) + 7) % 7; // Montag
const allQuests = cfg => QUESTS.concat((cfg.custom || []).map(c => ({ icon: "⭐", cat: "Eigene", xp: 15, effort: 1, ...c })));
const sum = list => list.reduce((n, x) => n + x.effort, 0);
const activeQuests = cfg => allQuests(cfg).filter(x => (cfg.on || {})[x.id] ?? !x.off);

// Plan einer Woche: erst die festen Takte, dann die Wochenquests auf den Tag mit der meisten Luft.
function weekPlan(monday, cfg) {
  const days = [0, 1, 2, 3, 4, 5, 6].map(i => ({ day: monday + i, shift: shiftOn(monday + i, cfg.start), quests: [], load: 0 }));
  const week = Math.round((monday - 4) / 7), list = activeQuests(cfg);
  const put = (d, x) => { d.quests.push(x); d.load += x.effort; };
  list.forEach((x, i) => { if (x.every) days.forEach(d => { if ((d.day + i) % x.every === 0) put(d, x); }); });
  const free = (d, x) => SHIFTS[d.shift].energy - d.load - (d.shift === "N" && x.effort > 1 ? 10 : 0);
  const best = x => days.reduce((a, d) => (free(d, x) > free(a, x) ? d : a));
  list.filter((x, i) => x.weeks && !x.room && (week + i) % x.weeks === 0).sort((a, b) => b.effort - a.effort).forEach(x => put(best(x), x));
  // Die Schritte eines Raums bleiben am selben Tag, solange dort noch Luft ist.
  const groups = Object.keys(ROOMS).map(r => list.filter(x => x.room === r));
  for (const steps of groups.sort((a, b) => sum(b) - sum(a))) {
    let day = null;
    const picks = steps.map(x => { if (!day || free(day, x) < x.effort) day = best(x); day.load += x.effort; return day; });
    // Spätere Schritte dürfen nie an einem früheren Tag landen.
    picks.sort((a, b) => a.day - b.day).forEach((d, i) => d.quests.push(steps[i]));
  }
  applyMoves(days, monday, cfg.moved || {}, list);
  return days;
}
// Verschobene Quests: moved["<ursprünglicher Tag>-<id>"] = neuer Tag.
function applyMoves(days, monday, moved, list) {
  const moves = Object.entries(moved).map(([key, to]) => { const at = key.indexOf("-"); return { from: +key.slice(0, at), id: key.slice(at + 1), to }; });
  for (const m of moves) { const d = days[m.from - monday]; if (d) d.quests = d.quests.filter(x => x.id !== m.id); }
  for (const m of moves) { const d = days[m.to - monday], x = list.find(q => q.id === m.id); if (d && x && !d.quests.some(q => q.id === x.id)) d.quests.push(x); }
  // Auch nach dem Verschieben bleiben die Schritte eines Raums in ihrer Reihenfolge.
  const rank = x => ROOMS[x.room][2].findIndex(s => x.room + "-" + s[0] === x.id);
  for (const d of days) for (const room of Object.keys(ROOMS)) {
    const steps = d.quests.filter(x => x.room === room).sort((a, b) => rank(a) - rank(b));
    let i = 0;
    d.quests = d.quests.map(x => (x.room === room ? steps[i++] : x));
  }
}
const dayPlan = (day, cfg) => weekPlan(weekStart(day), cfg)[day - weekStart(day)];

const toMin = t => { const [h, m] = t.split(":"); return h * 60 + +m; };
const toTime = m => String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
// Jede Quest bekommt ihre eigene Uhrzeit, passend zur Schicht (spätestens 21:30).
function timedPlan(day, cfg) {
  const d = dayPlan(day, cfg), s = SHIFTS[d.shift];
  const first = toMin((cfg.first || {})[d.shift] || s.first), n = d.quests.length;
  const gap = n > 1 ? Math.min(s.gap, Math.max(5, Math.floor((21 * 60 + 30 - first) / (n - 1)))) : 0;
  return { ...d, quests: d.quests.map((x, i) => ({ ...x, at: toTime(Math.min(1439, first + i * gap)) })) };
}
// Jeden Tag ist eine Quest golden und bringt doppelte XP.
const goldId = (day, quests) => quests.length ? quests[(day * 7) % quests.length].id : null;
if (typeof module !== "undefined") module.exports = { ROOMS, goldId, SHIFTS, QUESTS, dayNumber, weekStart, weekPlan, timedPlan, allQuests };
