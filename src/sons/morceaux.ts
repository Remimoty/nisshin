import { auHasard, entre, parfois } from "./hasard";
import { hz, type Instruments } from "./instruments";

/* Les trois musiques de Nisshin : des nappes, des violons et un piano synthétique, sans aucun rythme. Ce sont des règles
   plutôt que des partitions : les accords et la gamme sont fixés, les musiciens choisissent le reste. Elles ne tournent
   donc jamais en boucle. */

interface Accord {
  /** La note grave, puis les notes de la nappe. 60 est le do du milieu. */
  grave: number;
  notes: number[];
}
export interface Morceau {
  /** Nom gardé dans le journal : ne pas le changer. */
  nom: string;
  /** L'ordre se suit, avec parfois un accord sauté ou repris. */
  accords: Accord[];
  /** Notes permises au piano et au violon, dans l'aigu. */
  gamme: number[];
  /** Durée d'un accord, en secondes : la plus courte et la plus longue. */
  tenue: [number, number];
  /** Du feutré (0) au lumineux (1). */
  clarte: number;
  /** Secondes entre deux notes de piano : la plus courte et la plus longue. */
  piano: [number, number];
  /** Chance qu'un violon chante pendant un accord. */
  violon: number;
  /** Pour que les trois sonnent aussi fort. */
  volume: number;
}

/** Le premier est celui de départ. */
export const MORCEAUX: Morceau[] = [
  // Les violons mènent, le piano commente.
  {
    nom: "Mélancolie",
    accords: [
      { grave: 33, notes: [52, 57, 60, 64, 71] },
      { grave: 41, notes: [53, 57, 60, 64, 67] },
      { grave: 36, notes: [52, 55, 60, 62, 67] },
      { grave: 40, notes: [52, 55, 59, 62, 67] },
      { grave: 38, notes: [53, 57, 60, 64, 69] },
    ],
    gamme: [69, 71, 72, 74, 76, 79, 81, 83],
    tenue: [8, 11],
    clarte: 0.45,
    piano: [1.4, 3.6],
    violon: 0.85,
    volume: 1.5,
  },
  // Le piano mène, sur des accords de nuit ; les violons restent loin.
  {
    nom: "Nocturne",
    accords: [
      { grave: 38, notes: [53, 57, 60, 64] },
      { grave: 43, notes: [53, 57, 59, 64] },
      { grave: 36, notes: [52, 55, 59, 62] },
      { grave: 33, notes: [52, 55, 60, 62] },
    ],
    gamme: [64, 67, 69, 72, 74, 76, 79, 81],
    tenue: [7, 9.5],
    clarte: 0.25,
    piano: [0.7, 2.3],
    violon: 0.35,
    volume: 1.5,
  },
  // Presque immobile : une grande nappe claire, et quelques notes très hautes.
  {
    nom: "Aurore",
    accords: [
      { grave: 41, notes: [55, 60, 64, 69, 71] },
      { grave: 36, notes: [55, 59, 62, 64, 67] },
      { grave: 45, notes: [57, 60, 64, 67, 74] },
      { grave: 43, notes: [55, 60, 62, 67, 69] },
    ],
    gamme: [76, 79, 81, 83, 84, 86, 88, 91],
    tenue: [11, 15],
    clarte: 0.9,
    piano: [2.4, 6],
    violon: 0.55,
    volume: 1.5,
  },
];

/** Installe les musiciens à l'instant donné ; rend la fonction qui écrit la suite, jusqu'à un instant t. */
export function interpreter({ accords, gamme, tenue, clarte, piano, violon }: Morceau, i: Instruments, debut: number) {
  let prochain = debut + 0.2,
    place = 0,
    dernierViolon = auHasard(gamme);
  i.air(debut, 0.011);

  /** Le violon marche dans la gamme : la note voisine, ou celle d'après. */
  function chanter(t: number, duree: number) {
    const notes = Array.from({ length: parfois(0.5) ? 3 : 2 }, () => {
      const pas = auHasard([-2, -1, -1, 1, 1, 2]),
        ici = gamme.indexOf(dernierViolon);
      dernierViolon = gamme[Math.max(0, Math.min(gamme.length - 3, ici + pas))];
      return hz(dernierViolon);
    });
    i.violon(
      t,
      notes.map(frequence => ({ frequence, duree: (duree / notes.length) * entre(0.9, 1.1) })),
      entre(0.7, 1),
    );
  }

  function accordSuivant() {
    const { grave, notes } = accords[place],
      duree = entre(...tenue),
      t = prochain;
    i.nappe(t, notes.map(hz), duree, entre(0.85, 1), clarte);
    i.grave(t, hz(grave), duree, 0.9);
    // Le piano égrène l'accord sans se presser, puis laisse tomber des notes hautes, jamais en mesure.
    let doigt = t + entre(0.6, 1.4);
    for (const note of notes.slice(parfois(0.5) ? 1 : 2)) {
      i.piano(doigt, hz(note + 12), entre(0.35, 0.55));
      doigt += entre(0.22, 0.6);
    }
    for (doigt += entre(...piano); doigt < t + duree; doigt += entre(...piano)) {
      const note = auHasard(gamme);
      i.piano(doigt, hz(note), entre(0.3, 0.6));
      if (parfois(0.25)) i.piano(doigt + entre(0.1, 0.3), hz(auHasard(notes) + 12), 0.3);
    }
    if (t > debut + 5 && parfois(violon)) chanter(t + entre(0.5, 2), duree * entre(0.9, 1.15));
    prochain += duree;
    place = (place + (parfois(0.18) ? 2 : 1)) % accords.length;
  }

  return (jusqua: number) => {
    while (prochain < jusqua) accordSuivant();
  };
}
