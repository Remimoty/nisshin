import liste from "./series.txt?raw";

/** Cent séries parmi les plus connues : leur titre, et leur page sur Wikipédia en anglais quand elle porte un autre nom. */
export const SERIES = new Map(
  liste
    .trim()
    .split("\n")
    .map(ligne => ligne.split("|"))
    .map(([titre, page = ""]) => [titre, page] as const),
);
