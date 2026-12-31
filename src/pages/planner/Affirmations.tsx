import { useState } from "react";
import { Bouton, Choix } from "../../composants/Base";
import { Dessin } from "../../composants/Picto";
import { Saisie } from "../../composants/Saisie";
import { Calligraphie } from "../../composants/Pinceau";
import { AFFIRMATIONS } from "../../donnees/affirmations";
import { useJournal } from "../../outils/journal";
import { tr } from "../../outils/langue";
import { japonais, phraseRare, reglerLaPhrase } from "../../outils/phrases";
import { planifier } from "../../outils/planner";
import { EnTeteDePartie } from "./Planner";

const TOUTES = "Toutes",
  A_MOI = "À moi";

/** Des phrases à la première personne : on en choisit une, ou on écrit la sienne. */
export function Affirmations() {
  const { mots = [], mot } = useJournal().plan ?? {},
    [filtre, setFiltre] = useState(TOUTES),
    [filtres, setFiltres] = useState(false),
    [neuve, setNeuve] = useState(""),
    // Les miennes d'abord. Seules celles de l'app se traduisent, et ont leur adage.
    toutes = [
      ...mots.map(x => ({ x, sorte: A_MOI, ja: undefined })),
      ...AFFIRMATIONS.flatMap(([sorte, textes]) => textes.map(([x, cle]) => ({ x, sorte, ja: japonais(cle) }))),
    ],
    visibles = toutes.filter(a => filtre == TOUTES || a.sorte == filtre);
  const ajouter = () => {
    const x = neuve.trim();
    if (!x) return;
    planifier(p => {
      p.mots = [...(p.mots ?? []).filter(m => m != x), x];
      p.mot = x;
    });
    setNeuve("");
    setFiltre(A_MOI);
  };
  return (
    <>
      <EnTeteDePartie titre="Mes affirmations">
        <Dessin nom={tr("Filtrer")} picto="filtres" actif={filtres} onClick={() => setFiltres(!filtres)}>
          {filtre != TOUTES && <i>1</i>}
        </Dessin>
      </EnTeteDePartie>
      {filtres && (
        <div className="g panel choix-seul">
          <Choix
            options={[TOUTES, ...AFFIRMATIONS.map(([s]) => s), A_MOI].map(s => [s, tr(s)] as const)}
            valeur={filtre}
            choisir={setFiltre}
          />
        </div>
      )}
      <div className="g panel">
        <h3>{tr("Le matin, me dire")}</h3>
        <AuReveil />
      </div>
      <div className="g panel lignes affirmations">
        <small>{tr("Touche celle qui t'accompagne en ce moment.")}</small>
        {visibles.map(({ x, sorte, ja }) => (
          <div key={sorte + x}>
            <button
              type="button"
              aria-pressed={mot == x}
              onClick={() =>
                planifier(p => {
                  if (p.mot == x) delete p.mot;
                  else p.mot = x;
                })
              }
            >
              {ja && <Calligraphie {...ja} />}
              <span>{sorte == A_MOI ? x : tr(x)}</span>
              <small>{ja?.lu ?? tr(A_MOI)}</small>
              {mot == x && <b>{tr("choisie")}</b>}
            </button>
            {sorte == A_MOI && filtre == A_MOI && (
              <Bouton
                classe="chip"
                onClick={() =>
                  planifier(p => {
                    p.mots = p.mots?.filter(m => m != x);
                    if (p.mot == x) delete p.mot;
                  })
                }
              >
                {tr("Supprimer")}
              </Bouton>
            )}
          </div>
        ))}
        {!visibles.length && <p>{tr("Rien ici. Écris la première.")}</p>}
        <small>
          {tr(
            "Le japonais est un vrai adage, le français le dit à la première personne : la même idée, pas mot à mot.",
          )}
        </small>
      </div>
      <div className="g panel">
        <h3>{tr("En écrire une")}</h3>
        <p>
          <small>
            {tr("Au présent, et que tu peux croire. Si « je réussis tout » sonne faux, essaie « j'apprends à finir ».")}
          </small>
        </p>
        <div className="ajout">
          <Saisie
            valeur={neuve}
            saisir={setNeuve}
            placeholder={tr("Je…")}
            aria-label={tr("Une nouvelle affirmation")}
          />
          <Bouton onClick={ajouter}>{tr("Ajouter")}</Bouton>
        </div>
      </div>
    </>
  );
}

/** L'adage, ou mon affirmation : ce qui s'affiche après « Commencer la journée ». Sert aussi aux réglages. */
export function AuReveil() {
  const { reveil, mot } = useJournal().plan ?? {},
    [rare, setRare] = useState(phraseRare);
  return (
    <>
      <Choix
        options={[
          [false, tr("Un adage japonais")],
          [true, tr("Mon affirmation")],
        ]}
        valeur={!!reveil}
        choisir={oui =>
          planifier(p => {
            if (oui) p.reveil = true;
            else delete p.reveil;
          })
        }
      />
      <p>
        <small>
          {tr(
            reveil && !mot
              ? "Aucune affirmation choisie : l'adage s'affiche en attendant."
              : "Après « Commencer la journée ». La même toute la journée ; un toucher la passe.",
          )}
        </small>
      </p>
      <Choix
        options={[
          [false, tr("À chaque ouverture")],
          [true, tr("Une fois par jour")],
        ]}
        valeur={rare}
        choisir={oui => {
          reglerLaPhrase(oui);
          setRare(oui);
        }}
      />
    </>
  );
}
