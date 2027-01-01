// Range des tracés au pinceau en peu de place, sans rien en perdre : chaque point s'écrit par son écart avec le précédent, toutes les abscisses
// ensemble, puis toutes les ordonnées ; le tout est compressé. Deux fois plus petit que le même fichier en JSON. Relu par outils/traits.ts.
import { gzipSync } from "node:zlib";

/** signes : { 伊: [[contour, chemin], …] }, comme les donne animCJK. */
export function ranger(signes) {
  const abscisses = [],
    ordonnees = [],
    // Le signe, puis pour chaque trait les lettres de son contour et le nombre de points de son chemin.
    plan = [];
  for (const [signe, traits] of Object.entries(signes)) {
    let x = 0,
      y = 0;
    const poser = (a, b) => {
      if (!Number.isInteger(a) || !Number.isInteger(b)) throw Error("Un point n'est pas entier : " + signe);
      abscisses.push(a - x);
      ordonnees.push(b - y);
      [x, y] = [a, b];
    };
    plan.push(
      signe +
        traits
          .map(([contour, chemin]) => {
            for (const point of contour.matchAll(/(-?\d+),(-?\d+)/g)) poser(+point[1], +point[2]);
            for (const [a, b] of chemin) poser(a, b);
            return contour.replace(/-?\d+,-?\d+/g, "").replaceAll(" ", "") + chemin.length;
          })
          .join(" "),
    );
  }
  const octets = [];
  for (const n of [...abscisses, ...ordonnees]) {
    // Les petits écarts, de loin les plus nombreux, tiennent sur un octet.
    let reste = n < 0 ? -2 * n - 1 : 2 * n;
    for (; reste > 127; reste >>= 7) octets.push((reste & 127) | 128);
    octets.push(reste);
  }
  const texte = Buffer.from(plan.join("\n")),
    taille = Buffer.alloc(4);
  taille.writeUInt32LE(texte.length);
  return gzipSync(Buffer.concat([taille, texte, Buffer.from(octets)]), { level: 9 });
}
