import { hasard } from "./pinceau";

/* La vague : trois rangs de crêtes à l'encre bleue traversent l'écran. En avançant, elle monte et laisse la page derrière elle ; en revenant,
   la mer se retire. Rien n'est recalculé en route : chaque rang est dessiné une fois, puis seulement déplacé. */

/** Une crête, sur 100 de large : la montée, la griffe qui se recourbe, le creux. y monte vers le bas, 0 est le sommet. */
const CRETE =
  "c16 -2 34 -12 47 -32c6 -10 14 -19 25 -20c9 -1 15 5 16 12c-6 -6 -14 -5 -17 1c-4 9 3 24 14 32c5 4 10 7 15 7";
/** Sa ligne d'écume, un peu en retrait, comme dans les estampes. */
const LISERE = "c16 -2 33 -10 46 -28c6 -9 12 -15 20 -16c4 0 7 1 9 4c-6 0 -10 5 -10 12c0 9 7 19 17 24c6 3 12 4 18 4";
const PERIODE = 100,
  SOMMET = 40;

interface Rang {
  /** Largeur d'une crête à l'écran, en pixels, et place du rang dans la vague. */
  large: number;
  place: number;
  eau: string;
  trait: string;
  ecume: string;
  /** De combien de crêtes il glisse sur le côté. */
  glisse: number;
}
/** Du plus lointain au plus proche. Le bleu de Prusse des estampes, et le blanc cassé du papier. */
const RANGS: Rang[] = [
  { large: 150, place: 0, eau: "#8fb4c6", trait: "#2b5877", ecume: "#f4ecda", glisse: -0.5 },
  { large: 210, place: 44, eau: "#3f7496", trait: "#17364f", ecume: "#f4ecda", glisse: 0.55 },
  { large: 290, place: 104, eau: "#1b3f5e", trait: "#0d2236", ecume: "#f7f1e3", glisse: -0.4 },
];
/** Hauteur d'un rang ; le plus proche descend plus bas, et c'est lui qui se fond dans la page. */
const HAUTEUR = 240,
  TRAINE = 460;

function dessinerLeRang({ large, eau, trait, ecume }: Rang, n: number, ecran: number) {
  const k = large / PERIODE,
    combien = Math.ceil(ecran / large) + 3,
    haut = (n == 2 ? TRAINE : HAUTEUR) / k,
    bord = `M0 ${SOMMET}` + CRETE.repeat(combien),
    lisere = `M0 ${SOMMET + 7}` + LISERE.repeat(combien),
    // Les rides de l'eau, sous chaque crête : trois traits de pinceau qui suivent la montée.
    rides = Array.from({ length: combien }, (_, i) =>
      [0, 1, 2]
        .map(r => {
          const x = i * PERIODE + 6 + r * 9,
            y = SOMMET + 16 + r * 11;
          return `M${x} ${y}q${26 - r * 3} -3 ${44 - r * 5} ${-22 + r * 4}`;
        })
        .join(""),
    ).join(""),
    // Des gouttes jaillissent des griffes.
    gouttes = Array.from({ length: combien * 4 }, (_, i) => {
      const graine = i + n * 100,
        x = Math.floor(i / 4) * PERIODE + 76 + 26 * hasard(graine),
        y = SOMMET - 46 - 16 * hasard(graine + 40) + 14 * (i % 4 == 0 ? 1 : 0);
      return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(0.7 + 1.5 * hasard(graine + 80)).toFixed(1)}"/>`;
    }).join(""),
    l = combien * PERIODE;
  return (
    `<svg viewBox="0 -30 ${l} ${haut}" width="${l * k}" height="${haut * k}" aria-hidden="true">` +
    `<path d="${bord}V${haut}H0Z" fill="${eau}"/>` +
    `<path d="${lisere}" fill="none" stroke="${ecume}" stroke-width="3.4" stroke-linecap="round"/>` +
    `<path d="${rides}" fill="none" stroke="${trait}" stroke-width="1.5" stroke-linecap="round" opacity=".6"/>` +
    `<path d="${bord}" fill="none" stroke="${trait}" stroke-width="1.7" stroke-linejoin="round"/>` +
    `<g fill="${ecume}">${gouttes}</g></svg>`
  );
}

const DUREE = 1_050;

/** sens : 1 elle monte et passe, -1 elle se retire. */
export function faireDeferler(sens: number) {
  const l = innerWidth,
    h = innerHeight,
    monte = sens >= 0,
    mer = document.createElement("div");
  mer.className = "voile mer" + (monte ? "" : " reflux");
  mer.innerHTML =
    '<div class="houle"><i class="blanc"></i><i class="fond"></i>' +
    RANGS.map(
      (r, n) => `<div class="rang" style="top:${r.place}px;left:${-r.large}px">${dessinerLeRang(r, n, l)}</div>`,
    ).join("") +
    "</div>";
  document.body.append(mer);
  const houle = mer.firstElementChild as HTMLElement,
    // Elle part de sous l'écran et finit au-dessus, écume comprise ; ou l'inverse.
    bas = h + 90,
    haut = -TRAINE - 160,
    [de, a] = monte ? [bas, haut] : [-90, bas];
  houle.animate([{ transform: `translateY(${de}px)` }, { transform: `translateY(${a}px)` }], {
    duration: DUREE,
    easing: monte ? "cubic-bezier(0.3, 0.05, 0.45, 1)" : "cubic-bezier(0.4, 0, 0.5, 1)",
    fill: "forwards",
  }).onfinish = () => mer.remove();
  mer.querySelectorAll<HTMLElement>(".rang").forEach((rang, i) =>
    rang.animate(
      // Chaque rang glisse de son côté, et se soulève un peu en passant.
      [
        { transform: "translate(0, 26px)" },
        { transform: `translate(${(RANGS[i].glisse * RANGS[i].large) / 2}px, 0)` },
        { transform: `translate(${RANGS[i].glisse * RANGS[i].large}px, 18px)` },
      ],
      { duration: DUREE, easing: "ease-in-out", fill: "forwards" },
    ),
  );
}
