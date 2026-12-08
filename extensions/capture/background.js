/**
 * Module Navigateur - Background Service Worker Capture & Impression
 */

const SERVICE_LOCAL = 'http://127.0.0.1:9223';

async function capturerPage(tabId, url, complete = true, formatPdf = false) {
  try {
    const rep = await fetch(SERVICE_LOCAL + '/outils/capture-page', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: url || '', complete: Boolean(complete), format_pdf: Boolean(formatPdf) })
    });
    const data = await rep.json();

    if (tabId) {
      chrome.tabs.sendMessage(tabId, { type: 'AFFICHER_TOAST_CAPTURE', resultat: data }).catch(() => {});
    }
    return data;
  } catch (e) {
    return { ok: false, erreur: String(e) };
  }
}

async function imprimerOnglet(tabId) {
  let tab = null;
  if (!tabId) {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    tab = tabs && tabs[0];
    tabId = tab && tab.id;
  } else {
    try { tab = await chrome.tabs.get(tabId); } catch (_) {}
  }
  if (!tabId) return { ok: false, erreur: 'Aucun onglet' };

  try {
    const rep = await fetch(SERVICE_LOCAL + '/outils/imprimer', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: (tab && tab.url) || '', dialogue_systeme: true })
    });
    const data = await rep.json().catch(() => ({}));
    if (rep.ok && data && data.ok) {
      return data;
    }
  } catch (_) {}

  try {
    await chrome.scripting.executeScript({
      target: { tabId: tabId },
      func: () => { window.print(); }
    });
    return { ok: true };
  } catch (e) {
    return { ok: false, erreur: String(e) };
  }
}

async function ouvrirFichierOuDossier(chemin, dossierSeulement = false) {
  try {
    await fetch(SERVICE_LOCAL + '/outils/ouvrir-fichier', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chemin: chemin || '', dossier_seulement: Boolean(dossierSeulement) })
    });
  } catch (_) {}
}

// Clics droits / Menus contextuels sur l'action
function creerMenusContextuels() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'ctx-capture-png',
      title: '📸 Capture de toute la page (PNG)',
      contexts: ['action']
    });
    chrome.contextMenus.create({
      id: 'ctx-imprimer',
      title: '🖨️ Imprimer cette page',
      contexts: ['action']
    });
    chrome.contextMenus.create({
      id: 'ctx-capture-pdf',
      title: '📄 Enregistrer en PDF complet',
      contexts: ['action']
    });
  });
}

chrome.runtime.onInstalled.addListener(creerMenusContextuels);
chrome.runtime.onStartup.addListener(creerMenusContextuels);

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (!tab || !tab.id) {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    tab = tabs && tabs[0];
  }
  if (!tab || !tab.id) return;

  if (info.menuItemId === 'ctx-capture-png') {
    await capturerPage(tab.id, tab.url, true, false);
  } else if (info.menuItemId === 'ctx-imprimer') {
    await imprimerOnglet(tab.id);
  } else if (info.menuItemId === 'ctx-capture-pdf') {
    await capturerPage(tab.id, tab.url, true, true);
  }
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || !msg.type) return false;

  if (msg.type === 'ACTION_CAPTURE_PAGE') {
    chrome.tabs.query({ active: true, currentWindow: true }).then(async (tabs) => {
      const tab = tabs && tabs[0];
      const rep = await capturerPage(tab?.id, tab?.url, msg.complete, msg.format_pdf);
      sendResponse(rep);
    });
    return true;
  }

  if (msg.type === 'ACTION_IMPRIMER_PAGE') {
    imprimerOnglet(null).then(rep => sendResponse(rep));
    return true;
  }

  if (msg.type === 'OUVRIR_FICHIER') {
    ouvrirFichierOuDossier(msg.chemin, false).then(() => sendResponse({ ok: true }));
    return true;
  }

  if (msg.type === 'OUVRIR_DOSSIER') {
    ouvrirFichierOuDossier(msg.chemin, true).then(() => sendResponse({ ok: true }));
    return true;
  }
});
