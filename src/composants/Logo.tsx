import { Embleme } from "../animations/logos/Embleme";
import { useJournal } from "../outils/journal";

/** L'emblème choisi, avec « nisshin 日新 » ou les kanji seuls. */
export function Logo({ court }: { court?: boolean }) {
  const { logo, dar } = useJournal();
  return (
    <h1
      className="logo"
      aria-label={court ? "Nisshin" : undefined}
      style={{
        letterSpacing: ".08em",
        ...(court && { whiteSpace: "nowrap", fontSize: "calc(22px*var(--fs,1))" }),
      }}
    >
      <Embleme logo={logo} dar={dar} />
      {court ? (
        <span lang="ja">日新</span>
      ) : (
        <>
          nisshin{" "}
          <span lang="ja" aria-hidden="true" style={{ fontSize: "calc(12px*var(--fs,1))", opacity: 0.6 }}>
            日新
          </span>
        </>
      )}
    </h1>
  );
}
