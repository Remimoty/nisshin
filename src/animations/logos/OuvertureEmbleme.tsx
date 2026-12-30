import { motion } from "motion/react";
import { useJournal } from "../../outils/journal";
import { Ecran } from "../Ouverture";
import { Embleme } from "./Embleme";
import { useTemps } from "./temps";

/** L'ouverture des nouveaux emblèmes : ils s'animent, puis le nom paraît. */
export function OuvertureEmbleme({ fermer }: { fermer: () => void }) {
  const { logo, dar } = useJournal(),
    t = useTemps(2.7);
  return (
    <Ecran fermer={fermer} sortie={0.45}>
      <Embleme logo={logo} dar={dar} t={t} />
      <motion.div
        className="nom"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 2 }}
      >
        <b>nisshin</b>
        <span lang="ja">日新</span>
      </motion.div>
    </Ecran>
  );
}
