import type { ChangeEvent, ReactNode } from "react";
import { Bouton, Choix } from "../composants/Base";
import { Curseur } from "../composants/Curseur";
import { afficheDe, detailsDe, useAffiches } from "../outils/affiches";
import { A_VOIR, modifier, useJournal, type Oeuvre } from "../outils/journal";
import { frEn, langue, tr } from "../outils/langue";
import { allerVoir, BIBLIOTHEQUE, useNavigation } from "../outils/navigation";
import { enVignette } from "../outils/vignette";

/* La fiche d'une œuvre : où elle en est, sa note, son image. */

export const FAITE: Record<string, string> = {
  Livre: "Lu",
  Film: "Vu",
  Série: "Vue",
  Animé: "Vu",
  Jeu: "Joué",
  Album: "Écouté",
};
const A_FAIRE: Record<string, string> = { Livre: "À lire", Album: "À écouter", Jeu: "À essayer" };
export const aFaire = (type: string) => A_FAIRE[type] ?? A_VOIR;

/** Ce qu'on a fait de l'œuvre ce jour-là, et donc où elle se range. */
export const noter = (place: number, jour: string, choix: string) =>
  modifier(j => {
    const o = j.lib![place];
    if (choix == A_VOIR) delete o.log[jour];
    else o.log[jour] = choix;
    o.status = ["Terminé", "Arrêté", A_VOIR].includes(choix) ? choix : "En cours";
  });

/** Dans la tuile Découvertes : ce qui est en cours de lecture ou de visionnage. */
export function EnCours() {
  const { lib = [] } = useJournal(),
    { jour } = useNavigation(),
    aSuivre = lib
      .map((oeuvre, place) => ({ oeuvre, place }))
      .filter(({ oeuvre }) => oeuvre.status == "En cours" || oeuvre.log[jour]);
  return (
    <div className="g panel" style={{ marginBottom: 12 }}>
      <h3>{tr("En cours")}</h3>
      {!aSuivre.length && <p>{tr("Rien en cours. Ajoute un livre ou une série dans la bibliothèque.")}</p>}
      {aSuivre.map(({ oeuvre, place }) => (
        <Fiche
          key={place}
          oeuvre={oeuvre}
          place={place}
          options={["Continué", "Pas aujourd'hui", "Terminé", "Arrêté"]}
        />
      ))}
      <Bouton onClick={() => allerVoir(BIBLIOTHEQUE)}>{tr("Ouvrir la bibliothèque")}</Bouton>
    </div>
  );
}

export function Fiche({
  oeuvre,
  place,
  options,
  valeur = oeuvre.log[useNavigation().jour],
  children,
}: {
  oeuvre: Oeuvre;
  place: number;
  options: string[];
  /** Le choix allumé : celui du jour, sauf si on en donne un autre. */
  valeur?: string;
  children?: ReactNode;
}) {
  const { jour } = useNavigation(),
    details = detailsDe(useAffiches().details, oeuvre),
    mot = (texte: string) => tr(texte == A_VOIR ? aFaire(oeuvre.type) : texte);
  return (
    <div className="book">
      <Couverture oeuvre={oeuvre} place={place} />
      <div>
        <div>{oeuvre.title}</div>
        <small>
          {[mot(oeuvre.status), oeuvre.an ?? details?.an, details?.par.join(", "), ...(details?.genres ?? []).map(tr)]
            .filter(Boolean)
            .join(" · ")}
        </small>
        <Choix
          options={options.map(o => [o, mot(o)] as const)}
          valeur={valeur}
          choisir={choix => noter(place, jour, choix)}
        />
        {children}
      </div>
    </div>
  );
}

function Couverture({ oeuvre, place }: { oeuvre: Oeuvre; place: number }) {
  const image = oeuvre.img ?? afficheDe(useAffiches().trouvees, oeuvre);
  const choisir = async (e: ChangeEvent<HTMLInputElement>) => {
    const fichier = e.target.files?.[0];
    if (!fichier) return;
    const image = await enVignette(fichier);
    modifier(j => {
      j.lib![place].img = image;
    });
  };
  return (
    <label>
      <input type="file" accept="image/*" hidden onChange={choisir} />
      {image ? (
        <img className="cover" src={image} alt={frEn("Couverture de ", "Cover of ") + oeuvre.title} />
      ) : (
        <div className="cover">{tr("+ photo")}</div>
      )}
    </label>
  );
}

/** Ma note, de une demie à cinq étoiles. */
export function Note({ oeuvre, place }: { oeuvre: Oeuvre; place: number }) {
  return (
    <>
      <label className="lab">{tr("Ma note")}</label>
      <Curseur
        min={0.5}
        max={5}
        pas={0.5}
        depart={2.5}
        valeur={oeuvre.note}
        nom={tr("Ma note")}
        afficher={v => "★ " + v.toLocaleString(langue())}
        valider={note =>
          modifier(j => {
            j.lib![place].note = note;
          })
        }
      />
    </>
  );
}
