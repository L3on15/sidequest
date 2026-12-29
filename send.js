// Läuft in GitHub Actions: schickt für jede fällige Quest eine eigene Mitteilung.
const fs = require("fs");
const { ROOMS, SHIFTS, dayNumber, timedPlan, goldId } = require("./core.js");
const WINDOW = 180; // Minuten, in denen eine verspätete Erinnerung noch rausgeht

function dueMessages(cfg, now, sent) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: cfg.tz || "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .formatToParts(now).map(x => [x.type, x.value]));
  const date = `${p.year}-${p.month}-${p.day}`, minute = +p.hour * 60 + +p.minute, plan = timedPlan(dayNumber(date), cfg), gold = goldId(dayNumber(date), plan.quests);
  const once = (cfg.todos || []).filter(t => t.date === date).map(t => ({ id: t.id, icon: "📌", name: t.name, xp: 15, at: t.time || (cfg.first || {})[plan.shift] || SHIFTS[plan.shift].first }));
  // Auf Wunsch nur ein Push pro Raum, mit allen Schritten im Text.
  const list = cfg.bundle ? plan.quests.filter(x => !x.room) : plan.quests;
  const bundles = !cfg.bundle ? [] : Object.entries(ROOMS).map(([room, [icon, label]]) => {
    const steps = plan.quests.filter(x => x.room === room);
    return steps.length && { id: "raum-" + room, icon, name: label, xp: steps.reduce((n, x) => n + x.xp, 0), at: steps[0].at, text: steps.map(x => x.name).join(", ") };
  }).filter(Boolean);
  return list.concat(bundles, once).map(x => {
    const [h, m] = x.at.split(":");
    return { id: date + "-" + x.id, late: minute - (h * 60 + +m), title: x.icon + " " + (x.room ? ROOMS[x.room][1] + ": " : "") + x.name, body: x.text ? x.text : x.id === gold ? `🌟 Goldene Quest: +${x.xp * 2} XP` : `+${x.xp} XP · ${SHIFTS[plan.shift].name}` };
  }).filter(x => x.late >= 0 && x.late < WINDOW && !sent.includes(x.id));
}
module.exports = { dueMessages };

async function main() {
  if (!process.env.PUSH_CONFIG) return console.log("PUSH_CONFIG fehlt noch, nichts zu tun.");
  const webpush = require("web-push"), cfg = JSON.parse(process.env.PUSH_CONFIG), file = ".state/sent.json";
  const sent = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : [];
  const messages = process.env.TEST === "true" ? [{ title: "Sidequest", body: "Testnachricht: Push funktioniert." }] : dueMessages(cfg, new Date(), sent);
  webpush.setVapidDetails("https://github.com/L3on15/sidequest", cfg.publicKey, cfg.privateKey);
  for (const m of messages) {
    await webpush.sendNotification(cfg.subscription, JSON.stringify({ title: m.title, body: m.body }), { TTL: 3 * 3600, urgency: "high" });
    if (m.id) sent.push(m.id);
    console.log("gesendet");
  }
  fs.mkdirSync(".state", { recursive: true });
  fs.writeFileSync(file, JSON.stringify(sent.slice(-100)));
}
if (require.main === module) main().catch(e => { console.error("Senden fehlgeschlagen:", e.statusCode || e.message); process.exit(1); });
