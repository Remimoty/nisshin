// Prépare public/francais.bin : tous les mots français, en un filtre de Bloom. On y demande « ce mot existe-t-il ? », rien d'autre.
// Usage : npm pack an-array-of-french-words, puis node essais/outils/mots.mjs package/index.json     (licence MIT)
import { readFileSync, writeFileSync } from "node:fs";
const mots = new Set(
  JSON.parse(readFileSync(process.argv[2], "utf8")).map(m =>
    m.toLowerCase().replaceAll("œ", "oe").replaceAll("æ", "ae"),
  ),
);
// La liste ignore ce que l'on emprunte tous les jours.
for (const m of "karting metal métal rush timelapse vlog drone burger sushi manga anime weekend week end mail mails sms internet wifi ok smartphone selfie youtube freelance coworking zen yoga cool fun boulot apéro resto ciné appli applis podcast playlist streaming sensei dojo karaté aïkido samouraï kimono bonsaï ikigai".split(
  " ",
))
  mots.add(m);
const BITS = mots.size * 16,
  filtre = new Uint8Array(Math.ceil(BITS / 8));
/** Le même calcul que dans src/outils/francais.ts. */
const places = mot => {
  let a = 2166136261,
    b = 5381;
  for (const c of mot) {
    a = Math.imul(a ^ c.codePointAt(0), 16777619) >>> 0;
    b = (Math.imul(b, 33) + c.codePointAt(0)) >>> 0;
  }
  return Array.from({ length: 8 }, (_, i) => (a + i * ((b | 1) >>> 0)) % (filtre.length * 8));
};
for (const mot of mots) for (const p of places(mot)) filtre[p >> 3] |= 1 << (p & 7);
writeFileSync("public/francais.bin", filtre);
console.log(`${mots.size} mots, ${Math.round(filtre.length / 1024)} Ko`);
