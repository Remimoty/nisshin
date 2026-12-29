import type { Personne } from "../outils/journal";
import { lienDe, LIENS } from "../outils/liens";

/* Le plan de la carte du Cercle : où va chaque bulle. Chaque lien a son quartier, toujours dans le même ordre, avec un
   « + » pour y ajouter quelqu'un. */

export interface Place {
  /** Reste la même tant que la bulle existe. */
  cle: string;
  lien: string;
  /** Absente : la bulle est un « + ». */
  personne?: Personne;
  angle: number;
  x: number;
  y: number;
  /** 1 : taille normale. */
  taille: number;
}

/** Taille de bulle pour chaque priorité, de 1 (petite) à 3 (grande). */
const TAILLES = [0.72, 1, 1.32];
export const prioriteDe = ({ prio }: Partial<Personne>) => Math.max(1, Math.min(3, prio ?? 2));

/** Le premier rang de bulles autour de « moi », et l'écart entre deux rangs. */
const PREMIER_RANG = 134,
  ENTRE_RANGS = 80,
  /** Largeur à prévoir pour une bulle et son prénom. */
  LARGEUR = 66;

/** Un écran de téléphone est plus haut que large : la carte aussi. */
export const ETIREMENT = 1.32;

/** seul : ne montrer que ce lien. */
export function tracerLePlan(personnes: Personne[], seul: string | null): Place[] {
  const quartiers = LIENS.filter(lien =>
      seul ? lien == seul : lien != "Autre" || personnes.some(p => lienDe(p) == lien),
    ).map(lien => ({
      lien,
      // Les plus importants d'abord : ils seront au plus près.
      membres: personnes.filter(p => lienDe(p) == lien).sort((a, b) => prioriteDe(b) - prioriteDe(a)),
    })),
    // Un quartier peuplé prend plus de place, sans écraser les autres.
    poids = quartiers.map(({ membres }) => Math.max(1, membres.length) ** 0.75),
    total = poids.reduce((somme, p) => somme + p, 0),
    places: Place[] = [];
  const poser = (place: Omit<Place, "x" | "y">, rayon: number) =>
    places.push({ ...place, x: Math.cos(place.angle) * rayon, y: Math.sin(place.angle) * rayon * ETIREMENT });

  let debut = -Math.PI / 2;
  quartiers.forEach(({ lien, membres }, q) => {
    const ouverture = (poids[q] / total) * 2 * Math.PI;
    if (!membres.length) poser({ cle: lien + "|+", lien, angle: debut + ouverture / 2, taille: 1 }, PREMIER_RANG);
    let place = 0;
    for (let rang = 0; place < membres.length; rang++) {
      const rayon = PREMIER_RANG + rang * ENTRE_RANGS,
        // Au premier rang, une demi-place est gardée pour le « + ».
        reserve = rang ? 0 : 0.6,
        capacite = Math.max(1, Math.floor((ouverture * rayon) / LARGEUR - reserve)),
        ceRang = membres.slice(place, place + capacite),
        pas = ouverture / (ceRang.length + reserve);
      ceRang.forEach((personne, i) =>
        poser(
          {
            cle: lien + "|" + personne.name,
            lien,
            personne,
            angle: debut + (i + 0.5) * pas,
            taille: TAILLES[prioriteDe(personne) - 1],
          },
          rayon,
        ),
      );
      if (!rang)
        poser(
          { cle: lien + "|+", lien, angle: debut + (ceRang.length + reserve / 2) * pas, taille: 0.5 },
          PREMIER_RANG - 22,
        );
      place += capacite;
    }
    debut += ouverture;
  });
  return places;
}
