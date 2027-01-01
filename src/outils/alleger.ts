import { aujourdhui, decaler } from "./dates";
import { faite, habitudesDe } from "./habitudes";
import { FICTIF, modifier, type Journal } from "./journal";
import { frEn, tr } from "./langue";
import { creerMagasin } from "./magasin";
import { retenir, seRappeler } from "./memoire";
import { laisseesDeSuite, rythmeDesQuetes } from "./quetes";
import { ouverturesDepuis, premiereOuverture } from "./ouvertures";
import { montre, tuilesDe } from "./panneaux";

/* L'app s'allège : ce qui ne sert plus depuis longtemps, elle propose de l'enlever. Une question à la fois, une par semaine au plus, sans
   reproche, et « Garder » la fait taire trois mois. Rien n'est effacé : tout se rallume dans les réglages. */

export interface Question {
  cle: string;
  couleur: string;
  titre: string;
  texte: string;
  /** « Garder » est toujours le premier, et s'ajoute seul. */
  choix: [string, (j: Journal) => void][];
  /** L'habitude ou la tuile dont on parle : elle s'éclaire. */
  vise?: { habitude?: string; tuile?: string };
}

const SEMAINE = 7,
  TROIS_MOIS = 91;
/** Jours d'ouverture sans s'en servir. */
export const PATIENCE = { quetes: 10, habitude: 21, tuile: 30, photo: 21 };

interface Memoire {
  /** Le jour de la dernière question. */
  le?: string;
  /** Ce qui se tait, et jusqu'à quand. */
  tus: Record<string, string>;
  /** Quand chaque chose a été vue pour la première fois, ou ouverte pour la dernière. */
  vus: Record<string, string>;
}
function charger(): Memoire {
  const vide = { tus: {}, vus: {} };
  // Un faux journal a les siennes, le temps de la visite : les vraies ne bougent pas.
  if (FICTIF) return vide;
  try {
    const lu = JSON.parse(seRappeler("alleger") ?? "{}");
    return {
      ...vide,
      ...(typeof lu.le == "string" && { le: lu.le }),
      ...(lu.tus && { tus: lu.tus }),
      ...(lu.vus && { vus: lu.vus }),
    };
  } catch {
    return vide;
  }
}
const memoire = creerMagasin(charger());
function garder(partie: Partial<Memoire>) {
  memoire.changer(partie);
  if (!FICTIF) retenir("alleger", JSON.stringify(memoire.lire()));
}
/** Une tuile ouverte sert, même si l'on n'y répond pas. */
export const noterLaTuile = (nom: string) => {
  const cle = "tuile:" + nom,
    { vus } = memoire.lire();
  if (vus[cle] != aujourdhui()) garder({ vus: { ...vus, [cle]: aujourdhui() } });
};

/** Le dernier jour où c'est arrivé ; jamais : le premier jour où l'on a pu le voir. */
const dernier = (jours: string[], depuis: string) =>
  jours
    .filter(d => d <= aujourdhui())
    .sort()
    .at(-1) ?? depuis;

/** Tout ce qu'on pourrait proposer aujourd'hui, du plus gênant au moins gênant. */
function candidates(j: Journal, photos: Record<string, string>): Question[] {
  const { vus } = memoire.lire(),
    debut = premiereOuverture(),
    liste: Question[] = [];
  if (rythmeDesQuetes(j) != "0") {
    const jours = Array.from({ length: 60 }, (_, i) => decaler(aujourdhui(), -i - 1)).filter(
        d => d >= debut && ouvert(d),
      ),
      // Une par semaine : dix semaines seraient bien longues, trois suffisent.
      assez = rythmeDesQuetes(j) == "1" ? 21 : PATIENCE.quetes;
    if (Object.keys(j.quetes ?? {}).length && laisseesDeSuite(j, jours) >= assez)
      liste.push({
        ...{ cle: "quetes", couleur: "#c25b9c", titre: tr("On garde les quêtes ?") },
        texte: tr("Les dernières sont restées de côté. Elles reviennent quand tu veux, dans les réglages."),
        choix: [
          ...(rythmeDesQuetes(j) == "2"
            ? ([["Une par semaine", j => void ((j.pan ??= {}).quetes = "1")]] as Question["choix"])
            : []),
          ["Enlever", j => void ((j.pan ??= {}).quetes = "0")],
        ],
      });
  }
  for (const h of habitudesDe(j, aujourdhui())) {
    const faites = Object.keys(j.hd ?? {}).filter(d => (j.hd![d][h.id] ?? 0) > 0),
      depuis = dernier(faites, vus["habitude:" + h.id] ?? aujourdhui());
    if (!faite(j, h, aujourdhui()) && ouverturesDepuis(depuis) >= PATIENCE.habitude)
      liste.push({
        ...{ cle: "habitude:" + h.id, couleur: "#2a9d8f", vise: { habitude: h.id } },
        titre: frEn(`Toujours envie de « ${h.nom} » ?`, `Still want “${h.nom}”?`),
        texte: tr("Pas cochée depuis un moment. La pause garde tout ce que tu as déjà fait."),
        choix: [["En pause", j => void (j.hab = j.hab?.map(x => (x.id == h.id ? { ...x, pause: aujourdhui() } : x)))]],
      });
  }
  for (const t of tuilesDe(j)) {
    const remplie = Object.keys(j.d).filter(d => t.themes.some(id => j.d[d][id] && Object.keys(j.d[d][id]).length)),
      depuis =
        [dernier(remplie, ""), vus["tuile:" + t.nom] ?? "", vus["vue:" + t.nom] ?? ""].sort().at(-1) || aujourdhui();
    if (t.nom != "Plus" && ouverturesDepuis(depuis) >= PATIENCE.tuile)
      liste.push({
        ...{ cle: "tuile:" + t.nom, couleur: t.couleur, vise: { tuile: t.nom } },
        titre: frEn(`La tuile « ${tr(t.titre)} » te sert ?`, `Is the “${tr(t.titre)}” tile useful?`),
        texte: tr("Tu ne l'as pas ouverte depuis un mois. La cacher n'efface rien."),
        choix: [["Cacher", j => t.themes.forEach(id => void ((j.pan ??= {})[id] = "0"))]],
      });
  }
  if (montre(j, "photo") && ouverturesDepuis(dernier(Object.keys(photos), debut)) >= PATIENCE.photo)
    liste.push({
      ...{ cle: "photo", couleur: "#ee5a3f", titre: tr("On garde la photo du jour ?") },
      texte: tr("Sa case est vide depuis un moment. Celles que tu as prises restent dans le calendrier."),
      choix: [["Enlever", j => void ((j.pan ??= {}).photo = "0")]],
    });
  return liste;
}
const ouvert = (jour: string) => ouverturesDepuis(decaler(jour, -1)) > ouverturesDepuis(jour);

/** Ce qu'on voit pour la première fois compte à partir d'aujourd'hui, pas du début de l'app. */
function noterLesNouveautes(j: Journal) {
  const { vus } = memoire.lire(),
    jour = aujourdhui(),
    neufs = [...habitudesDe(j, jour).map(h => "habitude:" + h.id), ...tuilesDe(j).map(t => "vue:" + t.nom)].filter(
      c => !vus[c],
    );
  // Un faux journal a toujours connu les siennes.
  if (neufs.length)
    garder({ vus: { ...vus, ...Object.fromEntries(neufs.map(c => [c, FICTIF ? decaler(jour, -90) : jour])) } });
}

/** La question à poser maintenant, s'il y en a une. Choisie une fois par visite : elle ne change pas sous les yeux. */
export function questionDAllegement(j: Journal, photos: Record<string, string>): Question | undefined {
  if (!montre(j, "alleger")) return;
  noterLesNouveautes(j);
  const { le, tus } = memoire.lire(),
    jour = aujourdhui();
  if (le && le > decaler(jour, -SEMAINE)) return;
  return candidates(j, photos).find(q => !(tus[q.cle] > jour));
}
/** choix : sa place, ou -1 pour « Garder ». */
export function repondreALAllegement(q: Question, choix: number) {
  const jour = aujourdhui();
  garder({ le: jour, tus: { ...memoire.lire().tus, [q.cle]: decaler(jour, TROIS_MOIS) } });
  if (choix >= 0) modifier(q.choix[choix][1]);
}
