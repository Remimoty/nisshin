import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { Orbe } from "../animations/Orbe";
import { Bouton, Message, Panneau, teinte } from "../composants/Base";
import { Curseur } from "../composants/Curseur";
import { EnTete } from "../composants/EnTete";
import { Saisie } from "../composants/Saisie";
import { aDesAutres, SesAutres, type Rangement } from "../composants/SesAutres";
import { activerLesAffiches, apprendre, useAffiches } from "../outils/affiches";
import { A_VOIR, journal, modifier, useJournal, type Oeuvre } from "../outils/journal";
import { frEn, langue, tr } from "../outils/langue";
import { autresDe, contenu, estExclu, type Membre } from "../outils/ensembles";
import type { Lu } from "../outils/listes";
import { useGarde } from "../outils/magasin";
import { MES_TITRES, reculer } from "../outils/navigation";
import { proposer, type Proposition } from "../outils/propositions";
import { simplifier } from "../outils/recit";
import { Patience, SOURCES } from "../outils/sources";
import { telephone } from "../outils/telephone";
import { lireLesTitres, ressemblance, type Groupe } from "../outils/titres";
import { arreterEcoute, assembler, dicterDans, direMessage, parler, useVoix } from "../outils/voix";
import { direLaDate, seFinitEnUneFois } from "../outils/bibliotheque";
import { aFaire } from "./Fiches";
import { chercherDans, chercherLeMembre } from "./memeOeuvre";
import { A_COCHER, combienDe, connusDe, LESQUELS, mes } from "./Remplir";

const COULEUR = "#8a6d4b";

/** sur : reconnu. doute : on propose autre chose que ce qui a été dit. rien : introuvable. brut : pas encore cherché. */
type Certitude = "sur" | "doute" | "rien" | "brut";
interface Titre extends Lu {
  /** Coché : il entrera dans la bibliothèque. */
  garde: boolean;
  certitude: Certitude;
  /** Ce qui a été dit, si le titre proposé en est loin. */
  dit?: string;
  /** L'état qu'il a déjà dans la bibliothèque, et qui va changer. */
  avant?: string;
  /** Ce que la recherche en ligne en sait. */
  vu?: Proposition;
  /** « Toutes les séries Marvel », avant d'être ouvert. */
  groupe?: Groupe;
  /** Peut-être un artiste, peut-être un titre : on essaie le premier. */
  peutEtre?: boolean;
  /** L'ensemble d'où il vient : il a son propre panneau. */
  lot?: string;
  /** Ce qui a été entendu, quand l'ensemble trouvé porte un autre nom. */
  entendu?: string;
  /** Coché dans « Ses autres albums » : il se voit là, pas dans la liste. */
  joint?: boolean;
}
interface Recolte {
  titres: Titre[];
  /** Ceux qui y étaient déjà : ils n'apparaissent pas, mais ce qui leur manque se complète. */
  deja: Lu[];
  /** Lu dans un fichier, ou raconté. */
  fichier: boolean;
}
export const useTitres = () => useGarde<Recolte | null>("titres trouvés", null);

/** Met de côté ce qui est déjà dans la bibliothèque. Un titre « à voir » qu'on dit avoir vu reste dans la liste. */
function trier(titres: Titre[], lib: Oeuvre[], fichier: boolean): Recolte {
  const trouver = chercherDans(lib),
    gardes: Titre[] = [],
    deja: Lu[] = [];
  for (const t of titres) {
    const la = trouver(t);
    if (!la) gardes.push(t);
    else if (t.etat != A_VOIR && (la.status == A_VOIR || (!fichier && la.status != t.etat && t.etat != "En cours")))
      gardes.push({ ...t, titre: la.title, avant: la.status });
    else deja.push(t);
  }
  return { titres: gardes, deja, fichier };
}
/** Ce qu'un fichier contient, prêt à vérifier. */
export const preparer = (lues: Lu[], lib: Oeuvre[]) =>
  trier(
    lues.map(l => ({ ...l, garde: true, certitude: "sur" })),
    lib,
    true,
  );

/** Au-dessus, c'est le même titre ; entre les deux, on demande. */
const SUR = 0.72,
  PEUT_ETRE = 0.4;
const attendre = (ms: number) => new Promise(fin => setTimeout(fin, ms));

/** Ce que contient un ensemble, tout coché sauf ce qui a été exclu. Introuvable, il reste une ligne à corriger à la main. */
async function ouvrirLEnsemble(t: Titre, groupe: Groupe): Promise<Titre[]> {
  const membres = await (t.peutEtre ? autresDe(t.type, groupe.nom) : contenu(t.type, groupe));
  // « … de Slipknot et Nevermind » : ce n'était pas un artiste.
  if (t.peutEtre && membres.length < 2)
    return [await verifier({ ...t, groupe: undefined, peutEtre: undefined, titre: t.titre, garde: true })];
  const trouve = t.type == "Album" ? membres[0]?.par[0] : undefined,
    entendu = trouve && simplifier(trouve) != simplifier(groupe.nom) ? groupe.nom : undefined,
    nom = trouve ?? groupe.nom;
  if (!membres.length)
    return [{ ...t, groupe: undefined, titre: groupe.nom, dit: t.titre, garde: false, certitude: "rien" }];
  return membres.map(m => ({
    ...choisir(
      {
        titre: "",
        type: t.type,
        etat: t.etat,
        garde: true,
        certitude: "sur",
        lot: nom[0].toUpperCase() + nom.slice(1),
        ...(entendu && { entendu }),
      },
      m,
    ),
    garde: !groupe.un && !m.aPart && !estExclu(m, groupe.sauf),
  }));
}

/** La meilleure réponse à ce qui a été dit, et ce qu'elle vaut. */
async function verifier(t: Titre): Promise<Titre> {
  const rayons = t.type == "Série" ? ["Série", "Animé"] : t.type == "Animé" ? ["Animé", "Série"] : [t.type];
  let mieux: [number, Proposition, string] | undefined;
  for (const type of rayons) {
    for (const p of await proposer(type, t.titre)) {
      const note = Math.max(
        ...[p.titre, p.origine ?? ""].flatMap(nom => [
          ressemblance(t.titre, nom),
          // « She-Hulk » suffit pour « She-Hulk : Avocate ».
          ressemblance(t.titre, nom.split(/ ?: /)[0]) * 0.95,
        ]),
      );
      // À égalité, la première : la bibliothèque met devant ce qui est le plus connu.
      if (note - (t.an && p.an && Math.abs(+t.an - +p.an) > 1 ? 0.3 : 0) > (mieux?.[0] ?? 0)) mieux = [note, p, type];
    }
    if (mieux && mieux[0] >= SUR) break;
  }
  if (!mieux || mieux[0] < PEUT_ETRE) return { ...t, garde: false, certitude: "rien" };
  const sur = mieux[0] >= SUR;
  return {
    ...choisir(t, mieux[1], mieux[2]),
    dit: sur ? undefined : t.titre,
    garde: sur,
    certitude: sur ? "sur" : "doute",
  };
}
const choisir = (t: Titre, p: Proposition, type = t.type): Titre => ({
  ...{ ...t, type, titre: p.titre, garde: true, vu: p },
  ...(p.an && { an: p.an }),
  ...(p.par[0] && { par: p.par[0] }),
});

/** Dire ou coller ses titres, ou relire ceux d'un fichier. Rien n'entre dans la bibliothèque avant d'avoir été vérifié. */
export function MesTitres() {
  const [recolte, setRecolte] = useTitres(),
    [type] = useGarde("onglet", "Livre"),
    /** Combien de titres ont été cherchés en ligne, et sur combien. */
    [avance, setAvance] = useState<[number, number] | null>(null),
    enRoute = useRef(0);
  useEffect(() => () => void enRoute.current++, []);

  const chercher = async (titres: Titre[], deja: Lu[]) => {
    const tour = ++enRoute.current,
      total = titres.filter(t => t.certitude == "brut").length,
      lues: Titre[][] = titres.map(t => [t]);
    let n = 0;
    for (const [i, t] of titres.entries()) {
      if (t.certitude != "brut") continue;
      setAvance([n++, total]);
      try {
        const demander = async () => (t.groupe ? ouvrirLEnsemble(t, t.groupe) : [await verifier(t)]);
        lues[i] = await demander().catch(async erreur => {
          // Une bibliothèque demande d'attendre un peu : une fois, pas plus.
          if (!(erreur instanceof Patience) || erreur.secondes > 20) throw erreur;
          await attendre(erreur.secondes * 1000);
          return demander();
        });
        await attendre(Math.min(SOURCES[t.type].pas, 1200));
      } catch {
        // Plus de réseau : le reste se vérifie à l'œil.
        break;
      }
      if (tour != enRoute.current) return;
    }
    setAvance(null);
    const r = trier(lues.flat(), journal().lib ?? [], false);
    setRecolte({ ...r, deja: [...deja, ...r.deja] });
    scrollTo(0, 0);
  };
  const arreter = () => {
    enRoute.current++;
    setAvance(null);
  };
  /** D'un fichier, on revient à la bibliothèque ; d'un récit, à son texte. */
  const retour = avance
    ? arreter
    : recolte && !recolte.fichier
      ? () => setRecolte(null)
      : recolte
        ? () => {
            setRecolte(null);
            reculer();
          }
        : undefined;
  const nom = mes(type);
  return (
    <>
      <EnTete page={MES_TITRES} titre={nom[0].toUpperCase() + nom.slice(1)} retour={retour} />
      {avance ? (
        <Panneau couleur={COULEUR} marge>
          <h3>{tr("Je cherche les titres exacts…")}</h3>
          <p role="status">{frEn(`${avance[0]} sur ${avance[1]}`, `${avance[0]} of ${avance[1]}`)}</p>
          <small>{tr("Seuls les titres partent en ligne, jamais le reste de ton texte.")}</small>
        </Panneau>
      ) : recolte ? (
        <Liste
          recolte={recolte}
          setRecolte={setRecolte}
          chercher={() => {
            activerLesAffiches(true);
            void chercher(recolte.titres, recolte.deja);
          }}
        />
      ) : (
        <Ecoute type={type} trouver={chercher} montrer={setRecolte} />
      )}
    </>
  );
}

const EXEMPLES: Record<string, string> = {
  Livre: "J'ai lu L'Étranger et tous les Harry Potter. Je lis Dune…",
  Film: "J'ai vu Interstellar et tous les Star Wars. J'aimerais voir Dune…",
  Série: "J'ai vu Dark et toutes les séries Marvel. Je regarde Severance…",
  Animé: "J'ai vu Naruto et Death Note. Je regarde One Piece…",
  Jeu: "J'ai fini Journey et tous les Zelda. J'aimerais essayer Hades…",
  Album: "J'ai écouté Nevermind et tous les albums de Metallica…",
};

function Ecoute({
  type,
  trouver,
  montrer,
}: {
  type: string;
  trouver: (t: Titre[], deja: Lu[]) => void;
  montrer: (r: Recolte) => void;
}) {
  const { titres = "", lib = [] } = useJournal(),
    { ecoute, enCours, message } = useVoix(),
    { actives } = useAffiches(),
    zone = useRef<HTMLTextAreaElement>(null),
    ecrire = (texte: string) => modifier(j => void (j.titres = texte));
  const quitter = useEffectEvent(() => {
    arreterEcoute(true);
    dicterDans("draft");
    direMessage("");
  });
  useEffect(() => {
    dicterDans("titres");
    direMessage("");
    return () => quitter();
  }, []);
  useLayoutEffect(() => {
    if (ecoute && zone.current) zone.current.scrollTop = zone.current.scrollHeight;
  }, [ecoute, enCours]);

  const chercher = () => {
    const texte = assembler(titres, enCours);
    arreterEcoute(true);
    const cites = lireLesTitres(texte, connusDe(type));
    if (!cites.length)
      return direMessage(
        texte ? "Aucun titre trouvé. Mets une virgule entre deux titres." : "Dis d'abord quelques titres.",
      );
    direMessage("");
    const r = trier(
      cites.map(c => {
        const rayon = c.type ?? type,
          connu = c.connu && A_COCHER[rayon].find(x => x.titre == c.connu);
        return {
          ...{ titre: c.connu ?? c.dit, type: rayon, certitude: c.connu ? "sur" : c.vague ? "rien" : "brut" },
          ...(c.groupe && { groupe: c.groupe, peutEtre: c.peutEtre }),
          etat: c.etat == "En cours" && seFinitEnUneFois(rayon) ? "Terminé" : c.etat,
          // Une longue phrase n'est sans doute pas un titre.
          garde: !!c.connu || (!c.vague && !c.groupe && c.dit.split(" ").length < 9),
          ...(c.an && { an: c.an }),
          ...(connu && connu.par && { par: connu.par }),
        };
      }),
      lib,
      false,
    );
    if (actives && r.titres.some(t => t.certitude == "brut")) return trouver(r.titres, r.deja);
    montrer(r);
    scrollTo(0, 0);
  };
  return (
    <div className="talk" style={teinte(COULEUR)}>
      <h3>{tr(ecoute ? "Je t’écoute…" : LESQUELS[type])}</h3>
      <small>{tr("Dis-les à la suite, ou colle une liste. Tu vérifies tout avant de ranger.")}</small>
      <Orbe ecoute={ecoute} toucher={() => parler() || zone.current?.focus()} />
      <Saisie
        type="zone"
        zoneRef={zone}
        lignes={3}
        valeur={ecoute ? assembler(titres, enCours) : titres}
        saisir={ecrire}
        readOnly={ecoute}
        placeholder={tr(EXEMPLES[type])}
        aria-label={tr(LESQUELS[type])}
      />
      <div className="ranger deux">
        <Bouton
          classe="btn wide"
          disabled={!(titres.trim() || enCours)}
          aria-label={tr("Effacer tout le texte")}
          onClick={() => {
            arreterEcoute(true);
            ecrire("");
            direMessage("");
          }}
        >
          {tr("Effacer")}
        </Bouton>
        <Bouton classe="btn wide" onClick={chercher}>
          {tr("Trouver les titres")}
        </Bouton>
      </div>
      <Message>{tr(message)}</Message>
      <small>
        {tr(
          telephone
            ? "Ta voix est transcrite par le service vocal du téléphone (souvent Google). Nisshin ne garde que le texte."
            : "La dictée est celle de ton clavier. Nisshin ne garde que le texte.",
        )}
      </small>
    </div>
  );
}

/** Un panneau à part : tout ce que contient un ensemble, à décocher. Son nom suit, après le rayon. */
const LOT = "lot|";
/** Combien de lignes avant de demander : au-delà, la page deviendrait interminable. */
const COURTE = 25;

/** Ce qui a été compris : on corrige d'un toucher, on décoche, et tout se range d'un coup. */
function Liste({
  recolte: { titres, deja, fichier },
  setRecolte,
  chercher,
}: {
  recolte: Recolte;
  setRecolte: (r: Recolte | null) => void;
  chercher: () => void;
}) {
  const { actives } = useAffiches(),
    [ouverte, setOuverte] = useState(-1),
    [toutVoir, setToutVoir] = useState<string[]>([]),
    // Le classement de départ : une ligne corrigée ne change pas de place sous le doigt.
    [depart] = useState(() =>
      titres.map(t => ({ groupe: t.certitude != "sur" ? t.certitude : t.lot ? LOT + t.type + "|" + t.lot : t.type })),
    ),
    changer = (i: number, partie: Partial<Titre>) =>
      setRecolte({ titres: titres.with(i, { ...titres[i], ...partie }), deja, fichier }),
    bons = titres.filter(t => t.garde && !t.groupe && t.titre.trim()),
    rayons = [...new Set(depart.map(d => d.groupe))].filter(g => A_COCHER[g] || g.startsWith(LOT)),
    types = new Set(bons.map(t => t.type)),
    episodes = [...titres, ...deja].reduce((n, t) => n + (t.eps ?? 0), 0);

  const ranger = () => {
    modifier(j => {
      const lib = (j.lib ??= []),
        trouver = chercherDans(lib),
        nouvelles: Oeuvre[] = [];
      // Déjà là, peut-être ajouté à la main sans son année ni sa note : on complète.
      for (const t of deja) {
        const o = trouver(t);
        if (!o) continue;
        if (t.an) o.an ??= t.an;
        if (t.note) o.note ??= t.note;
        if (t.quand && o.status == "Terminé" && !Object.keys(o.log).length) o.quand ??= t.quand;
      }
      const faits = new Set<string>();
      for (const t of bons) {
        const cle = [t.type, simplifier(t.titre).trim(), t.an].join("|"),
          la = trouver(t);
        if (faits.has(cle)) continue;
        faits.add(cle);
        const sait = {
          ...(t.an && { an: t.an }),
          ...(t.note && { note: t.note }),
          ...(t.quand && t.etat == "Terminé" && { quand: t.quand }),
        };
        if (la) {
          if (t.avant) Object.assign(la, sait, { status: t.etat });
          continue;
        }
        const oeuvre: Oeuvre = {
          ...{ type: t.type, title: t.titre.trim(), status: t.etat, log: {}, ...sait },
          ...(t.par && { par: t.par }),
          ...(t.vu?.ref && { ref: t.vu.ref }),
        };
        if (t.vu) apprendre(oeuvre, t.vu);
        nouvelles.push(oeuvre);
      }
      lib.unshift(...nouvelles);
      // Un ensemble pas encore cherché : le texte attend, pour ne pas avoir à le redire.
      if (!fichier && !titres.some(t => t.groupe)) j.titres = "";
    });
    setRecolte(null);
    reculer();
  };

  /** « Ses autres albums », sous un titre de la liste : ce qu'on y coche attend « Ranger » avec le reste. */
  const rangementDe = (i: number): Rangement => {
    const { type } = titres[i],
      enOeuvre = (t: Titre): Oeuvre => ({
        ...{ type: t.type, title: t.titre, status: t.etat, log: {}, an: t.an, par: t.par, ref: t.vu?.ref },
      }),
      ici = titres.map(enOeuvre),
      dansLaListe = chercherLeMembre(type, ici),
      chezMoi = chercherLeMembre(type, journal().lib ?? []),
      placeDe = (m: Membre) => {
        const la = dansLaListe(m);
        return la ? ici.indexOf(la) : -1;
      };
    return {
      estMoi: m => placeDe(m) == i,
      etatDe: m => (titres[placeDe(m)]?.garde ? titres[placeDe(m)].etat : chezMoi(m)?.status),
      poser: (membres, etat) => {
        const suite = [...titres],
          changes = membres.filter(m => {
            const place = placeDe(m),
              la = chezMoi(m);
            if (place >= 0) suite[place] = { ...suite[place], etat, garde: true };
            // Ce qui est déjà rangé ne recule pas vers « À voir » depuis ici.
            else if (la && la.status != A_VOIR) return false;
            else
              suite.push({
                ...choisir({ titre: "", type, etat, garde: true, certitude: "sur", joint: true }, m),
                ...(la && { titre: la.title, avant: la.status }),
              });
            return true;
          });
        setRecolte({ titres: suite, deja, fichier });
        return changes;
      },
      oter: membres => {
        const places = new Set(membres.map(placeDe).filter(p => p >= 0));
        if (places.size)
          setRecolte({
            titres: titres.flatMap((t, p) => (!places.has(p) ? [t] : t.joint ? [] : [{ ...t, garde: false }])),
            ...{ deja, fichier },
          });
        return membres.filter(m => placeDe(m) >= 0);
      },
    };
  };
  const lignes = (groupe: string) => {
    const places = depart.flatMap((d, i) => (d.groupe == groupe && titres[i] ? [i] : [])),
      montrees =
        toutVoir.includes(groupe) || groupe.startsWith(LOT) || places.length <= COURTE + 5
          ? places
          : places.slice(0, COURTE),
      cochees = places.every(i => titres[i].garde);
    return (
      <>
        {montrees.map(i => (
          <Ligne
            key={i}
            titre={titres[i]}
            changer={partie => changer(i, partie)}
            ouverte={ouverte == i}
            ouvrir={() => setOuverte(ouverte == i ? -1 : i)}
            rangement={titres[i].lot ? undefined : rangementDe(i)}
            seul={depart.length == 1}
          />
        ))}
        {places.length > 5 && (
          <div className="chips fin">
            {montrees.length < places.length && (
              <Bouton classe="chip" onClick={() => setToutVoir([...toutVoir, groupe])}>
                {frEn(`Voir les ${places.length}`, `Show all ${places.length}`)}
              </Bouton>
            )}
            <Bouton
              classe="chip"
              onClick={() =>
                setRecolte({
                  titres: titres.map((t, i) => (depart[i]?.groupe == groupe ? { ...t, garde: !cochees } : t)),
                  ...{ deja, fichier },
                })
              }
            >
              {tr(cochees ? "Tout décocher" : "Tout cocher")}
            </Bouton>
          </div>
        )}
      </>
    );
  };
  const entenduDe = (groupe: string) => titres.find((_, i) => depart[i]?.groupe == groupe)?.entendu;
  const combien = (groupe: string) => depart.filter(d => d.groupe == groupe).length;
  return (
    <>
      {(fichier || deja.length > 0) && (
        <Panneau couleur={COULEUR} marge>
          <h3>{tr(!titres.length ? "Rien de nouveau" : fichier ? "Fichier bien lu" : "Déjà chez toi")}</h3>
          <small>{[episodes > 1 && direLesEpisodes(episodes), direDeja(deja.length)].filter(Boolean).join(" ")}</small>
        </Panneau>
      )}
      {rayons.map((g, n) => (
        <Panneau key={g} couleur={COULEUR} marge long={combien(g) > 8}>
          <h3>
            {g.startsWith(LOT)
              ? g.split("|")[2] + " · " + combienDe(g.split("|")[1], combien(g))
              : combienDe(g, combien(g)) + frEn(" à ranger", " to add")}
          </h3>
          {entenduDe(g) && <small>{frEn(`Tu as dit « ${entenduDe(g)} ».`, `You said “${entenduDe(g)}”.`) + " "}</small>}
          {!n && <small>{tr("Décoche ce que tu ne veux pas. Touche une ligne pour la corriger ou la noter.")}</small>}
          {lignes(g)}
        </Panneau>
      ))}
      {combien("brut") > 0 && (
        <Panneau couleur="#3fa9c9" marge long={combien("brut") > 8}>
          <h3>{tr("Pas vérifié")}</h3>
          <small>
            {tr(
              actives
                ? "La recherche en ligne n'a pas répondu. Relis les titres, ou réessaie plus tard."
                : "Je ne les connais pas. Chercher les titres exacts en ligne ? Seuls les titres sont envoyés.",
            )}
          </small>
          <div className="chips" style={{ marginTop: 10 }}>
            <Bouton classe="chip" onClick={chercher}>
              {tr(actives ? "Réessayer" : "Chercher en ligne")}
            </Bouton>
          </div>
          {lignes("brut")}
        </Panneau>
      )}
      {combien("doute") > 0 && (
        <Panneau couleur="#93a4b8" marge>
          <h3>{tr("Pas sûr")}</h3>
          <small>{tr("Coche si c'est bien ça.")}</small>
          {lignes("doute")}
        </Panneau>
      )}
      {combien("rien") > 0 && (
        <Panneau couleur="#93a4b8" marge>
          <h3>{tr("Pas trouvé")}</h3>
          <small>{tr("Touche une ligne pour chercher, ou laisse de côté.")}</small>
          {lignes("rien")}
        </Panneau>
      )}
      {titres.length > 0 && (
        <Bouton classe="btn wide start" disabled={!bons.length} onClick={ranger}>
          {bons.length > 1
            ? frEn(`Ranger les ${bons.length} dans `, `Add all ${bons.length} to `)
            : frEn("Ranger dans ", "Add to ")}
          {types.size == 1 ? mes([...types][0]) : frEn("ma bibliothèque", "my library")}
        </Bouton>
      )}
    </>
  );
}
const direLesEpisodes = (n: number) => frEn(`${n} épisodes, réunis par série.`, `${n} episodes, grouped by series.`),
  direDeja = (n: number) =>
    n
      ? n > 1
        ? frEn(`${n} titres y étaient déjà.`, `${n} titles were already there.`)
        : frEn("1 titre y était déjà.", "1 title was already there.")
      : "";

function Ligne({
  titre: t,
  changer,
  ouverte,
  ouvrir,
  rangement,
  seul,
}: {
  titre: Titre;
  /** Ce qu'il faut pour proposer les autres œuvres de la même personne. */
  rangement?: Rangement;
  /** Seul dans la liste : ses « autres » se proposent sans l'ouvrir. */
  seul?: boolean;
  changer: (partie: Partial<Titre>) => void;
  ouverte: boolean;
  ouvrir: () => void;
}) {
  const mot = (etat: string) => tr(etat == A_VOIR ? aFaire(t.type) : etat),
    etats = ["Terminé", ...(seFinitEnUneFois(t.type) ? [] : ["En cours"]), "Arrêté", A_VOIR],
    detail = [
      t.dit && frEn(`Tu as dit « ${t.dit} »`, `You said “${t.dit}”`),
      t.avant && frEn("Était : ", "Was: ") + mot(t.avant).toLowerCase(),
      t.eps && frEn(`${t.eps} épisode${t.eps > 1 ? "s" : ""}`, `${t.eps} episode${t.eps > 1 ? "s" : ""}`),
      !t.eps && t.an,
      t.par,
      t.quand && direLaDate(t.quand, true),
      t.note && "★ " + t.note.toLocaleString(langue()),
    ].filter(Boolean);
  if (t.groupe)
    return (
      <div className="proche-trouve ensemble">
        {t.titre}
        <small>{tr("Un ensemble : sa liste se cherche en ligne.")}</small>
      </div>
    );
  return (
    <div className={"proche-trouve titre-trouve" + (t.garde ? " on" : "")}>
      <div>
        <button
          type="button"
          role="checkbox"
          aria-checked={t.garde}
          aria-label={t.titre}
          onClick={() => changer({ garde: !t.garde })}
        >
          <i>{t.garde ? "✓" : ""}</i>
        </button>
        <button type="button" aria-expanded={ouverte} onClick={ouvrir}>
          <span>
            {t.titre}
            {detail.length > 0 && <small>{detail.join(" · ")}</small>}
          </span>
          <span className="chip">{mot(t.etat)}</span>
        </button>
      </div>
      {ouverte && (
        <div>
          <Corriger titre={t} changer={changer} />
          <div className="chips">
            {etats.map(e => (
              <Bouton key={e} classe="chip" actif={t.etat == e} onClick={() => changer({ etat: e, garde: true })}>
                {mot(e)}
              </Bouton>
            ))}
          </div>
          {t.etat != A_VOIR && (
            <>
              <span className="lab">{tr("Ma note")}</span>
              <Curseur
                {...{ min: 0.5, max: 5, pas: 0.5, depart: 2.5, valeur: t.note, nom: tr("Ma note") }}
                afficher={v => "★ " + v.toLocaleString(langue())}
                valider={note => changer({ note, garde: true })}
              />
            </>
          )}
        </div>
      )}
      {rangement && (ouverte || seul) && t.par && aDesAutres(t.type) && (
        <SesAutres key={t.type + t.par} type={t.type} nom={t.par} {...rangement} />
      )}
    </div>
  );
}

/** Le titre, à réécrire, ou à chercher en ligne pour le choisir. */
function Corriger({ titre: t, changer }: { titre: Titre; changer: (partie: Partial<Titre>) => void }) {
  const { actives } = useAffiches(),
    [trouvees, setTrouvees] = useState<Proposition[]>([]),
    [message, setMessage] = useState("");
  if (t.avant) return null;
  const chercher = async () => {
    activerLesAffiches(true);
    setMessage("Je cherche…");
    try {
      const liste = (await proposer(t.type, t.titre.trim())).slice(0, 5);
      setTrouvees(liste);
      setMessage(liste.length ? "" : "Rien trouvé à ce nom.");
    } catch {
      setMessage("La recherche en ligne ne répond pas.");
    }
  };
  return (
    <>
      <div className="corriger-un-titre">
        <Saisie
          valeur={t.titre}
          saisir={titre =>
            // L'année et le nom étaient ceux de l'œuvre proposée, pas de celle qu'on écrit.
            changer({ titre, dit: undefined, ...(t.vu && { vu: undefined, an: undefined, par: undefined }) })
          }
          aria-label={tr("Le titre")}
          enterKeyHint="search"
          onKeyDown={e => e.key == "Enter" && (e.currentTarget.blur(), void chercher())}
        />
        <Bouton disabled={!t.titre.trim()} onClick={chercher}>
          {tr(actives ? "Chercher" : "Chercher en ligne")}
        </Bouton>
      </div>
      <Message>{tr(message)}</Message>
      {trouvees.length > 0 && (
        <div className="chips">
          {trouvees.map((p, i) => (
            <Bouton
              key={i}
              classe="chip"
              onClick={() => {
                changer({ ...choisir(t, p), dit: undefined });
                setTrouvees([]);
              }}
            >
              {p.titre}
              <small> · {[p.an, p.par[0]].filter(Boolean).join(" · ")}</small>
            </Bouton>
          ))}
        </div>
      )}
    </>
  );
}
