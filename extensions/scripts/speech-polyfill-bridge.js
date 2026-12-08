// Navigateur maison — Pont ISOLATED pour le polyfill SpeechRecognition local
// Transmet les paquets audio WAV encodés en base64 au service worker scripts, puis renvoie la transcription.
(function () {
  'use strict';
  if (window.__nmSpeechBridgeInstalle) return;
  window.__nmSpeechBridgeInstalle = true;

  window.addEventListener('message', function (ev) {
    if (ev.source !== window || !ev.data || ev.data.type !== 'NM_SR_TRANSCRIRE') return;
    const msgId = ev.data.id;
    const audioB64 = ev.data.audioB64 || '';
    const langue = ev.data.langue || 'fr-FR';

    try {
      chrome.runtime.sendMessage(
        { action: 'nm_voix_transcrire', audioB64: audioB64, langue: langue },
        function (rep) {
          const errRuntime = chrome.runtime && chrome.runtime.lastError;
          if (errRuntime) {
            window.postMessage({
              type: 'NM_SR_RESULTAT',
              id: msgId,
              ok: false,
              texte: '',
              erreur: errRuntime.message || 'Pont extension indisponible'
            }, '*');
            return;
          }
          window.postMessage({
            type: 'NM_SR_RESULTAT',
            id: msgId,
            ok: Boolean(rep && rep.ok),
            texte: (rep && rep.texte) || '',
            erreur: (rep && rep.erreur) || ''
          }, '*');
        }
      );
    } catch (e) {
      window.postMessage({
        type: 'NM_SR_RESULTAT',
        id: msgId,
        ok: false,
        texte: '',
        erreur: (e && e.message) || 'Erreur communication bridge'
      }, '*');
    }
  });
})();
