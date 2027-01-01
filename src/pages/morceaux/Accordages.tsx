import { useState } from "react";
import { ACCORDAGES, decalerLaNote, lireLesNotes, pareils, type Accordage } from "../../donnees/accordages";
import { Bouton, Choix } from "../../composants/Base";
import { Saisie } from "../../composants/Saisie";
import { useJournal } from "../../outils/journal";
import { frEn, tr } from "../../outils/langue";
import { accordagesUtilises, cordesPossibles } from "../../outils/morceaux";
import { simplifier } from "../../outils/recit";

/** Les notes, de la plus grave à la plus aiguë ; en couleur, celles qui changent par rapport au standard. */
export const Notes = ({ notes, standard }: { notes: string; standard?: string }) => {
  const base = standard?.split(" ");
  return (
    <span className="notes-de-cordes">
      {notes.split(" ").map((n, i) => (
        <i key={i} className={base && !pareils(n, base[i] ?? n) ? "change" : undefined}>
          {n}
        </i>
      ))}
    </span>
  );
};

/** Choisir un accordage : par son nom, par ses notes, ou corde par corde. */
export function ChoixDAccordage({
  famille,
  cordes,
  valeur,
  choisir,
  retour,
}: {
  famille: string;
  cordes: number;
  valeur?: string;
  choisir: (notes: string) => void;
  retour: () => void;
}) {
  const j = useJournal(),
    [nombre, setNombre] = useState(valeur?.split(" ").length ?? cordes),
    [cherche, setCherche] = useState(""),
    liste = ACCORDAGES[famille][nombre] ?? [],
    standard = liste[0]?.notes ?? "",
    [aLaMain, setALaMain] = useState<string[] | null>(null),
    mot = simplifier(cherche).trim(),
    notes = lireLesNotes(cherche),
    trouve = (a: Accordage) =>
      !mot ||
      (notes && notes.length == a.notes.split(" ").length && pareils(a.notes, notes.join(" "))) ||
      simplifier(a.nom.replace("♭", "b").replace("♯", "#")).includes(mot.replace("♭", "b")) ||
      simplifier(a.nom).includes(mot),
    utilises = accordagesUtilises(j, famille, nombre).filter(trouve),
    courants = liste.filter(a => trouve(a) && !utilises.some(u => pareils(u.notes, a.notes))),
    inconnu = notes && notes.length > 3 && !utilises.length && !courants.length ? notes : null,
    enMain = aLaMain ?? inconnu;
  const ligne = (a: Accordage) => (
    <button
      key={a.nom + a.notes}
      type="button"
      className="ligne-d-accordage"
      aria-pressed={!!valeur && a.notes.length == valeur.length && pareils(a.notes, valeur)}
      aria-label={tr(a.nom) + " : " + a.notes}
      onClick={() => choisir(a.notes)}
    >
      <span>{tr(a.nom)}</span>
      <Notes notes={a.notes} standard={standard} />
    </button>
  );
  const changer = (i: number, n: 1 | -1) => {
    const depart = enMain ?? (valeur?.split(" ").length == nombre ? valeur : standard).split(" ");
    setALaMain(depart.with(i, decalerLaNote(depart[i], n)));
  };
  const cordees = enMain ?? (valeur?.split(" ").length == nombre ? valeur : standard).split(" ");
  return (
    <>
      <h3>{tr("Accordage")}</h3>
      <Saisie
        valeur={cherche}
        saisir={setCherche}
        placeholder={tr("Drop C, ou C G C F A D")}
        aria-label={tr("Chercher un accordage")}
      />
      {cordesPossibles(famille).length > 1 && (
        <div className="choix-de-cordes">
          <Choix
            options={cordesPossibles(famille).map(n => [n, frEn(`${n} cordes`, `${n} strings`)] as const)}
            valeur={nombre}
            choisir={n => {
              setNombre(n);
              setALaMain(null);
            }}
          />
        </div>
      )}
      {utilises.length > 0 && <span className="lab">{tr("Déjà utilisés")}</span>}
      {utilises.map(ligne)}
      {courants.length > 0 && <span className="lab">{tr("Les courants")}</span>}
      {courants.map(ligne)}
      <span className="lab">{tr("Corde par corde")}</span>
      <div className="cordes-a-la-main">
        {cordees.map((n, i) => (
          <div key={i} role="group" aria-label={frEn(`Corde ${i + 1} : ${n}`, `String ${i + 1}: ${n}`)}>
            <button type="button" aria-label={tr("Un demi-ton plus haut")} onClick={() => changer(i, 1)}>
              +
            </button>
            <b className={pareils(n, standard.split(" ")[i] ?? n) ? undefined : "change"}>{n}</b>
            <button type="button" aria-label={tr("Un demi-ton plus bas")} onClick={() => changer(i, -1)}>
              −
            </button>
          </div>
        ))}
      </div>
      <small>{tr("De la plus grave à la plus aiguë. Chaque appui change d'un demi-ton.")}</small>
      <div className="chips fin">
        {enMain && <Bouton onClick={() => choisir(enMain.join(" "))}>{tr("Garder")}</Bouton>}
        <Bouton id="back" onClick={retour}>
          {tr("Retour")}
        </Bouton>
      </div>
    </>
  );
}
