import { useEffect, useRef, useState } from "react";
import { Bouton, Choix, Message, teinte } from "../composants/Base";
import { Saisie } from "../composants/Saisie";
import { Volet } from "../composants/Volet";
import { activerLesAffiches, apprendre, useAffiches } from "../outils/affiches";
import { dejaDans, lesSiens, titreEnAttente, verifierLEnvie, type Envie } from "../outils/envies";
import { A_VOIR, type Journal, type Oeuvre } from "../outils/journal";
import { frEn, tr } from "../outils/langue";
import { proposer, type Proposition } from "../outils/propositions";
import { simplifier, type Recit } from "../outils/recit";
import { useBaseOccupee } from "../outils/sources";
import { Affiche } from "./Etagere";
import { aFaire, FAITE } from "./Fiches";
import { A_COCHER } from "./Remplir";

/* Dans un récit, ce que j'ai envie de voir, de lire ou d'écouter : trouvé en ligne si c'est permis, à garder ou à écarter. */

const COULEUR = "#8b6fc0";

let parNom: Map<string, { type: string; titre: string; an?: string; par?: string }> | undefined;
/** Un titre des listes de l'app, tous rayons confondus ; un film passe avant un livre du même nom. */
export function titreConnu(titre: string) {
  if (!parNom) {
    parNom = new Map();
    for (const type of ["Film", "Série", "Animé", "Jeu", "Album", "Livre"])
      for (const c of A_COCHER[type])
        for (const nom of [c.titre, c.autre, c.titre.split(" : ")[0]]) {
          const cle = simplifier(nom ?? "").trim();
          if (cle && !parNom.has(cle)) parNom.set(cle, { type, titre: c.titre, an: c.an, par: c.par });
        }
  }
  return parNom.get(simplifier(titre).trim());
}

const QUEL: Record<string, string> = { Album: "Choisir l'album", Film: "Choisir le film", Livre: "Choisir le livre" };

export function EnviesDuRecit({ recit, setRecit }: { recit: Recit; setRecit: (r: Recit) => void }) {
  const { actives } = useAffiches(),
    envies = recit.envies ?? [],
    // La recherche prend du temps : elle écrit dans le récit tel qu'il est devenu entre-temps.
    actuel = useRef(recit),
    [enCours, setEnCours] = useState(false),
    [ouverte, setOuverte] = useState<number | null>(null),
    la = ouverte == null ? undefined : envies[ouverte];
  useEffect(() => {
    actuel.current = recit;
  });
  const changer = (i: number, partie: Partial<Envie>) => {
    const r = actuel.current;
    actuel.current = { ...r, envies: r.envies!.with(i, { ...r.envies![i], ...partie }) };
    setRecit(actuel.current);
  };
  useEffect(() => {
    if (!actives) return;
    let ici = true;
    const chercher = async () => {
      for (const [i, e] of envies.entries()) {
        if (e.etat != "brut" || e.de) continue;
        setEnCours(true);
        const lu = await verifierLEnvie(e).catch(() => null);
        if (!ici) return;
        // Corrigée à la main pendant ce temps : on n'y touche plus.
        if (lu && actuel.current.envies?.[i].etat == "brut") changer(i, lu);
      }
      setEnCours(false);
    };
    void chercher();
    return () => void (ici = false);
  }, [actives]);
  return (
    <>
      <h3>{tr("Tes envies")}</h3>
      {envies.map((e, i) => {
        const p = e.choix[0],
          titre = e.choix.length ? e.choix.map(c => c.titre).join(", ") : (titreConnu(e.dit)?.titre ?? e.dit),
          deja = !e.de && dejaDans(e.type, titre),
          aChoisir = e.de && !e.choix.length;
        return (
          <div key={i} className={"une-envie" + (e.garde && !deja ? "" : " ecartee")} style={teinte(COULEUR)}>
            <Affiche image={p?.img} titre={aChoisir ? "?" : titre} carree={e.type == "Album"} />
            <button type="button" aria-label={tr("Corriger") + " " + titre} onClick={() => setOuverte(i)}>
              {titre}
              <small>
                {deja
                  ? tr("Déjà dans ta bibliothèque") +
                    " · " +
                    tr(deja.status == A_VOIR ? aFaire(e.type) : deja.status == "Terminé" ? FAITE[e.type] : deja.status)
                  : [tr(e.type), tr(aFaire(e.type)).toLowerCase(), e.etat == "doute" && tr("c'est bien ça ?")]
                      .filter(Boolean)
                      .join(" · ")}
              </small>
            </button>
            {!deja &&
              (aChoisir && e.garde ? (
                <Bouton classe="chip" onClick={() => setOuverte(i)}>
                  {tr(QUEL[e.type])}
                </Bouton>
              ) : (
                <Bouton classe="chip" actif={e.garde} onClick={() => changer(i, { garde: !e.garde })}>
                  {frEn("Garder", "Keep")}
                </Bouton>
              ))}
          </div>
        );
      })}
      {enCours && <Message>{tr("Je cherche les titres exacts…")}</Message>}
      {!actives && (
        <div className="a-chercher">
          <small>{tr("Le titre exact et l'affiche se cherchent en ligne. Seuls ces titres sont envoyés.")}</small>
          <Bouton onClick={() => activerLesAffiches(true)}>{tr("Chercher en ligne")}</Bouton>
        </div>
      )}
      <small className="sous-les-envies">{tr("Touche un titre si ce n'est pas le bon.")}</small>
      {la && (
        <Volet fermer={() => setOuverte(null)} style={teinte(COULEUR)}>
          {la.de ? (
            <Lesquels
              envie={la}
              ecarter={() => {
                changer(ouverte!, { garde: false, choix: [] });
                setOuverte(null);
              }}
              choisir={choix => {
                changer(ouverte!, { choix, garde: true });
                setOuverte(null);
              }}
              fermer={() => setOuverte(null)}
            />
          ) : (
            <Corriger
              envie={la}
              choisir={partie => {
                changer(ouverte!, { ...partie, garde: true });
                setOuverte(null);
              }}
              fermer={() => setOuverte(null)}
            />
          )}
        </Volet>
      )}
    </>
  );
}

/** Ses albums, ses films ou ses livres : on en touche un, ou plusieurs. */
function Lesquels({
  envie: e,
  choisir,
  ecarter,
  fermer,
}: {
  envie: Envie;
  choisir: (choix: Proposition[]) => void;
  ecarter: () => void;
  fermer: () => void;
}) {
  const { actives } = useAffiches(),
    occupee = useBaseOccupee(),
    [lus, setLus] = useState<Proposition[]>(),
    [rate, setRate] = useState(false),
    [pris, setPris] = useState<Proposition[]>(e.choix);
  const chercher = () => {
    setRate(false);
    lesSiens(e).then(setLus, () => setRate(true));
  };
  useEffect(() => {
    if (actives) chercher();
  }, [actives]);
  const pareil = (a: Proposition, b: Proposition) => a.titre == b.titre && a.an == b.an,
    de = (/^[aeiouyhéèêàâîôûœ]/i.test(e.dit) ? "d'" : "de ") + e.dit,
    question =
      e.type == "Album"
        ? frEn(`Quel album ${de} ?`, `Which ${e.dit} album?`)
        : e.type == "Film"
          ? frEn(`Quel film ${de} ?`, `Which ${e.dit} film?`)
          : frEn(`Quel livre ${de} ?`, `Which ${e.dit} book?`);
  return (
    <>
      <h3>{question}</h3>
      <small>{tr("Tu peux en prendre plusieurs.")}</small>
      {!actives && (
        <div className="a-chercher">
          <small>{tr("La liste se cherche en ligne. Seul ce nom est envoyé.")}</small>
          <Bouton onClick={() => activerLesAffiches(true)}>{tr("Chercher en ligne")}</Bouton>
        </div>
      )}
      {actives && !lus && !rate && (
        <Message>{tr(occupee ? "La base est occupée, je réessaie…" : "Je cherche…")}</Message>
      )}
      {rate && (
        <div className="a-chercher">
          <Message>{tr("La recherche en ligne ne répond pas.")}</Message>
          <Bouton onClick={chercher}>{tr("Réessayer")}</Bouton>
        </div>
      )}
      {lus?.length == 0 && <Message>{tr("Rien d'autre trouvé à ce nom.")}</Message>}
      {!!lus?.length && (
        <div className="ses-autres">
          <div className="grille">
            {lus.map(m => {
              const deja = dejaDans(e.type, m.titre),
                oui = pris.some(p => pareil(p, m));
              return (
                <button
                  key={m.ref ?? m.titre + m.an}
                  type="button"
                  className={oui ? undefined : "pas"}
                  aria-pressed={oui}
                  disabled={!!deja}
                  onClick={() => setPris(oui ? pris.filter(p => !pareil(p, m)) : [...pris, m])}
                >
                  <span className="image">
                    <Affiche image={m.img} titre={m.titre} carree={e.type == "Album"} />
                    {oui && <i>✓</i>}
                  </span>
                  <b>{m.titre}</b>
                  <small>
                    {deja ? tr(deja.status == A_VOIR ? aFaire(e.type) : (FAITE[e.type] ?? deja.status)) : m.an}
                  </small>
                </button>
              );
            })}
          </div>
        </div>
      )}
      <div className="chips fin">
        {pris.length > 0 && (
          <Bouton onClick={() => choisir(pris)}>
            {frEn("Garder ", "Keep ") + (pris.length == 1 ? pris[0].titre : pris.length)}
          </Bouton>
        )}
        <Bouton id="back" onClick={fermer}>
          {tr("Plus tard")}
        </Bouton>
        <Bouton onClick={ecarter}>{tr("Écarter")}</Bouton>
      </div>
    </>
  );
}

const RAYONS: [string, string][] = [
    ["Film", "Film"],
    ["Série", "Série"],
    ["Animé", "Animé"],
    ["Livre", "Livre"],
    ["Album", "Album"],
    ["Jeu", "Jeu"],
  ],
  ATTENTE = 600;
function Corriger({
  envie: e,
  choisir,
  fermer,
}: {
  envie: Envie;
  choisir: (partie: Partial<Envie>) => void;
  fermer: () => void;
}) {
  const { actives } = useAffiches(),
    [type, setType] = useState(e.type),
    [voulu, setVoulu] = useState(e.dit),
    [trouves, setTrouves] = useState<Proposition[]>([]),
    [rate, setRate] = useState(false),
    mot = voulu.trim();
  useEffect(() => {
    if (!actives || mot.length < 2) return setTrouves([]);
    let ici = true;
    const minuterie = setTimeout(
      () =>
        void proposer(type, mot).then(
          lus => {
            if (!ici) return;
            setTrouves(lus);
            setRate(false);
          },
          () => ici && setRate(true),
        ),
      ATTENTE,
    );
    return () => {
      ici = false;
      clearTimeout(minuterie);
    };
  }, [type, mot, actives]);
  return (
    <>
      <h3>{tr("C'était quoi ?")}</h3>
      <Choix options={RAYONS.map(([t, nom]) => [t, tr(nom)] as const)} valeur={type} choisir={setType} />
      <Saisie
        valeur={voulu}
        saisir={setVoulu}
        placeholder={tr("Chercher un titre")}
        aria-label={tr("Chercher un titre")}
      />
      {rate && <Message>{tr("La recherche en ligne ne répond pas.")}</Message>}
      {trouves.map(p => (
        <button
          key={(p.ref ?? "") + p.titre + p.an + p.par[0]}
          type="button"
          className="vu"
          onClick={() => choisir({ type, choix: [p], etat: "sur" })}
        >
          <Affiche image={p.img} titre={p.titre} carree={type == "Album"} />
          <span>{p.titre}</span>
          <small>{[p.an, p.par[0]].filter(Boolean).join(" · ")}</small>
        </button>
      ))}
      <div className="chips fin">
        {mot && (
          <Bouton onClick={() => choisir({ type, dit: mot, choix: [], etat: "rien" })}>
            {frEn(`Garder « ${mot} »`, `Keep “${mot}”`)}
          </Bouton>
        )}
        <Bouton id="back" onClick={fermer}>
          {tr("Fermer")}
        </Bouton>
      </div>
    </>
  );
}

/** Dans la bibliothèque, à voir, à lire ou à écouter. Ce qui y est déjà ne bouge pas. */
export function rangerLesEnvies(j: Journal, envies: Envie[]) {
  for (const e of envies) {
    if (!e.garde) continue;
    const connu = titreConnu(e.dit),
      sait = connu?.type == e.type ? connu : undefined,
      ceux: Partial<Proposition>[] = e.choix.length
        ? e.choix
        : [
            {
              titre: e.de ? titreEnAttente(e) : (sait?.titre ?? e.dit),
              an: sait?.an,
              par: [e.de ? e.dit : (e.par ?? sait?.par ?? "")],
            },
          ];
    for (const p of ceux) {
      const lib = (j.lib ??= []);
      if (lib.some(o => o.type == e.type && simplifier(o.title).trim() == simplifier(p.titre!).trim())) continue;
      const oeuvre: Oeuvre = {
        ...{ type: e.type, title: p.titre!, status: A_VOIR, log: {} },
        ...(p.an && { an: p.an }),
        ...(p.par?.[0] && { par: p.par[0] }),
        ...(p.ref && { ref: p.ref }),
      };
      if (e.choix.length) apprendre(oeuvre, p as Proposition);
      lib.unshift(oeuvre);
    }
  }
}
