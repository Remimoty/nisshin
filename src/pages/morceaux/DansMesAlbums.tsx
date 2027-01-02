import { useEffect, useState } from "react";
import { teinte } from "../../composants/Base";
import { Volet } from "../../composants/Volet";
import { useAffiches } from "../../outils/affiches";
import { useJournal, type Morceau, type Oeuvre } from "../../outils/journal";
import { tr } from "../../outils/langue";
import { instrumentHabituel, memeMorceau } from "../../outils/morceaux";
import { apprendreLesPistes, useAlbum, usePistes } from "../../outils/pistes";
import { simplifier } from "../../outils/recit";
import { Affiche } from "../Etagere";
import { albumsDe, DepuisMesAlbums, PistesDeLAlbum } from "./DepuisMesAlbums";

const COMBIEN = 8;
/** La loupe ouverte : mes albums d'abord. Rien de tapé, ils sont en haut du panneau et l'on en touche un ; un
 *  mot, et leurs titres répondent avant la recherche en ligne. */
export function DansMesAlbums({
  mot,
  cote,
  deja,
  ajouter,
}: {
  mot: string;
  cote: "ecoute" | "joue";
  deja: Morceau[];
  ajouter: (m: { t: string; par?: string; alb?: string; an?: string; img?: string }) => void;
}) {
  const j = useJournal(),
    { actives } = useAffiches(),
    enAlbum = useAlbum(),
    pistes = usePistes(),
    [ouvert, setOuvert] = useState<Oeuvre | null>(null),
    albums = albumsDe(j, true).map(enAlbum),
    lesquels = albums.map(a => a.cle).join("\n");
  useEffect(() => apprendreLesPistes(albums, actives), [lesquels, actives]);
  if (!albums.length) return null;
  const sien = mot ? albums.filter(a => simplifier(a.o.title + " " + a.par).includes(mot)) : albums,
    titres = mot
      ? albums
          .flatMap(a => (pistes[a.cle] ?? []).map(t => ({ t, a })))
          .filter(({ t }) => simplifier(t).includes(mot))
          .filter(({ t, a }) => !deja.some(m => memeMorceau(m, { t, par: a.par })))
          .sort((x, y) => +!simplifier(x.t).startsWith(mot) - +!simplifier(y.t).startsWith(mot))
          .slice(0, COMBIEN)
      : [];
  if (!sien.length && !titres.length && !ouvert) return null;
  return (
    <div className={(mot ? "g panel " : "") + "depuis-mes-albums"} style={teinte("#d9a441")}>
      {mot ? <h3>{tr("Dans mes albums")}</h3> : <span className="lab">{tr("Dans mes albums")}</span>}
      {titres.map(({ t, a }) => (
        <button
          key={a.cle + t}
          type="button"
          className="un-morceau"
          onClick={() => ajouter({ t, par: a.par, alb: a.o.title, an: a.o.an, img: a.image })}
        >
          <Affiche image={a.image} titre={a.o.title} carree />
          <span>
            <span>{t}</span>
            <small>{[a.par, a.o.title].filter(Boolean).join(" · ")}</small>
          </span>
          <b>+</b>
        </button>
      ))}
      {sien.length > 0 && <DepuisMesAlbums albums={sien.map(a => a.o)} ouvrir={setOuvert} />}
      {ouvert && (
        <Volet fermer={() => setOuvert(null)} style={teinte("#d9a441")}>
          <PistesDeLAlbum
            album={ouvert}
            cote={cote}
            instrument={instrumentHabituel(j)}
            fermer={() => setOuvert(null)}
          />
        </Volet>
      )}
    </div>
  );
}
