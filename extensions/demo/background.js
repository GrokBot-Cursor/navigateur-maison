// Navigateur maison - module démo (lot 2)
// Affiche sa version sur le badge à chaque chargement ou rechargement.
const version = chrome.runtime.getManifest().version;
chrome.action.setBadgeBackgroundColor({ color: '#000000' });
chrome.action.setBadgeText({ text: version.split('.').slice(0, 2).join('.') });
chrome.action.setTitle({ title: 'Module démo - version ' + version });
