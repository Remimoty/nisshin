import { CHAMPS_NEUTRES, MIEUX_SI_CA_BAISSE, type Champ } from "../donnees/themes";
import { arrondi, decaler, enDuree, moisDe, moisPrecedent } from "../outils/dates";
import { reponses, useJournal } from "../outils/journal";
import { frEn, tr } from "../outils/langue";

interface Proprietes {
  valeur: number | null | undefined;
  avant: number | null | undefined;
  /** 1 si monter est une bonne nouvelle, -1 si c'en est une mauvaise, 0 si ni l'un ni l'autre. */
  sens: number;
  afficher: (n: number) => string | number;
  /** « vs veille » */
  suite: string;
}

/** Pastille d'évolution : ▲ +2 vs veille. */
export function Evolution({ valeur, avant, sens, afficher, suite }: Proprietes) {
  if (valeur == null || avant == null) return null;
  const brut = valeur - avant,
    // Trop petit pour se voir une fois arrondi : rien n'a bougé.
    ecart = afficher(Math.abs(brut)) === afficher(0) ? 0 : brut,
    signe = ecart > 0 ? "▲ +" : "▼ −",
    avis = !ecart || !sens ? "" : ecart * sens > 0 ? " up" : " bad";
  if (!ecart) return <span className="delta">{tr("stable")}</span>;
  return (
    <span className={"delta" + avis}>
      {signe}
      {afficher(Math.abs(ecart))}
      {suite}
    </span>
  );
}

/** L'évolution d'un champ chiffré depuis la veille, ou depuis le mois dernier pour le poids. */
export function EvolutionDuChamp({ champ, theme, jour }: { champ: Champ; theme: string; jour: string }) {
  const j = useJournal();
  if (champ.type == "poids")
    return (
      <Evolution
        valeur={j.w[moisDe(jour)]}
        avant={j.w[moisPrecedent(jour)]}
        sens={0}
        afficher={arrondi}
        suite={frEn(" vs mois dernier", " vs last month")}
      />
    );
  if (!["note", "nombre", "duree"].includes(champ.type)) return null;
  const { nom } = champ;
  return (
    <Evolution
      valeur={reponses(j, jour, theme)[nom] as number}
      avant={reponses(j, decaler(jour, -1), theme)[nom] as number}
      sens={CHAMPS_NEUTRES.includes(nom) ? 0 : MIEUX_SI_CA_BAISSE.includes(nom) ? -1 : 1}
      afficher={champ.type == "duree" ? enDuree : arrondi}
      suite={frEn(" vs veille", " vs day before")}
    />
  );
}
