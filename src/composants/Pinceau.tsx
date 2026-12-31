import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { auCalme } from "../animations/reglage";
import { lesTraits, preparerLesTraits } from "../outils/phrases";

/** Un trait : son contour, le chemin du pinceau et sa longueur, puis sa place dans le mot et dans le temps. */
interface Trait {
  contour: Path2D;
  chemin: [number, number][];
  long: number;
  place: number;
  debut: number;
}
/** Chaque signe tient dans un carré de 1 000, avec un peu d'air autour du mot. */
const COTE = 1000,
  AIR = 30,
  HAUT = COTE + 2 * AIR;

/** Écrit ces signes trait par trait. Rend le dessin, et le moment où le dernier trait commence. */
export function ecrire(mots: string, pas: number, depart: number): [ReactNode, number] {
  const traits = lesTraits(),
    signes = [...mots];
  if (!signes.every(s => traits?.[s])) return [<i className="sans-pinceau">{mots}</i>, depart + 600];
  const combien = signes.reduce((n, s) => n + traits![s].length, 0);
  return [<Toile key={mots} mots={mots} pas={pas} depart={depart} />, depart + combien * pas];
}

/**
 * Le pinceau, sur une toile. Seuls les traits en cours se redessinent, les autres sont déjà posés : en SVG, le téléphone
 * recalculait tout l'adage à chaque image, et l'écriture ramait.
 */
function Toile({ mots, pas, depart }: { mots: string; pas: number; depart: number }) {
  const toile = useRef<HTMLCanvasElement>(null),
    signes = [...mots],
    largeur = signes.length * COTE + 2 * AIR;
  useLayoutEffect(() => {
    const c = toile.current!,
      echelle = (c.clientWidth * Math.min(3, devicePixelRatio || 1)) / largeur,
      x = c.getContext("2d")!,
      pose = document.createElement("canvas"),
      y = pose.getContext("2d")!,
      dure = pas * 2.4;
    c.width = pose.width = Math.round(largeur * echelle);
    c.height = pose.height = Math.round(HAUT * echelle);
    const encre = getComputedStyle(c).color;
    let n = 0;
    const attendus: Trait[] = [...mots].flatMap((signe, place) =>
      lesTraits()![signe].map(([contour, chemin]) => ({
        ...{ contour: new Path2D(contour), chemin, place, debut: depart + pas * n++ },
        long: chemin.slice(1).reduce((l, [a, b], k) => l + Math.hypot(a - chemin[k][0], b - chemin[k][1]), 260),
      })),
    );
    /** Un pinceau large suit le chemin, et le contour du trait en garde la forme. */
    const tracer = (ou: CanvasRenderingContext2D, { contour, chemin, long, place }: Trait, part: number) => {
      ou.save();
      // Les tracés sont posés tête en bas.
      ou.setTransform(echelle, 0, 0, -echelle, (AIR + place * COTE) * echelle, (AIR + 880) * echelle);
      ou.clip(contour);
      ou.strokeStyle = encre;
      ou.lineWidth = 190;
      ou.lineCap = ou.lineJoin = "round";
      ou.setLineDash([long * part, long * 2]);
      ou.beginPath();
      chemin.forEach(([a, b], i) => (i ? ou.lineTo(a, b) : ou.moveTo(a, b)));
      ou.stroke();
      ou.restore();
    };
    if (auCalme()) return attendus.forEach(t => tracer(x, t, 1));
    const debut = performance.now();
    let image = requestAnimationFrame(function avancer(maintenant) {
      const t = maintenant - debut;
      while (attendus[0] && t >= attendus[0].debut + dure) tracer(y, attendus.shift()!, 1);
      x.clearRect(0, 0, c.width, c.height);
      x.drawImage(pose, 0, 0);
      for (const trait of attendus) {
        if (t <= trait.debut) break;
        tracer(x, trait, (t - trait.debut) / dure);
      }
      if (attendus.length) image = requestAnimationFrame(avancer);
    });
    return () => cancelAnimationFrame(image);
  }, [mots, pas, depart, largeur]);
  return (
    <canvas
      ref={toile}
      className="pinceau"
      style={
        {
          aspectRatio: `${largeur} / ${HAUT}`,
          width: `min(${signes.length * 15.5}vw, ${signes.length * 64}px, 100%)`,
        } as CSSProperties
      }
      aria-hidden="true"
    />
  );
}

/** Un mot japonais qui s'écrit au pinceau en arrivant. */
export function Pinceau({ mots }: { mots: string }) {
  const [, setPret] = useState(!!lesTraits());
  useEffect(() => void preparerLesTraits().then(() => setPret(true)), []);
  return ecrire(mots, 90, 200)[0];
}

/** Le même mot déjà écrit, sans animation : pour une liste. */
export function Calligraphie({ haut, bas }: { haut: string; bas: string }) {
  const [, setPrets] = useState("");
  useEffect(() => void preparerLesTraits(haut + bas).then(() => setPrets(haut + bas)), [haut, bas]);
  const traits = lesTraits(),
    // Court, il tient sur une ligne ; long, il se coupe là où il respire.
    lignes = bas && haut.length + bas.length > 8 ? [haut, bas] : [haut + bas];
  return (
    <span className="calligraphie" lang="ja">
      {lignes.map(mots => {
        const signes = [...mots];
        if (!signes.every(s => traits?.[s])) return <i key={mots}>{mots}</i>;
        return (
          <svg
            key={mots}
            viewBox={`-30 -30 ${signes.length * COTE + 60} ${HAUT}`}
            style={{ aspectRatio: `${signes.length * COTE + 60} / ${HAUT}` }}
            role="img"
            aria-label={mots}
          >
            {signes.map((s, i) => (
              <path
                key={i}
                transform={`translate(${i * COTE} 880) scale(1 -1)`}
                d={traits![s].map(([contour]) => contour).join("")}
              />
            ))}
          </svg>
        );
      })}
    </span>
  );
}
