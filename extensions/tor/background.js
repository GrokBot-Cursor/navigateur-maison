// Navigateur maison - module Tor (mode « split » : une instance pour les fenêtres normales, une pour le privé)
'use strict';
importScripts('commun.js');

if (chrome.extension.inIncognitoContext) {
  // Instance privée : (ré)applique le proxy Tor aux fenêtres privées (les fenêtres normales ne sont pas touchées)
  appliquerProxy().catch(function () { /* */ });
  // et met le badge TOR sur chaque onglet privé.
  const marquer = function (tabId) {
    chrome.action.setBadgeText({ tabId: tabId, text: 'TOR' }).catch(function () { /* */ });
    chrome.action.setBadgeBackgroundColor({ tabId: tabId, color: '#7d4698' }).catch(function () { /* */ });
  };
  chrome.tabs.onCreated.addListener(function (t) { marquer(t.id); });
  chrome.tabs.onUpdated.addListener(function (id) { marquer(id); });
  chrome.tabs.query({}).then(function (l) { l.forEach(function (t) { marquer(t.id); }); });
}
