// 28-Tage-Rhythmus ab dem ersten Tag des 3er-Frühblocks. F früh, S spät, N Nacht, - frei.
const PATTERN = "FFFSSNN---FFSSNNN--FFSSSNN--";
const SHIFTS = { F: ["Frühschicht", "Früh", 2], S: ["Spätschicht", "Spät", 2], N: ["Nachtschicht", "Nacht", 1], "-": ["Frei", "Frei", 4] };
const TIMES = { F: "15:00", S: "10:00", N: "16:00", "-": "10:00", so: "18:00" };
// day = Tage seit 1.1.1970, start = "JJJJ-MM-TT"
const shiftOn = (day, start) => PATTERN[(((day - Date.parse(start + "T00:00:00Z") / 86400000) % 28) + 28) % 28];
if (typeof module !== "undefined") module.exports = { SHIFTS, TIMES, shiftOn };
