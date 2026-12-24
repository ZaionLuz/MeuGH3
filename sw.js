/* Service worker: o jogo abre e toca sem internet. */
var CACHE = 'meugh3-v2';
var CACHE_MUSICA = 'meugh3-musica'; // nome fixo: a troca de versão não apaga a música já baixada
var SHELL = ['./', 'index.html', 'manifest.webmanifest', 'css/base.css', 'css/jogo.css', 'js/pagina.js', 'assets/favicon.svg', 'assets/fonts/geist-latin.woff2', 'assets/fonts/geist-mono-latin.woff2']
  .concat(['acervo', 'cena', 'chart', 'erros', 'faiscas', 'guardadas', 'jogo', 'midi', 'musica', 'partida', 'pasta', 'pista', 'recorde', 'sng', 'som', 'song-ini', 'sorteio', 'tempo'].map(function (n) { return 'js/jogo/' + n + '.js'; }));
/* A música pesa uns 3,4 MB: fica fora da instalação, para a versão nova assumir logo mesmo em internet lenta. */
var MUSICA = ['song.mp3', 'guitar.mp3', 'notes.mid', 'song.ini', 'License.txt'].map(function (n) { return 'assets/musicas/metal-madness/' + n; });

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(SHELL.map(function (u) { return c.add(u).catch(function () {}); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return /^meugh3-/.test(k) && k !== CACHE && k !== CACHE_MUSICA; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); })
    .then(function () { guardarMusica(); })); // sem esperar: as páginas não ficam paradas pelo download
});

/* Baixa o que ainda falta da música. Se já está tudo guardado, não gasta internet. */
var baixando = null;
function guardarMusica() {
  baixando = baixando || caches.open(CACHE_MUSICA).then(function (c) {
    return Promise.all(MUSICA.map(function (u) { return c.match(u).then(function (ja) { return ja || c.add(u); }).catch(function () {}); }));
  }).then(function () { baixando = null; });
  return baixando;
}

self.addEventListener('message', function (e) {
  if (e.data === 'guardar-musica') e.waitUntil(guardarMusica());
});

/* A página guardada, marcada para o jogo saber que está sem internet. */
function semInternet() {
  return caches.match('index.html', { cacheName: CACHE }).then(function (r) {
    if (!r) return Response.error();
    return r.text().then(function (t) {
      return new Response(t.replace('<html ', '<html data-offline '), { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    });
  });
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(function (res) { e.waitUntil(guardarMusica()); return res; }, semInternet));
    return;
  }
  e.respondWith(fetch(req).then(function (res) {
    if (res && res.status === 200 && SHELL.some(function (u) { return req.url.indexOf(u) !== -1; })) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); }
    return res;
  }).catch(function () { return caches.match(req); }));
});
