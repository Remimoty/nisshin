// Maquette de l'atlas des rêves : atlas() rend le dessin de la carte, avec des données inventées. Rien ici ne va dans l'app.
import { bezier, coup, hasard, petitEnso } from "../../src/animations/pinceau";
// nom, fois, x, y, rayon, dessin
const N: [string, number, number, number, number, string][] = [
  ["l'eau", 14, 168, 215, 47, "eau"],
  ["le train", 9, 285, 318, 37, "train"],
  ["la maison d'enfance", 7, 78, 355, 32, "maison"],
  ["quelqu'un que je ne connais pas", 6, 215, 440, 29, "ombre"],
  ["la neige", 5, 300, 160, 26, "neige"],
  ["voler", 4, 62, 150, 23, "oiseau"],
  ["un film que je tourne", 4, 92, 505, 23, "film"],
  ["être en retard", 3, 322, 500, 19, "heure"],
];
const L: [number, number, number][] = [
  [0, 1, 6],
  [0, 2, 4],
  [0, 4, 3],
  [1, 3, 4],
  [1, 4, 3],
  [2, 3, 2],
  [3, 6, 2],
  [0, 5, 2],
  [1, 7, 3],
];
const D: Record<string, string> = {
  eau: "M-20 -4q5 -7 10 0t10 0t10 0t10 0M-20 5q5 -7 10 0t10 0t10 0t10 0M-14 14q5 -6 9 0t9 0t9 0",
  train: "M-13 11V-8q0 -6 6 -6h14q6 0 6 6V11zM-13 1H13M-7 -8H7M-9 16l-4 5M9 16l4 5M-7 6h1M6 6h1",
  maison: "M-13 -1L0 -13L13 -1M-9 -4V11H9V-4M-3 11V3H3V11",
  ombre: "M0 -11a5 5 0 1 0 .1 0M-9 12q0 -11 9 -11t9 11",
  neige: "M0 -11V11M-9.5 -5.5L9.5 5.5M-9.5 5.5L9.5 -5.5M-3 -8L0 -5L3 -8M-3 8L0 5L3 8",
  oiseau: "M-12 -2q6 -7 12 1q6 -8 12 -1",
  film: "M-10 -5H10V8H-10zM-10 -5L8 -11M-4 -5l3 -4M3 -5l3 -4",
  heure: "M0 -9a9 9 0 1 0 .1 0M0 -4V1L4 3",
};
(window as any).atlas = () =>
  L.map(([a, b, f], i) => {
    const [, , ax, ay, ar] = N[a],
      [, , bx, by, br] = N[b],
      d = Math.hypot(bx - ax, by - ay),
      ux = (bx - ax) / d,
      uy = (by - ay) / d,
      A: [number, number] = [ax + ux * (ar + 5), ay + uy * (ar + 5)],
      B: [number, number] = [bx - ux * (br + 5), by - uy * (br + 5)],
      c = (hasard(i + 3) - 0.5) * 50;
    return `<path d="${coup(bezier([A, [A[0] + (B[0] - A[0]) / 3 - uy * c, A[1] + (B[1] - A[1]) / 3 + ux * c], [A[0] + (B[0] - A[0]) * 0.66 - uy * c, A[1] + (B[1] - A[1]) * 0.66 + ux * c], B]), 1, 1.2 + f * 1.1, i * 7, true)}" fill="#1d1a17" opacity="${0.18 + f * 0.05}"/>`;
  }).join("") +
  N.map(([n, f, x, y, r, d], i) => {
    const mots = n.length > 16 ? [n.slice(0, n.lastIndexOf(" ", 16)), n.slice(n.lastIndexOf(" ", 16) + 1)] : [n];
    return `<g transform="translate(${x} ${y})"><circle r="${r}" fill="${i ? "#e9dfca" : "#d8432b"}" opacity="${i ? 1 : 0.93}"/><g transform="rotate(${i * 47}) scale(${(r + 1) / 100})" fill="none" stroke="#1d1a17" stroke-width="3.2" stroke-linecap="round"><path d="${petitEnso(1.5)}"/></g><path d="${D[d]}" transform="scale(${r / 25})" fill="none" stroke="${i ? "#1d1a17" : "#f7f1e3"}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>${mots.map((m, k) => `<text y="${r + 19 + k * 14}" text-anchor="middle" style="fill:#1d1a17;font-size:14px;font-weight:450">${m}</text>`).join("")}</g>`;
  }).join("");
