// Gemeinsame Logik von App und Push-Versand. Der Plan hängt nur von Datum und Einstellungen ab,
// deshalb kennt der Push-Versand dieselben Quests wie die App.
const PATTERN = "FFFSSNN---FFSSNNN--FFSSSNN--"; // ab dem 1. Tag des 3er-Frühblocks: F früh, S spät, N Nacht, - frei
const SHIFTS = {
  F: { name: "Frühschicht", short: "Früh", energy: 3, first: "15:00", gap: 60 },
  S: { name: "Spätschicht", short: "Spät", energy: 3, first: "09:00", gap: 45 },
  N: { name: "Nachtschicht", short: "Nacht", energy: 2, first: "14:00", gap: 60 },
  "-": { name: "Frei", short: "Frei", energy: 9, first: "10:00", gap: 80 },
};
const START = "2027-01-08";
// every: Tage (fester Takt) · weeks: alle n Wochen, auf den passendsten Tag verteilt · off: erst nach dem Einschalten aktiv
const q = (id, icon, name, cat, xp, effort, o) => ({ id, icon, name, cat, xp, effort, ...o });
const QUESTS = [
  q("klo-clean", "🐾", "Katzenklo sauber machen", "Katzen", 5, 1, { every: 1 }),
  q("brunnen", "⛲", "Katzenbrunnen neu", "Katzen", 10, 1, { every: 3 }),
  q("klo", "🧺", "Katzenklo neu machen", "Katzen", 30, 2, { weeks: 4 }),
  q("napf", "🥣", "Näpfe gründlich spülen", "Katzen", 10, 1, { weeks: 1 }),
  q("spiel", "🧶", "10 Minuten mit den Katzen spielen", "Katzen", 10, 1, { every: 2 }),
  q("kratz", "🌳", "Kratzbaum und Katzenplätze absaugen", "Katzen", 15, 1, { weeks: 2 }),
  q("kueche", "🍳", "Küche putzen", "Räume", 20, 2, { weeks: 1, room: true }),
  q("bad", "🛁", "Bad putzen", "Räume", 25, 3, { weeks: 1, room: true }),
  q("wohn", "🛋️", "Wohnzimmer putzen", "Räume", 20, 2, { weeks: 1, room: true }),
  q("gang", "🚪", "Gang putzen", "Räume", 10, 1, { weeks: 1, room: true }),
  q("schlaf", "🛏️", "Schlafzimmer putzen", "Räume", 15, 1, { weeks: 1, room: true }),
  q("buero", "💻", "Büro putzen", "Räume", 15, 1, { weeks: 1, room: true }),
  q("geschirr", "🍽️", "Geschirr / Spülmaschine", "Haushalt", 5, 1, { every: 1 }),
  q("waesche", "👕", "Wäsche waschen", "Haushalt", 15, 2, { weeks: 1 }),
  q("waesche2", "🧦", "Wäsche zusammenlegen und wegräumen", "Haushalt", 15, 2, { weeks: 1 }),
  q("muell", "🗑️", "Müll rausbringen", "Haushalt", 10, 1, { every: 4 }),
  q("bett", "🛌", "Bett frisch beziehen", "Haushalt", 20, 2, { weeks: 2 }),
  q("kuehl", "🧊", "Kühlschrank ausmisten", "Haushalt", 20, 2, { weeks: 2 }),
  q("pfand", "♻️", "Pfand und Altglas wegbringen", "Haushalt", 15, 2, { weeks: 2 }),
  q("handtuch", "🧼", "Handtücher wechseln", "Haushalt", 10, 1, { weeks: 1 }),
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
];

const DAYMS = 86400000;
const dayNumber = iso => Date.parse(iso + "T00:00:00Z") / DAYMS;
const shiftOn = (day, start) => PATTERN[(((day - dayNumber(start || START)) % 28) + 28) % 28];
const weekStart = day => day - (((day + 3) % 7) + 7) % 7; // Montag
const allQuests = cfg => QUESTS.concat((cfg.custom || []).map(c => ({ icon: "⭐", cat: "Eigene", xp: 15, effort: 1, ...c })));
const activeQuests = cfg => allQuests(cfg).filter(x => (cfg.on || {})[x.id] ?? !x.off);

// Plan einer Woche: erst die festen Takte, dann die Wochenquests auf den Tag mit der meisten Luft.
function weekPlan(monday, cfg) {
  const days = [0, 1, 2, 3, 4, 5, 6].map(i => ({ day: monday + i, shift: shiftOn(monday + i, cfg.start), quests: [], load: 0 }));
  const week = Math.round((monday - 4) / 7), list = activeQuests(cfg);
  const put = (d, x) => { d.quests.push(x); d.load += x.effort; };
  list.forEach((x, i) => { if (x.every) days.forEach(d => { if ((d.day + i) % x.every === 0) put(d, x); }); });
  list.map((x, i) => ({ x, i })).filter(({ x, i }) => x.weeks && (week + i) % x.weeks === 0)
    .sort((a, b) => b.x.effort - a.x.effort || a.i - b.i)
    .forEach(({ x }) => {
      const free = d => SHIFTS[d.shift].energy - d.load - (d.shift === "N" && x.effort > 1 ? 10 : 0);
      put(days.reduce((best, d) => (free(d) > free(best) ? d : best)), x);
    });
  return days;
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
if (typeof module !== "undefined") module.exports = { goldId, SHIFTS, QUESTS, dayNumber, weekStart, weekPlan, timedPlan, allQuests };
