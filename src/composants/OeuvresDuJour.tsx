import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { RETOURS_A_LA_LIGNE, type Champ } from "../donnees/themes";
import { Note } from "../pages/Fiches";
import { apprendre, useAffiches } from "../outils/affiches";
import {
  choisirAujourdhui,
  FAITE,
  oublierAujourdhui,
  seFinitEnUneFois,
  seVoitAPlusieurs,
  statutDuJour,
} from "../outils/bibliotheque";
import { enDuree } from "../outils/dates";
import { journal, modifier, reponses, useJournal, type Oeuvre, type Reponse } from "../outils/journal";
import { frEn, langue, tr } from "../outils/langue";
import { useGarde } from "../outils/magasin";
import { proposer, type Proposition } from "../outils/propositions";
import { simplifier } from "../outils/recit";
import { Bouton, Choix } from "./Base";
import { ListeDeChamps } from "./Champs";
import { useEnPartant } from "./enPartant";
import { direOuEtAvecQui, OuEtAvecQui } from "./OuEtAvecQui";
import { QuandVu } from "./QuandVu";
import { Saisie } from "./Saisie";

/** Pour chaque question, les réponses qui parlent d'une œuvre, et son rayon dans la bibliothèque. */
export const RAYONS_DU_JOUR: Record<string, Record<string, string>> = {
  Écrans: { Film: "Film", Série: "Série", Animé: "Animé", "Jeu vidéo": "Jeu", Documentaire: "Film" },
  Lecture: { Livre: "Livre", BD: "Livre" },
  Musique: { "Nouvel album": "Album", "Album intégral": "Album" },
};
/** Les détails, et les réponses sous lesquelles ils se demandent. */
const DETAILS: Record<string, string[]> = {
  "Durée visionnage": ["Jeu vidéo", "Loisir"],
  Pages: ["Livre", "BD", "Article"],
  "Durée lecture": ["Livre", "BD", "Article"],
  "Quel artiste": ["Nouvel artiste"],
  "Quel morceau": ["Nouveau morceau"],
  "Quel concert": ["Concert"],
  "Artiste, album, commentaire": ["Nouvel artiste", "Nouveau morceau", "Pratique", "Concert"],
};
const QUOI: Record<string, string> = {
  ...{ Film: "Quel film ?", Série: "Quelle série ?", Animé: "Quel animé ?", "Jeu vidéo": "Quel jeu ?" },
  ...{ Documentaire: "Quel documentaire ?", Livre: "Quel livre ?", BD: "Quelle BD ?" },
  ...{ "Nouvel album": "Quel nouvel album ?", "Album intégral": "Quel album en entier ?" },
};
const ATTENTE = 550;
const cleDe = (o: Oeuvre) => o.type + "|" + o.title;

/** Ce qui est ouvert : une réponse d'une question, et l'œuvre qu'on remplit. Sans œuvre, on la cherche. */
interface Ouverte {
  champ: string;
  reponse: string;
  oeuvre?: string;
}

/**
 * Ce que j'ai regardé, joué, lu ou écouté ce jour-là. On cherche, on remplit, on valide : il n'en reste qu'une ligne, et la suivante
 * s'ouvre au même endroit. Une seule chose ouverte à la fois, toutes questions confondues. Tout s'écrit dans la bibliothèque.
 */
export function OeuvresDuJour({
  champ,
  valeur,
  theme,
  jour,
  cocher,
}: {
  champ: Champ;
  valeur: Reponse | undefined;
  theme: string;
  jour: string;
  cocher: (choix: string[]) => void;
}) {
  const j = useJournal(),
    { lib = [] } = j,
    { nom } = champ,
    choix = (valeur as string[] | undefined) ?? [],
    rayons = RAYONS_DU_JOUR[nom],
    [laquelle, setLaquelle] = useGarde<Ouverte | null>("oeuvre ouverte", null),
    ouverte = laquelle?.champ == nom ? laquelle : null,
    possibles = Object.keys(rayons),
    /** Un livre et une BD partagent un rayon, pas un champ : chaque œuvre va sous sa réponse, ou sous une autre cochée du même rayon. */
    saReponse = ({ type, k }: Oeuvre) => {
      const siennes = possibles.filter(r => rayons[r] == type),
        cochees = siennes.filter(r => choix.includes(r)),
        liste = cochees.length ? cochees : siennes;
      return k && liste.includes(k) ? k : liste[0];
    },
    duJour = lib
      .map((oeuvre, place) => ({ oeuvre, place }))
      .filter(({ oeuvre: o }) => o.log[jour] && saReponse(o) && (nom != "Musique" || choix.includes(saReponse(o)))),
    enCours = duJour.find(({ oeuvre }) => cleDe(oeuvre) == ouverte?.oeuvre),
    remplis = reponses(j, jour, theme),
    details = champ.sousChamps.filter(c => ouverte && DETAILS[c.nom]?.includes(ouverte.reponse)),
    enLigne = duJour.filter(d => d != enCours),
    faites = [...new Set(duJour.map(({ oeuvre }) => saReponse(oeuvre)))],
    ouvrir = (reponse: string, oeuvre?: string) => setLaquelle({ champ: nom, reponse, oeuvre }),
    fermer = () => setLaquelle(null);
  useEnPartant(() => ouverte && fermer());

  const toucher = (option: string, bouton: HTMLElement) => {
    const demande = option in rayons || Object.values(DETAILS).some(l => l.includes(option)),
      avant = bouton.getBoundingClientRect().top;
    // D'abord refermer : ce qui était tapé là se range avant que les réponses changent.
    flushSync(() => {
      const etait = ouverte?.reponse == option;
      if (!choix.includes(option)) {
        cocher([...choix, option]);
        if (demande) ouvrir(option);
        else fermer();
      } else if (etait) {
        fermer();
        // Ouverte pour rien, et refermée : la réponse s'éteint.
        if (!faites.includes(option) && !detailsRemplis([option]).length) cocher(choix.filter(c => c != option));
      } else if (demande) ouvrir(option);
      else cocher(choix.filter(c => c != option));
    });
    // Une fiche refermée plus haut ferait fuir la bulle sous le doigt.
    const bouge = bouton.getBoundingClientRect().top - avant;
    if (Math.abs(bouge) > 1) scrollBy({ top: bouge, behavior: "instant" });
  };
  const detailsRemplis = (options: string[]) =>
    champ.sousChamps.filter(
      c => remplis[c.nom] != null && remplis[c.nom] !== "" && DETAILS[c.nom]?.some(o => options.includes(o)),
    );
  // Ce qui est écrit hors des œuvres : l'artiste, le concert, le temps passé…
  const notes = detailsRemplis(choix).filter(c => !details.includes(c));
  const supprimer = () => {
    oublierAujourdhui(enCours!.place, jour);
    ouvrir(ouverte!.reponse);
  };
  return (
    <>
      <div className="chips">
        {champ.options.flatMap(option => [
          RETOURS_A_LA_LIGNE[nom]?.includes(option) && <span key={"ligne " + option} className="br" />,
          <Bouton
            key={option}
            classe="chip"
            actif={choix.includes(option)}
            onClick={e => toucher(option, e.currentTarget)}
          >
            {tr(option)}
          </Bouton>,
        ])}
      </div>
      {ouverte && (
        <div className={enCours || !(ouverte.reponse in rayons) ? "oeuvre-du-jour" : "oeuvre-cherchee"}>
          {enCours ? (
            <UneOeuvre {...enCours} jour={jour} />
          ) : (
            ouverte.reponse in rayons && (
              <Chercher
                key={ouverte.reponse}
                champ={nom}
                reponse={ouverte.reponse}
                jour={jour}
                choisie={o => ouvrir(ouverte.reponse, cleDe(o))}
              />
            )
          )}
          {(enCours || !(ouverte.reponse in rayons)) && (
            <>
              {details.length > 0 && <ListeDeChamps champs={details} theme={theme} jour={jour} />}
              <div className="actions">
                {enCours && <Bouton onClick={supprimer}>{tr("Supprimer")}</Bouton>}
                <Bouton classe="btn plein" onClick={fermer}>
                  {frEn("Valider", "Done")}
                </Bouton>
              </div>
            </>
          )}
        </div>
      )}
      {(enLigne.length > 0 || notes.length > 0) && (
        <div className="rangees">
          {enLigne.map(({ oeuvre, place }) => (
            <Ligne
              key={place + oeuvre.title}
              nom={oeuvre.title}
              detail={[
                faites.length > 1 && tr(saReponse(oeuvre)),
                !seFinitEnUneFois(oeuvre.type) && tr(oeuvre.log[jour] == "Continué" ? "J'ai continué" : "Terminé"),
                direOuEtAvecQui(oeuvre, jour, frEn("avec ", "with ")),
                oeuvre.note && "★ " + oeuvre.note.toLocaleString(langue()),
              ]}
              ouvrir={() => ouvrir(saReponse(oeuvre), cleDe(oeuvre))}
            />
          ))}
          {notes
            .filter(c => c.type == "texte")
            .map(c => (
              <Ligne
                key={c.nom}
                nom={String(remplis[c.nom])}
                detail={[tr(DETAILS[c.nom].find(o => choix.includes(o))!)]}
                ouvrir={() => ouvrir(DETAILS[c.nom].find(o => choix.includes(o))!)}
              />
            ))}
          {notes.some(c => c.type != "texte") && (
            <Ligne
              nom={notes
                .filter(c => c.type != "texte")
                .map(
                  c => tr(c.nom) + frEn(" : ", ": ") + (c.type == "duree" ? enDuree(+remplis[c.nom]!) : remplis[c.nom]),
                )
                .join(" · ")}
              detail={[]}
              ouvrir={() => {
                const reponse = DETAILS[notes.find(c => c.type != "texte")!.nom].find(o => choix.includes(o))!,
                  sienne = duJour.find(({ oeuvre }) => saReponse(oeuvre) == reponse);
                ouvrir(reponse, sienne && cleDe(sienne.oeuvre));
              }}
            />
          )}
          {!ouverte && faites.length == 1 && (
            <Bouton classe="une-autre" onClick={() => ouvrir(faites[0])}>
              {tr("+ Ajouter un autre titre")}
            </Bouton>
          )}
        </div>
      )}
    </>
  );
}

/** Ce qui est validé : une ligne, qui se rouvre d'un toucher. */
const Ligne = ({
  nom,
  detail,
  ouvrir,
}: {
  nom: string;
  detail: (string | number | false | undefined)[];
  ouvrir: () => void;
}) => {
  const suite = detail.filter(Boolean).join(" · ");
  return (
    <Bouton
      classe="ligne-rangee"
      aria-label={frEn("Modifier ", "Edit ") + nom + (suite && ", " + suite)}
      onClick={ouvrir}
    >
      <span>
        {nom}
        {suite && <small>{suite}</small>}
      </span>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M6 9l6 6 6-6" />
      </svg>
    </Bouton>
  );
};

function UneOeuvre({ oeuvre, place, jour }: { oeuvre: Oeuvre; place: number; jour: string }) {
  return (
    <>
      <b className="titre-de-fiche">
        {oeuvre.title} {oeuvre.an && <small>{oeuvre.an}</small>}
      </b>
      <QuandVu oeuvre={oeuvre} place={place} />
      {!seFinitEnUneFois(oeuvre.type) && (
        <Choix
          options={(
            [
              ["Continué", "J'ai continué"],
              ["Terminé", "Terminé"],
            ] as const
          ).map(([cle, nom]) => [cle, tr(nom)] as const)}
          valeur={oeuvre.log[jour]}
          choisir={etat => statutDuJour(place, jour, etat)}
        />
      )}
      {seVoitAPlusieurs(oeuvre.type) && <OuEtAvecQui oeuvre={oeuvre} place={place} jour={jour} />}
      <Note oeuvre={oeuvre} place={place} />
      <Saisie
        type="zone"
        lignes={2}
        valeur={oeuvre.avis}
        saisir={avis =>
          modifier(j => {
            if (avis) j.lib![place].avis = avis;
            else delete j.lib![place].avis;
          })
        }
        placeholder={tr("Une scène, une phrase, ton avis…")}
        aria-label={tr("Mon avis")}
      />
    </>
  );
}

/** En cours d'abord ; dès qu'on tape, ma bibliothèque, puis les bibliothèques en ligne si elles sont permises. */
function Chercher({
  champ,
  reponse,
  jour,
  choisie,
}: {
  champ: string;
  reponse: string;
  jour: string;
  choisie: (oeuvre: Oeuvre) => void;
}) {
  const type = RAYONS_DU_JOUR[champ][reponse],
    // Les autres réponses du même rayon : une BD en cours ne s'offre pas sous « Livre ».
    ailleursRange = ({ k }: Oeuvre) => !!k && k != reponse && RAYONS_DU_JOUR[champ][k] == type && champ != "Musique",
    { lib = [] } = useJournal(),
    { actives } = useAffiches(),
    [voulu, setVoulu] = useState(""),
    [enLigne, setEnLigne] = useState<Proposition[]>([]),
    numero = useRef(0),
    /** Le titre est déjà rangé : en partant, il n'y a plus rien à garder. */
    range = useRef(false),
    mot = simplifier(voulu).trim(),
    libres = lib.map((oeuvre, place) => ({ oeuvre, place })).filter(({ oeuvre: o }) => o.type == type && !o.log[jour]),
    miennes = mot
      ? libres.filter(({ oeuvre }) => simplifier(oeuvre.title).includes(mot)).slice(0, 5)
      : libres.filter(({ oeuvre }) => oeuvre.status == "En cours" && !ailleursRange(oeuvre)).slice(0, 8),
    ailleurs = enLigne.filter(
      p => !lib.some(o => o.type == type && simplifier(o.title).trim() == simplifier(p.titre).trim()),
    );
  useEffect(() => {
    const moi = ++numero.current;
    setEnLigne([]);
    if (!actives || mot.length < 2) return;
    const minuterie = setTimeout(() => {
      // Sans réseau, on ajoute le titre tel qu'il est tapé.
      void proposer(type, voulu.trim()).then(
        l => moi == numero.current && setEnLigne(l.slice(0, 5)),
        () => {},
      );
    }, ATTENTE);
    return () => clearTimeout(minuterie);
  }, [mot, type, actives]);
  const garder = (o: Partial<Oeuvre> & { title: string }, place?: number, p?: Proposition) => {
    const oeuvre = choisirAujourdhui(type, o, jour, place, reponse);
    if (p) apprendre(oeuvre, p);
    return oeuvre;
  };
  const choisir = (...quoi: Parameters<typeof garder>) => {
    const oeuvre = garder(...quoi);
    range.current = true;
    (document.activeElement as HTMLElement | null)?.blur();
    choisie(oeuvre);
  };
  const taper = () => {
    const memeTitre = ({ oeuvre }: { oeuvre: Oeuvre }) => simplifier(oeuvre.title).trim() == mot,
      deja = lib.find(o => o.type == type && o.log[jour] && memeTitre({ oeuvre: o })),
      exacte = libres.find(memeTitre);
    if (deja) return deja;
    return voulu.trim() ? garder(exacte?.oeuvre ?? { title: voulu.trim() }, exacte?.place) : undefined;
  };
  const valider = () => {
    const oeuvre = taper();
    if (!oeuvre) return;
    range.current = true;
    choisie(oeuvre);
  };
  // Un titre tapé puis laissé sans valider se garde quand on change de tuile ; pas si l'on a décoché la réponse.
  useEnPartant(() => {
    const cochees = reponses(journal(), jour, "loi")[champ];
    if (!range.current && mot.length > 1 && Array.isArray(cochees) && cochees.includes(reponse)) taper();
  });
  return (
    <>
      <div className="ajout">
        <Saisie
          valeur={voulu}
          saisir={setVoulu}
          placeholder={tr(QUOI[reponse])}
          aria-label={tr(QUOI[reponse])}
          onKeyDown={e => e.key == "Enter" && valider()}
        />
        {voulu.trim() && <Bouton onClick={valider}>{tr("Ajouter")}</Bouton>}
      </div>
      {!mot && miennes.length > 0 && (
        <>
          <span className="lab">{tr("En cours")}</span>
          <div className="chips">
            {miennes.map(({ oeuvre, place }) => (
              <Bouton key={place} classe="chip" onClick={() => choisir(oeuvre, place)}>
                {oeuvre.title}
              </Bouton>
            ))}
          </div>
        </>
      )}
      {mot && (miennes.length > 0 || ailleurs.length > 0) && (
        <div className="trouvees">
          {miennes.map(({ oeuvre, place }) => (
            <Bouton key={place} classe="" onClick={() => choisir(oeuvre, place)}>
              {oeuvre.title} <small>{tr(oeuvre.status == "En cours" ? "En cours" : (FAITE[type] ?? ""))}</small>
            </Bouton>
          ))}
          {ailleurs.map((p, i) => (
            <Bouton
              key={"p" + i}
              classe=""
              onClick={() =>
                choisir(
                  {
                    title: p.titre,
                    ...(p.an && { an: p.an }),
                    ...(p.par[0] && { par: p.par[0] }),
                    ...(p.ref && { ref: p.ref }),
                  },
                  undefined,
                  p,
                )
              }
            >
              {p.titre} {p.an && <small>{p.an}</small>}
            </Bouton>
          ))}
        </div>
      )}
    </>
  );
}
