import liste from "./livres.txt?raw";

/** Cent livres parmi les plus connus : leur titre en français, et en anglais. */
export const LIVRES = liste
  .trim()
  .split("\n")
  .map(ligne => ligne.split("|"))
  .map(([titre, anglais]) => ({ titre, anglais }));
