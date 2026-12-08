const SERVICE_LOCAL = 'http://127.0.0.1:9223';

chrome.action.onClicked.addListener(async (tab) => {
  if (!tab || !tab.id) {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    tab = tabs && tabs[0];
  }
  if (!tab || !tab.id || !tab.url) return;

  chrome.action.setBadgeText({ text: 'PNG' });
  chrome.action.setBadgeBackgroundColor({ color: '#ffffff' });
  if (chrome.action.setBadgeTextColor) chrome.action.setBadgeTextColor({ color: '#000000' }).catch(() => {});

  try {
    const rep = await fetch(SERVICE_LOCAL + '/outils/capture-page', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: tab.url, complete: true, format_pdf: false })
    });
    const data = await rep.json();
    chrome.tabs.sendMessage(tab.id, { type: 'AFFICHER_TOAST_CAPTURE', resultat: data }).catch(() => {});
  } catch (e) {
    chrome.tabs.sendMessage(tab.id, { type: 'AFFICHER_TOAST_CAPTURE', resultat: { ok: false, erreur: String(e) } }).catch(() => {});
  } finally {
    setTimeout(() => chrome.action.setBadgeText({ text: '' }), 2000);
  }
});
