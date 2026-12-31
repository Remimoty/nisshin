import { animate, motion, useMotionValue, useSpring } from "motion/react";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { tr } from "../outils/langue";
import { niveau } from "../outils/voix";
import { Piece } from "../univers";
import { Anneaux, AnneauxDeGrains } from "./Anneaux";
import { Enso, Goutte } from "./Encre";
import { galet } from "./formes";
import { accelerer, auPlusFluide, useHorloge } from "./horloge";
import { Nuage } from "./Nuage";
import { auCalme, lireFinesse, useMouvement } from "./reglage";

/** Le bouton rond de Raconte : il vit au repos et suit la voix pendant l'écoute. */
export const Orbe = (p: { ecoute: boolean; toucher: () => void }) => (
  <Piece nom="Orbe" {...p} sinon={<OrbeDeNisshin {...p} />} />
);
function OrbeDeNisshin({ ecoute, toucher }: { ecoute: boolean; toucher: () => void }) {
  const mouvement = useMouvement(),
    bouton = useRef<HTMLButtonElement>(null),
    Dessin = { classique: OrbeClassique, organique: OrbeOrganique, encre: OrbeEncre, jarvis: OrbeJarvis }[mouvement];
  // Le halo suit la force de la voix, que le CSS lit dans --lvl.
  useEffect(() => niveau.on("change", n => bouton.current?.style.setProperty("--lvl", String(n))), []);
  useEffect(() => {
    accelerer(!ecoute ? 1 : mouvement == "classique" ? 4 : 1.8);
    return () => void accelerer(1);
  }, [ecoute, mouvement]);
  return (
    <button
      ref={bouton}
      type="button"
      className={"orb" + (ecoute ? " live" : "")}
      aria-label={tr(ecoute ? "Arrêter" : "Parler")}
      onClick={toucher}
    >
      <Dessin ecoute={ecoute} />
    </button>
  );
}

/** Le son : cinq barres qui respirent au repos et suivent la voix pendant l'écoute. */
function Barres({ ecoute, voix = () => niveau.get() }: { ecoute: boolean; voix?: () => number }) {
  const barres = useRef<(SVGRectElement | null)[]>([]);
  useHorloge(t =>
    barres.current.forEach((barre, i) => {
      const souffle = (1 + Math.sin(t * 1.6 + i * 1.1)) / 2,
        hauteur = ecoute ? 9 + souffle * (9 + voix() * 28) : 8 + souffle * 5;
      barre?.setAttribute("y", String(-hauteur / 2));
      barre?.setAttribute("height", String(hauteur));
    }),
  );
  return [-20, -10, 0, 10, 20].map((x, i) => (
    <rect key={x} ref={b => void (barres.current[i] = b)} x={x - 2.5} width={5} rx={2.5} className="wave" />
  ));
}

const OrbeClassique = ({ ecoute }: { ecoute: boolean }) => (
  <svg viewBox="-100 -100 200 200" aria-hidden="true">
    <Anneaux rayon={96} />
    <circle r="50" className="glow" />
    <circle r="42" className="core" />
    <Barres ecoute={ecoute} />
  </svg>
);

/** Les couches de l'orbe organique, de la plus grande à la plus petite. */
const COUCHES = [
  { rayon: 74, graine: 0, ampleur: 0.1, opacite: 0.12, retard: 0.55 },
  { rayon: 62, graine: 2, ampleur: 0.09, opacite: 0.2, retard: 0.8 },
  { rayon: 50, graine: 4, ampleur: 0.07, opacite: 0.32, retard: 1 },
];

/** Trois galets translucides, attirés par le doigt et gonflés par la voix. */
function OrbeOrganique({ ecoute }: { ecoute: boolean }) {
  const couches = useRef<(SVGPathElement | null)[]>([]),
    coeur = useRef<SVGGElement>(null),
    voix = useSpring(niveau, { stiffness: 170, damping: 14 }),
    ressort = { stiffness: 130, damping: 9, mass: 0.8 },
    x = useSpring(0, ressort),
    y = useSpring(0, ressort);

  useHorloge(t => {
    const force = Math.max(0, voix.get()),
      dx = x.get(),
      dy = y.get();
    COUCHES.forEach(({ rayon, graine, ampleur, retard }, i) => {
      const respire = 1 + 0.025 * Math.sin(t * 0.8 + graine) + (ecoute ? 0.05 : 0);
      couches.current[i]?.setAttribute(
        "d",
        galet(rayon * (respire + force * (0.34 - i * 0.07)), t * 1.2, graine, ampleur * (1 + force * 1.6)),
      );
      couches.current[i]?.setAttribute("transform", `translate(${dx * retard} ${dy * retard})`);
    });
    coeur.current?.setAttribute("transform", `translate(${dx * 1.15} ${dy * 1.15})`);
  });

  const suivre = (e: PointerEvent<SVGSVGElement>) => {
    if (auCalme()) return;
    const cadre = e.currentTarget.getBoundingClientRect(),
      versLeDoigt = (doigt: number, debut: number, taille: number) => ((doigt - debut) / taille - 0.5) * 34;
    x.set(versLeDoigt(e.clientX, cadre.left, cadre.width));
    y.set(versLeDoigt(e.clientY, cadre.top, cadre.height));
  };
  const relacher = () => {
    x.set(0);
    y.set(0);
  };
  return (
    <motion.svg
      viewBox="-100 -100 200 200"
      aria-hidden="true"
      initial={auCalme() ? false : { scale: 0.6, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      whileTap={{ scale: 0.88 }}
      transition={{ type: "spring", stiffness: 260, damping: 13 }}
      onPointerDown={suivre}
      onPointerMove={suivre}
      onPointerUp={relacher}
      onPointerLeave={relacher}
      onPointerCancel={relacher}
    >
      {COUCHES.map(({ rayon, opacite }, i) => (
        <path key={rayon} ref={c => void (couches.current[i] = c)} className="couche" opacity={opacite} />
      ))}
      <g ref={coeur}>
        <Barres ecoute={ecoute} voix={() => voix.get()} />
      </g>
    </motion.svg>
  );
}

/** Un ensō tracé au pinceau. La voix y fait tomber des gouttes d'encre qui s'étalent. */
function OrbeEncre({ ecoute }: { ecoute: boolean }) {
  const trace = useRef<SVGGElement>(null),
    lavis = useRef<SVGPathElement>(null),
    goutte = useRef(0),
    [gouttes, setGouttes] = useState<{ numero: number; x: number; y: number; taille: number }[]>([]);
  useHorloge(t => {
    trace.current?.setAttribute("transform", `rotate(${(t * 3) % 360})`);
    lavis.current?.setAttribute("d", galet(58 + 12 * niveau.get(), t * 0.6, 1, 0.08));
  });
  useEffect(() => {
    if (!ecoute || auCalme()) return;
    // Au plus trois gouttes par seconde, d'autant plus grosses que la voix est forte.
    const minuterie = setInterval(() => {
      const force = niveau.get();
      if (force < 0.15) return;
      const angle = Math.random() * 2 * Math.PI,
        distance = 20 + Math.random() * 45;
      setGouttes(avant => [
        ...avant.slice(-7),
        {
          numero: goutte.current++,
          x: Math.cos(angle) * distance,
          y: Math.sin(angle) * distance,
          taille: (9 + force * 22) * lireFinesse().taille,
        },
      ]);
    }, 330 / lireFinesse().quantite);
    return () => clearInterval(minuterie);
  }, [ecoute]);
  return (
    <svg viewBox="-100 -100 200 200" aria-hidden="true">
      <path ref={lavis} className="couche" opacity=".14" />
      {gouttes.map(({ numero, x, y, taille }) => (
        <Goutte key={numero} x={x} y={y} taille={taille} />
      ))}
      <g ref={trace}>
        <Enso key={String(ecoute)} rayon={78} />
      </g>
      <Barres ecoute={ecoute} />
    </svg>
  );
}

/** Un cœur de particules : il change de volume, se hérisse avec la voix, et se disperse sous le doigt. */
function OrbeJarvis({ ecoute }: { ecoute: boolean }) {
  const eclat = useMotionValue(auCalme() ? 0 : 1);
  useEffect(() => void animate(eclat, 0, { duration: 1.1, ease: [0.1, 0.8, 0.2, 1] }), []);
  const disperser = () => {
    if (auCalme()) return;
    auPlusFluide(900);
    eclat.set(0.9);
    animate(eclat, 0, { type: "spring", stiffness: 90, damping: 9 });
  };
  return (
    <svg viewBox="-100 -100 200 200" aria-hidden="true" onPointerDown={disperser}>
      <AnneauxDeGrains rayon={98} grain={1.5} />
      <Nuage nombre={300} rayon={60} grain={1.3} force={() => niveau.get()} eclat={() => eclat.get()} />
      {ecoute && <Barres ecoute />}
    </svg>
  );
}
