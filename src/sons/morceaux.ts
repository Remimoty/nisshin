import { auHasard, entre, parfois } from "./hasard";
import { hz, type Instruments } from "./instruments";

/* Les morceaux de Nisshin. Ce sont des règles plutôt que des partitions : des accords, des gammes et des rythmes entre
   lesquels les musiciens choisissent. La musique ne tourne donc jamais en boucle. */

export interface Morceau {
  /** Nom gardé dans le journal : ne pas le changer. */
  nom: string;
  /** Pour que tous sonnent aussi fort ; 1 par défaut. */
  volume?: number;
  /** Installe les musiciens à l'instant donné ; rend la fonction qui écrit la suite, jusqu'à un instant t. */
  jouer: (i: Instruments, debut: number) => (jusqua: number) => void;
}

/** Fait avancer un morceau mesure par mesure. */
function parMesures(debut: number, duree: number, mesure: (t: number, numero: number) => void) {
  let numero = 0;
  return (jusqua: number) => {
    while (debut + numero * duree < jusqua) {
      mesure(debut + numero * duree, numero);
      numero++;
    }
  };
}

/** Les notes blanches du piano, et les mêmes avec un si bémol. */
const BLANCHES = [0, 2, 4, 5, 7, 9, 11],
  AVEC_SI_BEMOL = [0, 2, 4, 5, 7, 9, 10];
/** La note juste en dessous, sans sortir de la gamme. */
function descendre(note: number, gamme: number[]) {
  do note--;
  while (!gamme.includes(note % 12));
  return note;
}

/** Une main humaine tombe un peu à côté du temps. */
const aPeuPres = (t: number) => t + entre(-0.012, 0.016);

/** Guitare claire en arpèges, violons qui gonflent, beaucoup d'espace. */
const melancolie: Morceau = {
  nom: "Mélancolie",
  jouer(i, debut) {
    const temps = 60 / 68,
      // La basse, puis les notes de l'accord, du grave à l'aigu.
      GRILLES = [
        [
          [45, 57, 60, 64, 71],
          [41, 57, 60, 64, 67],
          [48, 55, 60, 64, 74],
          [43, 55, 59, 62, 69],
        ],
        [
          [50, 57, 62, 65, 72],
          [45, 57, 60, 64, 71],
          [41, 53, 60, 64, 69],
          [40, 56, 59, 62, 64],
        ],
      ],
      DOIGTES = [
        [1, 2, 3, 4, 3, 2, 3, 2],
        [1, 3, 2, 4, 2, 3, 2, 3],
        [1, 2, 3, 2, 4, 3, 2, 1],
      ];
    i.fond(debut, [hz(33)], 0.006);
    let grille = GRILLES[0],
      doigte = DOIGTES[0];
    return parMesures(debut + 0.6, temps * 4, (t, numero) => {
      if (numero % 4 == 0) {
        grille = numero % 16 == 8 ? GRILLES[1] : numero % 16 == 0 || parfois(0.6) ? GRILLES[0] : GRILLES[1];
        doigte = auHasard(DOIGTES);
      }
      const accord = grille[numero % 4],
        // Toutes les huit mesures, la guitare laisse respirer les violons.
        silence = numero % 8 == 7;
      doigte.forEach((corde, n) => {
        if (n && (silence ? n > 2 : parfois(0.1))) return;
        i.guitare(aPeuPres(t + (n * temps) / 2), hz(accord[corde]), entre(0.42, 0.6) * (n % 4 ? 0.85 : 1));
      });
      i.basse(aPeuPres(t), hz(accord[0]), temps * 3.8, 0.55);
      if (numero > 3) i.cordesFrottees(t, accord.slice(1, 4).map(hz), temps * 4, numero % 8 > 3 ? 0.95 : 0.6);
      // Un violon seul, haut perché, de temps en temps : une note de l'accord, tenue, qui glisse vers la suivante.
      if (numero > 7 && numero % 2 == 0 && parfois(0.7)) {
        const haute = auHasard(accord.slice(2)) + 12;
        i.cordesFrottees(t + temps, [hz(haute)], temps * 2.4, 0.55);
        if (parfois(0.5)) i.cordesFrottees(t + temps * 3, [hz(descendre(haute, BLANCHES))], temps * 2, 0.4);
      }
      if (numero % 16 == 15) i.cloche(t + temps * 2, hz(accord[3] + 12));
    });
  },
};

/** Taiko, pulsation grave et flûte qui plane. */
const combat: Morceau = {
  nom: "Combat",
  jouer(i, debut) {
    const double = 60 / 88 / 4,
      // Force de chaque double croche ; 0 : silence. Le gros tambour, puis le petit.
      GROS = [
        [1, 0, 0, 0, 0, 0, 0.7, 0, 0, 0, 0.85, 0, 0, 0, 0, 0],
        [1, 0, 0, 0.6, 0, 0, 0.8, 0, 0, 0, 0.7, 0, 0.5, 0, 0, 0],
        [1, 0, 0, 0, 0, 0, 0, 0, 0.8, 0, 0, 0.5, 0, 0, 0.6, 0],
      ],
      PETIT = [
        [0, 0, 0, 0, 0.6, 0, 0, 0, 0, 0, 0, 0, 0.7, 0, 0.4, 0],
        [0, 0, 0.35, 0, 0.6, 0, 0, 0.35, 0, 0, 0, 0, 0.7, 0, 0.4, 0.5],
      ],
      // Basse et violons : ré mineur, puis ses voisins sombres.
      ACCORDS = [
        [38, 62, 65, 69],
        [38, 62, 65, 70],
        [34, 62, 65, 70],
        [36, 60, 64, 69],
      ],
      GAMME = [74, 75, 79, 81, 82, 86];
    i.fond(debut, [hz(26), hz(38)], 0.011);
    return parMesures(debut + 1, double * 16, (t, numero) => {
      const accord = ACCORDS[Math.floor(numero / 2) % 4],
        phase = numero % 16,
        // Le morceau monte par vagues de seize mesures : la basse seule, le tambour, tout le monde, puis on respire.
        tambour = numero > 1 && phase < 14,
        plein = phase > 5 && phase < 14;
      for (let n = 0; n < 16; n += 2) {
        // La pulsation : une basse courte qui insiste sur les temps.
        i.basse(t + n * double, hz(accord[0]), double * 1.9, n % 4 ? 0.34 : 0.58);
        if (plein && parfois(0.75)) i.baguettes(aPeuPres(t + (n + 1) * double), entre(0.2, 0.45));
      }
      if (tambour)
        auHasard(GROS).forEach((force, n) => force && i.taiko(t + n * double, force * (plein ? 0.95 : 0.7), true));
      if (plein) auHasard(PETIT).forEach((force, n) => force && i.taiko(aPeuPres(t + n * double), force, false));
      // Avant de respirer, un roulement qui enfle.
      if (phase == 13) for (let n = 8; n < 16; n++) i.taiko(t + n * double, 0.25 + (n - 8) * 0.09, false);
      if (numero % 2 == 0 && phase > 3) i.cordesFrottees(t, accord.slice(1).map(hz), double * 32, plein ? 0.9 : 0.5);
      if (numero % 4 == 2 && parfois(0.85)) {
        const note = auHasard(GAMME);
        i.flute(t, hz(note), double * 26, 1.25);
        if (parfois(0.6)) i.flute(t + double * 25, hz(descendre(note, AVEC_SI_BEMOL)), double * 20, 1);
      }
      if (phase == 14) i.cloche(t, hz(50));
    });
  },
};

/** Batterie feutrée, basse ronde, piano électrique, et le koto par petites touches. */
const nocturne: Morceau = {
  nom: "Nocturne",
  volume: 1.55,
  jouer(i, debut) {
    const temps = 60 / 72,
      // Les croches boitent un peu : c'est ce balancement qui berce.
      croche = (n: number) => Math.floor(n / 2) * temps + (n % 2) * temps * 0.6,
      ACCORDS = [
        [38, 60, 64, 65, 69],
        [43, 59, 64, 65, 69],
        [36, 59, 62, 64, 67],
        [45, 60, 62, 64, 67],
      ],
      GAMME = [69, 72, 74, 76, 79, 81, 84];
    i.fond(debut, [], 0.009);
    return parMesures(debut + 0.8, temps * 4, (t, numero) => {
      const [grave, ...accord] = ACCORDS[numero % 4],
        batterie = numero > 3 && numero % 16 < 14;
      // L'accord, égrené comme par une main, puis rappelé plus doucement.
      accord.forEach((note, n) => i.piano(t + n * 0.022, hz(note), temps * 3.4, entre(0.5, 0.65)));
      if (parfois(0.6)) accord.slice(1).forEach(note => i.piano(t + croche(5), hz(note), temps * 1.4, 0.32));
      i.basse(t, hz(grave), temps * 1.7, 0.85);
      i.basse(t + croche(5), hz(parfois(0.5) ? grave + 7 : grave), temps * 1.2, 0.6);
      if (batterie) {
        i.grosseCaisse(t, 0.75);
        i.grosseCaisse(t + croche(parfois(0.6) ? 5 : 4), 0.55);
        i.balai(aPeuPres(t + temps), 0.8);
        i.balai(aPeuPres(t + temps * 3), 0.9);
        for (let n = 0; n < 8; n++) if (parfois(0.86)) i.cymbale(aPeuPres(t + croche(n)), n % 2 ? 0.45 : 0.75);
      }
      if (numero > 1 && parfois(0.55)) {
        let place = auHasard([2, 3, 4]);
        for (let n = auHasard([2, 3, 4]); n && place < 8; n--) {
          i.koto(aPeuPres(t + croche(place)), hz(auHasard(GAMME)), entre(0.3, 0.5));
          place += auHasard([1, 1, 2]);
        }
      }
    });
  },
};

/** Trois paysages plus traditionnels : koto, flûte et cloche, sans mesure ni accords. */
function jardin(nom: string, gamme: number[], tonique: number, temps: number, partDeFlute: number): Morceau {
  const note = (degre: number) => hz(tonique + gamme[((degre % 5) + 5) % 5] + 12 * Math.floor(degre / gamme.length));
  return {
    nom,
    volume: 1.25,
    jouer(i, debut) {
      // Prochain instant de chaque musicien.
      let koto = debut + 1.2,
        flute = debut + 9,
        cloche = debut + 0.3,
        degre = 5;
      i.fond(debut, [hz(tonique - 12), hz(tonique - 5)], 0.012);
      /** Une phrase de koto : quelques pas dans la gamme, un repos sur une note stable, puis un silence. */
      function phrase() {
        const notes = Math.round(entre(3, 7));
        for (let n = 0; n < notes; n++) {
          const derniere = n == notes - 1;
          degre = derniere
            ? auHasard([0, 3, 5])
            : Math.max(-2, Math.min(9, degre + auHasard([-2, -1, -1, 1, 1, 2, 3])));
          const force = entre(0.45, 0.8) * (derniere ? 0.85 : 1),
            t = aPeuPres(koto);
          i.koto(t, note(degre), force);
          // Une basse sous la première note, une octave plus bas.
          if (!n) i.koto(t + 0.02, note(degre - 5), force * 0.55);
          koto += temps * (derniere ? 1 : auHasard([0.5, 1, 1, 1.5, 2]));
        }
        // De temps en temps, une même corde de plus en plus vite, comme une bille qui tombe.
        if (parfois(0.14))
          for (let n = 0, pas = 0.5; n < 9; n++, pas *= 0.82) {
            i.koto(koto, note(degre), 0.5 - n * 0.045);
            koto += pas;
          }
        koto += temps * entre(3, 6);
      }
      return jusqua => {
        while (koto < jusqua) phrase();
        while (flute < jusqua) {
          const duree = entre(4, 6.5),
            premier = auHasard([5, 7, 8]);
          if (parfois(partDeFlute)) {
            i.flute(flute, note(premier), duree);
            if (parfois(0.6)) i.flute(flute + duree * 0.9, note(premier - auHasard([1, 2])), duree);
          }
          flute += entre(14, 24);
        }
        while (cloche < jusqua) {
          i.cloche(cloche, hz(tonique + 12));
          cloche += entre(28, 46);
        }
      };
    },
  };
}

/** Le premier est celui de départ. */
export const MORCEAUX: Morceau[] = [
  melancolie,
  combat,
  nocturne,
  // Gammes japonaises : hirajōshi, posée et lumineuse ; miyako-bushi, celle des vieilles chansons de Kyoto.
  jardin("Aube", [0, 2, 3, 7, 8], 57, 0.92, 0.8),
  jardin("Jardin", [0, 1, 5, 7, 8], 59, 0.78, 0.5),
  jardin("Brume", [0, 2, 3, 7, 8], 52, 1.3, 1),
];
