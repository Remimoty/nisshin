/** Une image PNG, sans l'en-tête, à partir d'un dessin SVG : ce qu'Android sait afficher hors de l'app. */
export async function photographier(svg: string) {
  const image = new Image();
  image.src = "data:image/svg+xml," + encodeURIComponent(svg);
  await image.decode();
  const toile = document.createElement("canvas");
  toile.width = image.width;
  toile.height = image.height;
  toile.getContext("2d")!.drawImage(image, 0, 0);
  return toile.toDataURL("image/png").split(",")[1];
}
