import { aujourdhui, decaler, enJour } from "./dates";
import { habitudesDe, noter, quantite } from "./habitudes";
import { FICTIF, journal, modifier, type Journal } from "./journal";
import { frEn, tr } from "./langue";
import { oublier, retenir, seRappeler } from "./memoire";
import { telephone } from "./telephone";

/* Les pastilles NFC : une petite étiquette collée à côté de la guitare ou du lit. Y poser le téléphone suffit, sans ouvrir l'app. Android
   répond aussitôt par un mot à l'écran et retient ce qui a été touché ; la page le range dans le journal à la prochaine ouverture. */

/** Cocher une habitude, la chronométrer, se coucher, se lever, ou raconter. */
export const EFFETS = {
  habitude: "Coche une habitude",
  chrono: "Lance un chrono, puis l'arrête",
  coucher: "Je me couche",
  lever: "Je me lève",
  raconte: "Ouvre Raconte",
} as const;
export type Effet = keyof typeof EFFETS;
export interface Pastille {
  id: string;
  nom: string;
  s: string;
  /** L'habitude dont elle s'occupe. */
  h?: string;
}
export const avecHabitude = (s: string) => s == "habitude" || s == "chrono";
export const pastillesPossibles = () => !!telephone?.nfcEtat && telephone.nfcEtat() != "absent";

/** Ce qu'Android dira quand on la touche ; « # » : les minutes du chrono. */
function dire(p: Pastille) {
  const note = tr("c'est noté");
  return p.s == "chrono"
    ? { debut: frEn(`${p.nom}, c'est parti`, `${p.nom}, started`), dit: `${p.nom} · # min, ${note}` }
    : p.s == "coucher"
      ? { dit: tr("Bonne nuit, c'est noté") }
      : p.s == "lever"
        ? { dit: tr("Bonjour, c'est noté") }
        : { dit: `${p.nom}, ${note}` };
}
let dernier = "";
/** Donne à Android de quoi répondre sans la page. */
export function preparerLesPastilles(j: Journal) {
  if (FICTIF || !telephone?.nfcPreparer) return;
  const contenu = JSON.stringify({
    inconnue: tr("Cette pastille n'est plus dans Nisshin."),
    pastilles: (j.nfc ?? []).map(p => ({ id: p.id, s: p.s, ...dire(p) })),
  });
  if (contenu == dernier) return;
  dernier = contenu;
  telephone.nfcPreparer(contenu);
}

const ATTENTE = "coucherNote",
  SOIR = 17;
const ecrireLeSommeil = (jour: string, champ: string, heure: string) =>
  modifier(j => void (((j.d[jour] ??= {}).som ??= {})[champ] = heure));
/** Le coucher du soir appartient à la nuit, donc au lendemain : il attend que ce jour arrive. */
function coucherEnAttente() {
  const [jour, heure] = (seRappeler(ATTENTE) ?? "").split(" ");
  if (!heure || jour > aujourdhui()) return;
  oublier(ATTENTE);
  ecrireLeSommeil(jour, "Heure du coucher", heure);
}

function appliquer(p: Pastille, t: number, minutes: number) {
  const quand = new Date(t),
    jour = enJour(quand),
    heure = quand.toTimeString().slice(0, 5);
  if (p.s == "lever") return ecrireLeSommeil(jour, "Heure du réveil", heure);
  if (p.s == "coucher") {
    const soir = quand.getHours() >= SOIR;
    retenir(ATTENTE, `${soir ? decaler(jour, 1) : jour} ${heure}`);
    return coucherEnAttente();
  }
  const h = habitudesDe(journal(), jour).find(x => x.id == p.h);
  if (!h) return;
  const enMinutes = p.s == "chrono" && /^min/i.test(h.unite ?? "");
  noter(h, jour, h.but ? quantite(journal(), h, jour) + (enMinutes ? minutes : (h.pas ?? 1)) : 1);
}
/** Ce qui a été touché pendant que l'app était fermée, chaque chose une seule fois. */
export function releverLesPastilles() {
  if (FICTIF || !telephone?.nfcTouches) return;
  coucherEnAttente();
  try {
    const { nfc = [], nfcLu = 0 } = journal(),
      lues: { t: number; id: string; m?: number }[] = JSON.parse(telephone.nfcTouches() || "[]"),
      neuves = lues.filter(l => l.t > nfcLu).sort((a, b) => a.t - b.t);
    if (!neuves.length) return;
    modifier(j => void (j.nfcLu = neuves.at(-1)!.t));
    for (const { t, id, m = 0 } of neuves) {
      const p = nfc.find(x => x.id == id);
      if (p) appliquer(p, t, m);
    }
  } catch {
    // Illisible : Android les garde, et la prochaine ouverture les relira.
  }
}

export const garderLaPastille = (p: Pastille) =>
  modifier(j => void (j.nfc = [...(j.nfc ?? []).filter(x => x.id != p.id), p]));
export const oublierLaPastille = (id: string) => modifier(j => void (j.nfc = (j.nfc ?? []).filter(x => x.id != id)));
