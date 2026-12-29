import { useState } from "react";
import { modifier, repondre, reponses, useJournal, type Reponse } from "../outils/journal";
import { frEn, tr } from "../outils/langue";
import { Bouton, Icone } from "./Base";
import { Curseur } from "./Curseur";
import { Saisie } from "./Saisie";

/* Ce que certains champs demandent en plus : pourquoi cette émotion, quelle activité, quelle température… */

/** Un renseignement déjà donné, replié en un petit bouton « crayon ». */
export const Replie = ({ texte, ouvrir }: { texte: string; ouvrir: () => void }) => (
  <Bouton
    classe="chip"
    style={{ margin: "4px 6px 0 0" }}
    aria-label={frEn("Modifier ", "Edit ") + texte}
    onClick={ouvrir}
  >
    <Icone nom="Modifier" /> {texte}
  </Bouton>
);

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
  return emotions
    .filter(e => e != "Neutre")
    .map(emotion =>
      raisons[emotion] && !ouvertes.includes(emotion) ? (
        <Replie key={emotion} texte={tr(emotion)} ouvrir={() => setOuvertes([...ouvertes, emotion])} />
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
      <Saisie aria-label={question} valeur={p.raison} saisir={p.ecrire} finir={p.finir} onFocus={p.commencer} />
    </>
  );
}

export const retenirActivite = (texte: string) =>
  modifier(j => {
    const activite = texte.trim(),
      connues = ((j.mem ??= {})["Quelle activité"] ??= []);
    if (activite && !connues.includes(activite)) connues.push(activite);
  });

/** Propose les dernières activités déjà écrites. */
export function ActivitesConnues({
  valeur,
  choisir,
}: {
  valeur: Reponse | undefined;
  choisir: (activite: string) => void;
}) {
  const connues = useJournal().mem?.["Quelle activité"] ?? [];
  return (
    <div className="chips">
      {connues.slice(-8).map(activite => (
        <Bouton key={activite} classe="chip" actif={valeur == activite} onClick={() => choisir(activite)}>
          {activite}
        </Bouton>
      ))}
    </div>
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
