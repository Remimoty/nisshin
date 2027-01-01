import { useEffect, useState, type ChangeEvent, type ReactNode } from "react";
import { Carte, type Selection } from "../animations/Carte";
import { prioriteDe } from "../animations/plan";
import { Bouton, Choix, Message, teinte } from "../composants/Base";
import { EnTete } from "../composants/EnTete";
import { ChoixDePicto, Picto } from "../composants/Picto";
import { Propositions } from "../composants/Propositions";
import { finirAvecEntree, Saisie } from "../composants/Saisie";
import { Volet } from "../composants/Volet";
import { modifier, useJournal, type Personne } from "../outils/journal";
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
import { Bascule } from "./reglages/Menu";

const COULEUR = "#d0607e";
const RIEN: Selection = { personne: null, lien: null, ajout: null };

/** Les gens qui comptent : une carte qui tient dans l'écran, et la fiche de chacun par-dessus. */
export function Cercle() {
  const { people = [] } = useJournal(),
    [selection, setSelection] = useGarde("cercle", RIEN),
    changer = (partie: Partial<Selection>) => setSelection({ ...selection, ...partie });
  // La personne ou le groupe choisi a pu disparaître, par exemple après une restauration.
  const personne = people.find(p => p.name == selection.personne),
    lien = people.some(p => lienDe(p) == selection.lien) ? selection.lien : null,
    fermer = () => changer({ personne: null, ajout: null }),
    ouverte = !!(selection.ajout || personne),
    // La dernière personne mise à la corbeille, le temps de pouvoir changer d'avis.
    [jetee, setJetee] = useState<{ personne: Personne; place: number } | null>(null);
  useEffect(() => {
    if (!jetee) return;
    const minuterie = setTimeout(() => setJetee(null), 6000);
    return () => clearTimeout(minuterie);
  }, [jetee]);
  const jeter = (personne: Personne) => {
    setJetee({ personne, place: people.findIndex(p => p.name == personne.name) });
    modifier(j => {
      j.people = j.people!.filter(p => p.name != personne.name);
    });
  };
  const annuler = () => {
    modifier(j => void (j.people ??= []).splice(jetee!.place, 0, jetee!.personne));
    setJetee(null);
  };
  return (
    <>
      {/* Fiche ouverte, le bouton Retour la referme d'abord. */}
      <EnTete page={CERCLE} retour={ouverte ? fermer : undefined} />
      <div className="g panel hud" style={teinte(COULEUR)}>
        <CarteDuCercle
          changer={changer}
          sinon={<Carte personnes={people} selection={{ ...selection, lien }} changer={changer} jeter={jeter} />}
        />
        {jetee && (
          <div className="annuler" role="status">
            <span>{jetee.personne.name + frEn(" n'est plus dans ton cercle.", " has left your circle.")}</span>
            <Bouton classe="chip" onClick={annuler}>
              {tr("Annuler")}
            </Bouton>
          </div>
        )}
      </div>
      {ouverte && (
        <Volet
          fermer={fermer}
          style={teinte(
            COULEURS_DES_LIENS[(selection.ajout ? selection.ajout.rel : lienDe(personne!)) ?? ""] ?? COULEUR,
          )}
        >
          {selection.ajout ? (
            <Ajout ajout={selection.ajout} changer={changer} />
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
function CarteDuCercle({ changer, sinon }: { changer: Changer; sinon: ReactNode }) {
  const vus = useProches(p => changer({ personne: p.name, ajout: null }));
  if (!useUnivers()) return sinon;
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
    if (people.some(p => memeNom(p.name, name))) return setMessage("Ce prénom est déjà dans ton cercle.");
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

/** Jour et mois suffisent ; l'année sert à dire l'âge. */
function Naissance({ personne, ecrire }: { personne: Partial<Personne>; ecrire: Ecrire }) {
  const [frappe, setFrappe] = useState(() => lireNaissance(personne.anniv)),
    complete = !!frappe.jour && !!frappe.mois,
    naissance = ecrireNaissance(frappe),
    prochain = naissance ? prochainAnniversaire(naissance) : null,
    taper = (partie: Partial<typeof frappe>) => {
      const nouvelle = { ...frappe, ...partie };
      setFrappe(nouvelle);
      ecrire({ anniv: ecrireNaissance(nouvelle) });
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

const DEPUIS_QUAND = ["Toujours", "Enfance", "École", "Études", "Travail", "Quelques années", "Peu de temps"],
  RENCONTRE = ["Famille", "École", "Travail", "Sport", "Culture", "Voyage", "Soirée", "Par un proche", "En ligne"],
  MOMENTS = ["Fou rire", "Voyage", "Concert", "Fête", "Grande discussion", "Projet commun", "Coup dur traversé"];

const Details = ({ personne, ecrire }: { personne: Partial<Personne>; ecrire: Ecrire }) => (
  <>
    <Ligne
      nom="Son rôle"
      aide="Mère, collègue, coach…"
      valeur={personne.role}
      ecrire={role => ecrire({ role: role.trim() })}
    />
    <Naissance personne={personne} ecrire={ecrire} />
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
    [aConfirmer, setAConfirmer] = useState(false);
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
    });
    changer({ personne: nom });
  };
  const supprimer = () => {
    if (!aConfirmer) return setAConfirmer(true);
    modifier(j => {
      j.people = j.people!.filter(p => p.name != personne.name);
    });
    changer({ personne: null });
  };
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
