// Navigateur maison - page d'accueil des fenêtres privées Tor
'use strict';
const URL_VERIF = 'https://check.torproject.org/api/ip';
const $ = function (id) { return document.getElementById(id); };

async function jeton() { return (await chrome.storage.local.get('jetonService')).jetonService || ''; }
async function appel(methode, chemin, corps) {
  const j = await jeton();
  if (!j) { throw new Error('service local pas encore connecté'); }
  const r = await fetch(SERVICE + chemin, { method: methode, cache: 'no-store',
    headers: Object.assign({ 'X-Jeton-Page': j }, corps ? { 'Content-Type': 'application/json' } : {}),
    body: corps ? JSON.stringify(corps) : undefined });
  const d = await r.json().catch(function () { return {}; });
  if (!r.ok) { throw new Error(d.erreur || d.detail || ('erreur ' + r.status)); }
  return d;
}
function afficher(e) {
  const p = $('etat-pastille');
  const ok = e && e.tor_lance && (e.bootstrap || 0) >= 100;
  p.textContent = ok ? 'connecté' : (e && e.tor_lance ? 'connexion ' + (e.bootstrap || 0) + ' %' : 'Tor arrêté : rien ne charge');
  p.className = 'pastille ' + (ok ? 'ok' : 'ko');
  if (e) {
    $('pays').value = e.pays || 'auto';
    const sortie = e.pays_sortie ? nomPays(e.pays_sortie) : 'pas encore vérifié';
    $('pays-sortie').textContent = sortie + (e.pays && e.pays !== 'auto' ? ' (choisi : ' + nomPays(e.pays) + ')' : ' (automatique)');
  }
}
async function rafraichir() {
  try { afficher(await appel('GET', '/tor/etat')); } catch (err) { $('etat-pastille').textContent = String(err.message || err); }
}
PAYS.forEach(function (p) { const o = document.createElement('option'); o.value = p[0]; o.textContent = p[1]; $('pays').appendChild(o); });
$('pays').addEventListener('change', async function () {
  $('pays-msg').textContent = 'changement…'; $('pays').disabled = true;
  try { const e = await appel('POST', '/tor/pays', { pays: $('pays').value }); afficher(e); $('pays-msg').textContent = 'appliqué'; }
  catch (err) { $('pays-msg').textContent = String(err.message || err); }
  finally { $('pays').disabled = false; }
});
$('verifier').addEventListener('click', async function () {
  $('verif-msg').textContent = '…';
  const r = await testerIp(URL_VERIF);
  $('verif-msg').textContent = r.IsTor === true ? 'Oui, cette fenêtre passe par Tor.' : (r.reponse ? 'NON : cette fenêtre ne passe pas par Tor !' : 'Pas de réponse (Tor arrêté ?)');
});
$('recherche').addEventListener('submit', function (ev) {
  ev.preventDefault();
  const t = $('q').value.trim(); if (!t) { return; }
  location.href = /^https?:\/\//i.test(t) ? t : (/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(t) ? 'https://' + t : 'https://duckduckgo.com/?q=' + encodeURIComponent(t));
});
window.torPage = { testerIp: testerIp, etat: verifierProxy };
// Proxy Tor appliqué et vérifié avant d'aller où que ce soit (échec fermé).
appliquerProxy().then(function (e) {
  window.torProxy = e;
  if (!e.ok) {
    $('etat-pastille').textContent = 'proxy Tor NON appliqué : ferme cette fenêtre';
    $('etat-pastille').className = 'pastille ko';
    return;
  }
  const aller = new URLSearchParams(location.search).get('aller');
  if (aller && /^https?:\/\//i.test(aller)) { location.replace(aller); }
}, function (err) {
  window.torProxy = { ok: false, erreur: String((err && err.message) || err) };
  $('etat-pastille').textContent = 'proxy Tor NON appliqué : ferme cette fenêtre';
  $('etat-pastille').className = 'pastille ko';
});
chrome.storage.onChanged.addListener(function (c, z) { if (z === 'local' && c.jetonService) { rafraichir(); } });
rafraichir();
setInterval(function () { if (!document.hidden) { rafraichir(); } }, 10000);
window.torPret = true;
