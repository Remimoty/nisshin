/** Réduit et recadre une photo, pour qu'elle tienne dans le journal. D'origine : le format d'une couverture. */
export async function enVignette(fichier: File, largeurVoulue = 160, hauteurVoulue = 240): Promise<string> {
  const photo = await createImageBitmap(fichier),
    toile = document.createElement("canvas"),
    echelle = Math.max(largeurVoulue / photo.width, hauteurVoulue / photo.height),
    largeur = photo.width * echelle,
    hauteur = photo.height * echelle;
  toile.width = largeurVoulue;
  toile.height = hauteurVoulue;
  toile
    .getContext("2d")!
    .drawImage(photo, (largeurVoulue - largeur) / 2, (hauteurVoulue - hauteur) / 2, largeur, hauteur);
  return toile.toDataURL("image/jpeg", 0.7);
}
