import { useState, type ChangeEvent, type ReactNode } from "react";
import { Bouton, Choix, LienExterne, teinte } from "../composants/Base";
import { EnTete } from "../composants/EnTete";
import { Saisie } from "../composants/Saisie";
import { lireCsv } from "../outils/csv";
import { modifier, useJournal, type Oeuvre } from "../outils/journal";
import { frEn, tr } from "../outils/langue";
import { useGarde } from "../outils/magasin";
import { BIBLIOTHEQUE, ouvrir, useNavigation } from "../outils/navigation";
import { enVignette } from "../outils/vignette";

const COULEUR = "#8a6d4b",
  TYPES = ["Livre", "Film", "Série"];

/** Mes livres, films et séries. */
export function Bibliotheque() {
  const { lib = [] } = useJournal(),
    [type, setType] = useGarde("onglet", "Livre"),
    [titre, setTitre] = useState(""),
    [aConfirmer, setAConfirmer] = useState<number | null>(null);
  const ajouter = () => {
    if (!titre.trim()) return;
    modifier(
      j =>
        void (j.lib ??= []).unshift({
          type,
          title: titre.trim(),
          status: type == "Film" ? "Terminé" : "En cours",
          log: {},
        }),
    );
    setTitre("");
    setAConfirmer(null);
  };
  const supprimer = (place: number) => {
    if (aConfirmer != place) return setAConfirmer(place);
    setAConfirmer(null);
    modifier(j => void j.lib!.splice(place, 1));
  };
  return (
    <>
      <EnTete page={BIBLIOTHEQUE} />
      <Choix options={TYPES.map(t => [t, tr(t + "s")] as const)} valeur={type} choisir={setType} couleur={COULEUR} />
      <div className="g panel" style={teinte(COULEUR, { marginTop: 12 })}>
        <Importer type={type} />
        <label className="lab">{tr("Ajouter")}</label>
        <Saisie valeur={titre} saisir={setTitre} placeholder={tr("Titre")} aria-label={tr("Titre")} />
        <Bouton onClick={ajouter}>{tr("Ajouter")}</Bouton>
        {lib.map(
          (oeuvre, place) =>
            oeuvre.type == type && (
              <Fiche key={place} oeuvre={oeuvre} place={place} options={["Terminé", "Arrêté", "Reprendre"]}>
                <Bouton onClick={() => supprimer(place)}>
                  {tr(aConfirmer == place ? "Confirmer la suppression" : "Supprimer")}
                </Bouton>
              </Fiche>
            ),
        )}
      </div>
    </>
  );
}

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
      <Bouton onClick={() => ouvrir(BIBLIOTHEQUE)}>{tr("Ouvrir la bibliothèque")}</Bouton>
    </div>
  );
}

function Fiche({
  oeuvre,
  place,
  options,
  children,
}: {
  oeuvre: Oeuvre;
  place: number;
  options: string[];
  children?: ReactNode;
}) {
  const { jour } = useNavigation();
  const noter = (choix: string) =>
    modifier(j => {
      const o = j.lib![place];
      o.log[jour] = choix;
      o.status = choix == "Terminé" || choix == "Arrêté" ? choix : "En cours";
    });
  return (
    <div className="book">
      <Couverture oeuvre={oeuvre} place={place} />
      <div>
        <div>{oeuvre.title}</div>
        <small>{tr(oeuvre.status)}</small>
        <Choix options={options.map(o => [o, tr(o)] as const)} valeur={oeuvre.log[jour]} choisir={noter} />
        {children}
      </div>
    </div>
  );
}

function Couverture({ oeuvre, place }: { oeuvre: Oeuvre; place: number }) {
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
      {oeuvre.img ? (
        <img className="cover" src={oeuvre.img} alt={frEn("Couverture de ", "Cover of ") + oeuvre.title} />
      ) : (
        <div className="cover">{tr("+ photo")}</div>
      )}
    </label>
  );
}

/** Lien vers Lexu ou Letterboxd, et import de la liste qu'ils exportent. */
function Importer({ type }: { type: string }) {
  const [message, setMessage] = useState(""),
    [nom, adresse] = type == "Livre" ? ["Lexu", "https://lexu.fr/app/"] : ["Letterboxd", "https://letterboxd.com/"];
  const importer = async (e: ChangeEvent<HTMLInputElement>) => {
    const fichier = e.target.files?.[0];
    if (!fichier) return;
    const [entete, ...lignes] = lireCsv(await fichier.text()),
      colonne = entete.findIndex(titre => /^(name|title|titre)$/i.test(titre.trim()));
    if (colonne < 0) return setMessage(tr("Aucune colonne de titre trouvée dans ce fichier."));
    let ajoutes = 0;
    modifier(j => {
      const lib = (j.lib ??= []),
        connus = new Set(lib.filter(o => o.type == type).map(o => o.title));
      for (const ligne of lignes) {
        const title = (ligne[colonne] ?? "").trim();
        if (!title || connus.has(title)) continue;
        connus.add(title);
        lib.push({ type, title, status: "Terminé", log: {} });
        ajoutes++;
      }
    });
    setMessage(ajoutes + frEn(" titre(s) importé(s).", " title(s) imported."));
  };
  return (
    <>
      <LienExterne className="btn" vers={adresse} style={{ display: "inline-block", marginBottom: 10 }}>
        {frEn("Ouvrir ", "Open ") + nom}
      </LienExterne>
      <label className="lab">{tr("Importer un fichier CSV")}</label>
      <input type="file" accept=".csv" aria-label={tr("Importer un fichier CSV")} onChange={importer} />
      {message && <p>{message}</p>}
    </>
  );
}
