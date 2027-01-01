/* Réunir deux versions du même journal, écrites chacune de son côté depuis un même point de départ. Ce qui n'a changé que d'un côté est
   repris tel quel ; ce qui a changé des deux côtés est réuni morceau par morceau. La règle, partout : dans le doute, on garde. */

type Objet = Record<string, unknown>;
const estObjet = (x: unknown): x is Objet => !!x && typeof x == "object" && !Array.isArray(x);

/** Le même contenu, quel que soit l'ordre des champs ; un champ vide vaut un champ absent. */
export function pareil(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a)) return Array.isArray(b) && a.length == b.length && a.every((x, i) => pareil(x, b[i]));
  if (!estObjet(a) || !estObjet(b)) return false;
  const cles = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const cle of cles) if (!pareil(a[cle], b[cle])) return false;
  return true;
}

/** Des listes où la place compte : la roue de la vie, le bingo, le matin et l'après-midi, une couleur. */
const PAR_PLACE = /^(hue|preset\.hue|plan\.(roue|bingo)\..+|demi\.[^.]+\.[^.]+)$/,
  /** Ce qui ne se coupe pas en deux : on prend l'un ou l'autre en entier. */
  ENTIER = /^(capsule|essai|city|plan\.ne|plan\.releves\..+|nfcLu|quetes\.[^.]+|w\.[^.]+)$/,
  /** Un texte au moins aussi long se garde des deux côtés, plutôt que d'en perdre un. */
  LONG = 30;

/** Ce qui fait qu'un élément est le même des deux côtés. */
function nomDe(x: unknown): string {
  if (!estObjet(x)) return JSON.stringify(x);
  const n =
    x.id ??
    x.name ??
    (x.title != null ? `${x.type}|${x.title}` : undefined) ??
    x.nom ??
    x.avec ??
    x.c ??
    (x.t == null ? x.x : undefined);
  return n != null ? String(n) : JSON.stringify(x);
}
/** La liste par noms ; deux éléments du même nom restent deux. */
function parNoms(liste: unknown[]) {
  const noms = new Map<string, unknown>();
  for (const x of liste) {
    const nom = nomDe(x);
    let place = nom;
    for (let n = 2; noms.has(place); n++) place = nom + "#" + n;
    noms.set(place, x);
  }
  return noms;
}

/**
 * avant : leur point de départ commun, ou rien si on ne le connaît pas, et alors rien ne s'efface.
 * laGagne : pour une même case changée des deux côtés, celle de là-bas est la plus récente.
 */
export function fusionner(avant: unknown, ici: unknown, la: unknown, laGagne: boolean, chemin = ""): unknown {
  if (pareil(ici, la) || pareil(avant, la)) return ici;
  if (pareil(avant, ici)) return la;
  // Effacé d'un côté, changé de l'autre : ce qui a été écrit l'emporte.
  if (ici === undefined) return la;
  if (la === undefined) return ici;
  const gagnant = laGagne ? la : ici;
  if (ENTIER.test(chemin)) return gagnant;
  const sous = (cle: string) => (chemin ? chemin + "." + cle : cle);
  if (estObjet(ici) && estObjet(la)) {
    const a = estObjet(avant) ? avant : {},
      tout: Objet = {};
    for (const cle of new Set([...Object.keys(ici), ...Object.keys(la)])) {
      const x = fusionner(a[cle], ici[cle], la[cle], laGagne, sous(cle));
      if (x !== undefined) tout[cle] = x;
    }
    return tout;
  }
  if (Array.isArray(ici) && Array.isArray(la)) {
    const a = Array.isArray(avant) ? avant : [];
    if (PAR_PLACE.test(chemin))
      return ici.length == la.length ? ici.map((x, i) => fusionner(a[i], x, la[i], laGagne, chemin + ".0")) : gagnant;
    return listes(a, ici, la, laGagne, chemin);
  }
  if (typeof ici == "string" && typeof la == "string") {
    if (ici.includes(la)) return ici;
    if (la.includes(ici)) return la;
    if (Math.min(ici.length, la.length) >= LONG && !ici.startsWith("data:")) return ici + "\n\n" + la;
  }
  return gagnant;
}

function listes(avant: unknown[], ici: unknown[], la: unknown[], laGagne: boolean, chemin: string) {
  const [a, i, l] = [avant, ici, la].map(parNoms),
    reste = new Map<string, unknown>();
  for (const nom of new Set([...i.keys(), ...l.keys()])) {
    const x = fusionner(a.get(nom), i.get(nom), l.get(nom), laGagne, chemin + "." + nom.replaceAll(".", " "));
    if (x !== undefined) reste.set(nom, x);
  }
  // L'ordre de celui qui l'a changé ; ce que l'autre a ajouté se glisse à la suite de son voisin.
  const communs = (x: Map<string, unknown>, y: Map<string, unknown>) =>
      [...x.keys()].filter(nom => y.has(nom)).join("\n"),
    iciARange = communs(i, a) != communs(a, i),
    [premier, second] = iciARange || !laGagne ? [i, l] : [l, i],
    ordre = [...premier.keys()].filter(nom => reste.has(nom));
  let voisin = -1;
  for (const nom of second.keys()) {
    const place = ordre.indexOf(nom);
    if (place >= 0) voisin = place;
    else if (reste.has(nom)) ordre.splice(++voisin, 0, nom);
  }
  return ordre.map(nom => reste.get(nom));
}
