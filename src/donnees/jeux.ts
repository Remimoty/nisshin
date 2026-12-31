import liste from "./jeux.txt?raw";

/** Des jeux vidéo parmi les plus connus : titre, année, et page sur Wikipédia en anglais si elle porte un autre nom. */
export const JEUX = liste
  .trim()
  .split("\n")
  .map(ligne => {
    const [titre, an, page = titre] = ligne.split("|");
    return { titre, an, page };
  });
