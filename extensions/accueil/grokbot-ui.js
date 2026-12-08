// (28/11 o) hauteur pleine des vues Google Mode IA / Grok Bot : variable --nm-barre-haut.
// (28/11 s) GROK_EMBED=false : plus d'encapsulage de grok.com (cookies / liste des bots).
//   Code du cadre conservé, rien n'est supprimé.
// (08/12) Ouverture du bot Grok Bot choisi dans l'appli PC (grokbot://) ou en repli web (https://grok.com/).
//   Liste des bots chargée depuis grokbot-bots.json + liste personnelle localStorage (aucun ID en dur dans le code).
//   Aucun envoi automatique : le texte est pré-rempli, l'utilisateur envoie lui-même.
// Cartes IA du haut de la colonne gauche : « Google IA » et « Grok Bot ».
// - Cases indépendantes dans la roue crantée (Modules affichés), mémorisées.
// - Ordre = ordre d'activation : la carte activée en dernier passe au-dessus.
// - Grok Bot : carte (logo maison noir et blanc, champ, micro existant).
// Aucune clé, aucune API payante.
(function () {
  'use strict';

  const CLE_CARTES = 'nm_cartes_ia_v1';
  const CLE_BOT = 'nm_grokbot_bot_v1';
  const CLE_IDS = 'nm_grokbot_ids_v1';
  const CLE_URL = 'nm_grokbot_url_v1';
  const CLE_LISTE_PERSO = 'nm_grokbot_liste_v1';
  const CLE_OUVRIR_DANS = 'nm_grokbot_ouvrir_dans_v1';
  const CLE_URL_WEB = 'nm_grokbot_web_url_v1';
  // 28/11 s : encapsulage abandonné. Passer à true pour réafficher le cadre (code conservé, rien n'est supprimé).
  const GROK_EMBED = false;
  const URL_GROK_WEB = 'https://grok.com/';
  const MAX_TEXTE_APP = 1000;
  window.GROK_EMBED = GROK_EMBED;
  const CARTES = [
    { id: 'google', nom: 'Google IA', el: 'boite-optimus' },
    { id: 'grokbot', nom: 'Grok Bot', el: 'boite-grokbot' }
  ];

  // Liste chargée de façon asynchrone depuis grokbot-bots.json (vide par défaut si absent ou vide)
  let botsFichier = [];
  let botDefautFichier = 'Optimus';

  const $ = (id) => document.getElementById(id);

  function lire(cle, defaut) {
    try { const b = localStorage.getItem(cle); return b ? JSON.parse(b) : defaut; } catch (_) { return defaut; }
  }
  function ecrire(cle, val) {
    try { localStorage.setItem(cle, JSON.stringify(val)); } catch (_) {}
  }

  function nettoyerIdBot(brut) {
    let v = String(brut || '').trim();
    if (!v) return '';
    // Si l'utilisateur colle un lien complet (Partager -> Copier le lien), on extrait le paramètre id ou le dernier segment.
    if (/^https?:\/\//i.test(v) || /^grokbot:\/\//i.test(v)) {
      try {
        const u = new URL(v);
        const paramId = u.searchParams.get('id');
        if (paramId) {
          v = paramId.trim();
        } else {
          const segs = u.pathname.split('/').filter(Boolean);
          if (segs.length) v = segs[segs.length - 1];
        }
      } catch (_) {}
    }
    return v.replace(/[^A-Za-z0-9_-]/g, '');
  }

  function lireListePerso() {
    const brut = lire(CLE_LISTE_PERSO, []);
    if (!Array.isArray(brut)) return [];
    const propre = [];
    brut.forEach(function (it) {
      if (!it || typeof it !== 'object') return;
      const nom = String(it.nom || '').trim();
      if (!nom) return;
      const id = nettoyerIdBot(it.id || '');
      const libelle = it.libelle ? String(it.libelle).trim() : '';
      propre.push(libelle ? { nom: nom, id: id, libelle: libelle } : { nom: nom, id: id });
    });
    return propre;
  }

  function botsFusionnes() {
    const map = new Map();
    const ordre = [];
    function inserer(it) {
      if (!it || !it.nom) return;
      const nom = String(it.nom).trim();
      if (!nom) return;
      const id = nettoyerIdBot(it.id || '');
      const libelle = it.libelle ? String(it.libelle).trim() : '';
      if (map.has(nom)) {
        const prec = map.get(nom);
        if (id) prec.id = id;
        if (libelle) prec.libelle = libelle;
      } else {
        const entree = { nom: nom, id: id, libelle: libelle || nom };
        map.set(nom, entree);
        ordre.push(entree);
      }
    }
    botsFichier.forEach(inserer);
    lireListePerso().forEach(inserer);
    if (!ordre.length) {
      return [{ nom: 'Optimus', id: '', libelle: 'Optimus' }];
    }
    return ordre;
  }

  function notifierMajBots() {
    remplirMenuBots();
    rafraichirVue();
    try {
      window.dispatchEvent(new CustomEvent('nm-grokbot-maj', { detail: { bots: botsFusionnes() } }));
    } catch (_) {}
  }

  async function chargerBotsFichier() {
    try {
      const url = (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getURL === 'function')
        ? chrome.runtime.getURL('grokbot-bots.json')
        : 'grokbot-bots.json';
      const rep = await fetch(url, { cache: 'no-store' });
      if (!rep.ok) throw new Error('HTTP ' + rep.status);
      const data = await rep.json();
      if (data && typeof data === 'object') {
        if (typeof data.defaut === 'string' && data.defaut.trim()) {
          botDefautFichier = data.defaut.trim();
        }
        if (Array.isArray(data.bots)) {
          botsFichier = data.bots
            .filter(function (b) { return b && typeof b.nom === 'string' && b.nom.trim(); })
            .map(function (b) {
              const nom = b.nom.trim();
              const id = nettoyerIdBot(b.id || '');
              const libelle = (typeof b.libelle === 'string' && b.libelle.trim()) ? b.libelle.trim() : nom;
              return { nom: nom, id: id, libelle: libelle };
            });
        } else {
          botsFichier = [];
        }
      }
    } catch (_) {
      botsFichier = [];
    }
    notifierMajBots();
  }

  function modeOuverture() {
    const v = lire(CLE_OUVRIR_DANS, 'app');
    return (v === 'web') ? 'web' : 'app';
  }
  function definirModeOuverture(mode) {
    const m = (mode === 'web') ? 'web' : 'app';
    ecrire(CLE_OUVRIR_DANS, m);
    rafraichirVue();
    return m;
  }

  function urlWebRepli() {
    const v = String(lire(CLE_URL_WEB, '') || '').trim();
    if (v && /^https:\/\//i.test(v)) return v;
    return URL_GROK_WEB;
  }
  function definirUrlWebRepli(url) {
    const v = String(url || '').trim();
    if (!v) {
      ecrire(CLE_URL_WEB, '');
      rafraichirVue();
      return { ok: true, url: URL_GROK_WEB, reinitialise: true };
    }
    if (!/^https:\/\//i.test(v)) {
      return { ok: false, erreur: 'Adresse refusée : https:// obligatoire.' };
    }
    ecrire(CLE_URL_WEB, v);
    rafraichirVue();
    return { ok: true, url: v, reinitialise: false };
  }
  function hoteUrl(url) {
    try { return new URL(url).hostname || 'grok.com'; } catch (_) { return 'grok.com'; }
  }

  // ---------- état : actifs + ordre d'activation (du plus ancien au plus récent) ----------
  function etat() {
    const e = lire(CLE_CARTES, null) || {};
    const actifs = Object.assign({ google: true, grokbot: true }, e.actifs || {});
    let ordre = Array.isArray(e.ordre) ? e.ordre.filter(function (i) { return i === 'google' || i === 'grokbot'; }) : [];
    ['grokbot', 'google'].forEach(function (i) { if (ordre.indexOf(i) < 0) ordre.push(i); }); // défaut : Google au-dessus
    return { actifs: actifs, ordre: ordre };
  }
  function sauver(e) { ecrire(CLE_CARTES, e); }

  function appliquer() {
    const e = etat();
    const visibles = e.ordre.filter(function (i) { return e.actifs[i]; }); // ancien -> récent
    CARTES.forEach(function (c) {
      const el = $(c.el);
      if (!el) return;
      const on = !!e.actifs[c.id];
      el.hidden = !on;
      el.style.display = on ? '' : 'none';
      const pos = visibles.indexOf(c.id);
      el.style.order = on ? String(visibles.length - 1 - pos) : '';
    });
  }

  function basculer(id, actif) {
    const e = etat();
    const etait = !!e.actifs[id];
    e.actifs[id] = !!actif;
    if (actif && !etait) { // nouvelle activation : devient la plus récente = au-dessus
      e.ordre = e.ordre.filter(function (i) { return i !== id; });
      e.ordre.push(id);
    }
    sauver(e);
    appliquer();
  }

  function toutAfficher() {
    const e = etat();
    ['grokbot', 'google'].forEach(function (id) { // Google reste au-dessus par défaut
      if (!e.actifs[id]) {
        e.actifs[id] = true;
        e.ordre = e.ordre.filter(function (i) { return i !== id; });
        e.ordre.push(id);
      }
    });
    sauver(e);
    appliquer();
  }

  // Lignes de cases + réglages Grok Bot pour la roue crantée (appelé par modules-ui.js, en tête de liste)
  function lignesRoue(conteneur) {
    const e = etat();
    CARTES.forEach(function (c) {
      const lab = document.createElement('label');
      lab.className = 'panneau-cfg-item';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = !!e.actifs[c.id];
      cb.addEventListener('change', function () { basculer(c.id, cb.checked); });
      const sp = document.createElement('span');
      sp.textContent = c.nom;
      lab.appendChild(cb);
      lab.appendChild(sp);
      conteneur.appendChild(lab);
    });

    // Bloc de réglages Grok Bot dans la roue crantée (style noir et blanc existant)
    const bloc = document.createElement('div');
    bloc.style.cssText = 'margin:6px 0 8px 0; padding:8px; border:1px solid #2f3336; border-radius:8px; background:#0f1115; display:flex; flex-direction:column; gap:7px;';
    bloc.addEventListener('click', function (ev) { ev.stopPropagation(); });

    const titre = document.createElement('div');
    titre.textContent = 'Réglages Grok Bot';
    titre.style.cssText = 'font-size:11px; font-weight:700; color:#ffffff; letter-spacing:0.2px;';
    bloc.appendChild(titre);

    // 1. Ouvrir Grok Bot dans : Appli PC / Web
    const labMode = document.createElement('label');
    labMode.style.cssText = 'display:flex; flex-direction:column; gap:3px; font-size:11px; color:#d4d4d8;';
    const txtMode = document.createElement('span');
    txtMode.textContent = 'Ouvrir Grok Bot dans :';
    const selMode = document.createElement('select');
    selMode.className = 'gia-input';
    selMode.style.cssText = 'width:100%; font-size:11.5px; padding:4px 7px;';
    [
      { v: 'app', t: 'Appli PC (grokbot://)' },
      { v: 'web', t: 'Web (repli navigateur)' }
    ].forEach(function (opt) {
      const o = document.createElement('option');
      o.value = opt.v;
      o.textContent = opt.t;
      selMode.appendChild(o);
    });
    selMode.value = modeOuverture();
    selMode.addEventListener('change', function () {
      definirModeOuverture(selMode.value);
      msgRoue.textContent = selMode.value === 'web'
        ? 'Mode enregistré : ouverture sur le web.'
        : 'Mode enregistré : ouverture dans l’appli PC.';
    });
    labMode.appendChild(txtMode);
    labMode.appendChild(selMode);
    bloc.appendChild(labMode);

    // 2. Adresse web de repli
    const labUrl = document.createElement('div');
    labUrl.style.cssText = 'display:flex; flex-direction:column; gap:3px; font-size:11px; color:#d4d4d8;';
    const txtUrl = document.createElement('span');
    txtUrl.textContent = 'Adresse web de repli (https://)';
    const ligUrl = document.createElement('div');
    ligUrl.style.cssText = 'display:flex; gap:4px; align-items:center;';
    const inpUrl = document.createElement('input');
    inpUrl.type = 'text';
    inpUrl.className = 'gia-input';
    inpUrl.placeholder = URL_GROK_WEB;
    inpUrl.value = String(lire(CLE_URL_WEB, '') || '');
    inpUrl.style.cssText = 'flex:1; min-width:0; font-size:11px; padding:4px 6px;';
    const btnUrl = document.createElement('button');
    btnUrl.type = 'button';
    btnUrl.className = 'panneau-cfg-reset';
    btnUrl.textContent = 'OK';
    btnUrl.style.cssText = 'flex-shrink:0; padding:4px 7px; font-size:11px;';
    btnUrl.addEventListener('click', function () {
      const res = definirUrlWebRepli(inpUrl.value);
      if (!res.ok) {
        msgRoue.textContent = res.erreur;
        return;
      }
      inpUrl.value = res.reinitialise ? '' : res.url;
      msgRoue.textContent = res.reinitialise
        ? 'Adresse réinitialisée : ' + URL_GROK_WEB
        : 'Adresse web enregistrée.';
    });
    ligUrl.appendChild(inpUrl);
    ligUrl.appendChild(btnUrl);
    labUrl.appendChild(txtUrl);
    labUrl.appendChild(ligUrl);
    bloc.appendChild(labUrl);

    // 3. Ajouter un bot
    const labBot = document.createElement('div');
    labBot.style.cssText = 'display:flex; flex-direction:column; gap:3px; font-size:11px; color:#d4d4d8;';
    const txtBot = document.createElement('span');
    txtBot.textContent = 'Ajouter un bot';
    const inpNom = document.createElement('input');
    inpNom.type = 'text';
    inpNom.className = 'gia-input';
    inpNom.placeholder = 'Nom du bot (ex. Optimus)';
    inpNom.style.cssText = 'width:100%; font-size:11px; padding:4px 6px; box-sizing:border-box;';
    const ligId = document.createElement('div');
    ligId.style.cssText = 'display:flex; gap:4px; align-items:center;';
    const inpId = document.createElement('input');
    inpId.type = 'text';
    inpId.className = 'gia-input';
    inpId.placeholder = 'ID ou lien de partage';
    inpId.style.cssText = 'flex:1; min-width:0; font-size:11px; padding:4px 6px;';
    const btnAdd = document.createElement('button');
    btnAdd.type = 'button';
    btnAdd.className = 'panneau-cfg-reset';
    btnAdd.textContent = 'Ajouter';
    btnAdd.style.cssText = 'flex-shrink:0; padding:4px 7px; font-size:11px;';
    btnAdd.addEventListener('click', function () {
      const res = ajouterBot(inpNom.value, inpId.value);
      if (!res.ok) {
        msgRoue.textContent = res.erreur;
        return;
      }
      inpNom.value = '';
      inpId.value = '';
      msgRoue.textContent = 'Bot « ' + res.bot.nom + ' » enregistré.';
    });
    ligId.appendChild(inpId);
    ligId.appendChild(btnAdd);
    labBot.appendChild(txtBot);
    labBot.appendChild(inpNom);
    labBot.appendChild(ligId);
    bloc.appendChild(labBot);

    const msgRoue = document.createElement('div');
    msgRoue.className = 'doux petit';
    msgRoue.style.cssText = 'font-size:10.5px; color:#a3a3a3; min-height:13px;';
    bloc.appendChild(msgRoue);

    conteneur.appendChild(bloc);
  }

  window.nmCartesIA = { etat: etat, appliquer: appliquer, basculer: basculer, toutAfficher: toutAfficher, lignesRoue: lignesRoue };

  // ---------- Grok Bot ----------
  function botChoisi() {
    const s = $('grokbot-mini-bot');
    const liste = botsFusionnes();
    const defaut = (liste.some(function (b) { return b.nom === botDefautFichier; }) ? botDefautFichier : liste[0].nom);
    const val = (s && s.value) || lire(CLE_BOT, defaut);
    return val || 'Optimus';
  }

  function idDuBot(nom) {
    const nomCible = String(nom || botChoisi() || '').trim();
    if (!nomCible) return '';
    // 1. Saisie manuelle dans nm_grokbot_ids_v1 toujours prioritaire
    const m = lire(CLE_IDS, {}) || {};
    const manuel = nettoyerIdBot(m[nomCible] || '');
    if (manuel) return manuel;
    // 2. Liste fusionnée (liste perso localStorage prioritaire sur grokbot-bots.json)
    const trouve = botsFusionnes().find(function (b) { return b.nom === nomCible; });
    return (trouve && trouve.id) ? trouve.id : '';
  }

  function ajouterBot(nom, id) {
    const nomPropre = String(nom || '').trim();
    if (!nomPropre) {
      return { ok: false, erreur: 'Indiquez un nom de bot.' };
    }
    const idPropre = nettoyerIdBot(id || '');
    if (!idPropre) {
      return { ok: false, erreur: 'Indiquez l’ID du bot (fin du lien Partager -> Copier le lien).' };
    }
    const perso = lireListePerso();
    const idx = perso.findIndex(function (b) { return b.nom.toLowerCase() === nomPropre.toLowerCase(); });
    const entree = { nom: nomPropre, id: idPropre };
    if (idx >= 0) {
      perso[idx] = entree;
    } else {
      perso.push(entree);
    }
    ecrire(CLE_LISTE_PERSO, perso);
    // Si un ancien override manuel existait dans nm_grokbot_ids_v1 pour ce nom, on le retire pour éviter qu'il masque le nouvel ID
    const m = lire(CLE_IDS, {}) || {};
    if (m[nomPropre]) {
      delete m[nomPropre];
      ecrire(CLE_IDS, m);
    }
    ecrire(CLE_BOT, nomPropre);
    notifierMajBots();
    return { ok: true, bot: entree };
  }

  function lienProfond(texte) {
    const nom = botChoisi();
    const id = idDuBot(nom);
    const msg = String(texte || '').trim().slice(0, MAX_TEXTE_APP);
    // Lien profond documenté :
    // - avec texte et id : grokbot://app/v1/prompt?id=<id>&text=<texte encodé>
    // - sans texte et avec id : grokbot://app/v1/agent?id=<id>
    // - sans id et avec texte : grokbot://app/v1/prompt?text=<texte encodé> (bot principal)
    // - sans id et sans texte : vide (repli web géré par ouvrirBot)
    if (id && msg) {
      return 'grokbot://app/v1/prompt?id=' + encodeURIComponent(id) + '&text=' + encodeURIComponent(msg);
    }
    if (id) {
      return 'grokbot://app/v1/agent?id=' + encodeURIComponent(id);
    }
    if (msg) {
      return 'grokbot://app/v1/prompt?text=' + encodeURIComponent(msg);
    }
    return '';
  }

  function toast(msg) {
    const t = $('grokbot-statut');
    if (t) t.textContent = msg;
  }

  function afficherStatutCarte(msg, opts) {
    const el = $('grokbot-statut-carte');
    if (!el) return;
    el.hidden = !msg;
    el.textContent = '';
    if (!msg) return;
    const sp = document.createElement('span');
    sp.textContent = msg;
    el.appendChild(sp);
    if (opts && opts.repliWeb) {
      el.appendChild(document.createTextNode(' '));
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = 'Rien ne s’est ouvert ? Ouvrir sur le web';
      btn.style.cssText = 'background:none; border:none; padding:0; margin:0; color:#ffffff; text-decoration:underline; cursor:pointer; font-size:11px; font-family:inherit;';
      btn.addEventListener('click', function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        ouvrirGrokWeb(opts.texte || '');
      });
      el.appendChild(btn);
    }
  }

  function urlGrokWeb(texte) {
    const base = urlWebRepli();
    const msg = (texte || '').trim();
    if (!msg) return base;
    const sep = base.indexOf('?') >= 0 ? '&' : '?';
    return base + sep + 'q=' + encodeURIComponent(msg.slice(0, 1500));
  }

  function toastVisible(msg) {
    toast(msg);
    try { if (typeof afficherToastVocal === 'function') afficherToastVocal(msg); } catch (_) {}
  }

  function ouvrirOnglet(url) {
    return new Promise(function (resolve) {
      try {
        if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.create) {
          chrome.tabs.create({ url: url, active: true }, function () {
            const err = (typeof chrome.runtime !== 'undefined' && chrome.runtime.lastError);
            resolve(!err);
          });
          return;
        }
      } catch (_) {}
      try {
        const w = window.open(url, '_blank', 'noopener');
        resolve(!!w);
      } catch (e) { resolve(false); }
    });
  }

  async function copierPressePapiers(texte) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(texte);
        return true;
      }
    } catch (_) {}
    try {
      const ta = document.createElement('textarea');
      ta.value = texte;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;left:-9999px;top:0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return !!ok;
    } catch (_) { return false; }
  }

  async function ouvrirGrokWeb(texte) {
    const base = urlWebRepli();
    const hote = hoteUrl(base);
    const msg = (texte || '').trim();
    const tropLong = !!msg && (urlGrokWeb(msg).length > 1800);
    const url = tropLong ? base : urlGrokWeb(msg);
    if (msg && tropLong) {
      const copie = await copierPressePapiers(msg);
      const ok = await ouvrirOnglet(url);
      const etatMsg = copie
        ? 'Texte trop long : copié, collez-le sur le web (' + hote + ').'
        : (ok ? 'Texte trop long. Ouvert sur le web (' + hote + '), collez-le vous-même.' : 'Impossible d’ouvrir l’onglet web (' + hote + ').');
      afficherStatutCarte(etatMsg, { repliWeb: false });
      toastVisible(etatMsg);
      return;
    }
    const ok = await ouvrirOnglet(url);
    if (!ok && msg) {
      const copie = await copierPressePapiers(msg);
      const etatMsg = copie
        ? 'Impossible d’ouvrir l’onglet. Texte copié dans le presse-papiers.'
        : 'Impossible d’ouvrir l’onglet web (' + hote + ').';
      afficherStatutCarte(etatMsg, { repliWeb: false });
      toastVisible(etatMsg);
      return;
    }
    const etatMsg = msg
      ? 'Ouvert sur le web (' + hote + '), texte pré-rempli.'
      : 'Ouvert sur le web (' + hote + ').';
    afficherStatutCarte(etatMsg, { repliWeb: false });
    toastVisible(etatMsg);
  }
  window.ouvrirGrokWeb = ouvrirGrokWeb;

  function declencherLienApp(href) {
    if (!href) return false;
    const a = document.createElement('a');
    a.href = href;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { a.remove(); }, 500);
    return true;
  }

  function lancerApp(texte) {
    const nom = botChoisi();
    const id = idDuBot(nom);
    const msg = String(texte || '').trim();
    const href = lienProfond(msg);
    if (!href) {
      ouvrirGrokWeb(msg);
      return;
    }
    declencherLienApp(href);
    const etatMsg = id
      ? (msg ? 'Ouvert dans l’appli, ' + nom + ' (texte pré-rempli, à envoyer vous-même).' : 'Ouvert dans l’appli, ' + nom + '.')
      : 'Ouvert dans l’appli, bot principal (texte pré-rempli, à envoyer vous-même).';
    afficherStatutCarte(etatMsg, { repliWeb: true, texte: msg });
    toastVisible(etatMsg);
  }

  // Ouvre le bot choisi selon le réglage (appli PC ou web). Jamais d'envoi automatique.
  async function ouvrirBot(texte) {
    const msg = String(texte || '').trim();
    const mode = modeOuverture();
    if (mode === 'web') {
      await ouvrirGrokWeb(msg);
      return;
    }
    const nom = botChoisi();
    const id = idDuBot(nom);

    // Texte > 1000 caractères en mode app : copier dans le presse-papiers et ouvrir le bot sans texte
    if (msg.length > MAX_TEXTE_APP) {
      const copie = await copierPressePapiers(msg);
      if (id) {
        declencherLienApp('grokbot://app/v1/agent?id=' + encodeURIComponent(id));
        const etatMsg = copie
          ? 'Texte trop long : copié, collez-le dans ' + nom + '.'
          : 'Texte trop long : ouvert dans ' + nom + ', collez-le vous-même.';
        afficherStatutCarte(etatMsg, { repliWeb: true, texte: msg });
        toastVisible(etatMsg);
      } else {
        const base = urlWebRepli();
        const hote = hoteUrl(base);
        await ouvrirOnglet(base);
        const etatMsg = copie
          ? 'Texte trop long : copié, collez-le sur le web (' + hote + ').'
          : 'Texte trop long : ouvert sur le web (' + hote + ').';
        afficherStatutCarte(etatMsg, { repliWeb: false });
        toastVisible(etatMsg);
      }
      return;
    }

    // Sans ID et sans texte : repli web
    if (!id && !msg) {
      await ouvrirGrokWeb('');
      return;
    }

    const href = lienProfond(msg);
    declencherLienApp(href);
    let etatMsg;
    if (id && msg) {
      etatMsg = 'Ouvert dans l’appli, ' + nom + ' (texte pré-rempli, à envoyer vous-même).';
    } else if (id) {
      etatMsg = 'Ouvert dans l’appli, ' + nom + '.';
    } else {
      etatMsg = 'Ouvert dans l’appli, bot principal (texte pré-rempli, à envoyer vous-même).';
    }
    afficherStatutCarte(etatMsg, { repliWeb: true, texte: msg });
    toastVisible(etatMsg);
  }

  function afficherVue() {
    if (!GROK_EMBED) { ouvrirBot(''); return; }
    if (typeof window.vue === 'function') window.vue('grokbot', null);
    rafraichirVue();
  }

  function remplirMenuBots() {
    const sel = $('grokbot-mini-bot');
    if (!sel) return;
    const liste = botsFusionnes();
    const valeurAvant = sel.value;
    sel.innerHTML = '';
    liste.forEach(function (b) {
      const o = document.createElement('option');
      o.value = b.nom;
      o.textContent = b.libelle || b.nom;
      sel.appendChild(o);
    });
    const mem = lire(CLE_BOT, '');
    const noms = liste.map(function (b) { return b.nom; });
    if (mem && noms.indexOf(mem) >= 0) {
      sel.value = mem;
    } else if (valeurAvant && noms.indexOf(valeurAvant) >= 0) {
      sel.value = valeurAvant;
    } else if (noms.indexOf(botDefautFichier) >= 0) {
      sel.value = botDefautFichier;
    } else if (liste.length) {
      sel.value = liste[0].nom;
    }
  }

  function rafraichirVue() {
    const url = lire(CLE_URL, '');
    const f = $('iframe-grokbot');
    const info = $('grokbot-info');
    const champUrl = $('grokbot-url');
    const nom = botChoisi();
    if ($('grokbot-id')) $('grokbot-id').value = idDuBot(nom);
    if ($('grokbot-id-nom')) $('grokbot-id-nom').textContent = nom;
    if (champUrl && document.activeElement !== champUrl) champUrl.value = url;
    document.documentElement.toggleAttribute('data-grok-embed', !!GROK_EMBED);
    // Encapsulage masqué (GROK_EMBED=false) : on n'alimente plus le cadre, mais le code reste là.
    if (!GROK_EMBED) {
      if (f) {
        f.hidden = true;
        f.style.display = 'none';
        if (f.getAttribute('src') && f.getAttribute('src') !== 'about:blank') f.src = 'about:blank';
        f.dataset.src = '';
      }
      if (info) info.style.display = '';
      if ($('lien-grokbot-externe')) {
        $('lien-grokbot-externe').href = (modeOuverture() === 'web') ? urlWebRepli() : (lienProfond('') || urlWebRepli());
      }
      if ($('grokbot-pastille')) {
        $('grokbot-pastille').textContent = (modeOuverture() === 'web') ? ('web · ' + hoteUrl(urlWebRepli())) : 'appli PC (grokbot://)';
      }
      const conv = $('btn-grokbot-conv');
      if (conv) conv.hidden = true;
      return;
    }
    if (f) {
      if (url && /^https:\/\//i.test(url)) {
        if (f.dataset.src !== url) { f.dataset.src = url; f.src = url; }
        f.hidden = false;
        f.style.display = '';
        if (info) info.style.display = 'none';
        if ($('lien-grokbot-externe')) $('lien-grokbot-externe').href = url;
        if ($('grokbot-pastille')) $('grokbot-pastille').textContent = 'page web intégrée';
      } else {
        f.style.display = 'none';
        if (info) info.style.display = '';
        if ($('lien-grokbot-externe')) $('lien-grokbot-externe').href = lienProfond('') || urlWebRepli();
        if ($('grokbot-pastille')) $('grokbot-pastille').textContent = 'application Grok Bot';
      }
    }
  }

  async function ongletActifUrl() {
    let url = '';
    try {
      if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.query) {
        const onglets = await chrome.tabs.query({});
        const externes = (onglets || []).filter(function (t) { return t && t.url && /^https?:\/\//i.test(t.url); });
        externes.sort(function (a, b) { return (b.lastAccessed || 0) - (a.lastAccessed || 0); });
        if (externes[0]) url = externes[0].url;
      }
    } catch (_) {}
    return url;
  }

  // Clic explicite uniquement : prépare « Résume cette page » dans le bot choisi (non envoyé).
  async function envoyerPage() {
    const url = await ongletActifUrl();
    if (!url) {
      afficherStatutCarte('Aucun onglet web détecté.', { repliWeb: false });
      toastVisible('Aucun onglet web détecté.');
      if (GROK_EMBED) afficherVue();
      return;
    }
    const prompt = 'Résume en français en 5 points clés cette page web : ' + url;
    if (!GROK_EMBED) { await ouvrirBot(prompt); return; }
    afficherVue();
    await ouvrirBot(prompt);
  }

  // API publique pour l'assistant et les autres modules
  window.nmGrokBot = {
    bots: function () { return botsFusionnes().map(function (b) { return Object.assign({}, b); }); },
    idDuBot: idDuBot,
    ajouterBot: ajouterBot,
    ouvrir: ouvrirBot,
    tester: function () { return ouvrirBot('Test du navigateur maison'); },
    mode: modeOuverture,
    definirMode: definirModeOuverture,
    urlWeb: urlWebRepli,
    definirUrlWeb: definirUrlWebRepli,
    botChoisi: botChoisi
  };

  function init() {
    const sel = $('grokbot-mini-bot');
    if (sel) {
      remplirMenuBots();
      sel.addEventListener('change', function () { ecrire(CLE_BOT, sel.value); rafraichirVue(); });
    }
    const form = $('form-grokbot-mini');
    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        const inp = $('grokbot-mini-input');
        const q = inp ? inp.value.trim() : '';
        if (!GROK_EMBED) {
          ouvrirBot(q);
          if (inp && q) inp.value = '';
          return;
        }
        afficherVue();
        if (q) { ouvrirBot(q); if (inp) inp.value = ''; }
      });
    }
    if ($('btn-grokbot-ouvrir-vue')) $('btn-grokbot-ouvrir-vue').addEventListener('click', afficherVue);
    if ($('btn-grokbot-mini-joindre-page')) $('btn-grokbot-mini-joindre-page').addEventListener('click', envoyerPage);
    if ($('btn-grokbot-onglet')) $('btn-grokbot-onglet').addEventListener('click', envoyerPage);
    if ($('btn-grokbot-accueil')) $('btn-grokbot-accueil').addEventListener('click', function () { ouvrirBot(''); });
    if ($('btn-grokbot-ouvrir-app')) $('btn-grokbot-ouvrir-app').addEventListener('click', function () { lancerApp(''); });
    if ($('btn-grokbot-recharger')) $('btn-grokbot-recharger').addEventListener('click', function () {
      const f = $('iframe-grokbot');
      if (f && f.style.display !== 'none' && f.src) f.src = f.src; else rafraichirVue();
    });
    if ($('lien-grokbot-externe')) $('lien-grokbot-externe').addEventListener('click', function (e) {
      if (!GROK_EMBED) { e.preventDefault(); ouvrirBot(''); return; }
      const url = lire(CLE_URL, '');
      if (!url) { e.preventDefault(); ouvrirBot(''); }
    });
    if ($('btn-grokbot-url-ok')) $('btn-grokbot-url-ok').addEventListener('click', function () {
      const v = ($('grokbot-url').value || '').trim();
      if (v && !/^https:\/\//i.test(v)) { toast('Adresse refusée : https:// requis.'); return; }
      ecrire(CLE_URL, v);
      const f = $('iframe-grokbot'); if (f) f.dataset.src = '';
      rafraichirVue();
      toast(v ? 'Adresse enregistrée.' : 'Adresse effacée (retour au lien vers l’application).');
    });
    if ($('btn-grokbot-id-ok')) $('btn-grokbot-id-ok').addEventListener('click', function () {
      const nom = botChoisi();
      const m = lire(CLE_IDS, {}) || {};
      const v = nettoyerIdBot($('grokbot-id').value || '');
      if (v) m[nom] = v; else delete m[nom];
      ecrire(CLE_IDS, m);
      rafraichirVue();
      toast(v ? 'ID personnel enregistré pour « ' + nom + ' » (prioritaire).' : 'ID personnel effacé : retour à l’ID de la liste pour « ' + nom + ' ».');
    });
    const carte = $('boite-grokbot');
    if (carte && !carte.dataset.nmOngletLie) {
      carte.dataset.nmOngletLie = '1';
      carte.addEventListener('click', function (e) {
        if (GROK_EMBED) return;
        if (e.target.closest('input, select, textarea, button, a, label, option')) return;
        ouvrirBot('');
      });
    }
    appliquer();
    rafraichirVue();
    chargerBotsFichier();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  // ---------- Hauteur des vues encapsulées (Google Mode IA + Grok Bot) ----------
  // La carte de la vue occupe 100vh moins la barre du haut : on mesure cette barre (elle change en mode « zone haute réduite »).
  function synchroHauteurBarreHaut() {
    const b = document.querySelector('.centre > .barre-haut') || document.querySelector('.barre-haut');
    const h = b ? Math.round(b.getBoundingClientRect().height) : 38;
    if (h > 0) document.documentElement.style.setProperty('--nm-barre-haut', h + 'px');
  }
  function initHauteurBarreHaut() {
    synchroHauteurBarreHaut();
    window.addEventListener('resize', synchroHauteurBarreHaut);
    const b = document.querySelector('.barre-haut');
    if (b && typeof ResizeObserver === 'function') new ResizeObserver(synchroHauteurBarreHaut).observe(b);
    if (b && typeof MutationObserver === 'function') {
      const c = b.closest('.centre');
      if (c) new MutationObserver(synchroHauteurBarreHaut).observe(c, { attributes: true, attributeFilter: ['class'] });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initHauteurBarreHaut);
  else initHauteurBarreHaut();
})();
