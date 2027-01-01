import { useState } from "react";
import { activerLesAffiches, useAffiches } from "../outils/affiches";
import { autresDe, type Membre } from "../outils/ensembles";
import { A_VOIR } from "../outils/journal";
import { frEn, tr } from "../outils/langue";
import { Patience, useBaseOccupee } from "../outils/sources";
import { Affiche } from "../pages/Etagere";
import { aFaire, FAITE } from "../pages/Fiches";
import { Bouton, Message } from "./Base";
import { Picto } from "./Picto";

/* « Ses autres films » : une ligne à déplier sous une œuvre, pour cocher ce qu'on connaît déjà de la même personne, ou ce qui attend.
   Rien ne se cherche en ligne avant qu'on l'ouvre. */

const TITRES: Record<string, string> = {
    Album: "Ses autres albums",
    Film: "Ses autres films",
    Livre: "Ses autres livres",
  },
  FAITS: Record<string, string> = { Album: "Écoutés", Film: "Vus", Livre: "Lus" },
  CONSIGNES: Record<string, string> = {
    Album: "Touche ceux que tu as écoutés.",
    Film: "Touche ceux que tu as vus.",
    Livre: "Touche ceux que tu as lus.",
  },
  ENVIES: Record<string, string> = {
    Album: "Touche ceux que tu veux écouter.",
    Film: "Touche ceux que tu veux voir.",
    Livre: "Touche ceux que tu veux lire.",
  };
export const aDesAutres = (type: string) => type in TITRES;

/** Au-delà, on demande avant de tout montrer. */
const PREMIERS = 24;
/** Ce qui a déjà été cherché, tant que l'app reste ouverte : ces bibliothèques n'aiment pas répéter. */
const dejaLus = new Map<string, Membre[]>();

async function lire(type: string, nom: string) {
  const demander = () => autresDe(type, nom);
  return demander().catch(async erreur => {
    if (!(erreur instanceof Patience) || erreur.secondes > 20) throw erreur;
    await new Promise(fin => setTimeout(fin, erreur.secondes * 1000));
    return demander();
  });
}

export interface Rangement {
  /** L'œuvre d'où l'on vient : elle n'est pas dans ses « autres ». */
  estMoi: (m: Membre) => boolean;
  etatDe: (m: Membre) => string | undefined;
  /** Les range là. Rend ceux qui ont vraiment changé. */
  poser: (membres: Membre[], etat: string) => Membre[];
  /** Les enlève, sauf ceux qui portent déjà une note, une date ou un avis. */
  oter: (membres: Membre[]) => Membre[];
}

export function SesAutres({ type, nom, estMoi, etatDe, poser, oter }: Rangement & { type: string; nom: string }) {
  const { actives } = useAffiches(),
    cle = type + "|" + nom,
    [ouvert, setOuvert] = useState(false),
    [lus, setLus] = useState(dejaLus.get(cle)),
    [etat, setEtat] = useState<"" | "cherche" | "rate">(""),
    [mode, setMode] = useState("Terminé"),
    [tous, setTous] = useState(false),
    occupee = useBaseOccupee(),
    [message, setMessage] = useState(""),
    /** Ce que « Tout cocher » vient d'ajouter, à reprendre d'un toucher. */
    [dUnCoup, setDUnCoup] = useState<Membre[]>([]);
  const chercher = async () => {
    setEtat("cherche");
    try {
      const trouves = await lire(type, nom);
      dejaLus.set(cle, trouves);
      setLus(trouves);
      setEtat("");
    } catch {
      setEtat("rate");
    }
  };
  const autres = (lus ?? []).filter(m => !estMoi(m)),
    faits = autres.filter(m => ![undefined, A_VOIR].includes(etatDe(m))).length,
    envies = autres.filter(m => etatDe(m) == A_VOIR).length,
    libres = autres.filter(m => !etatDe(m) && !m.aPart),
    montres = tous || autres.length <= PREMIERS + 6 ? autres : autres.slice(0, PREMIERS),
    mot = (e: string) => tr(e == A_VOIR ? aFaire(type) : e == "Terminé" ? FAITE[type] : e);
  const toucher = (m: Membre) => {
    setDUnCoup([]);
    const fait = etatDe(m) == mode ? oter([m]) : poser([m], mode);
    setMessage(fait.length ? "" : "Tu l'as déjà noté ou daté : change-le depuis sa fiche.");
  };
  return (
    <div className="ses-autres">
      <Bouton
        classe="deplier"
        aria-expanded={ouvert}
        onClick={() => {
          setOuvert(!ouvert);
          if (!ouvert && !lus && actives && etat != "cherche") void chercher();
        }}
      >
        <span>
          {tr(TITRES[type])}
          <small>
            {[
              nom,
              lus &&
                autres.length > 0 &&
                frEn(`${faits} ${FAITE[type].toLowerCase()}${faits > 1 ? "s" : ""} sur `, `${faits} of `) +
                  autres.length,
              envies > 0 && envies + " " + tr(aFaire(type)).toLowerCase(),
            ]
              .filter(Boolean)
              .join(" · ")}
          </small>
        </span>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d={ouvert ? "M6 15l6-6 6 6" : "M6 9l6 6 6-6"} />
        </svg>
      </Bouton>
      {ouvert && !actives && !lus && (
        <div className="a-chercher">
          <small>{tr("La liste se cherche en ligne. Seul ce nom est envoyé.")}</small>
          <Bouton
            onClick={() => {
              activerLesAffiches(true);
              void chercher();
            }}
          >
            {tr("Chercher en ligne")}
          </Bouton>
        </div>
      )}
      {ouvert && etat == "cherche" && (
        <Message>{tr(occupee ? "La base est occupée, je réessaie…" : "Je cherche…")}</Message>
      )}
      {ouvert && etat == "rate" && (
        <div className="a-chercher">
          <Message>{tr("La recherche en ligne ne répond pas.")}</Message>
          <Bouton onClick={chercher}>{tr("Réessayer")}</Bouton>
        </div>
      )}
      {ouvert && lus && !autres.length && <Message>{tr("Rien d'autre trouvé à ce nom.")}</Message>}
      {ouvert && autres.length > 0 && (
        <>
          <div className="chips">
            {[
              ["Terminé", FAITS[type]],
              [A_VOIR, aFaire(type)],
            ].map(([e, texte]) => (
              <Bouton
                key={e}
                classe="chip"
                actif={mode == e}
                onClick={() => {
                  setMode(e);
                  setMessage("");
                }}
              >
                {tr(texte)}
              </Bouton>
            ))}
          </div>
          <small>{tr((mode == A_VOIR ? ENVIES : CONSIGNES)[type])}</small>
          <div className="grille">
            {montres.map(m => {
              const e = etatDe(m);
              return (
                <button
                  key={m.ref ?? m.titre + m.an}
                  type="button"
                  className={e ? undefined : "pas"}
                  aria-pressed={e == mode}
                  aria-label={[m.titre, m.an, e && mot(e)].filter(Boolean).join(", ")}
                  onClick={() => toucher(m)}
                >
                  <span className="image">
                    <Affiche image={m.img} titre={m.titre} carree={type == "Album"} />
                    {e && (
                      <i className={e == A_VOIR ? "envie" : undefined}>{e == A_VOIR ? <Picto nom="envie" /> : "✓"}</i>
                    )}
                  </span>
                  <b>{m.titre}</b>
                  <small>{[m.an, e && e != "Terminé" && e != A_VOIR && tr(e)].filter(Boolean).join(" · ")}</small>
                </button>
              );
            })}
          </div>
          <Message>{tr(message)}</Message>
          <div className="chips apres">
            {montres.length < autres.length && (
              <Bouton classe="chip" onClick={() => setTous(true)}>
                {frEn(`Voir les ${autres.length}`, `Show all ${autres.length}`)}
              </Bouton>
            )}
            {dUnCoup.length > 0 ? (
              <Bouton
                classe="chip"
                onClick={() => {
                  oter(dUnCoup);
                  setDUnCoup([]);
                }}
              >
                {tr("Annuler")}
              </Bouton>
            ) : (
              libres.length > 1 && (
                <Bouton
                  classe="chip"
                  onClick={() => {
                    setMessage("");
                    setTous(true);
                    setDUnCoup(poser(libres, mode));
                  }}
                >
                  {tr("Tout cocher")}
                </Bouton>
              )
            )}
          </div>
        </>
      )}
    </div>
  );
}
