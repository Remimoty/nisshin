import { useEffect, useState } from "react";
import { Bouton, Message } from "../../composants/Base";
import { activerLesAffiches, afficheDe, chercherLesAffiches, detailsDe, useAffiches } from "../../outils/affiches";
import { A_VOIR, useJournal, type Journal, type Oeuvre } from "../../outils/journal";
import { tr } from "../../outils/langue";
import { pistesDe, useAlbum, usePistes } from "../../outils/pistes";
import { simplifier } from "../../outils/recit";
import { useBaseOccupee } from "../../outils/sources";
import { Affiche } from "../Etagere";
import { ListeACocher } from "../musique/ListeACocher";

/* « Je joue », à partir des albums déjà rangés : on touche l'album, puis les morceaux qu'on joue. Rien ne se cherche avant d'avoir
   touché un album, et seuls son titre et son artiste partent en ligne. */

const OCCUPEE = "La base est occupée, je réessaie…";
const PLUS = 40;
/** Ceux des artistes que je joue déjà d'abord, puis les mieux notés. tous : ceux à écouter aussi, quand on cherche un titre. */
export function albumsDe({ lib = [], morceaux = [] }: Journal, tous = false) {
  const joues = new Set(morceaux.filter(m => m.j && m.par).map(m => simplifier(m.par!).trim())),
    connu = (o: Oeuvre) => +joues.has(simplifier(o.par ?? "").trim());
  return lib
    .filter(o => o.type == "Album" && (tous || o.status != A_VOIR))
    .toSorted((a, b) => connu(b) - connu(a) || (a.top ?? 9) - (b.top ?? 9) || (b.note ?? 0) - (a.note ?? 0))
    .slice(0, tous ? undefined : PLUS);
}

export function DepuisMesAlbums({
  ouvrir,
  albums: choisis,
}: {
  ouvrir: (album: Oeuvre) => void;
  /** Ceux-là seulement. */
  albums?: Oeuvre[];
}) {
  const j = useJournal(),
    { actives, trouvees, details } = useAffiches(),
    albums = (choisis ?? albumsDe(j)).slice(0, PLUS),
    sansImage = albums
      .filter(o => !o.img && !afficheDe(trouvees, o))
      .map(o => o.title)
      .join("|");
  useEffect(() => {
    if (actives && sansImage) void chercherLesAffiches(albums);
  }, [actives, sansImage]);
  return (
    <div className="rangee">
      {albums.map(o => (
        <button key={o.title + "|" + o.par} type="button" onClick={() => ouvrir(o)}>
          <Affiche image={o.img ?? (actives ? afficheDe(trouvees, o) : undefined)} titre={o.title} carree />
          <b>{o.title}</b>
          <small>{o.par ?? detailsDe(details, o)?.par[0]}</small>
        </button>
      ))}
    </div>
  );
}

export function PistesDeLAlbum({
  album: o,
  cote = "joue",
  instrument,
  fermer,
}: {
  album: Oeuvre;
  cote?: "ecoute" | "joue";
  instrument: string;
  fermer: () => void;
}) {
  const { actives } = useAffiches(),
    album = useAlbum()(o),
    { par, image } = album,
    connues = usePistes()[album.cle],
    /** Cherchées ici, et introuvables. */
    [vaines, setVaines] = useState(false),
    pistes = connues ?? (vaines ? [] : undefined),
    [etat, setEtat] = useState<"" | "cherche" | "rate">(""),
    occupee = useBaseOccupee();
  const chercher = async () => {
    setEtat("cherche");
    try {
      setVaines(!(await pistesDe(album)).length);
      setEtat("");
    } catch {
      setEtat("rate");
    }
  };
  useEffect(() => {
    if (actives && !pistes) void chercher();
  }, []);
  return (
    <ListeACocher
      tete={
        <div className="tete-d-album">
          <Affiche image={image} titre={o.title} carree />
          <div>
            <h3>{o.title}</h3>
            <small>{[par, o.an].filter(Boolean).join(" · ")}</small>
          </div>
        </div>
      }
      numeros
      pistes={pistes?.map(t => ({ t, par, alb: o.title, an: o.an }))}
      neuf={{ par, alb: o.title, an: o.an }}
      {...{ image, cote, instrument, fermer }}
    >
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
    </ListeACocher>
  );
}
