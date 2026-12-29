import type { Point } from "./formes";

/* Le logo et les kanji 日新 (nisshin), dans l'ordre d'écriture, sur deux cases de 100. */
export const TRAITS = [
  "M22 14V88",
  "M22 15H78V88",
  "M22 50H78",
  "M22 85H78",
  "M130 7V19",
  "M113 20H148",
  "M120 26L124 37",
  "M141 25L137 37",
  "M108 39H152",
  "M111 57H150",
  "M130 40V93",
  "M129 58C125 68 118 77 109 83",
  "M132 61C137 65 142 69 147 75",
  "M187 11C178 16 169 19 160 20",
  "M160 20V50C160 68 156 82 147 92",
  "M160 46H193",
  "M178 46V94",
];
export const ANNEAU = "M25 7a13 13 0 1 0 4 10";

/** Les traits qui finissent en s'envolant (harai), au lieu de s'arrêter net. */
export const BALAYES = new Set([12, 13, 14]);

/** n points régulièrement espacés le long d'un tracé. */
export function pointsDuTrace(d: string, n: number): Point[] {
  const trace = document.createElementNS("http://www.w3.org/2000/svg", "path");
  trace.setAttribute("d", d);
  const longueur = trace.getTotalLength();
  return Array.from({ length: n }, (_, i) => {
    const { x, y } = trace.getPointAtLength((longueur * i) / (n - 1));
    return [x, y];
  });
}
