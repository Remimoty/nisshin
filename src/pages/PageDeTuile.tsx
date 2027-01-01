import { useEffect, useEffectEvent, useState } from "react";
import { Bouton, BoutonIcone, Panneau } from "../composants/Base";
import { ListeDeChamps } from "../composants/Champs";
import { EnTete } from "../composants/EnTete";
import { Evolution } from "../composants/Evolution";
import { Extraits } from "../composants/Extraits";
import { Musique } from "../composants/Musique";
import { DessinNeuf, Picto } from "../composants/Picto";
import { EN_PLUS } from "../donnees/statistiques";
import { themeDe, type Theme, type Tuile } from "../donnees/themes";
import { noterLaTuile } from "../outils/alleger";
import { terminee } from "../outils/avancement";
import { oublierLArgent } from "../outils/budget";
import { couleurDePanneau, couleurDeQuestion } from "../outils/couleurs";
import { decaler, enDuree } from "../outils/dates";
import { tuileDeLaQuestion } from "../outils/duJour";
import { champsReplies, modifier, reponses, sommeil, useJournal } from "../outils/journal";
import { frEn, tr } from "../outils/langue";
import { semer, sorteDUnReve } from "../outils/graines";
import { useGarde } from "../outils/magasin";
import { allerVoirLaPartie } from "../outils/planner";
import { allerVoir, ATLAS, basculerCourbe, glisserVers, useNavigation } from "../outils/navigation";
import { champsDe, jamaisRemplies, montre, tuilesDe, type TuileVisible } from "../outils/panneaux";
import { Question } from "./Question";
import { Statistiques } from "./Statistiques";

/** Une tuile ouverte : ses champs à remplir, ou ses courbes. */
export function PageDeTuile({ tuile }: { tuile: TuileVisible }) {
  const j = useJournal(),
    { jour, courbe } = useNavigation();
  // Ouverte, elle sert : l'app ne proposera pas de la cacher.
  useEffect(() => noterLaTuile(tuile.nom), [tuile.nom]);
  return (
    <>
      <EnTete page={tuile.nom} titre={tuile.titre}>
        {tuile.themes.includes("som") && !courbe && (
          <DessinNeuf cle="atlas" nom={tr("Atlas des rêves")} picto="reve" onClick={() => allerVoir(ATLAS)} />
        )}
        <Musique />
        <BoutonIcone
          icone={courbe ? "Saisie" : "Courbe"}
          nom={tr(courbe ? "Saisie" : "Courbe")}
          onClick={basculerCourbe}
        />
      </EnTete>
      <Voisines nom={tuile.nom} />
      {tuile.themes.map(id => (
        <Panneau key={id} couleur={couleurDePanneau(j, id)} marge long>
          {tuile.themes.length > 1 && (
            <h3 className="ttl">
              {tr(themeDe(id).nom)}
              {id == "fin" && !courbe && montre(j, "planner") && montre(j, "plBudget") && (
                <DessinNeuf
                  cle="budget"
                  nom={tr("Ouvrir mon budget")}
                  picto="argent"
                  onClick={() => allerVoirLaPartie("plBudget")}
                />
              )}
            </h3>
          )}
          {courbe ? (
            <>
              <Statistiques theme={themeDe(id)} />
              {(EN_PLUS[id] ?? []).map(mesure => (
                <Statistiques key={mesure.titre} theme={themeDe(id)} suite={mesure} />
              ))}
            </>
          ) : (
            <SaisieDuTheme key={jour} theme={themeDe(id)} jour={jour} />
          )}
        </Panneau>
      ))}
      {!courbe && (
        <>
          {tuileDeLaQuestion(jour) == tuile.nom && <Question key={jour} jour={jour} />}
          <Reinitialiser key={"effacer" + jour} tuile={tuile} jour={jour} />
          <MarquerTerminee tuile={tuile} jour={jour} />
        </>
      )}
    </>
  );
}

/** Les flèches pour passer d'une tuile à l'autre, à remplir ou en courbes, comme en glissant ; après la dernière, on revient à la première. */
function Voisines({ nom }: { nom: string }) {
  const tuiles = tuilesDe(useJournal()),
    place = tuiles.findIndex(t => t.nom == nom),
    aller = (sens: number) => glisserVers(tuiles[(place + sens + tuiles.length) % tuiles.length].nom);
  if (tuiles.length < 2) return null;
  return (
    <div className="entre">
      <BoutonIcone icone="Retour" nom={tr("Avant")} onClick={() => aller(-1)} />
      <small>{`${place + 1} / ${tuiles.length}`}</small>
      <BoutonIcone icone="Avancer" nom={tr("Après")} onClick={() => aller(1)} />
    </div>
  );
}

const estUnTexte = (e: EventTarget) => (e as Element).matches("textarea,input:not([type=range])");

function SaisieDuTheme({ theme, jour }: { theme: Theme; jour: string }) {
  const j = useJournal(),
    { id } = theme,
    [remplis, setRemplis] = useGarde("remplis " + id, false),
    [details, setDetails] = useGarde("details " + id, false),
    // Rien ne se replie pendant qu'on écrit : le champ sauterait sous le doigt. On attend le prochain appui.
    [figes, setFiges] = useState<string[] | null>(null),
    replies = figes ?? champsReplies(j, jour, id),
    { principaux, autres } = champsDe(j, id),
    cachees = jamaisRemplies(j, id),
    combien = principaux.length + autres.length,
    nuance = (rang: number) => couleurDeQuestion(j, id, rang, combien);
  return (
    <div
      style={{ display: "contents" }}
      onFocus={e => estUnTexte(e.target) && setFiges(replies)}
      onClick={e => estUnTexte(e.target) || setFiges(null)}
    >
      <Extraits jour={jour} theme={id} />
      {replies.length > 0 && (
        <Bouton onClick={() => setRemplis(!remplis)}>
          {remplis
            ? tr("Masquer les remplis")
            : frEn(`Revoir les remplis (${replies.length})`, `Show filled in (${replies.length})`)}
        </Bouton>
      )}
      <ListeDeChamps champs={principaux} theme={id} jour={jour} replies={remplis ? [] : replies} nuance={nuance} />
      {autres.length > 0 && <Bouton onClick={() => setDetails(!details)}>{tr(details ? "Moins" : "Détails")}</Bouton>}
      {details && (
        <ListeDeChamps
          champs={autres}
          theme={id}
          jour={jour}
          replies={remplis ? [] : replies}
          nuance={i => nuance(principaux.length + i)}
        />
      )}
      {cachees.length > 0 && (
        <p>
          <small>
            {frEn(
              `${cachees.length} question${cachees.length > 1 ? "s" : ""} jamais remplie${cachees.length > 1 ? "s" : ""}, cachée${cachees.length > 1 ? "s" : ""}. Réglages, Contenu.`,
              `${cachees.length} question${cachees.length > 1 ? "s" : ""} never filled in, hidden. Settings, Content.`,
            )}
          </small>
        </p>
      )}
      {id == "som" && <DureeDuSommeil jour={jour} />}
      {id == "som" && <ReveASemer key={jour} jour={jour} />}
    </div>
  );
}

/** Un rêve peut devenir une idée de film. */
function ReveASemer({ jour }: { jour: string }) {
  const j = useJournal(),
    reve = reponses(j, jour, "som")["Description du rêve"];
  if (typeof reve != "string" || reve.trim().length < 4 || !montre(j, "raconte")) return null;
  const semee = j.graines?.some(g => g.x == reve.trim());
  return (
    <Bouton classe="btn wide avec-dessin" disabled={semee} onClick={() => semer(reve.trim(), sorteDUnReve(j))}>
      <Picto nom="plante" />{" "}
      {tr(
        semee
          ? "Semé dans tes graines"
          : sorteDUnReve(j) == "film"
            ? "En faire une graine de film"
            : "En faire une graine",
      )}
    </Bouton>
  );
}

function DureeDuSommeil({ jour }: { jour: string }) {
  const j = useJournal(),
    nuit = sommeil(reponses(j, jour, "som"));
  if (nuit == null) return null;
  return (
    <h3>
      {frEn("Durée de sommeil : ", "Sleep duration: ")}
      {enDuree(nuit)}
      <Evolution
        valeur={nuit}
        avant={sommeil(reponses(j, decaler(jour, -1), "som"))}
        sens={1}
        afficher={enDuree}
        suite={frEn(" vs veille", " vs day before")}
      />
    </h3>
  );
}

/** Efface la tuile du jour, après une seconde confirmation. */
function Reinitialiser({ tuile, jour }: { tuile: Tuile; jour: string }) {
  const [arme, setArme] = useGarde("effacer", ""),
    cle = jour + tuile.nom,
    pret = arme == cle;
  const effacer = () => {
    setArme("");
    modifier(j => {
      for (const id of tuile.themes) {
        delete j.d[jour]?.[id];
        delete j.why?.[jour]?.[id];
        for (const cle of Object.keys(j.fois?.[jour] ?? {})) if (cle.startsWith(id + "|")) delete j.fois![jour][cle];
        for (const cle of Object.keys(j.demi?.[jour] ?? {})) if (cle.startsWith(id + "|")) delete j.demi![jour][cle];
        if (id == "soc") delete j.meet?.[jour];
        if (j.told?.[jour]) j.told[jour] = j.told[jour].filter(extrait => extrait.t != id);
        if (j.o?.[jour]) j.o[jour] = j.o[jour].filter(champ => !champ.startsWith(id + "|"));
      }
      if (tuile.themes.includes("fin")) oublierLArgent(j, jour);
      delete j.end?.[jour]?.[tuile.nom];
    });
  };
  // En quittant la page, on oublie la première pression : un effacement ne doit pas attendre son heure.
  const desarmer = useEffectEvent(() => setArme(""));
  useEffect(() => () => desarmer(), []);
  return (
    <BoutonIcone
      classe="btn act"
      icone="Effacer"
      nom={tr(pret ? "Confirmer l'effacement" : "Réinitialiser la tuile")}
      style={pret ? { color: "#ff7d7d", borderColor: "#ff7d7d" } : undefined}
      onClick={pret ? effacer : () => setArme(cle)}
    >
      {pret && " ?"}
    </BoutonIcone>
  );
}

function MarquerTerminee({ tuile, jour }: { tuile: Tuile; jour: string }) {
  const finie = terminee(useJournal(), jour, tuile);
  return (
    <BoutonIcone
      classe="btn act"
      icone={finie ? "Rouvrir" : "Terminer"}
      nom={tr(finie ? "Rouvrir la tuile" : "Marquer comme terminée")}
      onClick={() =>
        modifier(j => {
          ((j.end ??= {})[jour] ??= {})[tuile.nom] = !finie;
        })
      }
    />
  );
}
