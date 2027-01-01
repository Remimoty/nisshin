import { useEffect } from "react";
import { Bouton, teinte } from "../../composants/Base";
import { EnTete } from "../../composants/EnTete";
import { Picto } from "../../composants/Picto";
import { poserLesSoins } from "../../outils/budget";
import { couleurUnique } from "../../outils/couleurs";
import { aRefaireBientot, aVenir, nomDuDomaine, soinsDe } from "../../outils/carnet";
import { bingoDe, etatDuBingo } from "../../outils/bingo";
import { aujourdhui, jourEtMois, nomDuMois } from "../../outils/dates";
import { useJournal, type Journal } from "../../outils/journal";
import { enPhrase, frEn, tr } from "../../outils/langue";
import { lieu, PLANNER, reculer } from "../../outils/navigation";
import { useADecouvrir } from "../../outils/nouveautes";
import { montre, type PartieDuPlanner } from "../../outils/panneaux";
import { moment, ouvrirLaPartie, PARTIES, usePartie } from "../../outils/planner";
import { Affirmations } from "./Affirmations";
import { Bingo } from "./Bingo";
import { Budget, enEuros, resteDuMois } from "./Budget";
import { Carnet } from "./Carnet";
import { Ciel } from "./Ciel";
import { Monde } from "./Monde";
import { Objectifs } from "./Objectifs";
import { Roue } from "./Roue";

const PAGES: Record<PartieDuPlanner, () => React.ReactNode> = {
  plObj: Objectifs,
  plRoue: Roue,
  plMonde: Monde,
  plMots: Affirmations,
  plCiel: Ciel,
  plBudget: Budget,
  plBingo: Bingo,
  plSante: Carnet,
};

/** L'onglet Planner : ses parties, puis celle qu'on ouvre. */
export function Planner() {
  const j = useJournal(),
    partie = usePartie(),
    aDecouvrir = useADecouvrir(j),
    visibles = PARTIES.filter(([cle]) => montre(j, cle)),
    ouverte = visibles.find(([cle]) => cle == partie);
  // Un soin noté d'avance entre dans le budget quand son jour arrive.
  useEffect(() => poserLesSoins(), []);
  if (ouverte) {
    const Page = PAGES[ouverte[0]];
    return (
      <div className="planner" style={teinte(couleurUnique(j) ?? ouverte[3])}>
        <Page />
      </div>
    );
  }
  return (
    <>
      <EnTete page={PLANNER} />
      <div className="grid planner">
        {visibles.map(([cle, nom, picto, couleur]) => (
          <Bouton
            key={cle}
            classe="g tile"
            style={teinte(couleurUnique(j) ?? couleur)}
            onClick={() => ouvrirLaPartie(cle)}
          >
            <Picto nom={picto} />
            <span>
              {tr(nom)}
              <small>{resume(j, cle)}</small>
            </span>
            {aDecouvrir(cle) && <i className="a-decouvrir" />}
          </Bouton>
        ))}
      </div>
      {!visibles.length && <p>{tr("Tout est caché. Réglages, Contenu, pour en remettre.")}</p>}
    </>
  );
}

/** L'en-tête d'une partie ; Retour ramène à l'onglet. */
export const EnTeteDePartie = ({
  titre,
  // Venu d'une autre page, Retour y ramène ; sinon, à l'onglet.
  retour = () => (lieu().chemin.length ? reculer() : ouvrirLaPartie("")),
  children,
}: {
  titre: string;
  retour?: () => void;
  children?: React.ReactNode;
}) => (
  <EnTete page={PLANNER} titre={titre} retour={retour}>
    {children}
  </EnTete>
);

/** Quelques mots sous le nom d'une partie. */
function resume(j: Journal, cle: PartieDuPlanner): string {
  const p = j.plan ?? {},
    jour = aujourdhui();
  if (cle == "plObj") {
    const n = p.obj?.filter(o => !o.e).length ?? 0;
    return n ? frEn(`${n} en cours`, `${n} in progress`) : tr("à choisir");
  }
  if (cle == "plRoue")
    return {
      debut: tr("à remplir"),
      fin: tr("à remplir"),
      fermee: frEn("ouvre le 28", "opens on the 28th"),
      complet: enPhrase(nomDuMois(jour, true)),
    }[moment(p, jour)];
  if (cle == "plMonde") {
    const n = Object.values(p.pays ?? {}).filter(x => x == "v").length;
    return frEn(`${n} visité${n > 1 ? "s" : ""}`, `${n} visited`);
  }
  if (cle == "plMots") return p.mot ? tr("une choisie") : tr("à choisir");
  if (cle == "plCiel") return tr("ce soir");
  if (cle == "plBingo") {
    const grille = bingoDe(j, jour.slice(0, 4)),
      ecrites = grille.filter(c => c.t).length;
    return ecrites
      ? frEn(`${etatDuBingo(grille).faites} sur ${ecrites}`, `${etatDuBingo(grille).faites} of ${ecrites}`)
      : tr("à remplir");
  }
  if (cle == "plSante") {
    const [prochain] = aVenir(soinsDe(p));
    if (prochain) return nomDuDomaine(prochain.d) + frEn(" le ", ", ") + jourEtMois(prochain.j);
    return aRefaireBientot(soinsDe(p)).length ? tr("à refaire bientôt") : tr("mes rendez-vous");
  }
  return p.env?.length ? frEn("reste ", "left: ") + enEuros(resteDuMois(p, jour.slice(0, 7))) : tr("à régler");
}
