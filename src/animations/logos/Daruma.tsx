import { DARUMAS } from "../../donnees/darumas";
import { bezier, coup } from "../pinceau";
import type { Point } from "../formes";
import { doux, entre, FINI, pose } from "./temps";

const NOIR = "#15120f",
  VISAGE = "#ece1cb";

/** Un coup de pinceau et son reflet, de chaque côté du visage. */
function paire(points: [Point, Point, Point, Point], epaisseur: number, graine: number) {
  const droite = bezier(points, 26);
  return [droite, droite.map(([x, y]): Point => [-x, y])].map(cote => coup(cote, 1, epaisseur, graine, true)).join("");
}
// prettier-ignore
const ENCRE =
    paire([[6, -22], [16, -29], [30, -31], [42, -24]], 9, 5) +
    paire([[3, 15], [12, 13], [24, 16], [31, 24]], 4.6, 9) +
    paire([[5, 25], [9, 29], [12, 33], [12, 39]], 3, 3),
  // prettier-ignore
  DORURES = paire([[50, 30], [38, 26], [30, 34], [27, 52]], 4.6, 7) + paire([[54, 16], [44, 14], [38, 18], [35, 26]], 3.4, 8);

const CORPS = "M0 -72C48 -72 66 -32 66 8C66 44 46 62 0 62C-46 62 -66 44 -66 8C-66 -32 -48 -72 0 -72Z",
  OMBRE = "M66 8C66 44 46 62 0 62C-46 62 -66 44 -66 8C-60 40 -36 50 0 50C36 50 60 40 66 8Z",
  FACE =
    "M0 -36C12 -50 34 -46 43 -31C54 -10 46 20 26 30C14 36 -14 36 -26 30C-46 20 -54 -10 -43 -31C-34 -46 -12 -50 0 -36Z";

/** Renversé, il se redresse toujours. Puis son second œil se peint, comme quand un vœu est tenu. */
export function Daruma({ couleur, t = FINI }: { couleur?: string; t?: number }) {
  const [fond, ombre, dorure] = (DARUMAS.find(d => d.cle == couleur) ?? DARUMAS[0]).teintes,
    x = entre(t, 0.05, 1.7),
    penche = t == FINI ? 0 : -70 * Math.exp(-5.2 * x) * Math.cos(x * 17),
    glisse = penche * 0.62,
    second = pose(entre(t, 1.95, 2.3));
  return (
    <svg className="embleme" viewBox="-80 -80 160 160" aria-hidden="true">
      <g stroke="none" opacity={doux(entre(t, 0, 0.2))}>
        <ellipse cx={glisse} cy="72" rx="44" ry="3.6" fill="currentColor" opacity=".12" />
        <g transform={`translate(${glisse} 70) rotate(${penche}) translate(0 -62)`}>
          <path d={CORPS} fill={fond} stroke={ombre} strokeWidth="1.6" />
          <path d={OMBRE} fill={ombre} opacity=".55" />
          <path d={FACE} fill={VISAGE} />
          {[-18, 18].map(ou => (
            <g key={ou} transform={`translate(${ou} -6)`}>
              <circle r="9" style={{ fill: "#fbf6ea", stroke: NOIR, strokeWidth: 2.2 }} />
              <circle r={4.6 * (ou < 0 ? 1 : second)} style={{ fill: NOIR }} />
            </g>
          ))}
          <path d={ENCRE} fill={NOIR} />
          <path d="M-4 9Q0 12 4 9M-7 22.5H7" stroke={NOIR} strokeWidth="2.3" fill="none" strokeLinecap="round" />
          <path d={DORURES} fill={dorure} />

          <text y="55" textAnchor="middle" lang="ja" style={{ fontSize: 17, fill: dorure }}>
            新
          </text>
        </g>
      </g>
    </svg>
  );
}
