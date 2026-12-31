import { useEffect, useRef, useState } from "react";
import { aUneFiche, estPour, SORTES } from "../donnees/fois";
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
import { journal, modifier, reponses, useJournal, type Oeuvre, type Reponse } from "../outils/journal";
import { ajouterUneFois, changerUneFois, direLaFois, estVide, foisDu, oterUneFois } from "../outils/fois";
import { frEn, langue, tr } from "../outils/langue";
import { proposer, type Proposition } from "../outils/propositions";
import { simplifier } from "../outils/recit";
import { Bouton, Choix } from "./Base";
import { ReponseDuChamp } from "./Champs";
import { Actions, Ligne, sansBouger, useOuverte } from "./LigneRangee";
import { UneFois } from "./PlusieursFois";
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
const QUOI: Record<string, string> = {
  ...{ Film: "Quel film ?", Série: "Quelle série ?", Animé: "Quel animé ?", "Jeu vidéo": "Quel jeu ?" },
  ...{ Documentaire: "Quel documentaire ?", Livre: "Quel livre ?", BD: "Quelle BD ?" },
  ...{ "Nouvel album": "Quel nouvel album ?", "Album intégral": "Quel album en entier ?" },
};
const ATTENTE = 550;
const cleDe = (o: Oeuvre) => o.type + "|" + o.title;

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
    cle = theme + "|" + nom,
    [laquelle, setLaquelle] = useOuverte(),
    ouverte = laquelle?.cle == cle ? laquelle : null,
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
    enLigne = duJour.filter(d => d != enCours),
    faites = [...new Set(duJour.map(({ oeuvre }) => saReponse(oeuvre)))],
    fois = foisDu(j, jour, cle),
    /** Les pages ou le temps d'une œuvre ; d'avant les fiches, ils n'ont que sa réponse. */
    foisDe = (o: Oeuvre) =>
      fois.find(f => f.w == cleDe(o)) ??
      fois.find(f => !f.w && f.o == saReponse(o) && duJour.find(d => saReponse(d.oeuvre) == f.o)?.oeuvre == o),
    prises = new Set(duJour.map(({ oeuvre }) => foisDe(oeuvre))),
    seules = fois.filter(f => !f.w && !prises.has(f) && (!(f.o! in rayons) || !estVide(f))),
    foisOuverte = seules.find(f => ouverte?.fois == f.id),
    ouvrir = (reponse: string, oeuvre?: string) => setLaquelle({ cle, reponse, oeuvre }),
    fermer = () => setLaquelle(null);
  useEnPartant(() => ouverte && fermer());

  const toucher = (option: string) => {
    const etait = ouverte?.reponse == option,
      allumee = choix.includes(option);
    if (option in rayons) {
      if (!allumee) cocher([...choix, option]);
      else if (etait) {
        fermer();
        // Ouverte pour rien, et refermée : la réponse s'éteint.
        if (!faites.includes(option) && !fois.some(f => f.o == option && !estVide(f)))
          cocher(choix.filter(c => c != option));
        return;
      }
      return ouvrir(option);
    }
    if (!aUneFiche(cle, option)) {
      fermer();
      return cocher(allumee ? choix.filter(c => c != option) : [...choix, option]);
    }
    const siennes = seules.filter(f => f.o == option);
    if (etait) {
      fermer();
      if (foisOuverte && estVide(foisOuverte) && siennes.length == 1) oterUneFois(jour, cle, foisOuverte.id);
      return;
    }
    setLaquelle({ cle, reponse: option, fois: siennes.find(estVide)?.id ?? ajouterUneFois(jour, cle, option) });
  };
  const supprimer = () => {
    const sienne = foisDe(enCours!.oeuvre);
    if (sienne) oterUneFois(jour, cle, sienne.id);
    oublierAujourdhui(enCours!.place, jour);
    ouvrir(ouverte!.reponse!);
  };
  /** Les pages ou le temps vont avec l'œuvre : deux livres le même jour ne se mélangent plus. */
  const detailler = (o: Oeuvre, detail: string, x: Reponse | null) => {
    const w = cleDe(o),
      id = foisDe(o)?.id ?? ajouterUneFois(jour, cle, saReponse(o), { w });
    changerUneFois(jour, cle, id, f => {
      f.w = w;
      if (x == null || x === "") delete f.r[detail];
      else f.r[detail] = x;
    });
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
            onClick={e => sansBouger(e.currentTarget, () => toucher(option))}
          >
            {tr(option)}
          </Bouton>,
        ])}
      </div>
      {foisOuverte && (
        <UneFois
          key={foisOuverte.id}
          champ={champ}
          cle={cle}
          theme={theme}
          jour={jour}
          f={foisOuverte}
          fermer={fermer}
        />
      )}
      {enCours && (
        <div className="oeuvre-du-jour">
          <UneOeuvre {...enCours} jour={jour} />
          {champ.sousChamps
            .filter(c => estPour(cle, c.nom, ouverte!.reponse) && SORTES[cle].pour?.[c.nom])
            .filter(() => ouverte!.reponse! in rayons && nom != "Musique")
            .map(c => (
              <div key={c.nom} className="detail">
                <span className="lab">{tr(c.nom)}</span>
                <ReponseDuChamp
                  champ={c}
                  theme={theme}
                  jour={jour}
                  valeur={foisDe(enCours.oeuvre)?.r[c.nom]}
                  changer={x => detailler(enCours.oeuvre, c.nom, x)}
                />
              </div>
            ))}
          <Actions supprimer={supprimer} valider={fermer} />
        </div>
      )}
      {ouverte?.reponse && ouverte.reponse in rayons && !enCours && !foisOuverte && (
        <div className="oeuvre-cherchee">
          <Chercher
            key={ouverte.reponse}
            champ={nom}
            reponse={ouverte.reponse}
            jour={jour}
            choisie={o => ouvrir(ouverte.reponse!, cleDe(o))}
          />
        </div>
      )}
      {(enLigne.length > 0 || seules.some(f => f != foisOuverte)) && (
        <div className="rangees">
          {enLigne.map(({ oeuvre, place }) => (
            <Ligne
              key={place + oeuvre.title}
              nom={oeuvre.title}
              detail={[
                faites.length > 1 && tr(saReponse(oeuvre)),
                !seFinitEnUneFois(oeuvre.type) && tr(oeuvre.log[jour] == "Continué" ? "J'ai continué" : "Terminé"),
                direOuEtAvecQui(oeuvre, jour, frEn("avec ", "with ")),
                ...(foisDe(oeuvre) ? direLaFois(cle, foisDe(oeuvre)!).detail : []),
                oeuvre.note && "★ " + oeuvre.note.toLocaleString(langue()),
              ]}
              ouvrir={() => ouvrir(saReponse(oeuvre)!, cleDe(oeuvre))}
            />
          ))}
          {seules
            .filter(f => f != foisOuverte)
            .map(f => (
              <Ligne key={f.id} {...direLaFois(cle, f)} ouvrir={() => setLaquelle({ cle, reponse: f.o, fois: f.id })} />
            ))}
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
