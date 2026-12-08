// Navigateur maison - module Tor : page technique ouverte par le service (fenêtre normale, onglet en arrière-plan)
'use strict';
window.torApi = {
  etat: verifierProxy,
  testerIp: testerIp,
  recevoirJeton: function (j) { return chrome.storage.local.set({ jetonService: j }).then(function () { return true; }); },
  // Ouvre une fenêtre privée sur la page Tor du module. C'est cette page (instance privée) qui applique et vérifie
  // le proxy Tor AVANT d'aller à l'adresse demandée : sans proxy, elle ne charge rien (échec fermé).
  ouvrir: async function (url) {
    if (!(await chrome.extension.isAllowedIncognitoAccess())) { return { ok: false, erreur: 'module tor non autorisé en navigation privée' }; }
    let page = chrome.runtime.getURL('tor.html');
    if (url && /^https?:\/\//i.test(url)) { page += '?aller=' + encodeURIComponent(url); }
    await chrome.windows.create({ incognito: true, url: page, focused: true });   // fenêtre privée : invisible pour cette instance
    return { ok: true };
  }
};
