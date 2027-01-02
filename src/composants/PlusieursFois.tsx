import { useMemo, type ReactNode } from "react";
import { aUneFiche, estPour, SORTES, titreDe } from "../donnees/fois";
import { RETOURS_A_LA_LIGNE, type Champ } from "../donnees/themes";
import {
  ajouterUneFois,
  changerUneFois,
  commentDe,
  COMMENTS,
  dejaNotees,
  demandeComment,
  direLaFois,
  estVide,
  foisDu,
  oterUneFois,
  pasDeLaMontre,
  purger,
} from "../outils/fois";
import { journal, repondre, reponses, useJournal, type Fois } from "../outils/journal";
import { frEn, langue, tr } from "../outils/langue";
import { simplifier } from "../outils/recit";
import { Bouton, Choix } from "./Base";
import { ReponseDuChamp } from "./Champs";
import { montre } from "../outils/panneaux";
import { Pratique } from "./Pratique";
import { useEnPartant } from "./enPartant";
import { Heure } from "./Heure";
import { Actions, Ligne, sansBouger, useOuverte } from "./LigneRangee";
import { Personnes } from "./Personnes";

/** Une bulle à toucher : une réponse d'une question, ou une question entière quand plusieurs partagent la même rangée (le sport). */
interface Bulle {
  champ: Champ;
  o?: string;
  texte: string;
  actif: boolean;
}

/**
 * Ce qui peut arriver plusieurs fois par jour. On touche une bulle, une fiche s'ouvre dessous ; validée, il n'en reste qu'une ligne, et la
 * bulle en ouvre une autre.
 */
export function PlusieursFois({
  champs,
  theme,
  jour,
  sansBulles,
}: {
  champs: Champ[];
  theme: string;
  jour: string;
  /** Les réponses se cochent ailleurs : ici, seulement les fiches. */
  sansBulles?: boolean;
}) {
  const j = useJournal(),
    r = reponses(j, jour, theme),
    [ouverte, setOuverte] = useOuverte(),
    groupe = champs.length > 1 || champs[0].type == "case",
    cleDe = (c: Champ) => theme + "|" + c.nom,
    toutes = champs.flatMap(champ => foisDu(j, jour, cleDe(champ)).map(f => ({ champ, f }))),
    enCours = toutes.find(({ champ, f }) => ouverte?.cle == cleDe(champ) && ouverte.fois == f.id),
    rangees = toutes.filter(t => t != enCours),
    fermer = () => setOuverte(null);
  const bulles: Bulle[] = groupe
    ? champs.map(champ => ({ champ, texte: tr(champ.nom), actif: toutes.some(t => t.champ == champ) }))
    : (champs[0].type == "ouiNon" ? ["Oui", "Non"] : champs[0].options).map(o => {
        const [champ] = champs,
          valeur = r[champ.nom];
        return { champ, o, texte: tr(o), actif: Array.isArray(valeur) ? valeur.includes(o) : valeur == o };
      });
  /** « Oui » ne dit rien de la fois elle-même : seules les vraies réponses y sont notées. */
  const optionDe = ({ champ, o }: Bulle) => (/^choix/.test(champ.type) ? o : undefined);
  const ajouter = (champ: Champ, o?: string) =>
    setOuverte({ cle: cleDe(champ), reponse: o, fois: ajouterUneFois(jour, cleDe(champ), o) });
  const toucher = (b: Bulle) => {
    const { champ } = b,
      cle = cleDe(champ),
      o = optionDe(b),
      liste = foisDu(j, jour, cle),
      valeur = r[champ.nom];
    if (champ.type == "ouiNon" && b.o == "Non") {
      // Des fiches disent le contraire : il faut d'abord les supprimer.
      if (!liste.length) repondre(jour, theme, champ.nom, valeur == "Non" ? null : "Non", true);
      return;
    }
    if (o && !aUneFiche(cle, o)) {
      fermer();
      if (champ.type == "choix") {
        for (const f of liste) oterUneFois(jour, cle, f.id);
        return repondre(jour, theme, champ.nom, valeur == o ? null : o, true);
      }
      const choix = (valeur as string[] | undefined) ?? [];
      return repondre(jour, theme, champ.nom, b.actif ? choix.filter(x => x != o) : [...choix, o], true);
    }
    const siennes = liste.filter(f => f.o == o);
    if (enCours?.champ == champ && enCours.f.o == o) {
      fermer();
      // Ouverte pour rien, et refermée : la bulle s'éteint.
      if (estVide(enCours.f) && siennes.length == 1) oterUneFois(jour, cle, enCours.f.id);
      return;
    }
    const enAttente = siennes.find(estVide);
    if (SORTES[cle].seul && liste.length) {
      changerUneFois(jour, cle, liste[0].id, f => void (f.o = o));
      setOuverte({ cle, reponse: o, fois: liste[0].id });
    } else if (enAttente) setOuverte({ cle, reponse: o, fois: enAttente.id });
    else ajouter(champ, o);
  };
  // Les pas de la montre se voient sans qu'une marche soit dite. Toucher cette ligne, ou la bulle, ouvre la même fiche, déjà remplie.
  const marche = champs.find(c => c.nom == "Marche"),
    marches = toutes.filter(t => t.champ == marche),
    pas = marche && !marches.length ? pasDeLaMontre(j, jour) : undefined,
    sortes = new Set(toutes.map(({ champ, f }) => champ.nom + "|" + (f.o ?? ""))),
    /** La première marche porte les pas de la montre, tant que la personne n'en a pas écrit d'autres. */
    avecLesPas = (f: Fois, champ: Champ): Fois =>
      champ == marche && f == marches[0]?.f && !marches.some(t => t.f.r.Pas != null) && pasDeLaMontre(j, jour)
        ? { ...f, r: { Pas: pasDeLaMontre(j, jour)!, ...f.r } }
        : f,
    [seule] = toutes,
    sorte = seule && SORTES[cleDe(seule.champ)];
  return (
    <>
      {!sansBulles && (
        <div className="chips">
          {bulles.flatMap(b => [
            RETOURS_A_LA_LIGNE[b.champ.nom]?.includes(b.o ?? "") && <span key={"ligne " + b.texte} className="br" />,
            <Bouton
              key={b.texte}
              classe="chip"
              actif={b.actif}
              onClick={e => sansBouger(e.currentTarget, () => toucher(b))}
            >
              {b.texte}
            </Bouton>,
          ])}
        </div>
      )}
      {enCours && (
        <UneFois
          key={enCours.f.id}
          champ={enCours.champ}
          cle={cleDe(enCours.champ)}
          theme={theme}
          jour={jour}
          f={avecLesPas(enCours.f, enCours.champ)}
          fermer={fermer}
        />
      )}
      {(rangees.length > 0 || !!pas) && (
        <div className="rangees">
          {rangees.map(({ champ, f }) => (
            <Ligne
              key={f.id + champ.nom}
              {...direLaFois(cleDe(champ), avecLesPas(f, champ))}
              ouvrir={() => setOuverte({ cle: cleDe(champ), reponse: f.o, fois: f.id })}
            />
          ))}
          {!!pas && (
            <Ligne
              nom={tr("Marche")}
              detail={[pas.toLocaleString(langue()) + frEn(" pas", " steps"), tr("de ta montre")]}
              ouvrir={() => ajouter(marche!)}
            />
          )}
          {!enCours && sortes.size == 1 && !sorte.seul && !sansBulles && (
            <Bouton classe="une-autre" onClick={() => ajouter(seule.champ, seule.f.o)}>
              {tr(sorte.autre ?? "+ Ajouter")}
            </Bouton>
          )}
        </div>
      )}
    </>
  );
}

/** Une fiche ouverte : ses détails, ce qui a déjà été noté un autre jour, et de quoi valider. */
export function UneFois({
  champ,
  cle,
  theme,
  jour,
  f,
  fermer,
  entete,
}: {
  champ: Champ;
  cle: string;
  theme: string;
  jour: string;
  f: Fois;
  fermer: () => void;
  entete?: ReactNode;
}) {
  const titre = titreDe(cle, f.o),
    details = champ.sousChamps.filter(c => estPour(cle, c.nom, f.o)),
    // Le nom d'abord : c'est lui qu'on cherche parmi ceux d'avant.
    ordre = [...details.filter(c => c.nom == titre), ...details.filter(c => c.nom != titre)],
    connues = useMemo(() => dejaNotees(journal(), jour, cle, f.o), [jour, cle, f.o]),
    ecrit = simplifier(String(f.r[titre ?? ""] ?? "")).trim(),
    proposees = connues
      .filter(c => simplifier(c.texte).trim() != ecrit && simplifier(c.texte).includes(ecrit))
      .slice(0, 6),
    changer = (recette: (f: Fois) => void) => changerUneFois(jour, cle, f.id, recette);
  useEnPartant(() => purger(jour, cle, f.id));
  return (
    <div className="oeuvre-du-jour">
      {entete ?? <b className="titre-de-fiche">{tr(f.o ?? champ.nom)}</b>}
      {SORTES[cle].avec && (
        <>
          <span className="lab">{tr("Avec qui ?")}</span>
          <Personnes
            bref
            choisies={f.avec ?? []}
            basculer={nom =>
              changer(f => {
                const avec = f.avec ?? [];
                f.avec = avec.includes(nom) ? avec.filter(n => n != nom) : [...avec, nom];
              })
            }
            garder={() => foisDu(journal(), jour, cle).some(x => x.id == f.id)}
          />
        </>
      )}
      {cle == "loi|Musique" && f.o == "Pratique" && montre(journal(), "morceaux") && montre(journal(), "biblio") && (
        <Pratique jour={jour} cle={cle} f={f} />
      )}
      {demandeComment(cle, f.o) && (
        <div className="detail">
          <span className="lab">{tr("Comment")}</span>
          <Choix
            options={COMMENTS.map(c => [c, tr(c)] as const)}
            valeur={commentDe(f)}
            choisir={c =>
              changer(f => {
                if (c == "En vrai") delete f.c;
                else f.c = c;
              })
            }
          />
        </div>
      )}
      {ordre.map(c => (
        <div key={c.nom} className="detail">
          <span className="lab">{tr(c.nom)}</span>
          <ReponseDuChamp
            champ={c}
            theme={theme}
            jour={jour}
            valeur={f.r[c.nom]}
            changer={x =>
              changer(f => {
                if (x == null || x === "" || (Array.isArray(x) && !x.length)) delete f.r[c.nom];
                else f.r[c.nom] = x;
              })
            }
          />
          {c.nom == titre && proposees.length > 0 && (
            <div className="chips deja" aria-label={tr("Déjà noté")} role="group">
              {proposees.map(p => (
                <Bouton key={p.texte} classe="chip" onClick={() => changer(f => void Object.assign(f.r, p.r))}>
                  {p.texte}
                </Bouton>
              ))}
            </div>
          )}
        </div>
      ))}
      {SORTES[cle].avec && (
        <div className="detail">
          <span className="lab">{tr("À quelle heure")}</span>
          <Heure
            nom={tr("À quelle heure")}
            valeur={f.h}
            saisir={h =>
              changer(f => {
                if (h) f.h = h;
                else delete f.h;
              })
            }
          />
        </div>
      )}
      <Actions
        supprimer={() => {
          fermer();
          oterUneFois(jour, cle, f.id);
        }}
        valider={fermer}
      />
    </div>
  );
}
