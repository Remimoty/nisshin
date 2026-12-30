import { useState, type ChangeEvent } from "react";
import { Bouton, BoutonIcone, Choix, Message, teinte } from "../../composants/Base";
import { Dessin } from "../../composants/Picto";
import { Saisie } from "../../composants/Saisie";
import { Volet } from "../../composants/Volet";
import { aujourdhui, jourEtMois, nomDuMois } from "../../outils/dates";
import { useJournal, type Depense, type Planner } from "../../outils/journal";
import { frEn, langue, tr } from "../../outils/langue";
import { nouvelIdentifiant, planifier } from "../../outils/planner";
import { decoder, lireLeReleve, lireMontant, type Releve } from "../../outils/releve";
import { EnTeteDePartie } from "./Planner";

const COULEUR = "#c9973f",
  /** Pour commencer ; chacun change les noms et les montants. */
  EXEMPLES = ["Courses", "Sorties", "Voyage", "Imprévus"];

export const enEuros = (n: number) =>
  n.toLocaleString(langue(), {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
  });

const duMois = (p: Planner, mois: string) => (p.ops ?? []).filter(o => o.j.startsWith(mois)),
  // En centimes : 0,1 + 0,2 ne tombe pas juste.
  somme = (ops: Depense[]) => ops.reduce((s, o) => s + Math.round(o.n * 100), 0) / 100,
  prevu = (p: Planner) => (p.env ?? []).reduce((s, e) => s + e.max, 0);
export const resteDuMois = (p: Planner, mois: string) => Math.round((prevu(p) - somme(duMois(p, mois))) * 100) / 100;

const voisin = (mois: string, pas: number) => {
  const [a, m] = mois.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1 + pas, 1)).toISOString().slice(0, 7);
};

/** Des enveloppes par mois, et ce qu'on y a pris. Tout se note à la main ; le relevé de la banque est en option. */
export function Budget() {
  const p = useJournal().plan ?? {},
    ceMois = aujourdhui().slice(0, 7),
    [mois, setMois] = useState(ceMois),
    [releve, setReleve] = useState<Releve | null>(null),
    [message, setMessage] = useState(""),
    [volet, setVolet] = useState<"env" | Depense | null>(null),
    enveloppes = p.env ?? [],
    ops = duMois(p, mois),
    reste = resteDuMois(p, mois),
    fermer = () => setVolet(null);

  const importer = async (e: ChangeEvent<HTMLInputElement>) => {
    const fichier = e.target.files?.[0];
    e.target.value = "";
    if (!fichier) return;
    const lu = lireLeReleve(decoder(await fichier.arrayBuffer()), p);
    setMessage(
      !lu
        ? "Je ne reconnais pas ce fichier. Il me faut un CSV avec une date, un libellé et un montant."
        : lu.lignes.length
          ? ""
          : "Rien de neuf dans ce relevé.",
    );
    if (lu?.lignes.length) {
      setReleve(lu);
      scrollTo(0, 0);
    }
  };

  if (releve)
    return (
      <Verifier
        releve={releve}
        noms={enveloppes.map(e => e.nom)}
        fermer={() => setReleve(null)}
        garder={lignes => {
          planifier(p => void (p.ops ??= []).push(...lignes));
          setMois(
            lignes
              .map(o => o.j.slice(0, 7))
              .sort()
              .at(-1)!,
          );
          setReleve(null);
        }}
      />
    );
  if (!enveloppes.length)
    return (
      <>
        <EnTeteDePartie titre="Budget" />
        <div className="g panel">
          <h3>{tr("Combien par mois ?")}</h3>
          <Enveloppes depart={EXEMPLES.map(nom => ({ nom: tr(nom), max: 0 }))} fermer={() => {}} />
        </div>
      </>
    );
  return (
    <>
      <EnTeteDePartie titre="Budget">
        <Dessin nom={tr("Régler mes enveloppes")} picto="ecrire" onClick={() => setVolet("env")} />
      </EnTeteDePartie>
      <div className="g panel entre-deux">
        <BoutonIcone icone="Retour" nom={tr("Mois précédent")} onClick={() => setMois(voisin(mois, -1))} />
        <div>
          <b>{enEuros(Math.abs(reste))}</b>
          <small>
            {reste >= 0
              ? frEn(`restent sur ${enEuros(prevu(p))}`, `left of ${enEuros(prevu(p))}`)
              : frEn(`de plus que les ${enEuros(prevu(p))} prévus`, `over the planned ${enEuros(prevu(p))}`)}
          </small>
          <small>{nomDuMois(mois)}</small>
        </div>
        <BoutonIcone
          icone="Avancer"
          nom={tr("Mois suivant")}
          disabled={mois >= ceMois}
          onClick={() => setMois(voisin(mois, 1))}
        />
      </div>
      <Bouton
        classe="btn wide"
        onClick={() => setVolet({ id: nouvelIdentifiant(), j: aujourdhui(), x: "", n: 0, c: enveloppes[0].nom })}
      >
        {tr("Noter une dépense")}
      </Bouton>
      <div className="g panel enveloppes">
        <h3>{tr("Mes enveloppes")}</h3>
        {enveloppes.map(({ nom, max }) => (
          <Enveloppe key={nom} nom={nom} max={max} pris={somme(ops.filter(o => o.c == nom))} />
        ))}
        {ops.some(o => !enveloppes.some(e => e.nom == o.c)) && (
          <Enveloppe nom={tr("Sans enveloppe")} pris={somme(ops.filter(o => !enveloppes.some(e => e.nom == o.c)))} />
        )}
      </div>
      {ops.length > 0 && (
        <div className="g panel lignes">
          <h3>{tr("Les dépenses")}</h3>
          {ops
            .toSorted((a, b) => (a.j < b.j ? 1 : -1))
            .map(o => (
              <button key={o.id} type="button" onClick={() => setVolet(o)}>
                <span>
                  {o.x}
                  <small>{[jourEtMois(o.j), o.c].filter(Boolean).join(" · ")}</small>
                </span>
                <small>{enEuros(o.n)}</small>
              </button>
            ))}
        </div>
      )}
      <div className="g panel">
        <h3>{tr("Mon relevé de banque")}</h3>
        <p>
          <small>
            {tr(
              "En option. Télécharge le fichier CSV sur le site de ta banque : l'app le lit ici, et rien ne quitte ton téléphone.",
            )}
          </small>
        </p>
        <label className="btn wide centre">
          <input type="file" accept=".csv,text/csv" hidden aria-label={tr("Choisir mon relevé")} onChange={importer} />
          {tr("Choisir mon relevé")}
        </label>
        <Message>{message && tr(message)}</Message>
      </div>
      {volet && (
        <Volet fermer={fermer} style={teinte(COULEUR)}>
          {volet == "env" ? (
            <>
              <h3>{tr("Mes enveloppes")}</h3>
              <Enveloppes depart={enveloppes} fermer={fermer} avecFermer />
            </>
          ) : (
            <UneDepense depart={volet} noms={enveloppes.map(e => e.nom)} fermer={fermer} />
          )}
        </Volet>
      )}
    </>
  );
}

const Enveloppe = ({ nom, max, pris }: { nom: string; max?: number; pris: number }) => (
  <div>
    <span>
      {nom}
      <small>{enEuros(pris) + (max ? frEn(" sur ", " of ") + enEuros(max) : "")}</small>
    </span>
    {!!max && <progress className={pris > max ? "depasse" : ""} max={max} value={Math.min(pris, max)} />}
  </div>
);

/** Le nom et le montant de chaque enveloppe. Renommer emmène les dépenses déjà notées. */
function Enveloppes({
  depart,
  fermer,
  avecFermer,
}: {
  depart: { nom: string; max: number }[];
  fermer: () => void;
  avecFermer?: boolean;
}) {
  const [liste, setListe] = useState(depart.map(e => ({ ...e, avant: e.nom }))),
    changer = (i: number, partie: Partial<(typeof liste)[0]>) =>
      setListe(liste.map((e, k) => (k == i ? { ...e, ...partie } : e))),
    // Un nom vide ou un doublon ne compte pas.
    bonnes = liste
      .map(e => ({ ...e, nom: e.nom.trim() }))
      .filter((e, i, toutes) => e.nom && toutes.findIndex(x => x.nom == e.nom) == i);
  const enregistrer = () => {
    planifier(p => {
      const nouveaux = new Map(bonnes.filter(e => e.avant).map(e => [e.avant, e.nom]));
      for (const o of p.ops ?? []) o.c = nouveaux.get(o.c) ?? o.c;
      p.env = bonnes.filter(e => avecFermer || e.max > 0).map(({ nom, max }) => ({ nom, max }));
    });
    fermer();
  };
  return (
    <div className="reglage-des-enveloppes">
      {liste.map((e, i) => (
        <div key={i}>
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
          <Bouton classe="chip" aria-label={tr("Enlever")} onClick={() => setListe(liste.filter((_, k) => k != i))}>
            ×
          </Bouton>
        </div>
      ))}
      <Bouton classe="chip" onClick={() => setListe([...liste, { nom: "", max: 0, avant: "" }])}>
        {tr("+ Une enveloppe")}
      </Bouton>
      <div className="chips fin">
        <Bouton disabled={!bonnes.some(e => e.max > 0)} onClick={enregistrer}>
          {tr("Enregistrer")}
        </Bouton>
        {/* id="back" : c'est ce bouton qu'Android touche quand on fait Retour. */}
        {avecFermer && (
          <Bouton id="back" onClick={fermer}>
            {tr("Fermer")}
          </Bouton>
        )}
      </div>
    </div>
  );
}

function UneDepense({ depart, noms, fermer }: { depart: Depense; noms: string[]; fermer: () => void }) {
  const [o, setO] = useState(depart),
    connue = !!depart.n;
  const enregistrer = () => {
    const propre = { ...o, x: o.x.trim() || o.c || tr("Dépense") };
    planifier(p => {
      const ops = (p.ops ??= []),
        place = ops.findIndex(x => x.id == o.id);
      if (place < 0) ops.push(propre);
      else ops[place] = propre;
    });
    fermer();
  };
  return (
    <>
      <h3>{tr("Une dépense")}</h3>
      <div className="deux-dates">
        <label>
          <span className="lab">{tr("Combien")}</span>
          <Saisie
            inputMode="decimal"
            valeur={o.n || ""}
            saisir={x => setO({ ...o, n: Math.abs(lireMontant(x) ?? 0) })}
            placeholder="12"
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
        <Saisie valeur={o.x} saisir={x => setO({ ...o, x })} placeholder={tr("Café")} />
      </label>
      <Choix options={noms.map(n => [n, n] as const)} valeur={o.c} choisir={c => setO({ ...o, c })} />
      <div className="chips fin">
        <Bouton disabled={!o.n} onClick={enregistrer}>
          {tr("Noter")}
        </Bouton>
        {connue && (
          <Bouton
            onClick={() => {
              planifier(p => void (p.ops = p.ops?.filter(x => x.id != o.id)));
              fermer();
            }}
          >
            {tr("Supprimer")}
          </Bouton>
        )}
        <Bouton id="back" onClick={fermer}>
          {tr("Fermer")}
        </Bouton>
      </div>
    </>
  );
}

/** Avant d'entrer dans le budget, chaque ligne du relevé se corrige d'un toucher. */
function Verifier({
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
