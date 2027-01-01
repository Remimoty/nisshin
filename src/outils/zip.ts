/** Les documents d'un fichier ZIP dont le nom convient, avec leur contenu. Rien si ce n'est pas un ZIP. */
export async function lireLeZip(zip: Blob, voulu: (nom: string) => boolean): Promise<{ nom: string; texte: string }[]> {
  const octets = new DataView(await zip.arrayBuffer()),
    lus: { nom: string; texte: string }[] = [];
  // La table des matières est à la fin ; sa signature se cherche en remontant.
  let fin = octets.byteLength - 22;
  while (fin >= 0 && octets.getUint32(fin, true) != 0x06054b50) fin--;
  if (fin < 0) return lus;
  let ici = octets.getUint32(fin + 16, true);
  for (let n = octets.getUint16(fin + 10, true); n; n--) {
    if (octets.getUint32(ici, true) != 0x02014b50) return lus;
    const methode = octets.getUint16(ici + 10, true),
      taille = octets.getUint32(ici + 20, true),
      longueurDuNom = octets.getUint16(ici + 28, true),
      debut = octets.getUint32(ici + 42, true),
      nom = new TextDecoder().decode(new Uint8Array(octets.buffer, ici + 46, longueurDuNom));
    // 0 : rangé tel quel ; 8 : compressé.
    if (voulu(nom) && (methode == 0 || methode == 8)) {
      const contenu = debut + 30 + octets.getUint16(debut + 26, true) + octets.getUint16(debut + 28, true),
        morceau = zip.slice(contenu, contenu + taille);
      lus.push({
        nom,
        texte: await (methode == 0
          ? morceau.text()
          : new Response(morceau.stream().pipeThrough(new DecompressionStream("deflate-raw"))).text()),
      });
    }
    ici += 46 + longueurDuNom + octets.getUint16(ici + 30, true) + octets.getUint16(ici + 32, true);
  }
  return lus;
}
