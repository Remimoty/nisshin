import type { Style } from "../outils/journal";

type Options = [cle: string, nom: string][];

/** Réglages à choix unique. "" est le réglage de départ. */
export const CHOIX_DE_STYLE: { titre: string; cle: keyof Style; options: Options }[] = [
  {
    titre: "Mode",
    cle: "mode",
    options: [
      ["", "Sombre"],
      ["light", "Clair"],
    ],
  },
  {
    titre: "Style",
    cle: "skin",
    options: [
      ["clay", "Claymorphism"],
      ["flat", "Flat design"],
      ["japan", "Japon doux"],
      ["liquid", "Liquid Glass (Apple)"],
      ["material", "Material (Google)"],
      ["spotify", "Façon Spotify"],
      ["notion", "Façon Notion"],
      ["", "Givre"],
      ["noir", "Noir profond"],
      ["mono", "Monochrome"],
      ["min", "Minimaliste"],
      ["ultramin", "Ultra minimaliste (sans titres)"],
      ["max", "Maximaliste"],
      ["papier", "Papier"],
      ["cyber", "Cyberpunk"],
      ["deco", "Art déco"],
    ],
  },
  {
    titre: "Palette",
    cle: "pal",
    options: [
      ["", "D'origine"],
      ["nord", "Nordique"],
      ["braise", "Braise"],
      ["aurore", "Aurore boréale"],
      ["pastel", "Pastel"],
      ["mono", "Une seule couleur"],
    ],
  },
  {
    titre: "Police",
    cle: "font",
    options: [
      ["", "Celle du style"],
      ["jost", "Jost"],
      ["inter", "Inter"],
      ["space", "Space Grotesk"],
      ["nunito", "Nunito"],
      ["serif", "Fraunces"],
      ["satoshi", "Satoshi"],
      ["clash", "Clash Display"],
      ["gambarino", "Gambarino"],
      ["boska", "Boska"],
      ["system", "Police du téléphone"],
    ],
  },
  {
    titre: "Angles",
    cle: "rad",
    options: [
      ["", "D'origine"],
      ["square", "Carrés"],
      ["soft", "Doux"],
      ["round", "Très ronds"],
    ],
  },
  {
    titre: "Couleur des bordures",
    cle: "side",
    options: [
      ["", "En bas"],
      ["top", "En haut"],
    ],
  },
  {
    titre: "Animation entre les pages",
    cle: "anim",
    options: [
      ["", "Verre flouté"],
      ["fade", "Fondu"],
      ["slide", "Glissement"],
      ["sun", "Soleil levant"],
      ["pinceau", "Coup de pinceau"],
      ["vague", "La vague"],
      ["none", "Aucune"],
    ],
  },
  {
    titre: "Mouvements",
    cle: "mouv",
    options: [
      ["", "Organique"],
      ["encre", "Encre"],
      ["jarvis", "Jarvis"],
      ["classique", "Classique"],
    ],
  },
];

/** Réglages à curseur. */
export const MESURES_DE_STYLE: {
  titre: string;
  cle: "fs" | "fw" | "bw" | "op";
  min: number;
  max: number;
  pas: number;
  depart: number;
  unite: string;
}[] = [
  { titre: "Taille du texte", cle: "fs", min: 80, max: 140, pas: 5, depart: 100, unite: " %" },
  { titre: "Épaisseur du texte", cle: "fw", min: 200, max: 600, pas: 50, depart: 300, unite: "" },
  { titre: "Épaisseur des bordures", cle: "bw", min: 0, max: 4, pas: 1, depart: 1, unite: " px" },
  { titre: "Opacité des tuiles", cle: "op", min: 0, max: 40, pas: 2, depart: 8, unite: " %" },
];

/** Réglages fins de « Mouvements » : le nom dépend du mouvement choisi. */
export const FINESSES: { cle: "pn" | "pe" | "pv"; min: number; max: number; noms: Record<string, string> }[] = [
  {
    cle: "pn",
    min: 20,
    max: 250,
    noms: { jarvis: "Nombre de particules", encre: "Quantité de gouttes", organique: "Quantité de gouttes" },
  },
  {
    cle: "pe",
    min: 40,
    max: 250,
    noms: {
      jarvis: "Taille des particules",
      encre: "Épaisseur du pinceau",
      organique: "Épaisseur des liens et des gouttes",
    },
  },
  {
    cle: "pv",
    min: 30,
    max: 250,
    noms: {
      jarvis: "Vitesse (Cercle et Raconte)",
      encre: "Vitesse (Cercle et Raconte)",
      organique: "Vitesse (Cercle et Raconte)",
    },
  },
];

/** Teinte (0 à 360) et vivacité (0 à 100) proposées pour « Une seule couleur ». */
export const TEINTES: [nom: string, teinte: number, vivacite: number][] = [
  ["Soleil", 9, 84],
  ["Ambre", 34, 87],
  ["Or", 43, 57],
  ["Forêt", 145, 45],
  ["Lagon", 178, 60],
  ["Ciel", 205, 80],
  ["Nuit", 235, 75],
  ["Violet", 268, 65],
  ["Rose", 335, 75],
  ["Gris", 210, 6],
];
