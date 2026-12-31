import liste from "./animes.txt?raw";

/** Des séries animées japonaises parmi les plus connues : leur titre, et leur page sur Wikipédia en anglais si elle porte un autre nom. */
export const ANIMES = new Map(
  liste
    .trim()
    .split("\n")
    .map(ligne => ligne.split("|"))
    .map(([titre, page = titre]) => [titre, page] as const),
);
