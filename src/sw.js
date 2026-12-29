// Garde l'app sur le téléphone pour qu'elle marche sans réseau. Le journal, lui, n'est jamais envoyé ni mis ici.
const PAGES = "nisshin2-pages-__VERSION__",
  MEDIAS = "nisshin2-medias";

addEventListener("install", e => {
  skipWaiting();
  e.waitUntil(
    (async () => {
      const pages = await caches.open(PAGES);
      await pages.addAll(__PAGES__.map(u => new Request(u, { cache: "reload" })));
    })(),
  );
});

addEventListener("activate", e =>
  e.waitUntil(
    (async () => {
      // D'autres sites peuvent partager cette adresse : n'effacer que nos anciennes versions, première comprise.
      for (const k of await caches.keys())
        if (/^nisshin2?-(pages-|medias$)/.test(k) && k != PAGES && k != MEDIAS) await caches.delete(k);
      await clients.claim();
    })(),
  ),
);

// La page demande les tableaux et les polices une fois affichée.
addEventListener("message", e => {
  if (e.data != "medias") return;
  e.waitUntil(
    (async () => {
      const medias = await caches.open(MEDIAS);
      for (const u of __MEDIAS__) if (!(await medias.match(u))) await medias.add(u).catch(() => {});
    })(),
  );
});

addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method != "GET" || url.origin != location.origin) return;
  // Seule l'adresse de l'app ouvre l'app : le lien de l'APK, à côté, doit rester un téléchargement.
  if (e.request.mode == "navigate" && !/\/(index\.html)?$/.test(url.pathname)) return;
  e.respondWith(
    (async () => {
      const page = await caches.open(PAGES),
        medias = await caches.open(MEDIAS),
        voulu = e.request.mode == "navigate" ? "./" : e.request;
      return (await page.match(voulu)) || (await medias.match(voulu)) || fetch(e.request);
    })(),
  );
});
