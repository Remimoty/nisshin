/** Lit un fichier CSV (export de Lexu ou Letterboxd) : une liste de lignes, chacune étant une liste de cases. */
export function lireCsv(contenu: string, separateur = ","): string[][] {
  const texte = contenu.replace(/^\uFEFF/, ""),
    lignes: string[][] = [[]];
  let texteDeLaCase = "",
    entreGuillemets = false;
  const finirLaCase = () => {
    lignes.at(-1)!.push(texteDeLaCase);
    texteDeLaCase = "";
  };
  for (let i = 0; i < texte.length; i++) {
    const lettre = texte[i];
    if (entreGuillemets) {
      // Deux guillemets de suite en représentent un seul.
      if (lettre == '"' && texte[i + 1] == '"') texteDeLaCase += texte[++i];
      else if (lettre == '"') entreGuillemets = false;
      else texteDeLaCase += lettre;
    } else if (lettre == '"') entreGuillemets = true;
    else if (lettre == separateur) finirLaCase();
    else if (lettre == "\n") {
      finirLaCase();
      lignes.push([]);
    } else if (lettre != "\r") texteDeLaCase += lettre;
  }
  finirLaCase();
  return lignes;
}
