import { useEffect, useRef, useState } from "react";
import { FAITE, Note } from "../pages/Fiches";
import { apprendre, useAffiches } from "../outils/affiches";
import { choisirAujourdhui, oublierAujourdhui, seFinitEnUneFois, statutDuJour } from "../outils/bibliotheque";
import { modifier, useJournal, type Oeuvre } from "../outils/journal";
import { tr } from "../outils/langue";
import { proposer, type Proposition } from "../outils/propositions";
import { simplifier } from "../outils/recit";
import { Bouton, Choix, teinte } from "./Base";
import { Saisie } from "./Saisie";

/** Pour chaque question, les réponses qui parlent d'une œuvre, et son rayon dans la bibliothèque. */
export const RAYONS_DU_JOUR: Record<string, Record<string, string>> = {
  Écrans: { Film: "Film", Série: "Série", Animé: "Animé", "Jeu vidéo": "Jeu", Documentaire: "Film" },
  Lecture: { Livre: "Livre", BD: "Livre" },
  Musique: { "Nouvel album": "Album", "Album intégral": "Album" },
};
const QUOI: Record<string, string> = {
  ...{ Film: "Quel film ?", Série: "Quelle série ?", Animé: "Quel animé ?", Jeu: "Quel jeu ?" },
  ...{ Livre: "Quel livre ?", Album: "Quel album ?" },
};
const ATTENTE = 550;

/**
 * Ce que j'ai regardé, joué, lu ou écouté ce jour-là. Tout s'écrit dans la bibliothèque : rien à saisir deux fois. Ce qui est en cours
 * s'offre en bulles, le reste se cherche.
 */
export function OeuvresDuJour({
  champ,
  choix,
  jour,
  cocher,
}: {
  champ: string;
  choix: string[];
  jour: string;
  cocher: (choix: string[]) => void;
}) {
  const { lib = [] } = useJournal(),
    rayons = RAYONS_DU_JOUR[champ],
    duJour = lib.map((oeuvre, place) => ({ oeuvre, place })).filter(({ oeuvre }) => oeuvre.log[jour]),
    // Un rayon se montre s'il est coché, ou si une œuvre du jour s'y trouve déjà.
    types = [...new Set(Object.values(rayons))].filter(
      type =>
        choix.some(c => rayons[c] == type) || (champ != "Musique" && duJour.some(({ oeuvre }) => oeuvre.type == type)),
    );
  return types.map(type => (
    <div key={type} className="kids oeuvres-du-jour">
      <Chercher type={type} jour={jour} />
      {duJour
        .filter(({ oeuvre }) => oeuvre.type == type)
        .map(({ oeuvre, place }) => (
          <UneOeuvre key={place + oeuvre.title} oeuvre={oeuvre} place={place} jour={jour} />
        ))}
      {!choix.some(c => rayons[c] == type) && (
        <Bouton
          classe="lien-discret"
          onClick={() => cocher([...choix, Object.keys(rayons).find(c => rayons[c] == type)!])}
        >
          {tr("Compter aussi dans ma journée")}
        </Bouton>
      )}
    </div>
  ));
}

function UneOeuvre({ oeuvre, place, jour }: { oeuvre: Oeuvre; place: number; jour: string }) {
  return (
    <div className="oeuvre-du-jour">
      <div className="entre">
        <b>{oeuvre.title}</b>
        <Bouton
          classe="chip"
          aria-label={tr("Retirer de ma journée") + " : " + oeuvre.title}
          onClick={() => oublierAujourdhui(place, jour)}
        >
          ×
        </Bouton>
      </div>
      {!seFinitEnUneFois(oeuvre.type) && (
        <Choix
          options={(
            [
              ["Continué", "J'ai continué"],
              ["Terminé", "Terminé"],
            ] as const
          ).map(([cle, nom]) => [cle, tr(nom)] as const)}
          valeur={oeuvre.log[jour]}
          choisir={etat => statutDuJour(place, jour, etat)}
        />
      )}
      <Note oeuvre={oeuvre} place={place} />
      <Saisie
        type="zone"
        lignes={2}
        valeur={oeuvre.avis}
        saisir={avis =>
          modifier(j => {
            if (avis) j.lib![place].avis = avis;
            else delete j.lib![place].avis;
          })
        }
        placeholder={tr("Une scène, une phrase, ton avis…")}
        aria-label={tr("Mon avis")}
      />
    </div>
  );
}

/** En cours d'abord ; dès qu'on tape, ma bibliothèque, puis les bibliothèques en ligne si elles sont permises. */
function Chercher({ type, jour }: { type: string; jour: string }) {
  const { lib = [] } = useJournal(),
    { actives } = useAffiches(),
    [voulu, setVoulu] = useState(""),
    [enLigne, setEnLigne] = useState<Proposition[]>([]),
    numero = useRef(0),
    mot = simplifier(voulu).trim(),
    libres = lib.map((oeuvre, place) => ({ oeuvre, place })).filter(({ oeuvre: o }) => o.type == type && !o.log[jour]),
    miennes = mot
      ? libres.filter(({ oeuvre }) => simplifier(oeuvre.title).includes(mot)).slice(0, 5)
      : libres.filter(({ oeuvre }) => oeuvre.status == "En cours").slice(0, 8),
    ailleurs = enLigne.filter(
      p => !lib.some(o => o.type == type && simplifier(o.title).trim() == simplifier(p.titre).trim()),
    );
  useEffect(() => {
    const moi = ++numero.current;
    setEnLigne([]);
    if (!actives || mot.length < 2) return;
    const minuterie = setTimeout(() => {
      // Sans réseau, on ajoute le titre tel qu'il est tapé.
      void proposer(type, voulu.trim()).then(
        l => moi == numero.current && setEnLigne(l.slice(0, 5)),
        () => {},
      );
    }, ATTENTE);
    return () => clearTimeout(minuterie);
  }, [mot, type, actives]);
  const choisir = (o: Partial<Oeuvre> & { title: string }, place?: number, p?: Proposition) => {
    const oeuvre = choisirAujourdhui(type, o, jour, place);
    if (p) apprendre(oeuvre, p);
    setVoulu("");
    (document.activeElement as HTMLElement | null)?.blur();
  };
  const taper = () => {
    const exacte = miennes.find(({ oeuvre }) => simplifier(oeuvre.title).trim() == mot);
    if (voulu.trim()) choisir(exacte?.oeuvre ?? { title: voulu.trim() }, exacte?.place);
  };
  return (
    <>
      {!mot && miennes.length > 0 && <span className="lab">{tr("En cours")}</span>}
      {miennes.length > 0 && !mot && (
        <div className="chips">
          {miennes.map(({ oeuvre, place }) => (
            <Bouton key={place} classe="chip" onClick={() => choisir(oeuvre, place)}>
              {oeuvre.title}
            </Bouton>
          ))}
        </div>
      )}
      <div className="ajout">
        <Saisie
          valeur={voulu}
          saisir={setVoulu}
          placeholder={tr(QUOI[type])}
          aria-label={tr(QUOI[type])}
          onKeyDown={e => e.key == "Enter" && taper()}
        />
        {voulu.trim() && <Bouton onClick={taper}>{tr("Ajouter")}</Bouton>}
      </div>
      {mot && (miennes.length > 0 || ailleurs.length > 0) && (
        <div className="chips">
          {miennes.map(({ oeuvre, place }) => (
            <Bouton key={place} classe="chip" onClick={() => choisir(oeuvre, place)}>
              {oeuvre.title} <small>{tr(oeuvre.status == "En cours" ? "En cours" : (FAITE[type] ?? ""))}</small>
            </Bouton>
          ))}
          {ailleurs.map((p, i) => (
            <Bouton
              key={"p" + i}
              classe="chip"
              style={teinte("#3fa9c9")}
              onClick={() =>
                choisir(
                  {
                    title: p.titre,
                    ...(p.an && { an: p.an }),
                    ...(p.par[0] && { par: p.par[0] }),
                    ...(p.ref && { ref: p.ref }),
                  },
                  undefined,
                  p,
                )
              }
            >
              {p.titre} {p.an && <small>{p.an}</small>}
            </Bouton>
          ))}
        </div>
      )}
    </>
  );
}
