import { useState } from "react";
import { Carte, type Selection } from "../animations/Carte";
import { Bouton, Message, Panneau, teinte } from "../composants/Base";
import { EnTete } from "../composants/EnTete";
import { Saisie } from "../composants/Saisie";
import { echanges, modifier, useJournal, type Personne } from "../outils/journal";
import { frEn, tr } from "../outils/langue";
import { COULEURS_DES_LIENS, lienDe, LIENS, nomDuLien } from "../outils/liens";
import { useGarde } from "../outils/magasin";
import { CERCLE, useNavigation } from "../outils/navigation";
import { memeNom } from "../outils/recit";

const COULEUR = "#d0607e";
const RIEN: Selection = { personne: null, lien: null, ajout: null };

/** Les gens qui comptent : une carte, la fiche de chacun, et le nombre d'échanges récents. */
export function Cercle() {
  const { people = [] } = useJournal(),
    [selection, setSelection] = useGarde("cercle", RIEN),
    changer = (partie: Partial<Selection>) => setSelection({ ...selection, ...partie });
  // La personne ou le groupe choisi a pu disparaître, par exemple après une restauration.
  const personne = people.find(p => p.name == selection.personne),
    lien = people.some(p => lienDe(p) == selection.lien) ? selection.lien : null;
  return (
    <>
      <EnTete page={CERCLE} />
      <div className="g panel hud" style={teinte(COULEUR, { marginBottom: 12 })}>
        <Carte personnes={people} selection={{ ...selection, lien }} changer={changer} />
        {!people.length && !selection.ajout && (
          <p className="mid">{tr("Touche un cercle pour ajouter la première personne.")}</p>
        )}
        {selection.ajout ? (
          <Ajout ajout={selection.ajout} changer={changer} />
        ) : personne ? (
          <FicheDePersonne key={personne.name} personne={personne} lien={lien} changer={changer} />
        ) : (
          <Bouton classe="btn wide" onClick={() => changer({ ajout: { nom: "", role: "", lien }, personne: null })}>
            {tr("+ Ajouter quelqu’un")}
          </Bouton>
        )}
      </div>
      {people.length > 0 && (
        <Panneau couleur={COULEUR}>
          <Echanges duree={7} />
          <Echanges duree={30} />
        </Panneau>
      )}
    </>
  );
}

function Echanges({ duree }: { duree: number }) {
  const { jour } = useNavigation(),
    liste = echanges(useJournal(), jour, duree);
  return (
    <>
      <h3>{frEn(`Sur ${duree} jours`, `Over ${duree} days`)}</h3>
      {!liste.length && <p>{tr("Aucun échange noté.")}</p>}
      {liste.map(([nom, n]) => (
        <div key={nom}>
          {frEn(
            `Vous avez échangé ${n} fois avec ${nom}`,
            `You were in touch ${n} time${n > 1 ? "s" : ""} with ${nom}`,
          )}
        </div>
      ))}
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
    changer({ ajout: null, lien: null });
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
    { jour } = useNavigation(),
    [plus, setPlus] = useGarde("plus d'infos", false),
    [aConfirmer, setAConfirmer] = useState(false),
    n = Object.fromEntries(echanges(j, jour, 30))[personne.name] ?? 0;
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
      <small>
        {[
          personne.role,
          nomDuLien(lienDe(personne)),
          frEn(`${n} échange${n > 1 ? "s" : ""} en 30 jours`, `${n} contact${n == 1 ? "" : "s"} in 30 days`),
        ]
          .filter(Boolean)
          .join(" · ")}
      </small>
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
