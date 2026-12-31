import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type InputHTMLAttributes,
  type KeyboardEvent,
  type Ref,
} from "react";

type Proprietes = Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type"> & {
  /** « zone » donne un champ de plusieurs lignes. */
  type?: "text" | "number" | "time" | "url" | "password" | "zone";
  valeur: string | number | undefined;
  /** Appelé à chaque lettre. */
  saisir: (texte: string) => void;
  /** Appelé quand on quitte le champ. */
  finir?: (texte: string) => void;
  lignes?: number;
  zoneRef?: Ref<HTMLTextAreaElement>;
};

/** La touche du bas du clavier devient « OK » et le range, au lieu de sauter au champ suivant. */
export const finirAvecEntree = {
  enterKeyHint: "done",
  onKeyDown: (e: KeyboardEvent<HTMLInputElement>) => e.key == "Enter" && e.currentTarget.blur(),
} as const;

/**
 * Champ de texte. Pendant la frappe il montre exactement ce qui est tapé, même si la valeur gardée diffère un peu
 * (espace en trop, nombre pas encore complet) ; il reprend la valeur gardée quand on le quitte ou qu'elle change d'ailleurs.
 */
export function Saisie({ type = "text", valeur, saisir, finir, lignes, zoneRef, ...reste }: Proprietes) {
  const [frappe, setFrappe] = useState<string | null>(null),
    vientDeTaper = useRef(false);
  useLayoutEffect(() => {
    if (!vientDeTaper.current) setFrappe(null);
  }, [valeur]);
  useEffect(() => {
    vientDeTaper.current = false;
  });

  const commun = {
    ...reste,
    value: frappe ?? String(valeur ?? ""),
    onChange: (e: { target: { value: string } }) => {
      vientDeTaper.current = true;
      setFrappe(e.target.value);
      saisir(e.target.value);
    },
    onBlur: (e: { target: { value: string } }) => {
      setFrappe(null);
      finir?.(e.target.value);
    },
  };
  return type == "zone" ? (
    // Sans texte d'aide, une espace : c'est à ça que le style reconnaît une zone vide.
    <textarea placeholder=" " {...(commun as object)} ref={zoneRef} rows={lignes} />
  ) : (
    <input {...finirAvecEntree} {...commun} type={type} />
  );
}
