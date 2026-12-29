import { AnimatePresence, motion, type Variants } from "motion/react";
import { useEffect, type ReactNode } from "react";
import { Enso, Goutte } from "./Orbe";
import { useMouvement, useOuverture } from "./reglage";

/* Ouverture : l'anneau tourne, le soleil se lève, les kanji 日新 s'écrivent trait par trait, puis tout s'efface.
   Les traits sont dans l'ordre d'écriture, sur deux cases de 100. */
const TRAITS = [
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
const ANNEAU = "M25 7a13 13 0 1 0 4 10",
  NOM = [..."nisshin"];

const DUREES = { classique: 2900, organique: 2700, encre: 3100 };

/* pathSpacing : un blanc plus long que le trait, sinon un point rond apparaît à son bout pendant qu'il s'écrit. */

export function Ouverture() {
  const { numero, visible, fermer } = useOuverture(),
    mouvement = useMouvement();
  useEffect(() => {
    if (!visible) return;
    const minuterie = setTimeout(fermer, DUREES[mouvement]);
    return () => clearTimeout(minuterie);
    // fermer ne change jamais de rôle ; seul un nouveau départ relance la minuterie.
  }, [numero, visible, mouvement]);
  const Dessin = { classique: Classique, organique: Organique, encre: Encre }[mouvement];
  return <AnimatePresence>{visible && <Dessin key={numero} fermer={fermer} />}</AnimatePresence>;
}

/** L'écran qui recouvre l'app ; un toucher le passe. */
const Ecran = ({
  fermer,
  sortie,
  attente = 0,
  children,
}: {
  fermer: () => void;
  /** Durée de l'effacement, et attente avant qu'il commence. */
  sortie: number;
  attente?: number;
  children: ReactNode;
}) => (
  <motion.div
    className="dawn"
    role="img"
    aria-label="Nisshin"
    onClick={fermer}
    exit={{ opacity: 0, pointerEvents: "none", transition: { duration: sortie, delay: attente, ease: "easeInOut" } }}
  >
    {children}
  </motion.div>
);

const Classique = ({ fermer }: { fermer: () => void }) => (
  <Ecran fermer={fermer} sortie={0.55}>
    <div className="classique">
      <svg className="ringing" viewBox="0 0 32 32">
        <circle cx="16" cy="16" r="8" />
        <path pathLength="1" d={ANNEAU} />
      </svg>
      <svg className="kanji" viewBox="0 0 200 100">
        {TRAITS.map((d, i) => (
          <path key={d} pathLength="1" style={{ "--i": i } as object} d={d} />
        ))}
      </svg>
      <b>nisshin</b>
    </div>
  </Ecran>
);

/** Le soleil jaillit comme une goutte, rebondit, puis grandit jusqu'à laisser place à l'app. */
function Organique({ fermer }: { fermer: () => void }) {
  const trait: Variants = {
    cache: { pathLength: 0, pathSpacing: 2, opacity: 0 },
    ecrit: (i: number) => ({
      pathLength: 1,
      pathSpacing: 2,
      opacity: 1,
      transition: {
        pathLength: { type: "spring", stiffness: 120, damping: 17, delay: 0.55 + i * 0.055 },
        opacity: { duration: 0.01, delay: 0.55 + i * 0.055 },
      },
    }),
  };
  return (
    <Ecran fermer={fermer} sortie={0.4} attente={0.4}>
      <motion.svg className="ringing" viewBox="0 0 32 32">
        <motion.g
          initial={{ y: 60, scaleX: 0.5, scaleY: 1.5 }}
          animate={{ y: 0, scaleX: 1, scaleY: 1 }}
          exit={{ scale: 26, transition: { duration: 0.55, ease: [0.6, 0, 0.8, 0.4] } }}
          transition={{
            y: { type: "spring", stiffness: 120, damping: 11 },
            default: { type: "spring", stiffness: 190, damping: 7, delay: 0.12 },
          }}
          style={{ transformBox: "fill-box", transformOrigin: "center" }}
        >
          <circle cx="16" cy="16" r="8" />
        </motion.g>
        <motion.path
          d={ANNEAU}
          initial={{ pathLength: 0, pathSpacing: 2, opacity: 0, rotate: -150 }}
          animate={{ pathLength: 1, pathSpacing: 2, opacity: 1, rotate: 0 }}
          transition={{
            default: { type: "spring", stiffness: 55, damping: 11, delay: 0.3 },
            opacity: { duration: 0.01, delay: 0.3 },
          }}
          style={{ transformBox: "view-box", transformOrigin: "50% 50%" }}
        />
      </motion.svg>
      <svg className="kanji" viewBox="0 0 200 100">
        {TRAITS.map((d, i) => (
          <motion.path key={d} d={d} custom={i} variants={trait} initial="cache" animate="ecrit" />
        ))}
      </svg>
      <b>
        {NOM.map((lettre, i) => (
          <motion.span
            key={i}
            style={{ display: "inline-block" }}
            initial={{ y: 26, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ type: "spring", stiffness: 260, damping: 12, delay: 1.35 + i * 0.05 }}
          >
            {lettre}
          </motion.span>
        ))}
      </b>
    </Ecran>
  );
}

/** Trois gouttes tombent, un ensō est brossé, les kanji s'écrivent au pinceau, puis l'encre se dilue. */
function Encre({ fermer }: { fermer: () => void }) {
  return (
    <Ecran fermer={fermer} sortie={0.8}>
      <motion.div
        className="encre"
        exit={{ filter: "blur(9px)", scale: 1.12, transition: { duration: 0.8, ease: "easeIn" } }}
      >
        <svg className="enso" viewBox="-100 -100 200 200">
          <Goutte x={0} y={0} taille={92} />
          <Goutte x={-46} y={30} taille={34} />
          <Goutte x={52} y={-38} taille={26} />
          <motion.circle
            r="38"
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 1.1, delay: 0.1, ease: [0.1, 0.8, 0.2, 1] }}
          />
          <Enso rayon={76} retard={0.25} duree={1.15} />
        </svg>
        <svg className="kanji" viewBox="0 0 200 100">
          {/* Deux passages décalés donnent au trait l'épaisseur changeante d'un pinceau. */}
          {TRAITS.flatMap((d, i) =>
            [7, 4].map(epais => (
              <motion.path
                key={d + epais}
                d={d}
                strokeWidth={epais}
                initial={{ pathLength: 0, pathSpacing: 2, opacity: 0 }}
                animate={{ pathLength: epais == 7 ? 0.72 : 1, pathSpacing: 2, opacity: epais == 7 ? 0.55 : 1 }}
                transition={{
                  pathLength: { duration: 0.26, delay: 0.95 + i * 0.075, ease: [0.3, 0, 0.1, 1] },
                  opacity: { duration: 0.01, delay: 0.95 + i * 0.075 },
                }}
              />
            )),
          )}
        </svg>
        <motion.b
          initial={{ opacity: 0, filter: "blur(8px)" }}
          animate={{ opacity: 1, filter: "blur(0px)" }}
          transition={{ duration: 0.8, delay: 1.9 }}
        >
          nisshin
        </motion.b>
      </motion.div>
    </Ecran>
  );
}
