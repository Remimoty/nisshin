import type { Point } from "./formes";
import { coup, hasard } from "./pinceau";

/* Le tableau du mois : chaque habitude faite y pose un ou plusieurs coups de pinceau. La scène dépend du mois.
   Dessin de 300 sur 380. */

export interface Trait {
  /** Contour du trait, posé jusqu'à la fraction k. */
  tracer: (k: number) => string;
  couleur: string;
  opacite: number;
}

const ENCRE = "#1d1a17",
  SOLEIL = "#d8432b",
  ROSE = "#c9566b";

class Scene {
  traits: Trait[] = [];
  /** De quoi varier d'une année à l'autre. */
  constructor(private graine: number) {}
  alea(a: number, b: number) {
    return a + (b - a) * hasard(this.graine + this.traits.length * 3.7 + a * 0.31 + b);
  }
  /** Un coup de pinceau le long d'une courbe de Bézier. */
  trait(p: Point[], epaisseur: number, opacite = 0.9, couleur = ENCRE, balaye = true) {
    const [a, b, c = b, d = c] = p,
      n = 22,
      points = Array.from({ length: n + 1 }, (_, i): Point => {
        const t = i / n,
          u = 1 - t,
          sur = (k: 0 | 1) => u ** 3 * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t ** 3 * d[k];
        return [sur(0), sur(1)];
      }),
      graine = this.graine + this.traits.length * 11;
    this.traits.push({ tracer: k => coup(points, k, epaisseur, graine, balaye), couleur, opacite });
  }
  droit(a: Point, b: Point, epaisseur: number, opacite = 0.9, couleur = ENCRE, balaye = false) {
    const vers = (t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    this.trait([a, vers(0.33), vers(0.66), b], epaisseur, opacite, couleur, balaye);
  }
  /** Une tache ronde, un peu irrégulière, qui s'étale. */
  rond([x, y]: Point, rayon: number, opacite = 0.9, couleur = SOLEIL) {
    const graine = this.graine + this.traits.length;
    this.traits.push({
      couleur,
      opacite,
      tracer: k =>
        "M" +
        Array.from({ length: 30 }, (_, i) => {
          const a = (i / 30) * 2 * Math.PI,
            r = rayon * k * (1 + 0.035 * Math.sin(a * 3 + graine) + 0.02 * Math.sin(a * 7 + graine * 2));
          return `${(x + Math.cos(a) * r).toFixed(1)} ${(y + Math.sin(a) * r).toFixed(1)}`;
        }).join("L") +
        "Z",
    });
  }
  /** Cinq pétales et un cœur, d'un seul geste. */
  fleur([x, y]: Point, taille: number, couleur = ROSE) {
    const tourne = this.alea(0, 1.2);
    this.traits.push({
      couleur,
      opacite: this.alea(0.65, 0.95),
      tracer: k =>
        Array.from({ length: 5 }, (_, i) => {
          const a = tourne + (i / 5) * 2 * Math.PI,
            r = taille * k,
            en = (angle: number, loin: number) =>
              `${(x + Math.cos(angle) * loin).toFixed(1)} ${(y + Math.sin(angle) * loin).toFixed(1)}`;
          return `M${en(a, r * 0.18)}Q${en(a - 0.75, r * 0.95)} ${en(a - 0.12, r)}L${en(a, r * 0.86)}L${en(a + 0.12, r)}Q${en(a + 0.75, r * 0.95)} ${en(a, r * 0.18)}Z`;
        }).join(""),
    });
  }
  oiseau([x, y]: Point, t: number) {
    this.trait(
      [
        [x - t, y - t * 0.35],
        [x - t * 0.5, y - t * 0.55],
        [x - t * 0.15, y - t * 0.2],
        [x, y],
      ],
      2.4,
    );
    this.trait(
      [
        [x, y],
        [x + t * 0.15, y - t * 0.3],
        [x + t * 0.5, y - t * 0.7],
        [x + t, y - t * 0.5],
      ],
      2.4,
    );
  }
  brume(y: number, opacite = 0.13) {
    const x = this.alea(10, 60),
      l = this.alea(120, 200);
    this.trait(
      [
        [x, y],
        [x + l * 0.3, y - 4],
        [x + l * 0.6, y + 4],
        [x + l, y],
      ],
      this.alea(7, 13),
      opacite,
    );
  }
  pin([x, y]: Point, h: number) {
    this.trait(
      [
        [x, y],
        [x + 3, y - h * 0.4],
        [x - 3, y - h * 0.7],
        [x + 1, y - h],
      ],
      3.2,
    );
    for (let i = 0; i < 4; i++) {
      const l = h * (0.13 + i * 0.09),
        yy = y - h + 5 + i * h * 0.21;
      this.trait(
        [
          [x - l, yy + 5],
          [x - l * 0.4, yy - 3],
          [x + l * 0.4, yy - 3],
          [x + l, yy + 5],
        ],
        7,
        0.85,
      );
    }
  }
}

type Peindre = (s: Scene) => void;

const montagne: Peindre = s => {
  s.trait([[22, 262], [80, 232], [112, 150], [141, 108]], 11, 0.85, ENCRE, false); // prettier-ignore
  s.trait(
    [
      [160, 107],
      [186, 150],
      [222, 236],
      [284, 262],
    ],
    12,
    0.8,
  );
  s.trait(
    [
      [141, 108],
      [147, 101],
      [154, 102],
      [160, 107],
    ],
    7,
  );
  s.rond([222, 84], 25);
  s.trait(
    [
      [118, 148],
      [128, 136],
      [130, 160],
      [140, 142],
    ],
    5,
    0.6,
  );
  s.trait(
    [
      [140, 142],
      [149, 166],
      [156, 138],
      [166, 156],
    ],
    5,
    0.6,
  );
  s.trait(
    [
      [166, 156],
      [172, 144],
      [178, 164],
      [184, 154],
    ],
    4,
    0.55,
  );
  s.brume(250, 0.2);
  s.brume(236);
  s.pin([52, 334], 74);
  s.trait(
    [
      [0, 338],
      [60, 318],
      [110, 330],
      [170, 340],
    ],
    12,
    0.8,
  );
  s.oiseau([92, 78], 12);
  s.pin([88, 338], 52);
  s.trait(
    [
      [110, 128],
      [100, 170],
      [84, 210],
      [66, 238],
    ],
    8,
    0.2,
  );
  s.trait(
    [
      [184, 168],
      [200, 204],
      [220, 232],
      [244, 246],
    ],
    9,
    0.2,
  );
  s.oiseau([116, 64], 9);
  s.brume(272, 0.16);
  s.pin([24, 340], 48);
  for (let i = 0; i < 7; i++) {
    const x = s.alea(150, 230),
      y = 300 + i * 9;
    s.droit([x, y], [x + s.alea(24, 62), y], 2.6, 0.5);
  }
  s.trait(
    [
      [150, 124],
      [148, 160],
      [140, 200],
      [132, 232],
    ],
    7,
    0.13,
  );
  s.trait(
    [
      [158, 124],
      [166, 170],
      [180, 210],
      [190, 238],
    ],
    7,
    0.13,
  );
  s.oiseau([70, 96], 7);
  for (let i = 0; i < 9; i++)
    s.trait(
      [
        [8 + i * 13, 352],
        [9 + i * 13, 342],
        [12 + i * 13, 336],
        [s.alea(8, 20) + i * 13, 328],
      ],
      2.6,
      0.7,
    );
  for (let i = 0; i < 6; i++) s.brume(s.alea(196, 292), 0.07);
  s.oiseau([140, 50], 6);
};

const branche =
  (couleur: string): Peindre =>
  s => {
    s.trait(
      [
        [-6, 322],
        [40, 300],
        [66, 262],
        [98, 236],
      ],
      19,
      0.92,
      ENCRE,
      false,
    );
    s.trait(
      [
        [96, 238],
        [130, 206],
        [150, 176],
        [196, 148],
      ],
      13,
    );
    s.fleur([150, 176], 14, couleur);
    s.trait(
      [
        [192, 150],
        [224, 132],
        [244, 112],
        [272, 96],
      ],
      7,
    );
    s.fleur([206, 138], 15, couleur);
    s.trait(
      [
        [104, 230],
        [104, 180],
        [92, 140],
        [100, 92],
      ],
      9,
    );
    s.fleur([97, 122], 15, couleur);
    s.rond([224, 268], 27, 0.85);
    s.trait(
      [
        [144, 184],
        [152, 136],
        [148, 102],
        [168, 66],
      ],
      6,
    );
    s.fleur([157, 88], 13, couleur);
    s.trait(
      [
        [60, 270],
        [44, 222],
        [30, 200],
        [34, 166],
      ],
      6,
    );
    s.fleur([33, 182], 13, couleur);
    s.trait(
      [
        [98, 128],
        [78, 108],
        [66, 92],
        [62, 66],
      ],
      4.5,
    );
    s.trait(
      [
        [214, 138],
        [236, 150],
        [252, 154],
        [280, 150],
      ],
      4.5,
    );
    s.fleur([254, 153], 13, couleur);
    s.trait(
      [
        [164, 76],
        [184, 62],
        [196, 56],
        [206, 38],
      ],
      3.5,
    );
    s.fleur([264, 100], 14, couleur);
    const rameaux: Point[] = [[62, 76], [102, 96], [168, 68], [204, 44], [36, 168], [176, 158], [230, 130], [150, 128], [112, 208], [240, 116], [82, 112], [48, 230], [272, 92], [126, 196], [190, 58]]; // prettier-ignore
    for (const [x, y] of rameaux) s.fleur([x + s.alea(-6, 6), y + s.alea(-6, 6)], s.alea(9, 15), couleur);
    for (const [x, y] of rameaux.slice(0, 9)) s.rond([x + s.alea(6, 18), y - s.alea(4, 16)], 3.4, 0.85, couleur);
    for (let i = 0; i < 12; i++) {
      const x = s.alea(40, 280),
        y = s.alea(200, 356);
      s.trait(
        [
          [x, y],
          [x + 4, y - 4],
          [x + 8, y - 2],
          [x + 10, y + 3],
        ],
        5.5,
        0.55,
        couleur,
      );
    }
    s.trait(
      [
        [30, 304],
        [52, 290],
        [66, 274],
        [84, 258],
      ],
      4,
      0.25,
    );
    s.oiseau([60, 40], 9);
    s.brume(348, 0.1);
  };

const bambou: Peindre = s => {
  const tige = (x: number, haut: number, ep: number, op: number, penche: number) => {
    const n = 5,
      h = (384 - haut) / n;
    for (let i = 0; i < n; i++) {
      const y = 384 - i * h,
        cx = x + penche * i * i;
      s.droit([cx, y], [x + penche * (i + 1) ** 2, y - h + 5], ep, op);
      if (i)
        s.trait(
          [
            [cx - ep * 0.7, y + 3],
            [cx - 2, y - 1],
            [cx + 2, y - 1],
            [cx + ep * 0.7, y + 3],
          ],
          3,
          op,
        );
    }
  };
  const feuille = (x: number, y: number, angle: number, l: number, op: number) => {
    const c = Math.cos(angle) * l,
      t = Math.sin(angle) * l;
    s.trait([[x, y], [x + c * 0.3 - t * 0.08, y + t * 0.3 + c * 0.08], [x + c * 0.7, y + t * 0.7], [x + c, y + t]], l * 0.2, op); // prettier-ignore
  };
  tige(120, 4, 13, 0.88, 1.4);
  s.rond([224, 92], 29);
  s.trait(
    [
      [128, 152],
      [150, 134],
      [172, 128],
      [196, 130],
    ],
    3,
  );
  for (const a of [0.2, 0.75, 1.3]) feuille(192, 130, a, 58, 0.9);
  tige(78, 40, 9, 0.6, -1);
  s.trait(
    [
      [124, 226],
      [98, 208],
      [70, 204],
      [48, 212],
    ],
    3,
  );
  for (const a of [2.9, 2.35, 1.8]) feuille(52, 211, a, 52, 0.88);
  s.trait(
    [
      [140, 78],
      [120, 58],
      [100, 50],
      [78, 54],
    ],
    2.6,
  );
  for (const a of [2.9, 2.3, 1.7]) feuille(82, 53, a, 50, 0.85);
  tige(196, 60, 7, 0.24, 1.2);
  for (const [x, y, sens] of [
    [168, 128, 1],
    [150, 40, 1],
    [232, 210, 1],
    [66, 128, -1],
    [152, 250, 1],
    [96, 300, -1],
  ] as const)
    // prettier-ignore
    for (const a of [0.35, 0.95, 1.5]) feuille(x, y, sens > 0 ? a : Math.PI - a, s.alea(34, 54), s.alea(0.3, 0.85));
  s.oiseau([256, 48], 8);
  s.brume(350, 0.14);
  s.brume(330, 0.1);
};

const vague: Peindre = s => {
  s.trait(
    [
      [-6, 330],
      [40, 250],
      [70, 150],
      [168, 112],
    ],
    17,
    0.9,
    ENCRE,
    false,
  );
  s.trait(
    [
      [160, 112],
      [206, 104],
      [226, 142],
      [196, 166],
    ],
    12,
  );
  s.trait(
    [
      [196, 166],
      [168, 146],
      [130, 176],
      [128, 232],
    ],
    9,
    0.75,
  );
  s.rond([238, 76], 24);
  s.trait(
    [
      [128, 232],
      [130, 292],
      [200, 318],
      [306, 288],
    ],
    12,
    0.8,
  );
  s.trait(
    [
      [184, 246],
      [200, 226],
      [208, 216],
      [218, 212],
    ],
    6,
    0.55,
  );
  s.trait(
    [
      [218, 212],
      [230, 220],
      [244, 236],
      [262, 246],
    ],
    6,
    0.5,
  );
  for (let i = 0; i < 7; i++) {
    const a = -0.5 + i * 0.36,
      x = 188 + Math.cos(a) * 34,
      y = 134 + Math.sin(a) * 30;
    s.trait(
      [
        [x, y],
        [x + 8, y + 2],
        [x + 12, y + 9],
        [x + 6, y + 14],
      ],
      5,
      0.85,
    );
  }
  for (let i = 0; i < 6; i++)
    s.trait([[4 + i * 15, 338 - i * 4], [44 + i * 12, 262 - i * 8], [76 + i * 9, 184 - i * 6], [140 + i * 5, 134 + i * 4]], 3.4, 0.4); // prettier-ignore
  for (let i = 0; i < 14; i++) s.rond([s.alea(168, 262), s.alea(84, 190)], s.alea(1.4, 3.4), 0.6, ENCRE);
  for (let i = 0; i < 5; i++)
    s.trait(
      [
        [-4, 344 + i * 8],
        [80, 322 + i * 9],
        [170, 356 + i * 5],
        [306, 322 + i * 10],
      ],
      5,
      0.42,
    );
  s.trait(
    [
      [208, 290],
      [226, 304],
      [252, 304],
      [274, 284],
    ],
    7,
  );
  s.droit([240, 298], [242, 262], 2.4);
  s.trait(
    [
      [242, 264],
      [258, 272],
      [262, 284],
      [258, 290],
    ],
    5,
    0.6,
  );
  s.oiseau([76, 78], 11);
  s.oiseau([106, 60], 7);
  for (let i = 0; i < 6; i++) s.brume(s.alea(212, 262), 0.06);
};

const torii: Peindre = s => {
  s.droit([98, 306], [103, 146], 13, 0.92, SOLEIL);
  s.droit([204, 306], [199, 146], 13, 0.92, SOLEIL);
  s.trait(
    [
      [62, 128],
      [110, 142],
      [192, 142],
      [240, 128],
    ],
    17,
    0.95,
    ENCRE,
    false,
  );
  s.trait(
    [
      [84, 178],
      [120, 177],
      [182, 177],
      [218, 178],
    ],
    10,
    0.92,
    SOLEIL,
    false,
  );
  s.droit([151, 146], [151, 174], 8, 0.9, SOLEIL);
  s.trait(
    [
      [40, 304],
      [110, 312],
      [190, 312],
      [262, 304],
    ],
    6,
    0.7,
  );
  s.trait(
    [
      [0, 286],
      [60, 212],
      [92, 206],
      [140, 250],
    ],
    14,
    0.16,
  );
  s.trait(
    [
      [136, 252],
      [190, 196],
      [236, 198],
      [304, 272],
    ],
    14,
    0.16,
  );
  s.rond([151, 74], 25, 0.8, ENCRE);
  s.pin([34, 306], 92);
  s.pin([268, 306], 76);
  for (let i = 0; i < 9; i++) {
    const l = s.alea(24, 64),
      x = 151 + s.alea(-56, 56);
    s.droit([x - l / 2, 322 + i * 6], [x + l / 2, 322 + i * 6], 2.8, 0.45, i % 3 == 1 ? SOLEIL : ENCRE);
  }
  s.oiseau([210, 72], 11);
  s.oiseau([236, 54], 7);
  s.pin([10, 310], 60);
  s.pin([290, 312], 56);
  for (let i = 0; i < 5; i++) s.brume(s.alea(236, 296), 0.09);
  s.droit([98, 318], [101, 348], 9, 0.3, SOLEIL);
  s.droit([204, 318], [201, 348], 9, 0.3, SOLEIL);
};

const PAR_MOIS = [montagne, branche(ROSE), torii, branche("#d98a96"), bambou, vague, montagne, vague, bambou, torii, montagne, branche("#a8322c")]; // prettier-ignore

const gardees = new Map<string, Trait[]>();
/** Tous les traits d'un mois « AAAA-MM », dans l'ordre où ils se posent. */
export function traitsDuMois(mois: string): Trait[] {
  if (!gardees.has(mois)) {
    const scene = new Scene(+mois.slice(0, 4) * 13 + +mois.slice(5));
    PAR_MOIS[+mois.slice(5) - 1](scene);
    gardees.set(mois, scene.traits);
  }
  return gardees.get(mois)!;
}

/** Combien de traits pour ce nombre d'habitudes faites : les premières comptent beaucoup, et rien ne se perd jamais. */
export const traitsGagnes = (faites: number, total: number) =>
  faites ? Math.min(total, Math.ceil(total * 1.04 * (1 - Math.exp(-faites / 26)))) : 0;
