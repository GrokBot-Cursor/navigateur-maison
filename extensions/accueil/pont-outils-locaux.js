// Navigateur maison — Pont sécurisé (content script) pour la page locale OUTILS AUDIO & SCRIPTS
// Injecté uniquement sur http://127.0.0.1:9223/perso/outils-audio-scripts/* (et localhost), y compris en iframe.
// Relaie les demandes « Ouvrir le dossier » / « Lancer » vers le Service Worker de l'extension accueil,
// qui possède l'origine autorisée (chrome-extension://...) auprès du pilote local.

(function () {
  'use strict';

  const ORIGINE_PAGE = window.location.origin;

  // Indique à la page que le pont d'extension est prêt (sans rien exposer de sensible)
  try {
    document.documentElement.setAttribute('data-nm-pont-outils', '1');
  } catch (_) {}

  window.addEventListener('message', function (ev) {
    if (ev.source !== window) return;
    if (ev.origin !== ORIGINE_PAGE) return;
    const d = ev.data;
    if (!d || typeof d !== 'object') return;

    if (d.action === 'nm-outils-pont-ping') {
      window.postMessage({
        action: 'nm-outils-pont-pong',
        reqId: d.reqId || ''
      }, ORIGINE_PAGE);
      return;
    }

    if (d.action !== 'nm-outils-pont-requete') return;
    if (typeof d.chemin !== 'string' || !d.chemin.trim()) return;

    const reqId = d.reqId || '';

    try {
      chrome.runtime.sendMessage(
        {
          type: 'nm-outils-ouvrir-fichier',
          chemin: d.chemin,
          dossier: Boolean(d.dossier)
        },
        function (reponse) {
          const errRuntime = chrome.runtime.lastError;
          if (errRuntime) {
            const msgErr = String(errRuntime.message || '');
            const texte = /context invalidated/i.test(msgErr)
              ? 'L’extension « Navigateur maison - accueil » vient d’être rechargée : appuyez sur F5 pour actualiser cette page.'
              : ('Communication avec l’extension impossible : ' + msgErr);
            window.postMessage({
              action: 'nm-outils-pont-reponse',
              reqId: reqId,
              ok: false,
              erreur: texte
            }, ORIGINE_PAGE);
            return;
          }

          window.postMessage({
            action: 'nm-outils-pont-reponse',
            reqId: reqId,
            ok: Boolean(reponse && reponse.ok),
            data: reponse && reponse.data ? reponse.data : null,
            erreur: (reponse && reponse.erreur) || ''
          }, ORIGINE_PAGE);
        }
      );
    } catch (e) {
      window.postMessage({
        action: 'nm-outils-pont-reponse',
        reqId: reqId,
        ok: false,
        erreur: 'Extension d’accueil indisponible : rechargez la page avec F5.'
      }, ORIGINE_PAGE);
    }
  });
})();
