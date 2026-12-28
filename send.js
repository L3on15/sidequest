// Läuft in GitHub Actions: schickt fällige Erinnerungen an das Gerät aus PUSH_CONFIG.
const fs = require("fs");
const { SHIFTS, TIMES, shiftOn } = require("./core.js");
const WINDOW = 240; // Minuten, in denen eine verspätete Erinnerung noch rausgeht

function dueMessages(cfg, now, sent) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: cfg.tz || "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .formatToParts(now).map(x => [x.type, x.value]));
  const date = `${p.year}-${p.month}-${p.day}`, day = Date.parse(date + "T00:00:00Z") / 86400000, minute = +p.hour * 60 + +p.minute;
  const times = { ...TIMES, ...cfg.times }, shift = shiftOn(day, cfg.start || "2027-01-08");
  const slots = [{ id: date + "-tag", at: times[shift], title: "⚔️ " + SHIFTS[shift][0], body: "Deine Sidequests für heute warten." }];
  if (new Date(day * 86400000).getUTCDay() === 0) slots.push({ id: date + "-so", at: times.so, title: "🏁 Räume-Check", body: "Sind diese Woche alle 6 Räume geschafft?" });
  return slots.filter(s => { const [h, m] = s.at.split(":"), late = minute - (h * 60 + +m); return late >= 0 && late < WINDOW && !sent.includes(s.id); });
}
module.exports = { dueMessages };

async function main() {
  if (!process.env.PUSH_CONFIG) return console.log("PUSH_CONFIG fehlt noch, nichts zu tun.");
  const webpush = require("web-push"), cfg = JSON.parse(process.env.PUSH_CONFIG), file = ".state/sent.json";
  const sent = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : [];
  const messages = process.env.TEST === "true" ? [{ title: "Sidequest", body: "Testnachricht: Push funktioniert." }] : dueMessages(cfg, new Date(), sent);
  webpush.setVapidDetails("https://github.com/L3on15/sidequest", cfg.publicKey, cfg.privateKey);
  for (const m of messages) {
    await webpush.sendNotification(cfg.subscription, JSON.stringify({ title: m.title, body: m.body }), { TTL: 4 * 3600, urgency: "high" });
    if (m.id) sent.push(m.id);
    console.log("gesendet");
  }
  fs.mkdirSync(".state", { recursive: true });
  fs.writeFileSync(file, JSON.stringify(sent.slice(-20)));
}
if (require.main === module) main().catch(e => { console.error("Senden fehlgeschlagen:", e.statusCode || e.message); process.exit(1); });
