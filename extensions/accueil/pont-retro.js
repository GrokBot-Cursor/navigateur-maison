// Navigateur maison — Pont (content script) pour la page locale JEU RETRO
// Injecté uniquement sur http://127.0.0.1:9223/perso/emulateur-retro/* (et localhost).
// Relaie la demande « télécharger ce jeu » vers le Service Worker de l'extension accueil
// et renvoie à la page l'avancement (ouverture, chrono, téléchargement, terminé, erreur).
(function () {
  'use strict';
  const ORIGINE_PAGE = window.location.origin;
  try { document.documentElement.setAttribute('data-nm-pont-retro', '1'); } catch (_) {}

  function versPage(obj) {
    try { window.postMessage(obj, ORIGINE_PAGE); } catch (_) {}
  }

  window.addEventListener('message', function (ev) {
    if (ev.source !== window || ev.origin !== ORIGINE_PAGE) return;
    const d = ev.data;
    if (!d || typeof d !== 'object') return;
    if (d.action === 'nm-retro-pont-ping') {
      versPage({ action: 'nm-retro-pont-pong' });
      return;
    }
    if (d.action !== 'nm-retro-dl-requete' && d.action !== 'nm-retro-dl-annuler') return;
    const reqId = d.reqId || '';
    try {
      chrome.runtime.sendMessage(
        d.action === 'nm-retro-dl-annuler'
          ? { type: 'nm-retro-dl-annuler' }
          : { type: 'nm-retro-dl-demarrer', url: String(d.url || ''), titre: String(d.titre || ''), jeuId: String(d.jeuId || '') },
        function (rep) {
          const err = chrome.runtime.lastError;
          if (err) {
            const m = String(err.message || '');
            versPage({
              action: 'nm-retro-dl-reponse', reqId: reqId, ok: false,
              erreur: /context invalidated/i.test(m)
                ? 'Extension « Navigateur maison - accueil » rechargée : faites F5.'
                : ('Extension accueil injoignable : ' + m)
            });
            return;
          }
          versPage({ action: 'nm-retro-dl-reponse', reqId: reqId, ok: !!(rep && rep.ok), jobId: rep && rep.jobId, erreur: (rep && rep.erreur) || '' });
        }
      );
    } catch (e) {
      versPage({ action: 'nm-retro-dl-reponse', reqId: reqId, ok: false, erreur: 'Extension accueil indisponible : faites F5.' });
    }
  });

  chrome.runtime.onMessage.addListener(function (msg) {
    if (!msg || msg.type !== 'nm-retro-dl-etat') return false;
    versPage({ action: 'nm-retro-dl-etat', jobId: msg.jobId, jeuId: msg.jeuId, etape: msg.etape,
      secondes: msg.secondes, erreur: msg.erreur, fichier: msg.fichier, dossier: msg.dossier, url: msg.url });
    return false;
  });
})();
