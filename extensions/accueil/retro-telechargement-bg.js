// Navigateur maison — JEU RETRO : téléchargement automatique et invisible depuis Retrostic.
// Chargé par background.js (importScripts). Aucune donnée sensible, aucun cookie lu ou copié.
// Version 07/12/2026 (retro5) : plus AUCUN passage par chrome.downloads (le réglage Chromium
// « Demander où enregistrer » forçait la fenêtre « Enregistrer sous »).
//  1. La page locale /perso/emulateur-retro/ demande un téléchargement (via pont-retro.js).
//  2. La page Retrostic du jeu s'ouvre dans une fenêtre réduite, sans focus.
//  3. retrostic-auto.js clique le bouton « Télécharger … ROM » quand il est actif, puis, sur la
//     page du chrono, lit l'adresse du fichier (downloads.retrostic.com/…) et l'envoie ici.
//  4. Ici : fetch de cette adresse (sans cookie), puis fermeture de la fenêtre réduite AVANT la fin
//     du chrono, pour que le site ne lance jamais son propre téléchargement.
//  5. Le fichier est écrit dans %USERPROFILE%\Downloads par l'hôte de messagerie native
//     « nm_retro_dl » (petit script Python hors service\). La fin du script existant
//     (/retro/telechargement/verifier) le détecte et le range comme avant.
(function () {
  'use strict';

  const HOTE_NATIF = 'com.navigateurmaison.retro_dl';
  const DELAI_DEMARRAGE_MS = 30000;
  const DELAI_TELECHARGEMENT_MS = 3 * 60 * 1000;
  const TAILLE_MAX = 400 * 1024 * 1024;
  let job = null;
  let compteurJob = 0;

  function estPageRetro(u) {
    u = String(u || '');
    return u.startsWith('http://127.0.0.1:9223/perso/emulateur-retro/') ||
      u.startsWith('http://localhost:9223/perso/emulateur-retro/');
  }

  function estRetrostic(u) {
    try {
      const h = new URL(String(u || '')).hostname.toLowerCase();
      return h === 'retrostic.com' || h.endsWith('.retrostic.com');
    } catch (_) {
      return false;
    }
  }

  function ignorerErreur() { void chrome.runtime.lastError; }

  function notifier(etape, extra) {
    if (!job) return;
    const msg = Object.assign({ type: 'nm-retro-dl-etat', jobId: job.id, jeuId: job.jeuId, etape: etape }, extra || {});
    try {
      chrome.tabs.sendMessage(job.pageTabId, msg, { frameId: job.pageFrameId || 0 }, ignorerErreur);
    } catch (_) {}
  }

  function fermerFenetreCachee() {
    if (!job || job.winId == null) return;
    const id = job.winId;
    job.winId = null;
    job.tabId = null;
    try { chrome.windows.remove(id, ignorerErreur); } catch (_) {}
  }

  function terminer(etape, extra) {
    if (!job) return;
    notifier(etape, extra);
    clearTimeout(job.timer);
    fermerFenetreCachee();
    job = null;
  }

  function relancerMinuterie(ms, message) {
    if (!job) return;
    clearTimeout(job.timer);
    const id = job.id;
    job.timer = setTimeout(function () {
      if (job && job.id === id) terminer('erreur', { erreur: message });
    }, ms);
  }

  function nomDepuisUrl(url) {
    try {
      const p = new URL(url).pathname;
      return decodeURIComponent(p.substring(p.lastIndexOf('/') + 1));
    } catch (_) {
      return '';
    }
  }

  function versBase64(buf) {
    const octets = new Uint8Array(buf);
    let s = '';
    const pas = 0x8000;
    for (let i = 0; i < octets.length; i += pas) {
      s += String.fromCharCode.apply(null, octets.subarray(i, i + pas));
    }
    return btoa(s);
  }

  function ecrireDansTelechargements(nom, buf) {
    return new Promise(function (resolve) {
      let port;
      try {
        port = chrome.runtime.connectNative(HOTE_NATIF);
      } catch (e) {
        resolve({ ok: false, erreur: 'Hôte local nm_retro_dl indisponible : ' + e.message });
        return;
      }
      let repondu = false;
      port.onMessage.addListener(function (rep) {
        repondu = true;
        resolve(rep || { ok: false, erreur: 'Réponse vide de l’hôte local.' });
        try { port.disconnect(); } catch (_) {}
      });
      port.onDisconnect.addListener(function () {
        const err = chrome.runtime.lastError;
        if (!repondu) resolve({ ok: false, erreur: 'Hôte local nm_retro_dl non joignable' + (err && err.message ? ' : ' + err.message : '.') });
      });
      port.postMessage({ action: 'ecrire', nom: nom, contenu_b64: versBase64(buf) });
    });
  }

  async function telechargerSansFenetre(url) {
    if (!job || job.dlId != null) return;
    if (!/^https:\/\//i.test(String(url || '')) || !estRetrostic(url)) return;
    job.dlId = 'en-cours';
    const jobId = job.id;
    // Fermer tout de suite la fenêtre réduite : le site ne pourra pas lancer son téléchargement
    // (et donc pas de fenêtre « Enregistrer sous ») à la fin de son chrono.
    fermerFenetreCachee();
    relancerMinuterie(DELAI_TELECHARGEMENT_MS, 'Téléchargement trop long (plus de 3 min).');
    notifier('telechargement');
    let buf;
    try {
      const r = await fetch(url, { credentials: 'omit', cache: 'no-store', redirect: 'follow' });
      if (!job || job.id !== jobId) return;
      const type = String(r.headers.get('content-type') || '').toLowerCase();
      if (!r.ok) {
        terminer('erreur', { erreur: 'Le serveur Retrostic a répondu HTTP ' + r.status + '.' });
        return;
      }
      if (/text\/html/.test(type)) {
        terminer('cloudflare', { url: job.url });
        return;
      }
      buf = await r.arrayBuffer();
    } catch (e) {
      if (job && job.id === jobId) terminer('erreur', { erreur: 'Téléchargement impossible : ' + e.message });
      return;
    }
    if (!job || job.id !== jobId) return;
    if (!buf || buf.byteLength === 0) {
      terminer('erreur', { erreur: 'Fichier vide reçu de Retrostic.' });
      return;
    }
    if (buf.byteLength > TAILLE_MAX) {
      terminer('erreur', { erreur: 'Fichier trop volumineux pour le téléchargement automatique.' });
      return;
    }
    const nom = nomDepuisUrl(url) || 'rom.zip';
    const rep = await ecrireDansTelechargements(nom, buf);
    if (!job || job.id !== jobId) return;
    if (!rep || !rep.ok) {
      terminer('erreur', { erreur: (rep && rep.erreur) || 'Écriture dans Téléchargements impossible.' });
      return;
    }
    terminer('termine', { fichier: rep.nom || nom, dossier: rep.dossier || '' });
  }

  chrome.windows.onRemoved.addListener(function (winId) {
    if (job && job.winId === winId && job.dlId == null) {
      job.winId = null;
      terminer('erreur', { erreur: 'Fenêtre Retrostic fermée avant le téléchargement.' });
    }
  });

  chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
    if (!msg || typeof msg.type !== 'string' || msg.type.indexOf('nm-retro-dl-') !== 0) return false;
    const tabId = sender && sender.tab ? sender.tab.id : null;

    if (msg.type === 'nm-retro-dl-demarrer') {
      if (!estPageRetro(sender && sender.url)) {
        sendResponse({ ok: false, erreur: 'Origine non autorisée.' });
        return false;
      }
      const url = String(msg.url || '');
      if (!/^https:\/\//i.test(url) || !estRetrostic(url)) {
        sendResponse({ ok: false, erreur: 'Adresse Retrostic invalide.' });
        return false;
      }
      if (job) {
        sendResponse({ ok: false, occupe: true, erreur: 'Un téléchargement est déjà en cours (' + job.titre + ').' });
        return false;
      }
      compteurJob += 1;
      job = {
        id: 'r' + Date.now() + '-' + compteurJob,
        jeuId: String(msg.jeuId || ''),
        titre: String(msg.titre || 'jeu'),
        url: url,
        pageTabId: tabId,
        pageFrameId: sender.frameId || 0,
        winId: null,
        tabId: null,
        dlId: null,
        timer: null
      };
      const jobId = job.id;
      relancerMinuterie(DELAI_DEMARRAGE_MS, 'Le téléchargement n’a pas démarré en 30 s (bouton ou chrono Retrostic).');
      chrome.windows.create({ url: url, focused: false, state: 'minimized', type: 'normal' }, function (w) {
        const err = chrome.runtime.lastError;
        if (!job || job.id !== jobId) {
          if (w && w.id != null) chrome.windows.remove(w.id, ignorerErreur);
          return;
        }
        if (err || !w) {
          terminer('erreur', { erreur: 'Ouverture invisible impossible : ' + ((err && err.message) || 'inconnu') });
          return;
        }
        job.winId = w.id;
        job.tabId = w.tabs && w.tabs[0] ? w.tabs[0].id : null;
        notifier('ouverture');
      });
      sendResponse({ ok: true, jobId: jobId });
      return false;
    }

    if (msg.type === 'nm-retro-dl-annuler') {
      if (job && estPageRetro(sender && sender.url)) terminer('erreur', { erreur: 'Annulé.' });
      sendResponse({ ok: true });
      return false;
    }

    const estOngletCache = !!(job && tabId != null && tabId === job.tabId);
    if (msg.type === 'nm-retro-dl-suis-je-auto') {
      sendResponse({ auto: estOngletCache && job.dlId == null });
      return false;
    }
    if (!estOngletCache) {
      sendResponse({ ok: false });
      return false;
    }
    if (msg.type === 'nm-retro-dl-statut') {
      const etape = String(msg.etape || '');
      if (etape === 'cloudflare') {
        terminer('cloudflare', { url: job.url });
      } else if (etape === 'introuvable') {
        terminer('erreur', { erreur: 'Bouton « Télécharger … ROM » introuvable sur la page Retrostic.' });
      } else {
        notifier(etape, { secondes: msg.secondes });
      }
      sendResponse({ ok: true });
      return false;
    }
    if (msg.type === 'nm-retro-dl-url') {
      telechargerSansFenetre(String(msg.url || ''));
      sendResponse({ ok: true });
      return false;
    }
    sendResponse({ ok: false });
    return false;
  });
})();
