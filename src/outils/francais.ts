import { anglais } from "./langue";

/* Relire une phrase écrite par la personne : les mots qui n'existent pas, et les fautes qu'on voit à coup sûr. On ne corrige
   jamais à sa place. Tout se lit ici ; la liste des mots est faite par essais/outils/mots.mjs. */

let filtre: Uint8Array | null = null;
async function lireLesMots() {
  if (filtre) return filtre;
  const r = await fetch("francais.bin");
  if (!r.ok) throw Error("absent");
  return (filtre = new Uint8Array(await r.arrayBuffer()));
}

/** Le même calcul que dans essais/outils/mots.mjs. */
function existe(mot: string, dans: Uint8Array) {
  let a = 2166136261,
    b = 5381;
  for (const c of mot) {
    a = Math.imul(a ^ c.codePointAt(0)!, 16777619) >>> 0;
    b = (Math.imul(b, 33) + c.codePointAt(0)!) >>> 0;
  }
  for (let i = 0; i < 8; i++) {
    const p = (a + i * ((b | 1) >>> 0)) % (dans.length * 8);
    if (!(dans[p >> 3] & (1 << (p & 7)))) return false;
  }
  return true;
}

/** Des fautes d'accord sans doute possible, et ce qu'il faudrait écrire. */
const FAUTES: [RegExp, (m: RegExpExecArray) => string][] = [
  // « je suis aller », « j'ai manger » : le verbe d'à côté ne peut pas être à l'infinitif.
  [
    /(?<![\p{L}-])((?:j'ai|je suis|tu as|tu es|il est|elle est|on est|nous avons|nous sommes)(?: (?:pas|plus|jamais|bien|déjà|toujours|enfin|tout))?) (?!super|étranger|léger|boulanger|berger|passager|leader|manager|\p{L}*(?<!oubl|étud|remerc|cr|publ|pr|vér|if)ier)(\p{L}{3,})er(?!\p{L})/iu,
    m => `${m[1]} ${m[2]}é`,
  ],
  [
    /(?<![\p{L}-])(j(?:e |'))(peut|veut|doit|sait|fait|vait|voit|suit|croit|écrit|finit|apprend|prend|tient|vient|met)(?!\p{L})/iu,
    m => {
      const juste: Record<string, string> = { peut: "peux", veut: "veux", vait: "vais", met: "mets" },
        v = m[2].toLowerCase();
      return m[1] + (juste[v] ?? (v.endsWith("d") ? v + "s" : v.slice(0, -1) + "s"));
    },
  ],
  [/(?<![\p{L}-])(je )(est|es)(?!\p{L})/iu, m => m[1] + "suis"],
  [/(?<![\p{L}-])(je )(va|vas|vai)(?!\p{L})/iu, m => m[1] + "vais"],
  [
    /(?<![\p{L}-])(je )(?!\p{L}*(?:ment|sent)(?!\p{L}))(\p{L}{3,}ent)(?!\p{L})/iu,
    m => m[1] + m[2].replace(/ent$/i, "e"),
  ],
  [/(?<![\p{L}-])(je (?:me )?)((?:res|con)?sent|ment)(?!\p{L})/iu, m => m[1] + m[2].slice(0, -1) + "s"],
  [/(?<![\p{L}-])(sa) (va|ira|ne|m'|me)(?!\p{L})/iu, m => "ça " + m[2]],
  [/(?<![\p{L}-])je ([aeiouyéèê]\p{L}+)/iu, m => "j'" + m[1]],
  [/(?<![\p{L}-])(?!nous|vous)(\p{L}{3,}) \1(?!\p{L})/iu, m => m[1]],
];

export interface Faute {
  /** Ce qui est écrit, et ce qu'il faudrait ; rien si on ne sait pas. */
  ecrit: string;
  mieux?: string;
}

/** Les fautes d'une phrase française ; aucune si la liste des mots n'est pas là. */
export async function relire(phrase: string): Promise<Faute[]> {
  if (anglais()) return [];
  const propre = phrase.normalize("NFC").replaceAll("’", "'"),
    fautes: Faute[] = FAUTES.flatMap(([motif, corriger]) => {
      const m = motif.exec(propre);
      if (!m) return [];
      const mieux = corriger(m);
      return [{ ecrit: m[0], mieux: /^\p{Lu}/u.test(m[0]) ? mieux[0].toUpperCase() + mieux.slice(1) : mieux }];
    });
  try {
    const dans = await lireLesMots(),
      mots = propre.match(/[\p{L}'-]+/gu) ?? [];
    mots.forEach((entier, rang) => {
      for (const mot of entier.split(/['-]/)) {
        const m = mot.toLowerCase().replaceAll("œ", "oe").replaceAll("æ", "ae");
        // Un nom propre, ou l'élision : « j », « qu ».
        if (
          m.length < 3 ||
          (rang && /^\p{Lu}/u.test(mot)) ||
          /^(jusqu|lorsqu|puisqu|quoiqu|presqu|quelqu|aujourd|hui)$/.test(m)
        )
          continue;
        if (!existe(m, dans) && !existe(entier.toLowerCase(), dans) && !fautes.some(f => f.ecrit.includes(mot)))
          fautes.push({ ecrit: mot });
      }
    });
  } catch {
    // Sans la liste, on ne dit rien plutôt que de se tromper.
  }
  return fautes.slice(0, 3);
}
