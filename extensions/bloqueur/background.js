// Navigateur maison - bloqueur de pub (lot 3)
// - Blocage réseau : règles declarativeNetRequest statiques (genere/blocage_N.json, genere/exceptions.json),
//   produites par le service local à partir des listes de filtres gratuites (EasyList, EasyPrivacy, listes FR, perso).
// - Masquage d'éléments : CSS générique injecté par Chromium + CSS propre au site injecté à la demande.
// - Liste blanche par site (règle dynamique allowAllRequests), interrupteur général, compteur par site.
// Aucun appel réseau : le module marche seul avec ses dernières listes converties.
'use strict';

const MANIFESTE = chrome.runtime.getManifest();
const RULESETS = MANIFESTE.declarative_net_request.rule_resources.map(function (r) { return r.id; });
const ID_LISTE_BLANCHE = 1;
const PRIORITE_LISTE_BLANCHE = 1000000;
const DEFAUT = { actif: true, listeBlanche: [], zonesPerso: {} };
const COSMETIQUE_VIDE = { generique: [], specifique: {}, exceptions: {}, sans_cosmetique: [], sans_generique: [],
  sans_specifique: [], generique_filtre: [] };
const MAX_SITES_COMPTEUR = 500;

let reglages = null;
let compteur = null;
let cosmetiqueCache = null;
let erreurs = [];
let fileAppliquer = Promise.resolve();
let minuterieSauvegarde = null;
const ongletsHote = new Map();

function noterErreur(texte) {
  erreurs.push(new Date().toISOString() + ' ' + texte);
  if (erreurs.length > 20) { erreurs = erreurs.slice(-20); }
  console.warn('[bloqueur]', texte);
}

async function lireReglages() {
  if (!reglages) {
    const r = await chrome.storage.local.get(['reglages', 'compteur']);
    reglages = Object.assign({}, DEFAUT, r.reglages || {});
    if (!Array.isArray(reglages.listeBlanche)) { reglages.listeBlanche = []; }
    if (!reglages.zonesPerso || typeof reglages.zonesPerso !== 'object' || Array.isArray(reglages.zonesPerso)) {
      reglages.zonesPerso = {};
    }
    compteur = r.compteur || { total: 0, parSite: {}, depuis: Date.now() };
  }
  return reglages;
}

async function sauverReglages() {
  await chrome.storage.local.set({ reglages: reglages });
}

function planifierSauvegardeCompteur() {
  if (minuterieSauvegarde) { return; }
  minuterieSauvegarde = setTimeout(function () {
    minuterieSauvegarde = null;
    const sites = Object.entries(compteur.parSite);
    if (sites.length > MAX_SITES_COMPTEUR) {
      sites.sort(function (a, b) { return b[1] - a[1]; });
      compteur.parSite = Object.fromEntries(sites.slice(0, MAX_SITES_COMPTEUR));
    }
    chrome.storage.local.set({ compteur: compteur });
  }, 1000);
}

async function chargerJSON(chemin) {
  try {
    const r = await fetch(chrome.runtime.getURL(chemin), { cache: 'no-store' });
    if (!r.ok) { return null; }
    return await r.json();
  } catch (e) {
    return null;
  }
}

async function cosmetique() {
  if (!cosmetiqueCache) {
    cosmetiqueCache = Object.assign({}, COSMETIQUE_VIDE, (await chargerJSON('genere/cosmetique.json')) || {});
  }
  return cosmetiqueCache;
}

function hoteDe(url) {
  try { return new URL(url).hostname.toLowerCase().replace(/\.$/, ''); } catch (e) { return ''; }
}

function estIP(h) { return /^\d{1,3}(\.\d{1,3}){3}$/.test(h) || h.indexOf(':') >= 0; }

function suffixes(h) {
  if (estIP(h)) { return [h]; }
  const p = h.split('.');
  const res = [];
  for (let i = 0; i < p.length; i++) { res.push(p.slice(i).join('.')); }
  return res;
}

function dansListe(h, liste) {
  if (!h || !liste || !liste.length) { return false; }
  const ens = new Set(liste);
  return suffixes(h).some(function (s) { return ens.has(s); });
}

function normaliserSite(site) {
  let s = String(site || '').trim().toLowerCase();
  if (!s) { return null; }
  if (s.indexOf('://') < 0) { s = 'http://' + s.replace(/^\*\./, ''); }
  s = hoteDe(s).replace(/^www\./, '');
  if (!/^[a-z0-9.-]+$/.test(s) || s.length > 253 || s.indexOf('.') < 0) { return null; }
  return s;
}

function motifCorrespondance(h) {
  return estIP(h) ? '*://' + h + '/*' : '*://*.' + h + '/*';
}

function cssDe(selecteurs) {
  const morceaux = [];
  for (let i = 0; i < selecteurs.length; i += 40) {
    morceaux.push(selecteurs.slice(i, i + 40).join(',\n') + '\n{display:none !important}');
  }
  return morceaux.join('\n');
}

// --------------------------------------------------------------- application des réglages
async function appliquerMaintenant() {
  const r = await lireReglages();
  // 1. règles réseau statiques
  try {
    const actifs = await chrome.declarativeNetRequest.getEnabledRulesets();
    if (r.actif) {
      const manquants = RULESETS.filter(function (id) { return actifs.indexOf(id) < 0; });
      if (manquants.length) { await chrome.declarativeNetRequest.updateEnabledRulesets({ enableRulesetIds: manquants }); }
    } else if (actifs.length) {
      await chrome.declarativeNetRequest.updateEnabledRulesets({ disableRulesetIds: actifs });
    }
  } catch (e) { noterErreur('règles statiques : ' + e.message); }
  // 2. liste blanche (règle dynamique prioritaire)
  try {
    const regles = r.listeBlanche.length ? [{
      id: ID_LISTE_BLANCHE, priority: PRIORITE_LISTE_BLANCHE, action: { type: 'allowAllRequests' },
      condition: { requestDomains: r.listeBlanche.slice(), resourceTypes: ['main_frame', 'sub_frame'] }
    }] : [];
    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: [ID_LISTE_BLANCHE, 2, 3],
      addRules: regles
    });
  } catch (e) { noterErreur('règles dynamiques : ' + e.message); }
  // 3. CSS générique injecté par Chromium, sauf sur les sites exclus
  try {
    await chrome.scripting.unregisterContentScripts({ ids: ['generique'] }).catch(function () {});
    if (r.actif) {
      const c = await cosmetique();
      const exclus = Array.from(new Set([].concat(r.listeBlanche, c.sans_cosmetique, c.sans_generique, c.generique_filtre)))
        .filter(function (h) { return /^[a-z0-9.-]+$/.test(h); }).map(motifCorrespondance);
      const base = { id: 'generique', css: ['genere/generique.css'], matches: ['<all_urls>'], allFrames: true,
        runAt: 'document_start', persistAcrossSessions: true };
      try {
        await chrome.scripting.registerContentScripts([Object.assign({}, base, exclus.length ? { excludeMatches: exclus } : {})]);
      } catch (e) {
        noterErreur('masquage générique (exclusions refusées, sans exclusions) : ' + e.message);
        await chrome.scripting.registerContentScripts([base]);
      }
    }
  } catch (e) { noterErreur('masquage générique : ' + e.message); }
  // 4. icône
  try {
    await chrome.action.setIcon({ path: r.actif ? { 16: 'icones/icone-16.png', 32: 'icones/icone-32.png' }
      : { 16: 'icones/icone-off-16.png', 32: 'icones/icone-off-32.png' } });
    await chrome.action.setTitle({ title: r.actif ? 'Bloqueur de pub (actif)' : 'Bloqueur de pub (coupé partout)' });
  } catch (e) { /* sans importance */ }
}

function appliquer() {
  fileAppliquer = fileAppliquer.then(appliquerMaintenant, appliquerMaintenant);
  return fileAppliquer;
}

function zonesPourHote(hote) {
  const h = normaliserSite(hote);
  if (!h || !reglages || !reglages.zonesPerso) { return []; }
  const sufs = suffixes(h);
  const res = [];
  const vus = new Set();
  sufs.forEach(function (s) {
    const arr = reglages.zonesPerso[s];
    if (!Array.isArray(arr)) return;
    arr.forEach(function (z) {
      if (z && z.selecteur && !vus.has(z.selecteur)) {
        vus.add(z.selecteur);
        res.push(Object.assign({ site: s }, z));
      }
    });
  });
  return res;
}

async function diffuserZonesPerso(site) {
  const s = normaliserSite(site);
  if (!s) return;
  try {
    const onglets = await chrome.tabs.query({});
    onglets.forEach(function (t) {
      if (!t.id || !t.url || !/^https?:\/\//i.test(t.url)) return;
      const h = normaliserSite(t.url);
      if (h && (h === s || h.endsWith('.' + s))) {
        const actifSite = reglages.actif && !dansListe(h, reglages.listeBlanche);
        const zones = actifSite ? zonesPourHote(h) : [];
        chrome.tabs.sendMessage(t.id, { type: 'appliquerZonesPerso', zones: zones }).catch(function () {});
      }
    });
  } catch (_) {}
}

// --------------------------------------------------------------- masquage propre au site
async function cssPour(urlCadre, urlOnglet) {
  const r = await lireReglages();
  if (!r.actif) { return ''; }
  const hHaut = hoteDe(urlOnglet || urlCadre);
  if (dansListe(hHaut, r.listeBlanche)) { return ''; }
  const h = hoteDe(urlCadre) || hHaut;
  if (!h) { return ''; }
  const c = await cosmetique();
  if (dansListe(h, c.sans_cosmetique)) { return ''; }
  const sufs = suffixes(h);
  const exclus = new Set();
  sufs.forEach(function (s) { (c.exceptions[s] || []).forEach(function (x) { exclus.add(x); }); });
  const sel = [];
  if (!dansListe(h, c.sans_specifique)) {
    sufs.forEach(function (s) { (c.specifique[s] || []).forEach(function (x) { if (!exclus.has(x)) { sel.push(x); } }); });
  }
  if (dansListe(h, c.generique_filtre) && !dansListe(h, c.sans_generique)) {
    c.generique.forEach(function (x) { if (!exclus.has(x)) { sel.push(x); } });
  }
  return cssDe(sel);
}

// --------------------------------------------------------------- compteur par site
chrome.tabs.onUpdated.addListener(function (id, changement) {
  if (changement.url) { ongletsHote.set(id, hoteDe(changement.url)); }
});
chrome.tabs.onRemoved.addListener(function (id) { ongletsHote.delete(id); });

if (chrome.declarativeNetRequest.onRuleMatchedDebug) {   // disponible pour les extensions décompressées (nos modules)
  chrome.declarativeNetRequest.onRuleMatchedDebug.addListener(async function (info) {
    if (!String(info.rule.rulesetId || '').startsWith('blocage')) { return; }
    await lireReglages();
    const tabId = info.request.tabId;
    let h = ongletsHote.get(tabId);
    if (!h && tabId >= 0) {
      try { const t = await chrome.tabs.get(tabId); h = hoteDe(t.url || t.pendingUrl || ''); if (h) { ongletsHote.set(tabId, h); } } catch (e) { /* onglet fermé */ }
    }
    if (!h) { h = hoteDe(info.request.initiator || '') || 'autre'; }
    h = h.replace(/^www\./, '');
    compteur.total += 1;
    compteur.parSite[h] = (compteur.parSite[h] || 0) + 1;
    planifierSauvegardeCompteur();
  });
}

// --------------------------------------------------------------- messages (popup, script de page, service local)
async function etat() {
  const r = await lireReglages();
  let actifs = [], disponibles = null, dynamiques = 0;
  try { actifs = await chrome.declarativeNetRequest.getEnabledRulesets(); } catch (e) { /* */ }
  try { disponibles = await chrome.declarativeNetRequest.getAvailableStaticRuleCount(); } catch (e) { /* */ }
  try { dynamiques = (await chrome.declarativeNetRequest.getDynamicRules()).length; } catch (e) { /* */ }
  const sites = Object.entries(compteur.parSite).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 50)
    .map(function (e) { return { site: e[0], bloques: e[1] }; });
  let enregistres = [];
  try { enregistres = (await chrome.scripting.getRegisteredContentScripts()).map(function (s) { return s.id; }); } catch (e) { /* */ }
  return {
    version: MANIFESTE.version, actif: r.actif, listeBlanche: r.listeBlanche.slice().sort(),
    compteur: { total: compteur.total, depuis: new Date(compteur.depuis).toISOString(), sites: sites },
    regles: { rulesetsActifs: actifs, rulesetsPrevus: RULESETS, disponibles: disponibles, dynamiques: dynamiques,
      masquageGenerique: enregistres.indexOf('generique') >= 0 },
    infos: await chargerJSON('genere/infos.json'), erreurs: erreurs.slice()
  };
}

async function traiter(msg, sender) {
  msg = msg || {};
  await lireReglages();
  switch (msg.type) {
    case 'cosmetique': {
      if (!sender || !sender.tab || sender.tab.id === undefined) { return { ok: false }; }
      const urlOnglet = sender.frameId === 0 ? sender.url : (sender.tab.url || sender.url);
      const css = await cssPour(sender.url || '', urlOnglet || '');
      if (css) {
        await chrome.scripting.insertCSS({ target: { tabId: sender.tab.id, frameIds: [sender.frameId || 0] }, css: css, origin: 'USER' });
      }
      const hSite = normaliserSite(urlOnglet || sender.url || '');
      const actifSite = reglages.actif && hSite && !dansListe(hSite, reglages.listeBlanche);
      const zones = actifSite ? zonesPourHote(hSite) : [];
      return { ok: true, taille: css.length, zones: zones };
    }
    case 'zonesPerso': {
      const s = normaliserSite(msg.site || msg.url || '');
      const zonesSite = s && Array.isArray(reglages.zonesPerso[s]) ? reglages.zonesPerso[s].slice() : [];
      const tousSites = Object.keys(reglages.zonesPerso || {})
        .filter(function (k) { return Array.isArray(reglages.zonesPerso[k]) && reglages.zonesPerso[k].length > 0; })
        .sort()
        .map(function (k) { return { site: k, zones: reglages.zonesPerso[k].slice() }; });
      return { ok: true, site: s || '', zones: zonesSite, tousSites: tousSites };
    }
    case 'ajouterZonePerso': {
      const s = normaliserSite(msg.site || (sender && sender.tab && sender.tab.url) || '');
      const sel = String(msg.selecteur || '').trim();
      if (!s || !sel || sel.length > 600) { return { ok: false, erreur: 'Sélecteur ou site invalide' }; }
      if (!Array.isArray(reglages.zonesPerso[s])) { reglages.zonesPerso[s] = []; }
      const deja = reglages.zonesPerso[s].some(function (z) { return z && z.selecteur === sel; });
      if (!deja) {
        reglages.zonesPerso[s].unshift({
          id: 'z_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
          selecteur: sel,
          libelle: String(msg.libelle || sel).slice(0, 90),
          date: Date.now()
        });
        await sauverReglages();
      }
      await diffuserZonesPerso(s);
      return { ok: true, site: s, zones: reglages.zonesPerso[s].slice() };
    }
    case 'supprimerZonePerso': {
      const s = normaliserSite(msg.site || '');
      if (!s || !Array.isArray(reglages.zonesPerso[s])) { return { ok: false, erreur: 'Site inconnu' }; }
      reglages.zonesPerso[s] = reglages.zonesPerso[s].filter(function (z) {
        if (!z) return false;
        if (msg.id && z.id === msg.id) return false;
        if (msg.selecteur && z.selecteur === msg.selecteur) return false;
        return true;
      });
      if (!reglages.zonesPerso[s].length) { delete reglages.zonesPerso[s]; }
      await sauverReglages();
      await diffuserZonesPerso(s);
      return { ok: true, site: s, zones: (reglages.zonesPerso[s] || []).slice() };
    }
    case 'effacerZonesSite': {
      const s = normaliserSite(msg.site || '');
      if (s && reglages.zonesPerso[s]) {
        delete reglages.zonesPerso[s];
        await sauverReglages();
      }
      if (s) { await diffuserZonesPerso(s); }
      return { ok: true, site: s || '', zones: [] };
    }
    case 'demarrerSelecteurZone': {
      let tabId = msg.tabId;
      if (tabId === undefined) {
        const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
        if (tabs && tabs[0]) tabId = tabs[0].id;
      }
      if (tabId === undefined) { return { ok: false, erreur: 'Aucun onglet actif' }; }
      try {
        await chrome.tabs.sendMessage(tabId, { type: 'demarrerSelecteurZone' });
        return { ok: true };
      } catch (_) {
        try {
          await chrome.scripting.executeScript({ target: { tabId: tabId }, files: ['cosmetique.js'] });
          await chrome.tabs.sendMessage(tabId, { type: 'demarrerSelecteurZone' });
          return { ok: true };
        } catch (e) {
          return { ok: false, erreur: String((e && e.message) || e) };
        }
      }
    }
    case 'etat':
      return etat();
    case 'actif':
      reglages.actif = !!msg.actif;
      await sauverReglages();
      await appliquer();
      return etat();
    case 'site': {
      const s = normaliserSite(msg.site);
      if (!s) { return { erreur: 'site invalide' }; }
      const ens = new Set(reglages.listeBlanche);
      if (msg.couper) { ens.add(s); } else { ens.delete(s); }
      reglages.listeBlanche = Array.from(ens).sort();
      await sauverReglages();
      await appliquer();
      return Object.assign({ site: s, coupe: !!msg.couper }, await etat());
    }
    case 'siteDe': {
      const h = hoteDe(msg.url || '').replace(/^www\./, '');
      return { site: h, coupe: dansListe(h, reglages.listeBlanche), bloques: compteur.parSite[h] || 0,
        total: compteur.total, actif: reglages.actif };
    }
    case 'remiseCompteur':
      compteur = { total: 0, parSite: {}, depuis: Date.now() };
      await chrome.storage.local.set({ compteur: compteur });
      return etat();
    default:
      return { erreur: 'message inconnu' };
  }
}

chrome.runtime.onMessage.addListener(function (msg, sender, repondre) {
  traiter(msg, sender).then(repondre, function (e) { repondre({ erreur: String((e && e.message) || e) }); });
  return true;
});

chrome.runtime.onInstalled.addListener(function () { appliquer(); });
chrome.runtime.onStartup.addListener(function () { appliquer(); });
try {
  chrome.action.setBadgeBackgroundColor({ color: '#1d9bf0' });
  chrome.declarativeNetRequest.setExtensionActionOptions({ displayActionCountAsBadgeText: true });
} catch (e) { /* */ }

// Lecture seule pour la page d'accueil maison (module accueil) : compteur et état, rien d'autre.
const ID_ACCUEIL = 'ljlecnmpmcickenhdabllecfopmnnnnj';
chrome.runtime.onMessageExternal.addListener(function (msg, sender, repondre) {
  if (!sender || sender.id !== ID_ACCUEIL || !msg || msg.type !== 'etat') { repondre({ erreur: 'refusé' }); return false; }
  lireReglages().then(etat).then(function (e) {
    repondre({ actif: e.actif, compteur: { total: e.compteur.total, depuis: e.compteur.depuis }, infos: { totaux: (e.infos || {}).totaux || {} } });
  }, function (err) { repondre({ erreur: String((err && err.message) || err) }); });
  return true;
});
