import { useState } from "react";
import { modifier, useJournal, type Journal } from "../outils/journal";
import { frEn, tr } from "../outils/langue";
import { COULEURS_DES_LIENS, lienDe, LIENS, nomDuLien } from "../outils/liens";
import { memeNom, simplifier } from "../outils/recit";
import { Bouton, teinte } from "./Base";
import { useEnPartant } from "./enPartant";
import { Saisie } from "./Saisie";

/** Au-delà, on cherche : la liste resterait plus longue que l'écran. */
const EN_VUE = 8,
  /** En version brève : assez pour les habitués, sans prendre la place du reste. */
  EN_BREF = 3;

/** Celles que je vois le plus d'abord ; à égalité, celles qui ont la plus grande place dans le Cercle. */
function parHabitude({ people = [], meet = {} }: Journal) {
  const fois = new Map<string, number>();
  for (const vues of Object.values(meet)) for (const { name } of vues) fois.set(name, (fois.get(name) ?? 0) + 1);
  return people.toSorted((a, b) => (fois.get(b.name) ?? 0) - (fois.get(a.name) ?? 0) || (b.prio ?? 2) - (a.prio ?? 2));
}

/** Choisir des personnes du Cercle, à leur couleur : les plus vues sous la main, les autres par la recherche, ou une nouvelle. */
export function Personnes({
  choisies,
  basculer,
  garder,
  bref,
}: {
  choisies: string[];
  basculer: (nom: string) => void;
  /** Quand on s'en va sans valider : faut-il garder le prénom tapé ? */
  garder: () => boolean;
  /** Trois personnes et un « + », qui montre les autres et la recherche. */
  bref?: boolean;
}) {
  const j = useJournal(),
    [voulu, setVoulu] = useState(""),
    [ouvert, setOuvert] = useState(!bref),
    enVue = ouvert ? EN_VUE : EN_BREF,
    mot = simplifier(voulu).trim(),
    toutes = parHabitude(j),
    trouvees = mot
      ? toutes.filter(p => simplifier(p.name).includes(mot)).slice(0, EN_VUE)
      : toutes.filter(p => !p.mort && !p.cache).filter((p, i) => i < enVue || choisies.includes(p.name)),
    exacte = toutes.find(p => memeNom(p.name, voulu.trim()));
  const choisir = (nom: string) => {
    basculer(nom);
    setVoulu("");
  };
  const ajouter = (rel: string) => {
    const name = voulu.trim();
    if (!name) return;
    if (!exacte) modifier(j => void (j.people ??= []).push({ name, rel }));
    if (!choisies.includes(exacte?.name ?? name)) basculer(exacte?.name ?? name);
    setVoulu("");
  };
  // Un prénom inconnu, tapé puis laissé là : il entre dans le Cercle sous « Autre ». Le début d'un prénom connu n'en est pas un.
  useEnPartant(() => {
    if (mot.length > 1 && (exacte || !trouvees.length) && garder()) ajouter("Autre");
  });
  return (
    <>
      <div className="chips personnes">
        {trouvees.map(p => (
          <Bouton
            key={p.name}
            classe="chip"
            style={teinte(COULEURS_DES_LIENS[lienDe(p)])}
            actif={choisies.includes(p.name)}
            onClick={() => choisir(p.name)}
          >
            {p.name}
          </Bouton>
        ))}
        {!ouvert && (
          <Bouton classe="chip" aria-label={tr("Quelqu'un d'autre")} onClick={() => setOuvert(true)}>
            +
          </Bouton>
        )}
      </div>
      {ouvert && (
        <Saisie
          valeur={voulu}
          saisir={setVoulu}
          placeholder={tr("Chercher ou ajouter quelqu'un")}
          aria-label={tr("Chercher ou ajouter quelqu'un")}
        />
      )}
      {mot && !exacte && (
        <>
          <span className="lab">
            {frEn(`Ajouter ${voulu.trim()} à mon cercle`, `Add ${voulu.trim()} to my circle`)}
          </span>
          <div className="chips">
            {LIENS.map(lien => (
              <Bouton key={lien} classe="chip" style={teinte(COULEURS_DES_LIENS[lien])} onClick={() => ajouter(lien)}>
                + {nomDuLien(lien)}
              </Bouton>
            ))}
          </div>
        </>
      )}
    </>
  );
}
