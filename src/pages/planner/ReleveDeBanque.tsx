import { useEffect, useMemo, useState } from "react";
import { Bouton, Choix, teinte } from "../../composants/Base";
import { Picto } from "../../composants/Picto";
import { Saisie } from "../../composants/Saisie";
import { Volet } from "../../composants/Volet";
import { NEUTRE } from "../../donnees/categories";
import { ajouterLeReleve, dejaAuCarnet, lignesDuReleve, retirerLeReleve, somme, type Tri } from "../../outils/budget";
import { nomDuDomaine } from "../../outils/carnet";
import { jourEtMois, nomDuMois } from "../../outils/dates";
import { proposerDesCategories, servir } from "../../outils/ia";
import { useJournal, type Depense } from "../../outils/journal";
import { enPhrase, frEn, tr } from "../../outils/langue";
import { categoriesDe, commercant, lireMontant, nomDuCommercant, type Releve } from "../../outils/releve";
import { enEuros } from "./Budget";
import { EnTeteDePartie } from "./Planner";

const operations = (n: number) => frEn(`${n} opération${n > 1 ? "s" : ""}`, `${n} transaction${n > 1 ? "s" : ""}`);

const chez = (n: number) => frEn(`, chez ${n} commerçant${n > 1 ? "s" : ""}`, `, from ${n} shop${n > 1 ? "s" : ""}`);

/** Les opérations d'un même commerçant. */
interface Groupe {
  cle: string;
  nom: string;
  ops: Depense[];
  total: number;
  jour: string;
}
function enGroupes(lignes: Depense[], tri: Tri, inverse: boolean): Groupe[] {
  const tas = new Map<string, Depense[]>();
  for (const o of lignes) {
    const cle = (o.g ? "+" : "") + (commercant(o.x) || o.x);
    tas.set(cle, [...(tas.get(cle) ?? []), o]);
  }
  const comparer = {
    nom: (a: Groupe, b: Groupe) => a.nom.localeCompare(b.nom),
    montant: (a: Groupe, b: Groupe) => b.total - a.total,
    date: (a: Groupe, b: Groupe) => (a.jour < b.jour ? 1 : a.jour > b.jour ? -1 : 0),
  }[tri];
  return [...tas]
    .map(([cle, ops]) => ({
      ...{ cle, ops, total: somme(ops), nom: nomDuCommercant(ops.map(o => o.x)) },
      jour: ops.reduce((j, o) => (o.j > j ? o.j : j), ""),
    }))
    .sort((a, b) => comparer(a, b) * (inverse ? -1 : 1));
}
const simple = (x: string) => x.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
/** Un nom, une catégorie, ou un montant : « 12 » trouve 12,40, « 12,40 » le trouve lui seul. */
function correspond(o: Depense, cherche: string) {
  const mots = simple(cherche.trim()),
    montant = /^[\d\s.,]+€?$/.test(mots) ? mots.replace(/[\s€]/g, "").replace(".", ",") : "";
  return montant
    ? o.n.toFixed(2).replace(".", ",").startsWith(montant) || lireMontant(montant) == o.n
    : simple(o.x + " " + o.c).includes(mots);
}

const lesCategories = (g: Groupe) => [...new Set(g.ops.map(o => o.c).filter(Boolean))].map(c => tr(c)).join(", ");

type Filtre = "propose" | "ranger" | "rangees" | "tout" | "rentrees" | "categorie";
const estARanger = (o: Depense) => !o.g && !o.c;

/** Un relevé, avant d'entrer dans le budget : ce qui a été lu, le rangement, la vérification. Retour remonte d'une étape. */
export function ReleveDeBanque({
  releve,
  fermer,
  fini,
}: {
  releve: Releve;
  fermer: () => void;
  fini: (mois: string) => void;
}) {
  const p = useJournal().plan ?? {},
    [etape, setEtape] = useState<"lu" | "ranger" | "verifier">("lu"),
    /** Ce qui ressemble à une visite du carnet de santé, et ce qu'on en a dit : la même, tant qu'on ne dit pas le contraire. */
    [carnet] = useState(() => dejaAuCarnet(releve.lignes, p.soins)),
    [autres, setAutres] = useState<string[]>([]),
    [lignes, setLignes] = useState(() => releve.lignes.filter(o => !carnet.has(o.id))),
    /** Ce que la personne a décidé elle-même : c'est cela que l'app retient. */
    [regles, setRegles] = useState<Record<string, string>>({}),
    [miennes, setMiennes] = useState<string[]>([]),
    [filtre, setFiltre] = useState<Filtre>("ranger"),
    [categorie, setCategorie] = useState(""),
    categories = [...categoriesDe(p.env), ...miennes.map(nom => ({ nom, ico: "etoile" }))],
    icoDe = (c: string) => (c == NEUTRE ? "echange" : (categories.find(x => x.nom == c)?.ico ?? "argent")),
    aRanger = lignes.filter(estARanger),
    /** Ce que l'IA du téléphone a proposé, et si elle cherche encore. À relire : rien n'est sûr. */
    [proposees, setProposees] = useState<Set<string>>(new Set()),
    /** Celles qu'elle avait proposées au départ, et ce que la personne a rangé elle-même : elles restent dans leur colonne, cochées. */
    [parIa, setParIa] = useState<Set<string>>(new Set()),
    [aLaMain, setALaMain] = useState<Set<string>>(new Set()),
    [cherche, setCherche] = useState(() => servir() && releve.lignes.some(estARanger)),
    aRelire = lignes.filter(o => proposees.has(o.id)),
    jours = releve.lignes.map(o => o.j).sort(),
    ouvrirLa = (f: Filtre, c = "") => {
      setFiltre(f);
      setCategorie(c);
      setEtape("ranger");
      scrollTo(0, 0);
    };

  useEffect(() => {
    if (!cherche) return;
    let parti = false;
    const groupes = enGroupes(releve.lignes.filter(estARanger), "montant", false),
      noms = categoriesDe(p.env).map(c => c.nom);
    void proposerDesCategories([...new Set(groupes.map(g => g.nom))], noms).then(trouvees => {
      if (parti) return;
      const pour = new Map(groupes.flatMap(g => g.ops.map(o => [o.id, trouvees.get(g.nom) ?? ""])));
      // Ce que la personne a rangé en attendant l'emporte.
      setLignes(l => l.map(o => (estARanger(o) && pour.get(o.id) ? { ...o, c: pour.get(o.id)! } : o)));
      const vues = new Set([...pour].filter(([, c]) => c).map(([id]) => id));
      setProposees(vues);
      setParIa(vues);
      setCherche(false);
    });
    return () => void (parti = true);
    // Une seule fois, à l'arrivée du relevé.
    // eslint-disable-next-line
  }, []);

  /** Range ces opérations. Sans catégorie donnée, chacune garde la sienne : la proposition est bonne. */
  const ranger = (ids: Set<string>, voulue?: string) => {
    const vises = lignes.filter(o => ids.has(o.id) && (!o.g || (voulue ?? o.c) == NEUTRE)),
      siens = new Set(vises.map(o => o.id));
    setLignes(lignes.map(o => (siens.has(o.id) ? { ...o, c: voulue ?? o.c } : o)));
    const appris = vises.map(o => [commercant(o.x), voulue ?? o.c]).filter(([qui]) => qui);
    setRegles({ ...regles, ...Object.fromEntries(appris) });
    setProposees(new Set([...proposees].filter(id => !ids.has(id))));
    setALaMain(new Set([...aLaMain, ...siens]));
    if (voulue && voulue != NEUTRE && !categories.some(x => x.nom == voulue)) setMiennes([...miennes, voulue]);
  };

  if (etape == "ranger")
    return (
      <Ranger
        {...{ lignes, filtre, categorie, categories, ranger, proposees, parIa, aLaMain }}
        filtrer={f => {
          setFiltre(f);
          setCategorie("");
        }}
        ignorer={ids => setLignes(lignes.filter(o => !ids.has(o.id)))}
        retour={() => {
          setEtape("lu");
          scrollTo(0, 0);
        }}
        suite={() => {
          setEtape("verifier");
          scrollTo(0, 0);
        }}
      />
    );

  if (etape == "verifier") {
    const parts = [...new Set(lignes.filter(o => !o.g && o.c && o.c != NEUTRE).map(o => o.c))]
        .map(c => ({ c, ops: lignes.filter(o => !o.g && o.c == c) }))
        .sort((a, b) => somme(b.ops) - somme(a.ops)),
      neutres = lignes.filter(o => o.c == NEUTRE),
      rentrees = lignes.filter(o => o.g && !o.c),
      ligne = (nom: string, ico: string, ops: Depense[], montant: string, ouvrir: () => void) =>
        ops.length > 0 && (
          <button key={nom} type="button" onClick={ouvrir}>
            <i>
              <Picto nom={ico} />
            </i>
            <span>
              {nom}
              <small>{operations(ops.length)}</small>
            </span>
            <span className="montant">{montant}</span>
          </button>
        );
    return (
      <>
        <EnTeteDePartie titre="Vérifier" retour={() => ouvrirLa(aRanger.length ? "ranger" : "tout")} />
        <div className="g panel lignes">
          <h3>{operations(lignes.length)}</h3>
          <small>{tr("Touche une ligne pour la corriger. Rien n'entre dans ton budget avant « Valider ».")}</small>
          {parts.map(({ c, ops }) => ligne(c, icoDe(c), ops, enEuros(somme(ops)), () => ouvrirLa("categorie", c)))}
          {ligne(tr("Sans catégorie"), "argent", aRanger, enEuros(somme(aRanger)), () => ouvrirLa("ranger"))}
          {ligne(tr("Argent reçu"), "monte", rentrees, "+ " + enEuros(somme(rentrees)), () => ouvrirLa("rentrees"))}
          {ligne(tr(NEUTRE), "echange", neutres, tr("non compté"), () => ouvrirLa("categorie", NEUTRE))}
        </div>
        <Bouton
          classe="btn wide"
          disabled={!lignes.length}
          onClick={() => {
            const env = p.env ?? [],
              utiles = new Set(lignes.filter(o => !o.g).map(o => o.c));
            ajouterLeReleve(
              lignes,
              Object.fromEntries(Object.entries(regles).filter(([, c]) => c)),
              categories
                .filter(c => utiles.has(c.nom) && !env.some(e => e.nom == c.nom))
                .map(({ nom, ico }) => ({ nom, ico, max: 0 })),
            );
            fini(jours.at(-1)!.slice(0, 7));
          }}
        >
          {tr("Valider")}
        </Bouton>
      </>
    );
  }

  const faites = lignes.length - aRanger.length;
  return (
    <>
      <EnTeteDePartie titre="Mon relevé" retour={fermer} />
      <div className="g panel releve-lu">
        <h3>{tr("Fichier bien lu")}</h3>
        <Avancee part={1} />
        {(
          [
            ["Opérations trouvées", lignes.length + releve.deja],
            ["Période", jourEtMois(jours[0]) + " → " + jourEtMois(jours.at(-1)!)],
            ["Déjà dans ton budget", releve.deja && releve.deja + tr(", laissées de côté")],
            ["Rangées toutes seules", faites - aRelire.length],
            ["Proposées par Shin", aRelire.length],
            ["À ranger", aRanger.length ? aRanger.length + chez(enGroupes(aRanger, "nom", false).length) : "0"],
          ] as const
        ).map(
          ([nom, valeur]) =>
            valeur !== 0 && (
              <p key={nom} className="fait">
                <span>{tr(nom)}</span>
                <span>{valeur}</span>
              </p>
            ),
        )}
        {cherche && <p role="status">{tr("Shin cherche pour les autres…")}</p>}
        <small>{tr("Rien n'entre dans ton budget avant que tu valides, à la fin.")}</small>
      </div>
      {carnet.size > 0 && (
        <div className="g panel deja-au-carnet" style={teinte("#2a9d8f")}>
          <h3>{tr("Déjà dans ton carnet de santé ?")}</h3>
          <small>{tr("La même dépense ne se compte qu'une fois.")}</small>
          {[...carnet].map(([id, s]) => {
            const o = releve.lignes.find(o => o.id == id)!;
            return (
              <div key={id}>
                <p>
                  <span>
                    {nomDuDomaine(s.d)}
                    <small>{jourEtMois(o.j) + " · " + o.x}</small>
                  </span>
                  <span>{(o.g ? "+ " : "") + enEuros(o.n)}</span>
                </p>
                <Choix
                  options={[
                    [true, tr("C'est la même")],
                    [false, tr("Une autre")],
                  ]}
                  valeur={!autres.includes(id)}
                  choisir={meme => {
                    if (meme != autres.includes(id)) return;
                    setAutres(meme ? autres.filter(x => x != id) : [...autres, id]);
                    setLignes(meme ? lignes.filter(x => x.id != id) : [...lignes, o]);
                  }}
                />
              </div>
            );
          })}
        </div>
      )}
      <Bouton
        classe="btn wide"
        disabled={cherche}
        onClick={() =>
          aRelire.length
            ? ouvrirLa("propose")
            : aRanger.length
              ? ouvrirLa("ranger")
              : (setEtape("verifier"), scrollTo(0, 0))
        }
      >
        {tr(aRelire.length ? "Relire et ranger" : aRanger.length ? "Ranger" : "Vérifier")}
      </Bouton>
    </>
  );
}

/** Une barre qui se remplit. */
export const Avancee = ({ part }: { part: number }) => (
  <div className="avancee" aria-hidden="true">
    <i style={{ width: part * 100 + "%" }} />
  </div>
);

const TRIS: [Tri, string][] = [
  ["nom", "Nom"],
  ["montant", "Montant"],
  ["date", "Date"],
];

function Ranger({
  lignes,
  filtre,
  categorie,
  categories,
  proposees,
  parIa,
  aLaMain,
  filtrer,
  ranger,
  ignorer,
  retour,
  suite,
}: {
  lignes: Depense[];
  filtre: Filtre;
  categorie: string;
  categories: { nom: string; ico: string }[];
  proposees: Set<string>;
  parIa: Set<string>;
  aLaMain: Set<string>;
  filtrer: (f: Filtre) => void;
  ranger: (ids: Set<string>, c?: string) => void;
  ignorer: (ids: Set<string>) => void;
  retour: () => void;
  suite: () => void;
}) {
  const [cherche, setCherche] = useState(""),
    [vue, setVue] = useState({ tri: "nom" as Tri, inverse: false }),
    [coches, setCoches] = useState<Set<string>>(new Set()),
    /** Le commerçant dont on voit chaque opération. */
    [deplie, setDeplie] = useState(""),
    [choisir, setChoisir] = useState(false),
    /** Une ligne déjà rangée, dont on reprend la catégorie. */
    [reprise, setReprise] = useState<Depense[] | null>(null),
    aRanger = lignes.filter(estARanger).length,
    visibles = useMemo(
      () =>
        lignes
          .filter(
            o =>
              ({
                propose: proposees.has(o.id),
                ranger: estARanger(o),
                rangees: false,
                tout: true,
                rentrees: !!o.g,
                categorie: o.c == categorie,
              })[filtre],
          )
          .filter(o => !cherche.trim() || correspond(o, cherche)),
      [lignes, filtre, categorie, cherche, proposees],
    ),
    /** Ce qui a été traité ne disparaît pas : il descend en bas de sa colonne, coché, et se corrige d'un toucher. */
    traitees = useMemo(
      () =>
        enGroupes(
          lignes
            .filter(o =>
              filtre == "rangees"
                ? !!o.c && !proposees.has(o.id)
                : filtre == "propose"
                  ? aLaMain.has(o.id) && parIa.has(o.id)
                  : filtre == "ranger" && aLaMain.has(o.id) && !parIa.has(o.id),
            )
            .filter(o => !cherche.trim() || correspond(o, cherche)),
          vue.tri,
          vue.inverse,
        ),
      [lignes, filtre, cherche, vue, proposees, parIa, aLaMain],
    ),
    groupes = useMemo(() => enGroupes(visibles, vue.tri, vue.inverse), [visibles, vue]),
    // Ce qu'un filtre cache n'est plus coché : on ne range jamais ce qu'on ne voit pas.
    choisies = visibles.filter(o => coches.has(o.id)),
    basculer = (ops: Depense[]) => {
      const tous = ops.every(o => coches.has(o.id)),
        suite = new Set(coches);
      for (const o of ops)
        if (tous) suite.delete(o.id);
        else suite.add(o.id);
      setCoches(suite);
    },
    ids = () => new Set(choisies.map(o => o.id)),
    tout = visibles.length > 0 && choisies.length == visibles.length;
  return (
    <>
      <EnTeteDePartie titre="Ranger" retour={retour} />
      <div className="ranger-le-releve">
        <Avancee part={lignes.length ? 1 - aRanger / lignes.length : 1} />
        <Saisie
          valeur={cherche}
          saisir={setCherche}
          placeholder={tr("Chercher un nom ou un montant")}
          aria-label={tr("Chercher un nom ou un montant")}
        />
        <Choix
          options={[
            ...(parIa.size ? [["propose", tr("Proposées") + " · " + proposees.size] as const] : []),
            ["ranger", tr("À ranger") + " · " + aRanger],
            ["rangees", tr("Rangées") + " · " + lignes.filter(o => o.c && !proposees.has(o.id)).length],
            ["tout", tr("Tout")],
            ["rentrees", tr("Argent reçu")],
            ...(categorie ? [["categorie", tr(categorie)] as const] : []),
          ]}
          valeur={filtre}
          choisir={filtrer}
        />
        <div className="trier-le-releve">
          <small>{tr("Trier par")}</small>
          {TRIS.map(([cle, nom]) => (
            <button
              key={cle}
              type="button"
              aria-pressed={vue.tri == cle}
              onClick={() => setVue({ tri: cle, inverse: vue.tri == cle && !vue.inverse })}
            >
              {tr(nom)}
              {vue.tri == cle && <span aria-hidden="true">{vue.inverse == (cle == "nom") ? " ↓" : " ↑"}</span>}
            </button>
          ))}
          {visibles.length > 0 && (
            <button type="button" onClick={() => setCoches(tout ? new Set() : new Set(visibles.map(o => o.id)))}>
              {tr(tout ? "Tout décocher" : "Tout cocher")}
            </button>
          )}
        </div>
        <div className="g panel a-cocher">
          {groupes.map(g => {
            const combien = g.ops.filter(o => coches.has(o.id)).length,
              cats = lesCategories(g),
              seule = g.ops.length == 1;
            return (
              <div key={g.cle} className={combien ? "on" : ""}>
                <div>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={combien == g.ops.length ? true : combien ? "mixed" : false}
                    onClick={() => basculer(g.ops)}
                  >
                    <i>{combien == g.ops.length ? "✓" : combien ? "−" : ""}</i>
                    <span>
                      {g.nom}
                      <small>
                        {[seule ? jourEtMois(g.jour) : frEn(`${g.ops.length} fois`, `${g.ops.length} times`), cats]
                          .filter(Boolean)
                          .join(" · ")}
                      </small>
                    </span>
                    <span className={"montant" + (g.ops[0].g ? " plus" : "")}>
                      {(g.ops[0].g ? "+ " : "") + enEuros(g.total)}
                    </span>
                  </button>
                  {seule ? (
                    <span className="deplier" />
                  ) : (
                    <button
                      type="button"
                      className="deplier"
                      aria-label={tr("Voir chaque opération : ") + g.nom}
                      aria-expanded={deplie == g.cle}
                      onClick={() => setDeplie(deplie == g.cle ? "" : g.cle)}
                    >
                      {deplie == g.cle ? "−" : "+"}
                    </button>
                  )}
                </div>
                {deplie == g.cle &&
                  g.ops.map(o => (
                    <button
                      key={o.id}
                      type="button"
                      className="une-operation"
                      role="checkbox"
                      aria-checked={coches.has(o.id)}
                      onClick={() => basculer([o])}
                    >
                      <i>{coches.has(o.id) ? "✓" : ""}</i>
                      <span>
                        {o.x}
                        <small>{[jourEtMois(o.j), o.c && tr(o.c)].filter(Boolean).join(" · ")}</small>
                      </span>
                      <span className="montant">{enEuros(o.n)}</span>
                    </button>
                  ))}
              </div>
            );
          })}
          {!groupes.length && filtre != "rangees" && (
            <p>
              {tr(
                (filtre == "ranger" || filtre == "propose") && !cherche.trim()
                  ? "Tout est rangé."
                  : "Rien avec ces filtres.",
              )}
            </p>
          )}
          {filtre == "rangees" && !traitees.length && <p>{tr("Rien avec ces filtres.")}</p>}
          {traitees.map(g => (
            <button
              key={"fait" + g.cle}
              type="button"
              className="traitee"
              aria-label={`${g.nom}, ${lesCategories(g)}. ${tr("Changer la catégorie")}`}
              onClick={() => setReprise(g.ops)}
            >
              <i>✓</i>
              <span>
                {g.nom}
                <small>{lesCategories(g) + (g.ops.some(o => aLaMain.has(o.id)) ? " · " + tr("à la main") : "")}</small>
              </span>
              <span className="montant">{enEuros(g.total)}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="actions-du-releve g">
        {choisies.length ? (
          <>
            <p role="status">
              <span>{operations(choisies.length)}</span>
              <span>{enEuros(somme(choisies))}</span>
            </p>
            <div>
              <Bouton
                onClick={() => {
                  if (filtre == "propose") ranger(ids());
                  else ignorer(ids());
                  setCoches(new Set());
                }}
              >
                {tr(filtre == "propose" ? "C'est bon" : "Ignorer")}
              </Bouton>
              <Bouton classe="btn plein" onClick={() => setChoisir(true)}>
                {tr("Catégorie")}
              </Bouton>
            </div>
          </>
        ) : (
          <Bouton classe="btn plein" onClick={filtre == "propose" && aRanger ? () => filtrer("ranger") : suite}>
            {tr(
              !aRanger ? "Vérifier" : filtre == "propose" ? "C'est bon, ranger le reste" : "Vérifier, même incomplet",
            )}
          </Bouton>
        )}
      </div>
      {(choisir || reprise) && (
        <ChoisirLaCategorie
          choisies={reprise ?? choisies}
          categories={categories}
          fermer={() => {
            setChoisir(false);
            setReprise(null);
          }}
          garder={c => {
            ranger(new Set((reprise ?? choisies).map(o => o.id)), c);
            // Reprendre une ligne ne décoche pas les autres.
            if (!reprise) setCoches(new Set());
            setChoisir(false);
            setReprise(null);
          }}
        />
      )}
    </>
  );
}

/** Une catégorie pour tout ce qui est coché. */
function ChoisirLaCategorie({
  choisies,
  categories,
  fermer,
  garder,
}: {
  choisies: Depense[];
  categories: { nom: string; ico: string }[];
  fermer: () => void;
  garder: (c: string) => void;
}) {
  const [choix, setChoix] = useState(choisies.every(o => o.c == choisies[0].c) ? choisies[0].c : ""),
    [neuve, setNeuve] = useState(""),
    [ecrit, setEcrit] = useState(false),
    // Une rentrée ne se range pas dans une catégorie de dépense.
    queDesRentrees = choisies.every(o => o.g),
    noms = [...new Set(enGroupes(choisies, "nom", false).map(g => g.nom))],
    toutes = [...(queDesRentrees ? [] : categories), { nom: NEUTRE, ico: "echange" }];
  return (
    <Volet fermer={fermer} style={teinte("#c9973f")}>
      <h3>{tr("Quelle catégorie ?")}</h3>
      <small>{noms.slice(0, 3).join(", ") + (noms.length > 3 ? "…" : "")}</small>
      <div className="charges-connues categories">
        {toutes.map(({ nom, ico }) => (
          <Bouton
            key={nom}
            classe=""
            actif={!neuve.trim() && choix == nom}
            onClick={() => {
              setChoix(nom);
              setNeuve("");
              setEcrit(false);
            }}
          >
            <Picto nom={ico} />
            <small>{tr(nom)}</small>
          </Bouton>
        ))}
      </div>
      {!queDesRentrees &&
        (ecrit ? (
          <Saisie
            valeur={neuve}
            saisir={setNeuve}
            autoFocus
            placeholder={tr("Nom de la catégorie")}
            aria-label={tr("Nom de la catégorie")}
          />
        ) : (
          <Bouton classe="chip" onClick={() => setEcrit(true)}>
            {tr("+ Ma catégorie")}
          </Bouton>
        ))}
      {choix == NEUTRE && !neuve.trim() && (
        <p>
          <small>
            {tr("Un virement d'un compte à l'autre : ni dépense, ni rentrée. Il n'entre pas dans le budget.")}
          </small>
        </p>
      )}
      <div className="chips fin">
        <Bouton disabled={!neuve.trim() && !choix} onClick={() => garder(neuve.trim() || choix)}>
          {tr("Ranger ici")}
        </Bouton>
        {/* id="back" : c'est ce bouton qu'Android touche quand on fait Retour. */}
        <Bouton id="back" onClick={fermer}>
          {tr("Fermer")}
        </Bouton>
      </div>
    </Volet>
  );
}

/** Les relevés déjà entrés, à retirer un par un. Ceux d'avant la 3.1 ne se distinguent pas : ils partent ensemble. */
export function MesReleves() {
  const p = useJournal().plan ?? {},
    [sur, setSur] = useState<string | null>(null),
    anciens = lignesDuReleve(p, ""),
    liste = [
      ...(p.releves ?? []).toReversed().map(r => ({
        ...{ id: r.id, n: lignesDuReleve(p, r.id) },
        nom: r.mois.map(m => nomDuMois(m)).join(", "),
        detail: tr("ajouté le ") + jourEtMois(r.le),
      })),
      ...(anciens ? [{ id: "", n: anciens, nom: tr("Relevés d'avant"), detail: tr("ensemble") }] : []),
    ],
    vise = liste.find(r => r.id == sur);
  if (!liste.length) return null;
  return (
    <div className="lignes mes-releves">
      {liste.map(r => (
        <div key={r.id}>
          <span>
            {r.nom}
            <small>{operations(r.n) + ", " + r.detail}</small>
          </span>
          <Bouton classe="chip" aria-label={tr("Retirer : ") + r.nom} onClick={() => setSur(sur == r.id ? null : r.id)}>
            {tr("Retirer")}
          </Bouton>
        </div>
      ))}
      {vise && (
        <div className="retirer" role="alert">
          <span>
            {frEn(`Retirer « ${enPhrase(vise.nom)} » ? `, `Remove “${vise.nom}”? `)}
            <small>
              {tr("Ses opérations quittent ton budget. Ce que tu as noté à la main reste, et tes catégories aussi.")}
            </small>
          </span>
          <div className="chips">
            <Bouton classe="chip" onClick={() => setSur(null)}>
              {tr("Non, garder")}
            </Bouton>
            <Bouton
              classe="chip danger"
              onClick={() => {
                retirerLeReleve(vise.id);
                setSur(null);
              }}
            >
              {tr("Oui, retirer")}
            </Bouton>
          </div>
        </div>
      )}
    </div>
  );
}
