import { useMemo, type ReactNode } from "react";
import { TableauDuMois } from "../animations/TableauDuMois";
import { Bouton, Choix, teinte } from "../composants/Base";
import { EnTete } from "../composants/EnTete";
import { arrondi, dateEntiere, enDuree, periode, jourEcrit, nomDuMois } from "../outils/dates";
import { tableauDuMois } from "../outils/habitudes";
import { useJournal } from "../outils/journal";
import { frEn, langue, tr } from "../outils/langue";
import { composer, editions, type Edition } from "../outils/livre";
import { garder, useGarde } from "../outils/magasin";
import { Picto } from "../composants/Picto";
import { filmPossible } from "../film/scenario";
import { allerVoir, FILM, LIVRE } from "../outils/navigation";
import { sorteDe } from "../outils/graines";
import { usePhotos } from "../outils/photos";
import { telephone } from "../outils/telephone";
import { dureeDuVoyage } from "../outils/voyages";

const COULEUR = "#2a9d8f",
  PODIUMS = [
    ["Film", "Films"],
    ["Série", "Séries"],
    ["Animé", "Animés"],
    ["Jeu", "Jeux vidéo"],
    ["Livre", "Livres"],
    ["Album", "Albums"],
  ];

/** Une saison ou une année à relire, et à garder en PDF. */
export function Livre() {
  const j = useJournal(),
    photos = usePhotos(),
    toutes = useMemo(() => editions(j), [j]),
    [choisie, setChoisie] = useGarde("édition du livre", ""),
    edition = toutes.find(e => e.cle == choisie) ?? toutes[0];
  const imprimer = () => {
    const nom = "Nisshin " + edition.nom;
    if (telephone?.imprimer) telephone.imprimer(nom);
    else print();
  };
  return (
    <>
      <EnTete page={LIVRE} titre="Mon livre" />
      {!edition ? (
        <p>{tr("Il s'écrira tout seul, avec tes journées.")}</p>
      ) : (
        <>
          <div className="editions">
            <Choix
              options={toutes.map(e => [e.cle, e.nom] as const)}
              valeur={edition.cle}
              choisir={setChoisie}
              couleur={COULEUR}
            />
          </div>
          <Pages edition={edition} />
          {filmPossible(photos, edition) && (
            <Bouton
              classe="btn wide avec-dessin"
              onClick={() => {
                garder("édition du film", edition.cle);
                allerVoir(FILM);
              }}
            >
              <Picto nom="film" /> {tr("En faire un film")}
            </Bouton>
          )}
          <Bouton classe="btn wide" onClick={imprimer}>
            {tr("Garder en PDF")}
          </Bouton>
        </>
      )}
    </>
  );
}

const Chapitre = ({ titre, children }: { titre: string; children: ReactNode }) => (
  <section>
    <h2>{titre}</h2>
    {children}
  </section>
);

const Citation = ({ jour, texte }: { jour: string; texte: string }) => (
  <blockquote>
    {texte}
    <small>{jourEcrit(jour)}</small>
  </blockquote>
);

function Pages({ edition }: { edition: Edition }) {
  const j = useJournal(),
    photos = usePhotos(),
    livre = useMemo(() => composer(j, edition, photos), [j, edition, photos]),
    n = dureeDuVoyage({ du: edition.debut, au: edition.fin }),
    duVoyage: [string, string][] = [
      [String(n), tr(n > 1 ? "jours" : "jour")],
      ...(livre.combienDePhotos ? [[String(livre.combienDePhotos), tr("photos")] as [string, string]] : []),
      ...(livre.rencontres ? [[String(livre.rencontres), tr("personnes vues")] as [string, string]] : []),
    ],
    deLaSaison: [string, string][] = [
      [String(livre.jours), tr("jours écrits")],
      ...(livre.habitudes ? [[String(livre.habitudes), tr("habitudes faites")] as [string, string]] : []),
      ...(livre.sommeil ? [[enDuree(Math.round(livre.sommeil)), tr("de sommeil par nuit")] as [string, string]] : []),
      ...(livre.note
        ? [[arrondi(livre.note).toLocaleString(langue()) + "/10", tr("en moyenne")] as [string, string]]
        : []),
    ],
    chiffres = edition.voyage ? duVoyage : deLaSaison;
  return (
    <article className="livre" style={teinte(COULEUR)}>
      <header>
        <small>日新</small>
        <h1>{edition.nom}</h1>
        {edition.voyage && <p>{periode(edition.debut, edition.fin)}</p>}
        {j.name && <p>{j.name}</p>}
      </header>
      <div className="chiffres-du-livre">
        {chiffres.map(([valeur, nom]) => (
          <div key={nom}>
            <b>{valeur}</b>
            <small>{nom}</small>
          </div>
        ))}
      </div>
      {livre.photos.length > 0 && (
        <Chapitre titre={tr("En images")}>
          <div className="planche">
            {livre.photos.map(({ jour, image }) => (
              <img key={jour} src={image} alt={jourEcrit(jour)} />
            ))}
          </div>
        </Chapitre>
      )}
      {livre.recits.length > 0 && (
        <Chapitre titre={tr("Jour après jour")}>
          {livre.recits.map((r, i) => (
            <Citation key={i} {...r} />
          ))}
        </Chapitre>
      )}
      {edition.voyage && !livre.recits.length && !livre.photos.length && (
        <p>{tr("Rien encore. Ce carnet se remplira avec tes journées.")}</p>
      )}
      {(edition.voyage ? [] : livre.mois).map(({ mois, peint, moments }) => (
        <Chapitre key={mois} titre={nomDuMois(mois)}>
          {peint && <TableauDuMois {...tableauDuMois(j, mois)} nom={nomDuMois(mois)} />}
          {moments.map(m => (
            <Citation key={m.jour} {...m} />
          ))}
          {!peint && !moments.length && <p>{tr("Un mois discret.")}</p>}
        </Chapitre>
      ))}
      {!edition.voyage && livre.semaines.length > 0 && (
        <Chapitre titre={tr("Ce que j'ai gardé")}>
          {livre.semaines.map(s => (
            <blockquote key={s.jour}>
              {s.texte}
              <small>{frEn("Semaine du ", "Week of ") + dateEntiere(s.jour)}</small>
            </blockquote>
          ))}
        </Chapitre>
      )}
      {livre.gens.length > 0 && (
        <Chapitre titre={tr("Avec")}>
          <p className="gens">
            {livre.gens.map(([nom, fois]) => (
              <span key={nom}>
                {nom} <small>× {fois}</small>
              </span>
            ))}
          </p>
        </Chapitre>
      )}
      {livre.reves.length > 0 && (
        <Chapitre titre={tr("Mes rêves")}>
          {livre.reves.map(r => (
            <Citation key={r.jour} {...r} />
          ))}
        </Chapitre>
      )}
      {livre.oeuvres.length > 0 && (
        <Chapitre titre={tr("Lu, vu")}>
          {livre.oeuvres.map(o => (
            <p key={o.type + o.title}>
              {o.title} <small>{o.note && "★ " + o.note.toLocaleString(langue())}</small>
              {o.avis && <i> {o.avis}</i>}
            </p>
          ))}
        </Chapitre>
      )}
      {PODIUMS.map(([type, nom]) => {
        const top = livre.podiums.filter(o => o.type == type);
        return (
          top.length > 0 && (
            <Chapitre key={type} titre={frEn("Top 5 · ", "Top 5 · ") + tr(nom)}>
              <ol>
                {top.map(o => (
                  <li key={o.title} value={o.top}>
                    {o.title}
                  </li>
                ))}
              </ol>
            </Chapitre>
          )
        );
      })}
      {livre.graines.length > 0 && (
        <Chapitre titre={tr(livre.graines.every(g => sorteDe(g) == "film") ? "Graines de films" : "Mes graines")}>
          {livre.graines.map(g => (
            <p key={g.id}>{g.x}</p>
          ))}
        </Chapitre>
      )}
    </article>
  );
}
