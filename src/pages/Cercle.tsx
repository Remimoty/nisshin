import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { Carte, type Selection } from "../animations/Carte";
import { prioriteDe } from "../animations/plan";
import { Bouton, Choix, Message, teinte } from "../composants/Base";
import { EnTete } from "../composants/EnTete";
import { ChoixDePicto, Picto } from "../composants/Picto";
import { Propositions } from "../composants/Propositions";
import { finirAvecEntree, Saisie } from "../composants/Saisie";
import { Volet } from "../composants/Volet";
import { modifier, useJournal, type Journal, type Personne } from "../outils/journal";
import { enfantDe, genreDe, MOI, oterDuCercle, renommerDansLArbre } from "../outils/famille";
import { BarreDeChoix } from "../composants/BarreDeChoix";
import { Ages } from "./cercle/Ages";
import { Arbre } from "./cercle/Arbre";
import { Liens } from "./cercle/Liens";
import { Relier } from "./cercle/Relier";
import { VoirPersonne } from "./cercle/VoirPersonne";
import { frEn, tr } from "../outils/langue";
import { COULEURS_DES_LIENS, initiales, lienDe, LIENS, nomDuLien } from "../outils/liens";
import { useGarde } from "../outils/magasin";
import { allerVoir, CERCLE, MES_PROCHES } from "../outils/navigation";
import { direLAnniversaire, ecrireNaissance, lireNaissance, prochainAnniversaire } from "../outils/anniversaires";
import { rappelsPossibles } from "../outils/rappels";
import { memeNom } from "../outils/recit";
import { enVignette } from "../outils/vignette";
import { Piece, useUnivers } from "../univers";
import { useProches } from "../univers/vues";
import { Bascule, Segment } from "./reglages/Menu";

const COULEUR = "#d0607e";
const RIEN: Selection = { personne: null, lien: null, ajout: null };

/** Les gens qui comptent : une carte qui tient dans l'écran, et la fiche de chacun par-dessus. */
export function Cercle() {
  const { people = [], moi } = useJournal(),
    [selection, setSelection] = useGarde("cercle", RIEN),
    changer = (partie: Partial<Selection>) => setSelection({ ...selection, ...partie });
  // La personne ou le groupe choisi a pu disparaître, par exemple après une restauration.
  const personne = people.find(p => p.name == selection.personne),
    cestMoi = selection.personne == MOI,
    lien = people.some(p => lienDe(p) == selection.lien) ? selection.lien : null,
    fermer = () => changer({ personne: null, ajout: null }),
    ouverte = !!(selection.ajout || personne || cestMoi),
    // La dernière personne mise à la corbeille, le temps de pouvoir changer d'avis.
    [jetee, setJetee] = useState<{ dit: string; gens?: Personne[]; moi?: Journal["moi"] } | null>(null),
    [vue, setVue] = useGarde<"carte" | "arbre" | "ages">("vue du cercle", "carte"),
    [choisies, setChoisies] = useState<Set<string>>(),
    /** Une bulle vient d'être lâchée sur une autre. */
    [duo, setDuo] = useState<[string, string] | null>(null);
  useEffect(() => {
    if (!jetee) return;
    const minuterie = setTimeout(() => setJetee(null), 6000);
    return () => clearTimeout(minuterie);
  }, [jetee]);
  /** Un instantané d'avant, liens compris : annuler remet tout. */
  const retenir = (dit: string) => {
    setJetee({ dit, gens: people, moi });
    setChoisies(undefined);
  };
  const agir = (dit: string, recette: (j: Journal) => void) => {
    retenir(dit);
    modifier(recette);
  };
  const jeter = ({ name }: Personne) =>
    agir(name + frEn(" n'est plus dans ton cercle.", " has left your circle."), j => oterDuCercle(j, [name]));
  const enfanter = (enfant: string, parents: string[]) => {
    const [a, b] = parents.map(x => (x == MOI ? frEn("toi", "you") : x));
    retenir(frEn(`${enfant} : l'enfant de ${a} et ${b}.`, `${enfant}: child of ${a} and ${b}.`));
    enfantDe(enfant, parents);
  };
  const annuler = () => {
    modifier(j => {
      j.people = jetee!.gens;
      j.moi = jetee!.moi;
    });
    setJetee(null);
  };
  const noms = [...(choisies ?? [])],
    n = noms.length,
    choisir = (voulus: string[] | null) => {
      if (!voulus) return setChoisies(undefined);
      const suite = new Set(choisies),
        tous = voulus.every(x => suite.has(x));
      for (const x of voulus)
        if (tous) suite.delete(x);
        else suite.add(x);
      setChoisies(suite);
    },
    visibles = people.filter(p => !p.cache);
  return (
    <>
      {/* Fiche ouverte, le bouton Retour la referme d'abord. */}
      <EnTete
        page={CERCLE}
        titre={choisies ? frEn(`Choix : ${n}`, `Selected: ${n}`) : CERCLE}
        retour={duo ? () => setDuo(null) : ouverte ? fermer : choisies ? () => setChoisies(undefined) : undefined}
      />
      {people.length > 0 && !choisies && (
        <Segment
          options={[
            ["carte", "Carte"],
            ["arbre", "Arbre"],
            ["ages", "Âges"],
          ]}
          valeur={vue}
          choisir={setVue}
        />
      )}
      <div className={"g panel hud" + (vue == "ages" && people.length ? " qui-defile" : "")} style={teinte(COULEUR)}>
        {vue == "arbre" && people.length > 0 ? (
          <Arbre
            ouvrir={personne => changer({ personne, ajout: null })}
            ajouter={() => changer({ ajout: { rel: "Famille proche" }, personne: null })}
            relier={(a, b) => setDuo([a, b])}
            enfanter={enfanter}
          />
        ) : vue == "ages" && people.length > 0 ? (
          <Ages ouvrir={personne => changer({ personne, ajout: null })} />
        ) : (
          <CarteDuCercle
            changer={changer}
            choisir={choisir}
            enChoix={!!choisies}
            sinon={
              <Carte
                personnes={visibles}
                selection={{ ...selection, lien }}
                {...{ changer, jeter, choisies, choisir }}
                relier={(a, b) => setDuo([a, b])}
                enfanter={enfanter}
              />
            }
          />
        )}
        {jetee && (
          <div className="annuler" role="status">
            <span>{jetee.dit}</span>
            <Bouton classe="chip" onClick={annuler}>
              {tr("Annuler")}
            </Bouton>
          </div>
        )}
      </div>
      {choisies && (
        <BarreDeChoix>
          <p>{noms.slice(0, 6).join(", ") + (n > 6 ? "…" : "") || tr("Touche des bulles, ou un groupe entier.")}</p>
          <div>
            <Bouton
              disabled={!n}
              onClick={() =>
                agir(
                  frEn(
                    n > 1 ? `${n} personnes hors de la carte.` : "1 personne hors de la carte.",
                    `${n} off the map.`,
                  ),
                  j => {
                    for (const p of j.people!) if (choisies.has(p.name)) p.cache = true;
                  },
                )
              }
            >
              {tr("Cacher")}
            </Bouton>
            <Bouton
              classe="btn danger"
              disabled={!n}
              onClick={() =>
                agir(frEn(n > 1 ? `${n} personnes supprimées.` : "1 personne supprimée.", `${n} deleted.`), j =>
                  oterDuCercle(j, noms),
                )
              }
            >
              {tr("Supprimer")}
            </Bouton>
            <Bouton onClick={() => setChoisies(undefined)}>{tr("Annuler")}</Bouton>
          </div>
          <small>{tr("Cacher garde la fiche, l'anniversaire et la place dans l'arbre.")}</small>
        </BarreDeChoix>
      )}
      {duo && (
        <Volet fermer={() => setDuo(null)} style={teinte(COULEUR)}>
          <Relier a={duo[0]} b={duo[1]} avant={retenir} fermer={() => setDuo(null)} />
        </Volet>
      )}
      {ouverte && !duo && (
        <Volet
          fermer={fermer}
          style={teinte(
            COULEURS_DES_LIENS[(selection.ajout ? selection.ajout.rel : personne && lienDe(personne)) ?? ""] ?? COULEUR,
          )}
        >
          {selection.ajout ? (
            <Ajout ajout={selection.ajout} changer={changer} />
          ) : cestMoi ? (
            <>
              <h3>{frEn("Moi", "Me")}</h3>
              <Liens id={MOI} />
              <span className="lab">{tr("On dit de moi")}</span>
              <Choix
                options={[
                  ["f", tr("Elle")],
                  ["h", tr("Il")],
                ]}
                valeur={moi?.g}
                choisir={g => modifier(j => void ((j.moi ??= {}).g = g))}
              />
              <div className="chips fin">
                <Bouton onClick={fermer}>{frEn("Valider", "Done")}</Bouton>
              </div>
            </>
          ) : (
            <FicheDePersonne key={personne!.name} personne={personne!} lien={lien} changer={changer} />
          )}
        </Volet>
      )}
    </>
  );
}

/** En dessous, le Cercle se remplit encore : on propose de présenter tout le monde d'un coup. */
export const PEU_DE_MONDE = 5;
export const Presenter = () => (
  <Bouton classe="chip" onClick={() => allerVoir(MES_PROCHES)}>
    {tr("Présenter mes proches")}
  </Bouton>
);

/** Dans un univers, sa façon à lui de montrer mes proches ; et toujours de quoi en ajouter un. */
function CarteDuCercle({
  changer,
  choisir,
  enChoix,
  sinon,
}: {
  changer: Changer;
  choisir: (noms: string[]) => void;
  /** On choisit sur la carte habituelle : chaque univers n'a pas à savoir le faire. */
  enChoix: boolean;
  sinon: ReactNode;
}) {
  const vus = useProches(p => changer({ personne: p.name, ajout: null }));
  if (!useUnivers() || enChoix) return sinon;
  return (
    <>
      {vus.proches.length > 0 ? (
        <Piece nom="Cercle" {...vus} sinon={sinon} />
      ) : (
        <p>{tr("Personne encore. Commence par quelqu'un qui compte.")}</p>
      )}
      <div className="chips fin">
        <Bouton classe="chip" onClick={() => changer({ ajout: {}, personne: null })}>
          {tr("+ Ajouter quelqu’un")}
        </Bouton>
        {vus.proches.length < PEU_DE_MONDE && <Presenter />}
        {vus.proches.length > 1 && (
          <Bouton classe="chip" onClick={() => choisir([])}>
            {tr("Choisir")}
          </Bouton>
        )}
      </div>
    </>
  );
}

function ChoixDuLien({ lien, choisir }: { lien: string | null; choisir: (lien: string) => void }) {
  return (
    <>
      <label className="lab">{tr("Lien avec moi")}</label>
      <div className="chips">
        {LIENS.map(l => (
          <Bouton
            key={l}
            classe="chip"
            actif={lien == l}
            style={teinte(COULEURS_DES_LIENS[l])}
            onClick={() => choisir(l)}
          >
            {nomDuLien(l)}
          </Bouton>
        ))}
      </div>
    </>
  );
}

type Changer = (partie: Partial<Selection>) => void;

function Ajout({ ajout, changer }: { ajout: Partial<Personne>; changer: Changer }) {
  const { people = [] } = useJournal(),
    [message, setMessage] = useState(""),
    [plus, setPlus] = useState(false),
    ecrire = (partie: Partial<Personne>) => {
      setMessage("");
      changer({ ajout: { ...ajout, ...partie } });
    };
  const ajouter = () => {
    const name = ajout.name?.trim();
    if (!name) return setMessage("Écris un prénom.");
    if (!ajout.rel) return setMessage("Choisis un lien.");
    if (people.some(p => memeNom(p.name, name)))
      return setMessage("Ce prénom est déjà dans ton cercle. Si c'est quelqu'un d'autre, ajoute son nom : Marie Roux.");
    modifier(j => void (j.people ??= []).push({ ...ajout, name }));
    changer({ ajout: null });
  };
  return (
    <>
      <h3>{tr("Ajouter quelqu’un")}</h3>
      {people.length >= PEU_DE_MONDE && (
        <div className="chips">
          <Presenter />
        </div>
      )}
      <Saisie
        autoFocus
        valeur={ajout.name}
        saisir={name => ecrire({ name })}
        placeholder={tr("Prénom ou surnom")}
        aria-label={tr("Prénom ou surnom")}
      />
      <ChoixDuLien lien={ajout.rel ?? null} choisir={rel => ecrire({ rel })} />
      {plus && (
        <>
          <Portrait personne={{ ...ajout, name: ajout.name ?? "" }} ecrire={ecrire} />
          <Priorite personne={ajout} ecrire={ecrire} />
          <Details personne={ajout} ecrire={ecrire} />
        </>
      )}
      <Message>{tr(message)}</Message>
      <div className="chips fin">
        <Bouton onClick={ajouter}>{tr("Ajouter")}</Bouton>
        <Bouton onClick={() => setPlus(!plus)}>{tr(plus ? "Moins d’infos" : "Plus d’infos")}</Bouton>
        <Bouton onClick={() => changer({ ajout: null })}>{tr("Annuler")}</Bouton>
      </div>
    </>
  );
}

type Ecrire = (partie: Partial<Personne>) => void;

const Priorite = ({ personne, ecrire }: { personne: Partial<Personne>; ecrire: Ecrire }) => (
  <>
    <label className="lab">{tr("Place dans mon cercle")}</label>
    <Choix
      options={[
        [1, tr("Petite")],
        [2, tr("Normale")],
        [3, tr("Grande")],
      ]}
      valeur={prioriteDe(personne)}
      choisir={prio => ecrire({ prio })}
    />
  </>
);

/** Le jour et le mois disent l'anniversaire, l'année l'âge. L'année seule suffit pour l'arbre. */
function Naissance({ personne, ecrire }: { personne: Partial<Personne>; ecrire: Ecrire }) {
  const [frappe, setFrappe] = useState(() => ({
      ...lireNaissance(personne.anniv),
      ...(!personne.anniv && { annee: personne.ne }),
    })),
    complete = !!frappe.jour && !!frappe.mois,
    naissance = ecrireNaissance(frappe),
    prochain = naissance ? prochainAnniversaire(naissance) : null,
    taper = (partie: Partial<typeof frappe>) => {
      const nouvelle = { ...frappe, ...partie };
      setFrappe(nouvelle);
      const anniv = ecrireNaissance(nouvelle),
        { annee } = nouvelle;
      ecrire({ anniv, ne: !anniv && annee && annee > 1700 && annee < 2200 ? annee : undefined });
    };
  return (
    <>
      <label className="lab avec-icone">
        <Picto nom="gateau" /> {tr("Anniversaire")}
      </label>
      <div className="dur">
        {(
          [
            ["jour", "Jour", 31],
            ["mois", "Mois", 12],
            ["annee", "Année", 2100],
          ] as const
        ).map(([cle, nom, max]) => (
          <input
            key={cle}
            type="number"
            inputMode="numeric"
            min={1}
            max={max}
            placeholder={tr(nom)}
            aria-label={tr("Anniversaire") + ", " + tr(nom)}
            {...finirAvecEntree}
            value={frappe[cle] ?? ""}
            onChange={e => taper({ [cle]: +e.target.value || undefined })}
          />
        ))}
      </div>
      <Message>
        {complete &&
          (prochain
            ? "✓ " + direLAnniversaire({ name: "", ...personne, anniv: naissance }, prochain.jour, prochain.dans).trim()
            : tr("Cette date n'existe pas."))}
      </Message>
    </>
  );
}

/** Une année, ou une date entière. Ensuite, plus de rappel ni d'anniversaire à souhaiter. */
function Deces({ personne, ecrire }: { personne: Partial<Personne>; ecrire: Ecrire }) {
  const [ouvert, setOuvert] = useState(!!personne.mort);
  if (!ouvert)
    return (
      <Bouton classe="lien-discret" onClick={() => setOuvert(true)}>
        {tr("Ajouter une date de décès")}
      </Bouton>
    );
  return (
    <>
      <label className="lab">{tr("Décès")}</label>
      <Saisie
        valeur={direLeDeces(personne.mort)}
        saisir={texte => {
          const mort = lireLeDeces(texte);
          if (mort || !texte.trim()) ecrire({ mort: mort || undefined });
        }}
        placeholder={tr("2015, ou 02/03/2015")}
        aria-label={tr("Décès")}
      />
    </>
  );
}
const direLeDeces = (x = "") => x.split("-").reverse().join("/");
function lireLeDeces(texte: string) {
  const lu = /^\s*(?:(\d\d?)[/. ](\d\d?)[/. ])?(\d{4})\s*$/.exec(texte);
  if (!lu) return "";
  const date = lu[1] ? ecrireNaissance({ jour: +lu[1], mois: +lu[2], annee: +lu[3] }) : undefined;
  return lu[1] ? (date?.length == 10 ? date : "") : lu[3];
}

const DEPUIS_QUAND = ["Toujours", "Enfance", "École", "Études", "Travail", "Quelques années", "Peu de temps"],
  RENCONTRE = ["Famille", "École", "Travail", "Sport", "Culture", "Voyage", "Soirée", "Par un proche", "En ligne"],
  MOMENTS = ["Fou rire", "Voyage", "Concert", "Fête", "Grande discussion", "Projet commun", "Coup dur traversé"];

const Details = ({ personne, ecrire }: { personne: Partial<Personne>; ecrire: Ecrire }) => (
  <>
    <Ligne
      nom="Pour moi, c'est"
      aide="Mère, collègue, coach…"
      valeur={personne.role}
      ecrire={role => ecrire({ role: role.trim() || undefined })}
    />
    <Naissance personne={personne} ecrire={ecrire} />
    <span className="lab">{tr("On dit")}</span>
    <Choix
      options={[
        ["f", tr("Elle")],
        ["h", tr("Il")],
      ]}
      valeur={genreDe(personne as Personne)}
      choisir={g => ecrire({ g })}
    />
    {(
      [
        ["nom", "Nom de famille"],
        ["nn", "Nom de naissance"],
        ["lieu", "Lieu de naissance"],
        ["metier", "Métier"],
      ] as const
    ).map(([cle, nom]) => (
      <Ligne key={cle} nom={nom} valeur={personne[cle]} ecrire={x => ecrire({ [cle]: x.trim() || undefined })} />
    ))}
    <Deces personne={personne} ecrire={ecrire} />
    <Propositions
      nom="Depuis quand"
      options={DEPUIS_QUAND}
      valeur={personne.since}
      ecrire={since => ecrire({ since })}
    />
    <Propositions
      nom="Contexte de la rencontre"
      options={RENCONTRE}
      valeur={personne.ctx}
      ecrire={ctx => ecrire({ ctx })}
    />
    <Propositions
      nom="Moments marquants"
      options={MOMENTS}
      plusieurs
      valeur={personne.marks}
      ecrire={marks => ecrire({ marks })}
    />
    {rappelsPossibles && (
      <Bascule
        nom="Peut apparaître dans mes rappels"
        actif={!personne.tait}
        basculer={oui => ecrire({ tait: !oui || undefined })}
      />
    )}
  </>
);

function FicheDePersonne({ personne, lien, changer }: { personne: Personne; lien: string | null; changer: Changer }) {
  const j = useJournal(),
    [plus, setPlus] = useGarde("plus d'infos", false),
    [modifie, setModifie] = useState(false),
    /** Venu pour un lien faux : la fiche s'ouvre dessus. */
    [corrige, setCorrige] = useState(false),
    sesLiens = useRef<HTMLDivElement>(null),
    [aConfirmer, setAConfirmer] = useState(false);
  useEffect(() => {
    if (corrige) sesLiens.current?.scrollIntoView();
  }, [corrige]);
  const ecrire = (partie: Partial<Personne>) =>
    modifier(
      j =>
        void Object.assign(
          j.people!.find(p => p.name == personne.name)!,
          partie,
        ),
    );
  const renommer = (texte: string) => {
    const nom = texte.trim(),
      pris = j.people!.some(p => p.name != personne.name && memeNom(p.name, nom));
    if (!nom || nom == personne.name || pris) return;
    modifier(j => {
      j.people!.find(p => p.name == personne.name)!.name = nom;
      for (const vues of Object.values(j.meet ?? {}))
        for (const vue of vues) if (vue.name == personne.name) vue.name = nom;
      for (const jour of Object.values(j.fois ?? {}))
        for (const f of jour["soc|Interactions"] ?? []) f.avec = f.avec?.map(n => (n == personne.name ? nom : n));
      for (const o of j.lib ?? [])
        for (const vu of Object.values(o.vu ?? {})) vu.avec = vu.avec?.map(n => (n == personne.name ? nom : n));
      renommerDansLArbre(j, personne.name, nom);
    });
    changer({ personne: nom });
  };
  const supprimer = () => {
    if (!aConfirmer) return setAConfirmer(true);
    modifier(j => oterDuCercle(j, [personne.name]));
    changer({ personne: null });
  };
  if (!modifie)
    return (
      <VoirPersonne
        personne={personne}
        ouvrir={id => changer({ personne: id })}
        modifier={() => setModifie(true)}
        corriger={() => {
          setModifie(true);
          setCorrige(true);
        }}
        fermer={() => changer({ personne: null })}
      />
    );
  const famille = lienDe(personne).startsWith("Famille");
  return (
    <>
      <h3>{personne.name}</h3>
      <small>{[personne.role, nomDuLien(lienDe(personne))].filter(Boolean).join(" · ")}</small>
      <Portrait personne={personne} ecrire={ecrire} />
      <Priorite personne={personne} ecrire={ecrire} />
      <ChoixDuLien
        lien={lienDe(personne)}
        choisir={rel => {
          ecrire({ rel });
          // Si la carte ne montre qu'un groupe, elle suit la personne dans le nouveau.
          if (lien) changer({ lien: rel });
        }}
      />
      {(famille || plus || corrige) && (
        <div ref={sesLiens}>
          <Liens id={personne.name} />
        </div>
      )}
      {plus && (
        <>
          <Prenom nom={personne.name} renommer={renommer} />
          <Details personne={personne} ecrire={ecrire} />
        </>
      )}
      <div className="chips fin">
        <Bouton onClick={() => changer({ personne: null })}>{frEn("Valider", "Done")}</Bouton>
        <Bouton onClick={() => setPlus(!plus)}>{tr(plus ? "Moins d’infos" : "Plus d’infos")}</Bouton>
        <Bouton onClick={supprimer}>{tr(aConfirmer ? "Confirmer la suppression" : "Supprimer")}</Bouton>
      </div>
    </>
  );
}

const SYMBOLES =
  "coeur,etoile,couronne,personne,couple,lunettes,bebe,maison,chien,chat,guitare,musique,film,photo,voiture,jeu,ballon,travail,ecole,livres,avion,montagne,trefle,lune".split(
    ",",
  );

/** Une photo ou un petit symbole, à la place des initiales. */
function Portrait({ personne, ecrire }: { personne: Personne; ecrire: Ecrire }) {
  const [ouvert, setOuvert] = useState(false),
    [message, setMessage] = useState("");
  const choisir = async (e: ChangeEvent<HTMLInputElement>) => {
    const fichier = e.target.files?.[0];
    if (!fichier) return;
    try {
      ecrire({ img: await enVignette(fichier, 144, 144), ico: undefined });
      setMessage("");
    } catch {
      setMessage("Cette image ne s'ouvre pas.");
    }
  };
  return (
    <>
      <div className="portrait">
        <span className="rond">
          {personne.img ? (
            <img src={personne.img} alt="" />
          ) : personne.ico ? (
            <Picto nom={personne.ico} />
          ) : (
            initiales(personne.name)
          )}
        </span>
        <label className="btn">
          <input type="file" accept="image/*" hidden onChange={choisir} />
          {tr(personne.img ? "Changer la photo" : "Photo")}
        </label>
        <Bouton onClick={() => setOuvert(!ouvert)}>{tr("Symbole")}</Bouton>
        {(personne.img || personne.ico) && (
          <Bouton onClick={() => ecrire({ img: undefined, ico: undefined })}>{tr("Initiales")}</Bouton>
        )}
      </div>
      <Message>{tr(message)}</Message>
      {ouvert && (
        <ChoixDePicto
          noms={SYMBOLES}
          choisi={personne.ico}
          choisir={ico => {
            ecrire({ ico, img: undefined });
            setOuvert(false);
          }}
        />
      )}
    </>
  );
}

function Ligne({
  nom,
  aide,
  valeur,
  ecrire,
  zone,
}: {
  nom: string;
  aide?: string;
  valeur: string | undefined;
  ecrire: (texte: string) => void;
  zone?: boolean;
}) {
  return (
    <>
      <label className="lab">{tr(nom)}</label>
      <Saisie
        type={zone ? "zone" : "text"}
        aria-label={tr(nom)}
        valeur={valeur}
        saisir={ecrire}
        placeholder={aide && tr(aide)}
      />
    </>
  );
}

/** Le prénom ne change qu'en quittant le champ : il relie la fiche aux rencontres déjà notées. */
const Prenom = ({ nom, renommer }: { nom: string; renommer: (texte: string) => void }) => (
  <>
    <label className="lab">{tr("Prénom")}</label>
    <Saisie aria-label={tr("Prénom")} valeur={nom} saisir={() => {}} finir={renommer} />
  </>
);
