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
  /** Dans ma famille : reliée à ses proches, et non à moi. */
  parente?: boolean;
  /** Où elle se range quand on s'approche : voir etages.ts. */
  pres?: { x: number; y: number };
  /** D'où part son lien : ses parents, ou le proche par qui je la connais. Vide, il n'y a pas de lien à tracer. */
  sources?: string[];
  /** Ce point-là, à cet instant. */
  origine?: readonly [number, number];
  /** Le lien qui va de mes parents à moi : il n'a pas de bulle. */
  tronc?: boolean;
  /** De 0 à 1 : elle flotte de moins en moins. */
  calme?: number;
  /** Épaisseur de son lien, de 1 à moins : beaucoup de monde demande des liens fins. */
  finesse: number;
}

/** Taille de bulle pour chaque priorité, de 1 (petite) à 3 (grande). */
export const TAILLES = [0.72, 1, 1.32];
export const prioriteDe = ({ prio }: Partial<Personne>) => Math.max(1, Math.min(3, prio ?? 2));

/** Le premier rang de bulles autour de « moi », et l'écart entre deux rangs. */
const PREMIER_RANG = 134,
  ENTRE_RANGS = 80,
  /** Largeur à prévoir pour une bulle et son prénom. */
  LARGEUR = 66;

/** Un écran de téléphone est plus haut que large : la carte aussi. */
export const ETIREMENT = 1.32;

/** Au-delà de ce nombre, les liens s'affinent. */
const DU_MONDE = 20,
  /** Air laissé entre deux bulles : elles flottent un peu, chacune à sa façon. */
  AIR = 7;

/** La place que prend une bulle avec son prénom, autour de son centre. */
function boite({ personne, taille }: Place) {
  const bulle = 29 * taille;
  if (!personne) return { cote: bulle + AIR / 2, haut: bulle + AIR / 2, bas: bulle + (taille < 1 ? AIR / 2 : 32) };
  return {
    cote: Math.max(bulle, Math.min(11, personne.name.length) * 3.9) + AIR / 2,
    haut: bulle + AIR / 2,
    bas: 29 * taille + 17 + AIR / 2,
  };
}

/** Écarte les bulles qui se touchent, sans les sortir de leur quartier : la plus lointaine s'éloigne le plus. */
export function desserrer(places: Place[]) {
  const boites = places.map(boite),
    /** « Moi », au centre, repousse tout le monde. */
    centre = { cote: 62, haut: 62, bas: 62 };
  for (let tour = 0; tour < 160; tour++) {
    let serre = false;
    places.forEach((a, i) => {
      const A = boites[i];
      for (let k = i + 1; k < places.length; k++) {
        const b = places[k],
          B = boites[k],
          dx = b.x - a.x,
          dy = b.y - a.y,
          surX = A.cote + B.cote - Math.abs(dx),
          surY = (dy > 0 ? A.bas + B.haut : A.haut + B.bas) - Math.abs(dy);
        if (surX <= 0.5 || surY <= 0.5) continue;
        serre = true;
        const loinA = Math.hypot(a.x, a.y),
          partB = Math.hypot(b.x, b.y) >= loinA ? 0.65 : 0.35;
        // Du côté où il y a le moins à pousser.
        if (surX < surY) {
          const sens = dx < 0 ? -1 : 1;
          a.x -= sens * surX * (1 - partB);
          b.x += sens * surX * partB;
        } else {
          const sens = dy < 0 ? -1 : 1;
          a.y -= sens * surY * (1 - partB);
          b.y += sens * surY * partB;
        }
      }
      const rayon = Math.hypot(a.x, a.y),
        minimum = centre.cote + A.haut + 14;
      if (rayon < minimum) {
        a.x *= minimum / rayon;
        a.y *= minimum / rayon;
      }
    });
    if (!serre) break;
  }
  return places;
}

/** Une part du tour, quand ma famille occupe déjà le reste ; sans « + », qui prendraient la place. */
export interface Secteur {
  debut: number;
  ouverture: number;
  rayon: number;
}
/** seul : ne montrer que ce lien. */
export function tracerLePlan(personnes: Personne[], seul: string | null, secteur?: Secteur): Place[] {
  const quartiers = LIENS.filter(lien =>
      seul || secteur
        ? lien == seul || (!!secteur && personnes.some(p => lienDe(p) == lien))
        : lien != "Autre" || personnes.some(p => lienDe(p) == lien),
    ).map(lien => ({
      lien,
      // Les plus importants d'abord : ils seront au plus près.
      membres: personnes.filter(p => lienDe(p) == lien).sort((a, b) => prioriteDe(b) - prioriteDe(a)),
    })),
    // Un quartier peuplé prend plus de place, sans écraser les autres.
    poids = quartiers.map(({ membres }) => Math.max(1, membres.length) ** 0.75),
    total = poids.reduce((somme, p) => somme + p, 0),
    montres = quartiers.reduce((somme, { membres }) => somme + membres.length, 0),
    finesse = Math.min(1, Math.sqrt(DU_MONDE / Math.max(1, montres))),
    places: Place[] = [];
  /* Beaucoup de monde : des rangs plus serrés et une carte plus haute remplissent mieux le cadre ; desserrer() remet ensuite
     l'air qu'il faut. */
  const dense = montres > DU_MONDE,
    entreRangs = dense ? 58 : ENTRE_RANGS,
    largeur = dense ? 54 : LARGEUR,
    etirement = dense ? 1.62 : ETIREMENT;
  const poser = (place: Omit<Place, "x" | "y" | "finesse">, rayon: number) =>
    places.push({ ...place, finesse, x: Math.cos(place.angle) * rayon, y: Math.sin(place.angle) * rayon * etirement });

  const tour = secteur?.ouverture ?? 2 * Math.PI,
    premier = secteur?.rayon ?? PREMIER_RANG;
  let debut = secteur?.debut ?? -Math.PI / 2;
  quartiers.forEach(({ lien, membres }, q) => {
    const ouverture = (poids[q] / total) * tour;
    if (!membres.length) poser({ cle: lien + "|+", lien, angle: debut + ouverture / 2, taille: 1 }, PREMIER_RANG);
    let place = 0;
    for (let rang = 0; place < membres.length; rang++) {
      const rayon = premier + rang * entreRangs,
        // Au premier rang, une demi-place est gardée pour le « + ».
        reserve = rang || secteur ? 0 : 0.6,
        capacite = Math.max(1, Math.floor((ouverture * rayon) / largeur - reserve)),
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
      if (!rang && !secteur)
        poser(
          { cle: lien + "|+", lien, angle: debut + (ceRang.length + reserve / 2) * pas, taille: 0.5 },
          PREMIER_RANG - 22,
        );
      place += capacite;
    }
    debut += ouverture;
  });
  return secteur ? places : desserrer(places);
}
