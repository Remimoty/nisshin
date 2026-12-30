import { useId } from "react";
import { arc } from "../formes";
import { DEPART, enso, TOUR } from "../pinceau";
import { doux, entre, FINI, pose } from "./temps";

const NOIR = "#15120f",
  PAILLE = "#ece1cb";
/** Du haut du dessin au bord du chapeau baissé. */
const BAISSE = 25;

/** Le rond rouge de Nisshin. Un chapeau tombe sur ses yeux, se relève, et l'anneau se peint autour. */
export function Eveil({ t = FINI, sansAnneau }: { t?: number; sansAnneau?: boolean }) {
  const id = useId(),
    rond = pose(entre(t, 0.05, 0.45)),
    chute = pose(entre(t, 0.55, 0.95)),
    leve = doux(entre(t, 1.3, 1.85)),
    anneau = pose(entre(t, 1.7, 2.6)),
    baisse = BAISSE * (1 - leve),
    bord = baisse - 16 - (1 - chute) * 62,
    // Le chapeau couvre la tête : ce qui est au-dessus de son bord disparaît dessous.
    haut = chute ? bord + 4 : -60;
  return (
    <svg className="embleme" viewBox={sansAnneau ? "-70 -68 140 140" : "-90 -90 180 180"} aria-hidden="true">
      {!sansAnneau && (
        <g transform="rotate(-107) scale(-.79 .79)" fill="none">
          {t != FINI && (
            <mask id={id + "a"} maskUnits="userSpaceOnUse" x="-130" y="-130" width="260" height="260">
              <path
                d={arc(100, DEPART - 4, TOUR + 6)}
                pathLength={1}
                stroke="#fff"
                strokeWidth="46"
                strokeLinecap="butt"
                strokeDasharray={`${anneau} 2`}
              />
            </mask>
          )}
          <g mask={t == FINI ? undefined : `url(#${id}a)`} stroke="currentColor" strokeLinecap="round">
            {enso(1).map((d, i) => (
              <path key={i} d={d} strokeWidth={2.1 - i * 0.3} opacity={0.95 - i * 0.17} />
            ))}
          </g>
        </g>
      )}
      <clipPath id={id + "t"}>
        <path d={`M-80 ${haut}H80V90H-80Z`} />
      </clipPath>
      <g transform="translate(0 2)" stroke="none">
        <g clipPath={`url(#${id}t)`}>
          <circle r={44 * rond} style={{ fill: "var(--sun)" }} />
          {chute == 1 && <path d="M-21.5 15H-8.5M8.5 15H21.5" stroke={NOIR} strokeWidth="3.4" strokeLinecap="round" />}
        </g>
        <Chapeau y={bord} baisse={baisse} opacite={Math.min(1, chute * 5)} />
      </g>
    </svg>
  );
}

const Chapeau = ({ y, baisse, opacite }: { y: number; baisse: number; opacite: number }) => (
  <g transform={`translate(0 ${y}) scale(1 ${1 - baisse * 0.012})`} opacity={opacite}>
    <path
      d="M-64 6Q-31 -14 0 -39Q31 -14 64 6Q0 23 -64 6Z"
      fill={PAILLE}
      stroke={NOIR}
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
    <path
      d="M0 -39Q-17 -12 -35 10.8M0 -39Q-6 -10 -12 14M0 -39Q6 -10 12 14M0 -39Q17 -12 35 10.8"
      fill="none"
      stroke={NOIR}
      strokeWidth="1.2"
      opacity=".5"
    />
    <path d="M-64 6Q0 23 64 6Q0 17 -64 6Z" fill={NOIR} />
    <path d="M-8 -33L0 -39L8 -33Q0 -29 -8 -33Z" fill={NOIR} />
  </g>
);
