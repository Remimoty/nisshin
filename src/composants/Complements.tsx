import { useState } from "react";
import { modifier, repondre, reponses, useJournal } from "../outils/journal";
import { frEn, tr } from "../outils/langue";
import { Bouton } from "./Base";
import { Curseur } from "./Curseur";
import { Ligne } from "./LigneRangee";
import { Saisie } from "./Saisie";

/* Ce que certains champs demandent en plus : pourquoi cette émotion, quelle activité, quelle température… */

export const NombreDeReveils = ({ theme, jour }: { theme: string; jour: string }) => (
  <Saisie
    type="number"
    valeur={reponses(useJournal(), jour, theme)["Nombre de réveils"] as number}
    placeholder={tr("Combien ?")}
    aria-label={tr("Nombre de réveils")}
    style={{ width: 110 }}
    saisir={t => repondre(jour, theme, "Nombre de réveils", t === "" ? null : +t)}
  />
);

/** On quitte un champ en touchant autre chose : ne rien replier avant que cet appui soit arrivé à bon port. */
const APRES_L_APPUI = 250;

export function Pourquoi({ emotions, theme, jour }: { emotions: string[]; theme: string; jour: string }) {
  const raisons = useJournal().why?.[jour]?.[theme] ?? {},
    [ouvertes, setOuvertes] = useState<string[]>([]);
  const dites = emotions.filter(e => e != "Neutre");
  return dites
    .toSorted((a, b) => +!!raisons[a] - +!!raisons[b])
    .map(emotion =>
      raisons[emotion] && !ouvertes.includes(emotion) ? (
        <div key={emotion} className="rangees serrees">
          <Ligne nom={tr(emotion)} detail={[raisons[emotion]]} ouvrir={() => setOuvertes([...ouvertes, emotion])} />
        </div>
      ) : (
        <Raison
          key={emotion}
          emotion={emotion}
          raison={raisons[emotion]}
          ecrire={texte =>
            modifier(j => {
              (((j.why ??= {})[jour] ??= {})[theme] ??= {})[emotion] = texte;
            })
          }
          commencer={() => setOuvertes([...ouvertes, emotion])}
          finir={() => setTimeout(() => setOuvertes(o => o.filter(e => e != emotion)), APRES_L_APPUI)}
        />
      ),
    );
}

function Raison(p: {
  emotion: string;
  raison: string | undefined;
  ecrire: (texte: string) => void;
  commencer: () => void;
  finir: () => void;
}) {
  const question = tr(p.emotion) + frEn(" : pourquoi ?", ": why?");
  return (
    <>
      <label className="lab">{question}</label>
      <div className="ajout">
        <Saisie aria-label={question} valeur={p.raison} saisir={p.ecrire} finir={p.finir} onFocus={p.commencer} />
        {p.raison && <Bouton onClick={p.finir}>{frEn("Valider", "Done")}</Bouton>}
      </div>
    </>
  );
}

export const Temperature = ({ valeur, valider }: { valeur: number | undefined; valider: (v: number) => void }) => (
  <Curseur
    min={-10}
    max={45}
    valeur={valeur}
    depart={20}
    nom={tr("Température (°C)")}
    afficher={v => v + "°"}
    valider={valider}
  />
);
