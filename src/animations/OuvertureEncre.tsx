import { animate, motion } from "motion/react";
import { useEffect, useRef } from "react";
import { Enso, Goutte } from "./Encre";
import { BALAYES, pointsDuTrace, TRAITS } from "./kanji";
import { Ecran } from "./Ouverture";
import { coup, hasard } from "./pinceau";
import { lireFinesse } from "./reglage";

const DEBUT = 1.15,
  PAR_TRAIT = 0.085;

/** Les fibres du papier washi. */
const FIBRES = Array.from({ length: 46 }, (_, i) => {
  const x = hasard(i) * 400,
    y = hasard(i + 100) * 800,
    a = hasard(i + 200) * 6.28,
    l = 12 + hasard(i + 300) * 34,
    plie = (hasard(i + 400) - 0.5) * 22;
  return `M${x} ${y}q${Math.cos(a) * l * 0.5 + plie} ${Math.sin(a) * l * 0.5} ${Math.cos(a) * l} ${Math.sin(a) * l}`;
}).join("");

/** Une feuille de washi, un ensō d'un seul geste, 日新 au pinceau, et le sceau rouge de l'artiste. */
export function Encre({ fermer }: { fermer: () => void }) {
  return (
    <Ecran fermer={fermer} sortie={0.8}>
      <motion.svg
        className="washi"
        viewBox="0 0 400 800"
        preserveAspectRatio="xMidYMid slice"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.35 }}
      >
        <path d={FIBRES} />
      </motion.svg>
      <motion.div className="encre" exit={{ scale: 1.12, transition: { duration: 0.8, ease: "easeIn" } }}>
        <svg className="enso" viewBox="-100 -100 200 200">
          <Goutte x={0} y={0} taille={70} />
          <Goutte x={-58} y={46} taille={26} />
          <Goutte x={66} y={-52} taille={20} />
          <motion.circle
            r="33"
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 1.1, delay: 0.1, ease: [0.1, 0.8, 0.2, 1] }}
          />
          <Enso rayon={80} retard={0.3} duree={1} />
        </svg>
        <Kanji />
        <div className="signature">
          <motion.b
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: DEBUT + TRAITS.length * PAR_TRAIT }}
          >
            nisshin
          </motion.b>
          <Sceau />
        </div>
      </motion.div>
    </Ecran>
  );
}

/** Chaque trait est peint l'un après l'autre, avec son attaque, son corps et sa fin. */
function Kanji() {
  const traits = useRef<(SVGPathElement | null)[]>([]);
  useEffect(() => {
    const points = TRAITS.map(d => pointsDuTrace(d, 18)),
      epaisseur = 10 * Math.max(0.6, Math.min(1.5, lireFinesse().taille)),
      total = TRAITS.length * PAR_TRAIT + 0.2;
    const ecriture = animate(0, total, {
      duration: total,
      delay: DEBUT,
      ease: "linear",
      onUpdate: t =>
        points.forEach((p, i) => {
          const k = (t - i * PAR_TRAIT) / 0.2;
          if (k > 0 && k < 1.5) traits.current[i]?.setAttribute("d", coup(p, k, epaisseur, i * 20, BALAYES.has(i)));
        }),
    });
    return () => ecriture.stop();
  }, []);
  return (
    <svg className="kanji peint" viewBox="0 0 200 100">
      {TRAITS.map((d, i) => (
        <path key={d} ref={t => void (traits.current[i] = t)} />
      ))}
    </svg>
  );
}

/** Le hanko : appliqué d'un coup sec, un peu de travers, l'encre rouge manquant par endroits. */
const Sceau = () => (
  <motion.svg
    className="sceau"
    viewBox="0 0 100 100"
    initial={{ scale: 2.2, opacity: 0, rotate: -14 }}
    animate={{ scale: 1, opacity: 1, rotate: -5 }}
    transition={{ duration: 0.16, delay: DEBUT + TRAITS.length * PAR_TRAIT + 0.4, ease: "easeIn" }}
  >
    <path className="cire" d="M7 5L48 3L94 6L97 40L94 95L55 97L6 94L3 52Z" />
    <g transform="translate(29 8) scale(.42)">
      {TRAITS.slice(0, 4).map(d => (
        <path key={d} d={d} />
      ))}
    </g>
    <g transform="translate(-13 50) scale(.42)">
      {TRAITS.slice(4).map(d => (
        <path key={d} d={d} />
      ))}
    </g>
    {[0, 1, 2, 3, 4, 5, 6].map(i => (
      <circle key={i} cx={8 + hasard(i) * 84} cy={8 + hasard(i + 20) * 84} r={0.8 + hasard(i + 40) * 1.6} />
    ))}
  </motion.svg>
);
