/*
 * Service worker da prévia.
 * - Guarda SOMENTE arquivos públicos do site (páginas, CSS, JS, fontes, ícones).
 * - Dados pessoais (diário, favoritos) ficam no localStorage e não passam por aqui.
 * - Páginas: rede primeiro (sempre a versão mais nova); sem rede, usa a cópia guardada.
 * - Arquivos com hash em /_next/static/: cache primeiro (nunca mudam).
 */
const VERSAO = "pausa-v1";
const BASE = new URL(self.registration.scope).pathname.replace(/\/$/, "");
const OFFLINE = `${BASE}/offline/`;

self.addEventListener("install", (evento) => {
  evento.waitUntil(
    caches
      .open(VERSAO)
      .then((cache) => cache.addAll([OFFLINE, `${BASE}/`]))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((chaves) => Promise.all(chaves.filter((c) => c !== VERSAO).map((c) => caches.delete(c))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (evento) => {
  const req = evento.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(`${BASE}/`)) return;

  if (url.pathname.startsWith(`${BASE}/_next/static/`)) {
    evento.respondWith(
      caches.match(req).then(
        (salvo) =>
          salvo ||
          fetch(req).then((resp) => {
            if (resp.ok) {
              const copia = resp.clone();
              caches.open(VERSAO).then((cache) => cache.put(req, copia));
            }
            return resp;
          }),
      ),
    );
    return;
  }

  const ehPagina = req.mode === "navigate" || (req.headers.get("accept") || "").includes("text/html");
  evento.respondWith(
    fetch(req)
      .then((resp) => {
        if (resp.ok && (ehPagina || url.pathname.startsWith(`${BASE}/icons/`) || url.searchParams.has("_rsc"))) {
          const copia = resp.clone();
          caches.open(VERSAO).then((cache) => cache.put(req, copia));
        }
        return resp;
      })
      .catch(() =>
        caches
          .match(req, { ignoreSearch: ehPagina })
          .then((salvo) => salvo || (ehPagina ? caches.match(OFFLINE) : Response.error())),
      ),
  );
});
