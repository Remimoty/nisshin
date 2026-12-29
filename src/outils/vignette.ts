const LARGEUR = 160,
  HAUTEUR = 240;

/** Réduit une photo au format d'une couverture, pour qu'elle tienne dans le journal. */
export async function enVignette(fichier: File): Promise<string> {
  const photo = await createImageBitmap(fichier),
    toile = document.createElement("canvas"),
    echelle = Math.max(LARGEUR / photo.width, HAUTEUR / photo.height),
    largeur = photo.width * echelle,
    hauteur = photo.height * echelle;
  toile.width = LARGEUR;
  toile.height = HAUTEUR;
  toile.getContext("2d")!.drawImage(photo, (LARGEUR - largeur) / 2, (HAUTEUR - hauteur) / 2, largeur, hauteur);
  return toile.toDataURL("image/jpeg", 0.7);
}
