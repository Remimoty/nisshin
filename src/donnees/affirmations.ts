/** Des affirmations, chacune avec l'adage (son numéro dans adages.txt) qui dit la même idée. Le texte français sert de nom de
    rangement : ne pas le changer. */
export const AFFIRMATIONS: [string, [string, string][]][] = [
  [
    "Tenir",
    [
      ["Je tombe, et je me relève.", "5"],
      ["Un pas aujourd'hui me suffit.", "4"],
      ["Je finis ce que je commence.", "24"],
      ["J'avance même quand ça ne se voit pas.", "18"],
      ["Je peux recommencer aujourd'hui.", "26"],
      ["Je reste, et la pierre se réchauffe.", "3"],
    ],
  ],
  [
    "Calme",
    [
      ["J'ai le droit de me reposer.", "1"],
      ["Je ne regarde pas en arrière plus longtemps qu'il ne faut.", "31"],
      ["Je n'ai rien à prouver aujourd'hui.", "40"],
      ["Je laisse passer ce qui ne dépend pas de moi.", "50"],
      ["Je fais une seule chose à la fois.", "16"],
      ["Je laisse demain à demain.", "9"],
    ],
  ],
  [
    "Créer",
    [
      ["Mon regard vaut la peine d'être montré.", "48"],
      ["Je fais, puis je juge.", "27"],
      ["Je commence petit, mais je commence.", "17"],
      ["Je crée d'abord pour moi.", "36"],
      ["Je montre avant de trouver ça parfait.", "15"],
      ["Quand l'idée vient, je m'y mets le jour même.", "46"],
      ["Je me laisse le temps de devenir bon.", "33"],
    ],
  ],
  [
    "Aimer",
    [
      ["Je mérite des gens fiables.", "32"],
      ["Je dis ce que je ressens, simplement.", "8"],
      ["Je laisse les autres m'aider.", "42"],
      ["Je donne sans compter les points.", "20"],
      ["J'ai ma couleur, et je laisse aux autres la leur.", "43"],
      ["J'ouvre ma porte à la joie.", "11"],
    ],
  ],
];
/** Le numéro de l'adage qui va avec ; rien pour celles que la personne a écrites. */
export const adageDe = (texte: string) => AFFIRMATIONS.flatMap(([, toutes]) => toutes).find(([x]) => x == texte)?.[1];
