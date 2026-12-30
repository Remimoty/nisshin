import { useEffect, useEffectEvent, useState } from "react";
import { Bouton, BoutonIcone, Panneau } from "../composants/Base";
import { ListeDeChamps } from "../composants/Champs";
import { EnTete } from "../composants/EnTete";
import { Evolution } from "../composants/Evolution";
import { Extraits } from "../composants/Extraits";
import { Musique } from "../composants/Musique";
import { Picto } from "../composants/Picto";
import { themeDe, type Theme, type Tuile } from "../donnees/themes";
import { essentielRempli, terminee, toutRempli } from "../outils/avancement";
import { couleurDeTheme } from "../outils/couleurs";
import { decaler, enDuree } from "../outils/dates";
import { tuileDeLaQuestion } from "../outils/duJour";
import { champsReplies, modifier, reponses, sommeil, useJournal } from "../outils/journal";
import { frEn, tr } from "../outils/langue";
import { semer, sorteDUnReve } from "../outils/graines";
import { useGarde } from "../outils/magasin";
import { allerAEtape, basculerCourbe, estEnSaisie, glisserVers, useNavigation } from "../outils/navigation";
import { champsDe, etapesDe, montre, tuilesDe, type TuileVisible } from "../outils/panneaux";
import { EnCours } from "./Fiches";
import { Question } from "./Question";
import { Statistiques } from "./Statistiques";

/** Une tuile ouverte : ses champs à remplir, ou ses courbes. */
export function PageDeTuile({ tuile }: { tuile: TuileVisible }) {
  const j = useJournal(),
    { jour, courbe, etape } = useNavigation();
  return (
    <>
      <EnTete page={tuile.nom} titre={tuile.titre}>
        <Musique />
        <BoutonIcone
          icone={courbe ? "Saisie" : "Courbe"}
          nom={tr(courbe ? "Saisie" : "Courbe")}
          onClick={basculerCourbe}
        />
      </EnTete>
      {courbe && <Voisines nom={tuile.nom} />}
      {tuile.nom == "Découvertes" && !courbe && montre(j, "biblio") && <EnCours />}
      {tuile.themes.map(id => (
        <Panneau key={id} couleur={couleurDeTheme(j, id)} marge>
          {tuile.themes.length > 1 && <h3 className="ttl">{tr(themeDe(id).nom)}</h3>}
          {courbe ? <Statistiques theme={themeDe(id)} /> : <SaisieDuTheme key={jour} theme={themeDe(id)} jour={jour} />}
        </Panneau>
      ))}
      {!courbe && (
        <>
          {tuileDeLaQuestion(jour) == tuile.nom && <Question key={jour} jour={jour} />}
          <Reinitialiser key={"effacer" + jour} tuile={tuile} jour={jour} />
          <MarquerTerminee tuile={tuile} jour={jour} />
        </>
      )}
      {etape != null && <Parcours key={etape} tuile={tuile} etape={etape} />}
    </>
  );
}

/** Les flèches pour passer d'une tendance à l'autre, comme en glissant ; après la dernière, on revient à la première. */
function Voisines({ nom }: { nom: string }) {
  const tuiles = tuilesDe(useJournal()),
    place = tuiles.findIndex(t => t.nom == nom),
    aller = (sens: number) => glisserVers(tuiles[(place + sens + tuiles.length) % tuiles.length].nom);
  if (tuiles.length < 2) return null;
  return (
    <div className="entre">
      <BoutonIcone icone="Retour" nom={tr("Avant")} onClick={() => aller(-1)} />
      <small>
        {place + 1} / {tuiles.length}
      </small>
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
    { principaux, autres } = champsDe(j, id);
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
      <ListeDeChamps champs={principaux} theme={id} jour={jour} replies={remplis ? [] : replies} />
      {autres.length > 0 && <Bouton onClick={() => setDetails(!details)}>{tr(details ? "Moins" : "Détails")}</Bouton>}
      {details && <ListeDeChamps champs={autres} theme={id} jour={jour} replies={remplis ? [] : replies} />}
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
        if (id == "soc") delete j.meet?.[jour];
        if (j.told?.[jour]) j.told[jour] = j.told[jour].filter(extrait => extrait.t != id);
        if (j.o?.[jour]) j.o[jour] = j.o[jour].filter(champ => !champ.startsWith(id + "|"));
      }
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

/** Précédent / Suivant quand on enchaîne les tuiles, et passage automatique une fois l'essentiel rempli. */
function Parcours({ tuile, etape }: { tuile: Tuile; etape: number }) {
  const j = useJournal(),
    { jour, courbe } = useNavigation(),
    [depart] = useState(j),
    combien = etapesDe(j).length,
    derniere = etape == combien - 1,
    // On n'enchaîne que si la personne vient de remplir quelque chose sur cette tuile.
    onEnchaine = j !== depart && !courbe && essentielRempli(j, jour, tuile),
    attente = toutRempli(j, jour, tuile) ? 2000 : 8000;

  useEffect(() => {
    if (!onEnchaine) return;
    const minuterie = setTimeout(() => estEnSaisie() || allerAEtape(etape + 1), attente),
      annuler = () => clearTimeout(minuterie);
    // Toucher l'écran ou écrire : la personne veut rester.
    addEventListener("pointerdown", annuler);
    addEventListener("input", annuler);
    return () => {
      annuler();
      removeEventListener("pointerdown", annuler);
      removeEventListener("input", annuler);
    };
  }, [onEnchaine, attente, etape, j]);

  return (
    <>
      <div className="chips">
        {etape > 0 && <Bouton onClick={() => allerAEtape(etape - 1)}>{tr("Précédent")}</Bouton>}
        <Bouton onClick={() => allerAEtape(etape + 1)}>{tr(derniere ? "Terminer" : "Suivant")}</Bouton>
        <span style={{ alignSelf: "center" }}>
          {etape + 1}
          {frEn(" sur ", " of ")}
          {combien}
        </span>
      </div>
      {onEnchaine && <p>{tr("Essentiel rempli, la suite arrive. Touche l'écran pour rester.")}</p>}
    </>
  );
}
