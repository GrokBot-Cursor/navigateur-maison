// Navigateur maison - Module scripts (lot 6bis)
// Gestion et injection dynamique des UserScripts via chrome.scripting + Polyfill GM

let scriptsActifs = [];

async function chargerScriptsGenere() {
  try {
    const rep = await fetch(chrome.runtime.getURL('genere/scripts.json') + '?t=' + Date.now());
    if (rep.ok) {
      const data = await rep.json();
      scriptsActifs = Array.isArray(data) ? data : [];
      await chrome.storage.local.set({ scripts: scriptsActifs });
      return scriptsActifs;
    }
  } catch (e) {
    // Fichier non disponible ou erreur, repli sur storage local
  }
  const stock = await chrome.storage.local.get(['scripts']);
  scriptsActifs = stock.scripts || [];
  return scriptsActifs;
}

function matchMotif(url, pattern) {
  if (!url || !pattern) return false;
  if (pattern === '<all_urls>') return true;
  try {
    const escapeRegex = (str) => str.replace(/([.*+?^=!:${}()|\[\]\/\\])/g, '\\$1');
    const regexStr = '^' + pattern.split('*').map(escapeRegex).join('.*') + '$';
    return new RegExp(regexStr).test(url);
  } catch (e) {
    return false;
  }
}

async function synchroniserContentScripts() {
  const scripts = await chargerScriptsGenere();
  
  // 1. Désenregistrement des anciens scripts
  try {
    const existants = await chrome.scripting.getRegisteredContentScripts();
    const ids = existants.map(s => s.id);
    if (ids.length > 0) {
      await chrome.scripting.unregisterContentScripts({ ids });
    }
  } catch (e) {
    console.warn('Erreur lors du désenregistrement:', e);
  }

  // 2. Enregistrement des scripts actifs
  const aEnregistrer = [];
  for (const s of scripts) {
    if (s.actif !== false && s.fichier) {
      const world = (s.world && s.world.toUpperCase() === 'MAIN') ? 'MAIN' : 'ISOLATED';
      let runAt = 'document_idle';
      if (s.runAt === 'document_start' || s.runAt === 'document-start') runAt = 'document_start';
      else if (s.runAt === 'document_end' || s.runAt === 'document-end') runAt = 'document_end';

      aEnregistrer.push({
        id: s.id,
        matches: Array.isArray(s.matches) && s.matches.length > 0 ? s.matches : ['<all_urls>'],
        js: ['gm-polyfill.js', 'genere/' + s.fichier],
        runAt: runAt,
        world: world,
        allFrames: s.allFrames !== false
      });
    }
  }

  // Garde anti-403 pour les liens Personnalisation / Historique / Compte dans l'iframe Google Mode IA
  aEnregistrer.push({
    id: 'nm-google-ia-liens-iframe',
    matches: [
      'https://www.google.com/search*',
      'https://www.google.com/search-personalization*',
      'https://www.google.com/preferences*',
      'https://myactivity.google.com/*',
      'https://myaccount.google.com/*'
    ],
    js: ['google-ia-liens.js'],
    runAt: 'document_start',
    world: 'ISOLATED',
    allFrames: true
  });

  // Polyfill W3C SpeechRecognition local (Faster-Whisper FR) pour Google Mode IA et sites web
  const matchesVocaux = [
    'https://www.google.com/*',
    'https://www.google.fr/*',
    'https://gemini.google.com/*',
    'https://translate.google.com/*',
    'https://translate.google.fr/*',
    'https://www.youtube.com/*',
    'https://chatgpt.com/*',
    'https://claude.ai/*',
    'https://grok.com/*',
    'https://www.perplexity.ai/*'
  ];
  aEnregistrer.push(
    {
      id: 'nm-speech-polyfill-main',
      matches: matchesVocaux,
      js: ['speech-polyfill-main.js'],
      runAt: 'document_start',
      world: 'MAIN',
      allFrames: true
    },
    {
      id: 'nm-speech-polyfill-bridge',
      matches: matchesVocaux,
      js: ['speech-polyfill-bridge.js'],
      runAt: 'document_start',
      world: 'ISOLATED',
      allFrames: true
    }
  );

  if (aEnregistrer.length > 0) {
    try {
      await chrome.scripting.registerContentScripts(aEnregistrer);
      console.log('Scripts enregistrés avec succès:', aEnregistrer.length);
    } catch (e) {
      console.error('Erreur lors de l’enregistrement des scripts:', e);
    }
  }
}

// Mise à jour du badge selon le nombre de scripts actifs sur l'onglet
async function majBadge(tabId, url) {
  if (!tabId || !url) return;
  const matchants = scriptsActifs.filter(s => s.actif !== false && (s.matches || []).some(m => matchMotif(url, m)));
  const count = matchants.length;
  if (count > 0) {
    await chrome.action.setBadgeText({ tabId, text: String(count) }).catch(() => {});
    await chrome.action.setBadgeBackgroundColor({ tabId, color: '#3b82f6' }).catch(() => {});
  } else {
    await chrome.action.setBadgeText({ tabId, text: '' }).catch(() => {});
  }
}

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (tab && tab.url) majBadge(tabId, tab.url);
});

chrome.tabs.onActivated.addListener(async (activeInfo) => {
  try {
    const tab = await chrome.tabs.get(activeInfo.tabId);
    if (tab && tab.url) majBadge(activeInfo.tabId, tab.url);
  } catch (e) {}
});

// Messages internes et GM bridge
chrome.runtime.onMessage.addListener((req, sender, sendResponse) => {
  if (req.action === 'getScripts') {
    sendResponse({ scripts: scriptsActifs });
    return true;
  }
  if (req.action === 'recharger') {
    synchroniserContentScripts().then(() => sendResponse({ ok: true }));
    return true;
  }
  if (req.action === 'gm_openInTab') {
    chrome.tabs.create({ url: req.url, active: req.active !== false }, () => {
      sendResponse({ ok: true });
    });
    return true;
  }
  if (req.action === 'nm_voix_transcrire') {
    fetch('http://127.0.0.1:9223/voix/transcrire-b64', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        audio_b64: req.audioB64 || '',
        langue: req.langue || 'fr-FR'
      })
    })
      .then((resp) => resp.json())
      .then((data) => sendResponse(data || { ok: false, erreur: 'Réponse vide du service vocal' }))
      .catch((err) => sendResponse({ ok: false, erreur: (err && err.message) || 'Service vocal local inaccessible' }));
    return true;
  }
  if (req.action === 'gm_xhr') {
    const details = req.details || {};
    const controller = new AbortController();
    const timeout = details.timeout || 20000;
    const timer = setTimeout(() => controller.abort(), timeout);

    fetch(details.url, {
      method: details.method || 'GET',
      headers: details.headers || {},
      body: (details.method && !['GET', 'HEAD'].includes(details.method.toUpperCase())) ? details.data : undefined,
      signal: controller.signal
    }).then(async (resp) => {
      clearTimeout(timer);
      const text = await resp.text();
      const headersStr = Array.from(resp.headers.entries()).map(([k, v]) => `${k}: ${v}`).join('\r\n');
      sendResponse({
        status: resp.status,
        statusText: resp.statusText,
        responseText: text,
        responseHeaders: headersStr,
        finalUrl: resp.url,
        readyState: 4
      });
    }).catch((err) => {
      clearTimeout(timer);
      const timedOut = err.name === 'AbortError';
      sendResponse({
        error: err.message,
        timedOut: timedOut,
        status: 0,
        statusText: timedOut ? 'Timeout' : 'Network Error',
        readyState: 4
      });
    });
    return true; // asynchronous response
  }
});

function nettoyerReglesFreeboxAuth() {
  if (!chrome.declarativeNetRequest) return Promise.resolve();
  // Purge les anciennes règles 9910/9911 qui cassaient la session web de Freebox OS
  return chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: [9910, 9911]
  }).catch(() => {});
}

chrome.runtime.onMessageExternal.addListener((req, sender, sendResponse) => {
  if (req.action === 'getScripts') {
    sendResponse({ scripts: scriptsActifs });
    return true;
  }
  if (req.action === 'recharger') {
    synchroniserContentScripts().then(() => sendResponse({ ok: true }));
    return true;
  }
  if (req.action === 'set_freebox_session') {
    nettoyerReglesFreeboxAuth().then(() => sendResponse({ ok: true }));
    return true;
  }
});

function activerRegleIframeGoogleIa() {
  if (!chrome.declarativeNetRequest) return;
  const enTetesARetirer = [
    { header: 'x-frame-options', operation: 'remove' },
    { header: 'content-security-policy', operation: 'remove' },
    { header: 'content-security-policy-report-only', operation: 'remove' },
    { header: 'frame-options', operation: 'remove' },
    { header: 'cross-origin-opener-policy', operation: 'remove' },
    { header: 'cross-origin-embedder-policy', operation: 'remove' },
    { header: 'cross-origin-resource-policy', operation: 'remove' }
  ];
  chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: [99201, 99202],
    addRules: [
      {
        id: 99201,
        priority: 25,
        action: { type: 'modifyHeaders', responseHeaders: enTetesARetirer },
        condition: { urlFilter: '||google.com/', resourceTypes: ['sub_frame'] }
      },
      {
        id: 99202,
        priority: 25,
        action: { type: 'modifyHeaders', responseHeaders: enTetesARetirer },
        condition: { urlFilter: '||youtube.com/', resourceTypes: ['sub_frame'] }
      }
    ]
  }).catch(() => {});
}

// Initialisation au démarrage
chrome.runtime.onInstalled.addListener(() => {
  synchroniserContentScripts();
  initialiserRedirectionWebstore();
  activerRegleIframeGoogleIa();
  nettoyerReglesFreeboxAuth();
});
chrome.runtime.onStartup.addListener(() => {
  synchroniserContentScripts();
  initialiserRedirectionWebstore();
  activerRegleIframeGoogleIa();
  nettoyerReglesFreeboxAuth();
});

function initialiserRedirectionWebstore() {
  if (chrome.declarativeNetRequest) {
    chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: [9930],
      addRules: [{
        id: 9930,
        priority: 10,
        action: {
          type: 'redirect',
          redirect: { url: 'https://chromewebstore.google.com/' }
        },
        condition: {
          regexFilter: '^https?://[^/]*qjz9zk[^/]*/webstore.*',
          resourceTypes: ['main_frame']
        }
      }]
    }).catch(() => {});
  }
}

if (chrome.tabs && chrome.tabs.onUpdated) {
  chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
    const u = changeInfo.url || tab?.url || '';
    if (u && ((u.includes('qjz9zk') && u.includes('webstore')) || u.includes('chrome.google.com/webstore'))) {
      chrome.tabs.update(tabId, { url: 'https://chromewebstore.google.com/' });
    }
  });
}

synchroniserContentScripts();
initialiserRedirectionWebstore();
activerRegleIframeGoogleIa();
nettoyerReglesFreeboxAuth();
