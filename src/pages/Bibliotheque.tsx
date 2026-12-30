import { useState, type ChangeEvent, type ReactNode } from "react";
import { Bouton, Choix, LienExterne, Message, teinte } from "../composants/Base";
import { Curseur } from "../composants/Curseur";
import { EnTete } from "../composants/EnTete";
import { Picto } from "../composants/Picto";
import { Saisie } from "../composants/Saisie";
import { Volet } from "../composants/Volet";
import { Galerie } from "./Galerie";
import { Finies } from "./Finies";
import { FILMS } from "../donnees/films";
import { SERIES } from "../donnees/series";
import { afficheDe, detailsDe, useAffiches } from "../outils/affiches";
import { lireCsv } from "../outils/csv";
import { A_VOIR, modifier, useJournal, type Oeuvre } from "../outils/journal";
import { anglais, frEn, langue, tr } from "../outils/langue";
import { useGarde } from "../outils/magasin";
import { BIBLIOTHEQUE, ouvrir, useNavigation } from "../outils/navigation";
import { enVignette } from "../outils/vignette";
import { sortirDuZip } from "../outils/zip";
import { Segment } from "./reglages/Menu";

const COULEUR = "#8a6d4b",
  TYPES = [
    ["Livre", "Livres"],
    ["Film", "Films"],
    ["Série", "Séries"],
    ["Tableau", "Art"],
  ];

/** Ce qui est fait, et ce qui attend, avec le mot qui convient à chaque rayon. */
const FAITES: Record<string, string> = { Livre: "Lus", Film: "Vus", Série: "Vues" };
const aFaire = (type: string) => (type == "Livre" ? "À lire" : A_VOIR);

/** Mes livres, films et séries. */
export function Bibliotheque() {
  const { lib = [] } = useJournal(),
    [type, setType] = useGarde("onglet", "Livre"),
    [rayon, setRayon] = useGarde<"fait" | "envie">("rayon", "fait"),
    [titre, setTitre] = useState(""),
    [aConfirmer, setAConfirmer] = useState<number | null>(null),
    /** Place de l'œuvre dont la fiche est ouverte. */
    [ouverte, setOuverte] = useState<number | null>(null),
    /** Le petit volet ouvert depuis les dessins du haut. */
    [volet, setVolet] = useState<"import" | "liste" | null>(null),
    /** De quoi refermer le tableau ouvert dans la galerie. */
    [tableau, setTableau] = useState<{ fermer: () => void } | null>(null);
  const aVoir = rayon == "envie";
  const ajouter = () => {
    if (!titre.trim()) return;
    modifier(
      j =>
        void (j.lib ??= []).unshift({
          type,
          title: titre.trim(),
          status: aVoir ? A_VOIR : type == "Film" ? "Terminé" : "En cours",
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
    enCours = aVoir ? [] : duType.filter(({ oeuvre }) => oeuvre.status == "En cours"),
    rangees = duType.filter(({ oeuvre }) =>
      aVoir ? oeuvre.status == A_VOIR : oeuvre.status != "En cours" && oeuvre.status != A_VOIR,
    ),
    choisie = ouverte == null ? undefined : lib[ouverte],
    fermer = () => {
      setOuverte(null);
      setVolet(null);
      setAConfirmer(null);
    };
  return (
    <>
      <EnTete page={BIBLIOTHEQUE} retour={tableau?.fermer ?? (choisie || volet ? fermer : undefined)} />
      <div className="rayons">
        <Choix
          options={TYPES.map(([t, nom]) => [t, tr(nom)] as const)}
          valeur={type}
          choisir={t => {
            setType(t);
            fermer();
          }}
          couleur={COULEUR}
        />
        {A_COCHER[type] && (
          <button type="button" aria-label={tr("Tu as vu lesquels ?")} onClick={() => setVolet("liste")}>
            <Picto nom="liste" />
          </button>
        )}
        {EXPORTS[type] && (
          <button
            type="button"
            aria-label={frEn("Remplir avec ", "Fill in from ") + EXPORTS[type].nom}
            onClick={() => setVolet("import")}
          >
            {type == "Film" ? <PointsDeLetterboxd /> : <Picto nom="importer" />}
          </button>
        )}
      </div>
      {type == "Tableau" ? (
        <Galerie fermee={f => setTableau(f && { fermer: f })} />
      ) : (
        <>
          <Segment
            options={[
              ["fait", FAITES[type]],
              ["envie", aFaire(type)],
            ]}
            valeur={rayon}
            choisir={setRayon}
          />
          <div className="g panel" style={teinte(COULEUR, { marginTop: 12 })}>
            <div className="recherche" style={{ marginTop: 8 }}>
              <Saisie
                valeur={titre}
                saisir={setTitre}
                placeholder={tr(aVoir ? (type == "Livre" ? "Titre à lire" : "Titre à voir") : "Titre")}
                aria-label={tr("Titre")}
                onKeyDown={e => e.key == "Enter" && ajouter()}
              />
              <Bouton onClick={ajouter}>{tr("Ajouter")}</Bouton>
            </div>
            {enCours.map(({ oeuvre, place }) => (
              <Fiche key={place} oeuvre={oeuvre} place={place} options={["Terminé", "Arrêté", A_VOIR]}>
                <Bouton onClick={() => supprimer(place)}>
                  {tr(aConfirmer == place ? "Confirmer la suppression" : "Supprimer")}
                </Bouton>
              </Fiche>
            ))}
          </div>
          {rangees.length > 0 && (
            <Finies
              key={type + rayon}
              titre={aVoir ? aFaire(type) : FAITES[type]}
              type={type}
              aVoir={aVoir}
              liste={rangees}
              ouvrir={setOuverte}
            />
          )}
        </>
      )}
      {volet && (
        <Volet fermer={fermer} style={teinte(COULEUR)}>
          {volet == "import" ? <Importer key={type} type={type} /> : <ACocher key={type} type={type} />}
          <div className="chips fin">
            <Bouton onClick={fermer}>{frEn("Valider", "Done")}</Bouton>
          </div>
        </Volet>
      )}
      {choisie && (
        <Volet fermer={fermer} style={teinte(COULEUR)}>
          <Fiche
            oeuvre={choisie}
            place={ouverte!}
            options={
              choisie.status != A_VOIR
                ? ["Terminé", "Arrêté", "Reprendre", A_VOIR]
                : choisie.type == "Film"
                  ? ["Terminé"]
                  : ["Terminé", "Commencer"]
            }
          />
          {choisie.status != A_VOIR && <Note oeuvre={choisie} place={ouverte!} />}
          <div className="chips">
            <Bouton onClick={fermer}>{tr("Fermer")}</Bouton>
            <Bouton
              onClick={() => {
                supprimer(ouverte!);
                if (aConfirmer == ouverte) setOuverte(null);
              }}
            >
              {tr(aConfirmer == ouverte ? "Confirmer la suppression" : "Supprimer")}
            </Bouton>
          </div>
        </Volet>
      )}
    </>
  );
}

/** Ma note, de une demie à cinq étoiles. */
function Note({ oeuvre, place }: { oeuvre: Oeuvre; place: number }) {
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

interface ACocherUnTitre {
  titre: string;
  /** Autre nom sous lequel l'œuvre est peut-être déjà là. */
  autre?: string;
  an?: string;
}
const A_COCHER: Record<string, ACocherUnTitre[]> = {
  Film: FILMS.map(film => ({ titre: film.titre, autre: film.anglais, an: film.an })),
  Série: [...SERIES.keys()].map(titre => ({ titre })),
};

const nomDe = (c: ACocherUnTitre) => (anglais() && c.autre) || c.titre;

/** Les films ou les séries les plus connus, à cocher d'un toucher. */
function ACocher({ type }: { type: string }) {
  const { lib = [] } = useJournal(),
    connus = A_COCHER[type],
    memeOeuvre = (o: Oeuvre, c: ACocherUnTitre) =>
      o.type == type && [c.titre, c.autre].includes(o.title) && (!o.an || !c.an || Math.abs(+o.an - +c.an) < 2),
    vue = (c: ACocherUnTitre) => lib.some(o => o.status != A_VOIR && memeOeuvre(o, c)),
    n = connus.filter(vue).length;
  const basculer = (c: ACocherUnTitre) =>
    modifier(j => {
      const liste = (j.lib ??= []),
        place = liste.findIndex(o => memeOeuvre(o, c));
      if (place < 0) liste.push({ type, title: nomDe(c), status: "Terminé", log: {}, ...(c.an && { an: c.an }) });
      else if (liste[place].status == A_VOIR) liste[place].status = "Terminé";
      // Une œuvre suivie jour par jour, notée ou illustrée ne s'efface pas d'un simple toucher.
      else if (!Object.keys(liste[place].log).length && !liste[place].img && !liste[place].note) liste.splice(place, 1);
    });
  return (
    <>
      <h3>{tr(type == "Série" ? "Tu as vu lesquelles ?" : "Tu as vu lesquels ?")}</h3>
      <small>
        {n}/{connus.length} · {tr("parmi les plus connus, touche ceux que tu as vus")}
      </small>
      <div className="chips" style={{ marginTop: 12 }}>
        {connus.map(c => (
          <Bouton key={c.titre} classe="chip" actif={vue(c)} onClick={() => basculer(c)}>
            {nomDe(c)}
          </Bouton>
        ))}
      </div>
    </>
  );
}

/** Les trois points de Letterboxd, pour reconnaître son import d'un coup d'œil. */
const PointsDeLetterboxd = () => (
  <svg viewBox="0 0 36 24" aria-hidden="true">
    <circle cx="9" cy="12" r="7" fill="#ff8000" />
    <circle cx="27" cy="12" r="7" fill="#40bcf4" />
    <circle cx="18" cy="12" r="7" fill="#00e054" />
  </svg>
);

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
  const { jour } = useNavigation(),
    details = detailsDe(useAffiches().details, oeuvre),
    mot = (texte: string) => tr(texte == A_VOIR ? aFaire(oeuvre.type) : texte);
  const noter = (choix: string) =>
    modifier(j => {
      const o = j.lib![place];
      if (choix == A_VOIR) delete o.log[jour];
      else o.log[jour] = choix;
      o.status = ["Terminé", "Arrêté", A_VOIR].includes(choix) ? choix : "En cours";
    });
  return (
    <div className="book">
      <Couverture oeuvre={oeuvre} place={place} />
      <div>
        <div>{oeuvre.title}</div>
        <small>
          {[mot(oeuvre.status), oeuvre.an, details?.par.join(", "), ...(details?.genres ?? []).map(tr)]
            .filter(Boolean)
            .join(" · ")}
        </small>
        <Choix options={options.map(o => [o, mot(o)] as const)} valeur={oeuvre.log[jour]} choisir={noter} />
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

/** Les films vus, leurs notes et ceux à voir, ou les livres lus. Le ZIP de Letterboxd se lit tel quel. */
async function lireLExport(fichier: File) {
  const zip = /\.zip$/i.test(fichier.name) || (await fichier.slice(0, 2).text()) == "PK",
    texte = zip ? await sortirDuZip(fichier, "watched.csv") : await fichier.text(),
    notes = zip ? await sortirDuZip(fichier, "ratings.csv") : null,
    envies = zip ? await sortirDuZip(fichier, "watchlist.csv") : null;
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
  return oeuvres && { vues: oeuvres, envies: (envies && lire(envies)) || [] };
}

function Importer({ type }: { type: string }) {
  const [message, setMessage] = useState(""),
    { nom, appli, page, etapes } = EXPORTS[type];
  const importer = async (e: ChangeEvent<HTMLInputElement>) => {
    const champ = e.target,
      fichier = champ.files?.[0];
    if (!fichier) return;
    const lues = await lireLExport(fichier).catch(() => null);
    // Le même fichier doit pouvoir être choisi deux fois de suite.
    champ.value = "";
    if (!lues) return setMessage(tr("Je ne trouve pas de liste de titres dans ce fichier."));
    let ajoutes = 0,
      enviesAjoutees = 0;
    modifier(j => {
      const lib = (j.lib ??= []),
        connus = new Map(lib.filter(o => o.type == type).map(o => [o.title + "|" + (o.an ?? ""), o]));
      for (const { title, an, note } of lues.vues) {
        // Déjà là, peut-être ajouté à la main sans son année : on complète.
        const connu = connus.get(title + "|" + (an ?? "")) ?? connus.get(title + "|");
        if (connu) {
          Object.assign(connu, an && { an }, note && { note }, connu.status == A_VOIR && { status: "Terminé" });
          continue;
        }
        const nouveau: Oeuvre = { type, title, status: "Terminé", log: {}, ...(an && { an }), ...(note && { note }) };
        connus.set(title + "|" + (an ?? ""), nouveau);
        lib.push(nouveau);
        ajoutes++;
      }
      for (const { title, an } of lues.envies) {
        if (connus.has(title + "|" + (an ?? "")) || connus.has(title + "|")) continue;
        lib.push({ type, title, status: A_VOIR, log: {}, ...(an && { an }) });
        enviesAjoutees++;
      }
    });
    setMessage(
      ajoutes +
        frEn(" titre(s) importé(s).", " title(s) imported.") +
        (enviesAjoutees ? frEn(` Et ${enviesAjoutees} à voir.`, ` And ${enviesAjoutees} to watch.`) : ""),
    );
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
