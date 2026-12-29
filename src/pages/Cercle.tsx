import { useEffect, useState, type ChangeEvent } from "react";
import { Carte, type Selection } from "../animations/Carte";
import { prioriteDe } from "../animations/plan";
import { Bouton, Choix, Message, teinte } from "../composants/Base";
import { EnTete } from "../composants/EnTete";
import { Saisie } from "../composants/Saisie";
import { modifier, useJournal, type Personne } from "../outils/journal";
import { frEn, tr } from "../outils/langue";
import { COULEURS_DES_LIENS, initiales, lienDe, LIENS, nomDuLien } from "../outils/liens";
import { useGarde } from "../outils/magasin";
import { CERCLE } from "../outils/navigation";
import { memeNom } from "../outils/recit";
import { enVignette } from "../outils/vignette";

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
        <Carte personnes={people} selection={{ ...selection, lien }} changer={changer} jeter={jeter} />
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
        <div className="fond-de-fiche" onClick={e => e.target == e.currentTarget && fermer()}>
          {selection.ajout ? (
            <Ajout ajout={selection.ajout} changer={changer} />
          ) : (
            <FicheDePersonne key={personne!.name} personne={personne!} lien={lien} changer={changer} />
          )}
        </div>
      )}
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

function Ajout({ ajout, changer }: { ajout: NonNullable<Selection["ajout"]>; changer: Changer }) {
  const { people = [] } = useJournal(),
    [message, setMessage] = useState(""),
    ecrire = (partie: Partial<typeof ajout>) => changer({ ajout: { ...ajout, ...partie } });
  const ajouter = () => {
    const nom = ajout.nom.trim(),
      role = ajout.role.trim(),
      { lien } = ajout;
    if (!nom) return setMessage("Écris un prénom.");
    if (!lien) return setMessage("Choisis un lien.");
    if (people.some(p => memeNom(p.name, nom))) return setMessage("Ce prénom est déjà dans ton cercle.");
    modifier(j => void (j.people ??= []).push({ name: nom, rel: lien, ...(role && { role }) }));
    // La fiche s'ouvre aussitôt, pour y mettre une photo ou la suite.
    changer({ ajout: null, personne: nom });
  };
  return (
    <div className="card" style={teinte(COULEURS_DES_LIENS[ajout.lien ?? ""] ?? COULEUR)}>
      <h3>{tr("Ajouter quelqu’un")}</h3>
      <Saisie
        autoFocus
        valeur={ajout.nom}
        saisir={nom => ecrire({ nom })}
        placeholder={tr("Prénom ou surnom")}
        aria-label={tr("Prénom ou surnom")}
      />
      <Saisie
        valeur={ajout.role}
        saisir={role => ecrire({ role })}
        placeholder={tr("Son rôle : mère, collègue, coach…")}
        aria-label={tr("Son rôle")}
      />
      <ChoixDuLien
        lien={ajout.lien}
        choisir={lien => {
          ecrire({ lien });
          setMessage("");
        }}
      />
      <Message>{tr(message)}</Message>
      <div className="chips">
        <Bouton onClick={ajouter}>{tr("Ajouter")}</Bouton>
        <Bouton onClick={() => changer({ ajout: null })}>{tr("Annuler")}</Bouton>
      </div>
    </div>
  );
}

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
    <div className="card" style={teinte(COULEURS_DES_LIENS[lienDe(personne)])}>
      <h3>{personne.name}</h3>
      <small>{[personne.role, nomDuLien(lienDe(personne))].filter(Boolean).join(" · ")}</small>
      <Portrait personne={personne} ecrire={ecrire} />
      <label className="lab">{tr("Place dans mon cercle")}</label>
      <Choix
        options={[
          [1, tr("Petite")],
          [2, tr("Normale")],
          [3, tr("Grande")],
        ]}
        valeur={prioriteDe(personne)}
        choisir={prio => ecrire({ prio })}
        couleur={COULEURS_DES_LIENS[lienDe(personne)]}
      />
      <ChoixDuLien
        lien={lienDe(personne)}
        choisir={rel => {
          ecrire({ rel });
          // Si la carte ne montre qu'un groupe, elle suit la personne dans le nouveau.
          if (lien) changer({ lien: rel });
        }}
      />
      <Ligne nom="Son rôle" valeur={personne.role} ecrire={t => ecrire({ role: t.trim() })} />
      <div className="chips">
        <Bouton onClick={() => setPlus(!plus)}>{tr(plus ? "Moins" : "Plus d’infos")}</Bouton>
      </div>
      {plus && (
        <>
          <Prenom nom={personne.name} renommer={renommer} />
          <Ligne nom="Depuis quand" valeur={personne.since} ecrire={since => ecrire({ since })} />
          <Ligne nom="Contexte de la rencontre" zone valeur={personne.ctx} ecrire={ctx => ecrire({ ctx })} />
          <Ligne nom="Moments marquants" zone valeur={personne.marks} ecrire={marks => ecrire({ marks })} />
        </>
      )}
      <div className="chips">
        <Bouton onClick={() => changer({ personne: null })}>{tr("Fermer")}</Bouton>
        <Bouton onClick={supprimer}>{tr(aConfirmer ? "Confirmer la suppression" : "Supprimer")}</Bouton>
      </div>
    </div>
  );
}

const SYMBOLES = "❤️,⭐,🏠,👩,👨,👵,👴,👶,🐶,🐱,🎸,🎬,📷,🏎️,🎮,⚽,💼,📚,🍀,🌙".split(",");

/** Une photo ou un petit symbole, à la place des initiales. */
function Portrait({ personne, ecrire }: { personne: Personne; ecrire: (partie: Partial<Personne>) => void }) {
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
          {personne.img ? <img src={personne.img} alt="" /> : (personne.ico ?? initiales(personne.name))}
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
        <div className="symboles">
          {SYMBOLES.map(ico => (
            <Bouton
              key={ico}
              classe=""
              actif={personne.ico == ico}
              onClick={() => {
                ecrire({ ico, img: undefined });
                setOuvert(false);
              }}
            >
              {ico}
            </Bouton>
          ))}
        </div>
      )}
    </>
  );
}

function Ligne({
  nom,
  valeur,
  ecrire,
  zone,
}: {
  nom: string;
  valeur: string | undefined;
  ecrire: (texte: string) => void;
  zone?: boolean;
}) {
  return (
    <>
      <label className="lab">{tr(nom)}</label>
      <Saisie type={zone ? "zone" : "text"} aria-label={tr(nom)} valeur={valeur} saisir={ecrire} />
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
