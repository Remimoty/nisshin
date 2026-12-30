import { useState, type ChangeEvent, type CSSProperties } from "react";
import { Bouton, BoutonIcone, Choix, Message, teinte } from "../../composants/Base";
import { Camembert } from "../../composants/Camembert";
import { Dessin, Picto } from "../../composants/Picto";
import { Volet } from "../../composants/Volet";
import { avanceeDuMois, bilanDu, moisVoisin, somme, trier, type Operation, type Tri } from "../../outils/budget";
import { couleurDeRang } from "../../outils/couleurs";
import { aujourdhui, jourEtMois, moisDe, nomDuMois } from "../../outils/dates";
import { useJournal, type Planner } from "../../outils/journal";
import { frEn, langue, tr } from "../../outils/langue";
import { useGarde } from "../../outils/magasin";
import { nouvelIdentifiant, planifier } from "../../outils/planner";
import { decoder, lireLeReleve, pictoDEnveloppe, type Releve } from "../../outils/releve";
import { Enveloppes, UneOperation, Verifier } from "./BudgetFiches";
import { EnTeteDePartie } from "./Planner";

const COULEUR = "#c9973f",
  /** Pour commencer ; chacun change les noms et les montants. */
  EXEMPLES = ["Courses", "Sorties", "Voyage", "Imprévus"],
  TRIS: [Tri, string, [string, string]][] = [
    ["date", "Date", ["Du plus récent", "Du plus ancien"]],
    ["montant", "Montant", ["Du plus grand", "Du plus petit"]],
    ["nom", "Nom", ["De A à Z", "De Z à A"]],
  ];

export const enEuros = (n: number) =>
  n.toLocaleString(langue(), {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
  });
const rond = (n: number) => enEuros(Math.round(n)),
  part = (n: number, sur: number) => (sur ? Math.round((n / sur) * 100) + " %" : "");

/** Des enveloppes par mois, et ce qu'on y a pris. Tout se note à la main ; le relevé de la banque est en option. */
export function Budget() {
  const j = useJournal(),
    p = j.plan ?? {},
    ceMois = moisDe(aujourdhui()),
    [mois, setMois] = useState(ceMois),
    /** L'enveloppe regardée ; null : toutes. */
    [une, setUne] = useState<string | null>(null),
    [filtres, setFiltres] = useState(false),
    [vue, setVue] = useGarde("tri du budget", { tri: "date" as Tri, inverse: false, fixes: false }),
    [releve, setReleve] = useState<Releve | null>(null),
    [message, setMessage] = useState(""),
    [volet, setVolet] = useState<"env" | Operation | null>(null),
    enveloppes = p.env ?? [],
    { ops, recu, depense, base, reste } = bilanDu(p, mois),
    noms = enveloppes.map(e => e.nom),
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
        noms={noms}
        fermer={() => setReleve(null)}
        garder={lignes => {
          planifier(p => void (p.ops ??= []).push(...lignes));
          setMois(
            moisDe(
              lignes
                .map(o => o.j)
                .sort()
                .at(-1)!,
            ),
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
          <Enveloppes depart={EXEMPLES.map(nom => ({ nom: tr(nom), max: 0 }))} />
        </div>
      </>
    );

  const depenses = ops.filter(o => !o.g),
    orphelines = depenses.filter(o => !noms.includes(o.c)),
    /** Chaque enveloppe, puis ce qui n'en a pas : son dessin, sa couleur, et ce qu'on y a pris. */
    parts = [
      ...enveloppes.map((e, i) => ({
        ...{ nom: e.nom, titre: e.nom, max: e.max, ico: pictoDEnveloppe(e), couleur: couleurDeRang(j, i) },
        pris: somme(depenses.filter(o => o.c == e.nom)),
      })),
      ...(orphelines.length
        ? [
            {
              ...{ nom: "", titre: tr("Sans enveloppe"), max: 0, ico: "argent", couleur: "#8a9bb0" },
              pris: somme(orphelines),
            },
          ]
        : []),
    ],
    partDe = (o: Operation) => parts.find(x => x.nom == (noms.includes(o.c) ? o.c : "")),
    regardee = parts.find(x => x.nom == une),
    basculer = (nom: string) => setUne(une == nom ? null : nom),
    visibles = trier(
      ops.filter(o => (!regardee || (!o.g && partDe(o) == regardee)) && (!vue.fixes || o.fixe)),
      vue.tri,
      vue.inverse,
    ),
    sens = TRIS.find(([cle]) => cle == vue.tri)![2][+vue.inverse],
    repere = avanceeDuMois(mois);
  return (
    <>
      <EnTeteDePartie titre="Budget">
        <Dessin nom={tr("Filtrer et trier")} picto="filtres" actif={filtres} onClick={() => setFiltres(!filtres)}>
          {(regardee || vue.fixes) && <i>{+!!regardee + +vue.fixes}</i>}
        </Dessin>
        <Dessin nom={tr("Régler mes enveloppes")} picto="ecrire" onClick={() => setVolet("env")} />
      </EnTeteDePartie>
      {filtres && (
        <div className="g panel">
          <span className="lab">{tr("Trier par")}</span>
          <div className="tri">
            <Choix
              options={TRIS.map(([cle, nom]) => [cle, tr(nom)] as const)}
              valeur={vue.tri}
              choisir={tri => setVue({ ...vue, tri, inverse: false })}
            />
            <Dessin
              nom={tr(sens)}
              picto={vue.inverse == (vue.tri == "nom") ? "descend" : "monte"}
              onClick={() => setVue({ ...vue, inverse: !vue.inverse })}
            />
          </div>
          <span className="lab">{tr("Montrer")}</span>
          <div className="chips">
            <Bouton classe="chip" actif={vue.fixes} onClick={() => setVue({ ...vue, fixes: !vue.fixes })}>
              {tr("Tous les mois")}
            </Bouton>
            {parts.map(x => (
              <Bouton
                key={x.nom}
                classe="chip"
                actif={une == x.nom}
                style={teinte(x.couleur)}
                onClick={() => basculer(x.nom)}
              >
                {x.titre}
              </Bouton>
            ))}
          </div>
        </div>
      )}
      <div className="g panel">
        <div className="entre">
          <BoutonIcone icone="Retour" nom={tr("Mois précédent")} onClick={() => setMois(moisVoisin(mois, -1))} />
          <span>{nomDuMois(mois)}</span>
          <BoutonIcone
            icone="Avancer"
            nom={tr("Mois suivant")}
            disabled={mois >= ceMois}
            onClick={() => setMois(moisVoisin(mois, 1))}
          />
        </div>
        <Camembert
          parts={parts.map(x => ({ cle: x.nom, nom: x.titre, valeur: x.pris, couleur: x.couleur }))}
          choisie={regardee ? une : null}
          choisir={basculer}
          titre={regardee ? part(regardee.pris, depense) || "0 %" : part(depense, base) || "0 %"}
          texte={regardee ? regardee.titre : tr(recu ? "de ce que tu as reçu" : "de ce que tu as prévu")}
          valeur={enEuros(regardee ? regardee.pris : depense)}
        />
        <div className="legende-du-budget">
          {parts.map(x => (
            <button
              key={x.nom}
              type="button"
              aria-pressed={une == x.nom}
              className={regardee && regardee != x ? "eteinte" : ""}
              style={teinte(x.couleur)}
              onClick={() => basculer(x.nom)}
            >
              <Picto nom={x.ico} />
              <span>{x.titre}</span>
              <b>{part(x.pris, depense) || "0 %"}</b>
            </button>
          ))}
        </div>
      </div>
      <div className="trois-chiffres">
        <Chiffre nom={recu ? "Reçu" : "Prévu"} valeur={rond(base)} dessous={tr("ce mois-ci")} couleur="#2a9d8f" />
        <Chiffre nom="Dépensé" valeur={rond(depense)} dessous={part(depense, base)} couleur="#ee5a3f" />
        <Chiffre
          nom={reste < 0 ? "En trop" : "Reste"}
          valeur={rond(Math.abs(reste))}
          dessous={part(Math.abs(reste), base)}
          couleur={COULEUR}
        />
      </div>
      <Bouton
        classe="btn wide"
        onClick={() =>
          setVolet({
            ...{ id: nouvelIdentifiant(), x: "", n: 0, c: une || noms[0] },
            j: mois == ceMois ? aujourdhui() : mois + "-01",
          })
        }
      >
        {tr("Noter une dépense ou une rentrée")}
      </Bouton>
      <div className="g panel enveloppes">
        <h3>{tr("Mes enveloppes")}</h3>
        {mois == ceMois && <small>{tr("Le trait : où en est le mois.")}</small>}
        {parts.map(x => (
          <div key={x.nom} style={teinte(x.couleur)}>
            <span>
              <Picto nom={x.ico} />
              {x.titre}
              <small>{enEuros(x.pris) + (x.max ? frEn(" sur ", " of ") + enEuros(x.max) : "")}</small>
            </span>
            {x.max > 0 && (
              <div className={"jauge" + (x.pris > x.max ? " depasse" : "")}>
                <i style={{ width: Math.min(100, (x.pris / x.max) * 100) + "%" }} />
                {mois == ceMois && <u style={{ left: repere * 100 + "%" } as CSSProperties} />}
              </div>
            )}
          </div>
        ))}
      </div>
      {ops.length > 0 && (
        <div className="g panel lignes">
          <h3>
            {regardee?.titre ?? tr("Les opérations")} <small>{tr(sens).toLowerCase()}</small>
          </h3>
          {visibles.map(o => {
            const x = partDe(o);
            return (
              <button key={o.id} type="button" onClick={() => setVolet(o)}>
                <i style={teinte(o.g ? "#2a9d8f" : (x?.couleur ?? COULEUR))}>
                  <Picto nom={o.g ? "monte" : (x?.ico ?? "argent")} />
                </i>
                <span>
                  {o.x}
                  <small>{[jourEtMois(o.j), o.fixe && tr("tous les mois")].filter(Boolean).join(" · ")}</small>
                </span>
                <span className={"montant" + (o.g ? " plus" : "")}>{(o.g ? "+ " : "") + enEuros(o.n)}</span>
              </button>
            );
          })}
          {!visibles.length && <p>{tr("Rien avec ces filtres.")}</p>}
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
              <Enveloppes depart={enveloppes} fermer={fermer} />
            </>
          ) : (
            <UneOperation depart={volet} noms={noms} fermer={fermer} />
          )}
        </Volet>
      )}
    </>
  );
}

const Chiffre = ({
  nom,
  valeur,
  dessous,
  couleur,
}: {
  nom: string;
  valeur: string;
  dessous: string;
  couleur: string;
}) => (
  <div className="g panel" style={teinte(couleur)}>
    <small>{tr(nom)}</small>
    <b>{valeur}</b>
    <small>{dessous}</small>
  </div>
);

export const resteDuMois = (p: Planner, mois: string) => bilanDu(p, mois).reste;
