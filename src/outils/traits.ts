/** Les traits d'un signe : son contour, puis le chemin du pinceau. Tracés d'animCJK, voir public/pinceau. */
export type Traits = Record<string, [contour: string, chemin: [number, number][]][]>;

/** Ce que chaque lettre d'un contour attend de points. */
const POINTS: Record<string, number> = { M: 1, L: 1, Q: 2, C: 3, Z: 0 };

/** Relit un fichier rangé par essais/outils/traits.mjs : voir là-bas comment il est fait. */
export async function lireLesTraits(adresse: string): Promise<Traits> {
  const reponse = await fetch(adresse);
  if (!reponse.ok) throw Error(adresse);
  const tout = new Uint8Array(
      await new Response(reponse.body!.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer(),
    ),
    taille = new DataView(tout.buffer).getUint32(0, true),
    plan = new TextDecoder().decode(tout.subarray(4, 4 + taille)).split("\n"),
    ecarts: number[] = [];
  for (let i = 4 + taille; i < tout.length;) {
    let n = 0,
      rang = 0;
    do n |= (tout[i] & 127) << (7 * rang++);
    while (tout[i++] & 128);
    ecarts.push(n & 1 ? -(n + 1) / 2 : n / 2);
  }
  const moitie = ecarts.length / 2,
    traits: Traits = {};
  let k = 0;
  for (const ligne of plan) {
    const [signe] = ligne;
    let x = 0,
      y = 0;
    const point = (): [number, number] => [(x += ecarts[k]), (y += ecarts[moitie + k++])];
    traits[signe] = ligne
      .slice(signe.length)
      .split(" ")
      .map(trait => {
        const contour = trait.replace(/\d+$/, "").replace(/[A-Z]/g, lettre => {
          const points = Array.from({ length: POINTS[lettre] }, () => point().join(","));
          return lettre + points.join(" ");
        });
        return [contour, Array.from({ length: +trait.match(/\d+$/)![0] }, point)];
      });
  }
  return traits;
}
