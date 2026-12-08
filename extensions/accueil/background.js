// Navigateur maison — Service worker Accueil : garantit l'ouverture automatique d'Accueil au démarrage à froid

let verificationDemarrageEnCours = false;

async function garantirAccueilAuDemarrage() {
  if (verificationDemarrageEnCours) return;
  verificationDemarrageEnCours = true;
  try {
    const st = await chrome.storage.session.get(['accueilDemarrageVerifie']);
    if (st && st.accueilDemarrageVerifie) return;

    // Laisser un court délai au premier onglet de démarrage pour finir sa résolution initiale
    await new Promise(function (resolve) { setTimeout(resolve, 450); });

    const stApres = await chrome.storage.session.get(['accueilDemarrageVerifie']);
    if (stApres && stApres.accueilDemarrageVerifie) return;

    const urlAccueil = chrome.runtime.getURL('accueil.html');
    const onglets = await chrome.tabs.query({});

    // 1. Vérifier si un vrai onglet Accueil est déjà ouvert
    const ongletAccueil = onglets.find(function (t) {
      const u = (t.url || t.pendingUrl || '').trim();
      return u.startsWith(urlAccueil) || ((u === 'chrome://newtab/' || u === 'chrome://newtab') && t.title === 'Accueil');
    });

    if (ongletAccueil && typeof ongletAccueil.id === 'number') {
      await chrome.tabs.update(ongletAccueil.id, { active: true }).catch(function () {});
      await chrome.storage.session.set({ accueilDemarrageVerifie: true });
      return;
    }

    // 2. Repérer un onglet bloqué sur la NTP Chromium par défaut avant enregistrement de l'extension
    const ongletBloqueNtp = onglets.find(function (t) {
      const u = (t.url || t.pendingUrl || '').trim().toLowerCase();
      const estNtpBrut = u === 'chrome://newtab/' || u === 'chrome://newtab' || u.startsWith('chrome://new-tab-page') || u === 'about:blank';
      return estNtpBrut && t.title !== 'Accueil';
    });

    if (ongletBloqueNtp && typeof ongletBloqueNtp.id === 'number') {
      await chrome.tabs.create({ url: 'chrome://newtab/', active: true, index: ongletBloqueNtp.index });
      await chrome.tabs.remove(ongletBloqueNtp.id).catch(function () {});
    } else {
      await chrome.tabs.create({ url: 'chrome://newtab/', active: true, index: 0 });
    }

    await chrome.storage.session.set({ accueilDemarrageVerifie: true });
  } catch (_) {
    // Silencieux en cas de fermeture rapide du navigateur
  } finally {
    verificationDemarrageEnCours = false;
  }
}

chrome.runtime.onStartup.addListener(function () {
  garantirAccueilAuDemarrage();
});

chrome.runtime.onInstalled.addListener(function () {
  garantirAccueilAuDemarrage();
});

// Également vérifié au premier chargement du service worker (--load-extension au démarrage)
garantirAccueilAuDemarrage();

// Mise à jour silencieuse des voix xAI Studio (Your voices) au démarrage, si le jeton est déjà là.
// L'accueil fait la même chose : un drapeau de session évite le double appel. Échec toléré.
async function actualiserVoixXaiAuDemarrage() {
  try {
    await new Promise(function (r) { setTimeout(r, 12000); });
    const st = await chrome.storage.session.get(['voixXaiMajDemarrage', 'jetonService']);
    if (st && st.voixXaiMajDemarrage) return;
    const j = st && st.jetonService;
    if (!j) return;
    await chrome.storage.session.set({ voixXaiMajDemarrage: true });
    await fetch('http://127.0.0.1:9223/voix/xai/actualiser', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Jeton-Page': j },
      body: JSON.stringify({ silencieux: true }),
      cache: 'no-store'
    });
  } catch (_) {}
}
chrome.runtime.onStartup.addListener(function () { actualiserVoixXaiAuDemarrage(); });
actualiserVoixXaiAuDemarrage();

// Relais sécurisé pour la page locale /perso/outils-audio-scripts/ (via pont-outils-locaux.js).
// Le fetch POST depuis le Service Worker de l'extension accueil envoie Origin: chrome-extension://<id>,
// reconnu directement par garde() sur /outils/ouvrir-fichier sans toucher à service/pilote.py.
chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
  if (!msg || msg.type !== 'nm-outils-ouvrir-fichier') return false;

  const urlEmetteur = String((sender && sender.url) || '');
  const origineAutorisee =
    urlEmetteur.startsWith('http://127.0.0.1:9223/perso/outils-audio-scripts/') ||
    urlEmetteur.startsWith('http://localhost:9223/perso/outils-audio-scripts/');

  if (!origineAutorisee) {
    sendResponse({ ok: false, erreur: 'Origine non autorisée pour ce relais d’outils.' });
    return false;
  }

  const chemin = typeof msg.chemin === 'string' ? msg.chemin.trim() : '';
  if (!chemin) {
    sendResponse({ ok: false, erreur: 'Chemin de fichier vide.' });
    return false;
  }

  fetch('http://127.0.0.1:9223/outils/ouvrir-fichier', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chemin: chemin,
      dossier: Boolean(msg.dossier)
    }),
    cache: 'no-store'
  })
    .then(async function (r) {
      const data = await r.json().catch(function () { return {}; });
      if (!r.ok || data.ok === false) {
        sendResponse({
          ok: false,
          status: r.status,
          erreur: data.erreur || data.detail || ('Le pilote a répondu HTTP ' + r.status + '.')
        });
        return;
      }
      sendResponse({ ok: true, data: data });
    })
    .catch(function () {
      sendResponse({
        ok: false,
        erreur: 'Pilote local (127.0.0.1:9223) injoignable. Vérifiez que le service Navigateur Maison est démarré.'
      });
    });

  return true;
});

// JEU RETRO : téléchargement Retrostic invisible et direct (07/12/2026)
try {
  importScripts('retro-telechargement-bg.js');
} catch (e) {
  console.error('retro-telechargement-bg.js :', e);
}
