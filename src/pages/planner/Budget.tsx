import { useState, type ChangeEvent } from "react";
import { Bouton, BoutonIcone, Choix, Message, teinte } from "../../composants/Base";
import { Camembert } from "../../composants/Camembert";
import { Dessin, DessinNeuf, Picto } from "../../composants/Picto";
import { Saisie } from "../../composants/Saisie";
import { Volet } from "../../composants/Volet";
import {
  bilanDu,
  moisVoisin,
  regler,
  reglerLAvoir,
  reglerLObjectif,
  somme,
  trier,
  type Operation,
  type Tri,
} from "../../outils/budget";
import { auCalme } from "../../animations/reglage";
import { couleurDeRang } from "../../outils/couleurs";
import { aujourdhui, jourEtMois, moisDe, nomDuMois } from "../../outils/dates";
import { useJournal, type Planner } from "../../outils/journal";
import { frEn, langue, tr } from "../../outils/langue";
import { useGarde } from "../../outils/magasin";
import { nouvelIdentifiant } from "../../outils/planner";
import { decoder, lireLeReleve, lireMontant, pictoDeCharge, pictoDEnveloppe, type Releve } from "../../outils/releve";
import { Enveloppes, UneCharge, UneOperation } from "./BudgetFiches";
import { CurseurDEnveloppe, CurseurRond } from "./CurseurDEnveloppe";
import { Piece } from "../../univers";
import { EnTeteDePartie } from "./Planner";
import { Avancee, MesReleves, ReleveDeBanque } from "./ReleveDeBanque";

const COULEUR = "#c9973f",
  FIXE = "#8a9bb0",
  /** Pour commencer ; chacun change les noms et les montants. */
  EXEMPLES = ["Courses", "Sorties", "Transport", "Voyage", "Imprévus"],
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
  part = (n: number, sur: number) => (sur > 0 ? Math.round((n / sur) * 100) : 0) + " %";

/** Ce que j'ai, mes charges fixes, puis une enveloppe par sorte de dépense. Le relevé de la banque est en option. */
export function Budget() {
  const j = useJournal(),
    p = j.plan ?? {},
    ceMois = moisDe(aujourdhui()),
    [mois, setMois] = useState(ceMois),
    [garde, setGarde] = useGarde("mode du budget", "dep" as "rep" | "dep"),
    debute = !p.env?.length,
    // On ne répartit pas un mois fini, et sans enveloppe il n'y a encore rien à dépenser.
    mode = debute ? "rep" : mois < ceMois ? "dep" : garde,
    /** Un curseur sous le doigt : tout suit, mais rien n'est encore enregistré. « total » : ce que j'ai. */
    [glisse, setGlisse] = useState<{ nom: string; n: number } | null>(null),
    [chargesOuvertes, setChargesOuvertes] = useState<boolean | null>(null),
    [totalOuvert, setTotalOuvert] = useState(false),
    /** L'enveloppe regardée ; null : toutes. */
    [une, setUne] = useState<string | null>(null),
    [filtres, setFiltres] = useState(false),
    [vue, setVue] = useGarde("tri du budget", { tri: "date" as Tri, inverse: false }),
    [releve, setReleve] = useState<Releve | null>(null),
    [message, setMessage] = useState(""),
    /** La lecture d'un relevé, de 0 à 1 ; null : aucune. */
    [lecture, setLecture] = useState<number | null>(null),
    /** Les catégories sans montant sont repliées : celle qu'on ouvre, et si on montre celles qui n'ont pas servi. */
    [depliee, setDepliee] = useState(""),
    [toutesVues, setToutesVues] = useState(false),
    [volet, setVolet] = useState<"env" | "releve" | { charge: Operation | null } | { op: Operation } | null>(null),
    enveloppes = debute ? EXEMPLES.map(nom => ({ nom: tr(nom), max: 0 })) : p.env!,
    { ops, charges, recu, fixe, prevu } = bilanDu(p, mois),
    noms = enveloppes.map(e => e.nom),
    fermer = () => {
      setVolet(null);
      setMessage("");
    };

  const importer = async (e: ChangeEvent<HTMLInputElement>) => {
    const fichier = e.target.files?.[0];
    e.target.value = "";
    if (!fichier) return;
    setMessage("");
    // Le temps de voir la barre avancer : un relevé se lit en un clin d'œil, et rien ne dirait qu'il l'a été.
    const pas = (n: number) => (setLecture(n), new Promise(suite => setTimeout(suite, auCalme() ? 0 : 260)));
    await pas(0.15);
    const contenu = decoder(await fichier.arrayBuffer());
    await pas(0.55);
    const lu = lireLeReleve(contenu, p);
    await pas(1);
    setLecture(null);
    setMessage(
      !lu
        ? "Je ne reconnais pas ce fichier. Il me faut un CSV avec une date, un libellé et un montant."
        : lu.lignes.length
          ? ""
          : "Rien de neuf dans ce relevé.",
    );
    if (lu?.lignes.length) {
      setReleve(lu);
      setVolet(null);
      scrollTo(0, 0);
    }
  };

  if (releve)
    return (
      <ReleveDeBanque
        releve={releve}
        fermer={() => setReleve(null)}
        fini={dernier => {
          setMois(dernier);
          setGarde("dep");
          setReleve(null);
          scrollTo(0, 0);
        }}
      />
    );

  const depenses = ops.filter(o => !o.g),
    orphelines = depenses.filter(o => !noms.includes(o.c)),
    tire = (nom: string, sinon: number) => (glisse?.nom == nom ? glisse.n : sinon),
    /** Chaque enveloppe, puis ce qui n'en a pas : son dessin, sa couleur, et ce qu'on y a pris. */
    parts = [
      ...enveloppes.map((e, i) => {
        const siennes = depenses.filter(o => o.c == e.nom);
        return {
          ...{ nom: e.nom, titre: e.nom, ico: pictoDEnveloppe(e), couleur: couleurDeRang(j, i) },
          ...{ max: e.max, pris: somme(siennes), precis: somme(siennes.filter(o => !o.l)) },
        };
      }),
      ...(orphelines.length
        ? [
            {
              ...{ nom: "", titre: tr("Sans enveloppe"), max: 0, ico: "argent", couleur: FIXE },
              ...{ pris: somme(orphelines), precis: 0 },
            },
          ]
        : []),
    ],
    // Ce que montre le haut de la page suit le curseur qu'on tient.
    total = tire("total", recu),
    vivre = total ? total - fixe : prevu,
    pris = somme(parts.map(x => ({ n: mode == "dep" ? tire(x.nom, x.pris) : x.pris }))),
    reparti = somme(enveloppes.map(e => ({ n: mode == "rep" ? tire(e.nom, e.max) : e.max }))),
    reste = vivre - pris,
    libre = total - fixe - reparti,
    large = (n: number) => (n / Math.max(total, fixe + reparti, 1)) * 100 + "%",
    partDe = (o: Operation) => parts.find(x => x.nom == (noms.includes(o.c) ? o.c : "")),
    regardee = parts.find(x => x.nom == une),
    basculer = (nom: string) => setUne(une == nom ? null : nom),
    visibles = trier(
      ops.filter(o => !regardee || (!o.g && partDe(o) == regardee)),
      vue.tri,
      vue.inverse,
    ),
    sens = TRIS.find(([cle]) => cle == vue.tri)![2][+vue.inverse],
    ouvertes = chargesOuvertes ?? mode == "rep",
    // Un relevé amène beaucoup de catégories : au-delà de six, seules celles qui ont un montant gardent leur curseur.
    beaucoup = enveloppes.length > 6,
    estRepliee = (x: (typeof parts)[0]) => beaucoup && !!x.nom && !x.max && depliee != x.nom,
    estCachee = (x: (typeof parts)[0]) => estRepliee(x) && !x.pris && !toutesVues,
    cachees = parts.filter(estCachee).length;
  return (
    <>
      <EnTeteDePartie titre="Budget">
        <DessinNeuf cle="releve" nom={tr("Mon relevé de banque")} picto="importer" onClick={() => setVolet("releve")} />
        {mode == "dep" && (
          <Dessin nom={tr("Filtrer et trier")} picto="filtres" actif={filtres} onClick={() => setFiltres(!filtres)}>
            {regardee && <i>1</i>}
          </Dessin>
        )}
        <Dessin nom={tr("Régler mes enveloppes")} picto="ecrire" onClick={() => setVolet("env")} />
      </EnTeteDePartie>
      {!debute && mois == ceMois && (
        <div className="deux-vues">
          {(["rep", "dep"] as const).map(cle => (
            <Bouton
              key={cle}
              classe="chip"
              actif={mode == cle}
              onClick={() => {
                setGarde(cle);
                setChargesOuvertes(null);
              }}
            >
              {tr(cle == "rep" ? "Je répartis" : "Je dépense")}
            </Bouton>
          ))}
        </div>
      )}
      {filtres && mode == "dep" && (
        <div className="g panel">
          <span className="lab">{tr("Trier par")}</span>
          <div className="tri">
            <Choix
              options={TRIS.map(([cle, nom]) => [cle, tr(nom)] as const)}
              valeur={vue.tri}
              choisir={tri => setVue({ tri, inverse: false })}
            />
            <Dessin
              nom={tr(sens)}
              picto={vue.inverse == (vue.tri == "nom") ? "descend" : "monte"}
              onClick={() => setVue({ ...vue, inverse: !vue.inverse })}
            />
          </div>
          <span className="lab">{tr("Montrer")}</span>
          <div className="chips">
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
      <div className="g panel haut-du-budget">
        {!debute && (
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
        )}
        {mode == "dep" ? (
          <div className="ou-j-en-suis">
            <Piece
              nom="Budget"
              parts={parts.map(x => ({
                ...{ cle: x.nom, nom: x.titre, couleur: x.couleur, max: x.max },
                pris: tire(x.nom, x.pris),
              }))}
              choisie={regardee ? une : null}
              choisir={basculer}
              {...{ pris, vivre, reste }}
              sinon={
                <Camembert
                  parts={parts.map(x => ({
                    ...{ cle: x.nom, nom: x.titre, couleur: x.couleur },
                    valeur: tire(x.nom, x.pris),
                  }))}
                  choisie={regardee ? une : null}
                  choisir={basculer}
                  titre={regardee ? part(regardee.pris, pris) : part(pris, vivre)}
                  texte={regardee ? regardee.titre : tr("dépensé")}
                  valeur={regardee ? rond(regardee.pris) : ""}
                />
              }
            />
            <div>
              <b className={reste < 0 ? "de-trop" : ""}>{rond(Math.abs(reste))}</b>
              <small>{tr(reste < 0 ? "de trop" : "restent pour vivre")}</small>
              <p>
                <small>{tr(total ? "J'ai" : "Prévu")}</small>
                <span>{rond(total || prevu)}</span>
              </p>
              {total > 0 && (
                <p>
                  <small>{tr("Charges fixes")}</small>
                  <span>{"− " + rond(fixe)}</span>
                </p>
              )}
              <p>
                <small>{tr("Dépensé")}</small>
                <span>{"− " + rond(pris)}</span>
              </p>
            </div>
          </div>
        ) : (
          <>
            <button
              type="button"
              className="ligne-du-total"
              aria-expanded={totalOuvert}
              onClick={() => setTotalOuvert(!totalOuvert)}
            >
              <span>{tr("Ce que j'ai")}</span>
              <b>{total ? rond(total) : "? €"}</b>
              <Picto nom="ecrire" />
            </button>
            {totalOuvert && (
              <div className="regler-le-total" style={teinte(COULEUR)}>
                <CurseurRond
                  nom={tr("Ce que j'ai")}
                  valeur={recu}
                  max={Math.max(3_000, Math.ceil((recu * 1.3) / 100) * 100)}
                  pas={10}
                  plancher={somme(ops.filter(o => o.g))}
                  bouger={n => setGlisse(n == null ? null : { nom: "total", n })}
                  valider={n => reglerLAvoir(mois, n)}
                />
                <Saisie
                  inputMode="decimal"
                  valeur={recu || ""}
                  saisir={x => reglerLAvoir(mois, Math.abs(lireMontant(x) ?? 0))}
                  placeholder="1500 €"
                  aria-label={tr("Le montant exact")}
                />
                <small>{tr("Le même chaque mois, jusqu'à ce que tu le changes.")}</small>
              </div>
            )}
            <div className="pile" aria-hidden="true">
              <i className="fixe" style={{ width: large(fixe) }} />
              {parts
                .filter(x => x.max || glisse?.nom == x.nom)
                .map(x => (
                  <i
                    key={x.nom}
                    style={teinte(x.couleur, {
                      width: large(tire(x.nom, x.max)),
                    })}
                  />
                ))}
            </div>
            <div className="bouts">
              <small>
                {frEn(`${rond(fixe)} fixes, ${rond(reparti)} prévus`, `${rond(fixe)} fixed, ${rond(reparti)} planned`)}
              </small>
              {total > 0 && (
                <span className={libre < 0 ? "de-trop" : ""}>
                  {rond(Math.abs(libre)) + " " + tr(libre < 0 ? "de trop" : "à répartir")}
                </span>
              )}
            </div>
          </>
        )}
      </div>
      <div className="g panel lignes charges" style={teinte(FIXE)}>
        <button
          type="button"
          className="ligne-du-total"
          aria-expanded={ouvertes}
          onClick={() => setChargesOuvertes(!ouvertes)}
        >
          <span>
            {tr("Charges fixes")}
            <small>{tr("Reviennent seules chaque mois")}</small>
          </span>
          <b>{enEuros(fixe)}</b>
          <u>{ouvertes ? "−" : "+"}</u>
        </button>
        {ouvertes &&
          charges.map(o => (
            <button key={o.id} type="button" onClick={() => setVolet({ charge: o })}>
              <i>
                <Picto nom={pictoDeCharge(o.x)} />
              </i>
              <span>
                {o.x}
                <small>{(o.j <= aujourdhui() ? tr("passé le ") : tr("prévu le ")) + jourEtMois(o.j)}</small>
              </span>
              <span className="montant">{enEuros(o.n)}</span>
            </button>
          ))}
        {ouvertes && (
          <div>
            <Bouton classe="chip" onClick={() => setVolet({ charge: null })}>
              {tr("+ Une charge fixe")}
            </Bouton>
          </div>
        )}
      </div>
      {mode == "dep" && (
        <Bouton
          classe="btn wide"
          onClick={() =>
            setVolet({
              op: {
                ...{ id: nouvelIdentifiant(), x: "", n: 0, c: une || noms[0] },
                j: mois == ceMois ? aujourdhui() : mois + "-01",
              },
            })
          }
        >
          {tr("Noter une dépense ou une rentrée")}
        </Bouton>
      )}
      <div className="g panel enveloppes">
        <h3>{tr(mode == "dep" ? "Mes dépenses" : "Dépenses prévues")}</h3>
        {parts
          .filter(x => mode == "dep" || x.nom)
          .filter(x => !estCachee(x))
          .map(x =>
            estRepliee(x) ? (
              <button
                key={mode + mois + x.nom}
                type="button"
                className="repliee"
                style={teinte(x.couleur)}
                aria-expanded={false}
                onClick={() => setDepliee(x.nom)}
              >
                <Picto nom={x.ico} />
                <span>{x.titre}</span>
                {mode == "dep" ? <b>{enEuros(x.pris)}</b> : <small>{tr("sans montant")}</small>}
              </button>
            ) : x.nom ? (
              <CurseurDEnveloppe
                key={mode + mois + x.nom}
                {...x}
                mode={mode}
                vivre={vivre}
                valeur={tire(x.nom, mode == "dep" ? x.pris : x.max)}
                bouger={n => setGlisse(n == null ? null : { nom: x.nom, n })}
                valider={n => (mode == "dep" ? regler(x.nom, mois, n) : reglerLObjectif(enveloppes, x.nom, n))}
              />
            ) : (
              <div key="" style={teinte(x.couleur)}>
                <span>
                  <Picto nom={x.ico} />
                  <span>{x.titre}</span>
                  <b>{enEuros(x.pris)}</b>
                </span>
              </div>
            ),
          )}
        {cachees > 0 && (
          <Bouton classe="chip" onClick={() => setToutesVues(true)}>
            {cachees > 1 ? frEn(`Voir les ${cachees} autres`, `Show ${cachees} more`) : tr("Voir la dernière")}
          </Bouton>
        )}
        <p>
          <small>
            {tr(
              mode == "dep"
                ? "Le trait, c'est ton objectif. Glisse le rond à la louche, ou note chaque dépense : les deux marchent ensemble."
                : debute
                  ? "Glisse un rond pour commencer. Le crayon, en haut, change les noms."
                  : "Ce que tu bouges ici devient l'objectif de « Je dépense ».",
            )}
          </small>
        </p>
      </div>
      {mode == "dep" && ops.length > 0 && (
        <div className="g panel lignes">
          <h3>
            {regardee?.titre ?? tr("Les opérations")} <small>{tr(sens).toLowerCase()}</small>
          </h3>
          {visibles.map(o => {
            const x = partDe(o);
            return (
              <button key={o.id} type="button" onClick={() => setVolet({ op: o })}>
                <i style={teinte(o.g ? "#2a9d8f" : (x?.couleur ?? COULEUR))}>
                  <Picto nom={o.g ? "monte" : (x?.ico ?? "argent")} />
                </i>
                <span>
                  {o.l ? tr(o.x) : o.x}
                  <small>
                    {o.l ? x?.titre : [jourEtMois(o.j), o.fixe && tr("tous les mois")].filter(Boolean).join(" · ")}
                  </small>
                </span>
                <span className={"montant" + (o.g ? " plus" : "")}>{(o.g ? "+ " : "") + enEuros(o.n)}</span>
              </button>
            );
          })}
          {!visibles.length && <p>{tr("Rien avec ces filtres.")}</p>}
        </div>
      )}
      {volet && (
        <Volet fermer={fermer} style={teinte(COULEUR)}>
          {volet == "env" ? (
            <>
              <h3>{tr("Mes enveloppes")}</h3>
              <Enveloppes depart={enveloppes} fermer={fermer} />
            </>
          ) : volet == "releve" ? (
            <>
              <h3>{tr("Mon relevé de banque")}</h3>
              <p>
                <small>
                  {tr(
                    "En option. Télécharge le fichier CSV sur le site de ta banque : l'app le lit ici, et rien ne quitte ton téléphone.",
                  )}
                </small>
              </p>
              {lecture != null && (
                <>
                  <Avancee part={lecture} />
                  <p role="status">{tr("Je lis ton fichier…")}</p>
                </>
              )}
              <Message>{message && tr(message)}</Message>
              <MesReleves />
              <div className="chips fin">
                <label className="btn">
                  <input
                    type="file"
                    accept=".csv,text/csv"
                    hidden
                    aria-label={tr("Choisir mon relevé")}
                    onChange={importer}
                  />
                  {tr("Choisir mon relevé")}
                </label>
                {/* id="back" : c'est ce bouton qu'Android touche quand on fait Retour. */}
                <Bouton id="back" onClick={fermer}>
                  {tr("Fermer")}
                </Bouton>
              </div>
            </>
          ) : "op" in volet ? (
            <UneOperation depart={volet.op} noms={noms} fermer={fermer} />
          ) : (
            <UneCharge depart={volet.charge} mois={mois} fermer={fermer} />
          )}
        </Volet>
      )}
    </>
  );
}

export const resteDuMois = (p: Planner, mois: string) => bilanDu(p, mois).reste;
