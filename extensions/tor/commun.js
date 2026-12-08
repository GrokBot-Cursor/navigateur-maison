// Navigateur maison - module Tor : réglages partagés (fenêtre normale et fenêtres privées)
'use strict';
const PROXY_TOR = { mode: 'fixed_servers', rules: { singleProxy: { scheme: 'socks5', host: '127.0.0.1', port: 9150 } } };
const SERVICE = 'http://127.0.0.1:9223';
const PAYS = [['auto', 'Automatique'], ['fr', 'France'], ['ch', 'Suisse'], ['de', 'Allemagne'], ['nl', 'Pays-Bas'], ['be', 'Belgique'],
  ['gb', 'Royaume-Uni'], ['se', 'Suède'], ['ca', 'Canada'], ['us', 'États-Unis'], ['jp', 'Japon']];
function nomPays(cc) {
  const p = PAYS.find(function (x) { return x[0] === (cc || '').toLowerCase(); });
  return p ? p[1] : (cc ? cc.toUpperCase() : 'inconnu');
}

// Proxy des fenêtres privées. En mode « split », seule l'instance privée du module peut le régler
// (portée incognito_persistent : gardé d'une session à l'autre, tant que le module est chargé).
async function verifierProxy() {
  if (!chrome.extension.inIncognitoContext) {
    return { ok: null, prive_autorise: await chrome.extension.isAllowedIncognitoAccess(), note: 'vérifiable seulement depuis une fenêtre privée' };
  }
  const d = await chrome.proxy.settings.get({ incognito: true });
  const v = d.value || {};
  const p = (v.rules || {}).singleProxy || {};
  return {
    ok: v.mode === 'fixed_servers' && p.scheme === 'socks5' && p.host === '127.0.0.1' && p.port === 9150 &&
      (d.levelOfControl === 'controlled_by_this_extension' || d.levelOfControl === 'controllable_by_this_extension'),
    controle: d.levelOfControl, propre_au_prive: !!d.incognitoSpecific, prive_autorise: true
  };
}
async function appliquerProxy() {
  if (!chrome.extension.inIncognitoContext) { return verifierProxy(); }
  await chrome.proxy.settings.set({ value: PROXY_TOR, scope: 'incognito_persistent' });
  try { await chrome.privacy.network.webRTCIPHandlingPolicy.set({ value: 'disable_non_proxied_udp', scope: 'incognito_persistent' }); } catch (e) { /* */ }
  try { await chrome.privacy.network.networkPredictionEnabled.set({ value: false, scope: 'incognito_persistent' }); } catch (e) { /* */ }
  return verifierProxy();
}
// Test IsTor (check.torproject.org) : seule la réponse oui/non est gardée, jamais l'adresse IP.
async function testerIp(url) {
  try {
    const r = await fetch(url, { cache: 'no-store', credentials: 'omit' });
    const d = await r.json();
    return { reponse: true, IsTor: d.IsTor === true };
  } catch (e) {
    return { reponse: false, IsTor: null, erreur: String((e && e.message) || e) };
  }
}
