import { useState, type KeyboardEvent } from "react";
import { Bouton, Choix } from "../../composants/Base";
import { ChoixDePicto, Picto } from "../../composants/Picto";
import { Saisie } from "../../composants/Saisie";
import {
  garderLaCharge,
  garderLesEnveloppes,
  garderLOperation,
  oterLaCharge,
  oterLOperation,
  peutSArreter,
  type Operation,
} from "../../outils/budget";
import { aujourdhui, jourEtMois } from "../../outils/dates";
import type { Depense, Enveloppe } from "../../outils/journal";
import { frEn, tr } from "../../outils/langue";
import { CHARGES, lireMontant, pictoDEnveloppe, type Releve } from "../../outils/releve";
import { enEuros } from "./Budget";
import { EnTeteDePartie } from "./Planner";

const PICTOS =
  "maison,repas,ballon,voiture,avion,boucle,photo,musique,livres,medicament,chien,bebe,envie,fete,telephone,trefle,argent".split(
    ",",
  );

/** Le dessin, le nom et le montant de chaque enveloppe. */
export function Enveloppes({ depart, fermer }: { depart: Enveloppe[]; fermer: () => void }) {
  const [liste, setListe] = useState(depart.map(e => ({ ...e, avant: e.nom }))),
    /** L'enveloppe dont on choisit le dessin. */
    [dessinee, setDessinee] = useState(-1),
    changer = (i: number, partie: Partial<(typeof liste)[0]>) =>
      setListe(liste.map((e, k) => (k == i ? { ...e, ...partie } : e))),
    // Un nom vide ou un doublon ne compte pas.
    bonnes = liste
      .map(e => ({ ...e, nom: e.nom.trim() }))
      .filter((e, i, toutes) => e.nom && toutes.findIndex(x => x.nom == e.nom) == i);
  return (
    <div className="reglage-des-enveloppes avec-son-bouton">
      {liste.map((e, i) => (
        <div key={i}>
          <Bouton
            classe="dessin"
            aria-label={frEn("Changer le dessin : ", "Change the picture: ") + e.nom}
            aria-expanded={dessinee == i}
            onClick={() => setDessinee(dessinee == i ? -1 : i)}
          >
            <Picto nom={pictoDEnveloppe(e)} />
          </Bouton>
          <Saisie
            valeur={e.nom}
            saisir={nom => changer(i, { nom })}
            placeholder={tr("Nom")}
            aria-label={tr("Nom de l'enveloppe")}
          />
          <Saisie
            inputMode="decimal"
            valeur={e.max || ""}
            saisir={x => changer(i, { max: Math.abs(lireMontant(x) ?? 0) })}
            placeholder="0 €"
            aria-label={tr("Montant par mois")}
          />
          <Bouton
            classe="chip"
            aria-label={tr("Enlever")}
            onClick={() => {
              setDessinee(-1);
              setListe(liste.filter((_, k) => k != i));
            }}
          >
            ×
          </Bouton>
          {dessinee == i && (
            <ChoixDePicto
              noms={PICTOS}
              choisi={pictoDEnveloppe(e)}
              choisir={ico => {
                changer(i, { ico });
                setDessinee(-1);
              }}
            />
          )}
        </div>
      ))}
      <Bouton classe="chip" onClick={() => setListe([...liste, { nom: "", max: 0, avant: "" }])}>
        {tr("+ Une enveloppe")}
      </Bouton>
      <div className="chips fin">
        <Bouton
          disabled={!bonnes.length}
          onClick={() => {
            garderLesEnveloppes(bonnes);
            fermer();
          }}
        >
          {tr("Enregistrer")}
        </Bouton>
        {/* id="back" : c'est ce bouton qu'Android touche quand on fait Retour. */}
        <Bouton id="back" onClick={fermer}>
          {tr("Fermer")}
        </Bouton>
      </div>
    </div>
  );
}

/** Une dépense ou une rentrée, à noter ou à corriger. */
export function UneOperation({ depart, noms, fermer }: { depart: Operation; noms: string[]; fermer: () => void }) {
  const [o, setO] = useState(depart),
    [chaqueMois, setChaqueMois] = useState(!!depart.fixe),
    connue = !!depart.n;
  const noter = () => {
    if (!o.n) return;
    garderLOperation(
      { ...o, c: chaqueMois ? "" : o.c, x: o.x.trim() || o.c || tr(o.g ? "Rentrée" : "Dépense") },
      chaqueMois,
    );
    fermer();
  };
  /** La touche OK du clavier note la dépense, dès qu'elle a un montant. */
  const auClavier = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key != "Enter") return;
    if (o.n) noter();
    else e.currentTarget.blur();
  };
  return (
    <>
      <Choix
        options={[
          [false, tr("Une dépense")],
          [true, tr("Une rentrée")],
        ]}
        valeur={!!o.g}
        choisir={g => {
          const { g: _, ...reste } = o;
          setO(g ? { ...reste, g: true, c: "" } : { ...reste, c: depart.c || noms[0] });
        }}
      />
      <div className="deux-dates">
        <label>
          <span className="lab">{tr("Combien")}</span>
          <Saisie
            inputMode="decimal"
            valeur={o.n || ""}
            saisir={x => setO({ ...o, n: Math.abs(lireMontant(x) ?? 0) })}
            placeholder="12"
            onKeyDown={auClavier}
          />
        </label>
        <label>
          <span className="lab">{tr("Quand")}</span>
          <input
            type="date"
            value={o.j}
            max={aujourdhui()}
            onChange={e => e.target.value && setO({ ...o, j: e.target.value })}
          />
        </label>
      </div>
      <label className="question">
        <span className="lab">{tr("Quoi (facultatif)")}</span>
        <Saisie
          valeur={o.x}
          saisir={x => setO({ ...o, x })}
          placeholder={tr(o.g ? "Salaire" : "Café")}
          onKeyDown={auClavier}
        />
      </label>
      {!o.g && <Choix options={noms.map(n => [n, n] as const)} valeur={o.c} choisir={c => setO({ ...o, c })} />}
      <Bouton classe="bascule" role="switch" aria-checked={chaqueMois} onClick={() => setChaqueMois(!chaqueMois)}>
        <span>
          {tr("Tous les mois")}
          <small>
            {tr(
              o.g
                ? "Notée une fois, elle revient toute seule."
                : "Elle passe dans les charges fixes, et revient seule.",
            )}
          </small>
        </span>
        <i />
      </Bouton>
      <div className="chips fin">
        <Bouton disabled={!o.n} onClick={noter}>
          {tr("Noter")}
        </Bouton>
        {connue && (
          <Bouton
            onClick={() => {
              oterLOperation(depart);
              fermer();
            }}
          >
            {tr(peutSArreter(depart) ? "Arrêter" : "Supprimer")}
          </Bouton>
        )}
        {/* id="back" : c'est ce bouton qu'Android touche quand on fait Retour. */}
        <Bouton id="back" onClick={fermer}>
          {tr("Fermer")}
        </Bouton>
      </div>
      {depart.fixe && (
        <p>
          <small>{tr("Changer vaut à partir de ce mois-ci. Arrêter garde ce mois-ci et coupe la suite.")}</small>
        </p>
      )}
    </>
  );
}

/** Une charge fixe : à ajouter, à changer ou à enlever, à partir du mois affiché. */
export function UneCharge({ depart, mois, fermer }: { depart: Operation | null; mois: string; fermer: () => void }) {
  const [x, setX] = useState(depart?.x ?? ""),
    [n, setN] = useState(depart?.n ?? 0),
    [jour, setJour] = useState(depart?.fixe?.jour ?? 1);
  return (
    <>
      <h3>{tr("Charge fixe")}</h3>
      {!depart && (
        <div className="charges-connues">
          {CHARGES.map(([nom, picto]) => (
            <Bouton key={nom} classe="" actif={x == tr(nom)} onClick={() => setX(tr(nom))}>
              <Picto nom={picto} />
              <small>{tr(nom)}</small>
            </Bouton>
          ))}
        </div>
      )}
      <label className="question">
        <span className="lab">{tr("Quoi")}</span>
        <Saisie valeur={x} saisir={setX} placeholder={tr("Loyer")} />
      </label>
      <div className="deux-dates">
        <label>
          <span className="lab">{tr("Combien")}</span>
          <Saisie
            inputMode="decimal"
            valeur={n || ""}
            saisir={x => setN(Math.abs(lireMontant(x) ?? 0))}
            placeholder="520"
          />
        </label>
        <label>
          <span className="lab">{tr("Le combien du mois")}</span>
          <Saisie
            inputMode="numeric"
            valeur={jour}
            saisir={x => setJour(Math.min(31, Math.max(1, parseInt(x) || 1)))}
            placeholder="1"
          />
        </label>
      </div>
      <p>
        <small>{tr("Vaut à partir du mois affiché. Les mois d'avant ne changent pas.")}</small>
      </p>
      <div className="chips fin">
        <Bouton
          disabled={!n || !x.trim()}
          onClick={() => {
            garderLaCharge({ x: x.trim(), n, jour }, mois, depart?.fixe);
            fermer();
          }}
        >
          {tr("Enregistrer")}
        </Bouton>
        {depart?.fixe && (
          <Bouton
            onClick={() => {
              oterLaCharge(depart.fixe!, mois);
              fermer();
            }}
          >
            {tr("Enlever")}
          </Bouton>
        )}
        {/* id="back" : c'est ce bouton qu'Android touche quand on fait Retour. */}
        <Bouton id="back" onClick={fermer}>
          {tr("Fermer")}
        </Bouton>
      </div>
    </>
  );
}

/** Avant d'entrer dans le budget, chaque ligne du relevé se corrige d'un toucher. */
export function Verifier({
  releve,
  noms,
  fermer,
  garder,
}: {
  releve: Releve;
  noms: string[];
  fermer: () => void;
  garder: (lignes: Depense[]) => void;
}) {
  const [lignes, setLignes] = useState(releve.lignes),
    choix = [...noms, ""];
  return (
    <>
      <EnTeteDePartie titre="Mon relevé" retour={fermer} />
      <div className="g panel lignes">
        <small>{tr("Touche l'enveloppe si je me suis trompé. La croix laisse la ligne de côté.")}</small>
        {releve.deja > 0 && (
          <small>
            {frEn(
              `${releve.deja} ligne${releve.deja > 1 ? "s" : ""} déjà dans ton budget, laissée${releve.deja > 1 ? "s" : ""} de côté.`,
              `${releve.deja} line${releve.deja > 1 ? "s" : ""} already in your budget, left out.`,
            )}
          </small>
        )}
        {lignes.map(o => (
          <div key={o.id}>
            <span>
              {o.x}
              <small>{jourEtMois(o.j) + " · " + enEuros(o.n)}</small>
            </span>
            {o.g ? (
              <small>{tr("rentrée")}</small>
            ) : (
              <Bouton
                classe="chip"
                actif={!!o.c}
                onClick={() =>
                  setLignes(
                    lignes.map(l => (l.id == o.id ? { ...l, c: choix[(choix.indexOf(l.c) + 1) % choix.length] } : l)),
                  )
                }
              >
                {o.c || tr("Sans enveloppe")}
              </Bouton>
            )}
            <Bouton
              classe="chip"
              aria-label={tr("Laisser de côté")}
              onClick={() => setLignes(lignes.filter(l => l.id != o.id))}
            >
              ×
            </Bouton>
          </div>
        ))}
      </div>
      <Bouton classe="btn wide" disabled={!lignes.length} onClick={() => garder(lignes)}>
        {tr("Ajouter à mon budget")}
      </Bouton>
    </>
  );
}
