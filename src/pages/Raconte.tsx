import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Orbe } from "../animations/Orbe";
import { Bouton, Choix, Icone, Message, Panneau, teinte } from "../composants/Base";
import { Sceller } from "../composants/Capsule";
import { EnTete } from "../composants/EnTete";
import { useUnivers } from "../univers";
import { Extraits } from "../composants/Extraits";
import { GarderMaVoix, VoixDuJour } from "../composants/GarderMaVoix";
import { Picto } from "../composants/Picto";
import { Saisie } from "../composants/Saisie";
import { Volet } from "../composants/Volet";
import { SORTES } from "../donnees/fois";
import { THEMES, themeDe, TOUS_LES_CHAMPS } from "../donnees/themes";
import { enDuree } from "../outils/dates";
import { raconterDesPersonnes, raconterUneFois } from "../outils/fois";
import { modifier, useJournal, type Reponse, type Reponses } from "../outils/journal";
import { tr, frEn } from "../outils/langue";
import { useGarde } from "../outils/magasin";
import { RACONTE, useNavigation } from "../outils/navigation";
import { montre } from "../outils/panneaux";
import { rangerLeRecit } from "../outils/ia";
import { COULEURS_DES_LIENS, LIENS, nomDuLien } from "../outils/liens";
import { lireLesEnvies } from "../outils/envies";
import { prenomsInconnus } from "../outils/proches";
import { EVOQUE, trierLeRecit, type Evoquee, type Recit, type Trouvaille } from "../outils/recit";
import { telephone } from "../outils/telephone";
import { saitEnregistrer } from "../outils/enregistreur";
import { useSouvenirs } from "../outils/souvenirs";
import { EnviesDuRecit, rangerLesEnvies, titreConnu } from "./EnviesDuRecit";
import { Graines } from "./Graines";
import { Recherche } from "./Recherche";
import { arreterEcoute, assembler, direMessage, parler, useVoix } from "../outils/voix";

const COULEUR = "#3fa9c9";

/** Raconter sa journée, à la voix ou par écrit ; l'app range le récit dans les bonnes tuiles. */
export function Raconte({ recit, setRecit }: { recit: Recit | null; setRecit: (r: Recit | null) => void }) {
  const { told } = useJournal(),
    { jour } = useNavigation(),
    [voulu, setVoulu] = useGarde("recherche", ""),
    enRecherche = !!voulu.trim(),
    [graines, setGraines] = useState(false),
    /** Garder sa voix, au lieu de la faire écrire. */
    [voix, setVoix] = useState(false),
    avecVoix = montre(useJournal(), "voix") && saitEnregistrer(),
    dejaDite = !!useSouvenirs()[jour];
  return (
    <>
      <EnTete page={RACONTE} retour={graines ? () => setGraines(false) : voix ? () => setVoix(false) : undefined}>
        <Bouton classe="btn semis" aria-label={tr("Mes graines")} onClick={() => setGraines(true)}>
          <Picto nom="plante" />
        </Bouton>
      </EnTete>
      {graines && (
        <Volet fermer={() => setGraines(false)} style={teinte("#5a9e6f")}>
          <Graines />
          <div className="chips fin">
            <Bouton onClick={() => setGraines(false)}>{tr("Fermer")}</Bouton>
          </div>
        </Volet>
      )}
      {!recit && enRecherche ? null : recit ? (
        <Verification recit={recit} setRecit={setRecit} jour={jour} />
      ) : voix ? (
        <GarderMaVoix jour={jour} fermer={() => setVoix(false)} />
      ) : (
        <Ecoute trier={setRecit}>
          {avecVoix && !dejaDite && (
            <Bouton classe="lien-discret avec-dessin" onClick={() => setVoix(true)}>
              <Icone nom="Raconte" /> {tr("Garder ma voix, sans l'écrire")}
            </Bouton>
          )}
        </Ecoute>
      )}
      {!recit && !voix && avecVoix && !enRecherche && dejaDite && (
        <Panneau couleur={COULEUR}>
          <h3>{tr("Ma voix")}</h3>
          <VoixDuJour key={jour} jour={jour} />
        </Panneau>
      )}
      {!recit && !voix && <Recherche voulu={voulu} setVoulu={setVoulu} />}
      {!enRecherche && !voix && !!told?.[jour]?.length && (
        <Panneau couleur={COULEUR}>
          <h3>{tr("Raconté ce jour-là")}</h3>
          <Extraits jour={jour} />
        </Panneau>
      )}
    </>
  );
}
export const useRecit = () => useGarde<Recit | null>("recit", null);

export function Ecoute({ trier, children }: { trier: (recit: Recit) => void; children?: ReactNode }) {
  const j = useJournal(),
    { draft = "", people = [], pasProches = [], capsule } = j,
    /** Le texte promis à la capsule, tant qu'on choisit sa date. */
    [aSceller, setASceller] = useState(""),
    /** L'IA du téléphone met une seconde ou deux. */
    [enTri, setEnTri] = useState(false),
    /** Ce qu'on vient d'effacer, tant qu'on peut le reprendre. */
    [efface, setEfface] = useState(""),
    ici = useRef(true),
    { ecoute, enCours, message } = useVoix(),
    zone = useRef<HTMLTextAreaElement>(null);
  // On quitte la page : le micro se ferme, la phrase en cours est gardée.
  const quitter = useEffectEvent(() => arreterEcoute(true));
  useEffect(() => {
    ici.current = true;
    return () => {
      ici.current = false;
      quitter();
    };
  }, []);
  // Le texte dicté défile vers le bas.
  useLayoutEffect(() => {
    if (ecoute && zone.current) zone.current.scrollTop = zone.current.scrollHeight;
  }, [ecoute, enCours]);

  /** Ferme le micro, et rend tout ce qui est écrit ou dit. */
  const ecouter = () => {
    const texte = assembler(draft, enCours);
    arreterEcoute(true);
    direMessage(texte ? "" : "Raconte d'abord quelques mots.");
    return texte;
  };
  /** Tout enlever pour recommencer ; un second appui rend le texte. */
  const effacer = () => {
    const texte = assembler(draft, enCours);
    arreterEcoute(true);
    direMessage("");
    modifier(j => {
      j.draft = texte ? "" : efface;
    });
    setEfface(texte);
  };
  const ranger = async () => {
    const texte = ecouter();
    if (!texte || enTri) return;
    setEnTri(true);
    const connus = people.map(p => p.name),
      neufs = montre(j, "cercle") ? prenomsInconnus(texte, connus, pasProches) : [],
      recit = await rangerLeRecit(texte, [...connus, ...neufs.map(p => p.nom)]);
    for (const p of recit.personnes) {
      const neuf = neufs.find(x => x.nom == p.nom);
      if (neuf) p.neuf = { ...neuf, choix: "" };
    }
    // Partie ailleurs pendant ce temps : son texte est toujours dans la zone, rien ne doit s'ouvrir.
    if (!ici.current) return;
    setEnTri(false);
    if (montre(j, "biblio"))
      recit.envies = lireLesEnvies(
        recit.phrases.map(p => p.texte),
        titreConnu,
        [...connus, ...neufs.map(p => p.nom)],
      );
    // Vouloir voir un film, ce n'est pas l'avoir vu : rien de cette phrase ne va dans la journée.
    const dites = recit.phrases.filter((_, i) => !recit.envies?.some(e => e.phrase == i && e.entiere));
    if (dites.length < recit.phrases.length) {
      const faits = trierLeRecit(dites.map(p => p.texte.replace(/[.!?…]*$/, ".")).join(" "), []).trouvailles;
      recit.trouvailles = recit.trouvailles.filter(t => faits.some(f => f.theme == t.theme && f.champ == t.champ));
    }
    trier(recit);
    scrollTo(0, 0);
  };
  /** Un univers remplace l'orbe : une onde, un magnétophone… Le mot n'irait plus. */
  const dessine = !!useUnivers()?.pieces.Orbe;
  return (
    <div className="talk" style={teinte(COULEUR)}>
      <h3>{tr(ecoute ? "Je t’écoute…" : "Raconte-moi ta journée")}</h3>
      <small>
        {tr(
          ecoute
            ? dessine
              ? "Touche encore quand tu as fini."
              : "Touche l’orbe quand tu as fini."
            : telephone
              ? dessine
                ? "Touche pour parler, ou écris."
                : "Touche l’orbe et parle, ou écris."
              : "Touche l’orbe, puis le micro du clavier. Ou écris.",
        )}
      </small>
      <Orbe ecoute={ecoute} toucher={() => parler() || zone.current?.focus()} />
      <Saisie
        type="zone"
        zoneRef={zone}
        lignes={2}
        valeur={ecoute ? assembler(draft, enCours) : draft}
        saisir={texte =>
          modifier(j => {
            j.draft = texte;
          })
        }
        readOnly={ecoute || enTri}
        placeholder={tr("Ce qui t'est arrivé, ressenti, lu, vu…")}
        aria-label={tr("Raconte-moi ta journée")}
      />
      <div className="ranger">
        <Bouton
          classe="btn wide"
          disabled={enTri || !(draft.trim() || enCours || efface)}
          aria-label={tr(draft.trim() || enCours || !efface ? "Effacer tout le texte" : "Remettre le texte")}
          onClick={effacer}
        >
          {tr(draft.trim() || enCours || !efface ? "Effacer" : "Remettre")}
        </Bouton>
        <Bouton classe="btn wide" disabled={enTri} onClick={ranger}>
          {tr(enTri ? "Je range…" : "Ranger")}
        </Bouton>
        {/* Une seule capsule à la fois : le bouton revient quand elle a été lue, ou effacée. */}
        {!capsule && montre(j, "capsule") && (
          <Bouton classe="btn wide avec-dessin" disabled={enTri} onClick={() => setASceller(ecouter())}>
            <Picto nom="sablier" /> {tr("Sceller")}
          </Bouton>
        )}
      </div>
      {children}
      {aSceller && <Sceller texte={aSceller} fermer={() => setASceller("")} />}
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

const dire = ({ valeur, type }: Trouvaille) =>
  valeur === true
    ? "✓"
    : type == "duree"
      ? enDuree(valeur as number)
      : [valeur]
          .flat()
          .map(v => tr(String(v)))
          .join(", ");

/** Ce que l'app a compris, à corriger avant d'enregistrer. */
function Verification({ recit, setRecit, jour }: { recit: Recit; setRecit: (r: Recit | null) => void; jour: string }) {
  const { phrases, trouvailles, personnes, envies = [] } = recit,
    /** Une phrase qui ne dit que cette envie ira dans la bibliothèque, pas dans la journée. */
    ailleurs = (i: number) => envies.some(e => e.phrase == i && e.entiere && e.garde);
  const changerPhrase = (i: number, theme: string) =>
    setRecit({ ...recit, phrases: phrases.with(i, { ...phrases[i], theme }) });
  const basculerTrouvaille = (i: number) =>
    setRecit({ ...recit, trouvailles: trouvailles.with(i, { ...trouvailles[i], garde: !trouvailles[i].garde }) });
  const changerPersonne = (i: number, partie: Partial<Evoquee>) =>
    setRecit({ ...recit, personnes: personnes.with(i, { ...personnes[i], ...partie }) });
  const valider = () => {
    enregistrer({ ...recit, phrases: phrases.filter((_, i) => !ailleurs(i)) }, jour);
    setRecit(null);
  };
  return (
    <Panneau couleur={COULEUR} marge>
      <h3>{tr("Vérifie, puis enregistre")}</h3>
      {recit.ia && <small>{tr("Rangé par Shin. Il peut se tromper.")}</small>}
      {phrases.map(
        ({ texte, theme }, i) =>
          ailleurs(i) || (
            <div key={i} className="told">
              <div>{texte}</div>
              <select
                className="chip"
                aria-label={tr("Catégorie")}
                value={theme}
                onChange={e => changerPhrase(i, e.target.value)}
              >
                {THEMES.map(({ id, nom }) => (
                  <option key={id} value={id}>
                    {tr(nom)}
                  </option>
                ))}
              </select>
            </div>
          ),
      )}
      {envies.length > 0 && <EnviesDuRecit recit={recit} setRecit={setRecit} />}
      {trouvailles.length > 0 && (
        <>
          <h3>{tr("Repéré dans ton récit")}</h3>
          <small>{tr("Touche une information pour l'écarter.")}</small>
          <div className="chips">
            {trouvailles.map((t, i) => (
              <Bouton key={t.theme + t.champ} classe="chip" actif={t.garde} onClick={() => basculerTrouvaille(i)}>
                {tr(themeDe(t.theme).nom)} › {tr(t.champ)} : {dire(t)}
              </Bouton>
            ))}
          </div>
        </>
      )}
      {personnes.length > 0 && (
        <>
          <h3>{tr("Les gens de ton récit")}</h3>
          <small>{tr("« Juste évoqué » ne compte pas comme une rencontre.")}</small>
          {personnes.map((p, i) => (
            <UnePersonne key={p.nom} p={p} changer={partie => changerPersonne(i, partie)} />
          ))}
        </>
      )}
      <div className="chips">
        <Bouton onClick={valider}>{tr("Enregistrer dans ma journée")}</Bouton>
        <Bouton onClick={() => setRecit(null)}>{tr("Annuler")}</Bouton>
      </div>
    </Panneau>
  );
}

const CONTACTS = [
  ["En vrai", "Vu en vrai"],
  ["Appel", "Appel"],
  ["Message", "Message"],
  [EVOQUE, "Juste évoqué"],
] as const;
/** Quelqu'un dont parle le récit : vu, appelé, ou seulement évoqué. Inconnu du Cercle, on propose d'abord de l'y ajouter. */
function UnePersonne({ p, changer }: { p: Evoquee; changer: (partie: Partial<Evoquee>) => void }) {
  const { neuf } = p;
  return (
    <div className="personne-du-recit" role="group" aria-label={p.nom}>
      <p>
        {p.nom}
        {neuf && <small>{tr("pas dans ton Cercle")}</small>}
      </p>
      {neuf && (
        <Choix
          options={[
            ["ajouter", tr("Ajouter")],
            ["ignorer", tr("Ignorer")],
          ]}
          valeur={neuf.choix}
          choisir={choix => changer({ neuf: { ...neuf, choix: neuf.choix == choix ? "" : choix } })}
        />
      )}
      {neuf?.choix == "ignorer" && <small>{tr("Ce prénom ne sera plus proposé.")}</small>}
      {neuf?.choix == "ajouter" && (
        <>
          <label className="lab">{tr("Lien avec moi")}</label>
          <div className="chips">
            {LIENS.map(l => (
              <Bouton
                key={l}
                classe="chip"
                actif={neuf.rel == l}
                style={teinte(COULEURS_DES_LIENS[l])}
                onClick={() => changer({ neuf: { ...neuf, rel: l } })}
              >
                {nomDuLien(l)}
              </Bouton>
            ))}
          </div>
        </>
      )}
      {(!neuf || neuf.choix == "ajouter") && (
        <>
          {neuf && <label className="lab">{tr("Ce jour-là")}</label>}
          <Choix
            options={CONTACTS.map(([cle, nom]) => [cle, tr(nom)] as const)}
            valeur={p.comment as (typeof CONTACTS)[number][0]}
            choisir={comment => changer({ comment })}
          />
        </>
      )}
    </div>
  );
}

/** Range le récit validé dans le journal. */
function enregistrer({ phrases, trouvailles, personnes, envies = [] }: Recit, jour: string) {
  const gardees = trouvailles.filter(t => t.garde),
    entrent = personnes.filter(p => p.neuf?.choix == "ajouter"),
    ignores = personnes.filter(p => p.neuf?.choix == "ignorer"),
    presentes = personnes.filter(p => p.comment != EVOQUE && (!p.neuf || p.neuf.choix == "ajouter"));
  modifier(j => {
    for (const { nom, neuf } of entrent)
      (j.people ??= []).push({
        ...{ name: nom, rel: neuf!.rel || "Autre" },
        ...(neuf!.role && { role: tr(neuf!.role) }),
        ...(neuf!.since && { since: neuf!.since }),
      });
    if (ignores.length) j.pasProches = [...new Set([...(j.pasProches ?? []), ...ignores.map(p => p.nom)])];
    if (phrases.length)
      ((j.told ??= {})[jour] ??= []).push(...phrases.map(({ texte, theme }) => ({ t: theme, x: texte })));
    rangerLesEnvies(j, envies);
    // Deux séances racontées le même jour font deux fiches, sans effacer la première.
    const enFois = new Map<string, Reponses>();
    for (const { theme, champ, type, principal, valeur } of gardees) {
      const question = TOUS_LES_CHAMPS.find(c => c.theme.id == theme && c.champ.nom == champ)?.parent?.nom ?? champ,
        cleDeFois = theme + "|" + question;
      if (cleDeFois in SORTES) {
        enFois.set(cleDeFois, { ...enFois.get(cleDeFois), [champ]: valeur as Reponse });
        continue;
      }
      const duTheme = ((j.d[jour] ??= {})[theme] ??= {}),
        avant = duTheme[champ];
      if (type == "choixMultiple")
        duTheme[champ] = [...new Set([...((avant as string[]) ?? []), ...(valeur as string[])])];
      // Les sommes d'argent s'ajoutent à celles déjà notées ce jour-là.
      else if (champ.endsWith("(€)") && avant != null)
        duTheme[champ] = +((avant as number) + (valeur as number)).toFixed(2);
      else duTheme[champ] = valeur;
      if (!principal) continue;
      const cle = theme + "|" + champ;
      j.o ??= {};
      j.o[jour] = [...(j.o[jour] ?? []).filter(c => c != cle), cle];
    }
    for (const [cle, valeurs] of enFois) raconterUneFois(j, jour, cle, valeurs);
    if (presentes.length) raconterDesPersonnes(j, jour, presentes);
    j.draft = "";
  });
  const themes = new Set([
    ...phrases.map(p => p.theme),
    ...gardees.map(t => t.theme),
    ...(presentes.length ? ["soc"] : []),
  ]);
  const ou = [...themes].map(id => tr(themeDe(id).nom));
  if (envies.some(e => e.garde)) ou.push(tr("Bibliothèque"));
  direMessage(frEn("Enregistré dans : ", "Saved in: ") + ou.join(", ") + ".");
}
