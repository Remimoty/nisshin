import { telephone } from "./telephone";

/** Donne un fichier à la personne : le sélecteur d'Android, sinon la feuille de partage, sinon un téléchargement. */
export async function donnerUnFichier(nom: string, contenu: string, type: string) {
  // Android ne sait enregistrer que les CSV ainsi ; la copie du journal y a son propre chemin.
  if (telephone?.exporter) return telephone.exporter(nom, contenu);
  const fichier = new File([contenu], nom, { type });
  if (navigator.canShare?.({ files: [fichier] })) return navigator.share({ files: [fichier] });
  const lien = document.createElement("a");
  lien.href = URL.createObjectURL(fichier);
  lien.download = nom;
  lien.click();
  setTimeout(() => URL.revokeObjectURL(lien.href), 60_000);
}
