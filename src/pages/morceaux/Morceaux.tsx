import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { LE_TEMPS_DE_REPRENDRE, BarreDeChoix, Coche, Repris } from "../../composants/BarreDeChoix";
import { Bouton, Choix, teinte } from "../../composants/Base";
import { Dessin, Picto } from "../../composants/Picto";
import { Saisie } from "../../composants/Saisie";
import { Volet } from "../../composants/Volet";
import { activerLesAffiches, chercherLesAffiches, connaitreLImage, useAffiches } from "../../outils/affiches";
import { modifier, useJournal, type Journal, type Morceau } from "../../outils/journal";
import { frEn, langue, tr } from "../../outils/langue";
import { useGarde } from "../../outils/magasin";
import { retenir, seRappeler } from "../../outils/memoire";
import {
  ajouterLeMorceau,
  aRejouer,
  derniereFoisJoue,
  direLaDerniereFois,
  enOeuvre,
  instrumentHabituel,
  niveauDe,
  nomDAccordage,
  nomDe,
  oterDUnCote,
  useImageDeMorceau,
} from "../../outils/morceaux";
import { oublierLeMorceau } from "../../outils/prises";
import { simplifier } from "../../outils/recit";
import { ambiancesDe, useMaReserve } from "../../outils/reserve";
import { chercherDesTitres } from "../../outils/sources";
import { Affiche, Appui } from "../Etagere";
import { combienDe } from "../Remplir";
import { Notes } from "./Accordages";
import { Ambiance } from "../musique/Ambiance";
import { AjouterCeQueJeJoue } from "../musique/AjouterCeQueJeJoue";
import { DansMaReserve } from "../musique/DansMaReserve";
import { FicheDeMorceau } from "./FicheDeMorceau";
import { MesInstruments, Vignette } from "./Instruments";

const COULEUR = "#d9a441",
  AMBIANCES_MONTREES = 5;
type Cote = "ecoute" | "joue";
interface Vue {
  /** Serrée : une ligne par morceau, sans image. */
  serre: boolean;
  tri: string;
}
const TRIS: Record<Cote, [string, string][]> = {
    ecoute: [
      ["", "Ajout"],
      ["note", "Note"],
      ["par", "Artiste"],
      ["titre", "Titre"],
    ],
    joue: [
      ["niveau", "Niveau"],
      ["fois", "Dernière fois"],
      ["par", "Artiste"],
      ["titre", "Titre"],
      ["accord", "Accordage"],
    ],
  },
  GROUPES = ["Envie d'apprendre", "J'apprends", "Je les joue", "Par cœur"];

function useVue(cote: Cote) {
  const [vues, setVues] = useState<Record<Cote, Vue>>(() => {
    const depart = { ecoute: { serre: false, tri: "" }, joue: { serre: false, tri: "niveau" } };
    try {
      return { ...depart, ...JSON.parse(seRappeler("vueMorceaux") ?? "{}") };
    } catch {
      return depart;
    }
  });
  return [
    vues[cote],
    (partie: Partial<Vue>) => {
      const suite = { ...vues, [cote]: { ...vues[cote], ...partie } };
      setVues(suite);
      retenir("vueMorceaux", JSON.stringify(suite));
    },
  ] as const;
}

const comparer = (a = "", b = "") => +!a - +!b || a.localeCompare(b, langue());
const trier = (liste: Morceau[], tri: string) =>
  tri == "note"
    ? liste.toSorted((a, b) => (b.note ?? 0) - (a.note ?? 0))
    : tri == "par"
      ? liste.toSorted((a, b) => comparer(a.par, b.par) || comparer(a.t, b.t))
      : tri == "titre"
        ? liste.toSorted((a, b) => comparer(a.t, b.t))
        : tri == "fois"
          ? liste.toSorted((a, b) => (derniereFoisJoue(b) ?? "").localeCompare(derniereFoisJoue(a) ?? ""))
          : tri == "accord"
            ? liste.toSorted((a, b) => comparer(a.j?.[0]?.a, b.j?.[0]?.a) || comparer(a.t, b.t))
            : liste;

/** Le rayon des morceaux : ceux que j'adore écouter, et ceux que je joue. */
export function Morceaux({
  cote,
  ouvert,
  ouvrir,
  importer,
}: {
  cote: Cote;
  ouvert: string | null;
  ouvrir: (id: string | null) => void;
  /** Tant qu'on n'a rien importé. */
  importer?: () => void;
}) {
  const j = useJournal(),
    { morceaux = [], instruments = [] } = j,
    /** La playlist montrée, au lieu de ceux que j'adore. */
    [ambiance, setAmbiance] = useGarde("ambiance", ""),
    [toutes, setToutes] = useState(false),
    { r, nom } = useMaReserve(),
    [vue, changer] = useVue(cote),
    { actives } = useAffiches(),
    image = useImageDeMorceau(),
    [cherche, setCherche] = useState(""),
    [reglages, setReglages] = useState(false),
    [instrument, setInstrument] = useState(""),
    [accord, setAccord] = useState(""),
    [chezMoi, setChezMoi] = useState(false),
    [choisis, setChoisis] = useState<Set<string>>(),
    [avant, setAvant] = useState<{ liste: Morceau[]; partis: string[] } | null>(null),
    joue = cote == "joue",
    ambiances = !joue && r ? ambiancesDe(r, j) : [],
    laquelle = ambiances.find(l => l.n == ambiance),
    duCote = morceaux.filter(m => (joue ? m.j : m.e)),
    mot = simplifier(cherche).trim(),
    filtres = duCote.filter(
      m =>
        (!mot || simplifier([m.t, m.par, m.alb].join(" ")).includes(mot)) &&
        (!joue || !instrument || m.j!.some(x => x.i == instrument)) &&
        (!joue || !accord || m.j!.some(x => x.a == accord)),
    ),
    liste = trier(filtres, vue.tri),
    fiche = morceaux.find(m => m.id == ouvert),
    accords = [...new Set(duCote.flatMap(m => m.j?.flatMap(x => x.a ?? []) ?? []))].sort(),
    serviables = instruments.filter(i => duCote.some(m => m.j?.some(x => x.i == i.id)));
  // Venu du Hall of Fame, le morceau ouvert peut être de l'autre côté.
  const coteDeLaFiche: Cote = fiche && !(joue ? fiche.j : fiche.e) ? (joue ? "ecoute" : "joue") : cote,
    sansImage = vue.serre
      ? ""
      : liste
          .filter(m => !m.img)
          .map(m => m.id)
          .join();
  useEffect(() => {
    if (!actives || !sansImage) return;
    const ids = new Set(sansImage.split(","));
    void chercherLesAffiches(morceaux.filter(m => ids.has(m.id)).map(enOeuvre));
  }, [actives, sansImage]);
  // Un filtre dont plus rien ne dépend ne doit pas laisser une liste vide.
  useEffect(() => {
    if (instrument && !serviables.some(i => i.id == instrument)) setInstrument("");
    if (accord && !accords.includes(accord)) setAccord("");
  });
  useEffect(() => {
    if (!avant) return;
    const minuterie = setTimeout(() => {
      // Plus moyen de revenir : ce qui pesait à côté s'en va aussi.
      const restent = new Set(morceaux.map(m => m.id));
      for (const id of avant.partis) if (!restent.has(id)) void oublierLeMorceau(id).catch(() => {});
      setAvant(null);
    }, LE_TEMPS_DE_REPRENDRE);
    return () => clearTimeout(minuterie);
  }, [avant]);

  const ajouter = (voulu: { t: string; par?: string; alb?: string; an?: string; img?: string }) => {
    const id = ajouterLeMorceau(voulu, cote, { i: instrument || instrumentHabituel(j), n: 1 });
    if (voulu.img) connaitreLImage(enOeuvre({ id, t: voulu.t, par: voulu.par }), voulu.img);
    setCherche("");
    ouvrir(id);
  };
  const toucher = (m: Morceau) => {
      if (!choisis) return ouvrir(m.id);
      const suite = new Set(choisis);
      if (!suite.delete(m.id)) suite.add(m.id);
      setChoisis(suite);
    },
    supprimer = () => {
      setAvant({ liste: morceaux, partis: [...choisis!] });
      oterDUnCote([...choisis!], cote);
      setChoisis(undefined);
    };
  const ligne = (m: Morceau) => {
    const jeu = joue ? (m.j!.find(x => x.i == instrument) ?? m.j![0]) : undefined,
      sien = instruments.find(i => i.id == jeu?.i),
      detail = joue
        ? [m.par, direLaDerniereFois(m), m.bpm && m.bpm + (m.vise ? "/" + m.vise : "") + " bpm"]
        : [m.par, m.alb != m.t && m.alb];
    return (
      <Appui
        key={m.id}
        classe={"un-morceau" + (vue.serre ? " serre" : "") + (choisis ? " a-choisir" : "")}
        aria-pressed={choisis?.has(m.id)}
        toucher={() => toucher(m)}
        tenir={() => (choisis ? toucher(m) : setChoisis(new Set([m.id])))}
      >
        {choisis && <Coche oui={choisis.has(m.id)} />}
        {!vue.serre && (joue ? <Vignette instrument={sien} petite /> : <Affiche image={image(m)} titre={m.t} carree />)}
        <span>
          <span>
            {m.t}
            {!joue && m.j && <Picto nom="guitare" />}
          </span>
          <small>{(vue.serre ? detail.slice(0, 1) : detail).filter(Boolean).join(" · ")}</small>
          {!vue.serre && jeu?.a && <Notes notes={jeu.a} />}
        </span>
        {vue.serre && jeu?.a && <em>{jeu.a.replaceAll(" ", "")}</em>}
        {joue ? (
          <Barres n={jeu!.n} />
        ) : (
          m.note && <small className="note-de-morceau">★ {m.note.toLocaleString(langue())}</small>
        )}
      </Appui>
    );
  };
  const groupes = joue && vue.tri == "niveau" ? [1, 2, 3, 0] : null;
  return (
    <div className="morceaux" style={teinte(COULEUR)}>
      <div className="outils">
        <Saisie
          valeur={cherche}
          saisir={setCherche}
          placeholder={tr("Chercher ou ajouter")}
          aria-label={tr("Chercher ou ajouter")}
          enterKeyHint="search"
          onKeyDown={e => e.key == "Enter" && e.currentTarget.blur()}
        />
        {mot && <Bouton onClick={() => ajouter({ t: cherche.trim() })}>{tr("Ajouter")}</Bouton>}
      </div>
      {!joue && ambiances.length > 0 && !choisis && (
        <div className="chips ambiances">
          <Bouton classe="chip" actif={!laquelle} onClick={() => setAmbiance("")}>
            {tr("Que j'adore")}
          </Bouton>
          {/* Une vingtaine de playlists prendrait la moitié de l'écran : les plus longues d'abord, et celle qu'on regarde. */}
          {ambiances
            .filter((l, i) => toutes || i < AMBIANCES_MONTREES || l == laquelle)
            .map(l => (
              <Bouton key={l.n} classe="chip" actif={l == laquelle} onClick={() => setAmbiance(l.n)}>
                {nom(l.n)}
              </Bouton>
            ))}
          {ambiances.length > AMBIANCES_MONTREES && (
            <Bouton classe="chip" aria-expanded={toutes} onClick={() => setToutes(!toutes)}>
              {toutes ? "−" : "+ " + (ambiances.length - AMBIANCES_MONTREES)}
            </Bouton>
          )}
        </div>
      )}
      {mot && !laquelle && r && <DansMaReserve mot={mot} />}
      {mot && <EnLigne voulu={cherche.trim()} ajouter={ajouter} deja={duCote} />}
      {joue && !instruments.length && !mot && (
        <div className="g panel sans-instrument">
          <h3>{tr("Tu joues de quoi ?")}</h3>
          <p>{tr("Dis-le une fois : l'app te proposera les bons accordages.")}</p>
          <Bouton onClick={() => setChezMoi(true)}>{tr("Ajouter un instrument")}</Bouton>
        </div>
      )}
      {joue && !mot && !choisis && <CeSoir liste={duCote} ouvrir={ouvrir} j={j} />}
      {joue && !mot && !choisis && (
        <AjouterCeQueJeJoue instrument={instrument || instrumentHabituel(j)} importer={importer} />
      )}
      {laquelle ? (
        <Ambiance
          key={laquelle.n}
          liste={laquelle}
          mot={mot ? x => simplifier([x.t, x.par, x.alb].join(" ")).includes(mot) : undefined}
        />
      ) : (
        (duCote.length > 0 || !mot) && (
          <div className="g panel">
            <div className="entete-de-liste">
              <h3>
                {tr(joue ? "Je joue" : "Que j'adore")} · {filtres.length < duCote.length && filtres.length + "/"}
                {duCote.length}
              </h3>
              <Dessin
                nom={tr(vue.serre ? "Voir en détail" : "Voir en liste serrée")}
                picto={vue.serre ? "grille" : "rangs"}
                onClick={() => changer({ serre: !vue.serre })}
              />
              <Dessin
                nom={tr("Filtrer et trier")}
                picto="filtres"
                actif={reglages}
                onClick={() => setReglages(!reglages)}
              >
                {!!(instrument || accord) && <i>{+!!instrument + +!!accord}</i>}
              </Dessin>
            </div>
            {reglages && (
              <div className="filtres">
                <span className="lab">{tr("Trier par")}</span>
                <Choix
                  options={TRIS[cote].map(([cle, nom]) => [cle, tr(nom)] as const)}
                  valeur={vue.tri}
                  choisir={tri => changer({ tri })}
                />
                {joue && serviables.length > 1 && (
                  <>
                    <span className="lab">{tr("Instrument")}</span>
                    <Choix
                      options={[["", tr("Tous")] as const, ...serviables.map(i => [i.id, nomDe(i)] as const)]}
                      valeur={instrument}
                      choisir={setInstrument}
                    />
                  </>
                )}
                {joue && accords.length > 1 && (
                  <>
                    <span className="lab">{tr("Accordage")}</span>
                    <Choix
                      options={[
                        ["", tr("Tous")] as const,
                        ...accords.map(a => [a, a.replaceAll(" ", "") + " · " + tr(nomDAccordage(a))] as const),
                      ]}
                      valeur={accord}
                      choisir={setAccord}
                    />
                  </>
                )}
                {joue && (
                  <div className="chips">
                    <Bouton onClick={() => setChezMoi(true)}>{tr("Mes instruments")}</Bouton>
                  </div>
                )}
              </div>
            )}
            {!duCote.length ? (
              <p>
                {tr(
                  joue
                    ? "Ceux que tu joues, ou que tu voudrais jouer. Écris un titre juste au-dessus."
                    : "Les titres que tu ne te lasses pas d'écouter. Écris le premier juste au-dessus.",
                )}
              </p>
            ) : !liste.length ? (
              <p>{tr("Rien avec ces filtres.")}</p>
            ) : groupes ? (
              groupes.map(n => {
                const siens = liste.filter(m => niveauDe(m) == n);
                return (
                  siens.length > 0 && (
                    <section key={n}>
                      <h4>{tr(GROUPES[n])}</h4>
                      {siens.map(ligne)}
                    </section>
                  )
                );
              })
            ) : (
              liste.map(ligne)
            )}
          </div>
        )
      )}
      {choisis && (
        <BarreDeChoix>
          <div>
            <Bouton onClick={() => setChoisis(new Set(choisis.size == liste.length ? [] : liste.map(m => m.id)))}>
              {tr(choisis.size == liste.length ? "Ne rien choisir" : "Tout choisir")}
            </Bouton>
          </div>
          <div>
            <Bouton id="back" onClick={() => setChoisis(undefined)}>
              {tr("Annuler")}
            </Bouton>
            <Bouton classe="btn danger" disabled={!choisis.size} onClick={supprimer}>
              {tr("Supprimer") + (choisis.size ? " " + choisis.size : "")}
            </Bouton>
          </div>
        </BarreDeChoix>
      )}
      {avant && (
        <Repris
          dit={
            combienDe("Morceau", avant.partis.length) +
            frEn(avant.partis.length > 1 ? " supprimés." : " supprimé.", " deleted.")
          }
          annuler={() => {
            modifier(j => void (j.morceaux = avant.liste));
            setAvant(null);
          }}
        />
      )}
      {(fiche || chezMoi) && (
        <Volet
          fermer={() => {
            ouvrir(null);
            setChezMoi(false);
          }}
          style={teinte(COULEUR)}
        >
          {fiche ? (
            <FicheDeMorceau key={fiche.id} morceau={fiche} cote={coteDeLaFiche} fermer={() => ouvrir(null)} />
          ) : (
            <MesInstruments retour={() => setChezMoi(false)} neuf={() => setChezMoi(false)} />
          )}
        </Volet>
      )}
    </div>
  );
}

const Barres = ({ n }: { n: number }) => (
  <span className="barres-de-niveau" role="img" aria-label={tr(GROUPES[n])}>
    {[0, 1, 2, 3].map(i => (
      <i key={i} className={i <= n ? "plein" : undefined} style={{ "--i": i } as CSSProperties} />
    ))}
  </span>
);

/** Un morceau que je sais jouer et que j'ai laissé de côté. « Un autre » en tire un différent. */
function CeSoir({ liste, ouvrir, j }: { liste: Morceau[]; ouvrir: (id: string) => void; j: Journal }) {
  const possibles = aRejouer(liste),
    [rang, setRang] = useState(0),
    m = possibles[rang % possibles.length];
  if (!m) return null;
  return (
    <div className="g panel ce-soir">
      <Vignette instrument={j.instruments?.find(i => i.id == m.j![0].i)} petite />
      <button type="button" onClick={() => ouvrir(m.id)}>
        {frEn("Ce soir, rejoue ", "Tonight, play ")}
        <b>{m.t}</b>
        <small>
          {derniereFoisJoue(m) ? frEn("Joué ", "Played ") + direLaDerniereFois(m) : tr("Pas encore noté")}
          {m.j![0].a && " · " + m.j![0].a.replaceAll(" ", "")}
        </small>
      </button>
      {possibles.length > 1 && <Bouton onClick={() => setRang(rang + 1)}>{tr("Un autre")}</Bouton>}
    </div>
  );
}

type Trouve = Awaited<ReturnType<typeof chercherDesTitres>>[number];
const ATTENTE = 700;
/** Ce que la bibliothèque en ligne connaît de ce nom, si la recherche est permise. */
function EnLigne({
  voulu,
  ajouter,
  deja,
}: {
  voulu: string;
  ajouter: (m: { t: string; par?: string; alb?: string; an?: string; img?: string }) => void;
  deja: Morceau[];
}) {
  const { actives } = useAffiches(),
    [trouves, setTrouves] = useState<Trouve[]>([]),
    [etat, setEtat] = useState<"" | "cherche" | "rate">(""),
    numero = useRef(0),
    connus = useMemo(() => new Set(deja.map(m => simplifier(m.t + "|" + (m.par ?? "")))), [deja]);
  useEffect(() => {
    const moi = ++numero.current;
    if (!actives || voulu.length < 3) return setTrouves([]);
    setEtat("cherche");
    const minuterie = setTimeout(
      () =>
        void chercherDesTitres(voulu).then(
          l => {
            if (moi != numero.current) return;
            setTrouves(l.slice(0, 8));
            setEtat("");
          },
          () => moi == numero.current && setEtat("rate"),
        ),
      ATTENTE,
    );
    return () => clearTimeout(minuterie);
  }, [voulu, actives]);
  if (voulu.length < 3) return null;
  return (
    <div className="g panel" style={teinte("#3fa9c9")}>
      {!actives ? (
        <>
          <p>{tr("Chercher dans de grandes bibliothèques en ligne ? Seul ce que tu tapes ici leur est envoyé.")}</p>
          <Bouton onClick={() => activerLesAffiches(true)}>{tr("Chercher en ligne")}</Bouton>
        </>
      ) : (
        <>
          {etat == "cherche" && <small role="status">{tr("Je cherche…")}</small>}
          {etat == "rate" && (
            <small role="status">{tr("La recherche en ligne ne répond pas. « Ajouter » marche toujours.")}</small>
          )}
          {!etat && !trouves.length && (
            <small role="status">{tr("Rien trouvé en ligne. « Ajouter » marche toujours.")}</small>
          )}
          {trouves
            .filter(t => !connus.has(simplifier(t.nom + "|" + t.par[0])))
            .map((t, k) => (
              <button
                key={k}
                type="button"
                className="un-morceau"
                onClick={() => ajouter({ t: t.nom, par: t.par[0], alb: t.alb, an: t.an, img: t.img })}
              >
                <Affiche image={t.img} titre={t.nom} carree />
                <span>
                  <span>{t.nom}</span>
                  <small>{[t.par[0], t.alb, t.an].filter(Boolean).join(" · ")}</small>
                </span>
                <b>+</b>
              </button>
            ))}
        </>
      )}
    </div>
  );
}
