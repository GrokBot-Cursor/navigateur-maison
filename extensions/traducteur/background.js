// Navigateur maison — Extension Traduction Google en temps réel, Menu contextuel FR & Sous-titres vidéo FR

const SERVICE_LOCAL = 'http://127.0.0.1:9223';
const cacheTraduction = new Map();

// Voix par défaut pour la lecture OCR (repli neutre gratuit ; les voix xAI perso sont chargées depuis le service local)
const OCR_VOIX_FR_DEFAUT_LISTE = [
  'Google Femme — Français',
  'Google Homme — Français',
  'Google Femme — Canadien',
  'Google Homme — Canadien',
  'Google Femme — US',
  'Google Homme — US'
];
const OCR_VOIX_FEMME_DEFAUT = 'Google Femme — Français';
const OCR_VOIX_FEMME2_DEFAUT = 'Google Femme — Canadien';
const OCR_VOIX_HOMME_DEFAUT = 'Google Homme — Français';
const OCR_VOIX_HOMME2_DEFAUT = 'Google Homme — Canadien';
const OCR_SLOTS_VALIDES = ['femme1', 'femme2', 'homme1', 'homme2'];

async function lireConfigVoixOcr() {
  let voixFemme1 = '';
  let voixFemme2 = '';
  let voixHomme1 = '';
  let voixHomme2 = '';
  let slotDefaut = 'femme1';
  let autoActif = false;
  let autoLireActif = false;
  let bulleUniqueActif = false;
  let portefeuillePermanent = true;
  try {
    const st = await chrome.storage.local.get([
      'ocrVoixFemme',
      'ocrVoixFemme1',
      'ocrVoixFemme2',
      'ocrVoixHomme',
      'ocrVoixHomme1',
      'ocrVoixHomme2',
      'ocrGenreDefaut',
      'ocrSlotDefaut',
      'ocrAutoActif',
      'ocrAutoLireActif',
      'ocrBulleUniqueActif',
      'ocrPortefeuillePermanent'
    ]);
    if (st && (st.ocrVoixFemme1 || st.ocrVoixFemme)) voixFemme1 = String(st.ocrVoixFemme1 || st.ocrVoixFemme);
    if (st && st.ocrVoixFemme2) voixFemme2 = String(st.ocrVoixFemme2);
    if (st && (st.ocrVoixHomme1 || st.ocrVoixHomme)) voixHomme1 = String(st.ocrVoixHomme1 || st.ocrVoixHomme);
    if (st && st.ocrVoixHomme2) voixHomme2 = String(st.ocrVoixHomme2);
    if (st && OCR_SLOTS_VALIDES.includes(st.ocrSlotDefaut)) {
      slotDefaut = st.ocrSlotDefaut;
    } else if (st && st.ocrGenreDefaut === 'homme') {
      slotDefaut = 'homme1';
    }
    if (st && typeof st.ocrAutoActif === 'boolean') autoActif = st.ocrAutoActif;
    if (st && typeof st.ocrAutoLireActif === 'boolean') autoLireActif = st.ocrAutoLireActif;
    if (st && typeof st.ocrBulleUniqueActif === 'boolean') bulleUniqueActif = st.ocrBulleUniqueActif;
    if (st && typeof st.ocrPortefeuillePermanent === 'boolean') portefeuillePermanent = st.ocrPortefeuillePermanent;
  } catch (_) {}

  let voixDispo = OCR_VOIX_FR_DEFAUT_LISTE.slice();
  let defFemme1 = OCR_VOIX_FEMME_DEFAUT;
  let defFemme2 = OCR_VOIX_FEMME2_DEFAUT;
  let defHomme1 = OCR_VOIX_HOMME_DEFAUT;
  let defHomme2 = OCR_VOIX_HOMME2_DEFAUT;
  try {
    const r = await fetch(SERVICE_LOCAL + '/voix/xai/config');
    if (r.ok) {
      const data = await r.json();
      const liste = data && data.config && Array.isArray(data.config.voix_liste) ? data.config.voix_liste : [];
      // Autoriser toutes les voix (françaises et anglaises)
      const toutes = liste
        .filter(function (v) { return v && v.nom && String(v.nom).trim(); })
        .map(function (v) { return String(v.nom).trim(); });
      if (toutes.length) voixDispo = Array.from(new Set(toutes));
      const defOcr = data && data.config && data.config.ocr_voix_defaut;
      if (defOcr && typeof defOcr === 'object') {
        if (defOcr.femme1) defFemme1 = String(defOcr.femme1);
        if (defOcr.femme2) defFemme2 = String(defOcr.femme2);
        if (defOcr.homme1) defHomme1 = String(defOcr.homme1);
        if (defOcr.homme2) defHomme2 = String(defOcr.homme2);
      }
    }
  } catch (_) {}

  function assurerVoix(val, fallback) {
    if (val && voixDispo.includes(val)) return val;
    if (fallback && voixDispo.includes(fallback)) return fallback;
    return voixDispo[0] || fallback || OCR_VOIX_FEMME_DEFAUT;
  }
  voixFemme1 = assurerVoix(voixFemme1, defFemme1);
  voixFemme2 = assurerVoix(voixFemme2, defFemme2);
  voixHomme1 = assurerVoix(voixHomme1, defHomme1);
  voixHomme2 = assurerVoix(voixHomme2, defHomme2);

  return {
    ok: true,
    voix_femme: voixFemme1,
    voix_femme1: voixFemme1,
    voix_femme2: voixFemme2,
    voix_homme: voixHomme1,
    voix_homme1: voixHomme1,
    voix_homme2: voixHomme2,
    slot_defaut: slotDefaut,
    genre_defaut: slotDefaut.startsWith('homme') ? 'homme' : 'femme',
    auto_actif: autoActif,
    auto_lire: autoLireActif,
    bulle_unique: bulleUniqueActif,
    portefeuille_permanent: portefeuillePermanent,
    voix_fr: voixDispo
  };
}

async function sauverConfigVoixOcr(maj) {
  const toSave = {};
  if (maj && typeof (maj.voix_femme1 || maj.voix_femme) === 'string' && String(maj.voix_femme1 || maj.voix_femme).trim()) {
    const v = String(maj.voix_femme1 || maj.voix_femme).trim();
    toSave.ocrVoixFemme1 = v;
    toSave.ocrVoixFemme = v;
  }
  if (maj && typeof maj.voix_femme2 === 'string' && maj.voix_femme2.trim()) {
    toSave.ocrVoixFemme2 = maj.voix_femme2.trim();
  }
  if (maj && typeof (maj.voix_homme1 || maj.voix_homme) === 'string' && String(maj.voix_homme1 || maj.voix_homme).trim()) {
    const v = String(maj.voix_homme1 || maj.voix_homme).trim();
    toSave.ocrVoixHomme1 = v;
    toSave.ocrVoixHomme = v;
  }
  if (maj && typeof maj.voix_homme2 === 'string' && maj.voix_homme2.trim()) {
    toSave.ocrVoixHomme2 = maj.voix_homme2.trim();
  }
  if (maj && OCR_SLOTS_VALIDES.includes(maj.slot_defaut)) {
    toSave.ocrSlotDefaut = maj.slot_defaut;
    toSave.ocrGenreDefaut = maj.slot_defaut.startsWith('homme') ? 'homme' : 'femme';
  } else if (maj && (maj.genre_defaut === 'homme' || maj.genre_defaut === 'femme')) {
    toSave.ocrGenreDefaut = maj.genre_defaut;
    toSave.ocrSlotDefaut = maj.genre_defaut === 'homme' ? 'homme1' : 'femme1';
  }
  if (maj && typeof maj.auto_actif === 'boolean') {
    toSave.ocrAutoActif = maj.auto_actif;
  }
  if (maj && typeof maj.auto_lire === 'boolean') {
    toSave.ocrAutoLireActif = maj.auto_lire;
  }
  if (maj && typeof maj.bulle_unique === 'boolean') {
    toSave.ocrBulleUniqueActif = maj.bulle_unique;
  }
  if (maj && typeof maj.portefeuille_permanent === 'boolean') {
    toSave.ocrPortefeuillePermanent = maj.portefeuille_permanent;
  }
  if (Object.keys(toSave).length) {
    await chrome.storage.local.set(toSave);
  }
  const cfg = await lireConfigVoixOcr();
  // Diffuser l'état Auto / Auto-Lire / Voix à tous les onglets ouverts
  try {
    const onglets = await chrome.tabs.query({});
    onglets.forEach(function (t) {
      if (t.id && t.url && /^https?:\/\//i.test(t.url)) {
        chrome.tabs.sendMessage(t.id, { type: 'MAJ_OCR_OPTIONS', config: cfg }).catch(function () {});
      }
    });
  } catch (_) {}
  return cfg;
}

async function lireEtatSousTitres() {
  try {
    const st = await chrome.storage.local.get(['sousTitresFrActifs', 'sousTitresLangueCible']);
    const actif = st && typeof st.sousTitresFrActifs === 'boolean' ? st.sousTitresFrActifs : true;
    const cible = (st && st.sousTitresLangueCible) || 'fr';
    return { actif: actif, cible: cible };
  } catch (_) {
    return { actif: true, cible: 'fr' };
  }
}

async function majBadgeSousTitres(val) {
  try {
    await chrome.action.setBadgeText({ text: val ? 'CC' : '' });
    if (val) {
      await chrome.action.setBadgeBackgroundColor({ color: '#00ba7c' });
    }
  } catch (_) {}
}

async function definirEtatSousTitres(actif) {
  const val = Boolean(actif);
  await chrome.storage.local.set({ sousTitresFrActifs: val });
  try {
    chrome.contextMenus.update('nav-st-fr', { checked: val });
  } catch (_) {}
  await majBadgeSousTitres(val);
  if (!val) {
    fetch(SERVICE_LOCAL + '/soustitres/loopback/arreter', { method: 'POST' }).catch(function () {});
  }
  const etat = await lireEtatSousTitres();
  try {
    const onglets = await chrome.tabs.query({});
    onglets.forEach(function (t) {
      if (t.id && t.url && /^https?:\/\//i.test(t.url)) {
        chrome.tabs.sendMessage(t.id, { type: 'MAJ_SOUS_TITRES_FR', actif: val, cible: etat.cible }).catch(function () {});
      }
    });
  } catch (_) {}
  return val;
}

async function definirLangueSousTitres(cible) {
  const val = (cible || 'fr').trim().toLowerCase();
  await chrome.storage.local.set({ sousTitresLangueCible: val });
  try {
    const onglets = await chrome.tabs.query({});
    onglets.forEach(function (t) {
      if (t.id && t.url && /^https?:\/\//i.test(t.url)) {
        chrome.tabs.sendMessage(t.id, { type: 'MAJ_LANGUE_SOUS_TITRES', cible: val }).catch(function () {});
      }
    });
  } catch (_) {}
  return val;
}

async function creerMenusContextuels() {
  try {
    await chrome.contextMenus.removeAll();
  } catch (_) {}
  const st = await lireEtatSousTitres();
  await majBadgeSousTitres(st.actif);

  chrome.contextMenus.create({
    id: 'nav-traduire-page',
    title: '🌐 Traduire cette page en français (Google Translate)',
    contexts: ['page', 'frame', 'link', 'image', 'video', 'audio']
  });
  chrome.contextMenus.create({
    id: 'nav-traduire-image-zone',
    title: '🖼️ Traduire une zone de texte dans une image (FR)',
    contexts: ['page', 'frame', 'image', 'video']
  });
  chrome.contextMenus.create({
    id: 'nav-ocr-zone-fr',
    title: '📝 Capturer une zone de texte FR (OCR sans traduction)',
    contexts: ['page', 'frame', 'image', 'video']
  });
  chrome.contextMenus.create({
    id: 'nav-traduire-selection',
    title: '🌐 Traduire « %s » en français',
    contexts: ['selection']
  });
  chrome.contextMenus.create({
    id: 'nav-afficher-original',
    title: '↺ Afficher la page dans sa langue d’origine',
    contexts: ['page']
  });
  chrome.contextMenus.create({
    id: 'nav-sep-1',
    type: 'separator',
    contexts: ['page', 'video', 'selection']
  });
  chrome.contextMenus.create({
    id: 'nav-st-fr',
    type: 'checkbox',
    checked: st.actif,
    title: '💬 Sous-titres vidéo en direct (ON / OFF)',
    contexts: ['page', 'video', 'frame']
  });
  chrome.contextMenus.create({
    id: 'nav-sep-2',
    type: 'separator',
    contexts: ['page', 'frame', 'image']
  });
  chrome.contextMenus.create({
    id: 'nav-capture-page-entiere',
    title: '📸 Capture d’écran de toute la page (PNG)',
    contexts: ['page', 'frame', 'image']
  });
  chrome.contextMenus.create({
    id: 'nav-imprimer-page',
    title: '🖨️ Imprimer cette page',
    contexts: ['page', 'frame']
  });
  chrome.contextMenus.create({
    id: 'nav-amazon-suivre',
    title: '📉 Surveiller le prix de cet article Amazon',
    contexts: ['page', 'link'],
    documentUrlPatterns: ['*://*.amazon.fr/*', '*://*.amazon.com/*']
  });
}

chrome.runtime.onInstalled.addListener(function () {
  creerMenusContextuels();
});
chrome.runtime.onStartup.addListener(function () {
  creerMenusContextuels();
});

async function traduireLotGoogle(textes, cible) {
  const tl = cible || 'fr';
  const resultats = new Array(textes.length);
  const aTraduireIdx = [];
  const aTraduireTxt = [];

  for (let i = 0; i < textes.length; i++) {
    const brut = String(textes[i] || '');
    const cle = tl + '::' + brut;
    if (!brut.trim()) {
      resultats[i] = brut;
    } else if (cacheTraduction.has(cle)) {
      resultats[i] = cacheTraduction.get(cle);
    } else {
      aTraduireIdx.push(i);
      aTraduireTxt.push(brut);
    }
  }

  if (!aTraduireTxt.length) {
    return resultats;
  }

  // Appel Google Translate officiel (endpoint dict-chrome-ex qui accepte plusieurs q= en batch)
  try {
    const params = new URLSearchParams();
    params.append('client', 'dict-chrome-ex');
    params.append('sl', 'auto');
    params.append('tl', tl);
    aTraduireTxt.forEach(function (t) { params.append('q', t); });

    const r = await fetch('https://translate.googleapis.com/translate_a/t?' + params.toString(), {
      method: 'GET',
      headers: { 'Accept': 'application/json' }
    });
    if (r.ok) {
      const data = await r.json();
      if (Array.isArray(data)) {
        for (let k = 0; k < aTraduireIdx.length; k++) {
          const item = data[k];
          let trad = aTraduireTxt[k];
          if (typeof item === 'string') {
            trad = item;
          } else if (Array.isArray(item) && typeof item[0] === 'string') {
            trad = item[0];
          }
          const idx = aTraduireIdx[k];
          resultats[idx] = trad;
          cacheTraduction.set(tl + '::' + aTraduireTxt[k], trad);
        }
        // Limite mémoire du cache
        if (cacheTraduction.size > 4000) {
          const cles = Array.from(cacheTraduction.keys()).slice(0, 1000);
          cles.forEach(function (k) { cacheTraduction.delete(k); });
        }
        return resultats;
      }
    }
  } catch (_) {}

  // Secours MyMemory si Google Translate indisponible
  for (let k = 0; k < aTraduireIdx.length; k++) {
    const orig = aTraduireTxt[k];
    let trad = orig;
    try {
      const r2 = await fetch('https://api.mymemory.translated.net/get?langpair=en|' + encodeURIComponent(tl) + '&q=' + encodeURIComponent(orig.slice(0, 450)));
      if (r2.ok) {
        const j = await r2.json();
        if (j && j.responseData && j.responseData.translatedText) {
          trad = j.responseData.translatedText;
        }
      }
    } catch (_) {}
    resultats[aTraduireIdx[k]] = trad;
    cacheTraduction.set(tl + '::' + orig, trad);
  }
  return resultats;
}

async function envoyerAuContenu(tabId, message) {
  try {
    return await chrome.tabs.sendMessage(tabId, message);
  } catch (_) {
    try {
      await chrome.scripting.executeScript({ target: { tabId: tabId }, files: ['content.js'] });
      return await chrome.tabs.sendMessage(tabId, message);
    } catch (e) {
      return { ok: false, erreur: String(e) };
    }
  }
}

chrome.contextMenus.onClicked.addListener(async function (info, tab) {
  if (!tab || !tab.id) return;
  if (info.menuItemId === 'nav-traduire-page') {
    await envoyerAuContenu(tab.id, { type: 'TRADUIRE_PAGE', cible: 'fr' });
  } else if (info.menuItemId === 'nav-traduire-image-zone') {
    await envoyerAuContenu(tab.id, { type: 'DEMARRER_SELECTION_IMAGE', mode: 'zone' });
  } else if (info.menuItemId === 'nav-ocr-zone-fr') {
    await envoyerAuContenu(tab.id, { type: 'DEMARRER_SELECTION_IMAGE', mode: 'zone_fr' });
  } else if (info.menuItemId === 'nav-afficher-original') {
    await envoyerAuContenu(tab.id, { type: 'RESTAURER_PAGE' });
  } else if (info.menuItemId === 'nav-traduire-selection') {
    const txt = (info.selectionText || '').trim();
    if (txt) {
      const trads = await traduireLotGoogle([txt], 'fr');
      await envoyerAuContenu(tab.id, { type: 'AFFICHER_BULLE_TRAD', original: txt, traduit: trads[0] || txt });
    }
  } else if (info.menuItemId === 'nav-st-fr') {
    await definirEtatSousTitres(Boolean(info.checked));
  } else if (info.menuItemId === 'nav-capture-page-entiere') {
    try {
      const r = await fetch(SERVICE_LOCAL + '/outils/capture-page', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: tab.url || '', complete: true, format_pdf: false })
      });
      const data = await r.json();
      await envoyerAuContenu(tab.id, { type: 'AFFICHER_TOAST_CAPTURE', resultat: data });
    } catch (e) {
      await envoyerAuContenu(tab.id, { type: 'AFFICHER_TOAST_CAPTURE', resultat: { ok: false, erreur: String(e) } });
    }
  } else if (info.menuItemId === 'nav-imprimer-page') {
    await envoyerAuContenu(tab.id, { type: 'IMPRIMER_PAGE' });
  } else if (info.menuItemId === 'nav-amazon-suivre') {
    await envoyerAuContenu(tab.id, { type: 'EXTRAIRE_ET_SUIVRE_AMAZON', lien: info.linkUrl || '' });
  }
});

chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
  if (!msg || !msg.type) return false;

  if (msg.type === 'TRADUIRE_LOT') {
    traduireLotGoogle(msg.textes || [], msg.cible || 'fr')
      .then(function (traductions) { sendResponse({ ok: true, traductions: traductions }); })
      .catch(function (err) { sendResponse({ ok: false, erreur: String(err) }); });
    return true;
  }

  if (msg.type === 'GET_ETAT_SOUS_TITRES') {
    lireEtatSousTitres().then(function (st) { sendResponse({ ok: true, actif: st.actif, cible: st.cible }); });
    return true;
  }

  if (msg.type === 'SET_ETAT_SOUS_TITRES') {
    definirEtatSousTitres(msg.actif).then(function (actif) { sendResponse({ ok: true, actif: actif }); });
    return true;
  }

  if (msg.type === 'SET_LANGUE_SOUS_TITRES') {
    definirLangueSousTitres(msg.cible).then(function (cible) { sendResponse({ ok: true, cible: cible }); });
    return true;
  }

  if (msg.type === 'ST_TRANSCRIRE_WAV') {
    fetch(SERVICE_LOCAL + '/soustitres/transcrire', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        audio_b64: msg.audio_b64 || '',
        langue_cible: msg.langue_cible || 'fr',
        langue_forcee: msg.langue_forcee || ''
      })
    })
      .then(function (r) { return r.json(); })
      .then(function (data) { sendResponse(data); })
      .catch(function (err) { sendResponse({ ok: false, erreur: String(err) }); });
    return true;
  }

  if (msg.type === 'ST_LOOPBACK_BATTEMENT') {
    fetch(SERVICE_LOCAL + '/soustitres/loopback/battement', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        langue_cible: msg.langue_cible || 'fr',
        depuis_seq: msg.depuis_seq || 0
      })
    })
      .then(function (r) { return r.json(); })
      .then(function (data) { sendResponse(data); })
      .catch(function (err) { sendResponse({ ok: false, erreur: String(err), segments: [] }); });
    return true;
  }

  if (msg.type === 'ST_LOOPBACK_ARRETER') {
    fetch(SERVICE_LOCAL + '/soustitres/loopback/arreter', { method: 'POST' })
      .then(function (r) { return r.json(); })
      .then(function (data) { sendResponse(data); })
      .catch(function (err) { sendResponse({ ok: false, erreur: String(err) }); });
    return true;
  }

  if (msg.type === 'ST_VOIX_PERSO_LIRE') {
    fetch(SERVICE_LOCAL + '/voix/xai/lire', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        texte: msg.texte || '',
        voix: msg.voix || 'auto'
      })
    })
      .then(function (r) { return r.json(); })
      .then(function (data) { sendResponse(data); })
      .catch(function (err) { sendResponse({ ok: false, erreur: String(err) }); });
    return true;
  }

  if (msg.type === 'ACTION_TRADUIRE_ONGLET_ACTIF') {
    chrome.tabs.query({ active: true, currentWindow: true }).then(async function (tabs) {
      const tab = tabs && tabs[0];
      if (!tab || !tab.id) { sendResponse({ ok: false, erreur: 'Aucun onglet actif' }); return; }
      const rep = await envoyerAuContenu(tab.id, { type: 'TRADUIRE_PAGE', cible: msg.cible || 'fr' });
      sendResponse(rep || { ok: true });
    });
    return true;
  }

  if (msg.type === 'ACTION_RESTAURER_ONGLET_ACTIF') {
    chrome.tabs.query({ active: true, currentWindow: true }).then(async function (tabs) {
      const tab = tabs && tabs[0];
      if (!tab || !tab.id) { sendResponse({ ok: false, erreur: 'Aucun onglet actif' }); return; }
      const rep = await envoyerAuContenu(tab.id, { type: 'RESTAURER_PAGE' });
      sendResponse(rep || { ok: true });
    });
    return true;
  }

  if (msg.type === 'AMAZON_LISTER_PRODUITS') {
    fetch(SERVICE_LOCAL + '/amazon/articles')
      .then(function (r) { return r.json(); })
      .then(function (data) { sendResponse(data); })
      .catch(function (err) { sendResponse({ ok: false, articles: [], erreur: String(err) }); });
    return true;
  }

  if (msg.type === 'AMAZON_SUIVRE_PRODUIT') {
    fetch(SERVICE_LOCAL + '/amazon/ajouter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(msg.payload || {})
    })
      .then(function (r) { return r.json(); })
      .then(function (data) { sendResponse(data); })
      .catch(function (err) { sendResponse({ ok: false, erreur: 'Service local injoignable (' + String(err) + ')' }); });
    return true;
  }

  if (msg.type === 'ACTION_TRADUIRE_ZONE_IMAGE') {
    chrome.tabs.query({ active: true, currentWindow: true }).then(async function (tabs) {
      const tab = tabs && tabs[0];
      if (!tab || !tab.id) { sendResponse({ ok: false, erreur: 'Aucun onglet actif' }); return; }
      const rep = await envoyerAuContenu(tab.id, { type: 'DEMARRER_SELECTION_IMAGE', mode: msg.mode || 'zone' });
      sendResponse(rep || { ok: true });
    });
    return true;
  }

  if (msg.type === 'CAPTURER_ONGLET_VISIBLE') {
    const winId = (sender && sender.tab && sender.tab.windowId) ? sender.tab.windowId : undefined;
    chrome.tabs.captureVisibleTab(winId, { format: 'png' })
      .then(function (dataUrl) { sendResponse({ ok: true, dataUrl: dataUrl }); })
      .catch(function (err) { sendResponse({ ok: false, erreur: String(err) }); });
    return true;
  }

  if (msg.type === 'OCR_FETCH_IMAGE_DATAURL') {
    (async function () {
      const url = String(msg.url || '').trim();
      if (!url) {
        sendResponse({ ok: false, erreur: 'URL vide' });
        return;
      }
      if (/^data:image\//i.test(url)) {
        sendResponse({ ok: true, dataUrl: url });
        return;
      }
      if (!/^https?:\/\//i.test(url)) {
        sendResponse({ ok: false, erreur: 'Schéma non supporté' });
        return;
      }
      const r = await fetch(url, { credentials: 'include' });
      if (!r.ok) {
        sendResponse({ ok: false, erreur: 'HTTP ' + r.status });
        return;
      }
      const buf = await r.arrayBuffer();
      if (!buf || buf.byteLength > 15 * 1024 * 1024) {
        sendResponse({ ok: false, erreur: 'Image trop volumineuse' });
        return;
      }
      let mime = (r.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
      if (!/^image\/(png|jpeg|jpg|webp|bmp|gif)$/.test(mime)) {
        if (/\.png(\?|$)/i.test(url)) mime = 'image/png';
        else if (/\.webp(\?|$)/i.test(url)) mime = 'image/webp';
        else if (/\.bmp(\?|$)/i.test(url)) mime = 'image/bmp';
        else mime = 'image/jpeg';
      }
      if (mime === 'image/jpg') mime = 'image/jpeg';
      const bytes = new Uint8Array(buf);
      let binaire = '';
      const tranche = 0x8000;
      for (let i = 0; i < bytes.length; i += tranche) {
        binaire += String.fromCharCode.apply(null, bytes.subarray(i, i + tranche));
      }
      sendResponse({ ok: true, dataUrl: 'data:' + mime + ';base64,' + btoa(binaire) });
    })().catch(function (err) {
      sendResponse({ ok: false, erreur: String(err) });
    });
    return true;
  }

  if (msg.type === 'OCR_TRADUIRE_IMAGE') {
    fetch(SERVICE_LOCAL + '/traduire/image', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        image_data_url: msg.image_data_url || '',
        langue_cible: msg.langue_cible || 'fr',
        sans_traduction: Boolean(msg.sans_traduction),
        langue_ocr: msg.langue_ocr || '',
        moteur: msg.moteur || ''
      })
    })
      .then(function (r) { return r.json(); })
      .then(function (data) { sendResponse(data); })
      .catch(function (err) { sendResponse({ ok: false, erreur: 'Service local injoignable (' + String(err) + ')', blocs: [] }); });
    return true;
  }

  if (msg.type === 'OCR_GET_MOTEUR_CONFIG') {
    fetch(SERVICE_LOCAL + '/traduire/ocr/config')
      .then(function (r) { return r.json(); })
      .then(function (data) { sendResponse(data); })
      .catch(function (err) { sendResponse({ ok: false, erreur: String(err) }); });
    return true;
  }

  if (msg.type === 'OCR_SET_MOTEUR_CONFIG') {
    fetch(SERVICE_LOCAL + '/traduire/ocr/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        moteur: msg.moteur || null,
        cle_gemini: msg.cle_gemini || null,
        effacer_cle_gemini: Boolean(msg.effacer_cle_gemini)
      })
    })
      .then(function (r) { return r.json(); })
      .then(function (data) { sendResponse(data); })
      .catch(function (err) { sendResponse({ ok: false, erreur: String(err) }); });
    return true;
  }

  if (msg.type === 'OCR_GET_VOIX_CONFIG') {
    lireConfigVoixOcr()
      .then(function (cfg) { sendResponse(cfg); })
      .catch(function (err) { sendResponse({ ok: false, erreur: String(err) }); });
    return true;
  }

  if (msg.type === 'OCR_SET_VOIX_CONFIG') {
    sauverConfigVoixOcr(msg)
      .then(function (cfg) { sendResponse(cfg); })
      .catch(function (err) { sendResponse({ ok: false, erreur: String(err) }); });
    return true;
  }

  if (msg.type === 'OCR_LIRE_VOIX') {
    (async function () {
      const texte = String(msg.texte || '').trim();
      if (!texte) {
        sendResponse({ ok: false, erreur: 'Aucun texte à lire.' });
        return;
      }
      const cfg = await lireConfigVoixOcr();
      // Sélection strictement manuelle parmi les 4 voix FR configurées (aucune détection automatique)
      let voixChoisie = typeof msg.voix === 'string' ? msg.voix.trim() : '';
      if (!voixChoisie || voixChoisie.toLowerCase() === 'auto') {
        const slot = msg.slot || msg.genre || cfg.slot_defaut;
        voixChoisie = slot === 'femme2' ? cfg.voix_femme2
          : slot === 'homme2' ? cfg.voix_homme2
          : (slot === 'homme1' || slot === 'homme') ? cfg.voix_homme1
          : cfg.voix_femme1;
      }
      const r = await fetch(SERVICE_LOCAL + '/voix/xai/lire', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ texte: texte, voix: voixChoisie })
      });
      const data = await r.json();
      sendResponse(data);
    })().catch(function (err) {
      sendResponse({ ok: false, erreur: 'Service vocal injoignable (' + String(err) + ')' });
    });
    return true;
  }

  if (msg.type === 'OUTILS_CAPTURE_PAGE') {
    chrome.tabs.query({ active: true, currentWindow: true }).then(async function (tabs) {
      const tab = tabs && tabs[0];
      const urlCible = msg.url || (tab && tab.url) || '';
      const r = await fetch(SERVICE_LOCAL + '/outils/capture-page', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: urlCible,
          complete: msg.complete !== false,
          format_pdf: Boolean(msg.format_pdf)
        })
      });
      const data = await r.json();
      if (tab && tab.id && msg.afficher_toast) {
        envoyerAuContenu(tab.id, { type: 'AFFICHER_TOAST_CAPTURE', resultat: data }).catch(function () {});
      }
      sendResponse(data);
    }).catch(function (err) {
      sendResponse({ ok: false, erreur: 'Service local injoignable (' + String(err) + ')' });
    });
    return true;
  }

  if (msg.type === 'OUTILS_OUVRIR_FICHIER') {
    fetch(SERVICE_LOCAL + '/outils/ouvrir-fichier', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chemin: msg.chemin || '', dossier: Boolean(msg.dossier) })
    })
      .then(function (r) { return r.json(); })
      .then(function (data) { sendResponse(data); })
      .catch(function (err) { sendResponse({ ok: false, erreur: String(err) }); });
    return true;
  }

  if (msg.type === 'OUTILS_IMPRIMER_ONGLET') {
    chrome.tabs.query({ active: true, currentWindow: true }).then(async function (tabs) {
      const tab = tabs && tabs[0];
      if (!tab || !tab.id) { sendResponse({ ok: false, erreur: 'Aucun onglet actif' }); return; }
      const rep = await envoyerAuContenu(tab.id, { type: 'IMPRIMER_PAGE' });
      sendResponse(rep || { ok: true });
    });
    return true;
  }

  if (msg.type === 'FREECINE_SYNC') {
    fetch(SERVICE_LOCAL + '/guidetv/freecine/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: msg.items || [], remplacer: Boolean(msg.remplacer) })
    })
      .then(function (r) { return r.json(); })
      .then(function (data) { sendResponse(data); })
      .catch(function (err) { sendResponse({ ok: false, erreur: String(err) }); });
    return true;
  }

  return false;
});
