import { telephone } from "./telephone";

/** Donne un fichier à la personne : le sélecteur d'Android, sinon la feuille de partage, sinon un téléchargement. */
export async function donnerUnFichier(nom: string, contenu: string, type: string) {
  // Android y range un CSV ou un texte ; la copie du journal a son propre chemin.
  if (telephone?.exporter) return telephone.exporter(nom, contenu);
  const fichier = new File([contenu], nom, { type });
  if (navigator.canShare?.({ files: [fichier] })) return navigator.share({ files: [fichier] });
  const lien = document.createElement("a");
  lien.href = URL.createObjectURL(fichier);
  lien.download = nom;
  lien.click();
  setTimeout(() => URL.revokeObjectURL(lien.href), 60_000);
}

/** Range une image ou une vidéo : dans la galerie du téléphone, sinon par la feuille de partage ou un téléchargement. */
export async function rangerLeFichier(contenu: Blob, nom: string): Promise<boolean> {
  const type = contenu.type.split(";")[0];
  if (telephone?.videoMorceau) {
    // Le pont vers Android ne porte que du texte : le fichier passe par petits bouts.
    const TAILLE = 384 * 1024;
    if (!telephone.videoMorceau("debut", nom, type)) return false;
    for (let i = 0; i < contenu.size; i += TAILLE) {
      const octets = new Uint8Array(await contenu.slice(i, i + TAILLE).arrayBuffer());
      let texte = "";
      for (let k = 0; k < octets.length; k += 8192) texte += String.fromCharCode(...octets.subarray(k, k + 8192));
      if (!telephone.videoMorceau("suite", btoa(texte), "")) return false;
    }
    return telephone.videoMorceau("fin", "", "");
  }
  const f = new File([contenu], nom, { type });
  if (navigator.canShare?.({ files: [f] }))
    return navigator.share({ files: [f] }).then(
      () => true,
      () => false,
    );
  const lien = document.createElement("a");
  lien.href = URL.createObjectURL(f);
  lien.download = nom;
  lien.click();
  setTimeout(() => URL.revokeObjectURL(lien.href), 60_000);
  return true;
}
