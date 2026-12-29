import { useState, type ChangeEvent, type ReactNode } from "react";
import { Bouton, Choix, LienExterne, Message, teinte } from "../composants/Base";
import { EnTete } from "../composants/EnTete";
import { Saisie } from "../composants/Saisie";
import seriesConnues from "../donnees/series.txt?raw";
import { lireCsv } from "../outils/csv";
import { modifier, useJournal, type Oeuvre } from "../outils/journal";
import { frEn, tr } from "../outils/langue";
import { useGarde } from "../outils/magasin";
import { BIBLIOTHEQUE, ouvrir, useNavigation } from "../outils/navigation";
import { simplifier } from "../outils/recit";
import { enVignette } from "../outils/vignette";
import { sortirDuZip } from "../outils/zip";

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
  const duType = lib.map((oeuvre, place) => ({ oeuvre, place })).filter(({ oeuvre }) => oeuvre.type == type),
    enCours = duType.filter(({ oeuvre }) => oeuvre.status == "En cours"),
    finies = duType.filter(({ oeuvre }) => oeuvre.status != "En cours");
  const fiche = ({ oeuvre, place }: (typeof duType)[number]) => (
    <Fiche key={place} oeuvre={oeuvre} place={place} options={["Terminé", "Arrêté", "Reprendre"]}>
      <Bouton onClick={() => supprimer(place)}>
        {tr(aConfirmer == place ? "Confirmer la suppression" : "Supprimer")}
      </Bouton>
    </Fiche>
  );
  return (
    <>
      <EnTete page={BIBLIOTHEQUE} />
      <Choix options={TYPES.map(t => [t, tr(t + "s")] as const)} valeur={type} choisir={setType} couleur={COULEUR} />
      <div className="g panel" style={teinte(COULEUR, { marginTop: 12 })}>
        <div className="recherche" style={{ marginTop: 8 }}>
          <Saisie
            valeur={titre}
            saisir={setTitre}
            placeholder={tr("Titre")}
            aria-label={tr("Titre")}
            onKeyDown={e => e.key == "Enter" && ajouter()}
          />
          <Bouton onClick={ajouter}>{tr("Ajouter")}</Bouton>
        </div>
        {enCours.map(fiche)}
      </div>
      <div className="g panel" style={teinte(COULEUR, { marginTop: 12 })}>
        {type == "Série" ? <SeriesVues /> : <Importer key={type} type={type} />}
      </div>
      {finies.length > 0 && <Finies key={type} liste={finies} fiche={fiche} />}
    </>
  );
}

const PAR_PAGE = 40;

/** Ce qui est lu ou vu : une ligne chacun, et la fiche en touchant. La liste peut être très longue, on la montre par morceaux. */
function Finies({
  liste,
  fiche,
}: {
  liste: { oeuvre: Oeuvre; place: number }[];
  fiche: (une: { oeuvre: Oeuvre; place: number }) => ReactNode;
}) {
  const [cherche, setCherche] = useState(""),
    [combien, setCombien] = useState(PAR_PAGE),
    [ouverte, setOuverte] = useState<number | null>(null),
    voulu = simplifier(cherche).trim(),
    trouvees = voulu ? liste.filter(({ oeuvre }) => simplifier(oeuvre.title).includes(voulu)) : liste;
  return (
    <div className="g panel" style={teinte(COULEUR, { marginTop: 12 })}>
      <h3>
        {tr("Terminés")} · {liste.length}
      </h3>
      {liste.length > 8 && (
        <Saisie
          valeur={cherche}
          saisir={setCherche}
          placeholder={tr("Chercher un titre")}
          aria-label={tr("Chercher un titre")}
        />
      )}
      {trouvees.slice(0, combien).map(une =>
        ouverte == une.place ? (
          fiche(une)
        ) : (
          <button key={une.place} type="button" className="vu" onClick={() => setOuverte(une.place)}>
            <span>{une.oeuvre.title}</span>
            <small>
              {[une.oeuvre.an, une.oeuvre.note && "★ " + une.oeuvre.note, une.oeuvre.status == "Arrêté" && tr("Arrêté")]
                .filter(Boolean)
                .join(" · ")}
            </small>
          </button>
        ),
      )}
      {trouvees.length > combien && (
        <Bouton classe="btn wide" onClick={() => setCombien(combien + PAR_PAGE * 2)}>
          {frEn(`Voir la suite (${trouvees.length - combien})`, `Show more (${trouvees.length - combien})`)}
        </Bouton>
      )}
    </div>
  );
}

const SERIES = seriesConnues.trim().split("\n");

/** Les séries les plus connues, à cocher d'un toucher. */
function SeriesVues() {
  const { lib = [] } = useJournal(),
    [ouvert, setOuvert] = useGarde("séries à cocher", false),
    vues = new Set(lib.filter(o => o.type == "Série").map(o => o.title)),
    n = SERIES.filter(s => vues.has(s)).length;
  const basculer = (title: string) =>
    modifier(j => {
      const liste = (j.lib ??= []),
        place = liste.findIndex(o => o.type == "Série" && o.title == title);
      if (place < 0) liste.push({ type: "Série", title, status: "Terminé", log: {} });
      // Une série déjà suivie jour par jour ne s'efface pas d'un simple toucher.
      else if (!Object.keys(liste[place].log).length && !liste[place].img) liste.splice(place, 1);
    });
  return (
    <>
      <h3>{tr("Tu as vu lesquelles ?")}</h3>
      <p>{tr("100 séries parmi les plus connues. Touche celles que tu as vues, laisse les autres.")}</p>
      <Bouton onClick={() => setOuvert(!ouvert)}>
        {tr(ouvert ? "Fermer la liste" : "Ouvrir la liste")} · {n}/{SERIES.length}
      </Bouton>
      {ouvert && (
        <div className="chips" style={{ marginTop: 12 }}>
          {SERIES.map(serie => (
            <Bouton key={serie} classe="chip" actif={vues.has(serie)} onClick={() => basculer(serie)}>
              {serie}
            </Bouton>
          ))}
        </div>
      )}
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

/** Où trouver l'export de chaque appli, et ce qu'il faut toucher. */
const EXPORTS: Record<string, { nom: string; appli: string; page?: string; etapes: string }> = {
  Film: {
    nom: "Letterboxd",
    appli: "https://letterboxd.com/",
    page: "https://letterboxd.com/settings/data/",
    etapes:
      "Ouvre la page d'export, connecte-toi, puis touche « Export your data ». Reviens ici avec le fichier ZIP téléchargé, sans l'ouvrir.",
  },
  Livre: {
    nom: "Lexu",
    appli: "https://lexu.fr/app/",
    etapes: "Dans Lexu, exporte ta bibliothèque en CSV, puis reviens ici avec le fichier.",
  },
};

/** Les films vus et leurs notes, ou les livres lus. Le ZIP de Letterboxd se lit tel quel. */
async function lireLExport(fichier: File) {
  const zip = /\.zip$/i.test(fichier.name) || (await fichier.slice(0, 2).text()) == "PK",
    texte = zip ? await sortirDuZip(fichier, "watched.csv") : await fichier.text(),
    notes = zip ? await sortirDuZip(fichier, "ratings.csv") : null;
  if (!texte) return null;
  const lire = (csv: string) => {
    const [entete, ...lignes] = lireCsv(csv),
      colonne = (noms: RegExp) => entete.findIndex(titre => noms.test(titre.trim())),
      [titre, an, note] = [/^(name|title|titre)$/i, /^(year|année|annee)$/i, /^(rating|note)$/i].map(colonne);
    if (titre < 0) return null;
    return lignes
      .map(l => ({ title: (l[titre] ?? "").trim(), an: l[an]?.trim() || undefined, note: +l[note] || undefined }))
      .filter(o => o.title);
  };
  const oeuvres = lire(texte);
  if (notes) {
    const parFilm = new Map(lire(notes)?.map(o => [o.title + "|" + o.an, o.note]));
    oeuvres?.forEach(o => (o.note = parFilm.get(o.title + "|" + o.an)));
  }
  return oeuvres;
}

function Importer({ type }: { type: string }) {
  const [message, setMessage] = useState(""),
    { nom, appli, page, etapes } = EXPORTS[type];
  const importer = async (e: ChangeEvent<HTMLInputElement>) => {
    const champ = e.target,
      fichier = champ.files?.[0];
    if (!fichier) return;
    const oeuvres = await lireLExport(fichier).catch(() => null);
    // Le même fichier doit pouvoir être choisi deux fois de suite.
    champ.value = "";
    if (!oeuvres) return setMessage(tr("Je ne trouve pas de liste de titres dans ce fichier."));
    let ajoutes = 0;
    modifier(j => {
      const lib = (j.lib ??= []),
        connus = new Map(lib.filter(o => o.type == type).map(o => [o.title + "|" + (o.an ?? ""), o]));
      for (const { title, an, note } of oeuvres) {
        // Déjà là, peut-être ajouté à la main sans son année : on complète.
        const connu = connus.get(title + "|" + (an ?? "")) ?? connus.get(title + "|");
        if (connu) {
          Object.assign(connu, an && { an }, note && { note });
          continue;
        }
        const nouveau: Oeuvre = { type, title, status: "Terminé", log: {}, ...(an && { an }), ...(note && { note }) };
        connus.set(title + "|" + (an ?? ""), nouveau);
        lib.push(nouveau);
        ajoutes++;
      }
    });
    setMessage(ajoutes + frEn(" titre(s) importé(s).", " title(s) imported."));
  };
  return (
    <>
      <h3>{frEn("Remplir avec ", "Fill in from ") + nom}</h3>
      <p>{tr(etapes)}</p>
      <div className="chips">
        <LienExterne className="btn" vers={page ?? appli}>
          {page ? tr("Page d'export") : frEn("Ouvrir ", "Open ") + nom}
        </LienExterne>
        <label className="btn">
          <input type="file" accept=".zip,.csv" hidden aria-label={tr("Importer mon fichier")} onChange={importer} />
          {tr("Importer mon fichier")}
        </label>
        {page && (
          <LienExterne className="btn" vers={appli}>
            {frEn("Ouvrir ", "Open ") + nom}
          </LienExterne>
        )}
      </div>
      <Message>{message}</Message>
    </>
  );
}
