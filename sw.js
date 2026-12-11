/* Guarda o curso no aparelho para funcionar sem internet.
   Gerado pelo build.py: curso-as-cg-20261210-eac3028f-35970e00 e ["./", "manifest.webmanifest", "icone-180.png", "icone-192.png", "icone-512.png"] são trocados a cada versão,
   então qualquer mudança no curso muda este arquivo e o navegador baixa a versão nova. */
'use strict';
var CACHE = 'curso-as-cg-20261210-eac3028f-35970e00';
var PREFIXO = 'curso-as-cg-';
var ARQUIVOS = ["./", "manifest.webmanifest", "icone-180.png", "icone-192.png", "icone-512.png"];
// Voz dos quadros: nomes são o hash da fala, então o mesmo arquivo serve a todas as versões.
// Fica num cache à parte, que não é apagado quando o curso muda; baixa em segundo plano.
var AUDIOS = [];
var CACHE_AUDIO = PREFIXO + 'audio';

function guardarAudios() {
  return caches.open(CACHE_AUDIO).then(function (c) {
    return c.keys().then(function (tem) {
      var ja = {};
      tem.forEach(function (r) { ja[new URL(r.url).pathname.split('/').pop()] = 1; });
      var falta = AUDIOS.filter(function (a) { return !ja[a.split('/').pop()]; });
      // um por vez e sem desistir no primeiro erro: rede ruim não impede o resto
      return falta.reduce(function (p, a) {
        return p.then(function () { return c.add(a).catch(function () { /* tenta de novo na próxima abertura */ }); });
      }, Promise.resolve());
    });
  });
}

self.addEventListener('install', function (ev) {
  ev.waitUntil(
    caches.open(CACHE)
      .then(function (c) {
        // 'reload' fura o cache HTTP: garante que guardamos a versão nova, não uma cópia velha
        return Promise.all(ARQUIVOS.map(function (a) { return c.add(new Request(a, { cache: 'reload' })); }));
      })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (ev) {
  ev.waitUntil(
    caches.keys().then(function (nomes) {
      var velhos = nomes.filter(function (n) { return n.indexOf(PREFIXO) === 0 && n !== CACHE && n !== CACHE_AUDIO; });
      // voz que nenhuma fala usa mais sai do aparelho
      caches.open(CACHE_AUDIO).then(function (c) {
        return c.keys().then(function (tem) {
          var usados = {};
          AUDIOS.forEach(function (a) { usados[a.split('/').pop()] = 1; });
          tem.forEach(function (r) { if (!usados[new URL(r.url).pathname.split('/').pop()]) c.delete(r); });
        });
      });
      return Promise.all(velhos.map(function (n) { return caches.delete(n); }))
        .then(function () { return self.clients.claim(); })
        .then(function () {
          if (!velhos.length) return; // primeira instalação: nada a avisar
          return self.clients.matchAll({ type: 'window' }).then(function (abas) {
            abas.forEach(function (a) { a.postMessage({ tipo: 'nova-versao' }); });
          });
        });
    })
  );
});

self.addEventListener('message', function (ev) {
  if (ev.data && ev.data.tipo === 'guardar-audios') ev.waitUntil(guardarAudios());
});

self.addEventListener('fetch', function (ev) {
  var req = ev.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (new URL(req.url).pathname.indexOf('/audio/') >= 0) {
    // voz: do aparelho; se ainda não estiver, da rede, e já guarda
    ev.respondWith(caches.open(CACHE_AUDIO).then(function (c) {
      return c.match(req, { ignoreSearch: true }).then(function (r) {
        return r || fetch(req).then(function (resp) {
          if (resp.ok && resp.status === 200) c.put(req, resp.clone());
          return resp;
        });
      });
    }));
    return;
  }
  var alvo = req.mode === 'navigate' ? './' : req;
  ev.respondWith(
    caches.open(CACHE).then(function (c) {
      return c.match(alvo, { ignoreSearch: true }).then(function (r) {
        return r || fetch(req);
      });
    })
  );
});
