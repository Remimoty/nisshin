import { useEffect, useState } from "react";
import { Bouton, Message } from "../../composants/Base";
import { Coche } from "../../composants/BarreDeChoix";
import { Saisie } from "../../composants/Saisie";
import {
  activerLesAffiches,
  afficheDe,
  chercherLesAffiches,
  connaitreLImage,
  detailsDe,
  useAffiches,
} from "../../outils/affiches";
import { A_VOIR, useJournal, type Jeu, type Journal, type Oeuvre } from "../../outils/journal";
import { frEn, tr } from "../../outils/langue";
import { gardee } from "../../outils/listesGardees";
import { retenir, seRappeler } from "../../outils/memoire";
import { ajouterLeMorceau, enOeuvre, memeMorceau, oterDUnCote } from "../../outils/morceaux";
import { simplifier } from "../../outils/recit";
import { chercherLesPistes, useBaseOccupee } from "../../outils/sources";
import { Affiche } from "../Etagere";
import { Niveaux } from "./FicheDeMorceau";

/* « Je joue », à partir des albums déjà rangés : on touche l'album, puis les morceaux qu'on joue. Rien ne se cherche avant d'avoir
   touché un album, et seuls son titre et son artiste partent en ligne. */

const OCCUPEE = "La base est occupée, je réessaie…";
const PLUS = 40;
/** Ceux des artistes que je joue déjà d'abord, puis les mieux notés. */
function albumsDe({ lib = [], morceaux = [] }: Journal) {
  const joues = new Set(morceaux.filter(m => m.j && m.par).map(m => simplifier(m.par!).trim())),
    connu = (o: Oeuvre) => +joues.has(simplifier(o.par ?? "").trim());
  return lib
    .filter(o => o.type == "Album" && o.status != A_VOIR)
    .toSorted((a, b) => connu(b) - connu(a) || (a.top ?? 9) - (b.top ?? 9) || (b.note ?? 0) - (a.note ?? 0))
    .slice(0, PLUS);
}

export function DepuisMesAlbums({ ouvrir }: { ouvrir: (album: Oeuvre) => void }) {
  const j = useJournal(),
    { actives, trouvees, details } = useAffiches(),
    [replie, setReplie] = useState(!!seRappeler("albumsReplies")),
    albums = albumsDe(j),
    sansImage = albums
      .filter(o => !o.img && !afficheDe(trouvees, o))
      .map(o => o.title)
      .join("|");
  useEffect(() => {
    if (actives && sansImage && !replie) void chercherLesAffiches(albums);
  }, [actives, sansImage, replie]);
  if (!albums.length) return null;
  return (
    <div className="g panel depuis-mes-albums">
      <div className="entete-de-liste">
        <h3>{tr("Parmi tes albums")}</h3>
        <Bouton
          classe="chip"
          aria-expanded={!replie}
          onClick={() => {
            setReplie(!replie);
            retenir("albumsReplies", replie ? "" : "1");
          }}
        >
          {tr(replie ? "Montrer" : "Replier")}
        </Bouton>
      </div>
      {!replie && (
        <>
          <small>{tr("Touche un album, puis les morceaux que tu joues.")}</small>
          <div className="rangee">
            {albums.map(o => (
              <button key={o.title + "|" + o.par} type="button" onClick={() => ouvrir(o)}>
                <Affiche image={o.img ?? (actives ? afficheDe(trouvees, o) : undefined)} titre={o.title} carree />
                <b>{o.title}</b>
                <small>{o.par ?? detailsDe(details, o)?.par[0]}</small>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/** Ce qui a déjà été lu, tant que l'app reste ouverte. */
const dejaLues = new Map<string, string[]>();

export function PistesDeLAlbum({
  album: o,
  instrument,
  fermer,
}: {
  album: Oeuvre;
  instrument: string;
  fermer: () => void;
}) {
  const { morceaux = [] } = useJournal(),
    { actives, trouvees, details } = useAffiches(),
    par = o.par ?? detailsDe(details, o)?.par[0] ?? "",
    image = o.img ?? (actives ? afficheDe(trouvees, o) : undefined),
    cle = o.title + "|" + par,
    [pistes, setPistes] = useState(dejaLues.get(cle)),
    [etat, setEtat] = useState<"" | "cherche" | "rate">(""),
    occupee = useBaseOccupee(),
    [niveau, setNiveau] = useState(2),
    [aLaMain, setALaMain] = useState(""),
    [message, setMessage] = useState(""),
    /** Ajoutés ici et pas encore retouchés : un second appui les enlève. */
    [neufs, setNeufs] = useState<Record<string, string>>({});
  const chercher = async () => {
    setEtat("cherche");
    try {
      const lues = await gardee(
        "pistes|" + simplifier(cle),
        () => chercherLesPistes(o.title, par),
        l => l.length > 0,
        true,
      );
      if (lues.length) dejaLues.set(cle, lues);
      setPistes(lues);
      setEtat("");
    } catch {
      setEtat("rate");
    }
  };
  useEffect(() => {
    if (actives && !pistes) void chercher();
  }, []);
  const joue = (t: string) => morceaux.find(m => m.j && memeMorceau(m, { t, par })),
    jeu: Jeu = { i: instrument, n: niveau };
  const toucher = (t: string) => {
    setMessage("");
    const la = joue(t);
    if (la) {
      if (neufs[t] != la.id) return setMessage("Tu le joues déjà : change-le depuis sa fiche.");
      oterDUnCote([la.id], "joue");
      const { [t]: _, ...reste } = neufs;
      return setNeufs(reste);
    }
    const id = ajouterLeMorceau({ t, par, alb: o.title, an: o.an }, "joue", jeu);
    if (image) connaitreLImage(enOeuvre({ id, t, par }), image);
    setNeufs({ ...neufs, [t]: id });
  };
  const n = Object.keys(neufs).length;
  return (
    <>
      <div className="tete-d-album">
        <Affiche image={image} titre={o.title} carree />
        <div>
          <h3>{o.title}</h3>
          <small>{[par, o.an].filter(Boolean).join(" · ")}</small>
        </div>
      </div>
      <span className="lab">{tr("Ceux que je touche")}</span>
      <Niveaux valeur={niveau} choisir={setNiveau} />
      {!actives && !pistes && (
        <div className="a-chercher">
          <small>{tr("La liste se cherche en ligne. Seuls l'album et l'artiste sont envoyés.")}</small>
          <Bouton
            onClick={() => {
              activerLesAffiches(true);
              void chercher();
            }}
          >
            {tr("Chercher en ligne")}
          </Bouton>
        </div>
      )}
      {etat == "cherche" && <Message>{tr(occupee ? OCCUPEE : "Je cherche…")}</Message>}
      {etat == "rate" && (
        <div className="a-chercher">
          <Message>{tr("La recherche en ligne ne répond pas.")}</Message>
          <Bouton onClick={chercher}>{tr("Réessayer")}</Bouton>
        </div>
      )}
      {pistes?.length == 0 && <Message>{tr("Je ne trouve pas les morceaux de cet album. Écris-les ici.")}</Message>}
      {pistes?.map((t, i) => (
        <button key={i + t} type="button" className="une-piste" aria-pressed={!!joue(t)} onClick={() => toucher(t)}>
          <small>{i + 1}</small>
          <span>{t}</span>
          <Coche oui={!!joue(t)} />
        </button>
      ))}
      <Message>{tr(message)}</Message>
      {/* Toujours là : une base en ligne n'a pas tout. */}
      <div className="outils">
        <Saisie
          valeur={aLaMain}
          saisir={setALaMain}
          placeholder={tr("Un titre qui manque")}
          aria-label={tr("Un titre qui manque")}
        />
        {aLaMain.trim() && (
          <Bouton
            onClick={() => {
              const t = aLaMain.trim();
              if (!joue(t)) toucher(t);
              if (!pistes?.includes(t)) setPistes([...(pistes ?? []), t]);
              setALaMain("");
            }}
          >
            {tr("Ajouter")}
          </Bouton>
        )}
      </div>
      <div className="chips fin">
        <Bouton id="back" onClick={fermer}>
          {n ? frEn(`Terminé · ${n} ajouté${n > 1 ? "s" : ""}`, `Done · ${n} added`) : tr("Fermer")}
        </Bouton>
      </div>
    </>
  );
}
