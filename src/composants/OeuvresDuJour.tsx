import { useEffect, useRef, useState } from "react";
import { FAITE, Note } from "../pages/Fiches";
import { apprendre, useAffiches } from "../outils/affiches";
import {
  choisirAujourdhui,
  oublierAujourdhui,
  seFinitEnUneFois,
  statutDuJour,
  voirAvec,
  voirOu,
} from "../outils/bibliotheque";
import { journal, modifier, reponses, useJournal, type Oeuvre } from "../outils/journal";
import { frEn, tr } from "../outils/langue";
import { proposer, type Proposition } from "../outils/propositions";
import { simplifier } from "../outils/recit";
import { Bouton, Choix, teinte } from "./Base";
import { useEnPartant } from "./enPartant";
import { Personnes } from "./Personnes";
import { Saisie } from "./Saisie";

/** Pour chaque question, les réponses qui parlent d'une œuvre, et son rayon dans la bibliothèque. */
export const RAYONS_DU_JOUR: Record<string, Record<string, string>> = {
  Écrans: { Film: "Film", Série: "Série", Animé: "Animé", "Jeu vidéo": "Jeu", Documentaire: "Film" },
  Lecture: { Livre: "Livre", BD: "Livre" },
  Musique: { "Nouvel album": "Album", "Album intégral": "Album" },
};
const QUOI: Record<string, string> = {
  ...{ Film: "Quel film ?", Série: "Quelle série ?", Animé: "Quel animé ?", "Jeu vidéo": "Quel jeu ?" },
  ...{ Documentaire: "Quel documentaire ?", Livre: "Quel livre ?", BD: "Quelle BD ?" },
  ...{ "Nouvel album": "Quel nouvel album ?", "Album intégral": "Quel album en entier ?" },
};
const OU = ["Cinéma", "Maison", "Ailleurs"],
  /** Ce qui se partage : on peut dire avec qui. */
  A_PLUSIEURS = ["Film", "Série", "Animé", "Jeu"];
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
    reponsesPossibles = Object.keys(rayons),
    /** Un livre et une BD partagent un rayon, pas un champ : chaque œuvre va sous sa réponse, ou sous une autre cochée du même rayon. */
    saReponse = ({ type, k }: Oeuvre) => {
      const siennes = reponsesPossibles.filter(r => rayons[r] == type),
        cochees = siennes.filter(r => choix.includes(r));
      return [cochees.length ? cochees : siennes].map(l => (k && l.includes(k) ? k : l[0]))[0];
    },
    // Une réponse se montre si elle est cochée, ou si une œuvre du jour s'y trouve déjà.
    montrees = reponsesPossibles.filter(
      r => choix.includes(r) || (champ != "Musique" && duJour.some(({ oeuvre }) => saReponse(oeuvre) == r)),
    );
  return montrees.map(reponse => (
    <div key={reponse} className="kids oeuvres-du-jour">
      {montrees.length > 1 && <b className="lab">{tr(reponse)}</b>}
      <Chercher champ={champ} reponse={reponse} jour={jour} />
      {duJour
        .filter(({ oeuvre }) => saReponse(oeuvre) == reponse)
        .map(({ oeuvre, place }) => (
          <UneOeuvre key={place + oeuvre.title} oeuvre={oeuvre} place={place} jour={jour} />
        ))}
      {!choix.includes(reponse) && (
        <Bouton classe="lien-discret" onClick={() => cocher([...choix, reponse])}>
          {tr("Compter aussi dans ma journée")}
        </Bouton>
      )}
    </div>
  ));
}

/** Où, et avec qui. Les personnes viennent du Cercle, et comptent parmi celles vues ce jour-là. */
function Contexte({ oeuvre, place, jour }: { oeuvre: Oeuvre; place: number; jour: string }) {
  const { ou, avec = [] } = oeuvre.vu?.[jour] ?? {},
    [ouvert, setOuvert] = useState(false);
  return (
    <>
      {oeuvre.type == "Film" && (
        <Choix options={OU.map(o => [o, tr(o)] as const)} valeur={ou} choisir={o => voirOu(place, jour, o)} />
      )}
      {ouvert ? (
        <div className="avec-qui">
          <span className="lab">{tr("Avec qui ?")}</span>
          <Personnes
            choisies={avec}
            basculer={nom => voirAvec(place, jour, nom)}
            garder={() => journal().lib?.[place]?.log[jour] != null}
          />
        </div>
      ) : (
        <div className="chips">
          <Bouton classe="chip" actif={avec.length > 0 || undefined} onClick={() => setOuvert(true)}>
            {avec.length ? frEn("Avec ", "With ") + avec.join(", ") : tr("+ Avec quelqu'un")}
          </Bouton>
        </div>
      )}
    </>
  );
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
      {A_PLUSIEURS.includes(oeuvre.type) && <Contexte oeuvre={oeuvre} place={place} jour={jour} />}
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
function Chercher({ champ, reponse, jour }: { champ: string; reponse: string; jour: string }) {
  const type = RAYONS_DU_JOUR[champ][reponse],
    // Les autres réponses du même rayon : une BD en cours ne s'offre pas sous « Livre ».
    ailleursRange = ({ k }: Oeuvre) => !!k && k != reponse && RAYONS_DU_JOUR[champ][k] == type && champ != "Musique",
    { lib = [] } = useJournal(),
    { actives } = useAffiches(),
    [voulu, setVoulu] = useState(""),
    [enLigne, setEnLigne] = useState<Proposition[]>([]),
    numero = useRef(0),
    mot = simplifier(voulu).trim(),
    libres = lib.map((oeuvre, place) => ({ oeuvre, place })).filter(({ oeuvre: o }) => o.type == type && !o.log[jour]),
    miennes = mot
      ? libres.filter(({ oeuvre }) => simplifier(oeuvre.title).includes(mot)).slice(0, 5)
      : libres.filter(({ oeuvre }) => oeuvre.status == "En cours" && !ailleursRange(oeuvre)).slice(0, 8),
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
    const oeuvre = choisirAujourdhui(type, o, jour, place, reponse);
    if (p) apprendre(oeuvre, p);
    setVoulu("");
    (document.activeElement as HTMLElement | null)?.blur();
  };
  const taper = () => {
    const exacte = libres.find(({ oeuvre }) => simplifier(oeuvre.title).trim() == mot);
    if (voulu.trim()) choisir(exacte?.oeuvre ?? { title: voulu.trim() }, exacte?.place);
  };
  // Un titre tapé puis laissé sans valider se garde quand on change de tuile ; pas si l'on a décoché la réponse.
  useEnPartant(() => {
    const cochees = reponses(journal(), jour, "loi")[champ];
    if (mot.length > 1 && Array.isArray(cochees) && cochees.includes(reponse)) taper();
  });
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
          placeholder={tr(QUOI[reponse])}
          aria-label={tr(QUOI[reponse])}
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
