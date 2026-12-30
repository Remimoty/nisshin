import liste from "./albums.txt?raw";

/** Cent albums parmi les plus marquants, avec beaucoup de métal : titre, artiste, année. */
export const ALBUMS = liste
  .trim()
  .split("\n")
  .map(ligne => ligne.split("|"))
  .map(([titre, artiste, an]) => ({ titre, artiste, an }));
