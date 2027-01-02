import { useState, type ChangeEvent } from "react";
import { Bouton, Choix, LienExterne, Message, teinte } from "../../composants/Base";
import { useJournal } from "../../outils/journal";
import { frEn, tr } from "../../outils/langue";
import { simplifier } from "../../outils/recit";
import {
  DESTINATIONS,
  garderLaReserve,
  LIKES,
  nomDeListe,
  sansEdition,
  useReserve,
  type Destination,
  type ListeDeReserve,
  type Reserve,
} from "../../outils/reserve";
import {
  artisteDe,
  comparer,
  completer,
  deviner,
  devinerLAlbum,
  lireLeFichier,
  ranger,
  reprendreLesNumeros,
  sansDoubles,
  type Nouveautes,
  type SortDUnAlbum,
} from "../../outils/tidal";

/* Apporter ses playlists : lire le fichier, demander où va chaque chose quand on n'est pas sûr, et ne ranger qu'à la fin. Une seconde
   fois, seul ce qui est nouveau se demande. */

const COULEUR = "#d9a441",
  SERVICE = "https://www.tunemymusic.com",
  SORTS: [SortDUnAlbum, string][] = [
    ["fait", "Écouté"],
    ["envie", "À écouter"],
    ["non", "Ne pas ranger"],
  ];
type Etape = "fichier" | "bilan" | "listes" | "albums";

const titres = (n: number) => frEn(`${n} titre${n > 1 ? "s" : ""}`, `${n} song${n == 1 ? "" : "s"}`);
const playlists = (n: number) => frEn(`${n} playlist${n > 1 ? "s" : ""}`, `${n} playlist${n == 1 ? "" : "s"}`);

export function Importer({ revoir, fermer }: { revoir: boolean; fermer: () => void }) {
  const j = useJournal(),
    avant = useReserve(),
    [etape, setEtape] = useState<Etape>(revoir && avant ? "listes" : "fichier"),
    [message, setMessage] = useState(""),
    [neuve, setNeuve] = useState<Reserve | null>(revoir ? avant : null),
    [quoi, setQuoi] = useState<Nouveautes | null>(null),
    [dest, setDest] = useState<Record<string, Destination>>(() => (revoir ? { ...j.reserve?.dest } : {})),
    [albums, setAlbums] = useState<Record<string, SortDUnAlbum>>({}),
    /** Les artistes : tous, ceux qui ont des préférés, ou un par un. */
    [artistes, setArtistes] = useState<"tous" | "pref" | "un">("tous"),
    [sansEux, setSansEux] = useState<Set<string>>(new Set()),
    /** Les playlists absentes du nouveau fichier. */
    [garderLesAutres, setGarderLesAutres] = useState(false),
    [verifier, setVerifier] = useState(false);

  const lire = async (e: ChangeEvent<HTMLInputElement>) => {
    const champ = e.target,
      fichier = champ.files?.[0];
    if (!fichier) return;
    setMessage("Je lis…");
    const r = await fichier
      .text()
      .then(texte => {
        const lu = lireLeFichier(texte);
        return lu && sansDoubles(reprendreLesNumeros(lu, avant, j.reserve?.ote), j.reserve?.ote);
      })
      .catch(() => null);
    champ.value = "";
    if (!r) return setMessage("Je ne reconnais pas ce fichier. Il faut le CSV de toute ta bibliothèque.");
    setMessage("");
    const q = comparer(avant, r, j);
    setNeuve(r);
    setQuoi(q);
    setDest(Object.fromEntries(q.listes.map(l => [l.n, deviner(r, l)])));
    setAlbums(Object.fromEntries(q.albums.map(a => [a[0], devinerLAlbum(r, a)])));
    // Un fichier bien plus petit ne contient sans doute qu'une partie : par défaut, rien ne disparaît.
    setGarderLesAutres(!!avant && q.disparues.length > avant.listes.length * 0.3);
    setEtape(avant ? "bilan" : "listes");
    scrollTo(0, 0);
  };
  const listes = revoir ? (neuve?.listes.filter(l => l.n != LIKES) ?? []) : (quoi?.listes ?? []),
    sures = listes.filter(l => neuve && artisteDe(neuve, l)),
    incertaines = listes.filter(l => !sures.includes(l)),
    resteAlbums = !revoir && !!quoi && (quoi.albums.length > 0 || quoi.artistes.length > 0),
    aller = (e: Etape) => {
      setEtape(e);
      scrollTo(0, 0);
    };
  const finir = async () => {
    const r = completer(neuve!, avant, garderLesAutres ? (quoi?.disparues ?? []) : []),
      prefs = new Set(
        r.listes
          .filter(l => (dest[l.n] ?? j.reserve?.dest?.[l.n]) == "pref")
          .map(l => simplifier(artisteDe(r, l) ?? "")),
      );
    await garderLaReserve(r).catch(() => {});
    ranger(r, {
      dest,
      albums,
      sansEux:
        artistes == "tous"
          ? []
          : (quoi?.artistes ?? []).filter(a => (artistes == "un" ? sansEux.has(a) : !prefs.has(simplifier(a)))),
    });
    fermer();
    scrollTo(0, 0);
  };
  const suite = () =>
      etape == "bilan" && listes.length
        ? aller("listes")
        : resteAlbums && etape != "albums"
          ? aller("albums")
          : void finir(),
    dernier = etape == "albums" || !resteAlbums;
  const retour =
    etape == "albums"
      ? () => aller(listes.length ? "listes" : "bilan")
      : etape == "listes" && quoi && avant
        ? () => aller("bilan")
        : fermer;

  const uneListe = (l: ListeDeReserve) => {
    const lui = artisteDe(neuve!, l);
    return (
      <div key={l.n} className="ou-va">
        <b>
          {nomDeListe(l.n, neuve!.listes)}
          <small>
            {[lui && simplifier(lui) != simplifier(l.n) && lui, titres(l.ids.length)].filter(Boolean).join(" · ")}
          </small>
        </b>
        <Choix
          // « Ses préférés » n'a de sens que pour une playlist consacrée à quelqu'un.
          options={DESTINATIONS.filter(([d]) => d != "pref" || lui || dest[l.n] == d).map(
            ([d, nom]) => [d, tr(nom)] as const,
          )}
          valeur={dest[l.n]}
          choisir={d => setDest({ ...dest, [l.n]: d })}
        />
      </div>
    );
  };
  const tousLesAlbums = (sort: SortDUnAlbum) => setAlbums(Object.fromEntries(quoi!.albums.map(a => [a[0], sort])));
  const rienDeNeuf = quoi && !listes.length && !resteAlbums && !quoi.ajoutes && !quoi.partis && !quoi.disparues.length;
  return (
    <div className="importer" style={teinte(COULEUR)}>
      {etape == "fichier" && (
        <div className="g panel">
          <h3>{tr("Importer mes playlists")}</h3>
          <p>
            {tr(
              "Tidal ne semble pas donner de fichier. Un site comme TuneMyMusic le fait pour toi : connecte ton compte, choisis tout, puis l'export vers un fichier, en CSV.",
            )}
          </p>
          <div className="chips">
            <LienExterne className="btn" vers={SERVICE}>
              {frEn("Ouvrir ", "Open ") + "TuneMyMusic"}
            </LienExterne>
          </div>
          <p>{tr("Reviens ensuite avec le fichier. Il est lu ici, et rien ne part en ligne.")}</p>
          <label className="btn wide start">
            <input type="file" hidden accept=".csv,text/csv" aria-label={tr("Choisir mon fichier")} onChange={lire} />
            {tr("Choisir mon fichier")}
          </label>
          <Message>{tr(message)}</Message>
          <small>{tr("Une fois l'export fini, tu peux retirer l'accès de ce site à ton compte.")}</small>
        </div>
      )}
      {etape == "bilan" && quoi && (
        <div className="g panel">
          <h3>{tr("Ce qui a changé")}</h3>
          {rienDeNeuf && <p>{tr("Rien de nouveau depuis la dernière fois.")}</p>}
          <ul className="ce-qui-a-change">
            {quoi.ajoutes > 0 && (
              <li>{titres(quoi.ajoutes) + frEn(" de plus dans tes playlists", " more in your playlists")}</li>
            )}
            {quoi.partis > 0 && (
              <li>
                {titres(quoi.partis) +
                  frEn(
                    quoi.partis > 1
                      ? " n'y sont plus : ils les quittent ici aussi"
                      : " n'y est plus : il la quitte ici aussi",
                    " gone: removed here too",
                  )}
              </li>
            )}
            {listes.length > 0 && <li>{playlists(listes.length) + frEn(" à ranger", " to sort")}</li>}
            {quoi.albums.length > 0 && (
              <li>
                {frEn(
                  `${quoi.albums.length} album${quoi.albums.length > 1 ? "s" : ""} à ranger`,
                  `${quoi.albums.length} albums to sort`,
                )}
              </li>
            )}
            {quoi.artistes.length > 0 && (
              <li>
                {frEn(
                  `${quoi.artistes.length} artiste${quoi.artistes.length > 1 ? "s" : ""} de plus`,
                  `${quoi.artistes.length} more artists`,
                )}
              </li>
            )}
          </ul>
          {quoi.disparues.length > 0 && (
            <>
              <p>
                {playlists(quoi.disparues.length) + frEn(" ne sont pas dans ce fichier : ", " not in this file: ")}
                {quoi.disparues
                  .map(l => nomDeListe(l.n, avant!.listes))
                  .slice(0, 6)
                  .join(", ")}
                {quoi.disparues.length > 6 && "…"}
              </p>
              <Choix
                options={[
                  [true, tr("Les garder")],
                  [false, tr("Les enlever")],
                ]}
                valeur={garderLesAutres}
                choisir={setGarderLesAutres}
              />
            </>
          )}
          <small>{tr("Tes notes, tes morceaux et ce que tu as déjà rangé ne bougent pas.")}</small>
        </div>
      )}
      {etape == "listes" && (
        <>
          {sures.length > 0 && (
            <div className="g panel">
              <h3>{tr("Où vont tes playlists ?")}</h3>
              <button
                type="button"
                className="une-piste"
                aria-expanded={verifier}
                onClick={() => setVerifier(!verifier)}
              >
                <span>
                  {playlists(sures.length) + frEn(" d'un seul artiste", " of a single artist")}
                  <small>{tr("Tes préférés de chacun, sur sa page")}</small>
                </span>
                <em>{tr(verifier ? "Replier" : "Vérifier")}</em>
              </button>
              {verifier && sures.map(uneListe)}
            </div>
          )}
          {incertaines.length > 0 && (
            <div className="g panel">
              <h3>
                {revoir
                  ? tr("Les autres")
                  : frEn(`${incertaines.length} où je ne suis pas sûr`, `${incertaines.length} I'm not sure about`)}
              </h3>
              <small>{tr("J'ai mis une première idée. Change ce qui ne va pas.")}</small>
              {incertaines.map(uneListe)}
            </div>
          )}
        </>
      )}
      {etape == "albums" && quoi && (
        <>
          {quoi.albums.length > 0 && (
            <div className="g panel">
              <h3>{frEn(`Tes albums likés · ${quoi.albums.length}`, `Your liked albums · ${quoi.albums.length}`)}</h3>
              <small>
                {tr("« Écouté » si tu aimes déjà un de ses titres, « À écouter » sinon. Touche pour changer.")}
              </small>
              <div className="chips">
                <Bouton classe="chip" onClick={() => tousLesAlbums("fait")}>
                  {tr("Tous écoutés")}
                </Bouton>
                <Bouton classe="chip" onClick={() => tousLesAlbums("envie")}>
                  {tr("Tous à écouter")}
                </Bouton>
                <Bouton classe="chip" onClick={() => tousLesAlbums("non")}>
                  {tr("N'en ranger aucun")}
                </Bouton>
              </div>
              {quoi.albums.map(([id, titre, par]) => {
                const k = SORTS.findIndex(([s]) => s == albums[id]);
                return (
                  <button
                    key={id}
                    type="button"
                    className="une-piste"
                    onClick={() => setAlbums({ ...albums, [id]: SORTS[(k + 1) % SORTS.length][0] })}
                  >
                    <span>
                      {sansEdition(titre)}
                      <small>{par}</small>
                    </span>
                    <span className={"chip sort-" + albums[id] + (albums[id] == "fait" ? " on" : "")}>
                      {tr(SORTS[k][1])}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
          {quoi.artistes.length > 0 && (
            <div className="g panel">
              <h3>
                {frEn(`Tes artistes likés · ${quoi.artistes.length}`, `Your liked artists · ${quoi.artistes.length}`)}
              </h3>
              <small>{tr("Chacun aura sa page, avec tes préférés et ses albums.")}</small>
              <Choix
                options={[
                  ["tous", tr("Tous")],
                  ["pref", tr("Seulement ceux d'une playlist")],
                  ["un", tr("Un par un")],
                ]}
                valeur={artistes}
                choisir={setArtistes}
              />
              {artistes == "un" && (
                <div className="chips">
                  {quoi.artistes.map(a => (
                    <Bouton
                      key={a}
                      classe="chip"
                      actif={!sansEux.has(a)}
                      onClick={() => {
                        const s = new Set(sansEux);
                        if (!s.delete(a)) s.add(a);
                        setSansEux(s);
                      }}
                    >
                      {a}
                    </Bouton>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
      <div className="chips suite">
        {etape != "fichier" && (
          <Bouton onClick={suite}>
            {tr(
              revoir
                ? "Valider"
                : dernier && etape != "bilan"
                  ? "Ranger tout ça"
                  : rienDeNeuf
                    ? "Terminé"
                    : "Continuer",
            )}
          </Bouton>
        )}
        <Bouton id="back" onClick={retour}>
          {tr(retour == fermer ? "Annuler" : "Retour")}
        </Bouton>
      </div>
    </div>
  );
}
