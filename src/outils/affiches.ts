import type { Oeuvre } from "./journal";
import { creerMagasin } from "./magasin";
import { retenir, seRappeler } from "./memoire";
import { imageChezLesAutres, PAR_LOT, Patience, SOURCES, type Trouvaille } from "./sources";

/* Les affiches viennent de bibliothèques publiques (sources.ts), seulement si la personne l'a demandé : il faut leur envoyer
   les titres. On garde l'adresse de chaque image, le genre et qui l'a fait, à part du journal. */

/** Adresse de l'affiche, ou "" quand personne ne l'a. */
type Affiches = Record<string, string>;
export type Details = Omit<Trouvaille, "img" | "an"> & {
  an?: string;
  /** Cherché depuis que MusicBrainz donne les genres. */
  v?: number;
};

const VERSION = 2;

/** Ce qu'on n'avait pas trouvé a une nouvelle chance chaque semaine. */
const SEMAINE = 7 * 86_400_000,
  aRetenter = Date.now() - +(seRappeler("affichesRetentees") ?? 0) > SEMAINE;
if (aRetenter) retenir("affichesRetentees", Date.now());
function charger<T>(cle: string, rempli: (valeur: T) => unknown): Record<string, T> {
  try {
    const lus: Record<string, T> = JSON.parse(seRappeler(cle) ?? "{}");
    return aRetenter ? Object.fromEntries(Object.entries(lus).filter(([, valeur]) => rempli(valeur))) : lus;
  } catch {
    return {};
  }
}
type Etat = "" | "cherche" | "pause" | "horsLigne";
const affiches = creerMagasin({
  actives: seRappeler("avecAffiches") == "1",
  trouvees: charger<string>("affiches", adresse => adresse) as Affiches,
  details: charger<Details>("details", d => d.genres.length || d.par.length),
  etat: "" as Etat,
});
export const useAffiches = affiches.utiliser;
export const lireLesAffiches = affiches.lire;
export function activerLesAffiches(oui: boolean) {
  retenir("avecAffiches", oui ? 1 : 0);
  affiches.changer({ actives: oui });
}

const cleDe = ({ type, title, an }: Oeuvre) => [type, title, an ?? ""].join("|");
export const afficheDe = (trouvees: Affiches, oeuvre: Oeuvre) => trouvees[cleDe(oeuvre)] || undefined;
/** Ce qu'on sait d'une œuvre. Le nom écrit avec elle passe avant celui des bibliothèques. */
export function detailsDe(details: Record<string, Details>, oeuvre: Oeuvre): Details | undefined {
  const lus = details[cleDe(oeuvre)];
  return oeuvre.par ? { ...(lus ?? { genres: [] }), par: [oeuvre.par] } : lus;
}

/** Ce que la recherche en ligne vient de montrer : inutile de le redemander. Il manque encore qui a fait un film. */
export function apprendre(oeuvre: Oeuvre, { img, genres, par, an }: Trouvaille) {
  const { trouvees, details } = affiches.lire(),
    cle = cleDe(oeuvre);
  affiches.changer({
    trouvees: img ? { ...trouvees, [cle]: img } : trouvees,
    details: par.length ? { ...details, [cle]: { genres, par, an, v: VERSION } } : details,
  });
  retenir("affiches", JSON.stringify(affiches.lire().trouvees));
  retenir("details", JSON.stringify(affiches.lire().details));
}

/** L'image seule, pour ce qui n'est pas dans la bibliothèque. */
export function connaitreLImage(oeuvre: Oeuvre, img: string) {
  const trouvees = { ...affiches.lire().trouvees, [cleDe(oeuvre)]: img };
  affiches.changer({ trouvees });
  retenir("affiches", JSON.stringify(trouvees));
}

/** Rien à chercher : la bibliothèque sait déjà tout de cette œuvre, ou a déjà dit qu'elle ne la connaît pas. */
export const connue = (details: Record<string, Details>, oeuvre: Oeuvre) => {
  const d = details[cleDe(oeuvre)];
  // Les tout premiers détails gardés n'avaient pas l'année.
  return !!d && (d.an != null || !!oeuvre.an) && (oeuvre.type != "Album" || d.v == VERSION);
};

let attente: Oeuvre[] = [],
  enCours = false;
/** Jusqu'à quand chaque rayon attend : sa bibliothèque a demandé une pause. Les autres rayons, eux, continuent. */
const reprises = new Map<string, number>(),
  enPause = ({ type }: Oeuvre) => Date.now() < (reprises.get(type) ?? 0);
/** Une bibliothèque demande une pause, ou il n'y a pas de réseau. */
const PAUSE = 45_000;
/** Ce qui arrive se montre par paquets : une page redessinée à chaque affiche scintille. */
const PAQUET = 900;

const attendre = (ms: number) => new Promise(fin => setTimeout(fin, ms));

/** Cherche ce qui manque aux œuvres données, dans l'ordre, au rythme que chaque bibliothèque accepte. */
export async function chercherLesAffiches(oeuvres: Oeuvre[]) {
  if (!affiches.lire().actives) return;
  const { trouvees, details } = affiches.lire(),
    vues = new Set<string>();
  attente = oeuvres.filter(o => {
    const cle = cleDe(o);
    if (vues.has(cle) || enPause(o) || (connue(details, o) && (o.img || trouvees[cle] != null))) return false;
    vues.add(cle);
    return true;
  });
  if (enCours || !attente.length) return;
  enCours = true;
  affiches.changer({ etat: "cherche" });
  let etat: Etat = "",
    dernierPaquet = 0,
    /** La première pause qui finit. */
    reprise = Infinity;
  const paquet = new Map<string, Trouvaille>(),
    prises = new Set<string>();
  const ranger = () => {
    if (!paquet.size) return;
    const deja = affiches.lire(),
      trouvees = { ...deja.trouvees },
      details = { ...deja.details };
    for (const [cle, { img, ...reste }] of paquet) {
      trouvees[cle] ||= img;
      details[cle] = { ...reste, v: VERSION };
    }
    paquet.clear();
    dernierPaquet = Date.now();
    affiches.changer({ trouvees, details });
    retenir("affiches", JSON.stringify(trouvees));
    retenir("details", JSON.stringify(details));
  };
  /** Par seize d'abord, et sur l'écran aussitôt. Ce qu'une question groupée n'a pas donné reste dans la file, à chercher seul. */
  const essayees = new Set<string>(),
    refus = new Set<string>(),
    possible = (o: Oeuvre) => !essayees.has(cleDe(o)) && !refus.has(o.type) && !!SOURCES[o.type].lot;
  const parLots = async () => {
    while (affiches.lire().actives) {
      const premiere = attente.find(possible);
      if (!premiere) return;
      const lot = attente.filter(o => o.type == premiere.type && possible(o)).slice(0, PAR_LOT);
      lot.forEach(o => essayees.add(cleDe(o)));
      try {
        const { trouvees } = affiches.lire(),
          montrees: Affiches = {},
          lues = await SOURCES[premiere.type].lot!(lot, (o, img) => {
            montrees[cleDe(o)] = img;
            affiches.changer({ trouvees: { ...trouvees, ...affiches.lire().trouvees, ...montrees } });
          });
        lues.forEach((t, i) => t && (paquet.set(cleDe(lot[i]), t), prises.add(cleDe(lot[i]))));
        attente = attente.filter(o => !prises.has(cleDe(o)));
        ranger();
      } catch {
        // Une question groupée refusée : ce rayon se cherche à l'ancienne, un par un.
        refus.add(premiere.type);
      }
      await attendre(300);
    }
  };
  const travailler = async (rang: number) => {
    // Un autre rayon vient de s'ouvrir : ses questions groupées passent avant la fin de celles-ci.
    while (attente.length && affiches.lire().actives && !attente.some(possible)) {
      const { chercher, pas, ensemble = 1 } = SOURCES[attente[0].type];
      if (rang >= ensemble) return;
      const oeuvre = attente.shift()!,
        cle = cleDe(oeuvre);
      if (prises.has(cle)) continue;
      prises.add(cle);
      try {
        const trouvaille = await chercher(oeuvre),
          sansImage = !trouvaille.img && !affiches.lire().trouvees[cle];
        paquet.set(cle, sansImage ? { ...trouvaille, img: await imageChezLesAutres(oeuvre) } : trouvaille);
        if (Date.now() - dernierPaquet > PAQUET) ranger();
        await attendre(pas);
      } catch (erreur) {
        const pause = erreur instanceof Patience ? Math.max(erreur.secondes * 1000, 5_000) : PAUSE;
        reprises.set(oeuvre.type, Date.now() + pause);
        attente = attente.filter(o => !enPause(o));
        etat = navigator.onLine ? "pause" : "horsLigne";
        reprise = Math.min(reprise, pause);
      }
    }
  };
  do {
    await parLots();
    await Promise.all([0, 1, 2, 3].map(travailler));
  } while (affiches.lire().actives && attente.some(possible));
  ranger();
  enCours = false;
  affiches.changer({ etat });
  if (reprise < Infinity) setTimeout(() => void chercherLesAffiches(oeuvres), reprise + 500);
  // Un autre rayon a été ouvert pendant ce temps, et sa bibliothèque n'accepte pas autant de demandes.
  else if (attente.length) void chercherLesAffiches(attente);
}
