import { useState } from "react";
import { Bouton, Panneau } from "../composants/Base";
import { EnTete } from "../composants/EnTete";
import { Saisie } from "../composants/Saisie";
import { GUIDE, type Sujet } from "../donnees/guide";
import { entourer, lancerLaVisite, useMots } from "../outils/guide";
import { useJournal } from "../outils/journal";
import { tr } from "../outils/langue";
import { useGarde } from "../outils/magasin";
import { commencer, ouvrirReglage, PAGE_GUIDE } from "../outils/navigation";
import { simplifier } from "../outils/recit";
import { Bascule } from "./reglages/Menu";

/** Tout ce que l'app sait faire, et un bouton qui y emmène. Les textes sont dans donnees/guide.ts. */
export function Guide() {
  const j = useJournal(),
    [voulu, setVoulu] = useGarde("recherche du guide", ""),
    /** Le sujet déplié : Retour, après un « Montre-moi », le retrouve ouvert. */
    [ouvert, setOuvert] = useGarde("sujet du guide", ""),
    { allumes, regler } = useMots(),
    mots = simplifier(voulu).trim().split(/\s+/).filter(Boolean),
    rubriques = GUIDE.map(r => ({
      ...r,
      sujets: r.sujets.filter(s => {
        if (s.absent?.()) return false;
        const texte = simplifier([r.nom, s.nom, s.texte].map(tr).join(" "));
        return mots.every(mot => texte.includes(mot));
      }),
    })).filter(r => r.sujets.length);
  return (
    <>
      <EnTete page={PAGE_GUIDE} />
      <Saisie
        valeur={voulu}
        saisir={setVoulu}
        placeholder={tr("Chercher : budget, photo, rappel…")}
        aria-label={tr("Chercher dans le guide")}
        enterKeyHint="search"
        onKeyDown={e => e.key == "Enter" && e.currentTarget.blur()}
      />
      <div className="page-guide">
        {!rubriques.length && <p role="status">{tr("Rien à ce nom. Essaie un mot plus simple.")}</p>}
        {rubriques.map(r => (
          <Panneau key={r.nom} couleur={r.couleur} marge>
            <h3>{tr(r.nom)}</h3>
            {r.sujets.map(s => (
              <UnSujet
                key={s.nom}
                sujet={s}
                cache={!!s.cache?.(j)}
                ouvert={ouvert == s.nom}
                basculer={() => setOuvert(ouvert == s.nom ? "" : s.nom)}
              />
            ))}
          </Panneau>
        ))}
        {!mots.length && (
          <Panneau couleur="#f2a541" marge>
            <h3>{tr("Reprendre depuis le début")}</h3>
            <Bascule
              nom="Un mot la première fois"
              aide="Deux phrases en haut d'une grande page, quand tu l'ouvres pour la première fois."
              actif={allumes}
              basculer={regler}
            />
            <Bouton
              onClick={() => {
                commencer();
                setTimeout(lancerLaVisite, 500);
              }}
            >
              {tr("Refaire la visite")}
            </Bouton>
          </Panneau>
        )}
      </div>
    </>
  );
}

function UnSujet({
  sujet: s,
  cache,
  ouvert,
  basculer,
}: {
  sujet: Sujet;
  cache: boolean;
  ouvert: boolean;
  basculer: () => void;
}) {
  const [parti, setParti] = useState(false);
  return (
    <div className="sujet">
      <button type="button" aria-expanded={ouvert} onClick={basculer}>
        <span>{tr(s.nom)}</span>
        <i aria-hidden="true">{ouvert ? "–" : "+"}</i>
      </button>
      {ouvert && (
        <div>
          <p>{tr(s.texte)}</p>
          {cache ? (
            <>
              <small>{tr("Tu l'as caché dans les réglages.")}</small>
              <Bouton onClick={() => ouvrirReglage(s.ou ?? "Mes pages", "Contenu")}>{tr("Le rallumer")}</Bouton>
            </>
          ) : (
            <Bouton
              disabled={parti}
              onClick={() => {
                // Deux appuis de suite ouvriraient deux fois la page.
                setParti(true);
                setTimeout(() => setParti(false), 800);
                s.aller();
                void entourer(s.cible);
              }}
            >
              {tr("Montre-moi")}
            </Bouton>
          )}
        </div>
      )}
    </div>
  );
}
