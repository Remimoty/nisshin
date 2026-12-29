/** Le soleil et son anneau, avec « nisshin 日新 » ou les kanji seuls. */
export function Logo({ court }: { court?: boolean }) {
  return (
    <h1
      className="logo"
      aria-label={court ? "Nisshin" : undefined}
      style={{
        letterSpacing: ".08em",
        ...(court && { whiteSpace: "nowrap", fontSize: "calc(22px*var(--fs,1))" }),
      }}
    >
      <svg
        viewBox="0 0 32 32"
        width="30"
        height="30"
        style={{ verticalAlign: -8, marginRight: 8, ...(court && { width: 30 }) }}
        aria-hidden="true"
      >
        <circle cx="16" cy="16" r="8" style={{ fill: "var(--sun)" }} />
        <path d="M25 7a13 13 0 1 0 4 10" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
      </svg>
      {court ? (
        <span lang="ja">日新</span>
      ) : (
        <>
          nisshin{" "}
          <span lang="ja" style={{ fontSize: "calc(12px*var(--fs,1))", opacity: 0.6 }}>
            日新
          </span>
        </>
      )}
    </h1>
  );
}
