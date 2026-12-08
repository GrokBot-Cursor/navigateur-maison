// Service worker du module Imprimer & PDF (menus contextuels rapides vers imprimante réelle et export PDF)

const SERVICE_LOCAL = 'http://127.0.0.1:9223';

function creerMenusContextuels() {
  if (!chrome.contextMenus) return;
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'ctx-imp-directe',
      title: '🖨️ Imprimer sur l’imprimante réelle par défaut',
      contexts: ['action']
    });
    chrome.contextMenus.create({
      id: 'ctx-imp-pdf',
      title: '📄 Enregistrer la page en PDF',
      contexts: ['action']
    });
    chrome.contextMenus.create({
      id: 'ctx-imp-dialogue',
      title: '⚙️ Choisir l’imprimante (dialogue Windows)',
      contexts: ['action']
    });
    chrome.contextMenus.create({
      id: 'ctx-imp-apercu',
      title: '👁️ Aperçu navigateur (Ctrl+P)',
      contexts: ['action']
    });
  });
}

chrome.runtime.onInstalled.addListener(creerMenusContextuels);
chrome.runtime.onStartup.addListener(creerMenusContextuels);

chrome.contextMenus?.onClicked.addListener(async (info, tab) => {
  if (!tab || !tab.id) {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    tab = tabs && tabs[0];
  }
  if (!tab || !tab.id) return;

  const estPdf = (info.menuItemId === 'ctx-imp-pdf');
  chrome.action.setBadgeText({ text: estPdf ? 'PDF' : 'IMP' });
  chrome.action.setBadgeBackgroundColor({ color: '#ffffff' });
  if (chrome.action.setBadgeTextColor) chrome.action.setBadgeTextColor({ color: '#000000' }).catch(() => {});

  try {
    if (info.menuItemId === 'ctx-imp-apercu') {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => { window.print(); }
      });
    } else if (estPdf) {
      const rep = await fetch(SERVICE_LOCAL + '/outils/capture-page', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: tab.url || '', complete: true, format_pdf: true })
      });
      const data = await rep.json().catch(() => ({}));
      chrome.tabs.sendMessage(tab.id, { type: 'AFFICHER_TOAST_CAPTURE', resultat: data }).catch(() => {});
    } else {
      const dlg = (info.menuItemId === 'ctx-imp-dialogue');
      await fetch(SERVICE_LOCAL + '/outils/imprimer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: tab.url || '',
          dialogue_systeme: dlg
        })
      });
    }
  } catch (e) {
    console.warn('Erreur action Imprimer & PDF :', e);
  } finally {
    setTimeout(() => chrome.action.setBadgeText({ text: '' }), 1800);
  }
});
