// Service Worker du module Navigateur maison - G Apps
// Gère le catalogue d'applications, l'ouverture en fenêtre Appli dédiée et la synchronisation avec la page Accueil

importScripts('apps-defaut.js');

const { APPS_DEFAUT, OPTIONS_DEFAUT, extraireHote, trouverAppPourUrl } = self.GAPPS_COMMUN;

const CLE_APPS = 'gapps_liste_v1';
const CLE_OPTIONS = 'gapps_options_v1';

async function lireEtat() {
  const res = await chrome.storage.local.get([CLE_APPS, CLE_OPTIONS]);
  let apps = Array.isArray(res[CLE_APPS]) && res[CLE_APPS].length > 0
    ? res[CLE_APPS]
    : APPS_DEFAUT.map((a) => ({ ...a }));
  const options = { ...OPTIONS_DEFAUT, ...(res[CLE_OPTIONS] || {}) };
  return { apps, options };
}

async function sauverApps(apps) {
  const propre = Array.isArray(apps) ? apps : [];
  await chrome.storage.local.set({ [CLE_APPS]: propre });
  notifierOnglets();
  return propre;
}

async function sauverOptions(partiel) {
  const { options } = await lireEtat();
  const maj = { ...options, ...(partiel || {}) };
  await chrome.storage.local.set({ [CLE_OPTIONS]: maj });
  notifierOnglets();
  return maj;
}

async function notifierOnglets() {
  try {
    const onglets = await chrome.tabs.query({});
    for (const tab of onglets) {
      if (tab.id && /^https?:/i.test(tab.url || '')) {
        chrome.tabs.sendMessage(tab.id, { type: 'GAPPS_RAFRAICHIR_BULLE' }).catch(() => {});
      }
    }
  } catch (_) {}
}

async function ouvrirDansAppli(url, optionsLocales = {}) {
  if (!url || !/^https?:/i.test(url)) return { ok: false, erreur: 'URL invalide' };
  const { options } = await lireEtat();
  const largeur = Number(optionsLocales.largeur || options.largeurFenetre) || 1320;
  const hauteur = Number(optionsLocales.hauteur || options.hauteurFenetre) || 860;

  // Vérifier si une fenêtre Appli (popup) sur le même hôte existe déjà pour éviter d'en empiler si demandé
  const fenetre = await chrome.windows.create({
    url,
    type: 'popup',
    width: largeur,
    height: hauteur,
    focused: true
  });

  // Fermer l'onglet source si demandé (comportement natif « Ouvrir dans l'appli »)
  const fermer = optionsLocales.fermerOngletSource !== undefined
    ? Boolean(optionsLocales.fermerOngletSource)
    : Boolean(options.fermerOngletSource);
  if (fermer && optionsLocales.ongletSourceId) {
    try {
      const tab = await chrome.tabs.get(optionsLocales.ongletSourceId);
      if (tab && tab.windowId !== fenetre.id) {
        const tous = await chrome.tabs.query({ windowId: tab.windowId });
        // Ne pas fermer le tout dernier onglet de la fenêtre principale pour éviter de fermer le navigateur
        if (tous.length > 1) {
          await chrome.tabs.remove(optionsLocales.ongletSourceId);
        }
      }
    } catch (_) {}
  }
  return { ok: true, windowId: fenetre.id };
}

async function ouvrirDansChromeOfficiel(url, optionsLocales = {}) {
  if (!url || !/^https?:/i.test(url)) return { ok: false, erreur: 'URL invalide' };
  try {
    const rep = await fetch('http://127.0.0.1:9223/outils/ouvrir-chrome', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url })
    });
    const data = await rep.json().catch(() => ({}));
    if (!rep.ok || !data.ok) {
      return { ok: false, erreur: data.erreur || ('Erreur ' + rep.status) };
    }
    if (optionsLocales.fermerOngletSource && optionsLocales.ongletSourceId) {
      try {
        const tab = await chrome.tabs.get(optionsLocales.ongletSourceId);
        if (tab) {
          const tous = await chrome.tabs.query({ windowId: tab.windowId });
          if (tous.length > 1) {
            await chrome.tabs.remove(optionsLocales.ongletSourceId);
          }
        }
      } catch (_) {}
    }
    return { ok: true, navigateur: data.navigateur || 'Google Chrome' };
  } catch (e) {
    return { ok: false, erreur: 'Service local injoignable (' + (e && e.message ? e.message : String(e)) + ')' };
  }
}

// Edge : même démarrage que les plateformes DRM (route pilote /outils/ouvrir-edge).
// Remplace Chrome (05/12, demande de l'utilisateur). Anti-boucle : une seule bascule auto par onglet et URL.
const CF_EDGE_DEJA = new Map();

async function ouvrirDansEdge(url, optionsLocales = {}) {
  if (!url || !/^https?:/i.test(url)) return { ok: false, erreur: 'URL invalide' };
  if (optionsLocales.auto && optionsLocales.ongletSourceId != null) {
    const cle = String(optionsLocales.ongletSourceId);
    if (CF_EDGE_DEJA.get(cle) === url) return { ok: false, deja: true, erreur: 'Déjà rouvert dans Edge' };
    CF_EDGE_DEJA.set(cle, url);
  }
  try {
    const rep = await fetch('http://127.0.0.1:9223/outils/ouvrir-edge', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url, auto: Boolean(optionsLocales.auto) })
    });
    const data = await rep.json().catch(() => ({}));
    if (!rep.ok || !data.ok) {
      return { ok: false, erreur: data.erreur || data.detail || ('Erreur ' + rep.status) };
    }
    if (optionsLocales.fermerOngletSource && optionsLocales.ongletSourceId) {
      try {
        const tab = await chrome.tabs.get(optionsLocales.ongletSourceId);
        if (tab) {
          const tous = await chrome.tabs.query({ windowId: tab.windowId });
          if (tous.length > 1) {
            await chrome.tabs.remove(optionsLocales.ongletSourceId);
          }
        }
      } catch (_) {}
    }
    return { ok: true, navigateur: data.navigateur || 'Microsoft Edge' };
  } catch (e) {
    return { ok: false, erreur: 'Service local injoignable (' + (e && e.message ? e.message : String(e)) + ')' };
  }
}

chrome.tabs.onRemoved.addListener((tabId) => { CF_EDGE_DEJA.delete(String(tabId)); });

async function ouvrirDansOnglet(url) {
  if (!url || !/^https?:/i.test(url)) return { ok: false, erreur: 'URL invalide' };
  const tab = await chrome.tabs.create({ url, active: true });
  return { ok: true, tabId: tab.id };
}

async function ajouterApp(nouvelle) {
  const { apps } = await lireEtat();
  let url = String(nouvelle.url || '').trim();
  if (!url) return { ok: false, erreur: 'URL vide' };
  if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
  const hote = extraireHote(url);
  if (!hote) return { ok: false, erreur: 'URL invalide' };

  const nom = String(nouvelle.nom || hote).trim().slice(0, 42);
  const item = {
    id: nouvelle.id || ('app-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6)),
    nom,
    url,
    domaines: Array.isArray(nouvelle.domaines) && nouvelle.domaines.length ? nouvelle.domaines : [hote],
    icone: nouvelle.icone || '',
    favicon: nouvelle.favicon || '',
    mode: nouvelle.mode || 'auto'
  };

  const idx = apps.findIndex((a) => a.id === item.id);
  const maj = [...apps];
  if (idx >= 0) maj[idx] = item;
  else maj.push(item);

  await sauverApps(maj);
  return { ok: true, app: item, apps: maj };
}

// Initialisation au démarrage + menus contextuels clic droit
function creerMenusContextuels() {
  try {
    chrome.contextMenus.removeAll(() => {
      // Entrées Chrome masquées (remplacées par Edge le 05/12)
      // chrome.contextMenus.create({ id: 'gapps-ouvrir-chrome', title: 'Ouvrir cette page dans Google Chrome', contexts: ['page'] });
      // chrome.contextMenus.create({ id: 'gapps-ouvrir-lien-chrome', title: 'Ouvrir ce lien dans Google Chrome', contexts: ['link'] });
      chrome.contextMenus.create({
        id: 'gapps-ouvrir-edge',
        title: 'Ouvrir cette page dans Microsoft Edge',
        contexts: ['page']
      });
      chrome.contextMenus.create({
        id: 'gapps-ouvrir-lien-edge',
        title: 'Ouvrir ce lien dans Microsoft Edge',
        contexts: ['link']
      });
      chrome.contextMenus.create({
        id: 'gapps-ouvrir-appli',
        title: "Ouvrir cette page dans l'appli (G Apps)",
        contexts: ['page']
      });
      chrome.contextMenus.create({
        id: 'gapps-ajouter-site',
        title: 'Ajouter ce site à G Apps',
        contexts: ['page']
      });
    });
  } catch (_) {}
}

chrome.runtime.onInstalled.addListener(async () => {
  const res = await chrome.storage.local.get([CLE_APPS, CLE_OPTIONS]);
  if (!Array.isArray(res[CLE_APPS]) || res[CLE_APPS].length === 0) {
    await chrome.storage.local.set({ [CLE_APPS]: APPS_DEFAUT.map((a) => ({ ...a })) });
  }
  if (!res[CLE_OPTIONS]) {
    await chrome.storage.local.set({ [CLE_OPTIONS]: { ...OPTIONS_DEFAUT } });
  }
  creerMenusContextuels();
});

chrome.runtime.onStartup.addListener(creerMenusContextuels);
creerMenusContextuels();

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === 'gapps-ouvrir-lien-edge' || info.menuItemId === 'gapps-ouvrir-lien-chrome') {
    if (info.linkUrl && /^https?:/i.test(info.linkUrl)) {
      await ouvrirDansEdge(info.linkUrl);
    }
    return;
  }
  if (!tab || !tab.url || !/^https?:/i.test(tab.url)) return;
  if (info.menuItemId === 'gapps-ouvrir-edge' || info.menuItemId === 'gapps-ouvrir-chrome') {
    await ouvrirDansEdge(tab.url);
  } else if (info.menuItemId === 'gapps-ouvrir-appli') {
    await ouvrirDansAppli(tab.url, { ongletSourceId: tab.id });
  } else if (info.menuItemId === 'gapps-ajouter-site') {
    const hote = extraireHote(tab.url);
    const titre = (tab.title || hote).split(/[|\-–—]/)[0].trim() || hote;
    await ajouterApp({ nom: titre, url: tab.url, favicon: tab.favIconUrl || '' });
  }
});

// Gestionnaire unifié des messages (interne + externe depuis la page Accueil)
async function traiterMessage(msg, sender) {
  if (!msg || !msg.type) return { ok: false };

  if (msg.type === 'GAPPS_LIRE') {
    const { apps, options } = await lireEtat();
    let estFenetreAppli = false;
    let url = msg.url || (sender && sender.tab ? sender.tab.url : '');
    if (sender && sender.tab && sender.tab.windowId) {
      try {
        const win = await chrome.windows.get(sender.tab.windowId);
        estFenetreAppli = (win && (win.type === 'popup' || win.type === 'app'));
      } catch (_) {}
    }
    const appCourante = trouverAppPourUrl(apps, url);
    return { ok: true, apps, options, estFenetreAppli, appCourante };
  }

  if (msg.type === 'GAPPS_SAUVER_APPS') {
    const apps = await sauverApps(msg.apps);
    return { ok: true, apps };
  }

  if (msg.type === 'GAPPS_SAUVER_OPTIONS') {
    const options = await sauverOptions(msg.options);
    return { ok: true, options };
  }

  if (msg.type === 'GAPPS_AJOUTER_APP') {
    return await ajouterApp(msg.app || {});
  }

  if (msg.type === 'GAPPS_SUPPRIMER_APP') {
    const { apps } = await lireEtat();
    const maj = apps.filter((a) => a.id !== msg.id);
    await sauverApps(maj);
    return { ok: true, apps: maj };
  }

  if (msg.type === 'GAPPS_REINITIALISER') {
    const apps = APPS_DEFAUT.map((a) => ({ ...a }));
    await sauverApps(apps);
    return { ok: true, apps };
  }

  if (msg.type === 'GAPPS_OUVRIR_APPLI') {
    const tabId = msg.ongletSourceId || (sender && sender.tab ? sender.tab.id : null);
    return await ouvrirDansAppli(msg.url, {
      ongletSourceId: tabId,
      fermerOngletSource: msg.fermerOngletSource
    });
  }

  if (msg.type === 'GAPPS_OUVRIR_EDGE') {
    const tabId = msg.ongletSourceId || (sender && sender.tab ? sender.tab.id : null);
    return await ouvrirDansEdge(msg.url, {
      ongletSourceId: tabId,
      fermerOngletSource: Boolean(msg.fermerOngletSource),
      auto: Boolean(msg.auto)
    });
  }

  // Ancien message Chrome : redirigé vers Edge (Chrome masqué le 05/12)
  if (msg.type === 'GAPPS_OUVRIR_CHROME') {
    const tabId = msg.ongletSourceId || (sender && sender.tab ? sender.tab.id : null);
    return await ouvrirDansEdge(msg.url, {
      ongletSourceId: tabId,
      fermerOngletSource: Boolean(msg.fermerOngletSource)
    });
  }

  if (msg.type === 'GAPPS_OUVRIR_ONGLET') {
    return await ouvrirDansOnglet(msg.url);
  }

  if (msg.type === 'GAPPS_LANCER_APP') {
    const { options } = await lireEtat();
    const modeApp = msg.mode && msg.mode !== 'auto' ? msg.mode : options.modeOuvertureDefaut;
    if (modeApp === 'appli') {
      return await ouvrirDansAppli(msg.url, { fermerOngletSource: false });
    }
    return await ouvrirDansOnglet(msg.url);
  }

  return { ok: false, erreur: 'Type inconnu' };
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  traiterMessage(msg, sender).then(sendResponse).catch((e) => sendResponse({ ok: false, erreur: String(e) }));
  return true;
});

chrome.runtime.onMessageExternal.addListener((msg, sender, sendResponse) => {
  traiterMessage(msg, sender).then(sendResponse).catch((e) => sendResponse({ ok: false, erreur: String(e) }));
  return true;
});
