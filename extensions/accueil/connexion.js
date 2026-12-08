// Page ouverte un instant par le service local pour remettre à l'accueil son jeton de session
// (jeton limité à quelques routes, gardé en mémoire seulement : chrome.storage.session).
'use strict';
window.recevoirJeton = function (jeton) {
  return chrome.storage.session.set({ jetonService: String(jeton || '') }).then(function () { return true; });
};
