// Navigateur maison — Service worker du Gestionnaire de Cookies

async function majBadgePourOnglet(tabId, url) {
  if (!tabId) return;
  try {
    if (!url || !/^https?:\/\//i.test(url)) {
      await chrome.action.setBadgeText({ tabId: tabId, text: '' });
      return;
    }
    const liste = await chrome.cookies.getAll({ url: url });
    const n = liste ? liste.length : 0;
    await chrome.action.setBadgeText({ tabId: tabId, text: n > 0 ? String(n) : '' });
    await chrome.action.setBadgeBackgroundColor({ tabId: tabId, color: '#2b303a' });
  } catch (_) {}
}

chrome.tabs.onActivated.addListener(async function (info) {
  try {
    const tab = await chrome.tabs.get(info.tabId);
    if (tab) await majBadgePourOnglet(tab.id, tab.url);
  } catch (_) {}
});

chrome.tabs.onUpdated.addListener(function (tabId, changeInfo, tab) {
  if (changeInfo.status === 'complete' && tab && tab.url) {
    majBadgePourOnglet(tabId, tab.url);
  }
});

chrome.cookies.onChanged.addListener(async function () {
  try {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tabs && tabs[0]) {
      await majBadgePourOnglet(tabs[0].id, tabs[0].url);
    }
  } catch (_) {}
});
