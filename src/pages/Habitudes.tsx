import { useState } from "react";
import { DecouverteDuJour } from "../composants/PastilleDeDecouverte";
import { TableauDuMois } from "../animations/TableauDuMois";
import { Bouton, Choix, Message, teinte } from "../composants/Base";
import { Curseur } from "../composants/Curseur";
import { EnTete } from "../composants/EnTete";
import { ListeDHabitudes } from "../composants/HabitudesDuJour";
import { ChoixDePicto, Picto } from "../composants/Picto";
import { Saisie } from "../composants/Saisie";
import { Volet } from "../composants/Volet";
import { couleurDHabitude } from "../outils/couleurs";
import { aujourdhui, decaler, jourEtMois, moisDe, nomDuMois } from "../outils/dates";
import {
  decouverte,
  faite,
  habitudesDe,
  habitudesEnPause,
  MODELES,
  moisPeints,
  reprendre,
  tableauDuMois,
  type Modele,
} from "../outils/habitudes";
import { modifier, useJournal, type Habitude } from "../outils/journal";
import { frEn, tr } from "../outils/langue";
import { HABITUDES, useNavigation } from "../outils/navigation";

/** Mes habitudes, le tableau qu'elles peignent dans le mois, et ce qu'elles font découvrir. */
export function Habitudes() {
  const j = useJournal(),
    { jour } = useNavigation(),
    /** Habitude ouverte dans le volet : une existante, ou une nouvelle sans id. */
    [ouverte, setOuverte] = useState<Modele | Habitude | null>(null),
    [mois, setMois] = useState<string | null>(null),
    miennes = habitudesDe(j, jour),
    vu = mois ?? moisDe(jour),
    { traits, poses, faites } = tableauDuMois(j, vu),
    peints = moisPeints(j).filter(m => m != vu),
    modeles = MODELES.filter(m => !miennes.some(h => h.nom == tr(m.nom))),
    fermer = () => setOuverte(null);
  return (
    <>
      <EnTete page={HABITUDES} retour={ouverte ? fermer : undefined} />
      <div className="g panel" style={teinte("#2a9d8f", { marginBottom: 12 })}>
        <h3>{jour == aujourdhui() ? tr("Aujourd'hui") : jourEtMois(jour)}</h3>
        <ListeDHabitudes jour={jour} regler={setOuverte} />
        {!miennes.length && <p>{tr("Choisis-en une ou deux pour commencer. Mieux vaut peu, mais souvent.")}</p>}
        <div className="chips" style={{ marginTop: 12 }}>
          {modeles.map(m => (
            <Bouton key={m.nom} classe="chip" onClick={() => setOuverte({ ...m, nom: tr(m.nom) })}>
              <Picto nom={m.ico} /> {tr(m.nom)}
            </Bouton>
          ))}
          <Bouton classe="chip" onClick={() => setOuverte({ ico: "etoile", nom: "", fois: 7 })}>
            {tr("+ Une à moi")}
          </Bouton>
        </div>
      </div>
      <Decouverte jour={jour} />
      <div className="g panel" style={teinte("#ee5a3f", { marginBottom: 12 })}>
        <h3>{nomDuMois(vu)}</h3>
        <TableauDuMois key={vu} traits={traits} poses={poses} nom={tr("Le tableau du mois")} />
        <p>
          {faites
            ? frEn(
                `${faites} habitude${faites > 1 ? "s" : ""} faite${faites > 1 ? "s" : ""}, ${poses} coup${poses > 1 ? "s" : ""} de pinceau.`,
                `${faites} habit${faites > 1 ? "s" : ""} done, ${poses} brush stroke${poses > 1 ? "s" : ""}.`,
              )
            : tr("Chaque habitude faite pose un coup de pinceau. Rien ne s'efface, et chaque mois a son tableau.")}
        </p>
        {peints.length > 0 && (
          <div className="galerie">
            {peints.toReversed().map(m => (
              <button key={m} type="button" onClick={() => setMois(m == moisDe(jour) ? null : m)}>
                <TableauDuMois {...tableauDuMois(j, m)} nom={nomDuMois(m)} />
                <small>{nomDuMois(m)}</small>
              </button>
            ))}
          </div>
        )}
      </div>
      <MesDecouvertes />
      <EnPause />
      {ouverte && (
        <Volet fermer={fermer} style={teinte("id" in ouverte ? couleurDHabitude(j, ouverte) : "#2a9d8f")}>
          <Fiche depart={ouverte} fermer={fermer} />
        </Volet>
      )}
    </>
  );
}

function Decouverte({ jour }: { jour: string }) {
  const { dec, hab } = useJournal();
  if (decouverte(dec?.[jour] ?? ""))
    return (
      <div className="g panel decouverte" style={teinte("#f2a541", { marginBottom: 12 })}>
        <DecouverteDuJour key={jour} jour={jour} />
      </div>
    );
  if (!hab?.length || jour != aujourdhui()) return null;
  return <p className="indice">{tr("La moitié de tes habitudes faites, une découverte s'ouvre ici.")}</p>;
}

/** Celles qui attendent : un toucher les reprend, avec tout ce qui avait été fait. */
function EnPause() {
  const attendent = habitudesEnPause(useJournal());
  if (!attendent.length) return null;
  return (
    <div className="g panel en-pause" style={teinte("#2a9d8f", { marginTop: 12 })}>
      <h3>{tr("En pause")}</h3>
      {attendent.map(h => (
        <div key={h.id}>
          <Picto nom={h.ico} />
          <span>{h.nom}</span>
          <Bouton classe="chip" aria-label={frEn("Reprendre : ", "Resume: ") + h.nom} onClick={() => reprendre(h.id)}>
            {tr("Reprendre")}
          </Bouton>
        </div>
      ))}
    </div>
  );
}

function MesDecouvertes() {
  const { dec = {} } = useJournal(),
    jours = Object.keys(dec).sort().toReversed();
  if (!jours.length) return null;
  return (
    <div className="g panel" style={teinte("#f2a541")}>
      <details>
        <summary>
          <span>{tr("Mes découvertes")}</span>
          <small>{new Set(Object.values(dec)).size}</small>
        </summary>
        {jours.map(jour => (
          <p key={jour}>
            <small>{jourEtMois(jour)} · </small>
            {decouverte(dec[jour])?.texte}
          </p>
        ))}
      </details>
    </div>
  );
}

const SYMBOLES =
  "lotus,eau,guitare,lecture,film,marche,etirement,lune,muscu,velo,repas,the,photo,ecrire,dessin,musique,casque,medicament,menage,douche,lit,soleil,plante,montagne,message,telephone,priere,argent,travail,cerveau,flamme,etoile".split(
    ",",
  );

/** Créer ou régler une habitude. */
function Fiche({ depart, fermer }: { depart: Modele | Habitude; fermer: () => void }) {
  const j = useJournal(),
    id = "id" in depart ? depart.id : null,
    [h, setH] = useState<Modele>(depart),
    [message, setMessage] = useState(""),
    [aConfirmer, setAConfirmer] = useState(false),
    changer = (partie: Partial<Modele>) => setH({ ...h, ...partie });
  const garder = () => {
    const nom = h.nom.trim();
    if (!nom) return setMessage("Donne-lui un nom.");
    const propre: Modele = { ico: h.ico, nom, fois: h.fois };
    if (h.but) Object.assign(propre, { but: h.but, unite: h.unite?.trim() || tr("fois"), pas: h.pas || 1 });
    modifier(j => {
      const toutes = (j.hab ??= []),
        place = toutes.findIndex(x => x.id == id);
      if (place < 0) toutes.push({ id: Date.now().toString(36), ...propre });
      else toutes[place] = { id: id!, ...propre };
    });
    fermer();
  };
  const suspendre = () => {
    modifier(j => void (j.hab!.find(x => x.id == id)!.pause = aujourdhui()));
    fermer();
  };
  const arreter = () => {
    if (!aConfirmer) return setAConfirmer(true);
    modifier(j => void (j.hab!.find(x => x.id == id)!.fin = aujourdhui()));
    fermer();
  };
  return (
    <>
      <h3>{id ? h.nom : tr("Nouvelle habitude")}</h3>
      {id && <QuatreSemaines habitude={j.hab!.find(x => x.id == id)!} />}
      <label className="lab">{tr("Nom")}</label>
      <Saisie
        valeur={h.nom}
        saisir={nom => {
          changer({ nom });
          setMessage("");
        }}
        placeholder={tr("Méditer, dessiner, appeler ma famille…")}
        aria-label={tr("Nom de l'habitude")}
      />
      <Message>{tr(message)}</Message>
      <ChoixDePicto noms={SYMBOLES} choisi={h.ico} choisir={ico => changer({ ico })} />
      <label className="lab">{tr("Rythme")}</label>
      <Curseur
        min={1}
        max={7}
        valeur={h.fois}
        nom={tr("Jours par semaine")}
        afficher={n => (n == 7 ? tr("Tous les jours") : frEn(`${n} j / semaine`, `${n} days / week`))}
        bouger={fois => changer({ fois })}
      />
      <label className="lab">{tr("Se compte en quantité ?")}</label>
      <Choix
        options={[
          [false, tr("Non, faite ou pas")],
          [true, tr("Oui")],
        ]}
        valeur={!!h.but}
        choisir={oui => changer(oui ? { but: h.but ?? 2, unite: h.unite ?? "", pas: h.pas ?? 1 } : { but: undefined })}
      />
      {h.but != null && (
        <div className="quantite">
          <Case nom="Par jour" valeur={h.but} changer={but => changer({ but })} />
          <label>
            <span className="lab">{tr("Unité")}</span>
            <Saisie valeur={h.unite} saisir={unite => changer({ unite })} placeholder="L, min, pages" />
          </label>
          <Case nom="À chaque appui" valeur={h.pas} changer={pas => changer({ pas })} />
        </div>
      )}
      <div className="chips fin">
        <Bouton onClick={garder}>{tr(id ? "Enregistrer" : "Ajouter")}</Bouton>
        <Bouton onClick={fermer}>{tr("Annuler")}</Bouton>
        {id && !aConfirmer && <Bouton onClick={suspendre}>{tr("En pause")}</Bouton>}
        {id && <Bouton onClick={arreter}>{tr(aConfirmer ? "Confirmer l'arrêt" : "Arrêter")}</Bouton>}
      </div>
      {aConfirmer && <small>{tr("Ce que tu as déjà fait reste dans tes tableaux et ton calendrier.")}</small>}
    </>
  );
}

const Case = ({ nom, valeur, changer }: { nom: string; valeur?: number; changer: (n: number) => void }) => (
  <label>
    <span className="lab">{tr(nom)}</span>
    <Saisie type="number" inputMode="decimal" step="any" min="0" valeur={valeur || ""} saisir={t => changer(+t)} />
  </label>
);

/** Les quatre dernières semaines, un point par jour. */
function QuatreSemaines({ habitude }: { habitude: Habitude }) {
  const j = useJournal(),
    jours = Array.from({ length: 28 }, (_, i) => decaler(aujourdhui(), i - 27)),
    n = jours.filter(jour => faite(j, habitude, jour)).length;
  return (
    <>
      <div className="semaines" aria-hidden="true">
        {jours.map(jour => (
          <i key={jour} className={faite(j, habitude, jour) ? "on" : ""} />
        ))}
      </div>
      <small>{frEn(`${n} fois en quatre semaines`, `${n} times in four weeks`)}</small>
    </>
  );
}
