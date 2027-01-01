import type { Trait } from "../animations/tableau";
import { aujourdhui, decaler, jourEcrit, moisDe } from "../outils/dates";
import { tableauDuMois } from "../outils/habitudes";
import { FICTIF, type Journal } from "../outils/journal";
import { frEn, tr } from "../outils/langue";
import { bonMoment, composer, saisonDe, type Edition } from "../outils/livre";
import { retenir, seRappeler } from "../outils/memoire";

/* Le film d'une saison : ses photos, une phrase de ces jours-là, les tableaux des habitudes, et les gens croisés. Tout se compose et
   s'enregistre sur le téléphone. */

export interface Choix {
  /** Secondes par plan. */
  rythme: "lent" | "vif" | "seconde";
  duree: 30 | 60 | 120;
  format: "vertical" | "carre" | "large";
}
export const TAILLES: Record<Choix["format"], [number, number]> = {
  vertical: [720, 1280],
  carre: [1080, 1080],
  large: [1280, 720],
};
const PAS = { lent: 4.4, vif: 2.5, seconde: 1.05 };
/** En dessous, ce ne serait pas un film. */
export const ASSEZ = 6;

export type Scene = { debut: number; fin: number } & (
  | { sorte: "titre"; titre: string; sous: string }
  | { sorte: "photos"; jours: string[]; date: string; texte: string }
  | { sorte: "tableaux"; mois: { traits: Trait[]; poses: number }[] }
  | { sorte: "gens"; noms: string[] }
  | { sorte: "fin"; jours: number; de: string }
);
/** Sans « debut » ni « fin », que l'assemblage calcule. */
type Brute = Scene extends infer S ? (S extends Scene ? Omit<S, "debut" | "fin"> : never) : never;

export const joursEnImages = (photos: Record<string, string>, { debut, fin }: Edition) =>
  Object.keys(photos)
    .filter(jour => jour >= debut && jour <= fin)
    .sort();

/** Une saison finie, avec assez de photos. */
export const filmPossible = (photos: Record<string, string>, e: Edition) =>
  !e.voyage && e.cle.includes("-") && e.fin < aujourdhui() && joursEnImages(photos, e).length >= ASSEZ;

/** Le film de la saison qui vient de finir, pendant un mois, tant qu'on ne l'a pas ouvert. */
export function filmToutFrais(photos: Record<string, string>): Edition | undefined {
  if (FICTIF) return;
  const passee = saisonDe(decaler(saisonDe(aujourdhui()).debut, -1));
  return passee.cle != seRappeler("filmVu") && passee.fin >= decaler(aujourdhui(), -30) && filmPossible(photos, passee)
    ? passee
    : undefined;
}
export const marquerLeFilmVu = (cle: string) => retenir("filmVu", cle);

const repartir = <T>(liste: T[], n: number) =>
  liste.length <= n ? liste : Array.from({ length: n }, (_, i) => liste[Math.floor((i * liste.length) / n)]);

/** Les jours filmés de cette saison : assez nombreux, ils font un film à eux seuls, une seconde par jour. */
export const joursFilmes = (secondes: string[], { debut, fin }: Edition) =>
  secondes.filter(jour => jour >= debut && jour <= fin).sort();

export function ecrireLeFilm(j: Journal, photos: Record<string, string>, e: Edition, choix: Choix) {
  const jours = joursEnImages(photos, e),
    livre = composer(j, e, photos),
    /** La phrase du jour même, sinon celle d'un jour voisin. */
    phraseDe = (jour: string) =>
      [0, -1, 1].map(n => bonMoment(j, decaler(jour, n))).find(t => t && t.length < 110) ?? "",
    mois = [...new Set(jours.map(moisDe))].map(m => tableauDuMois(j, m)).filter(t => t.poses),
    noms = livre.gens.slice(0, 6).map(([nom]) => nom),
    [nom, ...an] = e.nom.split(" ");
  const debut: [number, Brute] = [3.6, { sorte: "titre", titre: nom, sous: an.join(" ") }],
    fin: [number, Brute][] = [
      ...(mois.length ? [[choix.duree > 30 ? 5.4 : 3.6, { sorte: "tableaux", mois }] as [number, Brute]] : []),
      ...(noms.length ? [[choix.duree > 30 ? 4 : 2.8, { sorte: "gens", noms }] as [number, Brute]] : []),
      [4.6, { sorte: "fin", jours: livre.jours, de: j.name }],
    ],
    reste = choix.duree - debut[0] - fin.reduce((s, [d]) => s + d, 0),
    // Peu de photos : chacune reste un peu plus, mais jamais jusqu'à l'ennui.
    voulus = Math.max(1, Math.round(reste / PAS[choix.rythme])),
    seconde = choix.rythme == "seconde";
  // Un plan sur trois réunit les photos de quelques jours voisins, si elles ne servent pas déjà.
  const ancres = repartir(jours, voulus),
    gardes = ancres.map((jour, i) =>
      i % 3 == 2 && !seconde
        ? [jour, ...jours.filter(d => d > jour && d <= decaler(jour, 6) && !ancres.includes(d)).slice(0, 2)]
        : [jour],
    ),
    // Une seconde dure une seconde : tant pis si le film est plus court que demandé.
    pas = seconde ? PAS.seconde : Math.min(PAS[choix.rythme] * 1.5, reste / gardes.length);
  const brutes: [number, Brute][] = [
    debut,
    ...gardes.map((p): [number, Brute] => [
      pas,
      { sorte: "photos", jours: p, date: jourEcrit(p[0]), texte: seconde ? "" : (p.map(phraseDe).find(Boolean) ?? "") },
    ]),
    ...fin,
  ];
  let t = 0;
  const scenes = brutes.map(([duree, s]) => {
    const scene = { ...s, debut: t, fin: t + duree } as Scene;
    t += duree;
    return scene;
  });
  return { scenes, duree: t };
}
export type Film = ReturnType<typeof ecrireLeFilm>;

export const generique = (de: string) => (de ? frEn("un film de ", "a film by ") + de : "");
export const joursDits = (n: number) => frEn(`${n} jours`, `${n} days`);
export const avec = () => tr("Avec").toLowerCase();
