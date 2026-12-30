/** Les couleurs du daruma : corps, ombre et dorures. Leur sens varie selon les ateliers ; voici le plus courant. */
export const DARUMAS: { cle: string; nom: string; sens: string; teintes: [string, string, string] }[] = [
  { cle: "", nom: "Rouge", sens: "La chance", teintes: ["#d8432b", "#9c2a1a", "#e0ad4c"] },
  { cle: "noir", nom: "Noir", sens: "Le travail, les affaires", teintes: ["#26262a", "#141416", "#d9a441"] },
  { cle: "blanc", nom: "Blanc", sens: "La persévérance", teintes: ["#f7f4ee", "#cfc6b4", "#b98a35"] },
  { cle: "dore", nom: "Doré", sens: "L'argent", teintes: ["#d3a02f", "#9c701a", "#5a3a0c"] },
  { cle: "vert", nom: "Vert", sens: "La santé", teintes: ["#3f7d52", "#29573a", "#e2bf6a"] },
  { cle: "rose", nom: "Rose", sens: "L'amour", teintes: ["#dd8a94", "#b9616e", "#fbe9c4"] },
  { cle: "violet", nom: "Violet", sens: "La longue vie", teintes: ["#6c4f8f", "#4a3368", "#e2bf6a"] },
  { cle: "bleu", nom: "Bleu", sens: "Les études", teintes: ["#2f5f93", "#1f4268", "#e2bf6a"] },
];
