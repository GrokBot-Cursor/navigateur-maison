/**
 * Module Navigateur - Bouton d'action dans la barre d'outils pour le Menu Flottant OCR
 * Ouvre instantanément le panneau flottant OCR sur la page courante en 1 seul clic.
 */

async function declencherMenuOcr(tab) {
  if (!tab || !tab.id) {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    tab = tabs && tabs[0];
  }
  if (!tab || !tab.id || !tab.url) return;

  // Pages internes non injectables
  if (tab.url.startsWith('chrome://') || tab.url.startsWith('chrome-extension://') || tab.url.startsWith('edge://')) {
    chrome.action.setBadgeText({ text: '!' });
    chrome.action.setBadgeBackgroundColor({ color: '#3f444c' });
    if (chrome.action.setBadgeTextColor) chrome.action.setBadgeTextColor({ color: '#ffffff' }).catch(() => {});
    setTimeout(() => { chrome.action.setBadgeText({ text: '' }); }, 2000);
    return;
  }

  // Petit retour visuel sur l'icône
  chrome.action.setBadgeText({ text: '✦' });
  chrome.action.setBadgeBackgroundColor({ color: '#ffffff' });
  if (chrome.action.setBadgeTextColor) chrome.action.setBadgeTextColor({ color: '#000000' }).catch(() => {});
  setTimeout(() => { chrome.action.setBadgeText({ text: '' }); }, 1500);

  // 1. Essai d'envoi par message direct à l'extension traducteur
  try {
    await chrome.tabs.sendMessage(tab.id, { type: 'DEMARRER_SELECTION_IMAGE', mode: 'menu' });
  } catch (_) {
    // 2. Si le script n'a pas encore répondu, on injecte l'événement DOM et le relais
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => {
          window.postMessage({
            source: 'nm-barre-verticale',
            type: 'NM_OUVRIR_MENU_OCR'
          }, '*');
        }
      });
    } catch (e) {
      console.warn('Impossible d\'ouvrir le menu OCR sur cet onglet :', e);
    }
  }
}

// Clic direct sur l'icône OCR dans la barre d'outils
chrome.action.onClicked.addListener(async (tab) => {
  await declencherMenuOcr(tab);
});

// Écoute des commandes clavier rapides (ex: Ctrl+Shift+O)
chrome.runtime.onInstalled.addListener(() => {
  chrome.action.setTitle({ title: '✦ Ouvrir le menu flottant OCR (clic direct)' });
});
