import { motion } from "motion/react";
import { auCalme, quitterLaBienvenue } from "../animations/reglage";
import { Bouton, teinte } from "../composants/Base";
import { tr } from "../outils/langue";
import { rappelsPossibles } from "../outils/rappels";
import { telephone } from "../outils/telephone";
import { ChoixDeLaFormule } from "./reglages/Contenu";
import { AgendaGoogle, VilleDeLaMeteo } from "./reglages/Meteo";
import { Prenom } from "./reglages/Moi";
import { Rappels } from "./reglages/Rappels";
import { CopieDuJournal } from "./reglages/Sauvegarde";

/** Ce qui apparaît à son tour, en montant un peu. */
const arrivee = (rang: number) => ({
  initial: auCalme() ? false : { opacity: 0, y: 18 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.6, delay: 0.7 + rang * 0.12, ease: [0.2, 0.7, 0.2, 1] as const },
});

/** Toute première page, vue une seule fois. Rien n'est obligatoire : tout se retrouve dans les réglages. */
export function Bienvenue() {
  return (
    <main className="bienvenue">
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <motion.circle
          cx="16"
          cy="16"
          r="8"
          initial={auCalme() ? false : { scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: "spring", stiffness: 120, damping: 12 }}
        />
        <motion.path
          d="M25 7a13 13 0 1 0 4 10"
          initial={auCalme() ? false : { pathLength: 0, pathSpacing: 2, opacity: 0 }}
          animate={{ pathLength: 1, pathSpacing: 2, opacity: 1 }}
          transition={{ duration: 0.9, delay: 0.15, ease: [0.4, 0, 0.2, 1], opacity: { duration: 0.01, delay: 0.15 } }}
        />
      </svg>
      <motion.header {...arrivee(0)}>
        <h1>{tr("Bienvenue sur Nisshin")}</h1>
        <p>
          <span lang="ja">日新</span> · {tr("se renouveler chaque jour")}
        </p>
      </motion.header>
      <motion.section className="g panel" style={teinte("#f2a541")} {...arrivee(1)}>
        <h3>{tr("Comment tu t'appelles ?")}</h3>
        <Prenom />
      </motion.section>
      {/* Tôt dans la page : sur un nouveau téléphone, on veut d'abord retrouver son journal. */}
      <motion.section className="g panel" style={teinte("#8b6fc0")} {...arrivee(2)}>
        <h3>{tr(telephone ? "Ton journal sur Google Drive" : "Tu as déjà un journal ?")}</h3>
        <CopieDuJournal reprise />
      </motion.section>
      <motion.section className="g panel" style={teinte("#ee5a3f")} {...arrivee(3)}>
        <h3>{tr("Tu veux noter quoi ?")}</h3>
        <ChoixDeLaFormule bienvenue />
      </motion.section>
      <motion.section className="g panel" style={teinte("#5b9dff")} {...arrivee(4)}>
        <h3>{tr("Ta ville, pour la météo")}</h3>
        <VilleDeLaMeteo />
      </motion.section>
      {telephone && (
        <motion.section className="g panel" style={teinte("#2a9d8f")} {...arrivee(5)}>
          <h3>{tr("Ton agenda Google")}</h3>
          <AgendaGoogle />
        </motion.section>
      )}
      {rappelsPossibles && (
        <motion.section className="g panel" style={teinte("#d0607e")} {...arrivee(6)}>
          <h3>{tr("Un rappel le soir ?")}</h3>
          <Rappels />
        </motion.section>
      )}
      <motion.div {...arrivee(7)}>
        <Bouton classe="btn start" onClick={quitterLaBienvenue}>
          {tr("C'est parti")}
        </Bouton>
        <small>{tr("Tout est facultatif, et se change dans les réglages.")}</small>
      </motion.div>
    </main>
  );
}
