import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { Orbe } from "../animations/Orbe";
import { Bouton, Message, Panneau, teinte } from "../composants/Base";
import { EnTete } from "../composants/EnTete";
import { Saisie } from "../composants/Saisie";
import { modifier, useJournal, type Personne } from "../outils/journal";
import { frEn, tr } from "../outils/langue";
import { COULEURS_DES_LIENS, LIENS, nomDuLien } from "../outils/liens";
import { useGarde } from "../outils/magasin";
import { MES_PROCHES, reculer } from "../outils/navigation";
import { lireLesProches, type Presente } from "../outils/proches";
import { memeNom } from "../outils/recit";
import { telephone } from "../outils/telephone";
import { arreterEcoute, assembler, dicterDans, direMessage, parler, useVoix } from "../outils/voix";

const COULEUR = "#d0607e";

interface Trouve extends Presente {
  /** Cochée : elle entrera dans le Cercle. */
  garde: boolean;
}
export const useTrouves = () => useGarde<Trouve[] | null>("proches trouvés", null);

/** Présenter tous ses proches d'une traite. Rien n'entre dans le journal du jour, et personne n'est noté comme vu. */
export function MesProches() {
  const [trouves, setTrouves] = useTrouves();
  return (
    <>
      <EnTete page={MES_PROCHES} retour={trouves ? () => setTrouves(null) : undefined} />
      {trouves ? <Liste trouves={trouves} setTrouves={setTrouves} /> : <Ecoute trouver={setTrouves} />}
    </>
  );
}

function Ecoute({ trouver }: { trouver: (t: Trouve[]) => void }) {
  const { presente = "", people = [] } = useJournal(),
    { ecoute, enCours, message } = useVoix(),
    zone = useRef<HTMLTextAreaElement>(null),
    ecrire = (texte: string) => modifier(j => void (j.presente = texte));
  const quitter = useEffectEvent(() => {
    arreterEcoute(true);
    dicterDans("draft");
    direMessage("");
  });
  useEffect(() => {
    dicterDans("presente");
    direMessage("");
    return () => quitter();
  }, []);
  useLayoutEffect(() => {
    if (ecoute && zone.current) zone.current.scrollTop = zone.current.scrollHeight;
  }, [ecoute, enCours]);

  const chercher = () => {
    const texte = assembler(presente, enCours);
    arreterEcoute(true);
    const gens = lireLesProches(
      texte,
      people.map(p => p.name),
    );
    if (!gens.length)
      return direMessage(
        texte ? "Aucun prénom nouveau. Essaie « ma sœur s'appelle Julie »." : "Dis d'abord quelques prénoms.",
      );
    direMessage("");
    trouver(gens.map(p => ({ ...p, garde: !!p.rel })));
    scrollTo(0, 0);
  };
  return (
    <div className="talk" style={teinte(COULEUR)}>
      <h3>{tr(ecoute ? "Je t’écoute…" : "Présente-moi tes proches")}</h3>
      <small>{tr("Un prénom, et qui c'est pour toi. Dans l'ordre que tu veux.")}</small>
      <Orbe ecoute={ecoute} toucher={() => parler() || zone.current?.focus()} />
      <Saisie
        type="zone"
        zoneRef={zone}
        lignes={2}
        valeur={ecoute ? assembler(presente, enCours) : presente}
        saisir={ecrire}
        readOnly={ecoute}
        placeholder={tr("Ma mère s'appelle Hélène, mon meilleur ami c'est Théo…")}
        aria-label={tr("Présente-moi tes proches")}
      />
      <div className="ranger deux">
        <Bouton
          classe="btn wide"
          disabled={!(presente.trim() || enCours)}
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
          {tr("Trouver les prénoms")}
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

/** Ce que l'app a compris : on corrige d'un toucher, on décoche, et tout entre d'un coup. */
function Liste({ trouves, setTrouves }: { trouves: Trouve[]; setTrouves: (t: Trouve[] | null) => void }) {
  const { people = [] } = useJournal(),
    [ouverte, setOuverte] = useState(-1),
    // Le classement de départ : une ligne corrigée ne change pas de place sous le doigt.
    [surs] = useState(() => trouves.map(p => !!p.rel)),
    changer = (i: number, partie: Partial<Trouve>) => setTrouves(trouves.with(i, { ...trouves[i], ...partie })),
    bon = (p: Trouve, i: number) =>
      p.garde &&
      !!p.nom.trim() &&
      !people.some(x => memeNom(x.name, p.nom)) &&
      !trouves.slice(0, i).some(x => x.garde && memeNom(x.nom, p.nom)),
    bons = trouves.filter(bon);
  const ajouter = () => {
    modifier(j => {
      (j.people ??= []).push(
        ...bons.map(({ nom, role, rel, since }): Personne => ({
          ...{ name: nom.trim(), rel: rel || "Autre" },
          ...(role.trim() && { role: tr(role.trim()) }),
          ...(since && { since }),
        })),
      );
      j.presente = "";
    });
    setTrouves(null);
    reculer();
  };
  const lignes = (surement: boolean) =>
    trouves.map((p, i) =>
      surs[i] != surement ? null : (
        <div key={i} className={"proche-trouve" + (p.garde ? " on" : "")}>
          <div>
            <button
              type="button"
              role="checkbox"
              aria-checked={p.garde}
              aria-label={p.nom}
              onClick={() => changer(i, { garde: !p.garde })}
            >
              <i>{p.garde ? "✓" : ""}</i>
            </button>
            <button type="button" aria-expanded={ouverte == i} onClick={() => setOuverte(ouverte == i ? -1 : i)}>
              <span>
                {p.nom}
                <small>{p.role ? tr(p.role) : p.rel ? "" : tr("Qui est-ce pour toi ?")}</small>
              </span>
              <span className="chip" style={p.rel ? teinte(COULEURS_DES_LIENS[p.rel]) : undefined}>
                {p.rel ? nomDuLien(p.rel) : tr("Choisir")}
              </span>
            </button>
          </div>
          {ouverte == i && (
            <div>
              <div className="deux-dates">
                <label>
                  <span className="lab">{tr("Prénom")}</span>
                  <Saisie valeur={p.nom} saisir={nom => changer(i, { nom })} />
                </label>
                <label>
                  <span className="lab">{tr("Son rôle")}</span>
                  <Saisie
                    valeur={p.role && tr(p.role)}
                    saisir={role => changer(i, { role })}
                    placeholder={tr("Mère")}
                  />
                </label>
              </div>
              <div className="chips">
                {LIENS.map(l => (
                  <Bouton
                    key={l}
                    classe="chip"
                    actif={p.rel == l}
                    style={teinte(COULEURS_DES_LIENS[l])}
                    onClick={() => changer(i, { rel: l, garde: true })}
                  >
                    {nomDuLien(l)}
                  </Bouton>
                ))}
              </div>
            </div>
          )}
        </div>
      ),
    );
  return (
    <>
      {surs.includes(true) && (
        <Panneau couleur={COULEUR} marge>
          <h3>{combien(surs.filter(Boolean).length)}</h3>
          <small>{tr("Touche une ligne pour la corriger.")}</small>
          {lignes(true)}
        </Panneau>
      )}
      {surs.includes(false) && (
        <Panneau couleur="#93a4b8" marge>
          <h3>{tr("Pas sûr")}</h3>
          <small>{tr("Choisis un lien, ou laisse de côté.")}</small>
          {lignes(false)}
        </Panneau>
      )}
      <Bouton classe="btn wide start" disabled={!bons.length} onClick={ajouter}>
        {bons.length > 1
          ? frEn(`Ajouter les ${bons.length} à mon cercle`, `Add all ${bons.length} to my circle`)
          : tr("Ajouter à mon cercle")}
      </Bouton>
    </>
  );
}
const combien = (n: number) =>
  frEn(`${n} personne${n > 1 ? "s" : ""} trouvée${n > 1 ? "s" : ""}`, `${n} ${n > 1 ? "people" : "person"} found`);
