import { AnimatePresence, motion, type Variants } from "motion/react";
import { useEffect, type ReactNode } from "react";
import { useJournal } from "../outils/journal";
import { sonnerLOuverture } from "../sons/ouverture";
import { enPlace } from "../outils/univers";
import { useUnivers } from "../univers";
import { ANNEAU, TRAITS } from "./kanji";
import { Encre } from "./OuvertureEncre";
import { Jarvis } from "./OuvertureJarvis";
import { OuvertureEmbleme } from "./logos/OuvertureEmbleme";
import { useMouvement, useOuverture } from "./reglage";

/* Ouverture : le soleil se lève dans son anneau, les kanji 日新 s'écrivent trait par trait, puis tout s'efface. */
const NOM = [..."nisshin"];

const DUREES = { classique: 2900, organique: 2700, encre: 3700, jarvis: 3000 };

/* pathSpacing : un blanc plus long que le trait, sinon un point rond apparaît à son bout pendant qu'il s'écrit. */

export function Ouverture() {
  const { numero, visible, fermer } = useOuverture(),
    mouvement = useMouvement(),
    // Le logo d'origine s'ouvre selon les mouvements choisis ; les autres ont leur propre animation.
    { logo } = useJournal(),
    dOrigine = logo == "origine",
    univers = useUnivers(),
    nomDUnivers = enPlace.lire().cle;
  useEffect(() => {
    if (!visible) return;
    const minuterie = setTimeout(fermer, univers ? univers.duree : dOrigine ? DUREES[mouvement] : 3300);
    // À la fin aussi : la dernière note s'éteint pendant que l'app paraît.
    const taire = sonnerLOuverture(
      univers && nomDUnivers ? nomDUnivers : dOrigine ? mouvement : logo == "daruma" ? "daruma" : "eveil",
    );
    return () => {
      clearTimeout(minuterie);
      taire();
    };
    // fermer ne change jamais de rôle ; seul un nouveau départ relance la minuterie.
  }, [numero, visible, mouvement, dOrigine]);
  if (univers)
    return (
      <AnimatePresence>
        {visible && (
          <Ecran key={numero} fermer={fermer} sortie={0.45}>
            <div className="ouverture-d-univers" aria-hidden="true">
              <univers.Ouverture />
            </div>
          </Ecran>
        )}
      </AnimatePresence>
    );
  const Dessin = !dOrigine
    ? OuvertureEmbleme
    : { classique: Classique, organique: Organique, encre: Encre, jarvis: Jarvis }[mouvement];
  return <AnimatePresence>{visible && <Dessin key={numero} fermer={fermer} />}</AnimatePresence>;
}

/** L'écran qui recouvre l'app ; un toucher le passe. */
export const Ecran = ({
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
