// Navigateur maison - page Nouvel onglet (lot 4)
// Rien n'est envoyé nulle part : recherche vers le moteur choisi, raccourcis et favoris locaux.
// Le service local (127.0.0.1:9223) n'est appelé que sur ton clic (Tor) ou pour lire un état,
// avec un jeton de session limité à quelques routes, remis par le service (chrome.storage.session).
'use strict';

const SERVICE = 'http://127.0.0.1:9223';
const ID_BLOQUEUR = 'icdfijledahonalegcgbkdnbebakmjmc';
const PAYS_TOR = [['auto', 'Automatique'], ['fr', 'France'], ['ch', 'Suisse'], ['de', 'Allemagne'], ['nl', 'Pays-Bas'], ['be', 'Belgique'],
  ['gb', 'Royaume-Uni'], ['se', 'Suède'], ['ca', 'Canada'], ['us', 'États-Unis'], ['jp', 'Japon']];
function nomPays(cc) { const p = PAYS_TOR.find(function (x) { return x[0] === (cc || '').toLowerCase(); }); return p ? p[1] : (cc || '').toUpperCase(); }
const MOTEURS = {
  duckduckgo: { nom: 'DuckDuckGo', url: 'https://duckduckgo.com/?q=' },
  qwant: { nom: 'Qwant', url: 'https://www.qwant.com/?q=' },
  startpage: { nom: 'Startpage', url: 'https://www.startpage.com/do/search?q=' },
  brave: { nom: 'Brave Search', url: 'https://search.brave.com/search?q=' },
  ecosia: { nom: 'Ecosia', url: 'https://www.ecosia.org/search?q=' },
  google: { nom: 'Google', url: 'https://www.google.com/search?q=' },
  bing: { nom: 'Bing', url: 'https://www.bing.com/search?q=' }
};
const NM_PERSO = (window.NM_PERSO && typeof window.NM_PERSO === 'object') ? window.NM_PERSO : {};
const NM_SERVICES_URLS = Object.assign({}, (NM_PERSO.services && typeof NM_PERSO.services === 'object') ? NM_PERSO.services : {});
window.nmUrlService = function (nom, defaut) {
  const v = NM_SERVICES_URLS[nom];
  if (typeof v === 'string' && v.trim()) return v.trim().replace(/\/+$/, '');
  return (defaut || '').trim().replace(/\/+$/, '');
};
function appliquerUrlServiceDom(nom, url) {
  const u = (url || '').trim();
  if (u) NM_SERVICES_URLS[nom] = u.replace(/\/+$/, '');
  const uAct = window.nmUrlService(nom, '');
  document.querySelectorAll('[data-perso-service="' + nom + '"]').forEach(function (el) {
    if (el.tagName === 'A') {
      if (uAct) {
        el.href = uAct;
        el.hidden = false;
      } else {
        el.removeAttribute('href');
        el.hidden = true;
      }
    } else if (el.hasAttribute('data-ouvrir-ici')) {
      el.setAttribute('data-ouvrir-ici', uAct);
      el.hidden = !uAct;
    }
  });
  document.querySelectorAll('[data-perso-service-input="' + nom + '"]').forEach(function (inp) {
    if (uAct && !inp.value && document.activeElement !== inp) inp.value = uAct;
  });
}
function appliquerPersoLocalDom() {
  if (NM_PERSO.prenom && $('nom-utilisateur') && $('nom-utilisateur').textContent === 'Utilisateur') {
    $('nom-utilisateur').textContent = NM_PERSO.prenom;
  }
  if (NM_PERSO.initiale && $('avatar') && $('avatar').textContent === 'U') {
    $('avatar').textContent = NM_PERSO.initiale;
  }
  if (NM_PERSO.ville_fond_ia) {
    document.querySelectorAll('[data-perso-ville-prompt]').forEach(function (b) {
      b.setAttribute('data-prompt', b.getAttribute('data-perso-ville-prompt').replace('{VILLE}', NM_PERSO.ville_fond_ia));
    });
  }
  if (NM_PERSO.url_1password) {
    if ($('lien-sp1p-ouvrir')) $('lien-sp1p-ouvrir').href = NM_PERSO.url_1password;
    if ($('sp1p-url')) $('sp1p-url').value = NM_PERSO.url_1password;
  }
  if (NM_PERSO.xai_url_studio) {
    if ($('sxv-lien-studio')) $('sxv-lien-studio').href = NM_PERSO.xai_url_studio;
    if ($('sxv-url')) $('sxv-url').value = NM_PERSO.xai_url_studio;
  }
  if (Array.isArray(NM_PERSO.xai_voix_liste) && NM_PERSO.xai_voix_liste.length) {
    const peuplerGrp = function (idGrp, enPremier) {
      const grp = $(idGrp);
      if (!grp) return;
      grp.innerHTML = '';
      const liste = NM_PERSO.xai_voix_liste.slice();
      if (enPremier) {
        liste.sort(function (a, b) { return (a.nom === enPremier ? -1 : (b.nom === enPremier ? 1 : 0)); });
      }
      liste.forEach(function (v) {
        if (!v || !v.nom) return;
        const o = document.createElement('option');
        o.value = v.nom;
        o.textContent = v.langue ? (v.nom + ' (' + v.langue + ')') : v.nom;
        grp.appendChild(o);
      });
      grp.hidden = !grp.children.length;
    };
    peuplerGrp('sxv-voix-fr-xai', NM_PERSO.xai_voix_fr || '');
    peuplerGrp('sxv-voix-en-xai', NM_PERSO.xai_voix_en || '');
    if ($('sxv-voix-fr') && NM_PERSO.xai_voix_fr) $('sxv-voix-fr').value = NM_PERSO.xai_voix_fr;
    if ($('sxv-voix-en') && NM_PERSO.xai_voix_en) $('sxv-voix-en').value = NM_PERSO.xai_voix_en;
  }
  if (NM_PERSO.freebox_ipv4_defaut && $('fb-ultra-ipv4') && $('fb-ultra-ipv4').textContent === '--') {
    $('fb-ultra-ipv4').textContent = NM_PERSO.freebox_ipv4_defaut;
  }
  if (NM_PERSO.ip_serveur_local && $('fb-vms-liste')) {
    const vmsEl = $('fb-vms-liste');
    if (!vmsEl.querySelector('.fb-carte-vm')) {
      vmsEl.innerHTML = '<div class="fb-carte-vm actif"><span class="fb-led-dot vert"></span><strong>PLEX</strong><span class="fb-badge-online">ONLINE</span><span class="fb-ip-mono">' + String(NM_PERSO.ip_serveur_local).replace(/</g, '&lt;') + '</span></div>';
    }
  }
  ['qbittorrent', 'plex', 'plex_web', 'overseerr', 'tautulli', 'radarr', 'sonarr', 'lidarr', 'readarr', 'prowlarr', 'libreseerr'].forEach(function (nom) {
    appliquerUrlServiceDom(nom, NM_SERVICES_URLS[nom] || '');
  });
}

const DEFAUT = { moteur: 'duckduckgo', tuiles: null, nom: NM_PERSO.prenom || 'Utilisateur', machine: 'Navigateur maison', bandeauMoteurFait: false,
  colonnes: { gauche: false, droite: false } };

let reglages = Object.assign({}, DEFAUT);
const $ = function (id) { return document.getElementById(id); };

function sauver() { return chrome.storage.local.set({ accueil: reglages }); }

// ------------------------------------------------------------------ colonnes repliables
function appliquerColonnes() {
  document.documentElement.classList.toggle('sans-gauche', !!reglages.colonnes.gauche);
  document.documentElement.classList.toggle('sans-droite', !!reglages.colonnes.droite);
  const btnG = $('replier-gauche');
  if (btnG) {
    btnG.classList.toggle('replie', !!reglages.colonnes.gauche);
    btnG.title = reglages.colonnes.gauche ? 'Afficher le menu latéral (touche [ )' : 'Replier le menu latéral (touche [ )';
  }
  const btnD = $('replier-droite');
  if (btnD) {
    btnD.classList.toggle('replie', !!reglages.colonnes.droite);
    btnD.title = reglages.colonnes.droite ? 'Afficher le volet latéral (touche ] )' : 'Replier le volet latéral (touche ] )';
  }
  try { localStorage.setItem('colonnes', JSON.stringify(reglages.colonnes)); } catch (e) { /* */ }
  setTimeout(function () {
    try { window.dispatchEvent(new Event('resize')); } catch (_) {}
  }, 180);
}
function basculer(cote) {
  reglages.colonnes[cote] = !reglages.colonnes[cote];
  appliquerColonnes();
  sauver();
}

function initAccordeons() {
  document.querySelectorAll('.fb-accordeon').forEach(function (acc) {
    const titre = acc.querySelector('.fb-accordeon-titre');
    if (!titre) return;
    const id = acc.id;
    let replie = false;
    try {
      const etats = JSON.parse(localStorage.getItem('accordeons') || '{}');
      replie = !!etats[id];
    } catch (e) {}
    if (replie) acc.classList.add('replie');

    titre.addEventListener('click', function () {
      acc.classList.toggle('replie');
      try {
        const etats = JSON.parse(localStorage.getItem('accordeons') || '{}');
        etats[id] = acc.classList.contains('replie');
        localStorage.setItem('accordeons', JSON.stringify(etats));
      } catch (e) {}
    });
  });

  const enteteAppairage = $('fb-appairage-en-tete');
  if (enteteAppairage) {
    enteteAppairage.addEventListener('click', function (e) {
      if (e.target && (e.target.id === 'btn-vue-associer-fb' || e.target.closest('#btn-vue-associer-fb'))) return;
      const details = $('fb-appairage-details');
      const fleche = $('fb-appairage-fleche');
      if (details) {
        details.hidden = !details.hidden;
        details.dataset.manuel = '1';
        if (fleche) fleche.textContent = details.hidden ? '▶' : '▼';
      }
    });
  }
}

// ------------------------------------------------------------------ recherche
function remplirMoteurs(select) {
  select.textContent = '';
  Object.keys(MOTEURS).forEach(function (k) {
    const o = document.createElement('option');
    o.value = k; o.textContent = MOTEURS[k].nom;
    select.appendChild(o);
  });
  select.value = reglages.moteur in MOTEURS ? reglages.moteur : 'duckduckgo';
}
function versAdresse(texte) {
  const t = texte.trim();
  if (/^https?:\/\//i.test(t)) { return t; }
  if (/^[\w-]+(\.[\w-]+)+(:\d+)?(\/\S*)?$/.test(t) && !/\s/.test(t)) { return 'https://' + t; }
  return null;
}
function rechercher(ev) {
  ev.preventDefault();
  const t = $('q').value.trim();
  if (!t) { return; }
  const adresse = versAdresse(t);
  location.href = adresse || (MOTEURS[reglages.moteur] || MOTEURS.duckduckgo).url + encodeURIComponent(t);
}

// ------------------------------------------------------------------ raccourcis style Bonjourr (dossiers + fond + IA)
function favicon(url) {
  return chrome.runtime.getURL('/_favicon/?pageUrl=' + encodeURIComponent(url) + '&size=128');
}
function lienSur(url) { return /^https?:\/\//i.test(url || ''); }

let raccourcisBonjourr = null;
let dossierOuvertId = null;
let fondConfigActuelle = {
  type: 'fichier',
  fichier: 'defaut-optimus.jpg',
  url: '',
  couleur: '#101828',
  flou: 2,
  luminosite: 62,
  opacite_voile: 32
};
let fondGalerieActuelle = [];
let fondClesIaEtat = { gemini: false, xai: false };
let fondDebounceTimer = null;

function couleurMonogramme(texte) {
  const palette = ['#2563eb', '#7c3aed', '#db2777', '#ea580c', '#059669', '#0891b2', '#4f46e5', '#b91c1c'];
  let h = 0;
  const s = String(texte || 'A');
  for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
  return palette[Math.abs(h) % palette.length];
}

function extraireDomaineUrl(url) {
  try {
    return new URL(url).hostname || '';
  } catch (_) {
    return '';
  }
}

function creerImageIconeLien(item, petite) {
  const img = document.createElement('img');
  const urlSite = item.url || '';
  const host = extraireDomaineUrl(urlSite);
  const iconeCustom = item.icone || '';
  const sources = [];
  if (iconeCustom) sources.push(iconeCustom);
  if (host && !/^(localhost|127\.|192\.168\.|10\.)/.test(host)) {
    sources.push('https://www.google.com/s2/favicons?sz=128&domain=' + encodeURIComponent(host));
    sources.push('https://icons.duckduckgo.com/ip3/' + encodeURIComponent(host) + '.ico');
  }
  if (urlSite) sources.push(favicon(urlSite));

  let etape = 0;
  img.alt = '';
  img.draggable = false;
  img.loading = 'lazy';

  const remplacerParMonogramme = () => {
    const parent = img.parentElement;
    if (!parent) return;
    const mono = document.createElement('span');
    mono.className = petite ? 'mini-mono' : 'monogramme';
    mono.style.background = couleurMonogramme(item.nom || host || urlSite);
    mono.textContent = ((item.nom || host || urlSite || '?').trim()[0] || '?').toUpperCase();
    img.replaceWith(mono);
  };

  const essayerSuivant = () => {
    etape++;
    if (etape < sources.length) {
      img.src = sources[etape];
    } else {
      remplacerParMonogramme();
    }
  };

  img.addEventListener('error', essayerSuivant);
  img.addEventListener('load', function () {
    // Si Google S2 renvoie le globe générique 16x16, passer à la source suivante
    if (sources[etape] && sources[etape].includes('google.com/s2/favicons') && img.naturalWidth <= 16 && img.naturalHeight <= 16) {
      essayerSuivant();
    }
  });

  if (sources.length) {
    img.src = sources[0];
  } else {
    setTimeout(remplacerParMonogramme, 0);
  }
  return img;
}

async function tuilesActuelles() {
  if (Array.isArray(raccourcisBonjourr) && raccourcisBonjourr.length > 0) {
    return raccourcisBonjourr;
  }
  try {
    const brut = localStorage.getItem('nm_raccourcis_bj_cache');
    if (brut) {
      const parsed = JSON.parse(brut);
      if (Array.isArray(parsed) && parsed.length > 0) {
        raccourcisBonjourr = parsed;
        return raccourcisBonjourr;
      }
    }
  } catch (_) {}

  let liste = [];
  if (Array.isArray(reglages.tuiles)) {
    liste = reglages.tuiles;
  } else {
    try {
      const top = await chrome.topSites.get();
      liste = top.filter(function (s) { return lienSur(s.url); }).slice(0, 8).map(function (s) { return { nom: s.title || s.url, url: s.url }; });
    } catch (e) { liste = []; }
  }
  return liste.map(function (s, idx) {
    if (s.type === 'dossier') return s;
    let u = s.url || '';
    if (u.includes('qjz9zk') || u.includes('chrome.google.com/webstore')) {
      u = 'https://chromewebstore.google.com/';
    }
    return { id: s.id || ('lien_' + idx), type: 'lien', nom: s.nom || u, url: u, icone: s.icone || '' };
  });
}

async function sauverRaccourcisBonjourr(liste) {
  raccourcisBonjourr = Array.isArray(liste) ? liste : [];
  try { localStorage.setItem('nm_raccourcis_bj_cache', JSON.stringify(raccourcisBonjourr)); } catch (_) {}
  try {
    await appelService('POST', '/accueil/raccourcis', { items: raccourcisBonjourr });
  } catch (_) {}
}

let tuileDragIndex = null;

function majCompteurRaccourcis(liste) {
  const el = $('raccourcis-compteur');
  if (!el) return;
  let nbD = 0;
  let nbL = 0;
  (liste || []).forEach(function (it) {
    if (it && it.type === 'dossier') {
      nbD++;
      nbL += Array.isArray(it.items) ? it.items.length : 0;
    } else if (it && it.url) {
      nbL++;
    }
  });
  el.textContent = nbD > 0 ? `${nbD} dossiers · ${nbL} liens` : `${nbL} liens`;
}

function fermerModaleDossier() {
  const mod = $('modale-dossier-bj');
  if (mod) mod.hidden = true;
  if ($('form-dossier-ajout')) $('form-dossier-ajout').hidden = true;
  dossierOuvertId = null;
}

let dossierItemDragIdx = null;

function ouvrirModaleDossier(dossierId) {
  const liste = Array.isArray(raccourcisBonjourr) ? raccourcisBonjourr : [];
  const dossier = liste.find(function (x) { return x && x.type === 'dossier' && x.id === dossierId; });
  if (!dossier) return;
  dossierOuvertId = dossierId;
  const mod = $('modale-dossier-bj');
  const titreEl = $('modale-dossier-titre');
  const nbEl = $('modale-dossier-nb');
  const grille = $('modale-dossier-grille');
  const zoneSortie = $('zone-dossier-sortie');
  if (!mod || !grille) return;

  if (titreEl) titreEl.textContent = dossier.nom || 'Dossier';
  const items = Array.isArray(dossier.items) ? dossier.items : [];
  if (nbEl) nbEl.textContent = items.length + (items.length > 1 ? ' liens' : ' lien');

  const ressortirItem = async function (idxItem) {
    if (!Number.isInteger(idxItem) || idxItem < 0 || idxItem >= dossier.items.length) return;
    const sorti = dossier.items.splice(idxItem, 1)[0];
    if (!sorti) return;
    const objLien = Object.assign({ id: 'lien_' + Date.now(), type: 'lien' }, sorti, { type: 'lien' });
    const posDossier = liste.indexOf(dossier);
    if (posDossier >= 0) liste.splice(posDossier + 1, 0, objLien);
    else liste.push(objLien);
    await sauverRaccourcisBonjourr(liste);
    ouvrirModaleDossier(dossierId);
    afficherTuiles();
  };

  if (zoneSortie) {
    zoneSortie.ondragover = function (e) {
      if (dossierItemDragIdx === null) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
      zoneSortie.classList.add('survol');
    };
    zoneSortie.ondragleave = function () {
      zoneSortie.classList.remove('survol');
    };
    zoneSortie.ondrop = async function (e) {
      e.preventDefault();
      zoneSortie.classList.remove('survol');
      const idx = dossierItemDragIdx !== null ? dossierItemDragIdx : parseInt(e.dataTransfer ? e.dataTransfer.getData('text/nm-dossier-item') : '', 10);
      dossierItemDragIdx = null;
      await ressortirItem(idx);
    };
  }

  // Permettre aussi de glisser un raccourci sur le fond extérieur de la modale pour le ressortir !
  mod.ondragover = function (e) {
    if (dossierItemDragIdx === null) return;
    if (e.target === mod) {
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
      if (zoneSortie) zoneSortie.classList.add('survol');
    }
  };
  mod.ondrop = async function (e) {
    if (dossierItemDragIdx === null) return;
    if (e.target === mod) {
      e.preventDefault();
      if (zoneSortie) zoneSortie.classList.remove('survol');
      const idx = dossierItemDragIdx;
      dossierItemDragIdx = null;
      await ressortirItem(idx);
    }
  };

  grille.textContent = '';
  const enModif = $('tuiles') && $('tuiles').classList.contains('modif');
  grille.classList.toggle('modif', Boolean(enModif));

  if (!items.length) {
    const vide = document.createElement('p');
    vide.className = 'doux petit';
    vide.style.cssText = 'grid-column:1/-1; text-align:center; padding:24px 0;';
    vide.textContent = 'Ce dossier est vide. Glisse un favori sur ce dossier ou clique sur « + Ajouter un lien ».';
    grille.appendChild(vide);
  } else {
    items.forEach(function (item, idx) {
      const a = document.createElement('a');
      a.className = 'tuile lien-bj';
      a.href = item.url;
      a.target = '_blank';
      a.rel = 'noopener';
      a.draggable = true;
      a.title = (item.url || '') + ' (glisser pour réorganiser ou ressortir du dossier)';

      const f = document.createElement('span');
      f.className = 'fav';
      f.appendChild(creerImageIconeLien(item, false));

      const n = document.createElement('span');
      n.className = 'nom';
      n.textContent = item.nom || item.url;

      const btnSortir = document.createElement('button');
      btnSortir.className = 'btn-sortir-dossier';
      btnSortir.type = 'button';
      btnSortir.textContent = '↖';
      btnSortir.title = 'Ressortir ce raccourci vers les favoris';
      btnSortir.draggable = false;
      btnSortir.addEventListener('click', async function (e) {
        e.preventDefault();
        e.stopPropagation();
        await ressortirItem(idx);
      });

      const x = document.createElement('button');
      x.className = 'suppr';
      x.type = 'button';
      x.textContent = '×';
      x.title = 'Supprimer du dossier';
      x.draggable = false;
      x.style.display = enModif ? 'flex' : '';
      x.addEventListener('click', async function (e) {
        e.preventDefault();
        e.stopPropagation();
        dossier.items.splice(idx, 1);
        await sauverRaccourcisBonjourr(liste);
        ouvrirModaleDossier(dossierId);
        afficherTuiles();
      });

      a.addEventListener('dragstart', function (e) {
        if (e.target && e.target.closest && e.target.closest('button')) {
          e.preventDefault();
          return;
        }
        dossierItemDragIdx = idx;
        a.classList.add('en-glissement');
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/nm-dossier-item', String(idx));
        }
      });
      a.addEventListener('dragover', function (e) {
        if (dossierItemDragIdx === null || dossierItemDragIdx === idx) return;
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
        a.classList.add('cible-depot');
      });
      a.addEventListener('dragleave', function () {
        a.classList.remove('cible-depot');
      });
      a.addEventListener('drop', async function (e) {
        e.preventDefault();
        e.stopPropagation();
        a.classList.remove('cible-depot');
        const depuis = dossierItemDragIdx;
        dossierItemDragIdx = null;
        if (!Number.isInteger(depuis) || depuis === idx || depuis < 0 || depuis >= dossier.items.length) return;
        const dep = dossier.items.splice(depuis, 1)[0];
        dossier.items.splice(idx, 0, dep);
        await sauverRaccourcisBonjourr(liste);
        ouvrirModaleDossier(dossierId);
        afficherTuiles();
      });
      a.addEventListener('dragend', function () {
        dossierItemDragIdx = null;
        if (zoneSortie) zoneSortie.classList.remove('survol');
        grille.querySelectorAll('.en-glissement, .cible-depot').forEach(function (c) {
          c.classList.remove('en-glissement', 'cible-depot');
        });
      });

      a.append(f, n, btnSortir, x);
      grille.appendChild(a);
    });
  }

  mod.hidden = false;
}

async function afficherTuiles() {
  const liste = await tuilesActuelles();
  const zone = $('tuiles');
  if (!zone) return;
  zone.textContent = '';
  majCompteurRaccourcis(liste);

  if (!liste.length) {
    const p = document.createElement('p');
    p.className = 'doux';
    p.style.gridColumn = '1 / -1';
    p.textContent = 'Aucun raccourci pour l\u2019instant : importe un fichier Bonjourr ou clique sur « Modifier ».';
    zone.appendChild(p);
    return;
  }

  liste.forEach(function (t, i) {
    const estDossier = t && t.type === 'dossier';
    const el = document.createElement(estDossier ? 'div' : 'a');
    el.className = estDossier ? 'tuile dossier' : 'tuile lien-bj';
    el.draggable = true;
    el.dataset.index = String(i);

    if (estDossier) {
      const sousItems = Array.isArray(t.items) ? t.items : [];
      el.title = `${t.nom || 'Dossier'} (${sousItems.length} liens) — cliquer pour ouvrir`;
      el.setAttribute('role', 'button');
      el.tabIndex = 0;
      el.addEventListener('click', function (e) {
        if (e.target && e.target.closest('.suppr')) return;
        ouvrirModaleDossier(t.id);
      });
      el.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          ouvrirModaleDossier(t.id);
        }
      });

      const favD = document.createElement('span');
      favD.className = 'fav-dossier';
      for (let k = 0; k < 4; k++) {
        const cell = document.createElement('span');
        if (sousItems[k]) {
          cell.className = 'mini-ic';
          cell.appendChild(creerImageIconeLien(sousItems[k], true));
        } else {
          cell.className = 'mini-ic vide';
        }
        favD.appendChild(cell);
      }

      const nomEl = document.createElement('span');
      nomEl.className = 'nom';
      nomEl.textContent = t.nom || 'Dossier';

      const x = document.createElement('button');
      x.className = 'suppr';
      x.type = 'button';
      x.textContent = '×';
      x.title = 'Supprimer le dossier';
      x.draggable = false;
      x.addEventListener('click', async function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (!confirm(`Supprimer le dossier « ${t.nom || 'Dossier'} » (${sousItems.length} liens) ?`)) return;
        const l = liste.slice();
        l.splice(i, 1);
        await sauverRaccourcisBonjourr(l);
        afficherTuiles();
      });

      el.append(favD, nomEl, x);
    } else {
      let destUrl = t.url || '';
      if (destUrl && (destUrl.includes('qjz9zk') || destUrl.includes('chrome.google.com/webstore'))) {
        destUrl = 'https://chromewebstore.google.com/';
      }
      el.href = destUrl;
      el.target = '_blank';
      el.rel = 'noopener';
      el.title = destUrl + ' (glisser-déposer pour déplacer)';

      el.addEventListener('click', function (e) {
        if (zone.classList.contains('modif')) {
          e.preventDefault();
          return;
        }
      });

      const f = document.createElement('span');
      f.className = 'fav';
      f.appendChild(creerImageIconeLien(t, false));

      const nomEl = document.createElement('span');
      nomEl.className = 'nom';
      nomEl.textContent = t.nom || destUrl;

      const x = document.createElement('button');
      x.className = 'suppr';
      x.type = 'button';
      x.textContent = '×';
      x.title = 'Retirer';
      x.draggable = false;
      x.addEventListener('click', async function (e) {
        e.preventDefault();
        e.stopPropagation();
        const l = liste.slice();
        l.splice(i, 1);
        await sauverRaccourcisBonjourr(l);
        afficherTuiles();
      });

      el.append(f, nomEl, x);
    }

    el.addEventListener('dragstart', function (e) {
      if (e.target && e.target.classList && e.target.classList.contains('suppr')) {
        e.preventDefault();
        return;
      }
      tuileDragIndex = i;
      el.classList.add('en-glissement');
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', String(i));
      }
    });

    el.addEventListener('dragover', function (e) {
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
      if (tuileDragIndex !== null && tuileDragIndex !== i) {
        zone.querySelectorAll('.tuile.cible-depot, .tuile.cible-dossier-entrer').forEach(function (c) {
          if (c !== el) c.classList.remove('cible-depot', 'cible-dossier-entrer');
        });
        const srcItem = liste[tuileDragIndex];
        const peutEntrerDossier = estDossier && srcItem && srcItem.type !== 'dossier';
        let dansCentreDossier = false;
        if (peutEntrerDossier) {
          const rect = el.getBoundingClientRect();
          const ratioX = (e.clientX - rect.left) / Math.max(1, rect.width);
          dansCentreDossier = ratioX > 0.18 && ratioX < 0.82;
        }
        el.classList.toggle('cible-dossier-entrer', dansCentreDossier);
        el.classList.toggle('cible-depot', !dansCentreDossier);
      }
    });

    el.addEventListener('dragleave', function () {
      el.classList.remove('cible-depot', 'cible-dossier-entrer');
    });

    el.addEventListener('drop', async function (e) {
      e.preventDefault();
      const entrerDansDossier = el.classList.contains('cible-dossier-entrer');
      el.classList.remove('cible-depot', 'cible-dossier-entrer');
      const depuis = tuileDragIndex !== null
        ? tuileDragIndex
        : parseInt(e.dataTransfer ? e.dataTransfer.getData('text/plain') : '', 10);
      tuileDragIndex = null;
      if (!Number.isInteger(depuis) || depuis === i || depuis < 0) return;
      const l = liste.slice();
      if (depuis >= l.length || i >= l.length) return;

      // Déposer un favori (lien) dans un dossier !
      if (entrerDansDossier && l[i] && l[i].type === 'dossier' && l[depuis] && l[depuis].type !== 'dossier') {
        const dossierCible = l[i];
        if (!Array.isArray(dossierCible.items)) dossierCible.items = [];
        const deplace = l.splice(depuis, 1)[0];
        dossierCible.items.push(deplace);
        await sauverRaccourcisBonjourr(l);
        afficherTuiles();
        return;
      }

      const deplacee = l.splice(depuis, 1)[0];
      l.splice(i, 0, deplacee);
      await sauverRaccourcisBonjourr(l);
      afficherTuiles();
    });

    el.addEventListener('dragend', function () {
      tuileDragIndex = null;
      zone.querySelectorAll('.tuile.en-glissement, .tuile.cible-depot, .tuile.cible-dossier-entrer').forEach(function (c) {
        c.classList.remove('en-glissement', 'cible-depot', 'cible-dossier-entrer');
      });
    });

    zone.appendChild(el);
  });
}

async function ajouterTuile(ev) {
  ev.preventDefault();
  let url = $('tuile-url').value.trim();
  if (!lienSur(url)) { url = versAdresse(url) || ''; }
  if (!url) { $('tuile-url').focus(); return; }
  const l = (await tuilesActuelles()).slice();
  l.push({
    id: 'lien_' + Date.now(),
    type: 'lien',
    nom: $('tuile-nom').value.trim() || new URL(url).hostname,
    url: url,
    icone: ''
  });
  await sauverRaccourcisBonjourr(l);
  $('tuile-nom').value = '';
  $('tuile-url').value = '';
  afficherTuiles();
}

// ------------------------------------------------------------------ Fond d'écran personnalisable + IA (Banana / Imagine xAI)
function appliquerStyleFond(cfg) {
  const carte = $('carte-raccourcis');
  const calque = $('raccourcis-fond-img');
  if (!carte || !calque || !cfg) return;

  const flou = Number.isFinite(Number(cfg.flou)) ? Number(cfg.flou) : 2;
  const lum = Number.isFinite(Number(cfg.luminosite)) ? Number(cfg.luminosite) : 62;
  const voile = Number.isFinite(Number(cfg.opacite_voile)) ? Number(cfg.opacite_voile) : 32;

  carte.style.setProperty('--bj-flou', flou + 'px');
  carte.style.setProperty('--bj-lum', String(lum / 100));
  carte.style.setProperty('--bj-voile', String(voile / 100));

  if (cfg.type === 'fichier' && cfg.fichier) {
    calque.style.backgroundImage = `url("${chrome.runtime.getURL('fonds/' + cfg.fichier)}")`;
    calque.style.backgroundColor = '#0c0f14';
  } else if (cfg.type === 'url' && cfg.url) {
    calque.style.backgroundImage = `url("${cfg.url.replace(/"/g, '%22')}")`;
    calque.style.backgroundColor = '#0c0f14';
  } else if (cfg.type === 'couleur' && cfg.couleur) {
    calque.style.backgroundImage = 'none';
    calque.style.backgroundColor = cfg.couleur;
  } else {
    calque.style.backgroundImage = 'none';
    calque.style.backgroundColor = '#0b0d11';
  }

  if ($('rng-fond-flou')) $('rng-fond-flou').value = String(flou);
  if ($('val-fond-flou')) $('val-fond-flou').textContent = flou + 'px';
  if ($('rng-fond-lum')) $('rng-fond-lum').value = String(lum);
  if ($('val-fond-lum')) $('val-fond-lum').textContent = lum + '%';
  if ($('rng-fond-voile')) $('rng-fond-voile').value = String(voile);
  if ($('val-fond-voile')) $('val-fond-voile').textContent = voile + '%';
  if ($('fond-couleur') && cfg.couleur) $('fond-couleur').value = cfg.couleur;
  if ($('fond-url-input') && cfg.url && document.activeElement !== $('fond-url-input')) $('fond-url-input').value = cfg.url;

  try { localStorage.setItem('nm_fond_accueil_cache', JSON.stringify(cfg)); } catch (_) {}
}

function rendreGalerieFonds() {
  const cont = $('fond-galerie');
  if (!cont) return;
  cont.textContent = '';
  (fondGalerieActuelle || []).forEach(function (item) {
    const thumb = document.createElement('div');
    const estActif = fondConfigActuelle.type === 'fichier' && fondConfigActuelle.fichier === item.fichier;
    thumb.className = 'fond-thumb' + (estActif ? ' actif' : '');
    thumb.title = item.fichier;

    const img = document.createElement('img');
    img.src = chrome.runtime.getURL('fonds/' + item.fichier);
    img.alt = item.fichier;
    thumb.appendChild(img);

    thumb.addEventListener('click', async function (e) {
      if (e.target && e.target.closest('.fond-thumb-suppr')) return;
      fondConfigActuelle.type = 'fichier';
      fondConfigActuelle.fichier = item.fichier;
      appliquerStyleFond(fondConfigActuelle);
      rendreGalerieFonds();
      try {
        await appelService('POST', '/accueil/fond', fondConfigActuelle);
      } catch (_) {}
    });

    if (!item.protege) {
      const btnDel = document.createElement('button');
      btnDel.type = 'button';
      btnDel.className = 'fond-thumb-suppr';
      btnDel.textContent = '×';
      btnDel.title = 'Supprimer ce fond';
      btnDel.addEventListener('click', async function (e) {
        e.stopPropagation();
        try {
          const r = await appelService('POST', '/accueil/fond/supprimer', { fichier: item.fichier });
          if (r && r.ok) {
            fondConfigActuelle = r.fond || fondConfigActuelle;
            fondGalerieActuelle = r.galerie || [];
            appliquerStyleFond(fondConfigActuelle);
            rendreGalerieFonds();
          }
        } catch (_) {}
      });
      thumb.appendChild(btnDel);
    }

    cont.appendChild(thumb);
  });
}

function majEtatClesIaFond() {
  const el = $('fond-ia-cles-etat');
  if (!el) return;
  const g = 'Banana (gemini.google.com) ✔';
  const x = fondClesIaEtat && fondClesIaEtat.xai ? 'Imagine xAI ✔' : 'Imagine xAI —';
  el.textContent = g + ' · ' + x;
}

function sauverFondDebounce() {
  clearTimeout(fondDebounceTimer);
  fondDebounceTimer = setTimeout(async function () {
    try {
      await appelService('POST', '/accueil/fond', fondConfigActuelle);
    } catch (_) {}
  }, 280);
}

async function initialiserFondEtBonjourr() {
  // 1. Appliquer instantanément le dernier fond en cache (ou Optimus par défaut)
  try {
    const cacheFond = localStorage.getItem('nm_fond_accueil_cache');
    if (cacheFond) fondConfigActuelle = Object.assign(fondConfigActuelle, JSON.parse(cacheFond));
  } catch (_) {}
  appliquerStyleFond(fondConfigActuelle);

  // 2. Brancher les événements UI une seule fois
  const btnToggle = $('btn-fond-toggle');
  if (btnToggle && !btnToggle.dataset.lie) {
    btnToggle.dataset.lie = '1';
    btnToggle.addEventListener('click', function () {
      const p = $('fond-panneau');
      if (p) p.hidden = !p.hidden;
    });
  }
  if ($('btn-fond-fermer') && !$('btn-fond-fermer').dataset.lie) {
    $('btn-fond-fermer').dataset.lie = '1';
    $('btn-fond-fermer').addEventListener('click', function () {
      if ($('fond-panneau')) $('fond-panneau').hidden = true;
    });
  }

  // Import JSON Bonjourr
  const inpBj = $('input-import-bonjourr');
  if (inpBj && !inpBj.dataset.lie) {
    inpBj.dataset.lie = '1';
    inpBj.addEventListener('change', async function (ev) {
      const f = ev.target.files && ev.target.files[0];
      if (!f) return;
      try {
        const donnees = JSON.parse(await f.text());
        const res = await appelService('POST', '/accueil/raccourcis/importer-bonjourr', { donnees: donnees, remplacer: true });
        if (res && res.ok && Array.isArray(res.items)) {
          raccourcisBonjourr = res.items;
          try { localStorage.setItem('nm_raccourcis_bj_cache', JSON.stringify(raccourcisBonjourr)); } catch (_) {}
          afficherTuiles();
          alert(`✓ Import Bonjourr réussi : ${res.nb_dossiers} dossiers et ${res.nb_liens} liens !`);
        } else {
          alert('Import Bonjourr : ' + ((res && res.erreur) || 'fichier non reconnu'));
        }
      } catch (err) {
        alert('Fichier JSON Bonjourr invalide : ' + (err.message || err));
      }
      inpBj.value = '';
    });
  }

  // Nouveau dossier
  const btnNewD = $('btn-nouveau-dossier');
  if (btnNewD && !btnNewD.dataset.lie) {
    btnNewD.dataset.lie = '1';
    btnNewD.addEventListener('click', async function () {
      const nom = prompt('Nom du nouveau dossier :');
      if (!nom || !nom.trim()) return;
      const l = (await tuilesActuelles()).slice();
      l.unshift({ id: 'dossier_' + Date.now(), type: 'dossier', nom: nom.trim(), items: [] });
      await sauverRaccourcisBonjourr(l);
      afficherTuiles();
    });
  }

  // Événements de la modale Dossier
  if ($('btn-dossier-fermer') && !$('btn-dossier-fermer').dataset.lie) {
    $('btn-dossier-fermer').dataset.lie = '1';
    $('btn-dossier-fermer').addEventListener('click', fermerModaleDossier);
  }
  if ($('modale-dossier-bj') && !$('modale-dossier-bj').dataset.lie) {
    $('modale-dossier-bj').dataset.lie = '1';
    $('modale-dossier-bj').addEventListener('click', function (e) {
      if (e.target === $('modale-dossier-bj')) fermerModaleDossier();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && $('modale-dossier-bj') && !$('modale-dossier-bj').hidden) {
        fermerModaleDossier();
      }
    });
  }
  if ($('btn-dossier-renommer') && !$('btn-dossier-renommer').dataset.lie) {
    $('btn-dossier-renommer').dataset.lie = '1';
    $('btn-dossier-renommer').addEventListener('click', async function () {
      const liste = Array.isArray(raccourcisBonjourr) ? raccourcisBonjourr : [];
      const dossier = liste.find(function (x) { return x && x.id === dossierOuvertId; });
      if (!dossier) return;
      const nouveauNom = prompt('Nouveau nom du dossier :', dossier.nom || '');
      if (!nouveauNom || !nouveauNom.trim()) return;
      dossier.nom = nouveauNom.trim();
      await sauverRaccourcisBonjourr(liste);
      ouvrirModaleDossier(dossierOuvertId);
      afficherTuiles();
    });
  }
  if ($('btn-dossier-toggle-ajout') && !$('btn-dossier-toggle-ajout').dataset.lie) {
    $('btn-dossier-toggle-ajout').dataset.lie = '1';
    $('btn-dossier-toggle-ajout').addEventListener('click', function () {
      const f = $('form-dossier-ajout');
      if (f) {
        f.hidden = !f.hidden;
        if (!f.hidden && $('dossier-lien-nom')) $('dossier-lien-nom').focus();
      }
    });
  }
  if ($('form-dossier-ajout') && !$('form-dossier-ajout').dataset.lie) {
    $('form-dossier-ajout').dataset.lie = '1';
    $('form-dossier-ajout').addEventListener('submit', async function (ev) {
      ev.preventDefault();
      const liste = Array.isArray(raccourcisBonjourr) ? raccourcisBonjourr : [];
      const dossier = liste.find(function (x) { return x && x.id === dossierOuvertId; });
      if (!dossier) return;
      let url = ($('dossier-lien-url').value || '').trim();
      if (!lienSur(url)) url = versAdresse(url) || '';
      if (!url) return;
      const nom = ($('dossier-lien-nom').value || '').trim() || new URL(url).hostname;
      if (!Array.isArray(dossier.items)) dossier.items = [];
      dossier.items.push({ id: 'lien_' + Date.now(), nom: nom, url: url, icone: '' });
      await sauverRaccourcisBonjourr(liste);
      $('dossier-lien-nom').value = '';
      $('dossier-lien-url').value = '';
      $('form-dossier-ajout').hidden = true;
      ouvrirModaleDossier(dossierOuvertId);
      afficherTuiles();
    });
  }

  // Upload d'une image de fond locale
  const inpFond = $('input-fond-fichier');
  if (inpFond && !inpFond.dataset.lie) {
    inpFond.dataset.lie = '1';
    inpFond.addEventListener('change', function (ev) {
      const f = ev.target.files && ev.target.files[0];
      if (!f) return;
      const lecteur = new FileReader();
      lecteur.onload = async function () {
        const st = $('fond-ia-statut');
        if (st) { st.style.color = '#1d9bf0'; st.textContent = 'Enregistrement de votre image de fond…'; }
        try {
          const res = await appelService('POST', '/accueil/fond/televerser', { nom: f.name, data_url: String(lecteur.result || '') });
          if (res && res.ok) {
            fondConfigActuelle = res.fond || fondConfigActuelle;
            fondGalerieActuelle = res.galerie || fondGalerieActuelle;
            appliquerStyleFond(fondConfigActuelle);
            rendreGalerieFonds();
            if (st) { st.style.color = '#00ba7c'; st.textContent = '✓ Fond personnalisé appliqué !'; }
          }
        } catch (err) {
          if (st) { st.style.color = '#f4212e'; st.textContent = 'Erreur upload fond : ' + (err.message || err); }
        }
      };
      lecteur.readAsDataURL(f);
      inpFond.value = '';
    });
  }

  // URL / Couleur / Noir
  if ($('btn-fond-url') && !$('btn-fond-url').dataset.lie) {
    $('btn-fond-url').dataset.lie = '1';
    $('btn-fond-url').addEventListener('click', async function () {
      const u = ($('fond-url-input').value || '').trim();
      if (!u) return;
      fondConfigActuelle.type = 'url';
      fondConfigActuelle.url = u;
      appliquerStyleFond(fondConfigActuelle);
      rendreGalerieFonds();
      try { await appelService('POST', '/accueil/fond', fondConfigActuelle); } catch (_) {}
    });
  }
  if ($('btn-fond-couleur') && !$('btn-fond-couleur').dataset.lie) {
    $('btn-fond-couleur').dataset.lie = '1';
    $('btn-fond-couleur').addEventListener('click', async function () {
      fondConfigActuelle.type = 'couleur';
      fondConfigActuelle.couleur = $('fond-couleur').value || '#101828';
      appliquerStyleFond(fondConfigActuelle);
      rendreGalerieFonds();
      try { await appelService('POST', '/accueil/fond', fondConfigActuelle); } catch (_) {}
    });
  }
  if ($('btn-fond-aucun') && !$('btn-fond-aucun').dataset.lie) {
    $('btn-fond-aucun').dataset.lie = '1';
    $('btn-fond-aucun').addEventListener('click', async function () {
      fondConfigActuelle.type = 'aucun';
      appliquerStyleFond(fondConfigActuelle);
      rendreGalerieFonds();
      try { await appelService('POST', '/accueil/fond', fondConfigActuelle); } catch (_) {}
    });
  }

  // Sliders Flou / Luminosité / Voile sombre
  [['rng-fond-flou', 'flou'], ['rng-fond-lum', 'luminosite'], ['rng-fond-voile', 'opacite_voile']].forEach(function (pair) {
    const el = $(pair[0]);
    if (el && !el.dataset.lie) {
      el.dataset.lie = '1';
      el.addEventListener('input', function () {
        fondConfigActuelle[pair[1]] = parseInt(el.value, 10) || 0;
        appliquerStyleFond(fondConfigActuelle);
        sauverFondDebounce();
      });
    }
  });

  // Puces d'idées IA
  document.querySelectorAll('.fond-puce-idee').forEach(function (btn) {
    if (!btn.dataset.lie) {
      btn.dataset.lie = '1';
      btn.addEventListener('click', function () {
        if ($('fond-ia-prompt')) $('fond-ia-prompt').value = btn.dataset.prompt || '';
      });
    }
  });

  // Enregistrement clés IA DPAPI (Google Banana / xAI Imagine)
  [['btn-sauver-cle-gemini', 'fond-cle-gemini', 'gemini'], ['btn-sauver-cle-xai', 'fond-cle-xai', 'xai']].forEach(function (t) {
    const btn = $(t[0]);
    if (btn && !btn.dataset.lie) {
      btn.dataset.lie = '1';
      btn.addEventListener('click', async function () {
        const inp = $(t[1]);
        const val = inp ? inp.value.trim() : '';
        const st = $('fond-ia-statut');
        try {
          const r = await appelService('POST', '/accueil/fond/cles-ia', { fournisseur: t[2], valeur: val, effacer: !val });
          if (r && r.ok) {
            fondClesIaEtat = r.cles_ia || fondClesIaEtat;
            majEtatClesIaFond();
            if (inp) inp.value = '';
            if (st) {
              st.style.color = '#00ba7c';
              st.textContent = val ? '✓ Clé IA chiffrée et enregistrée (DPAPI).' : 'Clé IA effacée.';
            }
          }
        } catch (err) {
          if (st) { st.style.color = '#f4212e'; st.textContent = 'Erreur clé IA : ' + (err.message || err); }
        }
      });
    }
  });

  // Génération IA (Google Banana ou Grok Imagine xAI)
  const btnGen = $('btn-fond-ia-generer');
  if (btnGen && !btnGen.dataset.lie) {
    btnGen.dataset.lie = '1';
    btnGen.addEventListener('click', async function () {
      const promptTxt = ($('fond-ia-prompt').value || '').trim();
      const radio = document.querySelector('input[name="fond-ia-moteur"]:checked');
      const fourn = radio ? radio.value : 'gemini';
      const st = $('fond-ia-statut');
      if (promptTxt.length < 3) {
        if (st) { st.style.color = '#f59e0b'; st.textContent = 'Saisis une description pour ton fond d’écran (ou clique sur une idée).'; }
        return;
      }
      btnGen.disabled = true;
      const ancien = btnGen.textContent;
      btnGen.textContent = '⏳ Génération…';
      if (st) {
        st.style.color = '#1d9bf0';
        st.textContent = fourn === 'xai'
          ? 'Génération en cours via Grok Imagine (xAI)…'
          : 'Génération en cours via Google Nano Banana (Gemini)…';
      }
      try {
        const res = await appelService('POST', '/accueil/fond/generer-ia', { fournisseur: fourn, prompt: promptTxt, ratio: '16:9' });
        if (res && res.ok) {
          fondConfigActuelle = res.fond || fondConfigActuelle;
          fondGalerieActuelle = res.galerie || fondGalerieActuelle;
          appliquerStyleFond(fondConfigActuelle);
          rendreGalerieFonds();
          if (st) { st.style.color = '#00ba7c'; st.textContent = `✓ Fond généré par ${res.moteur || 'IA'} et appliqué !`; }
        } else if (st) {
          st.style.color = '#f59e0b';
          st.textContent = (res && res.erreur) || 'Impossible de générer le fond.';
        }
      } catch (err) {
        if (st) { st.style.color = '#f4212e'; st.textContent = 'Erreur génération IA : ' + (err.message || err); }
      } finally {
        btnGen.disabled = false;
        btnGen.textContent = ancien;
      }
    });
  }

  // 3. Charger la vraie config de fond + les raccourcis Bonjourr depuis le service
  try {
    const repFond = await appelService('GET', '/accueil/fond');
    if (repFond && repFond.ok) {
      fondConfigActuelle = repFond.fond || fondConfigActuelle;
      fondGalerieActuelle = repFond.galerie || [];
      fondClesIaEtat = repFond.cles_ia || fondClesIaEtat;
      appliquerStyleFond(fondConfigActuelle);
      rendreGalerieFonds();
      majEtatClesIaFond();
    }
  } catch (_) {}

  try {
    const repRac = await appelService('GET', '/accueil/raccourcis');
    if (repRac && repRac.ok && Array.isArray(repRac.items) && repRac.items.length > 0) {
      raccourcisBonjourr = repRac.items;
      try { localStorage.setItem('nm_raccourcis_bj_cache', JSON.stringify(raccourcisBonjourr)); } catch (_) {}
      afficherTuiles();
    }
  } catch (_) {}
}
async function afficherFavoris() {
  const zone = $('favoris');
  const carte = $('carte-favoris');
  if (!zone || !carte) return;
  zone.textContent = '';
  let liste = [];
  try {
    const arbre = await chrome.bookmarks.getTree();
    const barre = (arbre[0].children || [])[0];
    liste = ((barre && barre.children) || []).filter(function (b) { return lienSur(b.url); }).slice(0, 30);
  } catch (e) { /* */ }
  if (!liste.length) { carte.hidden = true; return; }
  carte.hidden = false;
  liste.forEach(function (b) {
    const a = document.createElement('a'); a.className = 'favori'; a.href = b.url; a.title = b.url;
    const img = document.createElement('img'); img.src = favicon(b.url); img.alt = '';
    const s = document.createElement('span'); s.textContent = b.title || b.url;
    a.append(img, s); zone.appendChild(a);
  });
}

// ------------------------------------------------------------------ vues et onglets
let vueActuelle = 'accueil';
let modulePrecedant = 'accueil';

function revenirModulePrecedant() {
  const cible = modulePrecedant || 'accueil';
  const elMenu = document.querySelector('.item[data-vue="' + cible + '"]') || document.querySelector('.item[data-vue="accueil"]');
  vue(cible, elMenu);
}
window.revenirModulePrecedant = revenirModulePrecedant;

function vue(nom, el) {
  if (nom && nom !== vueActuelle) {
    if (vueActuelle !== 'browser') {
      modulePrecedant = vueActuelle;
    }
    vueActuelle = nom;
  }
  ['accueil', 'browser', 'prevu', 'reglages', 'scripts', 'freebox', 'medias', 'guidetv', 'spotify', 'applemusic', 'amazon', 'communication', 'grokbot', 'actu', 'assistant', 'tor', 'youtubemusic', 'svod', 'social', 'comm', 'extensions-internes', 'routines', 'aide'].forEach(function (v) {
    const s = $('vue-' + v);
    if (s) s.hidden = v !== nom;
  });
  if (nom !== 'comm' && typeof window.arreterTestMediaComm === 'function') {
    window.arreterTestMediaComm();
  }
  if (nom !== 'svod' && typeof window.masquerNetflixEncapsule === 'function') {
    window.masquerNetflixEncapsule();
  }
  document.querySelectorAll('.item').forEach(function (i) { i.classList.toggle('actif', i === el); });
  if (nom === 'extensions-internes') {
    if (typeof window.initialiserVueExtensionsInternes === 'function') {
      window.initialiserVueExtensionsInternes();
    }
  } else if (nom === 'svod') {
    if (typeof window.initialiserVueSvod === 'function') {
      window.initialiserVueSvod();
    }
    if (typeof window.restaurerNetflixEncapsuleSiActif === 'function') {
      window.restaurerNetflixEncapsuleSiActif();
    }
  } else if (nom === 'social') {
    if (typeof window.initialiserVueSocial === 'function') {
      window.initialiserVueSocial();
    }
  } else if (nom === 'comm') {
    if (typeof window.initialiserVueComm === 'function') {
      window.initialiserVueComm();
    }
  } else if (nom === 'youtubemusic') {
    const f = $('iframe-youtubemusic');
    if (f && (!f.src || f.src === 'about:blank')) {
      activerReglesIframe().finally(function () { f.src = 'https://music.youtube.com/'; });
    }
  } else if (nom === 'scripts') {
    chargerGestionScripts();
  } else if (nom === 'freebox') {
    rafraichirFreeboxVue();
  } else if (nom === 'medias') {
    rafraichirMediasVue();
  } else if (nom === 'guidetv') {
    chargerGuideTv();
  } else if (nom === 'spotify') {
    rafraichirSpotifyVue();
  } else if (nom === 'amazon') {
    rafraichirAmazonVue();
  } else if (nom === 'communication') {
    if (typeof window.initialiserCommunicationVue === 'function') {
      window.initialiserCommunicationVue();
    }
  } else if (nom === 'actu') {
    if (typeof window.chargerActuVue === 'function') {
      window.chargerActuVue();
    }
  } else if (nom === 'assistant') {
    initialiserAssistantVue();
  } else if (nom === 'tor') {
    initialiserTorVue();
  } else if (nom === 'reglages') {
    chargerEtatLogs();
  } else if (nom === 'prevu' && el) {
    $('prevu-titre').textContent = el.dataset.nom;
    $('prevu-texte').textContent = el.dataset.lot === 'futur'
      ? 'Ce module arrive dans un prochain lot.'
      : 'Ce module arrive dans un prochain lot (lot ' + el.dataset.lot + ' du plan). Son emplacement est déjà prévu ici.';
  }

  // Adaptation contextuelle de la colonne droite pour éviter les doublons
  const bTor = $('boite-droite-tor');
  const bTorAide = $('boite-droite-tor-aide');
  if (bTor && bTorAide) {
    if (nom === 'tor') {
      bTor.hidden = true;
      bTorAide.hidden = false;
    } else {
      bTor.hidden = false;
      bTorAide.hidden = true;
    }
  }
}
window.vue = vue;
function onglet(nom) {
  if (nom === 'tor') {
    vue('tor', document.querySelector('.item[data-vue="tor"]'));
    return;
  }
  if (nom === 'logs') {
    vue('reglages', document.querySelector('.item[data-vue="reglages"]'));
    setTimeout(function () {
      const b = $('section-logs-diag');
      if (b) b.scrollIntoView({ behavior: 'smooth' });
    }, 100);
    return;
  }
  document.querySelectorAll('.onglet').forEach(function (o) { o.classList.toggle('actif', o.dataset.onglet === nom); });
  ['moi', 'maison', 'actu'].forEach(function (o) { $('onglet-' + o).hidden = o !== nom; });
  if (nom === 'maison') { rafraichirWireGuard(); rafraichirFreebox(); }
  if (nom === 'actu') { chargerActuOnglet(); }
  vue('accueil', document.querySelector('.item[data-vue="accueil"]'));
}

// ------------------------------------------------------------------ config 1Password (Extension + Web) Auto-login (DPAPI)
async function chargerConfig1PasswordScript() {
  const badgeTxt = $('sp1p-etat-txt');
  const point = $('sp1p-point');
  const inpUrl = $('sp1p-url');
  const lienOuvrir = $('lien-sp1p-ouvrir');
  const msgEl = $('sp1p-msg');
  const btnToggleDem = $('btn-sp1p-demarrage-toggle');
  let demarrageAutoActif = true;

  const majBoutonToggleDemarrage = (actif) => {
    demarrageAutoActif = Boolean(actif);
    if (!btnToggleDem) return;
    btnToggleDem.setAttribute('aria-pressed', String(demarrageAutoActif));
    btnToggleDem.textContent = demarrageAutoActif ? '● Démarrage auto : ON' : '○ Démarrage auto : OFF';
    if (demarrageAutoActif) {
      btnToggleDem.style.background = 'rgba(0, 186, 124, 0.18)';
      btnToggleDem.style.borderColor = '#00ba7c';
      btnToggleDem.style.color = '#34d399';
    } else {
      btnToggleDem.style.background = 'rgba(255, 255, 255, 0.05)';
      btnToggleDem.style.borderColor = '#3f444a';
      btnToggleDem.style.color = '#9ca3af';
    }
  };

  const majAffichage = (rep) => {
    const ok = Boolean(rep && rep.configure);
    const extOk = Boolean(rep && rep.extension_connectee);
    const webOk = Boolean(rep && rep.web_connecte);
    const co = Boolean(rep && (rep.connecte || extOk || webOk));
    const demAuto = rep ? (rep.demarrage_auto !== false) : true;
    majBoutonToggleDemarrage(demAuto);

    if (badgeTxt) {
      if (!ok) {
        badgeTxt.textContent = 'Non configuré';
      } else if (extOk && webOk) {
        badgeTxt.textContent = 'Configuré (DPAPI) · Extension ✔ · Web ✔';
      } else if (extOk) {
        badgeTxt.textContent = 'Configuré (DPAPI) · Extension ✔';
      } else if (webOk) {
        badgeTxt.textContent = 'Configuré (DPAPI) · Web ✔';
      } else if (co) {
        badgeTxt.textContent = 'Configuré (DPAPI) · Connecté ✔';
      } else if (!demAuto) {
        badgeTxt.textContent = 'Configuré (DPAPI) · Démarrage OFF';
      } else {
        badgeTxt.textContent = 'Configuré (DPAPI)';
      }
    }
    if (point) {
      if (!ok) point.className = 'point jaune';
      else if (extOk || webOk || co || demAuto) point.className = 'point vert';
      else point.className = 'point gris';
    }
    const urlCible = (rep && rep.url) || NM_PERSO.url_1password || 'https://my.1password.com/signin';
    if (inpUrl && document.activeElement !== inpUrl) inpUrl.value = urlCible;
    if (lienOuvrir) lienOuvrir.href = urlCible;
  };

  const lancerAutoLoginSilencieux = async (forcer) => {
    const btnAuto = $('btn-sp1p-autologin');
    if (btnAuto) btnAuto.disabled = true;
    if (msgEl) { msgEl.style.color = '#1d9bf0'; msgEl.textContent = '⚡ Déverrouillage silencieux de l’extension et de 1Password Web…'; }
    try {
      const r = await appelService('POST', '/scripts/1password/autologin', { forcer: Boolean(forcer) });
      const etat = await appelService('GET', '/scripts/1password/etat');
      majAffichage(etat);
      if (msgEl) {
        if (r && r.ok && (r.connecte || r.extension_connectee || r.web_connecte)) {
          msgEl.style.color = '#00ba7c';
          msgEl.textContent = '✓ ' + (r.statut || '1Password déverrouillé silencieusement en arrière-plan !');
        } else {
          msgEl.style.color = '#f59e0b';
          msgEl.textContent = (r && (r.statut || r.erreur)) || 'Auto-déverrouillage en attente.';
        }
      }
    } catch (err) {
      if (msgEl) { msgEl.style.color = '#f4212e'; msgEl.textContent = 'Erreur auto-login : ' + (err.message || err); }
    } finally {
      if (btnAuto) btnAuto.disabled = false;
    }
  };

  const btnAuto = $('btn-sp1p-autologin');
  if (btnAuto && !btnAuto.dataset.lie) {
    btnAuto.dataset.lie = '1';
    btnAuto.addEventListener('click', function () { lancerAutoLoginSilencieux(true); });
  }

  if (btnToggleDem && !btnToggleDem.dataset.lie) {
    btnToggleDem.dataset.lie = '1';
    btnToggleDem.addEventListener('click', async function () {
      const cible = !demarrageAutoActif;
      btnToggleDem.disabled = true;
      try {
        const res = await appelService('POST', '/scripts/1password/config', { demarrage_auto: cible });
        majAffichage(res);
        if (msgEl) {
          if (cible) {
            msgEl.style.color = '#00ba7c';
            msgEl.textContent = '✓ Déverrouillage auto au démarrage activé (ON).';
          } else {
            msgEl.style.color = '#9ca3af';
            msgEl.textContent = '○ Déverrouillage auto au démarrage désactivé (OFF) — vous pouvez toujours déverrouiller manuellement.';
          }
        }
      } catch (err) {
        if (msgEl) {
          msgEl.style.color = '#f4212e';
          msgEl.textContent = 'Erreur réglage démarrage auto : ' + (err.message || err);
        }
      } finally {
        btnToggleDem.disabled = false;
      }
    });
  }

  try {
    const rep = await appelService('GET', '/scripts/1password/etat');
    majAffichage(rep);
  } catch (e) {
    if (badgeTxt) badgeTxt.textContent = 'Service indisponible';
  }

  const btnOeil = $('btn-sp1p-oeil');
  if (btnOeil && !btnOeil.dataset.lie) {
    btnOeil.dataset.lie = '1';
    btnOeil.addEventListener('click', function () {
      const inp = $('sp1p-pwd');
      if (!inp) return;
      inp.type = inp.type === 'password' ? 'text' : 'password';
    });
  }

  const btnSauver = $('btn-sp1p-sauver');
  if (btnSauver && !btnSauver.dataset.lie) {
    btnSauver.dataset.lie = '1';
    btnSauver.addEventListener('click', async function () {
      const inpPwd = $('sp1p-pwd');
      const pwd = inpPwd ? inpPwd.value : '';
      const urlVal = inpUrl ? inpUrl.value.trim() : '';
      if (!pwd && !urlVal) {
        if (msgEl) msgEl.textContent = 'Saisis le mot de passe maître avant d’enregistrer.';
        return;
      }
      btnSauver.disabled = true;
      if (msgEl) msgEl.textContent = 'Chiffrement DPAPI en cours…';
      try {
        const res = await appelService('POST', '/scripts/1password/config', {
          mot_de_passe: pwd,
          url: urlVal,
          effacer: false
        });
        if (inpPwd) inpPwd.value = '';
        majAffichage(res);
        if (msgEl) {
          msgEl.style.color = '#00ba7c';
          msgEl.textContent = res && res.configure
            ? '✓ Mot de passe maître chiffré ! Lancement auto-login silencieux…'
            : '✓ URL mise à jour.';
        }
        if (res && res.configure) {
          lancerAutoLoginSilencieux(true);
        }
      } catch (err) {
        if (msgEl) {
          msgEl.style.color = '#f4212e';
          msgEl.textContent = 'Erreur : ' + (err.message || err);
        }
      } finally {
        btnSauver.disabled = false;
      }
    });
  }

  const btnEffacer = $('btn-sp1p-effacer');
  if (btnEffacer && !btnEffacer.dataset.lie) {
    btnEffacer.dataset.lie = '1';
    btnEffacer.addEventListener('click', async function () {
      if (!confirm('Effacer le mot de passe maître 1Password enregistré ?')) return;
      btnEffacer.disabled = true;
      try {
        const res = await appelService('POST', '/scripts/1password/config', { effacer: true });
        if ($('sp1p-pwd')) $('sp1p-pwd').value = '';
        majAffichage(res);
        if (msgEl) {
          msgEl.style.color = '#f59e0b';
          msgEl.textContent = 'Mot de passe effacé du coffre DPAPI.';
        }
      } catch (err) {
        if (msgEl) {
          msgEl.style.color = '#f4212e';
          msgEl.textContent = 'Erreur : ' + (err.message || err);
        }
      } finally {
        btnEffacer.disabled = false;
      }
    });
  }
}

// ------------------------------------------------------------------ config Lecteur Vocal xAI Studio dans Scripts
async function chargerConfigXaiVoiceScript() {
  const bloc = $('bloc-config-xai-voice');
  if (!bloc) return;
  const pointEl = $('sxv-point');
  const txtEl = $('sxv-etat-txt');
  const msgEl = $('sxv-msg');
  const selFr = $('sxv-voix-fr');
  const selEn = $('sxv-voix-en');
  const inpUrl = $('sxv-url');
  const lienStudio = $('sxv-lien-studio');
  const audioEl = $('sxv-audio');

  const majBadge = function (couleur, texte) {
    if (pointEl) pointEl.className = 'point ' + couleur;
    if (txtEl) txtEl.textContent = texte;
  };

  try {
    const rep = await appelService('GET', '/voix/xai/config');
    if (rep && rep.ok && rep.config) {
      const cfg = rep.config;
      if (Array.isArray(cfg.voix_liste) && cfg.voix_liste.length && selFr && selEn) {
        const aliasesVoix = function (v) {
          const n = [v && v.nom];
          if (v && Array.isArray(v.noms_precedents)) n.push.apply(n, v.noms_precedents);
          return n.filter(Boolean);
        };
        const nomsVoixCorrespondent = function (a, b) {
          const n = function (s) { return String(s || '').replace(/[\s.…]+$/g, '').trim().toLowerCase(); };
          a = n(a); b = n(b);
          if (!a || !b) return false;
          if (a === b) return true;
          const pref = function (x, y) { return x.startsWith(y) && (x.length === y.length || ' (-–—,'.indexOf(x.charAt(y.length)) >= 0); };
          return pref(a, b) || pref(b, a);
        };
        const nomVoixActuel = function (val) {
          if (!val || String(val).toLowerCase() === 'auto') return null;
          const hit = (cfg.voix_liste || []).find(function (v) {
            return aliasesVoix(v).some(function (a) { return nomsVoixCorrespondent(a, val); });
          });
          return hit ? hit.nom : null;
        };
        const remplir = function (sel, valActive) {
          sel.innerHTML = '';
          const grpXai = document.createElement('optgroup');
          grpXai.label = 'xAI Studio';
          const grpGoogle = document.createElement('optgroup');
          grpGoogle.label = 'Google (Gratuit)';
          cfg.voix_liste.forEach(function (v) {
            if (!v || !v.nom) return;
            const opt = document.createElement('option');
            opt.value = v.nom;
            opt.textContent = v.langue ? `${v.nom} (${v.langue})` : v.nom;
            if (v.moteur === 'google' || String(v.nom).indexOf('Google ') === 0) {
              grpGoogle.appendChild(opt);
            } else {
              grpXai.appendChild(opt);
            }
          });
          if (grpXai.children.length) sel.appendChild(grpXai);
          if (grpGoogle.children.length) sel.appendChild(grpGoogle);
          const auto = document.createElement('option');
          auto.value = 'auto';
          auto.textContent = 'Auto';
          sel.insertBefore(auto, sel.firstChild);
          const choisie = nomVoixActuel(valActive) || valActive;
          if (choisie && Array.from(sel.options).some(function (o) { return o.value === choisie; })) sel.value = choisie;
          else sel.value = 'auto';
        };
        const voixFrDef = NM_PERSO.xai_voix_fr || 'Google Femme — Français';
        const voixEnDef = NM_PERSO.xai_voix_en || 'Google Femme — US';
        remplir(selFr, cfg.voix_fr || voixFrDef);
        remplir(selEn, cfg.voix_en || voixEnDef);
      } else {
        if (selFr && cfg.voix_fr) selFr.value = cfg.voix_fr;
        if (selEn && cfg.voix_en) selEn.value = cfg.voix_en;
      }
      if (inpUrl && cfg.url_studio) {
        inpUrl.value = cfg.url_studio;
        if (lienStudio) lienStudio.href = cfg.url_studio;
      }
      majBadge('vert', `FR : ${cfg.voix_fr || NM_PERSO.xai_voix_fr || 'Google Femme — Français'} · EN : ${cfg.voix_en || NM_PERSO.xai_voix_en || 'Google Femme — US'}`);
    }
  } catch (_) {
    majBadge('jaune', 'Service local indisponible');
  }

  const toastVoix = function (texte, ok) {
    if (msgEl) {
      msgEl.style.color = ok ? '#e7e9ea' : '#f4212e';
      msgEl.textContent = texte;
    }
    let t = document.getElementById('sxv-toast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'sxv-toast';
      t.setAttribute('role', 'status');
      t.style.cssText = 'position:fixed; right:22px; bottom:22px; z-index:9999; background:#000; color:#fff; border:1px solid #fff; border-radius:10px; padding:10px 16px; font-size:13px; font-weight:700; box-shadow:0 8px 24px rgba(0,0,0,.5); max-width:360px;';
      document.body.appendChild(t);
    }
    t.textContent = texte;
    t.hidden = false;
    clearTimeout(t._tm);
    t._tm = setTimeout(function () { t.hidden = true; }, 4500);
  };

  const messageNouvellesVoix = function (rep) {
    const n = (rep && rep.nouvelles) ? rep.nouvelles.length : 0;
    const d = (rep && rep.disparues) ? rep.disparues.length : 0;
    if (n === 0 && d === 0) return 'Liste à jour, aucune nouvelle voix.';
    let msg = n === 0 ? 'Aucune nouvelle voix' : (n === 1 ? '1 nouvelle voix' : (n + ' nouvelles voix'));
    if (n === 1 && rep.nouvelles[0]) msg += ' : ' + rep.nouvelles[0];
    if (d === 1) msg += ' · 1 voix masquée';
    else if (d > 1) msg += ' · ' + d + ' voix masquées';
    return msg + '.';
  };

  const actualiserVoixStudio = async function (silencieux) {
    const btn = $('btn-sxv-actualiser');
    if (btn && !silencieux) { btn.disabled = true; btn.textContent = 'Mise à jour…'; }
    if (!silencieux && msgEl) { msgEl.style.color = '#9ca3af'; msgEl.textContent = 'Lecture des voix Custom sur xAI Studio…'; }
    try {
      const rep = await appelService('POST', '/voix/xai/actualiser', { silencieux: !!silencieux });
      if (rep && rep.ok) {
        await chargerConfigXaiVoiceScript();
        if (!silencieux) toastVoix(messageNouvellesVoix(rep), true);
        return rep;
      }
      if (!silencieux) {
        const err = (rep && rep.erreur) || 'Mise à jour impossible';
        toastVoix((rep && rep.cache_conserve ? 'Liste précédente conservée. ' : '') + err, false);
      }
      return rep;
    } catch (err) {
      if (!silencieux) toastVoix('Liste précédente conservée. ' + (err.message || err), false);
      return null;
    } finally {
      if (btn && !silencieux) { btn.disabled = false; btn.textContent = 'Mettre à jour les voix'; }
    }
  };

  const sauvegarder = async function () {
    const btnSauver = $('btn-sxv-sauver');
    if (btnSauver) btnSauver.disabled = true;
    try {
      const corps = {
        voix_fr: selFr ? selFr.value : (NM_PERSO.xai_voix_fr || 'Google Femme — Français'),
        voix_en: selEn ? selEn.value : (NM_PERSO.xai_voix_en || 'Google Femme — US'),
        url_studio: inpUrl ? inpUrl.value.trim() : ''
      };
      const rep = await appelService('POST', '/voix/xai/config', corps);
      if (rep && rep.ok) {
        if (lienStudio && corps.url_studio) lienStudio.href = corps.url_studio;
        majBadge('vert', `FR : ${corps.voix_fr} · EN : ${corps.voix_en}`);
        if (msgEl) {
          msgEl.style.color = '#00ba7c';
          msgEl.textContent = '✓ Préférences vocales xAI Studio enregistrées.';
        }
      }
    } catch (err) {
      if (msgEl) { msgEl.style.color = '#f4212e'; msgEl.textContent = 'Erreur : ' + (err.message || err); }
    } finally {
      if (btnSauver) btnSauver.disabled = false;
    }
  };

  const testerLecture = async function (texteTest, voixForcee, btn) {
    if (btn) btn.disabled = true;
    majBadge('jaune', 'Génération audio en arrière-plan…');
    if (msgEl) { msgEl.style.color = '#9ca3af'; msgEl.textContent = 'Génération xAI Studio en cours (arrière-plan)…'; }
    try {
      const rep = await appelService('POST', '/voix/xai/lire', { texte: texteTest, voix: voixForcee || 'auto' });
      if (rep && rep.ok && rep.audio_b64) {
        const mime = rep.mime || 'audio/mpeg';
        const src = 'data:' + mime + ';base64,' + rep.audio_b64;
        if (audioEl) {
          audioEl.src = src;
          audioEl.hidden = false;
          audioEl.play().catch(function () {});
        }
        majBadge('vert', `Audio OK · ${rep.voix || voixForcee || 'xAI'}`);
        if (msgEl) {
          msgEl.style.color = '#00ba7c';
          msgEl.textContent = `✓ Lecture générée avec ${rep.voix || 'xAI Voice'} (${rep.langue === 'en' ? 'Anglais' : 'Français'}).`;
        }
      } else {
        majBadge('rouge', 'Erreur génération audio');
        if (msgEl) { msgEl.style.color = '#f4212e'; msgEl.textContent = (rep && rep.erreur) || 'Erreur inconnue.'; }
      }
    } catch (err) {
      majBadge('rouge', 'Erreur service');
      if (msgEl) { msgEl.style.color = '#f4212e'; msgEl.textContent = 'Erreur : ' + (err.message || err); }
    } finally {
      if (btn) btn.disabled = false;
    }
  };

  const btnSauver = $('btn-sxv-sauver');
  if (btnSauver && !btnSauver.dataset.lie) {
    btnSauver.dataset.lie = '1';
    btnSauver.addEventListener('click', sauvegarder);
  }
  const btnTestFr = $('btn-sxv-tester-fr');
  if (btnTestFr && !btnTestFr.dataset.lie) {
    btnTestFr.dataset.lie = '1';
    btnTestFr.addEventListener('click', function () {
      const voix = selFr ? selFr.value : (NM_PERSO.xai_voix_fr || 'Google Femme — Français');
      const nomTest = (reglages && reglages.nom && reglages.nom !== 'Utilisateur') ? reglages.nom : (NM_PERSO.prenom || '');
      const salutation = nomTest ? ('Bonjour ' + nomTest + ', ') : 'Bonjour, ';
      testerLecture(salutation + 'la lecture vocale est prête sur ton navigateur.', voix, btnTestFr);
    });
  }
  const btnTestEn = $('btn-sxv-tester-en');
  if (btnTestEn && !btnTestEn.dataset.lie) {
    btnTestEn.dataset.lie = '1';
    btnTestEn.addEventListener('click', function () {
      const voix = selEn ? selEn.value : (NM_PERSO.xai_voix_en || 'Google Femme — US');
      testerLecture('Hello, this is a quick English voice test from xAI Studio.', voix, btnTestEn);
    });
  }
  const btnMaj = $('btn-sxv-actualiser');
  if (btnMaj && !btnMaj.dataset.lie) {
    btnMaj.dataset.lie = '1';
    btnMaj.addEventListener('click', function () { actualiserVoixStudio(false); });
  }
}

async function chargerConfigVoixGemini() {
  const bloc = $('bloc-sxv-gemini');
  if (!bloc) return;
  const msg = $('sxg-msg');
  const selP = $('sxg-prompt'), txt = $('sxg-prompt-texte'), selV2 = $('sxg-voix2');
  let cfg = null;
  try {
    const rep = await appelService('GET', '/voix/gemini/config');
    cfg = rep && rep.config;
  } catch (err) {
    if (msg) msg.textContent = 'Service indisponible : ' + (err.message || err);
    return;
  }
  if (!cfg) return;
  $('sxg-livres').checked = !!cfg.livres_actif_defaut;
  $('sxg-cafeyn').checked = !!cfg.cafeyn_actif;
  $('sxg-seuil').value = cfg.seuil_s || 5;
  $('sxg-avance').value = cfg.avance || 3;
  const prompts = cfg.prompts || {};
  selP.innerHTML = Object.keys(prompts).map(function (id) {
    return '<option value="' + id.replace(/"/g, '&quot;') + '">' + String(prompts[id].nom || id).replace(/</g, '&lt;') + '</option>';
  }).join('');
  selP.value = prompts[cfg.prompt_defaut] ? cfg.prompt_defaut : (Object.keys(prompts)[0] || '');
  selP._prompts = prompts;
  const majTexte = function () { const p = (selP._prompts || {})[selP.value]; txt.value = p ? (p.texte || '') : ''; txt.dataset.id = selP.value; };
  majTexte();
  if (!selP.dataset.lie) { selP.dataset.lie = '1'; selP.addEventListener('change', majTexte); }
  try {
    const rv = await appelService('GET', '/voix/xai/config');
    const liste = (rv && rv.config && rv.config.voix_liste) || [];
    selV2.innerHTML = '<option value="">Aucune (une seule voix)</option>' + liste.map(function (v) {
      return '<option value="' + String(v.nom).replace(/"/g, '&quot;') + '">' + String(v.nom).replace(/</g, '&lt;') + '</option>';
    }).join('');
    selV2.value = cfg.voix2_defaut || '';
  } catch (_) {}
  const btn = $('btn-sxg-sauver');
  if (btn && !btn.dataset.lie) {
    btn.dataset.lie = '1';
    btn.addEventListener('click', async function () {
      btn.disabled = true;
      try {
        const rep = await appelService('POST', '/voix/gemini/config', {
          livres_actif_defaut: $('sxg-livres').checked,
          cafeyn_actif: $('sxg-cafeyn').checked,
          seuil_s: Number($('sxg-seuil').value) || 5,
          avance: Number($('sxg-avance').value) || 3,
          prompt_defaut: selP.value,
          voix2_defaut: selV2.value || '',
          prompt_id: txt.dataset.id || selP.value,
          prompt_texte: txt.value
        });
        if (msg) { msg.style.color = rep && rep.ok ? '#00ba7c' : '#f4212e'; msg.textContent = rep && rep.ok ? '✓ Réglages Gemini enregistrés.' : ((rep && rep.erreur) || 'Erreur'); }
        if (rep && rep.ok) chargerConfigVoixGemini();
      } catch (err) {
        if (msg) { msg.style.color = '#f4212e'; msg.textContent = 'Erreur : ' + (err.message || err); }
      } finally { btn.disabled = false; }
    });
  }
}

async function actualiserVoixStudioAuDemarrage() {
  try {
    if (window.__sxvMajDemarrage) return;
    window.__sxvMajDemarrage = true;
    let deja = false;
    try {
      const st = await chrome.storage.session.get(['voixXaiMajDemarrage']);
      deja = !!(st && st.voixXaiMajDemarrage);
    } catch (_) {}
    if (deja) return;
    try { await chrome.storage.session.set({ voixXaiMajDemarrage: true }); } catch (_) {}
    await new Promise(function (r) { setTimeout(r, 8000); });
    await appelService('POST', '/voix/xai/actualiser', { silencieux: true });
    if (typeof chargerConfigXaiVoiceScript === 'function' && $('bloc-config-xai-voice')) {
      chargerConfigXaiVoiceScript();
    }
  } catch (_) {
    // Échec toléré : le cache local des voix est conservé
  }
}

// ------------------------------------------------------------------ gestion des scripts (lot 5)
async function chargerGestionScripts() {
  chargerConfig1PasswordScript();
  chargerConfigXaiVoiceScript();
  try { chargerConfigVoixGemini(); } catch (_) {}
  const conteneur = $('liste-scripts');
  if (!conteneur) return;
  conteneur.innerHTML = '<p class="doux">Chargement des scripts...</p>';
  try {
    const rep = await appelService('GET', '/scripts');
    const scripts = rep.scripts || [];
    conteneur.innerHTML = '';
    if (!scripts.length) {
      conteneur.innerHTML = '<p class="doux">Aucun script installé. Clique sur « + Nouveau script » pour en ajouter un.</p>';
      return;
    }
    scripts.forEach(function (s) {
      const carte = document.createElement('div');
      carte.className = 'carte-script';
      carte.style.cssText = 'background:#16181c; border:1px solid #2f3336; border-radius:8px; padding:12px; display:flex; justify-content:space-between; align-items:center;';
      carte.innerHTML = `
        <div style="flex:1;">
          <div style="font-weight:700; font-size:14px; display:flex; align-items:center; gap:8px;">
            ${s.icone ? `<img src="${s.icone}" style="width:18px; height:18px; border-radius:3px;" onerror="this.style.display='none'">` : ''}
            <span>${s.nom || s.id}</span>
            <span class="doux" style="font-size:11px; font-weight:normal;">v${s.version || '1.0.0'} (${s.world || 'ISOLATED'}${s.auteur ? ' · ' + s.auteur : ''})</span>
          </div>
          <div class="doux" style="font-size:12px; margin-top:2px;">${s.description || 'Sans description.'}</div>
          <div class="doux" style="font-size:11px; margin-top:4px; font-family:monospace; color:#1d9bf0;">${(s.matches || []).join(', ')}</div>
        </div>
        <div style="display:flex; align-items:center; gap:12px;">
          <label class="interrupteur">
            <input type="checkbox" ${s.actif !== false ? 'checked' : ''} data-id="${s.id}">
            <span></span>
          </label>
          <button class="lien" style="color:#1d9bf0;" data-editer="${s.id}">Éditer</button>
          <button class="lien" style="color:#f4212e;" data-suppr="${s.id}">Supprimer</button>
        </div>
      `;
      carte.querySelector('input').addEventListener('change', async function (e) {
        try {
          await appelService('POST', '/scripts/activer', { nom: s.id, actif: e.target.checked });
        } catch (err) {
          alert('Erreur: ' + err.message);
          e.target.checked = !e.target.checked;
        }
      });
      carte.querySelector('[data-editer]').addEventListener('click', async function () {
        try {
          const res = await appelService('GET', '/scripts/' + encodeURIComponent(s.id));
          if (res.ok && res.code) {
            $('script-nom').value = s.id;
            $('script-code').value = res.code;
            $('titre-form-script').textContent = `Modifier le script "${s.nom || s.id}"`;
            $('form-script').hidden = false;
            $('form-script').scrollIntoView({ behavior: 'smooth' });
          }
        } catch (err) {
          alert('Impossible de charger le script : ' + err.message);
        }
      });
      carte.querySelector('[data-suppr]').addEventListener('click', async function () {
        if (confirm(`Supprimer définitivement le script "${s.nom || s.id}" ?`)) {
          try {
            await appelService('DELETE', '/scripts/' + encodeURIComponent(s.id));
            chargerGestionScripts();
          } catch (err) {
            alert('Erreur: ' + err.message);
          }
        }
      });
      conteneur.appendChild(carte);
    });
  } catch (err) {
    conteneur.innerHTML = '<p class="erreur">Impossible de charger les scripts : ' + (err.message || err) + '</p>';
  }
}

// ------------------------------------------------------------------ wireguard freebox (lot 6)
async function rafraichirWireGuard() {
  const elTexte = $('vpn-statut-texte');
  const elPoint = $('point-vpn');
  const btnToggle = $('btn-vpn-toggle');
  if (!elTexte || !btnToggle) return;

  try {
    const e = await appelService('GET', '/wireguard/etat');
    if (!e.installe) {
      elPoint.className = 'point gris';
      elTexte.textContent = 'WireGuard non installé sur ce PC';
      btnToggle.disabled = true;
      return;
    }
    if (e.actif) {
      elPoint.className = 'point vert';
      elTexte.textContent = 'Connecté à la Freebox' + (e.freebox_joignable ? ' (Freebox joignable)' : '') + (e.tunnel_nom ? ' · ' + e.tunnel_nom : '');
      btnToggle.textContent = 'Déconnecter';
      btnToggle.className = 'pilule';
      btnToggle.disabled = false;
    } else {
      elPoint.className = 'point gris';
      elTexte.textContent = e.config_presente ? 'Déconnecté' : 'Non configuré (clique sur Configuration)';
      btnToggle.textContent = 'Connecter';
      btnToggle.className = 'pilule claire';
      btnToggle.disabled = !e.config_presente;
    }
  } catch (err) {
    elPoint.className = 'point gris';
    elTexte.textContent = 'État indisponible (' + (err.message || err) + ')';
  }
}

// ------------------------------------------------------------------ Freebox (lot 7)
function formaterDebit(octetsParSec) {
  const n = Number(octetsParSec) || 0;
  if (n >= 1024 * 1024) return (n / (1024 * 1024)).toFixed(1) + ' Mo/s';
  if (n >= 1024) return (n / 1024).toFixed(0) + ' Ko/s';
  return n + ' o/s';
}

function formaterTaille(octets) {
  const n = Number(octets) || 0;
  if (n >= 1024 * 1024 * 1024) return (n / (1024 * 1024 * 1024)).toFixed(2) + ' Go';
  if (n >= 1024 * 1024) return (n / (1024 * 1024)).toFixed(1) + ' Mo';
  if (n >= 1024) return (n / 1024).toFixed(0) + ' Ko';
  return n + ' o';
}

let appairageTimer = null;

async function lancerAppairageFreebox(btnDeclencheur) {
  const zoneEtape = $('fb-appairage-etape');
  const titreEtape = $('fb-etape-titre');
  const descEtape = $('fb-etape-desc');
  const statutTexte = $('fb-appairage-statut-texte');
  const btnVue = $('btn-vue-associer-fb');
  const btnMaison = $('btn-associer-freebox');

  const boutons = [btnVue, btnMaison].filter(Boolean);
  boutons.forEach(function (b) { b.disabled = true; b.textContent = 'Connexion...'; });

  if (zoneEtape) zoneEtape.hidden = false;
  if (titreEtape) {
    titreEtape.textContent = 'Envoi de la demande d\'appairage...';
    titreEtape.style.color = '#f59e0b';
  }
  if (descEtape) descEtape.textContent = 'Contact de la Freebox Ultra en cours...';

  try {
    const res = await appelService('POST', '/freebox/associer', {});
    const trackId = res.track_id;
    if (!trackId) {
      throw new Error(res.message || 'Impossible d\'obtenir l\'identifiant d\'autorisation.');
    }

    if (titreEtape) {
      titreEtape.textContent = '👉 Action requise sur votre Freebox Ultra';
      titreEtape.style.color = '#1d9bf0';
    }
    if (descEtape) {
      descEtape.innerHTML = 'Regardez l\'écran tactile de votre <b>Freebox Ultra</b> : appuyez sur la <b>flèche droite ▶</b> pour accepter la connexion de <b>Navigateur Maison</b>.<br><span class="doux petit">Vérification automatique en direct... Aucun mot de passe requis.</span>';
    }
    boutons.forEach(function (b) { b.textContent = 'En attente de validation...'; });

    let compteur = 0;
    if (appairageTimer) clearInterval(appairageTimer);

    appairageTimer = setInterval(async function () {
      compteur++;
      if (compteur > 45) { // 90 secondes maximum
        clearInterval(appairageTimer);
        appairageTimer = null;
        if (titreEtape) {
          titreEtape.textContent = 'Délai d\'autorisation dépassé';
          titreEtape.style.color = '#f4212e';
        }
        if (descEtape) descEtape.textContent = 'La demande a expiré. Cliquez à nouveau sur « Associer ce navigateur » quand vous êtes près de la Freebox.';
        boutons.forEach(function (b) { b.disabled = false; b.textContent = 'Associer ce navigateur'; });
        return;
      }

      try {
        const verif = await appelService('GET', '/freebox/associer/' + trackId);
        if (verif.statut === 'granted') {
          clearInterval(appairageTimer);
          appairageTimer = null;
          if (titreEtape) {
            titreEtape.textContent = '✅ Association réussie avec la Freebox Ultra !';
            titreEtape.style.color = '#00ba7c';
          }
          if (descEtape) descEtape.textContent = 'Votre navigateur est désormais appairé à votre Freebox. Vous êtes connecté automatiquement sans aucun mot de passe à taper.';
          if (statutTexte) statutTexte.textContent = 'Navigateur appairé avec succès à votre Freebox Ultra. Accès en direct sécurisé sans mot de passe.';
          boutons.forEach(function (b) {
            b.disabled = true;
            b.textContent = 'Appairé ✔';
            b.className = 'pilule';
          });
          await rafraichirFreebox();
          await rafraichirFreeboxVue();
        } else if (verif.statut === 'denied') {
          clearInterval(appairageTimer);
          appairageTimer = null;
          if (titreEtape) {
            titreEtape.textContent = 'Demande refusée sur la Freebox';
            titreEtape.style.color = '#f4212e';
          }
          if (descEtape) descEtape.textContent = 'La demande d\'autorisation a été refusée ou annulée sur l\'écran de la Freebox.';
          boutons.forEach(function (b) { b.disabled = false; b.textContent = 'Réessayer l\'association'; });
        } else if (verif.statut === 'timeout') {
          clearInterval(appairageTimer);
          appairageTimer = null;
          if (titreEtape) {
            titreEtape.textContent = 'Délai dépassé sur la Freebox';
            titreEtape.style.color = '#f4212e';
          }
          boutons.forEach(function (b) { b.disabled = false; b.textContent = 'Associer ce navigateur'; });
        }
      } catch (e) {
        // En attente du prochain tour de boucle
      }
    }, 2000);

  } catch (err) {
    if (titreEtape) {
      titreEtape.textContent = 'Erreur lors de la demande';
      titreEtape.style.color = '#f4212e';
    }
    if (descEtape) descEtape.textContent = err.message || String(err);
    boutons.forEach(function (b) { b.disabled = false; b.textContent = 'Associer ce navigateur'; });
  }
}

async function nettoyerReglesFreeboxAuth() {
  if (!chrome || !chrome.declarativeNetRequest) return;
  try {
    // Purge les anciennes règles 9910/9911 : injecter X-Fbx-App-Auth sur le navigateur
    // trompe /api/latest/login/ tout en provoquant un HTTP 403 sur /api/latest/settings/.
    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: [9910, 9911]
    });
  } catch (e) {
    console.warn('[Navigateur] Nettoyage règles Freebox session:', e);
  }
}

async function assurerEtOuvrirFreebox(url) {
  await nettoyerReglesFreeboxAuth();
  window.open(url, '_blank');
}

async function rafraichirFreebox() {
  try {
    nettoyerReglesFreeboxAuth();
    const rep = await appelService('GET', '/freebox/etat');
    if (!rep.joignable) {
      if ($('freebox-statut-texte')) $('freebox-statut-texte').textContent = 'Injoignable';
      if ($('point-freebox')) $('point-freebox').className = 'point rouge';
      return;
    }
    if ($('freebox-statut-texte')) {
      $('freebox-statut-texte').textContent = rep.appaire ? 'En ligne (Appairé)' : 'En ligne (Non appairé)';
    }
    if ($('point-freebox')) $('point-freebox').className = 'point ' + (rep.appaire ? 'vert' : 'jaune');
    if (rep.box && $('freebox-modele-texte')) {
      $('freebox-modele-texte').textContent = (rep.box.modele || 'Freebox') + ' · ' + (rep.box.nom || 'Server') + ' (API v' + (rep.box.api_version || '16.1') + ')';
    }
    const btnMaison = $('btn-associer-freebox');
    if (btnMaison) {
      if (rep.appaire) {
        btnMaison.disabled = true;
        btnMaison.textContent = 'Appairé ✔';
        btnMaison.className = 'pilule';
      } else if (!appairageTimer) {
        btnMaison.disabled = false;
        btnMaison.textContent = 'Associer';
        btnMaison.className = 'pilule claire';
      }
    }
    if (rep.connexion) {
      if ($('fb-debit-down')) $('fb-debit-down').textContent = formaterDebit(rep.connexion.rate_down);
      if ($('fb-debit-up')) $('fb-debit-up').textContent = formaterDebit(rep.connexion.rate_up);
      if ($('fb-ip')) $('fb-ip').textContent = rep.connexion.ipv4 || '--';
    }
  } catch (err) {
    if ($('freebox-statut-texte')) $('freebox-statut-texte').textContent = 'Service indisponible';
  }
}

async function rafraichirEtatFreeCineBox() {
  const stEl = $('fb-freecine-statut');
  const msgEl = $('fb-freecine-msg');
  const majTexte = (rep) => {
    if (!stEl) return;
    const total = (rep && rep.total) || 0;
    const lignes = (rep && rep.lignes) || 0;
    const majTs = (rep && rep.maj_ts) || 0;
    if (total > 0) {
      const dStr = majTs ? new Date(majTs * 1000).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
      stEl.innerHTML = `<b style="color:#00ba7c;">● ${total} films &amp; séries</b> synchronisés dans le Guide TV${lignes ? ` (${lignes} catégories)` : ''}${dStr ? ` · MàJ ${dStr}` : ''}`;
    } else {
      stEl.textContent = 'Catalogue non encore importé. Cliquez sur « Importer le catalogue Free Ciné » pour synchroniser automatiquement.';
    }
  };

  try {
    const rep = await appelService('GET', '/guidetv/freecine/etat');
    majTexte(rep);
  } catch (_) {
    if (stEl) stEl.textContent = 'État Free Ciné indisponible.';
  }

  const btnSync = $('btn-fb-freecine-sync');
  if (btnSync && !btnSync.dataset.lie) {
    btnSync.dataset.lie = '1';
    btnSync.addEventListener('click', async function () {
      btnSync.disabled = true;
      const ancien = btnSync.textContent;
      btnSync.textContent = '⏳ Importation en cours…';
      if (msgEl) { msgEl.style.color = '#1d9bf0'; msgEl.textContent = 'Interrogation de l’API officielle Free Ciné (OQEE Ciné)…'; }
      try {
        const res = await appelService('POST', '/guidetv/freecine/importer-auto', {});
        if (res && res.ok) {
          majTexte(res);
          if (msgEl) {
            msgEl.style.color = '#00ba7c';
            msgEl.textContent = `✓ ${res.total || 0} titres Free Ciné importés automatiquement (${res.lignes || 0} catégories) !`;
          }
        } else if (msgEl) {
          msgEl.style.color = '#f4212e';
          msgEl.textContent = 'Erreur import auto : ' + ((res && res.erreur) || 'échec inconnu');
        }
      } catch (err) {
        if (msgEl) {
          msgEl.style.color = '#f4212e';
          msgEl.textContent = 'Erreur : ' + (err.message || err);
        }
      } finally {
        btnSync.disabled = false;
        btnSync.textContent = ancien;
      }
    });
  }

  const btnVoir = $('btn-fb-freecine-ouvrir-guide');
  if (btnVoir && !btnVoir.dataset.lie) {
    btnVoir.dataset.lie = '1';
    btnVoir.addEventListener('click', function () {
      guideTvAbonnementFiltre = 9901;
      guideTvMode = 'catalogue';
      guideTvFiltre = 'tous';
      vue('guidetv', document.querySelector('.item[data-vue="guidetv"]'));
      setTimeout(() => {
        if (typeof chargerCatalogueStreaming === 'function') chargerCatalogueStreaming();
      }, 150);
    });
  }

  const inpJson = $('input-fb-freecine-json');
  if (inpJson && !inpJson.dataset.lie) {
    inpJson.dataset.lie = '1';
    inpJson.addEventListener('change', async function (ev) {
      const f = ev.target.files && ev.target.files[0];
      if (!f) return;
      if (msgEl) { msgEl.style.color = '#1d9bf0'; msgEl.textContent = 'Importation du fichier JSON Free Ciné…'; }
      try {
        const arr = JSON.parse(await f.text());
        const items = Array.isArray(arr) ? arr : (arr.items || []);
        const rSync = await appelService('POST', '/guidetv/freecine/sync', { items: items });
        if (rSync && rSync.ok) {
          await rafraichirEtatFreeCineBox();
          if (msgEl) { msgEl.style.color = '#00ba7c'; msgEl.textContent = `✓ ${rSync.total || 0} titres Free Ciné dans le Guide TV.`; }
        }
      } catch (e) {
        if (msgEl) { msgEl.style.color = '#f4212e'; msgEl.textContent = 'JSON invalide : ' + (e.message || e); }
      }
      inpJson.value = '';
    });
  }
}

let nomFreeboxActuelle = 'Freebox';

function _escFbHtml(s) {
  return String(s || '').replace(/[&<>"']/g, function (c) {
    return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
  });
}

const MODELES_FREEBOX_GUIDE = {
  ultra: { gamme: 'ultra', nom_complet: 'Freebox Ultra', titre_net: 'ULTRA', sous_titre: 'FREEBOX ULTRA' },
  delta: { gamme: 'delta', nom_complet: 'Freebox Delta', titre_net: 'DELTA', sous_titre: 'FREEBOX DELTA' },
  pop: { gamme: 'pop', nom_complet: 'Freebox Pop', titre_net: 'POP', sous_titre: 'FREEBOX POP' },
  revolution: { gamme: 'revolution', nom_complet: 'Freebox Révolution', titre_net: 'RÉVOLUTION', sous_titre: 'FREEBOX RÉVOLUTION' },
};

let _dernierBoxFreebox = null;
let _dernierUltraFreebox = null;

function appliquerModeleFreebox(box, ultra) {
  if (box) _dernierBoxFreebox = box;
  if (ultra) _dernierUltraFreebox = ultra;
  const boxEff = box || _dernierBoxFreebox || {};
  const ultraEff = ultra || _dernierUltraFreebox || null;
  const choixGuide = MODELES_FREEBOX_GUIDE[(guideTvForfaitFreebox || '').toLowerCase()] || null;
  const gamme = (choixGuide && choixGuide.gamme) || (boxEff.gamme || (ultraEff && ultraEff.modele && ultraEff.modele.gamme) || 'freebox').toLowerCase();
  const nomComplet = (choixGuide && choixGuide.nom_complet) || boxEff.nom_complet || (ultraEff && ultraEff.modele && ultraEff.modele.nom_complet) || boxEff.modele || 'Freebox';
  const titreNet = (choixGuide && choixGuide.titre_net) || boxEff.titre_net || (ultraEff && ultraEff.modele && ultraEff.modele.titre_net) || 'FREEBOX';
  const sousTitre = (choixGuide && choixGuide.sous_titre) || boxEff.sous_titre || (ultraEff && ultraEff.modele && ultraEff.modele.sous_titre) || nomComplet.toUpperCase();
  const fw = (ultraEff && ultraEff.systeme && ultraEff.systeme.version) || boxEff.firmware_version || '';
  nomFreeboxActuelle = nomComplet;

  if ($('fb-dashboard-titre')) {
    $('fb-dashboard-titre').textContent = 'Tableau de bord ' + nomComplet + ' (Réseau, Matériel & Services)';
  }
  const panneauNet = $('fb-panneau-net');
  if (panneauNet) {
    panneauNet.className = 'fb-panneau fb-panneau-net fb-modele-' + gamme;
  }
  if ($('fb-panneau-net-titre')) {
    $('fb-panneau-net-titre').innerHTML = _escFbHtml(titreNet) + ' <span class="fb-accent-modele">NET</span>';
  }
  if ($('fb-visuel-texte')) {
    $('fb-visuel-texte').textContent = sousTitre;
  }
  if ($('details-box-texte')) {
    const parts = [
      'Modèle : ' + nomComplet + (boxEff.box_model ? ' (' + boxEff.box_model + ')' : ''),
      fw ? 'Firmware : ' + fw : '',
      boxEff.api_version ? 'API : v' + boxEff.api_version : '',
    ].filter(Boolean);
    $('details-box-texte').textContent = parts.join(' · ');
  }
}

async function rafraichirFreeboxVue() {
  rafraichirEtatFreeCineBox();
  await rafraichirFreebox();
  const liste = $('liste-appareils-fb');
  if (!liste) return;
  try {
    const rep = await appelService('GET', '/freebox/etat');
    if (rep.box) {
      appliquerModeleFreebox(rep.box, rep.ultra);
    }
    if ($('statut-vue-fb')) {
      $('statut-vue-fb').textContent = rep.appaire ? 'Connecté (Appairé)' : 'En ligne (Non appairé)';
    }
    if ($('point-vue-fb')) {
      $('point-vue-fb').className = 'point ' + (rep.appaire ? 'vert' : 'jaune');
    }
    const btnVueAssoc = $('btn-vue-associer-fb');
    const statutAppairage = $('fb-appairage-statut-texte');
    const detailsAppairage = $('fb-appairage-details');
    const flecheAppairage = $('fb-appairage-fleche');
    const iconeAppairage = $('fb-appairage-icone');
    if (rep.appaire) {
      if (btnVueAssoc) {
        btnVueAssoc.disabled = true;
        btnVueAssoc.textContent = 'Appairé ✔';
        btnVueAssoc.className = 'pilule';
      }
      if (statutAppairage) {
        statutAppairage.textContent = 'Navigateur appairé à votre ' + nomFreeboxActuelle + ' · API active sans mot de passe';
      }
      if (iconeAppairage) iconeAppairage.style.color = '#00ba7c';
      if ($('fb-zone-appairage')) {
        // Une fois appairé, le bloc s'abaisse / se replie pour libérer l'espace
        $('fb-zone-appairage').style.display = 'none';
      }
    } else {
      if (btnVueAssoc && !appairageTimer) {
        btnVueAssoc.disabled = false;
        btnVueAssoc.textContent = 'Associer ce navigateur';
        btnVueAssoc.className = 'pilule claire';
      }
      if (statutAppairage && !appairageTimer) {
        statutAppairage.textContent = 'Associez le navigateur avec votre Freebox en appuyant sur son écran pour débloquer les débits et les appareils sans saisir de mot de passe.';
      }
      if (iconeAppairage) iconeAppairage.style.color = '#f59e0b';
      if ($('fb-zone-appairage')) $('fb-zone-appairage').style.display = 'block';
      if (detailsAppairage && !detailsAppairage.dataset.manuel) {
        detailsAppairage.hidden = false;
        if (flecheAppairage) flecheAppairage.textContent = '▼';
      }
    }
    if (rep.connexion) {
      if ($('gauge-fb-down')) $('gauge-fb-down').textContent = formaterDebit(rep.connexion.rate_down);
      if ($('gauge-fb-up')) $('gauge-fb-up').textContent = formaterDebit(rep.connexion.rate_up);
    } else {
      if ($('gauge-fb-down')) $('gauge-fb-down').textContent = '--';
      if ($('gauge-fb-up')) $('gauge-fb-up').textContent = '--';
    }

    // Traitement des données étendues Ultra Custom (Images 2 et 3)
    if (rep.ultra) {
      const u = rep.ultra;

      // Système & Ventilation
      if (u.systeme) {
        const vActuelle = u.systeme.version || '4.13.7';
        if ($('fb-os-version')) $('fb-os-version').textContent = vActuelle;
        if ($('fb-os-uptime')) $('fb-os-uptime').textContent = 'Uptime : ' + (u.systeme.uptime || '--');

        const maj = u.systeme.maj || {};
        const dot = $('fb-os-dot');
        const etatEl = $('fb-os-etat');
        const majLigne = $('fb-os-maj-ligne');

        if (u.systeme.need_reboot || maj.need_reboot) {
          if (dot) dot.className = 'fb-led-dot rouge clignote';
          if (etatEl) { etatEl.className = 'rouge-texte'; etatEl.textContent = 'Redémarrer'; }
          if (majLigne) majLigne.innerHTML = '<span style="color:#ff4757; font-weight:bold;">Redémarrer la box pour appliquer la mise à jour</span>';
        } else if (maj.disponible) {
          if (dot) dot.className = 'fb-led-dot rouge';
          if (etatEl) { etatEl.className = 'rouge-texte'; etatEl.textContent = 'MÀJ DISPONIBLE'; }
          if (majLigne) majLigne.innerHTML = '<span style="color:#ff5252;">Dispo : <a href="' + (maj.url || 'https://dev.freebox.fr/blog/?cat=1') + '" target="_blank" style="color:#ff5252; text-decoration:underline; font-weight:bold;">' + (maj.derniere_version || '') + '</a>' + (maj.date ? ' (' + maj.date + ')' : '') + '</span>';
        } else {
          if (dot) dot.className = 'fb-led-dot vert';
          if (etatEl) { etatEl.className = 'vert-texte'; etatEl.textContent = 'À jour'; }
          if (majLigne) majLigne.innerHTML = maj.date ? ('<span class="doux petit">Date MAJ : ' + maj.date + '</span>') : '';
        }

        if ($('fb-fan-rpm')) $('fb-fan-rpm').textContent = (u.systeme.fan_rpm || 0) + ' RPM';
        if ($('fb-fan-bar')) $('fb-fan-bar').style.width = Math.min(100, Math.round(((u.systeme.fan_rpm || 0) / 3500) * 100)) + '%';

        // 4 CPUs
        const cpus = u.systeme.cpu_temps || [0, 0, 0, 0];
        cpus.forEach(function (temp, idx) {
          const valEl = $('fb-cpu' + idx + '-val');
          const barEl = $('fb-cpu' + idx + '-bar');
          if (valEl) {
            valEl.textContent = (temp ? temp + '°C' : '--');
            valEl.style.color = temp < 60 ? '#00ff00' : (temp < 75 ? '#ff9f43' : '#ff4757');
          }
          if (barEl) {
            barEl.style.width = Math.min(100, temp || 0) + '%';
            barEl.style.background = temp < 60 ? '#00ff00' : (temp < 75 ? '#ff9f43' : '#ff4757');
          }
        });
      }

      // Connexion & Ultra Net
      if (u.connexion) {
        const c = u.connexion;
        if ($('fb-wifi-statut')) $('fb-wifi-statut').textContent = c.wifi ? 'ACTIF' : 'INACTIF';
        if ($('fb-wifi-dot')) $('fb-wifi-dot').className = 'fb-led-dot ' + (c.wifi ? 'bleu' : 'rouge');
        if ($('fb-ultra-capa-down')) $('fb-ultra-capa-down').textContent = c.capacite_down || '8.0 Gbps';
        if ($('fb-ultra-capa-up')) $('fb-ultra-capa-up').textContent = c.capacite_up || '8.0 Gbps';
        if ($('fb-ultra-ftth')) $('fb-ultra-ftth').textContent = c.state + ' (' + c.media + ')';
        if ($('fb-ultra-ipv4')) $('fb-ultra-ipv4').textContent = c.ipv4 || '--';
        if ($('fb-ultra-ipv6')) $('fb-ultra-ipv6').textContent = c.ipv6 || '--';
        if ($('fb-ultra-dns')) $('fb-ultra-dns').textContent = c.dns || '--';
        if ($('fb-ultra-adblock')) {
          $('fb-ultra-adblock').textContent = c.adblock ? 'ACTIF' : 'OFF';
          $('fb-ultra-adblock').className = c.adblock ? 'vert-texte' : 'rouge-texte';
        }
      }

      // Stockage NVMe
      if (u.stockage) {
        if ($('fb-nvme-libre')) $('fb-nvme-libre').textContent = (u.stockage.libre_go || 0) + ' Go';
        if ($('fb-nvme-temp')) $('fb-nvme-temp').textContent = (u.stockage.temp ? u.stockage.temp + '°C' : '--');
        if ($('fb-nvme-bar')) $('fb-nvme-bar').style.width = Math.min(100, u.stockage.pourcent || 0) + '%';
      }

      // Serveurs / VMs
      const vmsCont = $('fb-vms-liste');
      if (vmsCont) {
        if (u.vms && u.vms.length > 0) {
          vmsCont.innerHTML = '';
          u.vms.forEach(function (vm) {
            const carte = document.createElement('div');
            carte.className = 'fb-carte-vm ' + (vm.actif ? 'actif' : '');
            carte.innerHTML = `
              <span class="fb-led-dot ${vm.actif ? 'vert' : 'rouge'}"></span>
              <strong>${vm.nom}</strong>
              <span class="${vm.actif ? 'fb-badge-online' : 'fb-badge-offline'}">${vm.statut}</span>
              ${vm.ip ? '<span class="fb-ip-mono">' + vm.ip + '</span>' : ''}
            `;
            vmsCont.appendChild(carte);
          });
        } else if (rep.box && rep.box.has_vm === false) {
          vmsCont.innerHTML = '<p class="doux petit">Machines virtuelles non disponibles sur ' + _escFbHtml(nomFreeboxActuelle) + '</p>';
        } else {
          vmsCont.innerHTML = '<p class="doux petit">Aucune machine virtuelle active</p>';
        }
      }

      // VPN Serveur
      const vpnTot = $('fb-vpn-total-texte');
      const vpnCont = $('fb-vpn-liste');
      if (vpnTot && vpnCont) {
        const vpns = u.vpn || [];
        if (vpns.length > 0) {
          vpnTot.textContent = vpns.length + ' CONNECTÉ' + (vpns.length > 1 ? 'S' : '');
          vpnCont.innerHTML = '';
          vpns.forEach(function (vp) {
            const carte = document.createElement('div');
            carte.className = 'fb-carte-vpn';
            carte.innerHTML = `
              <div class="fb-vpn-titre">
                <span class="fb-led-dot vert" style="width:6px;height:6px;"></span>
                <span>${vp.nom}</span>
                <span class="fb-vpn-proto">${vp.proto}</span>
              </div>
              <div class="fb-vpn-meta">src ${vp.src_ip} ${vp.local_ip ? '→ ' + vp.local_ip : ''}</div>
              <div class="fb-vpn-meta">↓ ${formaterTaille(vp.rx_bytes)} · ↑ ${formaterTaille(vp.tx_bytes)}</div>
            `;
            vpnCont.appendChild(carte);
          });
        } else {
          vpnTot.textContent = 'PERSONNE CONNECTÉ';
          vpnCont.innerHTML = '<p class="doux petit" style="margin-top:4px;">Aucun client VPN connecté</p>';
        }
      }

      // Switch
      if (u.switch) {
        const swDots = $('fb-sw-dots');
        if (swDots && u.switch.ports) {
          swDots.innerHTML = '';
          u.switch.ports.forEach(function (p) {
            const dot = document.createElement('div');
            dot.className = 'fb-sw-dot ' + (p.up ? 'up' : '');
            dot.innerHTML = `<span class="fb-led-dot ${p.up ? 'vert' : 'rouge'}"></span> ${p.court}`;
            swDots.appendChild(dot);
          });
        }
        const swActifs = $('fb-sw-actifs');
        if (swActifs) {
          const actifs = u.switch.actifs || [];
          if (actifs.length > 0) {
            swActifs.innerHTML = '';
            actifs.forEach(function (act) {
              const c = document.createElement('div');
              c.className = 'fb-carte-sw';
              c.innerHTML = `
                <div class="fb-sw-nom">
                  <span class="fb-led-dot vert" style="width:6px;height:6px;"></span>
                  <span>${act.nom}</span>
                  <span class="fb-vpn-proto">${act.mode}</span>
                </div>
                ${act.hotes ? '<div class="fb-sw-meta">' + act.hotes + '</div>' : ''}
                <div class="fb-sw-meta">↓ ${formaterDebit(act.rx_rate)} · ↑ ${formaterDebit(act.tx_rate)}</div>
              `;
              swActifs.appendChild(c);
            });
          } else {
            swActifs.innerHTML = '<p class="doux petit">Aucun port Ethernet connecté</p>';
          }
        }
      }
    }

    // Appareils connectés (LAN)
    if ($('fb-lan-compte')) $('fb-lan-compte').textContent = (rep.appareils ? rep.appareils.length : 0);
    if (rep.appareils && rep.appareils.length > 0) {
      liste.innerHTML = '';
      rep.appareils.forEach(function (app) {
        const d = document.createElement('div');
        d.style.cssText = 'display:flex; justify-content:space-between; align-items:center; padding:4px 0; border-bottom:1px solid #222; font-size:12px;';
        d.innerHTML = `
          <div><strong>${app.nom}</strong> <span class="doux">(${app.type})</span></div>
          <div class="doux">${app.ip || 'Pas d\'IP'} <span class="point ${app.actif ? 'vert' : 'gris'}" style="display:inline-block; vertical-align:middle; margin-left:6px;"></span></div>
        `;
        liste.appendChild(d);
      });
    } else {
      liste.innerHTML = `<p class="doux petit">${rep.appaire ? 'Aucun appareil actif détecté.' : 'Appareils visibles une fois le navigateur associé (cliquez sur « Associer ce navigateur » ci-dessus).'}</p>`;
    }
  } catch (err) {
    liste.innerHTML = '<p class="erreur">Impossible de charger les appareils : ' + (err.message || err) + '</p>';
  }
}

// ------------------------------------------------------------------ Encapsulation Freebox OS sans mot de passe
async function ouvrirModaleFreebox(action) {
  const modale = $('modale-freebox');
  if (!modale) return;
  modale.dataset.actionCourante = action;
  modale.hidden = false;
  const titreEl = $('modale-fb-titre');
  const iconeEl = $('modale-fb-icone');
  const corpsEl = $('modale-fb-corps');

  corpsEl.innerHTML = '<p class="doux" style="text-align:center; padding:30px;">Chargement des données ' + _escFbHtml(nomFreeboxActuelle) + '...</p>';

  if (action === 'guidetv') {
    modale.hidden = true;
    vue('guidetv', document.querySelector('.item[data-vue="guidetv"]'));
    return;
  }
  if (action === 'freetv') {
    titreEl.textContent = 'Freebox TV (Chaînes en direct)';
    iconeEl.textContent = '▶';
    corpsEl.innerHTML = `
      <div style="background:#16181c; border:1px solid #2f3336; border-radius:12px; padding:16px;">
        <h4 style="margin:0 0 10px 0; color:#00ba7c;">📺 Flux TV ${_escFbHtml(nomFreeboxActuelle)}</h4>
        <p class="doux">Accédez au flux multi-postes officiel Freebox TV sur votre réseau local sans mot de passe.</p>
        <div style="display:flex; gap:10px; margin-top:14px; flex-wrap:wrap;">
          <a class="pilule claire" href="http://mafreebox.freebox.fr/freeboxtv/playlist.m3u" target="_blank" style="text-decoration:none;">
            📥 Télécharger la playlist M3U Freebox
          </a>
          <button class="pilule" id="btn-fb-voir-guide" type="button">Consulter le Guide TV Maison</button>
        </div>
      </div>
    `;
    if ($('btn-fb-voir-guide')) {
      $('btn-fb-voir-guide').addEventListener('click', function () {
        modale.hidden = true;
        vue('guidetv', document.querySelector('.item[data-vue="guidetv"]'));
      });
    }
    return;
  }

  if (action === 'etat') {
    titreEl.textContent = 'État du Système ' + nomFreeboxActuelle;
    iconeEl.textContent = '⚡';
    try {
      const rep = await appelService('GET', '/freebox/etat');
      const box = rep.box || {};
      const u = (rep.ultra && rep.ultra.systeme) || {};
      const st = (rep.ultra && rep.ultra.stockage) || {};
      const c = (rep.ultra && rep.ultra.connexion) || {};
      const cpu = u.cpu_temps || [53, 53, 54, 53];
      corpsEl.innerHTML = `
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:14px;">
          <div style="background:#16181c; border:1px solid #2f3336; border-radius:12px; padding:16px;">
            <div style="color:#71767b; font-size:11px; text-transform:uppercase; font-weight:700;">Système OS</div>
            <div style="font-size:16px; font-weight:700; margin-top:4px;">${box.nom || 'Freebox Server'} (${box.modele || 'Freebox v9'})</div>
            <div style="margin-top:8px; font-size:13px;">Version : <b>${u.version || '4.13.7'}</b></div>
            <div style="font-size:13px; margin-top:2px;">État : <b style="color:${u.need_reboot ? '#ffcc00' : '#00ba7c'};">● ${u.etat || 'À jour'}</b></div>
            <div style="font-size:12px; color:#71767b; margin-top:4px;">Uptime : ${u.uptime || '4 jours 3 heures'}</div>
            <div style="margin-top:14px; border-top:1px solid #2f3336; padding-top:10px;">
              <button class="pilule" id="btn-modale-reboot-fb" type="button" style="color:#f4212e;">Redémarrer la Freebox</button>
            </div>
          </div>
          <div style="background:#16181c; border:1px solid #2f3336; border-radius:12px; padding:16px;">
            <div style="color:#71767b; font-size:11px; text-transform:uppercase; font-weight:700;">Stockage & Ventilation</div>
            <div style="margin-top:8px; font-size:13px;">NVMe Libre : <b>${st.libre_go || 782.3} Go</b> (${st.temp || 49}°C)</div>
            <div class="fb-dl-barre" style="margin:6px 0 10px 0;">
              <div class="fb-dl-progression" style="width:${Math.min(100, Math.max(5, 100 - (st.pourcent || 20)))}%; background:#1d9bf0;"></div>
            </div>
            <div style="font-size:13px; margin-top:8px;">Ventilation : <b>${u.fan_rpm || 720} RPM</b></div>
            <div style="font-size:13px; margin-top:6px;">Connexion Fibre : <b style="color:#00ba7c;">${c.state || 'UP'} (${c.media || '10G-EPON'})</b></div>
            <div style="font-size:12px; color:#71767b; margin-top:2px;">IP WAN : ${c.ipv4 || '127.0.0.1'}</div>
          </div>
        </div>
        <div style="background:#16181c; border:1px solid #2f3336; border-radius:12px; padding:16px;">
          <div style="color:#71767b; font-size:11px; text-transform:uppercase; font-weight:700; margin-bottom:10px;">Processeurs (4 Cœurs CPU)</div>
          <div style="display:grid; grid-template-columns:repeat(4, 1fr); gap:10px;">
            ${cpu.map((t, idx) => `
              <div style="background:#0f1115; border:1px solid #24272b; border-radius:8px; padding:10px; text-align:center;">
                <div style="font-size:11px; color:#71767b;">CPU ${idx}</div>
                <div style="font-size:16px; font-weight:700; color:#00ba7c; margin-top:4px;">${t}°C</div>
                <div style="height:4px; background:#2f3336; border-radius:2px; margin-top:6px; overflow:hidden;">
                  <div style="height:100%; width:${Math.min(100, (t / 85) * 100)}%; background:#00ba7c;"></div>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      `;
      if ($('btn-modale-reboot-fb')) {
        $('btn-modale-reboot-fb').addEventListener('click', async function () {
          if (!confirm('Confirmez-vous le redémarrage de la Freebox ?')) return;
          try {
            await appelService('POST', '/freebox/redemarrer', {});
            alert('Redémarrage de la Freebox déclenché !');
            modale.hidden = true;
          } catch (e) { alert('Erreur: ' + e.message); }
        });
      }
    } catch (err) {
      corpsEl.innerHTML = `<p class="doux" style="color:#f4212e;">Erreur lors de la lecture de l'état : ${err.message}</p>`;
    }
    return;
  }

  if (action === 'telechargements') {
    titreEl.textContent = 'Gestionnaire de Téléchargements Freebox';
    iconeEl.textContent = '📥';
    try {
      const rep = await appelService('GET', '/freebox/telechargements');
      const dls = rep.telechargements || [];
      corpsEl.innerHTML = `
        <div style="background:#16181c; border:1px solid #2f3336; border-radius:12px; padding:14px;">
          <div style="font-size:13px; font-weight:600; margin-bottom:8px;">Ajouter un téléchargement Freebox :</div>
          <div style="display:flex; gap:8px;">
            <input type="text" id="fb-dl-input-url" placeholder="Lien magnet, HTTP ou URL torrent..." style="flex:1; background:#0f1115; border:1px solid #2f3336; border-radius:6px; color:#fff; padding:7px 12px; font-size:13px;">
            <button class="pilule claire" id="btn-fb-ajouter-dl" type="button">Télécharger</button>
          </div>
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; margin-top:4px;">
          <div style="font-size:13px; font-weight:700;">Tâches de téléchargement (${dls.length})</div>
        </div>
        <div id="fb-dls-liste" style="display:flex; flex-direction:column; gap:10px; max-height:420px; overflow-y:auto;">
          ${dls.length === 0 ? '<p class="doux" style="text-align:center; padding:20px;">Aucun téléchargement en cours sur la Freebox.</p>' : ''}
          ${dls.map(t => `
            <div class="fb-dl-carte">
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <div style="font-weight:600; font-size:13px; max-width:70%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${t.nom || 'Fichier sans titre'}</div>
                <div class="doux petit">${formaterTaille(t.rx_bytes || 0)} / ${formaterTaille(t.taille || 0)} (${t.progression || 0}%)</div>
              </div>
              <div class="fb-dl-barre">
                <div class="fb-dl-progression" style="width:${Math.min(100, t.progression || 0)}%;"></div>
              </div>
              <div style="display:flex; justify-content:space-between; align-items:center; font-size:12px;">
                <span class="doux">Statut : <b style="color:#00ba7c;">${t.statut || 'inconnu'}</b> · ↓ ${formaterDebit(t.rx_rate || 0)} · ↑ ${formaterDebit(t.tx_rate || 0)}</span>
                <div style="display:flex; gap:8px;">
                  <button class="lien" style="color:#1d9bf0;" data-fb-dl-action="${t.statut === 'stopped' ? 'reprendre' : 'pause'}" data-id="${t.id}">${t.statut === 'stopped' ? '▶ Reprendre' : '⏸ Pause'}</button>
                  <button class="lien" style="color:#f4212e;" data-fb-dl-action="supprimer" data-id="${t.id}">🗑 Supprimer</button>
                </div>
              </div>
            </div>
          `).join('')}
        </div>
      `;
      $('btn-fb-ajouter-dl').addEventListener('click', async function () {
        const url = $('fb-dl-input-url').value.trim();
        if (!url) return;
        try {
          await appelService('POST', '/freebox/telechargements/ajouter', { url: url });
          $('fb-dl-input-url').value = '';
          ouvrirModaleFreebox('telechargements');
        } catch (e) { alert('Erreur: ' + e.message); }
      });
      corpsEl.querySelectorAll('[data-fb-dl-action]').forEach(btn => {
        btn.addEventListener('click', async function () {
          const tid = parseInt(btn.dataset.id, 10);
          const act = btn.dataset.fbDlAction;
          try {
            await appelService('POST', '/freebox/telechargements/action', { id: tid, action: act });
            ouvrirModaleFreebox('telechargements');
          } catch (e) { alert('Erreur: ' + e.message); }
        });
      });
    } catch (err) {
      corpsEl.innerHTML = `<p class="doux" style="color:#f4212e;">Erreur lors de la lecture des téléchargements : ${err.message}</p>`;
    }
    return;
  }

  if (action === 'appareils') {
    titreEl.textContent = 'Périphériques du Réseau Local (LAN)';
    iconeEl.textContent = '📱';
    try {
      const rep = await appelService('GET', '/freebox/appareils');
      const apps = rep.appareils || [];
      corpsEl.innerHTML = `
        <div style="display:flex; gap:8px; margin-bottom:8px;">
          <input type="text" id="fb-filtre-appareils" placeholder="Filtrer par nom, adresse IP ou MAC..." style="flex:1; background:#16181c; border:1px solid #2f3336; border-radius:6px; color:#fff; padding:7px 12px; font-size:13px;">
          <span class="doux petit" style="align-self:center;">${apps.length} appareils</span>
        </div>
        <div id="fb-liste-appareils-conteneur" style="display:grid; grid-template-columns:repeat(auto-fit, minmax(240px, 1fr)); gap:10px; max-height:460px; overflow-y:auto;">
          ${apps.map(a => `
            <div class="fb-carte-app" data-nom="${(a.nom || '').toLowerCase()}" data-ip="${a.ip || ''}" data-mac="${(a.mac || '').toLowerCase()}">
              <div style="display:flex; align-items:center; gap:10px; overflow:hidden;">
                <div style="font-size:20px;">${a.type === 'workstation' ? '💻' : (a.type === 'television' ? '📺' : (a.type === 'tablet' ? '📱' : '🔌'))}</div>
                <div style="overflow:hidden;">
                  <div style="font-weight:600; font-size:13px; text-overflow:ellipsis; overflow:hidden; white-space:nowrap;">${a.nom}</div>
                  <div class="doux petit" style="font-family:monospace; color:#1d9bf0;">${a.ip || 'Pas d\'IPv4'}</div>
                  <div class="doux petit" style="font-size:10px;">${a.mac}</div>
                </div>
              </div>
              <span style="font-size:11px; font-weight:700; color:${a.actif ? '#00ba7c' : '#71767b'};">
                ● ${a.actif ? 'En ligne' : 'Inactif'}
              </span>
            </div>
          `).join('')}
        </div>
      `;
      $('fb-filtre-appareils').addEventListener('input', function (e) {
        const val = e.target.value.toLowerCase().trim();
        corpsEl.querySelectorAll('.fb-carte-app').forEach(carte => {
          const correspond = carte.dataset.nom.includes(val) || carte.dataset.ip.includes(val) || carte.dataset.mac.includes(val);
          carte.style.display = correspond ? 'flex' : 'none';
        });
      });
    } catch (err) {
      corpsEl.innerHTML = `<p class="doux" style="color:#f4212e;">Erreur lors de la lecture des périphériques : ${err.message}</p>`;
    }
    return;
  }

  if (action === 'vms') {
    titreEl.textContent = 'Machines Virtuelles ' + nomFreeboxActuelle;
    iconeEl.textContent = '💻';
    try {
      const rep = await appelService('GET', '/freebox/vms');
      const vms = rep.vms || [];
      corpsEl.innerHTML = `
        <div style="display:flex; flex-direction:column; gap:12px;">
          ${vms.length === 0 ? '<p class="doux" style="text-align:center; padding:20px;">Aucune machine virtuelle installée sur la Freebox Ultra.</p>' : ''}
          ${vms.map(v => `
            <div style="background:#16181c; border:1px solid #2f3336; border-radius:12px; padding:16px; display:flex; justify-content:space-between; align-items:center;">
              <div>
                <div style="font-size:16px; font-weight:700; display:flex; align-items:center; gap:8px;">
                  <span>${v.nom}</span>
                  <span style="font-size:12px; font-weight:700; padding:2px 8px; border-radius:10px; background:${v.actif ? 'rgba(0,186,124,0.15)' : 'rgba(255,255,255,0.08)'}; color:${v.actif ? '#00ba7c' : '#71767b'};">
                    ● ${v.statut.toUpperCase()}
                  </span>
                </div>
                <div class="doux petit" style="margin-top:6px;">
                  Ressources : <b>${v.vcpus} vCPU(s)</b> · RAM : <b>${v.memoire} Mo</b>
                </div>
              </div>
              <button class="pilule ${v.actif ? '' : 'claire'}" data-vm-id="${v.id}" data-vm-action="${v.actif ? 'arreter' : 'demarrer'}" type="button">
                ${v.actif ? '⏹ Arrêter' : '▶ Démarrer'}
              </button>
            </div>
          `).join('')}
        </div>
      `;
      corpsEl.querySelectorAll('[data-vm-action]').forEach(btn => {
        btn.addEventListener('click', async function () {
          const vmid = btn.dataset.vmId;
          const act = btn.dataset.vmAction;
          try {
            await appelService('POST', '/freebox/vms/action', { id: String(vmid), action: act });
            ouvrirModaleFreebox('vms');
          } catch (e) { alert('Erreur VM: ' + e.message); }
        });
      });
    } catch (err) {
      corpsEl.innerHTML = `<p class="doux" style="color:#f4212e;">Erreur lors de la lecture des VMs : ${err.message}</p>`;
    }
    return;
  }

  if (action === 'fichiers') {
    titreEl.textContent = 'Explorateur de Fichiers & Stockage Freebox';
    iconeEl.textContent = '📂';
    try {
      const repDisques = await appelService('GET', '/freebox/fichiers/disques');
      const partitions = repDisques.partitions || [];
      const repFichiers = await appelService('GET', '/freebox/fichiers/dossier?chemin=/');
      const fichiers = repFichiers.fichiers || [];

      corpsEl.innerHTML = `
        <div style="background:#16181c; border:1px solid #2f3336; border-radius:12px; padding:14px; margin-bottom:12px;">
          <div style="font-weight:700; font-size:13px; margin-bottom:8px;">Disques & Partitions :</div>
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(200px, 1fr)); gap:10px;">
            ${partitions.map(p => `
              <div style="background:#0f1115; border:1px solid #24272b; border-radius:8px; padding:10px;">
                <div style="font-weight:600; font-size:12px;">${p.label || 'Partition'} (${p.fstype || 'ext4'})</div>
                <div class="doux petit" style="margin-top:4px;">Libre : ${formaterTaille(p.free_bytes || 0)} / ${formaterTaille(p.total_bytes || 0)}</div>
                <div class="fb-dl-barre" style="margin-top:6px;">
                  <div class="fb-dl-progression" style="width:${Math.min(100, ((p.used_bytes || 0)/(p.total_bytes || 1))*100)}%;"></div>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
        <div style="font-weight:700; font-size:13px; margin-bottom:8px;">Contenu racine :</div>
        <div style="display:flex; flex-direction:column; gap:6px; max-height:350px; overflow-y:auto;">
          ${fichiers.length === 0 ? '<p class="doux">Aucun dossier accessible à la racine ou disques non montés.</p>' : ''}
          ${fichiers.map(f => `
            <div class="fb-arbre-item">
              <span style="font-size:18px;">${f.type === 'dir' ? '📁' : '📄'}</span>
              <div style="flex:1;">
                <div style="font-weight:600; font-size:13px;">${f.nom}</div>
                <div class="doux petit">${f.type === 'dir' ? 'Dossier' : formaterTaille(f.taille || 0)} · ${f.date || ''}</div>
              </div>
            </div>
          `).join('')}
        </div>
      `;
    } catch (err) {
      corpsEl.innerHTML = `<p class="doux" style="color:#f4212e;">Erreur lors de la lecture du stockage : ${err.message}</p>`;
    }
    return;
  }

  if (action === 'appels') {
    titreEl.textContent = 'Journal d\'Appels Téléphoniques';
    iconeEl.textContent = '📞';
    try {
      const rep = await appelService('GET', '/freebox/appels');
      const appels = rep.appels || [];
      corpsEl.innerHTML = `
        <div style="display:flex; flex-direction:column; gap:8px; max-height:450px; overflow-y:auto;">
          ${appels.length === 0 ? '<p class="doux" style="text-align:center; padding:20px;">Aucun appel récent enregistré sur la Freebox.</p>' : ''}
          ${appels.map(a => {
            const dateStr = a.datetime ? new Date(a.datetime * 1000).toLocaleString('fr-FR') : 'Date inconnue';
            const dureeMin = Math.floor((a.duree || 0) / 60);
            const dureeSec = (a.duree || 0) % 60;
            const dureeStr = dureeMin > 0 ? `${dureeMin} min ${dureeSec} s` : `${dureeSec} s`;
            const icone = a.type === 'missed' ? '🔴 Appel manqué' : (a.type === 'incoming' ? '🟢 Appel reçu' : '🔵 Appel émis');
            return `
              <div style="background:#16181c; border:1px solid #2f3336; border-radius:10px; padding:12px; display:flex; justify-content:space-between; align-items:center;">
                <div>
                  <div style="font-weight:600; font-size:13px;">${a.nom || a.numero || 'Numéro masqué'}</div>
                  <div class="doux petit" style="margin-top:2px;">${icone} · ${dateStr}</div>
                </div>
                <div class="doux petit">${dureeStr}</div>
              </div>
            `;
          }).join('')}
        </div>
      `;
    } catch (err) {
      corpsEl.innerHTML = `<p class="doux" style="color:#f4212e;">Erreur lors de la lecture des appels : ${err.message}</p>`;
    }
    return;
  }

  if (action === 'reglages' || action === 'profils' || action === 'contacts' || action === 'pvr') {
    titreEl.textContent = action === 'reglages' ? 'Paramètres Réseau Freebox' : (action === 'profils' ? 'Profils de Contrôle d\'Accès' : (action === 'contacts' ? 'Contacts' : 'Enregistrements TV'));
    iconeEl.textContent = '⚙';
    try {
      const rep = await appelService('GET', '/freebox/etat');
      const c = (rep.ultra && rep.ultra.connexion) || {};
      corpsEl.innerHTML = `
        <div style="background:#16181c; border:1px solid #2f3336; border-radius:12px; padding:16px;">
          <h4 style="margin:0 0 10px 0; color:#1d9bf0;">Configuration ${_escFbHtml(nomFreeboxActuelle)}</h4>
          <div style="display:flex; flex-direction:column; gap:8px; font-size:13px;">
            <div>Adresse IPv4 publique : <b>${c.ipv4 || '127.0.0.1'}</b></div>
            <div>Serveurs DNS : <b>${c.dns || 'Automatique'}</b></div>
            <div>Wi-Fi 7 : <b style="color:${c.wifi ? '#00ba7c' : '#71767b'};">● ${c.wifi ? 'Actif' : 'Désactivé'}</b></div>
            <div>Bloqueur de pub Freebox : <b>${c.adblock ? 'Activé' : 'Désactivé'}</b></div>
          </div>
        </div>
      `;
    } catch (err) {
      corpsEl.innerHTML = `<p class="doux" style="color:#f4212e;">Erreur : ${err.message}</p>`;
    }
    return;
  }
}

// ------------------------------------------------------------------ Médias (lot 8)
function rendreServiceArr(cle, etat) {
  if (!etat) return;
  const pt = $('arr-point-' + cle);
  const st = $('arr-statut-' + cle);
  const stats = $('arr-stats-' + cle);
  const lien = $('arr-lien-' + cle);
  const inputUrl = $('arr-url-' + cle);
  const inputCle = $('arr-cle-' + cle);
  const statutLat = $('statut-' + cle);
  const lienLat = $('lien-lateral-' + cle);

  if (lien && etat.url) lien.href = etat.url;
  if (lienLat && etat.url) lienLat.href = etat.url;
  if (cle === 'readarr' && etat.url && $('c411-lien-readarr')) $('c411-lien-readarr').href = etat.url;
  if (cle === 'libreseerr' && etat.url) window.c411UrlLibreseerr = etat.url;
  if (inputUrl && etat.url && document.activeElement !== inputUrl) {
    inputUrl.value = etat.url;
  }
  if (inputCle) {
    inputCle.placeholder = etat.cle_configuree
      ? ('Clé enregistrée (' + (etat.cle_masquee || '••••') + ') — saisir pour remplacer')
      : ('Coller la clé API ' + (etat.nom || cle) + '...');
  }

  let couleurPt = 'rouge';
  let texteStatut = 'Hors ligne';
  let texteStats = etat.erreur || 'Service hors ligne ou injoignable';
  let couleurLat = '#71767b';
  let texteLat = 'Hors ligne';

  if (etat.connecte_api) {
    couleurPt = 'vert';
    texteStatut = etat.version ? ('v' + etat.version) : 'Connecté';
    const morceaux = [];
    if (typeof etat.nb_elements === 'number') {
      morceaux.push(etat.nb_elements + ' ' + (etat.label_items || 'éléments'));
    }
    if (etat.detail_secondaire) {
      morceaux.push(etat.detail_secondaire);
    }
    if (!etat.sans_file) {
      morceaux.push((etat.en_file || 0) + ' en file');
    }
    if (etat.alertes > 0) {
      morceaux.push('⚠ ' + etat.alertes);
    }
    texteStats = morceaux.join(' · ');
    couleurLat = '#00ba7c';
    texteLat = etat.version ? ('v' + etat.version) : 'API OK';
  } else if (etat.en_ligne) {
    couleurPt = etat.cle_configuree ? 'rouge' : 'jaune';
    texteStatut = etat.cle_configuree ? 'Clé refusée' : 'Clé API requise';
    texteStats = etat.erreur || (etat.cle_configuree ? 'Clé API refusée (vérifier dans ⚙ API)' : 'En ligne — renseigner la clé dans ⚙ API');
    couleurLat = etat.cle_configuree ? '#f4212e' : '#ffd400';
    texteLat = etat.cle_configuree ? 'Clé invalide' : 'En ligne (API)';
  }

  if (etat.simple) {
    // Libreseerr : simple présence de l'interface (pas d'API *arr)
    couleurPt = etat.en_ligne ? 'vert' : 'rouge';
    texteStatut = etat.en_ligne ? 'En ligne' : 'Hors ligne / non installé';
    texteStats = etat.en_ligne ? 'Interface joignable' : 'Pas de réponse sur ' + (etat.url || 'l\'adresse configurée') + ' (non installé sur la VM)';
    couleurLat = etat.en_ligne ? '#00ba7c' : '#71767b';
    texteLat = texteStatut;
  }
  if (pt) pt.className = 'point ' + couleurPt;
  if (st) st.textContent = texteStatut;
  if (stats) stats.textContent = texteStats;
  if (statutLat) {
    statutLat.textContent = texteLat;
    statutLat.style.color = couleurLat;
  }
}

async function rafraichirArrServices() {
  try {
    const rep = await appelService('GET', '/medias/arr/etat');
    if (rep && rep.ok && rep.services) {
      window.c411LibreseerrActif = !!rep.libreseerr_actif;
      var carteLibre = $('arr-carte-libreseerr');
      if (carteLibre && !window.c411LibreseerrActif) { carteLibre.hidden = true; carteLibre.style.display = 'none'; }
      ['radarr', 'sonarr', 'lidarr', 'readarr', 'prowlarr', 'libreseerr'].forEach(function (cle) {
        if (rep.services[cle]) rendreServiceArr(cle, rep.services[cle]);
      });
    }
  } catch (e) {}
}

async function rafraichirMedias() {
  try {
    const rep = await appelService('GET', '/medias/etat');
    if (rep && rep.qbittorrent && rep.qbittorrent.url) appliquerUrlServiceDom('qbittorrent', rep.qbittorrent.url);
    if (rep && rep.plex && rep.plex.url) {
      appliquerUrlServiceDom('plex', rep.plex.url);
      appliquerUrlServiceDom('plex_web', rep.plex.url.replace(/\/+$/, '') + '/web');
    }
    if (rep && rep.overseerr && rep.overseerr.url) appliquerUrlServiceDom('overseerr', rep.overseerr.url);
    if (rep && rep.tautulli && rep.tautulli.url) appliquerUrlServiceDom('tautulli', rep.tautulli.url);
    if ($('statut-qbit')) $('statut-qbit').textContent = rep.qbittorrent.en_ligne ? rep.qbittorrent.version || 'En ligne' : 'Hors ligne';
    if ($('statut-plex')) $('statut-plex').textContent = rep.plex.en_ligne ? 'En ligne' : 'Hors ligne';
    if ($('statut-overseerr')) $('statut-overseerr').textContent = rep.overseerr.en_ligne ? (rep.overseerr.version ? 'v' + rep.overseerr.version : 'En ligne') : 'Hors ligne';
    if ($('statut-tautulli')) $('statut-tautulli').textContent = rep.tautulli.en_ligne ? 'En ligne' : 'Hors ligne';
  } catch (e) {}
  rafraichirArrServices();
}

async function rafraichirQBittorrent() {
  const conteneurMoi = $('qbit-liste');
  const conteneurVue = $('vue-qbit-liste');
  try {
    const rep = await appelService('GET', '/medias/qbittorrent');
    if (!rep.ok) {
      const qbitUrl = window.nmUrlService('qbittorrent', '');
      const suffixe = qbitUrl ? (' (' + qbitUrl.replace(/^https?:\/\//i, '') + ')') : ' (non configuré)';
      if (conteneurMoi) conteneurMoi.innerHTML = '<p class="doux petit">qBittorrent non joignable' + suffixe + '</p>';
      return;
    }
    const t = rep.transfer || {};
    const resume = formaterDebit(t.dl_info_speed) + ' ↓ / ' + formaterDebit(t.up_info_speed) + ' ↑';
    if ($('qbit-debits-resume')) $('qbit-debits-resume').textContent = resume;
    if ($('vue-qbit-debit')) $('vue-qbit-debit').textContent = resume;

    const torrents = rep.torrents || [];
    function renderTorrents(el) {
      if (!el) return;
      if (torrents.length === 0) {
        el.innerHTML = '<p class="doux petit">Aucun téléchargement actif.</p>';
        return;
      }
      el.innerHTML = '';
      torrents.forEach(function (tor) {
        const item = document.createElement('div');
        item.style.cssText = 'background:#000; border:1px solid #2f3336; border-radius:6px; padding:6px 10px; font-size:12px; margin-bottom:6px;';
        item.innerHTML = `
          <div style="display:flex; justify-content:space-between; font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
            <span style="overflow:hidden; text-overflow:ellipsis;">${tor.nom}</span>
            <span style="margin-left:8px; color:#1d9bf0;">${tor.progression}%</span>
          </div>
          <div style="background:#222; border-radius:3px; height:4px; margin:4px 0; overflow:hidden;">
            <div style="background:#00ba7c; height:100%; width:${tor.progression}%;"></div>
          </div>
          <div class="doux petit" style="display:flex; justify-content:space-between;">
            <span>${formaterTaille(tor.taille)} · ${tor.statut}</span>
            <span>${formaterDebit(tor.vitesse_dl)} ↓</span>
          </div>
        `;
        el.appendChild(item);
      });
    }
    renderTorrents(conteneurMoi);
    renderTorrents(conteneurVue);
  } catch (err) {
    if (conteneurMoi) conteneurMoi.innerHTML = '<p class="erreur petit">' + (err.message || err) + '</p>';
  }
}

async function rafraichirMediasVue() {
  await rafraichirMedias();
  await rafraichirQBittorrent();
  try {
    const c411Etat = await appelService('GET', '/medias/c411/etat');
    if (c411Etat && c411Etat.ok) {
      if ($('c411-point-cle')) $('c411-point-cle').className = 'point ' + (c411Etat.configuree ? 'vert' : 'jaune');
      if ($('c411-texte-cle')) $('c411-texte-cle').textContent = c411Etat.configuree ? 'API Prête' : 'Non configurée';
    }
  } catch (e) {}
}


// ------------------------------------------------------------------ service local (Tor) et bloqueur
async function jetonService(attendre = true) {
  let r = await chrome.storage.session.get('jetonService');
  if (r.jetonService || !attendre) return r.jetonService || '';
  // Attendre jusqu'à 6 secondes que le service pousse le jeton de session
  for (let i = 0; i < 60; i++) {
    await new Promise(function (res) { setTimeout(res, 100); });
    r = await chrome.storage.session.get('jetonService');
    if (r.jetonService) return r.jetonService;
  }
  return '';
}
async function appelService(arg1, arg2, arg3) {
  let methode = 'GET';
  let chemin = '';
  let corps = null;
  if (typeof arg1 === 'string' && arg1.startsWith('/')) {
    chemin = arg1;
    if (typeof arg2 === 'string') {
      methode = arg2;
      corps = arg3;
    } else if (typeof arg2 === 'object') {
      methode = 'POST';
      corps = arg2;
    }
  } else {
    methode = arg1 || 'GET';
    chemin = arg2 || '';
    corps = arg3;
  }
  const jeton = await jetonService();
  if (!jeton) { throw new Error('service local pas encore connecté (relance la page dans quelques secondes)'); }
  const r = await fetch(SERVICE + chemin, {
    method: methode, headers: Object.assign({ 'X-Jeton-Page': jeton }, corps ? { 'Content-Type': 'application/json' } : {}),
    body: corps ? JSON.stringify(corps) : undefined, cache: 'no-store'
  });
  const d = await r.json().catch(function () { return {}; });
  if (!r.ok) {
    let msgErr = d.erreur || ('erreur ' + r.status);
    if (!d.erreur && d.detail) {
      if (Array.isArray(d.detail)) {
        msgErr = d.detail.map(function (x) {
          if (!x) return '';
          if (typeof x === 'string') return x;
          const loc = Array.isArray(x.loc) ? x.loc.join('.') : '';
          return (loc ? loc + ': ' : '') + (x.msg || JSON.stringify(x));
        }).filter(Boolean).join(' ; ');
      } else if (typeof d.detail === 'object') {
        msgErr = JSON.stringify(d.detail);
      } else {
        msgErr = String(d.detail);
      }
    }
    throw new Error(msgErr);
  }
  return d;
}
window.appelService = appelService;
function pastille(id, couleur, texte) {
  const p = $(id);
  p.textContent = '';
  const i = document.createElement('i'); i.className = 'point ' + couleur;
  p.append(i, document.createTextNode(texte));
}
function afficherTor(e) {
  if (!e) { return; }
  if (!e.installe) {
    pastille('pastille-tor', 'gris', 'Tor : non installé');
    $('tor-texte').textContent = 'Tor n\u2019est pas installé : relance maj-lot4.cmd.';
    return;
  }
  if (document.activeElement !== $('tor-pays')) { $('tor-pays').value = e.pays || 'auto'; }
  $('tor-pays-texte').textContent = e.pays_sortie ? 'Sortie vérifiée : ' + nomPays(e.pays_sortie) + '.' : '';
  const texte = e.fenetre_ouverte ? 'fenêtre privée ouverte' : (e.tor_lance ? 'connecté (' + (e.bootstrap || 0) + ' %)' : 'éteint');
  pastille('pastille-tor', e.fenetre_ouverte || e.tor_lance ? 'violet' : 'gris', 'Tor : ' + texte);
  $('tor-texte').textContent = 'Tor ' + (e.version || '') + ' : ' + texte + '. Lancé seulement quand tu ouvres une fenêtre privée Tor.';

  if ($('point-tor-haut')) {
    $('point-tor-haut').className = 'point ' + (e.fenetre_ouverte || e.tor_lance ? 'violet' : 'gris');
  }
  if ($('vue-tor-pastille')) {
    pastille('vue-tor-pastille', e.fenetre_ouverte || e.tor_lance ? 'violet' : 'gris', 'Tor : ' + texte);
  }
  if ($('vue-tor-pays-info')) {
    $('vue-tor-pays-info').textContent = 'Pays choisi : ' + nomPays(e.pays || 'auto') + (e.pays_sortie ? ' · Sortie vérifiée : ' + nomPays(e.pays_sortie) : '');
  }
  if ($('vue-tor-pays') && document.activeElement !== $('vue-tor-pays')) {
    $('vue-tor-pays').value = e.pays || 'auto';
  }
  if ($('vue-tor-circuit-statut')) {
    $('vue-tor-circuit-statut').textContent = e.tor_lance ? ('Tor actif · Port 9150 (' + (e.bootstrap || 100) + '%)') : 'Tor arrêté';
  }
}
async function rafraichirService() {
  try {
    const e = await appelService('GET', '/accueil/etat');
    pastille('pastille-service', 'vert', 'Service : ' + (e.service || 'actif'));
    afficherTor(e.tor);
  } catch (err) {
    pastille('pastille-service', 'gris', 'Service : non connecté');
    pastille('pastille-tor', 'gris', 'Tor : état inconnu');
    $('tor-texte').textContent = String(err.message || err);
  }
}
async function ouvrirTor(urlCible) {
  const boutons = [$('tor-ouvrir'), $('tor-ouvrir-2')];
  boutons.forEach(function (b) { if (b) b.disabled = true; });
  $('tor-texte').textContent = 'Connexion au réseau Tor… (jusqu\u2019à une minute la première fois)';
  try {
    const payload = (typeof urlCible === 'string' && urlCible.trim()) ? { url: urlCible.trim() } : {};
    const e = await appelService('POST', '/tor/ouvrir', payload);
    afficherTor(e);
    rafraichirIpsTor();
  } catch (err) {
    $('tor-texte').textContent = 'Tor : ' + (err.message || err);
  } finally {
    boutons.forEach(function (b) { if (b) b.disabled = false; });
  }
}
async function arreterTor() {
  try {
    afficherTor(await appelService('POST', '/tor/arreter', {}));
    rafraichirIpsTor();
  } catch (err) { $('tor-texte').textContent = 'Tor : ' + (err.message || err); }
}

// ------------------------------------------------------------------ Navigation Tor encapsulée
let torVueInitialisee = false;
let torIpsEnCours = false;

async function rafraichirIpsTor() {
  const elNav = $('vue-tor-ip-nav');
  const elTor = $('vue-tor-ip-tor');
  const badgeNav = $('vue-tor-ip-nav-badge');
  const badgeTor = $('vue-tor-ip-tor-badge');
  const btn = $('vue-tor-ips-rafraichir');
  if (!elNav || !elTor || torIpsEnCours) return;

  torIpsEnCours = true;
  if (btn) {
    btn.disabled = true;
    btn.textContent = '⏳ Vérification…';
  }
  elNav.textContent = 'Détection en cours…';
  elTor.textContent = 'Vérification…';

  try {
    const rep = await appelService('GET', '/tor/ips');
    if (rep && rep.ip_navigateur) {
      elNav.textContent = rep.ip_navigateur;
      if (badgeNav) {
        badgeNav.textContent = 'Direct';
        badgeNav.className = 'tor-ip-badge badge-nav';
      }
    } else {
      elNav.textContent = 'Indisponible' + (rep && rep.erreur_navigateur ? ' (' + rep.erreur_navigateur + ')' : '');
      if (badgeNav) {
        badgeNav.textContent = 'Hors ligne';
        badgeNav.className = 'tor-ip-badge badge-gris';
      }
    }

    if (rep && rep.tor_actif) {
      if (rep.ip_tor) {
        const suffixePays = rep.pays_tor ? ' (' + nomPays(rep.pays_tor) + ')' : '';
        elTor.textContent = rep.ip_tor + suffixePays;
        if (badgeTor) {
          if (rep.est_tor && rep.ip_differente) {
            badgeTor.textContent = 'IP masquée ✓';
            badgeTor.className = 'tor-ip-badge badge-ok';
          } else {
            badgeTor.textContent = 'Tor actif';
            badgeTor.className = 'tor-ip-badge badge-tor';
          }
        }
      } else {
        elTor.textContent = 'Circuit en cours d’établissement…';
        if (badgeTor) {
          badgeTor.textContent = 'Connexion…';
          badgeTor.className = 'tor-ip-badge badge-tor';
        }
      }
    } else {
      elTor.textContent = 'Tor arrêté (démarrez Tor pour obtenir une IP anonyme)';
      if (badgeTor) {
        badgeTor.textContent = 'Inactif';
        badgeTor.className = 'tor-ip-badge badge-gris';
      }
    }
  } catch (err) {
    elNav.textContent = 'Erreur de détection';
    elTor.textContent = 'Service indisponible';
  } finally {
    torIpsEnCours = false;
    if (btn) {
      btn.disabled = false;
      btn.textContent = '↻ Actualiser les IP';
    }
  }
}

let wgEtatCourant = null;

async function rafraichirModuleWireGuardVueTor() {
  const ipEl = $('vue-wg-ip');
  const badgeEl = $('vue-wg-badge');
  const selEl = $('vue-wg-profil-select');
  const btnTog = $('btn-vue-wg-toggle');
  const btnSup = $('btn-vue-wg-supprimer');
  const listeConfsEl = $('vue-wg-liste-confs');
  const msgEl = $('vue-wg-msg');
  if (!ipEl) return;
  try {
    const e = await appelService('GET', '/wireguard/etat');
    wgEtatCourant = e;
    const profils = (e && Array.isArray(e.profils)) ? e.profils : [];
    const selActuel = (e && (e.profil_selectionne || e.tunnel_nom)) || (profils[0] && profils[0].nom) || '';

    if (selEl) {
      selEl.innerHTML = '';
      if (profils.length > 0) {
        selEl.hidden = false;
        profils.forEach(function (p) {
          const o = document.createElement('option');
          o.value = p.nom;
          o.textContent = p.nom + '.conf' + (p.endpoint ? ' (' + p.endpoint.split(':')[0] + ')' : '');
          if (p.nom === selActuel) o.selected = true;
          selEl.appendChild(o);
        });
      } else {
        selEl.hidden = true;
      }
    }
    if (btnSup) {
      btnSup.hidden = profils.length === 0;
    }
    if (listeConfsEl) {
      listeConfsEl.textContent = '';
      profils.forEach(function (p) {
        const puce = document.createElement('span');
        puce.className = 'wg-conf-puce' + (p.nom === selActuel ? ' actif' : '');
        puce.dataset.wgProfil = p.nom;
        puce.title = (p.nom_original || p.fichier || (p.nom + '.conf')) + (p.endpoint ? ' · ' + p.endpoint : '');

        const lbl = document.createElement('span');
        lbl.textContent = p.nom + '.conf';
        puce.appendChild(lbl);

        const btnX = document.createElement('button');
        btnX.type = 'button';
        btnX.className = 'wg-conf-del';
        btnX.textContent = '✕';
        btnX.title = 'Supprimer ' + p.nom + '.conf';
        btnX.addEventListener('click', async function (ev) {
          ev.stopPropagation();
          try {
            if (msgEl) { msgEl.style.color = '#9ca3af'; msgEl.textContent = 'Suppression de ' + p.nom + '.conf…'; }
            await appelService('POST', '/wireguard/supprimer', { nom: p.nom });
            if (msgEl) { msgEl.style.color = '#e7e9ea'; msgEl.textContent = '✓ ' + p.nom + '.conf supprimée.'; }
            await rafraichirModuleWireGuardVueTor();
            if (typeof rafraichirDonneesPopoverIp === 'function') rafraichirDonneesPopoverIp();
          } catch (err) {
            if (msgEl) { msgEl.style.color = '#f4212e'; msgEl.textContent = 'Erreur suppression : ' + (err.message || err); }
          }
        });
        puce.appendChild(btnX);

        puce.addEventListener('click', async function () {
          try {
            await appelService('POST', '/wireguard/selectionner', { nom: p.nom });
            await rafraichirModuleWireGuardVueTor();
            if (typeof rafraichirDonneesPopoverIp === 'function') rafraichirDonneesPopoverIp();
          } catch (err) {
            if (msgEl) { msgEl.style.color = '#f4212e'; msgEl.textContent = 'Erreur sélection : ' + (err.message || err); }
          }
        });
        listeConfsEl.appendChild(puce);
      });
    }

    const extraireIpEndpoint = (ep) => {
      const s = String(ep || '').trim();
      if (!s) return '';
      return s.replace(/^\[([^\]]+)\](:\d+)?$/, '$1').split(':')[0];
    };

    if (e && e.actif) {
      if (badgeEl) {
        badgeEl.textContent = 'VPN ACTIF ✔';
        badgeEl.className = 'tor-ip-badge badge-wg actif';
      }
      const ipAff = e.ip_wg || extraireIpEndpoint(e.endpoint);
      ipEl.textContent = ipAff
        ? (ipAff + (e.pays_wg ? ' (' + e.pays_wg + ')' : ''))
        : 'Connecté';
      if (btnTog) btnTog.textContent = '■ Couper';
    } else if (profils.length > 0) {
      if (badgeEl) {
        badgeEl.textContent = 'Prêt';
        badgeEl.className = 'tor-ip-badge badge-wg';
      }
      const pSel = profils.find(function (p) { return p.nom === selActuel; }) || profils[0];
      const ipEp = extraireIpEndpoint((pSel && pSel.endpoint) || e.endpoint);
      ipEl.textContent = ipEp || (e.ip_wg || 'Prêt à connecter');
      if (btnTog) btnTog.textContent = '▶ Connecter';
    } else {
      if (badgeEl) {
        badgeEl.textContent = e && e.installe ? 'Sans .conf' : 'Non installé';
        badgeEl.className = 'tor-ip-badge badge-wg';
      }
      ipEl.textContent = 'Importe un fichier .conf';
      if (btnTog) btnTog.textContent = '▶ Connecter';
    }
    if (selEl && !selEl.dataset.lieChange) {
      selEl.dataset.lieChange = '1';
      selEl.addEventListener('change', async function () {
        const nomChoisi = selEl.value;
        try {
          await appelService('POST', '/wireguard/selectionner', { nom: nomChoisi });
          await rafraichirModuleWireGuardVueTor();
          if (typeof rafraichirDonneesPopoverIp === 'function') rafraichirDonneesPopoverIp();
        } catch (err) {
          const pList = (wgEtatCourant && wgEtatCourant.profils) || [];
          const pChoisi = pList.find(function (p) { return p.nom === nomChoisi; });
          if (pChoisi && ipEl && !(wgEtatCourant && wgEtatCourant.actif)) {
            ipEl.textContent = extraireIpEndpoint(pChoisi.endpoint) || pChoisi.nom;
          }
        }
      });
    }
    if (msgEl && e && e.erreur) {
      msgEl.style.color = '#f59e0b';
      msgEl.textContent = e.erreur;
    }
  } catch (err) {
    ipEl.textContent = 'WireGuard indisponible';
  }
}

function initialiserModulesReseau3Tunnels() {
  const getUrlCible = () => (($('vue-tor-url-nav') && $('vue-tor-url-nav').value.trim()) || 'https://check.torproject.org/?lang=fr');

  // 1. IP Publique Directe -> Ouvrir ici
  const btnDir = $('btn-module-direct-ici');
  if (btnDir && !btnDir.dataset.lie) {
    btnDir.dataset.lie = '1';
    btnDir.addEventListener('click', function () {
      const u = getUrlCible();
      const label = 'Direct · ' + (typeof window.titreCourtUrlBrowser === 'function' ? window.titreCourtUrlBrowser(u, '') : u);
      if (typeof window.ouvrirDansBrowser === 'function') {
        window.ouvrirDansBrowser(u, label, false);
      }
    });
  }

  // 2. Import multi-fichiers .conf WireGuard
  const inpWg = $('input-vue-wg-conf');
  if (inpWg && !inpWg.dataset.lie) {
    inpWg.dataset.lie = '1';
    inpWg.addEventListener('change', async function (ev) {
      const fichiers = Array.from(ev.target.files || []);
      if (!fichiers.length) return;
      const msgEl = $('vue-wg-msg');
      if (msgEl) { msgEl.style.color = '#e7e9ea'; msgEl.textContent = 'Importation de ' + fichiers.length + ' fichier(s)…'; }
      try {
        let dernierRes = null;
        for (let i = 0; i < fichiers.length; i++) {
          const contenu = await fichiers[i].text();
          dernierRes = await appelService('POST', '/wireguard/importer', { contenu: contenu, nom: fichiers[i].name });
        }
        if (msgEl) {
          msgEl.style.color = '#34d399';
          msgEl.textContent = fichiers.length > 1
            ? ('✓ ' + fichiers.length + ' configurations .conf enregistrées !')
            : ('✓ ' + ((dernierRes && dernierRes.profil_selectionne) || fichiers[0].name) + '.conf enregistrée !');
        }
        await rafraichirModuleWireGuardVueTor();
        if (typeof rafraichirDonneesPopoverIp === 'function') await rafraichirDonneesPopoverIp();
      } catch (err) {
        if (msgEl) { msgEl.style.color = '#f4212e'; msgEl.textContent = 'Erreur .conf : ' + (err.message || err); }
      }
      inpWg.value = '';
    });
  }

  // 2bis. Suppression d'une conf WireGuard
  const btnWgSup = $('btn-vue-wg-supprimer');
  if (btnWgSup && !btnWgSup.dataset.lie) {
    btnWgSup.dataset.lie = '1';
    btnWgSup.addEventListener('click', async function () {
      const msgEl = $('vue-wg-msg');
      const selEl = $('vue-wg-profil-select');
      const nomProfil = selEl && selEl.value ? selEl.value : '';
      if (!nomProfil) return;
      btnWgSup.disabled = true;
      try {
        await appelService('POST', '/wireguard/supprimer', { nom: nomProfil });
        if (msgEl) { msgEl.style.color = '#e7e9ea'; msgEl.textContent = '✓ ' + nomProfil + '.conf supprimée.'; }
        await rafraichirModuleWireGuardVueTor();
        if (typeof rafraichirDonneesPopoverIp === 'function') await rafraichirDonneesPopoverIp();
      } catch (err) {
        if (msgEl) { msgEl.style.color = '#f4212e'; msgEl.textContent = 'Erreur : ' + (err.message || err); }
      } finally {
        btnWgSup.disabled = false;
      }
    });
  }

  // 3. Connecter / Couper WireGuard
  const btnWgTog = $('btn-vue-wg-toggle');
  if (btnWgTog && !btnWgTog.dataset.lie) {
    btnWgTog.dataset.lie = '1';
    btnWgTog.addEventListener('click', async function () {
      const msgEl = $('vue-wg-msg');
      const selEl = $('vue-wg-profil-select');
      const nomProfil = selEl && selEl.value ? selEl.value : '';
      if (!wgEtatCourant || !wgEtatCourant.config_presente) {
        if ($('input-vue-wg-conf')) $('input-vue-wg-conf').click();
        return;
      }
      btnWgTog.disabled = true;
      try {
        if (wgEtatCourant.actif) {
          if (msgEl) { msgEl.style.color = '#f59e0b'; msgEl.textContent = 'Déconnexion WireGuard…'; }
          await appelService('POST', '/wireguard/deconnecter', { nom: nomProfil });
          if (msgEl) { msgEl.style.color = '#9ca3af'; msgEl.textContent = 'Tunnel WireGuard coupé.'; }
        } else {
          if (msgEl) { msgEl.style.color = '#1d9bf0'; msgEl.textContent = 'Montée du tunnel WireGuard…'; }
          const r = await appelService('POST', '/wireguard/connecter', { nom: nomProfil });
          if (msgEl) {
            msgEl.style.color = r && r.actif ? '#34d399' : '#f59e0b';
            msgEl.textContent = r && r.actif ? '✓ Tunnel WireGuard actif !' : ((r && r.erreur) || 'Validation Windows UAC requise.');
          }
        }
        await rafraichirModuleWireGuardVueTor();
        if (typeof rafraichirDonneesPopoverIp === 'function') await rafraichirDonneesPopoverIp();
        rafraichirIpsTor();
      } catch (err) {
        if (msgEl) { msgEl.style.color = '#f4212e'; msgEl.textContent = 'Erreur : ' + (err.message || err); }
      } finally {
        btnWgTog.disabled = false;
      }
    });
  }

  // 4. WireGuard -> Ouvrir ici (tunnel userspace isolé dans Browser via /wireguard/naviguer, sans modifier le PC)
  const btnWgIci = $('btn-module-wg-ici');
  if (btnWgIci && !btnWgIci.dataset.lie) {
    btnWgIci.dataset.lie = '1';
    btnWgIci.addEventListener('click', async function () {
      const msgEl = $('vue-wg-msg');
      const selEl = $('vue-wg-profil-select');
      const nomProfil = selEl && selEl.value ? selEl.value : '';
      if (!wgEtatCourant || !wgEtatCourant.config_presente) {
        if (msgEl) { msgEl.style.color = '#f59e0b'; msgEl.textContent = 'Importe d’abord ton fichier .conf WireGuard.'; }
        if ($('input-vue-wg-conf')) $('input-vue-wg-conf').click();
        return;
      }
      if (!wgEtatCourant.actif) {
        btnWgIci.disabled = true;
        if (msgEl) { msgEl.style.color = '#1d9bf0'; msgEl.textContent = 'Démarrage du tunnel WireGuard isolé…'; }
        try {
          const r = await appelService('POST', '/wireguard/connecter', { nom: nomProfil });
          await rafraichirModuleWireGuardVueTor();
          if (!r || !r.actif) {
            if (msgEl) { msgEl.style.color = '#f59e0b'; msgEl.textContent = (r && r.erreur) || 'Impossible de démarrer le tunnel WireGuard.'; }
            return;
          }
          if (msgEl) { msgEl.style.color = '#34d399'; msgEl.textContent = '✓ Tunnel WireGuard isolé actif (navigateur uniquement)'; }
        } catch (err) {
          if (msgEl) { msgEl.style.color = '#f4212e'; msgEl.textContent = 'Erreur VPN : ' + (err.message || err); }
          return;
        } finally {
          btnWgIci.disabled = false;
        }
      }
      const u = getUrlCible();
      try {
        if (typeof window.ouvrirDansBrowserWireGuard === 'function') {
          await window.ouvrirDansBrowserWireGuard(u, '');
        } else if (msgEl) {
          msgEl.style.color = '#f4212e';
          msgEl.textContent = 'Module Browser non initialisé.';
        }
      } catch (err) {
        if (msgEl) { msgEl.style.color = '#f4212e'; msgEl.textContent = 'Erreur ouverture Browser : ' + (err.message || err); }
      }
    });
  }

  // 5. WireGuard -> Fenêtre Chromium isolée 100 % sous l'IP du VPN (sans tunnel global PC)
  const btnWgFen = $('btn-module-wg-fenetre');
  if (btnWgFen && !btnWgFen.dataset.lie) {
    btnWgFen.dataset.lie = '1';
    btnWgFen.addEventListener('click', async function () {
      const msgEl = $('vue-wg-msg');
      const selEl = $('vue-wg-profil-select');
      const nomProfil = selEl && selEl.value ? selEl.value : '';
      if (!wgEtatCourant || !wgEtatCourant.config_presente) {
        if (msgEl) { msgEl.style.color = '#f59e0b'; msgEl.textContent = 'Importe d’abord ton fichier .conf WireGuard.'; }
        if ($('input-vue-wg-conf')) $('input-vue-wg-conf').click();
        return;
      }
      btnWgFen.disabled = true;
      if (msgEl) { msgEl.style.color = '#1d9bf0'; msgEl.textContent = 'Ouverture de la fenêtre isolée VPN WireGuard…'; }
      try {
        const u = getUrlCible();
        const r = await appelService('POST', '/wireguard/fenetre', { url: u, nom: nomProfil });
        await rafraichirModuleWireGuardVueTor();
        if (r && r.ok) {
          if (msgEl) {
            msgEl.style.color = '#34d399';
            msgEl.textContent = '✓ Fenêtre VPN ouverte' + (r.ip_wg ? ' (IP ' + r.ip_wg + ')' : '') + ' !';
          }
        } else if (msgEl) {
          msgEl.style.color = '#f4212e';
          msgEl.textContent = (r && r.erreur) || 'Erreur ouverture fenêtre VPN.';
        }
      } catch (err) {
        if (msgEl) { msgEl.style.color = '#f4212e'; msgEl.textContent = 'Erreur : ' + (err.message || err); }
      } finally {
        btnWgFen.disabled = false;
      }
    });
  }

  // 4. CyberGhost VPN -> Choix pays + IP live + Fenêtre isolée dédiée (profil-cyberghost)
  const getPaysCg = () => ($('vue-cg-pays-select') && $('vue-cg-pays-select').value) || 'Germany';

  const lancerFenetreCyberGhost = async function (installerUniquement) {
    const msgEl = $('vue-cg-msg');
    const btnFen = $('btn-module-cg-fenetre');
    const btnInst = $('btn-module-cg-installer');
    const btnTog = $('btn-module-cg-toggle');
    if (btnFen) btnFen.disabled = true;
    if (btnInst) btnInst.disabled = true;
    if (btnTog) btnTog.disabled = true;
    const pays = getPaysCg();
    if (msgEl) {
      msgEl.style.color = '#facc15';
      msgEl.textContent = installerUniquement
        ? 'Ouverture du Web Store CyberGhost dans le profil isolé…'
        : 'Connexion CyberGhost (' + pays + ') et ouverture de la fenêtre isolée…';
    }
    try {
      const u = getUrlCible();
      const r = await appelService('POST', '/cyberghost/fenetre', { url: u, pays: pays, installer: !!installerUniquement });
      await rafraichirModuleCyberGhostVueTor(true);
      if (r && r.ok) {
        if (msgEl) {
          msgEl.style.color = '#34d399';
          msgEl.textContent = r.store_ouvert
            ? '✓ Fenêtre isolée ouverte — clique « Ajouter à Chromium » !'
            : ('✓ Fenêtre CyberGhost ouverte' + (r.ip_cg ? ' · IP ' + r.ip_cg + ' (' + (r.pays_fr || r.pays) + ')' : ''));
        }
      } else if (msgEl) {
        msgEl.style.color = '#f4212e';
        msgEl.textContent = (r && r.erreur) || 'Erreur ouverture fenêtre CyberGhost.';
      }
    } catch (err) {
      if (msgEl) { msgEl.style.color = '#f4212e'; msgEl.textContent = 'Erreur : ' + (err.message || err); }
    } finally {
      if (btnFen) btnFen.disabled = false;
      if (btnInst) btnInst.disabled = false;
      if (btnTog) btnTog.disabled = false;
    }
  };

  const toggleCyberGhost = async function () {
    const msgEl = $('vue-cg-msg');
    const btnTog = $('btn-module-cg-toggle');
    if (!btnTog) return;
    const estActif = !!(cgEtatCourant && cgEtatCourant.actif);
    btnTog.disabled = true;
    const pays = getPaysCg();
    if (msgEl) {
      msgEl.style.color = '#facc15';
      msgEl.textContent = estActif ? 'Déconnexion de CyberGhost…' : ('Connexion CyberGhost (' + pays + ')…');
    }
    try {
      const r = estActif
        ? await appelService('POST', '/cyberghost/deconnecter', {})
        : await appelService('POST', '/cyberghost/connecter', { pays: pays });
      await rafraichirModuleCyberGhostVueTor(true);
      if (msgEl) {
        if (r && r.ok !== false) {
          msgEl.style.color = '#34d399';
          msgEl.textContent = estActif
            ? '✓ CyberGhost déconnecté.'
            : ('✓ Connecté' + (r.ip_cg ? ' · IP ' + r.ip_cg + ' (' + (r.pays_fr || r.pays) + ')' : ''));
        } else {
          msgEl.style.color = '#f4212e';
          msgEl.textContent = (r && r.erreur) || 'Action CyberGhost échouée.';
        }
      }
    } catch (err) {
      if (msgEl) { msgEl.style.color = '#f4212e'; msgEl.textContent = 'Erreur : ' + (err.message || err); }
    } finally {
      btnTog.disabled = false;
    }
  };

  const btnCgFen = $('btn-module-cg-fenetre');
  if (btnCgFen && !btnCgFen.dataset.lie) {
    btnCgFen.dataset.lie = '1';
    btnCgFen.addEventListener('click', function () { lancerFenetreCyberGhost(false); });
  }
  const btnCgInst = $('btn-module-cg-installer');
  if (btnCgInst && !btnCgInst.dataset.lie) {
    btnCgInst.dataset.lie = '1';
    btnCgInst.addEventListener('click', function () { lancerFenetreCyberGhost(true); });
  }
  const btnCgTog = $('btn-module-cg-toggle');
  if (btnCgTog && !btnCgTog.dataset.lie) {
    btnCgTog.dataset.lie = '1';
    btnCgTog.addEventListener('click', toggleCyberGhost);
  }
  const selCgPays = $('vue-cg-pays-select');
  if (selCgPays && !selCgPays.dataset.lie) {
    selCgPays.dataset.lie = '1';
    selCgPays.addEventListener('change', async function () {
      // Si CyberGhost est déjà connecté, basculer immédiatement sur le nouveau pays et actualiser l'IP
      if (cgEtatCourant && cgEtatCourant.ouvert && cgEtatCourant.actif) {
        const msgEl = $('vue-cg-msg');
        if (msgEl) { msgEl.style.color = '#facc15'; msgEl.textContent = 'Changement de pays vers ' + selCgPays.value + '…'; }
        selCgPays.disabled = true;
        try {
          const r = await appelService('POST', '/cyberghost/connecter', { pays: selCgPays.value });
          await rafraichirModuleCyberGhostVueTor(true);
          if (msgEl) {
            msgEl.style.color = '#34d399';
            msgEl.textContent = r && r.ip_cg ? ('✓ IP mise à jour : ' + r.ip_cg + ' (' + (r.pays_fr || r.pays) + ')') : '✓ Pays appliqué.';
          }
        } catch (err) {
          if (msgEl) { msgEl.style.color = '#f4212e'; msgEl.textContent = 'Erreur : ' + (err.message || err); }
        } finally {
          selCgPays.disabled = false;
        }
      }
    });
  }
}

let cgEtatCourant = null;

async function rafraichirModuleCyberGhostVueTor(forcer) {
  const badgeEl = $('vue-cg-badge');
  const etatEl = $('vue-cg-etat');
  const btnTog = $('btn-module-cg-toggle');
  const selPays = $('vue-cg-pays-select');
  const btnInst = $('btn-module-cg-installer');
  try {
    const r = await appelService('GET', '/cyberghost/etat' + (forcer ? '?forcer=1' : ''));
    if (r && r.ok) {
      cgEtatCourant = r;
      if (selPays && r.pays && !selPays.matches(':focus')) {
        const opt = Array.from(selPays.options).find(o => o.value.toLowerCase() === String(r.pays).toLowerCase());
        if (opt) selPays.value = opt.value;
      }
      if (btnInst) {
        btnInst.hidden = !!r.installe;
      }
      if (btnTog) {
        btnTog.textContent = r.actif ? '■ Couper' : '▶ Connecter';
      }
      if (badgeEl) {
        if (!r.installe) {
          badgeEl.textContent = 'À INSTALLER';
          badgeEl.className = 'tor-ip-badge badge-cg';
        } else if (r.actif) {
          badgeEl.textContent = 'VPN ACTIF ✓';
          badgeEl.className = 'tor-ip-badge badge-cg actif';
        } else {
          badgeEl.textContent = 'PRÊT';
          badgeEl.className = 'tor-ip-badge badge-cg';
        }
      }
      if (etatEl) {
        if (!r.installe) {
          etatEl.textContent = 'Extension à installer (1 clic)';
          etatEl.style.color = '#fde047';
        } else if (r.actif && r.ip_cg) {
          etatEl.textContent = r.ip_cg + (r.pays_fr ? ' (' + r.pays_fr + ')' : '');
          etatEl.style.color = '#34d399';
        } else if (r.actif) {
          etatEl.textContent = 'Connecté (' + (r.pays_fr || r.pays || 'VPN') + ')';
          etatEl.style.color = '#34d399';
        } else {
          etatEl.textContent = 'Déconnecté · Choisis un pays';
          etatEl.style.color = '#cbd5e1';
        }
      }
    }
  } catch (err) { /* silencieux */ }
}

async function initialiserTorVue() {
  const paysSelect = $('vue-tor-pays');
  if (paysSelect && paysSelect.options.length === 0) {
    PAYS_TOR.forEach(function (p) {
      const o = document.createElement('option');
      o.value = p[0];
      o.textContent = p[1];
      paysSelect.appendChild(o);
    });
  }

  try {
    const e = await appelService('GET', '/tor/etat');
    afficherTor(e);
  } catch (err) { /* */ }

  // Actualise automatiquement l'IP publique, l'IP Tor, le VPN WireGuard et CyberGhost
  rafraichirIpsTor();
  rafraichirModuleWireGuardVueTor();
  rafraichirModuleCyberGhostVueTor();
  initialiserModulesReseau3Tunnels();

  if (torVueInitialisee) return;
  torVueInitialisee = true;

  if ($('vue-tor-ips-rafraichir')) {
    $('vue-tor-ips-rafraichir').addEventListener('click', function () {
      rafraichirIpsTor();
      rafraichirModuleWireGuardVueTor();
      rafraichirModuleCyberGhostVueTor(true);
    });
  }
  if ($('vue-tor-demarrer')) {
    $('vue-tor-demarrer').addEventListener('click', ouvrirTor);
  }
  if ($('vue-tor-arreter')) {
    $('vue-tor-arreter').addEventListener('click', arreterTor);
  }
  if (paysSelect) {
    paysSelect.addEventListener('change', async function () {
      paysSelect.disabled = true;
      if ($('vue-tor-pays-info')) $('vue-tor-pays-info').textContent = 'Application du pays de sortie...';
      try {
        const rep = await appelService('POST', '/tor/pays', { pays: paysSelect.value });
        afficherTor(rep);
        rafraichirIpsTor();
      } catch (err) {
        if ($('vue-tor-pays-info')) $('vue-tor-pays-info').textContent = 'Erreur : ' + (err.message || err);
      } finally {
        paysSelect.disabled = false;
      }
    });
  }

  if ($('vue-tor-nouveau-circuit')) {
    $('vue-tor-nouveau-circuit').addEventListener('click', async function () {
      const btn = $('vue-tor-nouveau-circuit');
      btn.disabled = true;
      btn.textContent = 'Renouvellement...';
      try {
        const rep = await appelService('POST', '/tor/nouveau-circuit', {});
        alert(rep.message || 'Nouveau circuit Tor établi avec succès !');
        const e = await appelService('GET', '/tor/etat');
        afficherTor(e);
        rafraichirIpsTor();
      } catch (err) {
        alert('Erreur nouveau circuit : ' + (err.message || err));
      } finally {
        btn.disabled = false;
        btn.textContent = '🔄 Nouveau circuit (Nouvelle IP)';
      }
    });
  }

  if ($('vue-tor-tester')) {
    $('vue-tor-tester').addEventListener('click', async function () {
      const btn = $('vue-tor-tester');
      const box = $('vue-tor-test-resultat');
      btn.disabled = true;
      box.style.display = 'block';
      box.style.background = 'rgba(255,255,255,0.06)';
      box.style.color = '#fff';
      box.textContent = 'Test d\'anonymat en cours auprès de check.torproject.org...';
      try {
        const rep = await appelService('POST', '/tor/verifier', {});
        if (rep.ok || (rep.tor && rep.tor.IsTor)) {
          box.style.background = 'rgba(0,186,124,0.15)';
          box.style.color = '#00ba7c';
          box.textContent = '✅ Félicitations ! Votre trafic Tor est confirmé par check.torproject.org (aucun traçage d\'IP).';
        } else {
          box.style.background = 'rgba(244,33,46,0.15)';
          box.style.color = '#f4212e';
          box.textContent = '⚠️ Attention : vérification Tor non confirmée. Assurez-vous que Tor est bien démarré.';
        }
        rafraichirIpsTor();
      } catch (err) {
        box.style.background = 'rgba(244,33,46,0.15)';
        box.style.color = '#f4212e';
        box.textContent = 'Erreur lors du test : ' + (err.message || err);
      } finally {
        btn.disabled = false;
      }
    });
  }

  const naviguerTorEncapsule = async function (url) {
    const iframe = $('vue-tor-iframe');
    const statut = $('vue-tor-visu-statut');
    if (!url) url = ($('vue-tor-url-nav') && $('vue-tor-url-nav').value.trim()) || '';
    if (!url) return;
    if (url.includes('duckduckgogg') && !url.includes('/html')) {
      if (url.includes('?q=') || url.includes('/?q=')) {
        url = url.replace('/?q=', '/html/?q=').replace('?q=', 'html/?q=');
      } else {
        url = url.replace(/\/?$/, '/html/');
      }
      if ($('vue-tor-url-nav')) $('vue-tor-url-nav').value = url;
    }
    const jSession = await jetonService(false);
    if (statut) statut.textContent = 'Chargement sécurisé via Tor (127.0.0.1:9150) : ' + url + '...';
    if (iframe) {
      iframe.src = SERVICE + '/tor/naviguer?url=' + encodeURIComponent(url) + (jSession ? '&jeton=' + encodeURIComponent(jSession) : '');
      iframe.onload = function () {
        if (statut) statut.textContent = 'Page chargée avec succès via le tunnel Tor : ' + url;
      };
      iframe.onerror = function () {
        if (statut) statut.textContent = 'Erreur lors du chargement de la page via Tor.';
      };
    }
  };

  const lancerRechercheTor = function () {
    const q = ($('vue-tor-requete') && $('vue-tor-requete').value.trim()) || '';
    if (!q) return;
    const moteur = ($('vue-tor-moteur') && $('vue-tor-moteur').value) || 'ddg';
    let urlCible = '';
    if (moteur === 'ddg') {
      urlCible = 'https://duckduckgogg42xjoc72x3sjasowoarfbgcmvfimaftt6twagswzczad.onion/html/?q=' + encodeURIComponent(q) + '&kl=fr-fr';
    } else if (moteur === 'ahmia') {
      urlCible = 'https://ahmia.fi/search/?q=' + encodeURIComponent(q);
    } else if (moteur === 'searx') {
      urlCible = 'https://searx.be/search?q=' + encodeURIComponent(q) + '&language=fr-FR';
    } else {
      urlCible = 'https://search.brave.com/search?q=' + encodeURIComponent(q) + '&lang=fr';
    }
    if ($('vue-tor-url-nav')) $('vue-tor-url-nav').value = urlCible;
    ouvrirTor(urlCible);
  };

  if ($('vue-tor-rechercher')) {
    $('vue-tor-rechercher').addEventListener('click', lancerRechercheTor);
  }
  if ($('vue-tor-requete')) {
    $('vue-tor-requete').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') lancerRechercheTor();
    });
  }

  document.querySelectorAll('.pilule-onion').forEach(function (btn) {
    btn.addEventListener('click', function () {
      const url = btn.dataset.url;
      if (url) {
        if ($('vue-tor-url-nav')) $('vue-tor-url-nav').value = url;
        ouvrirTor(url);
      }
    });
  });

  if ($('vue-tor-btn-naviguer')) {
    $('vue-tor-btn-naviguer').addEventListener('click', function () {
      const url = ($('vue-tor-url-nav') && $('vue-tor-url-nav').value.trim()) || '';
      ouvrirTor(url);
    });
  }
  if ($('vue-tor-url-nav')) {
    $('vue-tor-url-nav').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        ouvrirTor(e.target.value.trim());
      }
    });
  }
  if ($('vue-tor-btn-onglet')) {
    $('vue-tor-btn-onglet').addEventListener('click', function () {
      const url = ($('vue-tor-url-nav') && $('vue-tor-url-nav').value.trim()) || '';
      ouvrirTor(url);
    });
  }
  if ($('vue-tor-btn-fenetre')) {
    $('vue-tor-btn-fenetre').addEventListener('click', function () {
      const url = ($('vue-tor-url-nav') && $('vue-tor-url-nav').value.trim()) || '';
      ouvrirTor(url);
    });
  }
  if ($('vue-tor-visu-rafraichir')) {
    $('vue-tor-visu-rafraichir').addEventListener('click', function () {
      const url = ($('vue-tor-url-nav') && $('vue-tor-url-nav').value.trim()) || '';
      naviguerTorEncapsule(url);
    });
  }
  if ($('vue-tor-visu-reinitialiser')) {
    $('vue-tor-visu-reinitialiser').addEventListener('click', function () {
      if ($('vue-tor-iframe')) $('vue-tor-iframe').src = 'about:blank';
      if ($('vue-tor-visu-statut')) $('vue-tor-visu-statut').textContent = 'Visualiseur Tor réinitialisé.';
    });
  }
}
function rafraichirBloqueur() {
  try {
    chrome.runtime.sendMessage(ID_BLOQUEUR, { type: 'etat' }, function (e) {
      if (chrome.runtime.lastError || !e || e.erreur) {
        pastille('pastille-pub', 'gris', 'Anti-pub : indisponible');
        $('pub-texte').textContent = 'Module bloqueur absent ou désactivé.';
        return;
      }
      const total = Number((e.compteur && e.compteur.total) || 0).toLocaleString('fr-FR');
      pastille('pastille-pub', e.actif ? 'vert' : 'gris', 'Anti-pub · ' + total + ' bloquées');
      const t = (e.infos && e.infos.totaux) || {};
      $('pub-texte').textContent = (e.actif ? 'Actif' : 'Coupé partout') + ' · ' + total + ' blocages · ' +
        Number(t.blocage || 0).toLocaleString('fr-FR') + ' règles. Pour couper sur un site : icône du bouclier.';
    });
  } catch (err) { /* */ }
}

// ------------------------------------------------------------------ Guide TV (Lot 9)
let guideTvDonnees = [];
let guideTvMode = 'soir'; // 'soir', 'direct', 'catalogue' ou 'recherche'
let guideTvFiltre = 'tous';
let guideTvPlateformes = [];
let guideTvVodPayantes = [];
let guideTvVodPayantesIds = new Set();
let guideTvAbonnementFiltre = null; // null = tous les abonnements, sinon provider_id (ex: 8)
let guideTvMasquerVodPayante = true;

function estOffreVodPayante(s) {
  if (!s) return false;
  const sid = Number(s.id);
  if (s.est_plex_local || sid === 538) return false;
  // Un service VOD payant explicitement coché (ex. Canal VOD 58) est toujours autorisé
  if (sid && guideTvVodPayantesIds.has(sid)) return false;
  const mode = (s.mode || '').toLowerCase();
  if (mode === 'location' || mode === 'achat' || mode === 'rent' || mode === 'buy') return true;
  const nom = (s.nom || '').toLowerCase();
  if (nom.includes(' vod') || nom.endsWith('vod') || nom.includes('store') || sid === 2 || sid === 58 || sid === 61 || sid === 192 || sid === 2601 || sid === 2671) {
    return !mode || mode === 'location' || mode === 'achat';
  }
  return false;
}

async function chargerGuideTvSoirSommaire() {
  const carrousel = $('guidetv-soir-carrousel');
  if (!carrousel) return;
  try {
    const rep = await appelService('GET', '/guidetv/soir');
    if (!rep || !rep.ok || !rep.programmes || rep.programmes.length === 0) {
      carrousel.innerHTML = '<p class="doux petit">Aucun programme trouvé pour ce soir.</p>';
      return;
    }
    carrousel.innerHTML = '';
    rep.programmes.slice(0, 14).forEach(function (prog) {
      const carte = document.createElement('div');
      carte.className = 'carte-mini-tv';
      const imgUrl = prog.image_hd || prog.image || prog.chaine_logo;
      carte.innerHTML = `
        <div class="mini-tv-visuel" style="background-image: url('${imgUrl}');">
          <img class="mini-tv-logo-overlay" src="${prog.chaine_logo}" alt="${prog.chaine_nom}">
          <span class="mini-tv-heure-overlay">${prog.debut_heure}</span>
        </div>
        <div class="mini-tv-corps">
          <span class="mini-tv-titre" title="${prog.titre}">${prog.titre}</span>
          <span class="mini-tv-cat">${prog.categorie || 'Programme'}</span>
        </div>
      `;
      carte.addEventListener('click', function () {
        afficherDetailsProgramme(prog);
      });
      carrousel.appendChild(carte);
    });
  } catch (err) {
    carrousel.innerHTML = '<p class="doux petit">Guide TV indisponible pour le moment.</p>';
  }
}

const CLE_ORDRE_ABOS = 'nm_ordre_abos_streaming';
let aboDragIndex = null;

function appliquerOrdrePlateformes(liste) {
  if (!Array.isArray(liste) || !liste.length) return liste;
  try {
    const brut = localStorage.getItem(CLE_ORDRE_ABOS);
    if (!brut) return liste;
    const ordre = JSON.parse(brut);
    if (!Array.isArray(ordre) || !ordre.length) return liste;
    const map = new Map();
    liste.forEach(function (p) { map.set(Number(p.id), p); });
    const triee = [];
    ordre.forEach(function (id) {
      const p = map.get(Number(id));
      if (p) {
        triee.push(p);
        map.delete(Number(id));
      }
    });
    map.forEach(function (p) { triee.push(p); });
    return triee;
  } catch (_) {
    return liste;
  }
}

function sauverOrdrePlateformes() {
  const ids = (guideTvPlateformes || []).map(function (p) { return Number(p.id); });
  try { localStorage.setItem(CLE_ORDRE_ABOS, JSON.stringify(ids)); } catch (_) {}
  try {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set({ [CLE_ORDRE_ABOS]: ids });
    }
  } catch (_) {}
}

let guideTvForfaitFreebox = 'aucun';
let guideTvOptionCanalCine = false;

async function chargerPlateformesStreaming() {
  const barre = $('guidetv-abos-barre');
  if (!barre) return;
  try {
    const rep = await appelService('GET', '/guidetv/streaming/plateformes');
    if (!rep || !rep.ok || !rep.plateformes) return;
    guideTvForfaitFreebox = (rep.forfait_freebox || 'aucun').toLowerCase();
    guideTvOptionCanalCine = Boolean(rep.option_canal_cine_series);
    appliquerModeleFreebox();
    guideTvMasquerVodPayante = (rep.sans_vod_payante !== false);
    guideTvPlateformes = appliquerOrdrePlateformes(rep.plateformes);
    guideTvVodPayantes = Array.isArray(rep.vod_payantes) ? rep.vod_payantes : [];
    guideTvVodPayantesIds = new Set(
      guideTvVodPayantes.filter(function (v) { return v.abonne; }).map(function (v) { return Number(v.id); })
    );
    rendreBarreAbonnements();
  } catch (e) {
    console.debug('Erreur chargement plateformes streaming :', e);
  }
}

const LOGOS_STREAMING_LOCAUX = new Set([2, 8, 10, 35, 58, 61, 119, 147, 192, 193, 234, 236, 300, 337, 345, 350, 381, 389, 513, 531, 538, 685, 1735, 1754, 1889, 1899, 1967, 2601, 2671, 2744, 9901, 9902, 9903]);

function iconePlateformeStreaming(plat, taille) {
  const px = taille || 22;
  const rayon = px >= 32 ? 9 : 5;
  const srcLocal = LOGOS_STREAMING_LOCAUX.has(Number(plat.id))
    ? `icones/streaming/plat-${plat.id}.png`
    : (plat.logo || '');
  if (srcLocal) {
    return `<img src="${srcLocal}" alt="${plat.nom || ''}" class="abo-logo-img" style="width:${px}px; height:${px}px; border-radius:${rayon}px; object-fit:cover; display:block;" loading="lazy">`;
  }
  return `<span style="background:${plat.couleur || '#1d9bf0'}; color:#fff; font-weight:800; font-size:11px; width:${px}px; height:${px}px; border-radius:${rayon}px; display:inline-flex; align-items:center; justify-content:center; flex-shrink:0;">${(plat.nom || 'S')[0]}</span>`;
}

function formaterCompteurGuideTv(n) {
  if (n === null || n === undefined || n === '' || Number.isNaN(Number(n))) return '';
  const v = Math.max(0, Math.round(Number(n)));
  try {
    return v.toLocaleString('fr-FR');
  } catch (_) {
    return String(v);
  }
}

function majCompteursFiltresGuideTv(mapCompteurs) {
  document.querySelectorAll('#guidetv-filtres .filtre-compteur[data-compteur-cat]').forEach(function (el) {
    const cat = el.dataset.compteurCat;
    if (mapCompteurs && Object.prototype.hasOwnProperty.call(mapCompteurs, cat) && mapCompteurs[cat] !== null && mapCompteurs[cat] !== undefined) {
      el.textContent = formaterCompteurGuideTv(mapCompteurs[cat]);
    } else {
      el.textContent = '';
    }
  });
}

let _seqCompteursStreaming = 0;

function majLibellesFiltresGuideTv(estCafeyn) {
  const pillFilm = document.querySelector('#guidetv-filtres .filtre-pill[data-cat="film"]');
  const pillSerie = document.querySelector('#guidetv-filtres .filtre-pill[data-cat="serie"]');
  if (pillFilm && pillFilm.firstChild && pillFilm.firstChild.nodeType === 3) {
    pillFilm.firstChild.textContent = estCafeyn ? '📖 Magazines' : 'Films';
  }
  if (pillSerie && pillSerie.firstChild && pillSerie.firstChild.nodeType === 3) {
    pillSerie.firstChild.textContent = estCafeyn ? '🗞️ Journaux' : 'Séries';
  }
}

async function rafraichirCompteursStreaming(providerId) {
  const seq = ++_seqCompteursStreaming;
  const estCaf = Number(providerId) === 9903;
  majLibellesFiltresGuideTv(estCaf);
  const suffixe = providerId ? ('?providers=' + encodeURIComponent(providerId)) : '';
  try {
    const rep = await appelService('GET', '/guidetv/streaming/compteurs' + suffixe);
    if (seq !== _seqCompteursStreaming || guideTvMode !== 'catalogue') return;
    if (rep && rep.ok) {
      majCompteursFiltresGuideTv({
        tous: rep.total,
        film: estCaf ? (rep.magazines !== undefined ? rep.magazines : rep.films) : rep.films,
        serie: estCaf ? (rep.journaux !== undefined ? rep.journaux : rep.series) : rep.series,
      });
    }
  } catch (_) {}
}

function rendreBarreAbonnements() {
  const barre = $('guidetv-abos-barre');
  if (!barre) return;
  barre.innerHTML = '';

  const abosActifs = guideTvPlateformes.filter(function (p) { return p.abonne; });
  if ($('guidetv-abos-compteur')) {
    $('guidetv-abos-compteur').textContent = `(${abosActifs.length} active(s) · double-clic : cocher/décocher · glisser : déplacer)`;
  }

  guideTvPlateformes.forEach(function (plat, idx) {
    const btn = document.createElement('button');
    const estActif = guideTvAbonnementFiltre === plat.id;
    const estDecoche = !plat.abonne;
    btn.className = 'abo-logo-btn' + (estActif ? ' actif' : '') + (estDecoche ? ' decoche' : '');
    btn.type = 'button';
    btn.draggable = true;
    btn.dataset.aboIndex = String(idx);
    btn.title = (plat.nom || 'Plateforme') + (estDecoche
      ? ' (désactivée — double-clic : réactiver · glisser : déplacer)'
      : ' (clic : filtrer · double-clic : décocher · glisser : déplacer)');
    btn.setAttribute('aria-label', plat.nom || 'Plateforme');
    let badgeAbo = '';
    const pid = Number(plat.id);
    const bType = plat.badge_type;
    if (bType === 'presse' || pid === 9903 || plat.est_presse) {
      badgeAbo = '<span class="abo-badge-tag abo-badge-presse" aria-hidden="true">PRESSE</span>';
    } else if (bType === 'pub' || pid === 1967 || pid === 9901 || pid === 9902 || pid === 300 || plat.avec_pub) {
      badgeAbo = '<span class="abo-badge-tag abo-badge-pub" aria-hidden="true">PUB</span>';
    } else if (bType === 'canal') {
      badgeAbo = '<span class="abo-badge-tag abo-badge-canal" aria-hidden="true">By Canal</span>';
    } else if (bType === 'free') {
      badgeAbo = '<span class="abo-badge-tag abo-badge-free" aria-hidden="true">By Free</span>';
    }
    btn.innerHTML = iconePlateformeStreaming(plat, 38) + badgeAbo + (estDecoche ? '<span class="abo-badge-off" aria-hidden="true">✕</span>' : '');
    const imgIn = btn.querySelector('img');
    if (imgIn) imgIn.draggable = false;

    let timerClic = null;

    btn.addEventListener('dragstart', function (e) {
      clearTimeout(timerClic);
      aboDragIndex = idx;
      btn.classList.add('abo-en-glissement');
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/nm-abo', String(idx));
      }
    });

    btn.addEventListener('dragover', function (e) {
      if (aboDragIndex === null || aboDragIndex === idx) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
      const rect = btn.getBoundingClientRect();
      const avant = (e.clientX - rect.left) < (rect.width / 2);
      barre.querySelectorAll('.abo-drop-avant, .abo-drop-apres').forEach(function (el) {
        if (el !== btn) el.classList.remove('abo-drop-avant', 'abo-drop-apres');
      });
      btn.classList.toggle('abo-drop-avant', avant);
      btn.classList.toggle('abo-drop-apres', !avant);
    });

    btn.addEventListener('dragleave', function () {
      btn.classList.remove('abo-drop-avant', 'abo-drop-apres');
    });

    btn.addEventListener('drop', function (e) {
      if (aboDragIndex === null || aboDragIndex === idx) return;
      e.preventDefault();
      const depuis = aboDragIndex;
      aboDragIndex = null;
      const rect = btn.getBoundingClientRect();
      const avant = (e.clientX - rect.left) < (rect.width / 2);
      let cible = avant ? idx : idx + 1;
      if (depuis < cible) cible--;
      if (depuis !== cible && depuis >= 0 && depuis < guideTvPlateformes.length) {
        const deplace = guideTvPlateformes.splice(depuis, 1)[0];
        guideTvPlateformes.splice(cible, 0, deplace);
        sauverOrdrePlateformes();
        rendreBarreAbonnements();
      }
    });

    btn.addEventListener('dragend', function () {
      aboDragIndex = null;
      barre.querySelectorAll('.abo-en-glissement, .abo-drop-avant, .abo-drop-apres').forEach(function (el) {
        el.classList.remove('abo-en-glissement', 'abo-drop-avant', 'abo-drop-apres');
      });
    });
    btn.addEventListener('click', function () {
      clearTimeout(timerClic);
      timerClic = setTimeout(async function () {
        if (!plat.abonne) {
          plat.abonne = true;
          const nouveauxIds = guideTvPlateformes.filter(function (p) { return p.abonne; }).map(function (p) { return p.id; });
          try { await appelService('POST', '/guidetv/streaming/abonnements', { abonnements: nouveauxIds }); } catch (_) {}
        }
        guideTvAbonnementFiltre = estActif ? null : plat.id;
        if (guideTvFiltre !== 'film' && guideTvFiltre !== 'serie' && guideTvFiltre !== 'tous') {
          guideTvFiltre = 'tous';
          document.querySelectorAll('#guidetv-filtres .filtre-pill[data-cat]').forEach(function (p) {
            p.classList.toggle('actif', p.dataset.cat === 'tous');
          });
        }
        rendreBarreAbonnements();
        if (guideTvMode !== 'catalogue') {
          guideTvMode = 'catalogue';
          actualiserBoutonsMode();
        }
        chargerCatalogueStreaming();
      }, 210);
    });

    btn.addEventListener('dblclick', async function (e) {
      e.preventDefault();
      clearTimeout(timerClic);
      plat.abonne = !plat.abonne;
      if (!plat.abonne && guideTvAbonnementFiltre === plat.id) {
        guideTvAbonnementFiltre = null;
      }
      const nouveauxIds = guideTvPlateformes.filter(function (p) { return p.abonne; }).map(function (p) { return p.id; });
      rendreBarreAbonnements();
      try {
        await appelService('POST', '/guidetv/streaming/abonnements', { abonnements: nouveauxIds });
      } catch (_) {}
      if (guideTvMode === 'catalogue' || guideTvFiltre === 'film' || guideTvFiltre === 'serie') {
        chargerCatalogueStreaming();
      }
    });

    barre.appendChild(btn);
  });

  // Tuile « Livres » (lecteur maison, livres-ui.js) juste après la tuile Cafeyn / PRESSE
  if (typeof window.insererTuileLivres === 'function') {
    try { window.insererTuileLivres(barre); } catch (_) {}
  }

  // Services VOD payants cochés dans la configuration (ex. Canal VOD) : visibles dans le menu général avec leur logo + badge VOD
  const vodActives = (guideTvVodPayantes || []).filter(function (v) { return v.abonne; });
  vodActives.forEach(function (plat) {
    const btn = document.createElement('button');
    const estActif = guideTvAbonnementFiltre === plat.id;
    btn.className = 'abo-logo-btn' + (estActif ? ' actif' : '');
    btn.type = 'button';
    btn.title = (plat.nom || 'Service VOD') + ' (VOD payante — clic : voir le catalogue · double-clic : retirer du menu)';
    btn.setAttribute('aria-label', plat.nom || 'Service VOD');
    btn.innerHTML = iconePlateformeStreaming(plat, 38) + '<span class="abo-badge-tag abo-badge-vod" aria-hidden="true">VOD</span>';
    const imgIn = btn.querySelector('img');
    if (imgIn) imgIn.draggable = false;

    let timerClicVod = null;
    btn.addEventListener('click', function () {
      clearTimeout(timerClicVod);
      timerClicVod = setTimeout(function () {
        guideTvAbonnementFiltre = estActif ? null : plat.id;
        if (guideTvFiltre !== 'film' && guideTvFiltre !== 'serie' && guideTvFiltre !== 'tous') {
          guideTvFiltre = 'tous';
          document.querySelectorAll('#guidetv-filtres .filtre-pill[data-cat]').forEach(function (p) {
            p.classList.toggle('actif', p.dataset.cat === 'tous');
          });
        }
        rendreBarreAbonnements();
        if (guideTvMode !== 'catalogue') {
          guideTvMode = 'catalogue';
          actualiserBoutonsMode();
        }
        chargerCatalogueStreaming();
      }, 210);
    });

    btn.addEventListener('dblclick', async function (e) {
      e.preventDefault();
      clearTimeout(timerClicVod);
      plat.abonne = false;
      if (guideTvAbonnementFiltre === plat.id) guideTvAbonnementFiltre = null;
      const nouveauxVod = guideTvVodPayantes.filter(function (v) { return v.abonne; }).map(function (v) { return v.id; });
      guideTvVodPayantesIds = new Set(nouveauxVod.map(Number));
      rendreBarreAbonnements();
      try {
        await appelService('POST', '/guidetv/config', { vod_payantes: nouveauxVod });
      } catch (_) {}
      if (guideTvMode === 'catalogue') chargerCatalogueStreaming();
    });

    barre.appendChild(btn);
  });
}

let guideTvCreneauEpg = 'maintenant';
let guideTvFiltreChaine = '';

function actualiserBoutonsMode() {
  if ($('btn-mode-soir')) $('btn-mode-soir').classList.toggle('actif', guideTvMode === 'soir');
  if ($('btn-mode-direct')) $('btn-mode-direct').classList.toggle('actif', guideTvMode === 'direct');
  if ($('btn-mode-epg')) $('btn-mode-epg').classList.toggle('actif', guideTvMode === 'epg');
  if ($('btn-mode-catalogue')) $('btn-mode-catalogue').classList.toggle('actif', guideTvMode === 'catalogue');
  if ($('btn-mode-favoris')) $('btn-mode-favoris').classList.remove('actif');
  if ($('btn-mode-magneto')) $('btn-mode-magneto').classList.remove('actif');
  if ($('guidetv-zone-magneto')) $('guidetv-zone-magneto').hidden = true;
  if ($('guidetv-zone-favoris')) $('guidetv-zone-favoris').hidden = true;
  if ($('guidetv-grille')) $('guidetv-grille').hidden = false;
  const zonePersonnes = $('guidetv-zone-personnes');
  if (zonePersonnes && guideTvMode !== 'recherche') {
    zonePersonnes.hidden = true;
  }
  const barreEpg = $('guidetv-barre-epg');
  const creneauxEpg = $('guidetv-creneaux-epg');
  const barreRecTop = $('guidetv-barre-rec-top');
  const estModeTv = (guideTvMode === 'soir' || guideTvMode === 'direct' || guideTvMode === 'epg');
  if (estModeTv || guideTvAbonnementFiltre !== 9903) majLibellesFiltresGuideTv(false);
  if (barreEpg) barreEpg.style.display = estModeTv ? 'flex' : 'none';
  if (barreRecTop) barreRecTop.style.display = estModeTv ? 'flex' : 'none';
  if (creneauxEpg) creneauxEpg.hidden = (guideTvMode !== 'epg');
}

let guideTvCatPage = 1;
let guideTvCatTotalPages = 1;
let guideTvCatTotalCatalogue = 0;
let guideTvCatChargementSuite = false;
let guideTvCatSource = '';
let _guideTvScrollObserver = null;
let _guideTvSeqCatalogue = 0;
let guideTvCafeynJourAuto = false;

function dateDuJourFr() {
  return new Date().toLocaleDateString('fr-FR');
}

function dateFrVersIso(dateFr) {
  const s = String(dateFr || '').trim();
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(s)) {
    return s.slice(6, 10) + '-' + s.slice(3, 5) + '-' + s.slice(0, 2);
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  return '';
}

function estDateDuJourCafeyn(p) {
  if (!p) return false;
  const jour = dateDuJourFr();
  return Boolean(p.est_du_jour || (p.date_parution && p.date_parution === jour) || (p.annee && p.annee === jour));
}

function estServiceLocalComplet(provId, repSource) {
  return provId === 9901 || provId === 9902 || provId === 9903 || provId === 1967 || provId === 1754 || provId === 236 || provId === 538 || repSource === 'plex' || repSource === 'freecine' || repSource === 'rakuten' || repSource === 'molotov' || repSource === 'tf1plus' || repSource === 'francetv' || repSource === 'cafeyn';
}

function majHorodatageCatalogue() {
  const el = $('guidetv-horodatage');
  if (!el) return;
  const estCaf = guideTvAbonnementFiltre === 9903 || guideTvCatSource === 'cafeyn';
  majLibellesFiltresGuideTv(estCaf);
  const chargerTout = (guideTvFiltre === 'tous');
  const typeMedia = guideTvFiltre === 'serie' ? 'tv' : 'movie';
  const typeLibelle = estCaf
    ? (chargerTout ? 'Magazines & Journaux' : (typeMedia === 'tv' ? 'Journaux' : 'Magazines'))
    : (chargerTout ? 'Films & Séries' : (typeMedia === 'tv' ? 'Séries' : 'Films'));
  const platNom = guideTvAbonnementFiltre
    ? ((guideTvPlateformes.find(function (p) { return p.id === guideTvAbonnementFiltre; })
        || guideTvVodPayantes.find(function (p) { return p.id === guideTvAbonnementFiltre; })
        || {}).nom || 'Plateforme')
    : 'Mes abonnements';
  const sourceNom = guideTvAbonnementFiltre === 9903
    ? 'Kiosque Cafeyn (Magazines & Journaux inclus)'
    : (guideTvAbonnementFiltre === 9901
      ? 'Catalogue Free Ciné (synchro auto)'
      : (guideTvAbonnementFiltre === 9902
        ? 'Catalogue Rakuten TV Gratuit (AVOD PUB)'
        : (guideTvAbonnementFiltre === 1967
          ? 'Catalogue Molotov Gratuit VOD (sans chaînes TV)'
          : ((guideTvAbonnementFiltre === 1754 || guideTvCatSource === 'tf1plus')
            ? 'Catalogue réel TF1+ (tf1.fr)'
            : ((guideTvAbonnementFiltre === 236 || guideTvCatSource === 'francetv')
              ? 'Catalogue réel France TV (france.tv)'
              : ((guideTvAbonnementFiltre === 538 || guideTvCatSource === 'plex') ? 'Serveur Local Plex' : 'Données TMDb France'))))));
  const nbAff = guideTvDonnees.length;
  const totalTxt = (guideTvCatTotalCatalogue > nbAff)
    ? `${formaterCompteurGuideTv(nbAff)} affichés sur ${formaterCompteurGuideTv(guideTvCatTotalCatalogue)}`
    : formaterCompteurGuideTv(nbAff);
  el.textContent = `${totalTxt} ${typeLibelle} sur ${platNom} · ${sourceNom}`;
}

async function chargerSuiteCatalogueStreaming() {
  if (guideTvMode !== 'catalogue' || guideTvCatChargementSuite) return;
  if (guideTvCatPage >= guideTvCatTotalPages) return;
  if (estServiceLocalComplet(guideTvAbonnementFiltre, guideTvCatSource)) return;

  guideTvCatChargementSuite = true;
  const seq = _guideTvSeqCatalogue;
  const btnPlus = $('btn-guidetv-charger-plus');
  if (btnPlus) {
    btnPlus.disabled = true;
    btnPlus.textContent = '⏳ Chargement des titres suivants…';
  }

  const chargerTout = (guideTvFiltre === 'tous');
  const typeMedia = guideTvFiltre === 'serie' ? 'tv' : 'movie';
  const suffixeProv = guideTvAbonnementFiltre ? `&providers=${guideTvAbonnementFiltre}` : '';
  const p1 = guideTvCatPage + 1;
  const p2 = (p1 + 1 <= guideTvCatTotalPages) ? (p1 + 1) : null;

  try {
    const ajouts = [];
    if (chargerTout) {
      const [repF, repS] = await Promise.all([
        appelService('GET', `/guidetv/streaming/catalogue?type=movie${suffixeProv}&page=${p1}`).catch(function () { return null; }),
        appelService('GET', `/guidetv/streaming/catalogue?type=tv${suffixeProv}&page=${p1}`).catch(function () { return null; })
      ]);
      if (seq !== _guideTvSeqCatalogue || guideTvMode !== 'catalogue') return;
      const films = (repF && repF.ok && Array.isArray(repF.resultats)) ? repF.resultats : [];
      const series = (repS && repS.ok && Array.isArray(repS.resultats)) ? repS.resultats : [];
      const maxLen = Math.max(films.length, series.length);
      for (let i = 0; i < maxLen; i++) {
        if (i < films.length) ajouts.push(films[i]);
        if (i < series.length) ajouts.push(series[i]);
      }
      guideTvCatPage = p1;
    } else {
      const reqs = [appelService('GET', `/guidetv/streaming/catalogue?type=${typeMedia}${suffixeProv}&page=${p1}`).catch(function () { return null; })];
      if (p2) {
        reqs.push(appelService('GET', `/guidetv/streaming/catalogue?type=${typeMedia}${suffixeProv}&page=${p2}`).catch(function () { return null; }));
      }
      const reps = await Promise.all(reqs);
      if (seq !== _guideTvSeqCatalogue || guideTvMode !== 'catalogue') return;
      reps.forEach(function (r) {
        if (r && r.ok && Array.isArray(r.resultats)) {
          ajouts.push.apply(ajouts, r.resultats);
        }
      });
      guideTvCatPage = p2 || p1;
    }

    const vusIds = new Set(guideTvDonnees.map(function (x) { return String(x.id || ''); }));
    const uniques = [];
    ajouts.forEach(function (it) {
      const k = String(it.id || '');
      if (k && vusIds.has(k)) return;
      if (k) vusIds.add(k);
      guideTvDonnees.push(it);
      uniques.push(it);
    });

    majHorodatageCatalogue();
    const scrollY = window.scrollY;
    rendreGrilleGuideTv();
    if (scrollY > 0) window.scrollTo(0, scrollY);
  } catch (_) {
    if (btnPlus) {
      btnPlus.disabled = false;
      btnPlus.textContent = '➕ Charger plus de titres';
    }
  } finally {
    guideTvCatChargementSuite = false;
  }
}

function ajouterBarrePaginationCatalogue(grille) {
  if (_guideTvScrollObserver) {
    try { _guideTvScrollObserver.disconnect(); } catch (_) {}
    _guideTvScrollObserver = null;
  }
  if (guideTvMode !== 'catalogue') return;
  if (estServiceLocalComplet(guideTvAbonnementFiltre, guideTvCatSource)) return;
  if (guideTvCatPage >= guideTvCatTotalPages) return;

  const restants = Math.max(0, guideTvCatTotalCatalogue - guideTvDonnees.length);
  const barre = document.createElement('div');
  barre.id = 'guidetv-pagination-cat';
  barre.style.cssText = 'grid-column:1/-1; display:flex; flex-direction:column; align-items:center; gap:10px; padding:18px 12px 24px 12px; margin-top:6px; border-top:1px solid #2f3336;';
  barre.innerHTML = `
    <div class="doux petit">
      Affichés : <strong style="color:#e7e9ea;">${formaterCompteurGuideTv(guideTvDonnees.length)}</strong>
      ${guideTvCatTotalCatalogue > 0 ? ` sur <strong style="color:#e7e9ea;">${formaterCompteurGuideTv(guideTvCatTotalCatalogue)}</strong>` : ''}
      · Page ${guideTvCatPage} / ${guideTvCatTotalPages}
    </div>
    <button type="button" id="btn-guidetv-charger-plus" class="pilule claire" style="padding:9px 22px; font-weight:700; font-size:13px;">
      ➕ Charger plus (${restants > 0 ? Math.min(40, restants) + ' suivants' : 'suite'})
    </button>
  `;
  grille.appendChild(barre);

  const btnPlus = $('btn-guidetv-charger-plus');
  if (btnPlus) {
    btnPlus.addEventListener('click', function () {
      chargerSuiteCatalogueStreaming();
    });
  }

  // Chargement automatique fluide en arrivant en bas de page
  if (typeof IntersectionObserver !== 'undefined') {
    _guideTvScrollObserver = new IntersectionObserver(function (entries) {
      if (entries && entries.some(function (en) { return en.isIntersecting; })) {
        chargerSuiteCatalogueStreaming();
      }
    }, { rootMargin: '320px 0px' });
    _guideTvScrollObserver.observe(barre);
  }
}

async function chargerCatalogueStreaming() {
  const grille = $('guidetv-grille');
  if (!grille) return;
  grille.innerHTML = '<p class="doux" style="grid-column: 1/-1; text-align: center; padding: 30px;">Chargement du catalogue streaming (TMDb)...</p>';

  const seq = ++_guideTvSeqCatalogue;
  if (Number(guideTvAbonnementFiltre) !== 9903) {
    guideTvCafeynJourAuto = false;
  }
  guideTvCatPage = 1;
  guideTvCatTotalPages = 1;
  guideTvCatTotalCatalogue = 0;
  guideTvCatChargementSuite = false;
  guideTvCatSource = '';

  const chargerTout = (guideTvFiltre === 'tous');
  const typeMedia = guideTvFiltre === 'serie' ? 'tv' : 'movie';
  const suffixeProv = guideTvAbonnementFiltre ? `&providers=${guideTvAbonnementFiltre}` : '';
  const estLocal = estServiceLocalComplet(guideTvAbonnementFiltre, '');
  rafraichirCompteursStreaming(guideTvAbonnementFiltre);

  try {
    let resultats = [];
    let repSource = '';
    if (chargerTout) {
      const [repFilms, repSeries] = await Promise.all([
        appelService('GET', `/guidetv/streaming/catalogue?type=movie${suffixeProv}&page=1`).catch(function () { return null; }),
        appelService('GET', `/guidetv/streaming/catalogue?type=tv${suffixeProv}&page=1`).catch(function () { return null; })
      ]);
      if (seq !== _guideTvSeqCatalogue) return;
      const films = (repFilms && repFilms.ok && Array.isArray(repFilms.resultats)) ? repFilms.resultats : [];
      const series = (repSeries && repSeries.ok && Array.isArray(repSeries.resultats)) ? repSeries.resultats : [];
      repSource = (repFilms && repFilms.source) || (repSeries && repSeries.source) || '';
      const tpF = Number((repFilms && repFilms.total_pages) || 1);
      const tpS = Number((repSeries && repSeries.total_pages) || 1);
      guideTvCatTotalPages = Math.min(500, Math.max(tpF, tpS));
      guideTvCatTotalCatalogue = Number((repFilms && (repFilms.total_catalogue || repFilms.total_resultats)) || films.length)
        + Number((repSeries && (repSeries.total_catalogue || repSeries.total_resultats)) || series.length);
      guideTvCatPage = 1;
      // Entrelacement équilibré Films + Séries
      const maxLen = Math.max(films.length, series.length);
      for (let i = 0; i < maxLen; i++) {
        if (i < films.length) resultats.push(films[i]);
        if (i < series.length) resultats.push(series[i]);
      }
    } else if (estLocal) {
      const rep = await appelService('GET', `/guidetv/streaming/catalogue?type=${typeMedia}${suffixeProv}&page=1`);
      if (seq !== _guideTvSeqCatalogue) return;
      if (rep && rep.ok && Array.isArray(rep.resultats)) {
        resultats = rep.resultats;
        repSource = rep.source || '';
        guideTvCatTotalCatalogue = resultats.length;
        guideTvCatTotalPages = 1;
      }
    } else {
      // Charger directement 2 pages (40 titres) pour une grille bien remplie dès l'ouverture
      const [rep1, rep2] = await Promise.all([
        appelService('GET', `/guidetv/streaming/catalogue?type=${typeMedia}${suffixeProv}&page=1`).catch(function () { return null; }),
        appelService('GET', `/guidetv/streaming/catalogue?type=${typeMedia}${suffixeProv}&page=2`).catch(function () { return null; })
      ]);
      if (seq !== _guideTvSeqCatalogue) return;
      if (rep1 && rep1.ok && Array.isArray(rep1.resultats)) {
        resultats = rep1.resultats.slice();
        repSource = rep1.source || '';
        guideTvCatTotalPages = Math.min(500, Number(rep1.total_pages || 1));
        guideTvCatTotalCatalogue = Number(rep1.total_catalogue || rep1.total_resultats || resultats.length);
        guideTvCatPage = 1;
      }
      if (rep2 && rep2.ok && Array.isArray(rep2.resultats) && guideTvCatTotalPages >= 2) {
        const vus = new Set(resultats.map(function (x) { return String(x.id || ''); }));
        rep2.resultats.forEach(function (it) {
          const k = String(it.id || '');
          if (!k || !vus.has(k)) {
            if (k) vus.add(k);
            resultats.push(it);
          }
        });
        guideTvCatPage = 2;
      }
    }
    guideTvCatSource = repSource;

    if (!resultats || resultats.length === 0) {
      if (guideTvAbonnementFiltre === 9901) {
        grille.innerHTML = `
          <div style="grid-column:1/-1; background:#16181c; border:1px solid #2f3336; border-radius:12px; padding:24px; text-align:center;">
            <img src="icones/streaming/plat-9901.png" alt="Free Ciné" style="width:56px; height:56px; border-radius:12px; margin-bottom:10px;">
            <h3 style="margin:0 0 8px 0;">Synchroniser votre catalogue Free Ciné (OQEE Ciné)</h3>
            <p class="doux petit" style="max-width:520px; margin:0 auto 16px auto; line-height:1.5;">
              Synchronisez automatiquement tout le catalogue <b>Free Ciné (OQEE Ciné)</b> en un clic dans votre Guide TV.
            </p>
            <div style="display:flex; gap:10px; justify-content:center; flex-wrap:wrap;">
              <button type="button" id="btn-freecine-importer-auto" class="pilule claire" style="background:#cd001a; color:#fff; font-weight:700;">🔄 Importer automatiquement</button>
              <a class="pilule" href="https://tv.free.fr/home/oqee_cine" target="_blank" rel="noopener" style="text-decoration:none;"><svg class="ic-inline-nb" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3.6 9h16.8M3.6 15h16.8"/><path d="M12 3a13 13 0 0 1 0 18M12 3a13 13 0 0 0 0 18"/></svg>Ouvrir Free Ciné ↗</a>
            </div>
            <div id="msg-import-freecine" class="doux petit" style="margin-top:10px;"></div>
          </div>
        `;
        const btnAutoFc = $('btn-freecine-importer-auto');
        if (btnAutoFc) {
          btnAutoFc.addEventListener('click', async function () {
            const msgEl = $('msg-import-freecine');
            btnAutoFc.disabled = true;
            btnAutoFc.textContent = '⏳ Importation en cours…';
            if (msgEl) msgEl.textContent = 'Récupération du catalogue officiel Free Ciné…';
            try {
              const rAuto = await appelService('POST', '/guidetv/freecine/importer-auto', {});
              if (rAuto && rAuto.ok) {
                if (msgEl) msgEl.textContent = `✓ ${rAuto.total || 0} titres Free Ciné importés !`;
                setTimeout(chargerCatalogueStreaming, 300);
              } else if (msgEl) {
                msgEl.textContent = 'Erreur : ' + ((rAuto && rAuto.erreur) || 'échec');
              }
            } catch (e) {
              if (msgEl) msgEl.textContent = 'Erreur : ' + (e.message || e);
            } finally {
              btnAutoFc.disabled = false;
              btnAutoFc.textContent = '🔄 Importer automatiquement';
            }
          });
        }
        const inpFc = $('input-import-freecine-json');
        if (inpFc) {
          inpFc.addEventListener('change', async function (ev) {
            const f = ev.target.files && ev.target.files[0];
            if (!f) return;
            const msgEl = $('msg-import-freecine');
            if (msgEl) msgEl.textContent = 'Import et enrichissement TMDb en cours…';
            try {
              const txt = await f.text();
              const arr = JSON.parse(txt);
              const items = Array.isArray(arr) ? arr : (arr.items || []);
              const rSync = await appelService('POST', '/guidetv/freecine/sync', { items: items });
              if (rSync && rSync.ok) {
                if (msgEl) msgEl.textContent = '✓ ' + (rSync.total || 0) + ' titre(s) Free Ciné importés !';
                setTimeout(chargerCatalogueStreaming, 400);
              } else if (msgEl) {
                msgEl.textContent = 'Erreur import : ' + ((rSync && rSync.erreur) || 'format invalide');
              }
            } catch (e) {
              if (msgEl) msgEl.textContent = 'Fichier JSON invalide : ' + (e.message || e);
            }
          });
        }
        return;
      }
      if (guideTvAbonnementFiltre === 1967) {
        grille.innerHTML = `
          <div style="grid-column:1/-1; background:#16181c; border:1px solid #2f3336; border-radius:12px; padding:24px; text-align:center;">
            <img src="https://image.tmdb.org/t/p/w154/g8P4BJ2Wrya0VkbGUxBoUqpXtSs.png" alt="Molotov" style="width:56px; height:56px; border-radius:12px; margin-bottom:10px;">
            <h3 style="margin:0 0 8px 0;">Synchroniser le catalogue Molotov Gratuit (Films &amp; Séries VOD)</h3>
            <p class="doux petit" style="max-width:520px; margin:0 auto 16px auto; line-height:1.5;">
              Importez automatiquement les films et séries gratuits (VOD uniquement, sans les chaînes TV) depuis <b>Molotov Channels</b>.
            </p>
            <div style="display:flex; gap:10px; justify-content:center; flex-wrap:wrap;">
              <button type="button" id="btn-molotov-importer-auto" class="pilule claire" style="background:#f7c600; color:#111; border-color:#f7c600; font-weight:700;">🔄 Importer automatiquement</button>
              <a class="pilule" href="https://app.molotov.tv/p/gratuit-sur-molotov-channels" target="_blank" rel="noopener" style="text-decoration:none;"><svg class="ic-inline-nb" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3.6 9h16.8M3.6 15h16.8"/><path d="M12 3a13 13 0 0 1 0 18M12 3a13 13 0 0 0 0 18"/></svg>Ouvrir Molotov Gratuit ↗</a>
            </div>
            <div id="msg-import-molotov" class="doux petit" style="margin-top:10px;"></div>
          </div>
        `;
        const btnAutoMol = $('btn-molotov-importer-auto');
        if (btnAutoMol) {
          btnAutoMol.addEventListener('click', async function () {
            const msgEl = $('msg-import-molotov');
            btnAutoMol.disabled = true;
            btnAutoMol.textContent = '⏳ Importation en cours…';
            if (msgEl) msgEl.textContent = 'Extraction automatique des films & séries VOD gratuits Molotov…';
            try {
              const rAuto = await appelService('POST', '/guidetv/molotov/importer-auto', {});
              if (rAuto && rAuto.ok) {
                if (msgEl) msgEl.textContent = `✓ ${rAuto.total || 0} films & séries Molotov importés !`;
                setTimeout(chargerCatalogueStreaming, 300);
              } else if (msgEl) {
                msgEl.textContent = 'Erreur : ' + ((rAuto && rAuto.erreur) || 'échec');
              }
            } catch (e) {
              if (msgEl) msgEl.textContent = 'Erreur : ' + (e.message || e);
            } finally {
              btnAutoMol.disabled = false;
              btnAutoMol.textContent = '🔄 Importer automatiquement';
            }
          });
        }
        return;
      }
      if (guideTvAbonnementFiltre === 9902) {
        grille.innerHTML = `
          <div style="grid-column:1/-1; background:#16181c; border:1px solid #ffe50055; border-radius:12px; padding:24px; text-align:center;">
            <img src="icones/streaming/plat-9902.png" alt="Rakuten TV" style="width:56px; height:56px; border-radius:12px; margin-bottom:10px;">
            <h3 style="margin:0 0 8px 0;">Synchroniser le catalogue Rakuten TV Gratuit (AVOD / PUB)</h3>
            <p class="doux petit" style="max-width:520px; margin:0 auto 16px auto; line-height:1.5;">
              Importez automatiquement les films et séries gratuits financés par la publicité depuis <b>Rakuten TV (AVOD-FAST)</b>.
            </p>
            <div style="display:flex; gap:10px; justify-content:center; flex-wrap:wrap;">
              <button type="button" id="btn-rakuten-importer-auto" class="pilule claire" style="background:#ffe500; color:#111; border-color:#ffe500; font-weight:700;">🔄 Importer automatiquement</button>
              <a class="pilule" href="https://www.rakuten.tv/fr/gardens/avod-fast" target="_blank" rel="noopener" style="text-decoration:none;"><svg class="ic-inline-nb" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3.6 9h16.8M3.6 15h16.8"/><path d="M12 3a13 13 0 0 1 0 18M12 3a13 13 0 0 0 0 18"/></svg>Ouvrir Rakuten TV (PUB) ↗</a>
            </div>
            <div id="msg-import-rakuten" class="doux petit" style="margin-top:10px;"></div>
          </div>
        `;
        const btnAutoRak = $('btn-rakuten-importer-auto');
        if (btnAutoRak) {
          btnAutoRak.addEventListener('click', async function () {
            const msgEl = $('msg-import-rakuten');
            btnAutoRak.disabled = true;
            btnAutoRak.textContent = '⏳ Importation en cours…';
            if (msgEl) msgEl.textContent = 'Récupération du catalogue gratuit Rakuten TV (AVOD)…';
            try {
              const rAuto = await appelService('POST', '/guidetv/rakuten/importer-auto', {});
              if (rAuto && rAuto.ok) {
                if (msgEl) msgEl.textContent = `✓ ${rAuto.total || 0} films & séries Rakuten TV importés !`;
                setTimeout(chargerCatalogueStreaming, 300);
              } else if (msgEl) {
                msgEl.textContent = 'Erreur : ' + ((rAuto && rAuto.erreur) || 'échec');
              }
            } catch (e) {
              if (msgEl) msgEl.textContent = 'Erreur : ' + (e.message || e);
            } finally {
              btnAutoRak.disabled = false;
              btnAutoRak.textContent = '🔄 Importer automatiquement';
            }
          });
        }
        return;
      }
      grille.innerHTML = '<p class="doux" style="grid-column: 1/-1; text-align: center; padding: 30px;">Aucun titre trouvé dans le catalogue streaming.</p>';
      return;
    }
    guideTvDonnees = resultats;
    majHorodatageCatalogue();
    rendreGrilleGuideTv();
    if (guideTvAbonnementFiltre === 9902) {
      const barreRak = document.createElement('div');
      barreRak.style.cssText = 'grid-column:1/-1; display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; background:#16181c; border:1px solid #ffe50055; border-radius:10px; padding:10px 14px;';
      barreRak.innerHTML = `
        <span class="doux petit">🎬 <b>Rakuten TV (PUB)</b> : ${guideTvDonnees.length} film(s) &amp; série(s) gratuits synchronisés automatiquement.</span>
        <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
          <button type="button" id="btn-rakuten-resync-top" class="pilule claire" style="background:#ffe500; color:#111; border-color:#ffe500; font-size:11px; font-weight:700;">🔄 Actualiser le catalogue</button>
          <a class="pilule" href="https://www.rakuten.tv/fr/gardens/avod-fast" target="_blank" rel="noopener" style="text-decoration:none; font-size:11px;"><svg class="ic-inline-nb" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3.6 9h16.8M3.6 15h16.8"/><path d="M12 3a13 13 0 0 1 0 18M12 3a13 13 0 0 0 0 18"/></svg>Ouvrir Rakuten TV (PUB) ↗</a>
        </div>
      `;
      grille.prepend(barreRak);
      const btnRakTop = $('btn-rakuten-resync-top');
      if (btnRakTop) {
        btnRakTop.addEventListener('click', async function () {
          btnRakTop.disabled = true;
          btnRakTop.textContent = '⏳ Sync…';
          try {
            await appelService('POST', '/guidetv/rakuten/importer-auto', {});
            chargerCatalogueStreaming();
          } catch (_) {
            btnRakTop.disabled = false;
            btnRakTop.textContent = '🔄 Actualiser le catalogue';
          }
        });
      }
    }
    if (guideTvAbonnementFiltre === 1967) {
      const barreMol = document.createElement('div');
      barreMol.style.cssText = 'grid-column:1/-1; display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; background:#16181c; border:1px solid #f7c60044; border-radius:10px; padding:10px 14px;';
      barreMol.innerHTML = `
        <span class="doux petit">🎬 <b>Molotov Gratuit (VOD)</b> : ${guideTvDonnees.length} film(s) &amp; série(s) synchronisés automatiquement (hors chaînes TV).</span>
        <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
          <button type="button" id="btn-molotov-resync-top" class="pilule claire" style="background:#f7c600; color:#111; border-color:#f7c600; font-size:11px; font-weight:700;">🔄 Actualiser le catalogue</button>
          <a class="pilule" href="https://app.molotov.tv/p/gratuit-sur-molotov-channels" target="_blank" rel="noopener" style="text-decoration:none; font-size:11px;"><svg class="ic-inline-nb" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3.6 9h16.8M3.6 15h16.8"/><path d="M12 3a13 13 0 0 1 0 18M12 3a13 13 0 0 0 0 18"/></svg>Ouvrir Molotov Gratuit ↗</a>
        </div>
      `;
      grille.prepend(barreMol);
      const btnMolTop = $('btn-molotov-resync-top');
      if (btnMolTop) {
        btnMolTop.addEventListener('click', async function () {
          btnMolTop.disabled = true;
          btnMolTop.textContent = '⏳ Sync…';
          try {
            await appelService('POST', '/guidetv/molotov/importer-auto', {});
            chargerCatalogueStreaming();
          } catch (_) {
            btnMolTop.disabled = false;
            btnMolTop.textContent = '🔄 Actualiser le catalogue';
          }
        });
      }
    }
    if (guideTvAbonnementFiltre === 9901) {
      const barreFc = document.createElement('div');
      barreFc.style.cssText = 'grid-column:1/-1; display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; background:#16181c; border:1px solid #2f3336; border-radius:10px; padding:10px 14px;';
      barreFc.innerHTML = `
        <span class="doux petit">🎬 <b>Free Ciné</b> : ${guideTvDonnees.length} titre(s) synchronisés automatiquement via l’API Free Ciné.</span>
        <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
          <button type="button" id="btn-freecine-resync-top" class="pilule claire" style="background:#cd001a; color:#fff; font-size:11px; font-weight:700;">🔄 Actualiser le catalogue</button>
          <a class="pilule" href="https://tv.free.fr/home/oqee_cine" target="_blank" rel="noopener" style="text-decoration:none; font-size:11px;"><svg class="ic-inline-nb" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3.6 9h16.8M3.6 15h16.8"/><path d="M12 3a13 13 0 0 1 0 18M12 3a13 13 0 0 0 0 18"/></svg>Ouvrir Free Ciné ↗</a>
        </div>
      `;
      grille.prepend(barreFc);
      const btnResyncTop = $('btn-freecine-resync-top');
      if (btnResyncTop) {
        btnResyncTop.addEventListener('click', async function () {
          btnResyncTop.disabled = true;
          btnResyncTop.textContent = '⏳ Sync…';
          try {
            await appelService('POST', '/guidetv/freecine/importer-auto', {});
            chargerCatalogueStreaming();
          } catch (_) {
            btnResyncTop.disabled = false;
            btnResyncTop.textContent = '🔄 Actualiser le catalogue';
          }
        });
      }
      const inpTop = $('input-import-freecine-top');
      if (inpTop) {
        inpTop.addEventListener('change', async function (ev) {
          const f = ev.target.files && ev.target.files[0];
          if (!f) return;
          try {
            const arr = JSON.parse(await f.text());
            const items = Array.isArray(arr) ? arr : (arr.items || []);
            await appelService('POST', '/guidetv/freecine/sync', { items: items });
            chargerCatalogueStreaming();
          } catch (_) {}
        });
      }
    }
  } catch (err) {
    grille.innerHTML = '<p class="doux" style="grid-column: 1/-1; text-align: center; padding: 30px;">Impossible de charger le catalogue streaming (' + (err.message || err) + ').</p>';
  }
}

async function chargerGuideTv(mode) {
  if (mode) guideTvMode = mode;
  if (guideTvMode !== 'catalogue') {
    guideTvCafeynJourAuto = false;
  }
  actualiserBoutonsMode();

  if (guideTvPlateformes.length === 0) {
    chargerPlateformesStreaming();
  }

  if (guideTvMode === 'catalogue' || (guideTvMode !== 'direct' && guideTvMode !== 'epg' && (guideTvFiltre === 'film' || guideTvFiltre === 'serie'))) {
    await chargerCatalogueStreaming();
    return;
  }

  const grille = $('guidetv-grille');
  if (!grille) return;
  grille.innerHTML = '<p class="doux" style="grid-column: 1/-1; text-align: center; padding: 30px;">Chargement du guide TV (TNT + Freebox EPG)...</p>';

  const endpoint = guideTvMode === 'direct'
    ? '/guidetv/direct'
    : (guideTvMode === 'epg'
      ? ('/guidetv/epg?creneau=' + encodeURIComponent(guideTvCreneauEpg || 'maintenant'))
      : '/guidetv/soir');
  try {
    const rep = await appelService('GET', endpoint);
    if (!rep || !rep.ok || !rep.programmes || rep.programmes.length === 0) {
      grille.innerHTML = '<p class="doux" style="grid-column: 1/-1; text-align: center; padding: 30px;">Aucun programme disponible pour ce mode.</p>';
      return;
    }
    guideTvDonnees = rep.programmes;
    if ($('guidetv-horodatage')) {
      const nbPluto = guideTvDonnees.filter(function (x) { return x.est_pluto || x.source === 'pluto_tv'; }).length;
      const nbRakuten = guideTvDonnees.filter(function (x) { return x.est_rakuten || x.source === 'rakuten_tv'; }).length;
      const nbFbx = guideTvDonnees.filter(function (x) { return x.est_freebox_epg || x.source === 'freebox_epg'; }).length;
      const nbTnt = Math.max(0, guideTvDonnees.length - nbPluto - nbRakuten - nbFbx);
      let modeTexte = '';
      if (guideTvMode === 'epg') {
        modeTexte = `Guide complet Freebox TV · ${rep.label || guideTvCreneauEpg}`;
      } else if (guideTvMode === 'direct') {
        const parts = [];
        if (nbTnt > 0) parts.push(nbTnt + ' TNT');
        if (nbFbx > 0) parts.push(nbFbx + ' Freebox TV');
        if (nbPluto > 0) parts.push(nbPluto + ' Pluto TV');
        if (nbRakuten > 0) parts.push(nbRakuten + ' Rakuten TV');
        modeTexte = 'En direct' + (parts.length ? ' (' + parts.join(' + ') + ')' : '');
      } else {
        modeTexte = 'Soirée du ' + (rep.date || '') + (nbFbx > 0 ? ` (${nbTnt} TNT + ${nbFbx} Freebox TV)` : '');
      }
      $('guidetv-horodatage').textContent = `${guideTvDonnees.length} chaînes · ${modeTexte} · API Freebox, XMLTV, Pluto TV, Rakuten TV & TMDb`;
    }
    rendreGrilleGuideTv();
  } catch (err) {
    grille.innerHTML = '<p class="doux" style="grid-column: 1/-1; text-align: center; padding: 30px;">Impossible de charger le guide TV (' + (err.message || err) + ').</p>';
  }
}

let _cafeynCacheComplet = null;

function normaliserTxtRecherche(s) {
  return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

async function lancerRechercheCafeyn() {
  const champ = $('guidetv-recherche-cafeyn-input');
  if (!champ) return;
  const qBrut = champ.value.trim();
  const q = normaliserTxtRecherche(qBrut);
  const btnEff = $('btn-guidetv-effacer-cafeyn');
  if (btnEff) btnEff.hidden = !qBrut;

  const grille = $('guidetv-grille');
  if (!grille) return;

  // Activer la vue Catalogue → Cafeyn
  guideTvMode = 'catalogue';
  guideTvAbonnementFiltre = 9903;
  guideTvCatSource = 'cafeyn';
  if (guideTvFiltre !== 'tous' && guideTvFiltre !== 'film' && guideTvFiltre !== 'serie') {
    guideTvFiltre = 'tous';
    document.querySelectorAll('#guidetv-filtres .filtre-pill[data-cat]').forEach(function (p) {
      p.classList.toggle('actif', p.dataset.cat === 'tous');
    });
  }
  actualiserBoutonsMode();
  rendreBarreAbonnements();
  majLibellesFiltresGuideTv(true);

  try {
    if (!Array.isArray(_cafeynCacheComplet) || !_cafeynCacheComplet.length) {
      grille.innerHTML = '<p class="doux" style="grid-column: 1/-1; text-align: center; padding: 30px;">⏳ Chargement des magazines et journaux Cafeyn…</p>';
      const rep = await appelService('GET', '/guidetv/streaming/catalogue?type=all&providers=9903&page=1');
      if (rep && rep.ok && Array.isArray(rep.resultats)) {
        _cafeynCacheComplet = rep.resultats;
      } else {
        _cafeynCacheComplet = [];
      }
    }

    const filtres = q
      ? _cafeynCacheComplet.filter(function (it) {
          const hay = normaliserTxtRecherche((it.titre || '') + ' ' + (it.categorie || '') + ' ' + (it.type_presse || ''));
          return hay.includes(q);
        })
      : _cafeynCacheComplet.slice();

    const nbMag = filtres.filter(function (x) { return x.type_presse === 'magazine' || x.media_type === 'movie'; }).length;
    const nbJrn = filtres.filter(function (x) { return x.type_presse === 'journal' || x.media_type === 'tv'; }).length;
    majCompteursFiltresGuideTv({ tous: filtres.length, film: nbMag, serie: nbJrn });

    guideTvDonnees = filtres;
    guideTvCatTotalCatalogue = filtres.length;
    if ($('guidetv-horodatage')) {
      $('guidetv-horodatage').textContent = qBrut
        ? `${filtres.length} résultat(s) Cafeyn pour « ${qBrut} » (${nbMag} Magazines · ${nbJrn} Journaux)`
        : `${filtres.length} Magazines & Journaux sur Cafeyn (${nbMag} Magazines · ${nbJrn} Journaux)`;
    }
    rendreGrilleGuideTv();
    if (!filtres.length) {
      grille.innerHTML = `<p class="doux" style="grid-column: 1/-1; text-align: center; padding: 30px;">Aucun magazine ou journal Cafeyn trouvé pour « ${qBrut.replace(/</g, '&lt;')} ».</p>`;
    }
  } catch (err) {
    grille.innerHTML = '<p class="doux" style="grid-column: 1/-1; text-align: center; padding: 30px;">Erreur recherche Cafeyn : ' + (err.message || err) + '</p>';
  }
}

async function lancerRechercheGuideTv() {
  const champ = $('guidetv-recherche-input');
  if (!champ) return;
  const q = champ.value.trim();
  const btnEffacer = $('btn-guidetv-effacer-recherche');
  if (btnEffacer) btnEffacer.hidden = !q;

  if (!q) {
    guideTvMode = 'soir';
    chargerGuideTv();
    return;
  }

  guideTvMode = 'recherche';
  actualiserBoutonsMode();
  const grille = $('guidetv-grille');
  if (!grille) return;
  grille.innerHTML = '<p class="doux" style="grid-column: 1/-1; text-align: center; padding: 30px;">Recherche de « ' + q + ' » sur TMDb...</p>';

  try {
    const rep = await appelService('GET', '/guidetv/recherche?q=' + encodeURIComponent(q));
    if (!rep || !rep.ok) {
      grille.innerHTML = '<p class="doux" style="grid-column: 1/-1; text-align: center; padding: 30px;">Erreur lors de la recherche (' + (rep && rep.erreur ? rep.erreur : 'Service indisponible') + ').</p>';
      return;
    }

    // Gestion des acteurs ou personnalités trouvés
    const zonePersonnes = $('guidetv-zone-personnes');
    const grillePersonnes = $('guidetv-personnes-grille');
    if (zonePersonnes && grillePersonnes) {
      if (rep.personnes && rep.personnes.length > 0) {
        zonePersonnes.hidden = false;
        grillePersonnes.innerHTML = '';
        rep.personnes.forEach(function (pers) {
          const card = document.createElement('div');
          card.style.cssText = 'flex:0 0 280px; background:#0f1419; border:1px solid #2f3336; border-radius:10px; padding:12px; display:flex; flex-direction:column; gap:8px;';
          const photoUrl = pers.image || 'https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/tv-fr.png';

          let filmoHtml = '';
          if (pers.filmographie && pers.filmographie.length > 0) {
            filmoHtml = `
              <div style="font-size:11px; font-weight:700; color:#1d9bf0; margin-top:4px;">Filmographie notable :</div>
              <div style="display:flex; gap:6px; overflow-x:auto; padding:4px 0;">
                ${pers.filmographie.slice(0, 8).map(function (f) {
                  return `
                    <div class="filmo-mini-carte" data-tmdb-id="${f.tmdb_id}" data-media-type="${f.media_type}" title="${f.titre} (${f.annee || ''}) - ${f.role || ''}" style="flex:0 0 65px; cursor:pointer; text-align:center;">
                      <img src="${f.image_hd || photoUrl}" style="width:65px; height:95px; object-fit:cover; border-radius:4px; border:1px solid #2f3336;">
                      <div style="font-size:10px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; color:#e7e9ea; margin-top:2px;">${f.titre}</div>
                    </div>
                  `;
                }).join('')}
              </div>
            `;
          }

          card.innerHTML = `
            <div style="display:flex; align-items:center; gap:12px;">
              <img src="${photoUrl}" alt="${pers.nom}" style="width:50px; height:50px; border-radius:50%; object-fit:cover; border:2px solid #1d9bf0;">
              <div>
                <strong style="font-size:14px; color:#e7e9ea; display:block;">${pers.nom}</strong>
                <span class="doux petit">${pers.departement || 'Acteur'} · ${pers.filmographie ? pers.filmographie.length : 0} rôles</span>
              </div>
            </div>
            ${filmoHtml}
          `;

          // Clic sur un film de la filmographie de l'acteur
          card.querySelectorAll('.filmo-mini-carte').forEach(function (fEl) {
            fEl.addEventListener('click', async function () {
              const mId = this.dataset.tmdbId;
              const mType = this.dataset.mediaType;
              try {
                const detRep = await appelService('GET', `/guidetv/programme/tmdb_${mType}_${mId}`);
                if (detRep && detRep.ok && detRep.programme) {
                  afficherDetailsProgramme(detRep.programme);
                }
              } catch (e) {}
            });
          });

          grillePersonnes.appendChild(card);
        });
      } else {
        zonePersonnes.hidden = true;
      }
    }

    // Gestion des films et séries
    guideTvDonnees = rep.resultats || [];
    if ($('guidetv-horodatage')) {
      $('guidetv-horodatage').textContent = `${guideTvDonnees.length} film(s)/série(s) trouvé(s) pour « ${q} »`;
    }

    if (guideTvDonnees.length === 0 && (!rep.personnes || rep.personnes.length === 0)) {
      grille.innerHTML = '<p class="doux" style="grid-column: 1/-1; text-align: center; padding: 30px;">Aucun résultat trouvé pour « ' + q + ' ».</p>';
      return;
    }

    rendreGrilleGuideTv();
  } catch (err) {
    grille.innerHTML = '<p class="doux" style="grid-column: 1/-1; text-align: center; padding: 30px;">Erreur de recherche (' + (err.message || err) + ').</p>';
  }
}

function insererBarreCafeynTop(grille, infoFiltre) {
  if (!grille || guideTvMode !== 'catalogue' || (guideTvAbonnementFiltre !== 9903 && guideTvCatSource !== 'cafeyn')) {
    return;
  }
  const tousCaf = guideTvDonnees || [];
  const nbMag = tousCaf.filter(function (x) { return x.type_presse === 'magazine' || x.media_type === 'movie'; }).length;
  const journaux = tousCaf.filter(function (x) { return x.type_presse === 'journal' || x.media_type === 'tv'; });
  const nbJrn = journaux.length;
  const nbJrnJour = journaux.filter(estDateDuJourCafeyn).length;
  const dateJour = dateDuJourFr();
  const dateEff = (infoFiltre && infoFiltre.dateEffective) || dateJour;
  const nbAffiches = (infoFiltre && typeof infoFiltre.nbAffiches === 'number') ? infoFiltre.nbAffiches : tousCaf.length;

  const resumeHtml = guideTvCafeynJourAuto
    ? `🗞️ <b>Mode Journaux du jour (${dateEff})</b> : <b style="color:#38bdf8;">${nbAffiches}</b> journal(aux) ${nbJrnJour > 0 ? 'parus aujourd\'hui' : 'de l\'édition la plus récente'}.`
    : `📰 <b>Cafeyn Presse</b> : <b style="color:#38bdf8;">${nbMag}</b> Magazines · <b style="color:#38bdf8;">${nbJrn}</b> Journaux (<b>${tousCaf.length}</b> au total).`;

  const barreCaf = document.createElement('div');
  barreCaf.id = 'barre-cafeyn-top';
  barreCaf.style.cssText = 'grid-column:1/-1; display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; background:#16181c; border:1px solid #0ea5e955; border-radius:10px; padding:10px 14px;';
  barreCaf.innerHTML = `
    <span class="doux petit">${resumeHtml}</span>
    <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
      <button type="button" id="btn-cafeyn-journaux-jour" class="pilule${guideTvCafeynJourAuto ? ' claire' : ''}" style="${guideTvCafeynJourAuto ? 'background:#0284c7; color:#fff; border-color:#38bdf8;' : ''} font-size:11px; font-weight:700;" title="Afficher automatiquement les journaux parus aujourd'hui (${dateJour})">🗞️ Journaux du jour (${nbJrnJour || nbJrn})</button>
      <button type="button" id="btn-cafeyn-resync-top" class="pilule claire" style="background:#0ea5e9; color:#fff; border-color:#0ea5e9; font-size:11px; font-weight:700;">🔄 Actualiser Cafeyn</button>
      <a class="pilule" href="https://www.cafeyn.co/fr/newsstand" target="_blank" rel="noopener" style="text-decoration:none; font-size:11px;"><svg class="ic-inline-nb" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3.6 9h16.8M3.6 15h16.8"/><path d="M12 3a13 13 0 0 1 0 18M12 3a13 13 0 0 0 0 18"/></svg>Ouvrir Cafeyn ↗</a>
    </div>
  `;
  grille.prepend(barreCaf);

  const btnJrnJour = $('btn-cafeyn-journaux-jour');
  if (btnJrnJour) {
    btnJrnJour.addEventListener('click', function () {
      guideTvCafeynJourAuto = !guideTvCafeynJourAuto;
      if (guideTvCafeynJourAuto && guideTvFiltre === 'film') {
        guideTvFiltre = 'tous';
        document.querySelectorAll('#guidetv-filtres .filtre-pill[data-cat]').forEach(function (pill) {
          pill.classList.toggle('actif', pill.dataset.cat === 'tous');
        });
        chargerCatalogueStreaming();
        return;
      }
      rendreGrilleGuideTv();
    });
  }

  const btnCafTop = $('btn-cafeyn-resync-top');
  if (btnCafTop) {
    btnCafTop.addEventListener('click', async function () {
      btnCafTop.disabled = true;
      btnCafTop.textContent = '⏳ Sync Cafeyn…';
      try {
        _cafeynCacheComplet = null;
        await appelService('POST', '/guidetv/cafeyn/synchroniser', {});
        chargerCatalogueStreaming();
      } catch (_) {
        btnCafTop.disabled = false;
        btnCafTop.textContent = '🔄 Actualiser Cafeyn';
      }
    });
  }
}

window.gtvOuvrirCafeynJournauxDuJour = async function () {
  guideTvMode = 'catalogue';
  guideTvAbonnementFiltre = 9903;
  guideTvCatSource = 'cafeyn';
  guideTvCafeynJourAuto = true;
  guideTvFiltre = 'tous';
  document.querySelectorAll('#guidetv-filtres .filtre-pill[data-cat]').forEach(function (p) {
    p.classList.toggle('actif', p.dataset.cat === 'tous');
  });
  actualiserBoutonsMode();
  rendreBarreAbonnements();
  majLibellesFiltresGuideTv(true);
  await chargerCatalogueStreaming();
};

function rendreGrilleGuideTv() {
  const grille = $('guidetv-grille');
  if (!grille) return;
  grille.innerHTML = '';

  // Mise à jour dynamique des petits compteurs sur la barre de filtres en mode TV / Recherche
  if (guideTvMode === 'recherche') {
    let nbTousR = 0, nbFilmsR = 0, nbSeriesR = 0;
    guideTvDonnees.forEach(function (p) {
      if (guideTvMasquerVodPayante && !p.chaine_nom) {
        const estPlex = Boolean(p.plex_disponible || p.est_plex_local || p.source === 'plex');
        if (!estPlex) {
          const plats = Array.isArray(p.streaming_fr) ? p.streaming_fr : [];
          if (!plats.some(function (s) { return !estOffreVodPayante(s); })) return;
        }
      }
      nbTousR++;
      if (p.media_type === 'movie') nbFilmsR++;
      else if (p.media_type === 'tv') nbSeriesR++;
    });
    majCompteursFiltresGuideTv({ tous: nbTousR, film: nbFilmsR, serie: nbSeriesR });
  } else if (guideTvMode !== 'catalogue') {
    const c = { tous: 0, tnt: 0, freebox: 0, pluto: 0, rakuten: 0, film: 0, serie: 0, divertissement: 0, documentaire: 0, sport: 0, info: 0 };
    const qCh = (guideTvFiltreChaine || '').toLowerCase();
    guideTvDonnees.forEach(function (p) {
      if (qCh) {
        const matchCh = (p.chaine_nom || '').toLowerCase().includes(qCh)
          || String(p.chaine_num || '') === qCh
          || (p.titre || '').toLowerCase().includes(qCh)
          || (p.categorie || '').toLowerCase().includes(qCh);
        if (!matchCh) return;
      }
      c.tous++;
      if (p.est_freebox_epg || p.source === 'freebox_epg') c.freebox++;
      else if (p.est_pluto || p.source === 'pluto_tv') c.pluto++;
      else if (p.est_rakuten || p.source === 'rakuten_tv') c.rakuten++;
      else c.tnt++;
      const cat = (p.categorie || '').toLowerCase();
      if (cat.includes('film') || cat.includes('cinéma') || cat.includes('téléfilm') || cat.includes('court métrage')) c.film++;
      if (cat.includes('série') || cat.includes('feuilleton')) c.serie++;
      if (cat.includes('divertissement') || cat.includes('jeu') || cat.includes('spectacle') || cat.includes('humour')) c.divertissement++;
      if (cat.includes('documentaire') || cat.includes('magazine')) c.documentaire++;
      if (cat.includes('sport') || cat.includes('football') || cat.includes('rugby')) c.sport++;
      if (cat.includes('journal') || cat.includes('info') || cat.includes('météo') || cat.includes('débat')) c.info++;
    });
    majCompteursFiltresGuideTv({
      tous: c.tous,
      tnt: c.tnt > 0 ? c.tnt : null,
      freebox: c.freebox > 0 ? c.freebox : null,
      pluto: c.pluto > 0 ? c.pluto : null,
      rakuten: c.rakuten > 0 ? c.rakuten : null,
      film: c.film > 0 ? c.film : null,
      serie: c.serie > 0 ? c.serie : null,
      divertissement: c.divertissement > 0 ? c.divertissement : null,
      documentaire: c.documentaire > 0 ? c.documentaire : null,
      sport: c.sport > 0 ? c.sport : null,
      info: c.info > 0 ? c.info : null,
    });
  }

  const estVueVodCochee = guideTvMode === 'catalogue' && guideTvAbonnementFiltre !== null && guideTvVodPayantesIds.has(Number(guideTvAbonnementFiltre));
  const progsFiltres = guideTvDonnees.filter(function (p) {
    // Filtre "Exclure les autres services VOD payants" : masque les films/séries qui n'ont aucune offre incluse/gratuite/Plex/VOD cochée
    if (guideTvMasquerVodPayante && !estVueVodCochee && !p.chaine_nom) {
      const estPlex = Boolean(p.plex_disponible || p.est_plex_local || p.source === 'plex');
      if (!estPlex) {
        const plats = Array.isArray(p.streaming_fr) ? p.streaming_fr : [];
        const aOffreIncluse = plats.some(function (s) { return !estOffreVodPayante(s); });
        if (!aOffreIncluse) return false;
      }
    }

    if (guideTvMode === 'recherche') {
      if (guideTvFiltre === 'film') return p.media_type === 'movie';
      if (guideTvFiltre === 'serie') return p.media_type === 'tv';
      return true;
    }
    if (guideTvMode === 'catalogue') {
      return true;
    }

    // Filtre "Lecteur / Enr." (uniquement les programmes TNT / Freebox TV enregistrables — hors Canal+, Pluto, Rakuten)
    if (window.gtvFiltreEnregistrablesActif && (guideTvMode === 'soir' || guideTvMode === 'direct' || guideTvMode === 'epg')) {
      if (typeof window.estChaineEnregistrableFreeTv === 'function' && !window.estChaineEnregistrableFreeTv(p)) {
        return false;
      }
    }

    // Filtre instantané par nom de chaîne, n° canal ou titre d'émission
    if (guideTvFiltreChaine) {
      const qCh = guideTvFiltreChaine.toLowerCase();
      const matchCh = (p.chaine_nom || '').toLowerCase().includes(qCh)
        || String(p.chaine_num || '') === qCh
        || (p.titre || '').toLowerCase().includes(qCh)
        || (p.categorie || '').toLowerCase().includes(qCh);
      if (!matchCh) return false;
    }

    if (guideTvFiltre === 'tous') return true;
    if (guideTvFiltre === 'tnt') return !(p.est_pluto || p.source === 'pluto_tv' || p.est_rakuten || p.source === 'rakuten_tv' || p.est_freebox_epg || p.source === 'freebox_epg');
    if (guideTvFiltre === 'freebox') return Boolean(p.est_freebox_epg || p.source === 'freebox_epg');
    if (guideTvFiltre === 'pluto') return Boolean(p.est_pluto || p.source === 'pluto_tv');
    if (guideTvFiltre === 'rakuten') return Boolean(p.est_rakuten || p.source === 'rakuten_tv');
    const cat = (p.categorie || '').toLowerCase();
    if (guideTvFiltre === 'film') return cat.includes('film') || cat.includes('cinéma') || cat.includes('téléfilm') || cat.includes('court métrage');
    if (guideTvFiltre === 'serie') return cat.includes('série') || cat.includes('feuilleton');
    if (guideTvFiltre === 'divertissement') return cat.includes('divertissement') || cat.includes('jeu') || cat.includes('spectacle') || cat.includes('humour');
    if (guideTvFiltre === 'documentaire') return cat.includes('documentaire') || cat.includes('magazine');
    if (guideTvFiltre === 'sport') return cat.includes('sport') || cat.includes('football') || cat.includes('rugby');
    if (guideTvFiltre === 'info') return cat.includes('journal') || cat.includes('info') || cat.includes('météo') || cat.includes('débat');
    return true;
  });

  let dateEffectiveCafeyn = dateDuJourFr();
  let progsAffiches = progsFiltres;
  if (guideTvMode === 'catalogue' && (guideTvAbonnementFiltre === 9903 || guideTvCatSource === 'cafeyn') && guideTvCafeynJourAuto) {
    const journauxCaf = progsFiltres.filter(function (p) {
      return p.type_presse === 'journal' || p.media_type === 'tv';
    });
    const duJourCaf = journauxCaf.filter(estDateDuJourCafeyn);
    if (duJourCaf.length > 0) {
      progsAffiches = duJourCaf;
    } else if (journauxCaf.length > 0) {
      let maxIso = '';
      let maxFr = '';
      journauxCaf.forEach(function (j) {
        const dFr = j.date_parution || j.annee || '';
        const dIso = dateFrVersIso(dFr);
        if (dIso > maxIso) {
          maxIso = dIso;
          maxFr = dFr;
        }
      });
      dateEffectiveCafeyn = maxFr || dateDuJourFr();
      progsAffiches = maxIso
        ? journauxCaf.filter(function (j) { return dateFrVersIso(j.date_parution || j.annee || '') === maxIso; })
        : journauxCaf;
    } else {
      progsAffiches = [];
    }
  }

  if (progsAffiches.length === 0) {
    grille.innerHTML = '<p class="doux" style="grid-column: 1/-1; text-align: center; padding: 30px;">Aucun programme dans la sélection.</p>';
    insererBarreCafeynTop(grille, { nbAffiches: 0, dateEffective: dateEffectiveCafeyn });
    return;
  }

  progsAffiches.forEach(function (p) {
    const carte = document.createElement('div');
    carte.className = 'carte-prog-tv';
    const visuelUrl = p.image_hd || p.image || p.chaine_logo || '';
    const noteVal = p.tmdb_note || p.note;
    const aNote = noteVal ? `<span class="tv-note-badge">★ ${noteVal}</span>` : '';
    const jaugeDirect = (guideTvMode === 'direct' || (guideTvMode === 'epg' && p.progression_pct > 0)) && p.progression_pct !== undefined
      ? `<div class="tv-direct-progression"><div class="tv-direct-progression-barre" style="width: ${p.progression_pct}%;"></div></div>`
      : '';
    const csaBadge = p.csa && p.csa !== 'Tout public' ? `<span class="tv-badge csa avert">${p.csa}</span>` : (p.csa ? `<span class="tv-badge csa">${p.csa}</span>` : '');
    const sousTitre = p.sous_titre ? `<div class="tv-prog-sous-titre">${p.sous_titre}</div>` : '';

    let tempsBadge = '';
    if (guideTvMode === 'direct') {
      tempsBadge = `${p.debut_heure} - ${p.fin_heure} (${p.restant_min || 0}m rest.)`;
    } else if (p.debut_heure) {
      tempsBadge = `${p.debut_heure} · ${p.duree_min || ''} min`;
    } else if (p.annee) {
      tempsBadge = `${p.annee}`;
    }

    let enTeteCarte = '';
    const estPlutoLive = Boolean(p.est_pluto || p.source === 'pluto_tv');
    const estRakutenLive = Boolean(p.est_rakuten || p.source === 'rakuten_tv');
    const estDansPlex = Boolean(p.plex_disponible || p.est_plex_local || p.source === 'plex');
    const plexPlayUrl = p.plex_url || p.lien_direct || window.nmUrlService('plex_web', 'https://app.plex.tv/desktop');
    const htmlBadgePub = `<span class="tv-badge-pub" title="Programme gratuit financé par la publicité"><svg viewBox="0 0 16 16" width="11" height="11" fill="currentColor" aria-hidden="true"><path d="M13 2.5a1.5 1.5 0 0 1 3 0v11a1.5 1.5 0 0 1-3 0v-.214c-2.162-1.241-4.49-1.843-6.912-2.083l.405 2.712A1 1 0 0 1 5.51 15.1h-.548a1 1 0 0 1-.916-.599l-1.85-3.49a68 68 0 0 0-.202-.003A2.014 2.014 0 0 1 0 9V7a2.02 2.02 0 0 1 1.992-2.013 75 75 0 0 0 2.483-.075c3.043-.154 6.148-.849 8.525-2.199zm1 0v11a.5.5 0 0 0 1 0v-11a.5.5 0 0 0-1 0m-1 1.35c-2.344 1.205-5.209 1.842-8 2.033v4.233q.27.015.537.036c2.568.189 5.093.744 7.463 1.993z"/></svg>PUB</span>`;

    if (p.chaine_nom && !p.est_tf1plus && p.source !== 'tf1plus' && !p.est_francetv && p.source !== 'francetv') {
      const logoFallback = estRakutenLive ? 'icones/streaming/plat-9902.png' : 'icones/streaming/plat-300.png';
      const estCanalChaine = /canal\s*\+|canalplus/i.test(p.chaine_nom) || Number(p.chaine_num) === 4;
      const dispoFtv = (p.dispo_freetv !== undefined) ? Boolean(p.dispo_freetv) : true;
      const dispoCan = (p.dispo_canal !== undefined) ? Boolean(p.dispo_canal) : true;
      const sourceFixe = (dispoFtv !== dispoCan);
      let sourceDefautCarte = 'freetv';
      if (!estPlutoLive && !estRakutenLive) {
        if (dispoCan && !dispoFtv) {
          sourceDefautCarte = 'canalplus';
        } else if (dispoFtv && !dispoCan) {
          sourceDefautCarte = 'freetv';
        } else {
          sourceDefautCarte = estCanalChaine ? 'canalplus' : (typeof window.lecteurTvGetSource === 'function' ? window.lecteurTvGetSource() : 'freetv');
        }
      }
      const titreToggle = sourceFixe
        ? `Disponible uniquement sur ${sourceDefautCarte === 'canalplus' ? 'Canal+' : 'Free TV'} dans votre abonnement`
        : 'Basculer entre Free TV et Canal+ pour regarder en direct';
      const miniLecteurHtml = (estPlutoLive || estRakutenLive)
        ? `<div class="tv-mini-direct-groupe">
            <button type="button" class="btn-tv-mini-ecran" title="Regarder ${p.chaine_nom} en direct dans le mini-écran (Panneau droit)" aria-label="Regarder dans le mini-écran">
              <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="6" width="19" height="13" rx="2.2"/><polyline points="8 3 12 6 16 3"/><polygon points="10 10.5 15 12.5 10 14.5 10 10.5" fill="currentColor" stroke="none"/></svg>
            </button>
          </div>`
        : ((dispoFtv || dispoCan)
          ? `<div class="tv-mini-direct-groupe">
              <button type="button" class="btn-tv-source-toggle${sourceDefautCarte === 'canalplus' ? ' est-canal' : ''}${sourceFixe ? ' source-fixe' : ''}" data-source-tv="${sourceDefautCarte}" data-source-fixe="${sourceFixe ? '1' : '0'}" title="${titreToggle}">${sourceDefautCarte === 'canalplus' ? 'Canal+' : 'FreeTV'}</button>
              <button type="button" class="btn-tv-mini-ecran" title="Regarder ${p.chaine_nom} en direct dans le mini-écran (Panneau droit)" aria-label="Regarder dans le mini-écran">
                <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="6" width="19" height="13" rx="2.2"/><polyline points="8 3 12 6 16 3"/><polygon points="10 10.5 15 12.5 10 14.5 10 10.5" fill="currentColor" stroke="none"/></svg>
              </button>
            </div>`
          : '');
      enTeteCarte = `
        <div class="tv-carte-chaine">
          <span class="tv-chaine-num">${p.chaine_num || ''}</span>
          <img class="tv-chaine-logo" src="${p.chaine_logo}" alt="${p.chaine_nom}" onerror="this.src='${logoFallback}'">
          <span class="tv-chaine-nom">${p.chaine_nom}</span>
          ${(estPlutoLive || estRakutenLive) ? htmlBadgePub : ''}
          ${miniLecteurHtml}
        </div>
      `;
    } else {
      const estCafeynCarte = Boolean(p.est_cafeyn || p.source === 'cafeyn' || guideTvAbonnementFiltre === 9903);
      const typeLib = estCafeynCarte
        ? (p.type_presse === 'journal' || p.media_type === 'tv' ? '🗞️ Journal' : '📖 Magazine')
        : (p.media_type === 'tv' ? '📺 Série' : '🎬 Film');
      const brutPlats = Array.isArray(p.streaming_fr) ? p.streaming_fr.slice() : [];
      if (estDansPlex) {
        brutPlats.unshift({ id: 538, nom: 'Mon Plex', mode: 'Serveur local', est_plex_local: true, url: plexPlayUrl });
      }
      // Déduplication par famille canonique (évite tout doublon Netflix/Ads, HBO Max/Amazon Channel, Prime/Ads, Plex…)
      const nettoyerListePlateformes = function (listeBrute) {
        const parFam = new Map();
        const ordre = [];
        (listeBrute || []).forEach(function (s) {
          if (!s) return;
          if (guideTvMasquerVodPayante && estOffreVodPayante(s)) return;
          const idNum = Number(s.id || 0);
          const n = (s.nom || '').toLowerCase();
          const estVar = n.includes('with ads') || n.includes('amazon channel') || n.includes('apple tv channel')
            || [1796, 2100, 1825, 2101, 582, 2303, 1853, 2243, 1736, 1737].includes(idNum);
          let fam = idNum ? ('id:' + idNum) : ('nom:' + n);
          let idCanon = idNum;
          let nomCanon = s.nom || '';
          if (idNum === 538 || n.includes('plex')) { fam = 'plex'; idCanon = 538; }
          else if (idNum === 8 || idNum === 1796 || n.includes('netflix')) { fam = 'netflix'; idCanon = 8; nomCanon = 'Netflix'; }
          else if ((idNum === 119 || idNum === 2100 || n.includes('prime video')) && !n.includes('channel')) { fam = 'prime'; idCanon = 119; nomCanon = 'Amazon Prime Video'; }
          else if (idNum === 337 || n.includes('disney')) { fam = 'disney'; idCanon = 337; nomCanon = 'Disney+'; }
          else if ([1899, 1825, 2101].includes(idNum) || n.includes('hbo') || n === 'max' || n === 'max amazon channel') { fam = 'hbomax'; idCanon = 1899; nomCanon = 'HBO Max'; }
          else if ([531, 582, 2303, 1853].includes(idNum) || n.includes('paramount')) { fam = 'paramount'; idCanon = 531; nomCanon = 'Paramount+'; }
          else if ([350, 2243].includes(idNum) || n.includes('apple tv+')) { fam = 'appletv'; idCanon = 350; nomCanon = 'Apple TV+'; }
          else if ([685, 56].includes(idNum) || n.includes('ciné+') || n.includes('cine+') || n.includes('ocs')) { fam = 'cineocs'; idCanon = 685; nomCanon = 'Ciné+ OCS'; }
          else if (idNum === 1889 || n.includes('universal+')) { fam = 'universal'; idCanon = 1889; nomCanon = 'Universal+'; }
          else if (idNum === 1735 || n.includes('insomnia')) { fam = 'insomnia'; idCanon = 1735; nomCanon = 'Insomnia'; }
          else if (idNum === 513 || idNum === 1736 || n.includes('shadowz')) { fam = 'shadowz'; idCanon = 513; nomCanon = 'Shadowz'; }
          else if (idNum === 2744 || idNum === 1737 || n.includes('ina madelen') || n === 'ina') { fam = 'ina'; idCanon = 2744; nomCanon = 'INA'; }
          else if (idNum === 1754 || n.includes('tf1')) { fam = 'tf1'; idCanon = 1754; nomCanon = 'TF1+'; }
          else if (idNum === 147 || n.includes('m6+') || n.includes('6play')) { fam = 'm6'; idCanon = 147; nomCanon = 'M6+'; }
          else if (idNum === 381 || n === 'canal+') { fam = 'canal'; idCanon = 381; nomCanon = 'Canal+'; }

          let obj = s;
          if (estVar && idCanon && idCanon !== idNum) {
            obj = Object.assign({}, s, { id: idCanon, nom: nomCanon || s.nom });
          }
          if (!parFam.has(fam)) {
            parFam.set(fam, { estVar: estVar, item: obj });
            ordre.push(fam);
          } else if (parFam.get(fam).estVar && !estVar) {
            parFam.set(fam, { estVar: false, item: obj });
          }
        });
        return ordre.map(function (f) { return parFam.get(f).item; });
      };
      const listePlats = nettoyerListePlateformes(brutPlats);
      // Si un filtre de plateforme est actif (ex. TF1+), placer ce logo en priorité en tête (juste après Plex)
      if (guideTvAbonnementFiltre) {
        const idxFiltre = listePlats.findIndex(function (s) { return Number(s.id) === Number(guideTvAbonnementFiltre); });
        if (idxFiltre > 0) {
          const ciblePlat = listePlats.splice(idxFiltre, 1)[0];
          const posInsert = (listePlats[0] && Number(listePlats[0].id) === 538) ? 1 : 0;
          listePlats.splice(posInsert, 0, ciblePlat);
        }
      }
      const estPluto = guideTvAbonnementFiltre === 300 || listePlats.some(function (s) { return Number(s.id) === 300; });
      const estFreeCine = Boolean(p.est_freecine || p.source === 'freecine' || guideTvAbonnementFiltre === 9901 || listePlats.some(function (s) { return Number(s.id) === 9901; }));
      const estMolotov = Boolean(p.est_molotov || p.source === 'molotov' || guideTvAbonnementFiltre === 1967 || listePlats.some(function (s) { return Number(s.id) === 1967; }));
      const estRakutenAvod = Boolean(p.est_rakuten_avod || p.source === 'rakuten_avod' || guideTvAbonnementFiltre === 9902 || listePlats.some(function (s) { return Number(s.id) === 9902; }));
      const estTf1Plus = Boolean(p.est_tf1plus || p.source === 'tf1plus' || guideTvAbonnementFiltre === 1754);
      const miniLogosHtml = listePlats.length > 0
        ? `<span class="tv-mini-plateformes">${listePlats.slice(0, 5).map(function (s) {
            const src = LOGOS_STREAMING_LOCAUX.has(Number(s.id))
              ? ('icones/streaming/plat-' + s.id + '.png')
              : (s.logo || '');
            const hrefPlat = urlPlateformeStreaming(s, p);
            const titreInfo = ('Ouvrir sur ' + (s.nom || 'Plateforme') + (s.mode ? ' (' + s.mode + ')' : '')).replace(/"/g, '&quot;');
            return src
              ? `<a class="tv-mini-plat-lien" href="${hrefPlat}" target="_blank" rel="noopener" title="${titreInfo}"><img src="${src}" alt="${s.nom || ''}" class="tv-mini-plat-logo" loading="lazy" onerror="this.parentElement.style.display='none'"></a>`
              : `<a class="tv-mini-plat-lien" href="${hrefPlat}" target="_blank" rel="noopener" title="${titreInfo}"><span class="tv-badge" style="font-size:9px;">${s.nom}</span></a>`;
          }).join('')}</span>`
        : '';

      enTeteCarte = `
        <div class="tv-carte-chaine">
          <span style="font-weight:700; font-size:12px; color:#1d9bf0; flex-shrink:0;">${typeLib}</span>
          ${miniLogosHtml}
          ${(estPluto || estFreeCine || estMolotov || estRakutenAvod || estTf1Plus) ? htmlBadgePub : ''}
          <span class="doux petit" style="margin-left:auto; flex-shrink:0;">${p.annee || ''}</span>
        </div>
      `;
    }

    const visuelStyle = visuelUrl
      ? `background-image: url('${visuelUrl}');`
      : `background: linear-gradient(135deg, #1a1f29, #0d1117);`;
    const visuelFallbackHtml = visuelUrl
      ? ''
      : `<div class="tv-visuel-placeholder"><span>${p.media_type === 'tv' ? '📺' : '🎬'}</span><small>${(p.titre || '').slice(0, 32)}</small></div>`;

    const boutonPlayPlexHtml = estDansPlex
      ? `<a class="btn-tv-play-plex" href="${plexPlayUrl}" target="_blank" rel="noopener" title="Lancer la lecture sur votre serveur Plex local">▶ PLAY PLEX</a>`
      : '';

    const estCafeynBtn = Boolean(p.est_cafeyn || p.source === 'cafeyn');
    const estJournalCafeyn = estCafeynBtn && (p.type_presse === 'journal' || p.media_type === 'tv');
    const estDuJourCafeyn = estCafeynBtn && estDateDuJourCafeyn(p);
    const estEnregistrable = Boolean(
      (guideTvMode === 'soir' || guideTvMode === 'direct' || guideTvMode === 'epg')
      && !estCafeynBtn
      && !estPlutoLive
      && !estRakutenLive
      && (typeof window.estChaineEnregistrableFreeTv === 'function' ? window.estChaineEnregistrableFreeTv(p) : Boolean(p.chaine_nom))
    );
    const favTitreAjouter = estJournalCafeyn
      ? 'Ajouter ce journal à mes Favoris (Mode Journal du jour auto)'
      : (estCafeynBtn ? 'Ajouter ce magazine à mes Favoris' : 'Ajouter à mes Favoris (Films, Séries & Docs)');
    const estFavActuel = typeof window.gtvEstFavori === 'function' && window.gtvEstFavori(p);
    const btnFavHtml = `
      <button type="button" class="btn-tv-etoile-fav${estFavActuel ? ' actif' : ''}" title="${estFavActuel ? 'Retirer de mes Favoris' : favTitreAjouter}" aria-label="Favori">
        <svg viewBox="0 0 24 24" width="15" height="15" fill="${estFavActuel ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
      </button>`;
    const btnRecHtml = estEnregistrable ? `
      <button type="button" class="btn-tv-rec-badge" title="Enregistrer « ${(p.titre || '').replace(/"/g, '&quot;')} » sur Free TV (Magnéto Numérique)">
        <span class="gtv-dot-rec"></span><span>Enregistrer</span>
      </button>` : '';

    const overseerrBase = window.nmUrlService('overseerr', '');
    const blocOverseerrHtml = overseerrBase ? `
          <div class="groupe-btn-overseerr">
            <a class="btn-tv-c411 btn-tv-overseerr" href="${overseerrBase}/search?query=${encodeURIComponent(p.titre || '')}" target="_blank" rel="noopener" style="text-decoration:none;" title="Rechercher « ${(p.titre || '').replace(/"/g, '&quot;')} » sur Overseerr">
              <img src="icones/logo-overseerr.png" alt="Overseerr">
              <span>Overseerr</span>
            </a>
            <button class="btn-tv-c411 btn-tv-overseerr-dl" type="button" title="Télécharger / Commander directement « ${(p.titre || '').replace(/"/g, '&quot;')} » dans Overseerr">
              <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            </button>
          </div>` : '';

    const blocC411Html = estCafeynBtn ? '' : `
        <div class="tv-carte-pied-c411">
          <button class="btn-tv-c411 btn-tv-c411-rech" type="button" title="Rechercher « ${(p.titre || '').replace(/"/g, '&quot;')} » sur C411 (page CMS & NAS)">
            <img class="logo-c411-img" src="icones/logo-c411.png" alt="C411">
            <img class="sigle-aimant-img" src="icones/sigle-aimant.svg" alt="Aimant Torrent C411">
          </button>
          ${blocOverseerrHtml}
          ${boutonPlayPlexHtml}
        </div>`;

    carte.innerHTML = `
      ${enTeteCarte}
      <div class="tv-carte-visuel" style="${visuelStyle}${estCafeynBtn ? ' background-size:contain; background-repeat:no-repeat; background-color:#0d1117;' : ''}">
        ${visuelFallbackHtml}
        <div class="tv-visuel-actions-haut">
          ${btnRecHtml}
          ${btnFavHtml}
        </div>
        <div class="tv-visuel-overlay">
          ${tempsBadge ? `<span class="tv-heure-badge">${tempsBadge}</span>` : ''}
          ${aNote}
        </div>
      </div>
      ${jaugeDirect}
      <div class="tv-carte-corps">
        <div class="tv-prog-titre" title="${p.titre}">${p.titre}</div>
        ${sousTitre}
        <div class="tv-prog-badges">
          <span class="tv-badge">${p.categorie || (p.media_type === 'tv' ? 'Série' : 'Cinéma')}</span>
          ${estDuJourCafeyn ? '<span class="tv-badge" style="background:#0ea5e9; color:#fff; font-weight:700;">AUJOURD\'HUI</span>' : ''}
          ${estDansPlex ? '<span class="tv-badge" style="background:#e5a00d; color:#000; font-weight:700;">★ Mon Plex</span>' : ''}
          ${csaBadge}
        </div>
        <p class="tv-prog-synopsis">${p.synopsis || 'Aucun synopsis disponible.'}</p>
      </div>
      <div class="tv-carte-pied tv-carte-pied-col">
        <div class="tv-carte-pied-ligne">
          <button class="pilule btn-details-prog" type="button">Fiche & Synopsis</button>
          ${p.direct_url ? `<a class="pilule claire btn-direct-tv" href="${p.direct_url}" target="_blank" rel="noopener noreferrer">${estCafeynBtn ? (estJournalCafeyn && estDuJourCafeyn ? '📰 Lire le n° du jour' : '📖 Lire sur Cafeyn') : 'Regarder'}</a>` : ''}
        </div>
        ${blocC411Html}
      </div>
    `;

    carte.querySelector('.btn-details-prog').addEventListener('click', function () {
      afficherDetailsProgramme(p);
    });
    const btnSrcCarte = carte.querySelector('.btn-tv-source-toggle');
    if (btnSrcCarte) {
      btnSrcCarte.addEventListener('click', function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        if (btnSrcCarte.dataset.sourceFixe === '1') return;
        const cur = btnSrcCarte.dataset.sourceTv || 'freetv';
        const suiv = cur === 'canalplus' ? 'freetv' : 'canalplus';
        btnSrcCarte.dataset.sourceTv = suiv;
        btnSrcCarte.textContent = suiv === 'canalplus' ? 'Canal+' : 'FreeTV';
        btnSrcCarte.classList.toggle('est-canal', suiv === 'canalplus');
        if (typeof window.lecteurTvSetSource === 'function') {
          window.lecteurTvSetSource(suiv);
        }
      });
    }
    const btnMiniEcran = carte.querySelector('.btn-tv-mini-ecran');
    if (btnMiniEcran) {
      btnMiniEcran.addEventListener('click', function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        const estPlutoCarte = Boolean(p.est_pluto || p.source === 'pluto_tv');
        const estRakutenCarte = Boolean(p.est_rakuten || p.source === 'rakuten_tv');
        const srcChoisie = estPlutoCarte
          ? 'pluto'
          : (estRakutenCarte
            ? 'rakuten'
            : ((btnSrcCarte && btnSrcCarte.dataset.sourceTv)
              || (typeof window.lecteurTvGetSource === 'function' ? window.lecteurTvGetSource() : 'freetv')));
        if (typeof window.lecteurTvLireChaine === 'function') {
          window.lecteurTvLireChaine({
            nom: p.chaine_nom || '',
            num: Number(p.chaine_num || 0),
            plateforme: srcChoisie,
            url: p.direct_url || p.lien_direct || '',
            titre: p.titre || ''
          });
        }
      });
    }
    const btnFavCarte = carte.querySelector('.btn-tv-etoile-fav');
    if (btnFavCarte) {
      btnFavCarte.addEventListener('click', function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        if (typeof window.gtvBasculerFavori === 'function') {
          const actif = window.gtvBasculerFavori(p);
          btnFavCarte.classList.toggle('actif', actif);
          btnFavCarte.title = actif ? 'Retirer de mes Favoris' : favTitreAjouter;
          const poly = btnFavCarte.querySelector('svg');
          if (poly) poly.setAttribute('fill', actif ? 'currentColor' : 'none');
        }
      });
    }
    const btnRecCarte = carte.querySelector('.btn-tv-rec-badge');
    if (btnRecCarte) {
      btnRecCarte.addEventListener('click', function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        if (typeof window.gtvOuvrirEnregistrementFreeTv === 'function') {
          window.gtvOuvrirEnregistrementFreeTv(p, btnRecCarte, guideTvMode === 'direct');
        }
      });
    }
    const btnDlOverseerr = carte.querySelector('.btn-tv-overseerr-dl');
    if (btnDlOverseerr) {
      btnDlOverseerr.addEventListener('click', function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        if (typeof window.gtvCommanderOverseerr === 'function') {
          window.gtvCommanderOverseerr(p, btnDlOverseerr);
        }
      });
    }
    const btnC411 = carte.querySelector('.btn-tv-c411-rech') || carte.querySelector('.btn-tv-c411');
    if (btnC411) {
      btnC411.addEventListener('click', function () {
        rechercherSurMediaC411(p.titre || '');
      });
    }
    const lienDirect = carte.querySelector('.btn-direct-tv');
    if (lienDirect) {
      if (estCafeynBtn) {
        lienDirect.textContent = (estJournalCafeyn && estDuJourCafeyn) ? '📰 Lire le n° du jour' : '📖 Lire sur Cafeyn';
        lienDirect.style.background = '#0ea5e9';
        lienDirect.style.color = '#fff';
        lienDirect.style.fontWeight = '700';
      } else if (p.est_freecine || p.source === 'freecine') {
        lienDirect.textContent = '▶ Free Ciné';
        lienDirect.style.background = '#cd001a';
        lienDirect.style.color = '#fff';
        lienDirect.style.fontWeight = '700';
      } else if (p.est_molotov || p.source === 'molotov') {
        lienDirect.textContent = '▶ Molotov';
        lienDirect.style.background = '#f7c600';
        lienDirect.style.color = '#111';
        lienDirect.style.fontWeight = '700';
      } else if (p.est_rakuten_avod || p.source === 'rakuten_avod' || estRakutenLive) {
        lienDirect.textContent = '▶ Rakuten TV';
        lienDirect.style.background = '#ffe500';
        lienDirect.style.color = '#111';
        lienDirect.style.fontWeight = '700';
      } else if (estPlutoLive) {
        lienDirect.textContent = '▶ Pluto TV';
        lienDirect.style.background = '#ffde00';
        lienDirect.style.color = '#000';
        lienDirect.style.fontWeight = '700';
      } else {
        lienDirect.addEventListener('click', function (e) {
          e.preventDefault();
          ouvrirChoixRegarderTv(p);
        });
      }
    }
    grille.appendChild(carte);
  });
  insererBarreCafeynTop(grille, { nbAffiches: progsAffiches.length, dateEffective: dateEffectiveCafeyn });
  ajouterBarrePaginationCatalogue(grille);
}
window.rendreGrilleGuideTv = rendreGrilleGuideTv;
window.afficherDetailsProgramme = afficherDetailsProgramme;

function urlPlateformeStreaming(s, prog) {
  const id = Number(s && s.id);
  const nom = ((s && s.nom) || '').toLowerCase();
  const titre = ((prog && prog.titre) || '').replace(/[\u00a0\u202f]+/g, ' ').trim();
  const q = titre ? encodeURIComponent(titre) : '';
  const estFreeUltraOuDelta = (guideTvForfaitFreebox === 'ultra' || guideTvForfaitFreebox === 'delta');
  const estSoonerAbonne = (guideTvPlateformes || []).some(function (p) { return Number(p.id) === 389 && p.abonne; });

  if ((s && s.est_plex_local && s.url) || (id === 538 && prog && (prog.plex_url || prog.lien_direct))) {
    return (s && s.url) || prog.plex_url || prog.lien_direct;
  }
  switch (id) {
    case 8: return 'https://www.netflix.com/browse';
    case 119:
    case 10:
    case 582:
    case 2056:
    case 685:
      return 'https://www.primevideo.com/search?phrase=' + q;
    case 1889:
      return estFreeUltraOuDelta ? 'https://tv.free.fr/replay/151' : ('https://www.primevideo.com/search?phrase=' + q);
    case 337: return q ? ('https://www.disneyplus.com/fr-fr/browse/search?nav_search=' + q) : 'https://www.disneyplus.com/fr-fr/browse/search';
    case 193: return 'https://tv.sfr.fr/home';
    case 389: return estSoonerAbonne ? 'https://tv.free.fr/vod/portal_home/14' : 'https://www.sooner.fr';
    case 513:
    case 1736:
      return 'https://tv.free.fr/vod/portal_home/47';
    case 1735:
      return guideTvOptionCanalCine
        ? 'https://www.canalplus.com/chaines/insomnia/'
        : 'https://tv.free.fr/vod/portal_home/11';
    case 2744:
    case 1737:
      return 'https://tv.free.fr/vod/portal_home/49';
    case 381:
    case 1880:
    case 56:
    case 2315:
      return 'https://www.canalplus.com/?nav_search=' + q;
    case 350:
    case 2:
      return 'https://tv.apple.com/fr/search?term=' + q;
    case 1899: return 'https://play.max.com/search?q=' + q;
    case 531:
    case 2303:
      return 'https://www.paramountplus.com/fr/search/?q=' + q;
    case 1754:
      if (s && s.url && /^https:\/\/www\.tf1\.fr\//i.test(s.url) && !s.url.includes('/recherche')) return s.url;
      if (prog && prog.tf1_url && /^https:\/\/www\.tf1\.fr\//i.test(prog.tf1_url)) return prog.tf1_url;
      return q ? ('https://www.tf1.fr/programmes-tv/films?nav_search=' + q) : 'https://www.tf1.fr/programmes-tv/films';
    case 147:
      return q ? ('https://www.m6.fr/recherche?query=' + q) : 'https://www.m6.fr/recherche';
    case 234: return 'https://www.arte.tv/fr/search/?q=' + q;
    case 236:
      if (s && s.url && /^https:\/\/www\.france\.tv\//i.test(s.url) && !s.url.includes('/recherche')) return s.url;
      if (prog && prog.francetv_url && /^https:\/\/www\.france\.tv\//i.test(prog.francetv_url)) return prog.francetv_url;
      return q ? ('https://www.france.tv/recherche/?nav_search=' + q) : 'https://www.france.tv/recherche/';
    case 300:
      return q ? ('https://pluto.tv/fr/search/?term=' + q) : 'https://pluto.tv/fr/search/';
    case 1967: return (s && s.url) || (prog && prog.molotov_url) || 'https://app.molotov.tv/p/gratuit-sur-molotov-channels';
    case 9901: return (s && s.url) || (prog && prog.freecine_url) || 'https://tv.free.fr/home/oqee_cine';
    case 9902: return (s && s.url) || (prog && prog.rakuten_url) || 'https://www.rakuten.tv/fr/gardens/avod-fast';
    case 9903: return (s && s.url) || (prog && prog.cafeyn_url) || 'https://www.cafeyn.co/fr/newsstand';
    case 538: return 'https://watch.plex.tv/search?q=' + q;
    case 1726: return 'https://app.molotov.tv/search?q=' + q;
    case 192: return 'https://www.youtube.com/results?search_query=' + q;
    case 35: return 'https://www.rakuten.tv/fr/search?q=' + q;
    case 58: return 'https://vod.canalplus.com/?nav_search=' + q;
    case 61: return 'https://video-a-la-demande.orange.fr/?nav_search=' + q;
    case 2601: return 'https://www.pathehome.com/fr/search?q=' + q;
    case 2671: return 'https://boutique.arte.tv/search?q=' + q;
    default:
      if (nom.includes('sfr')) return 'https://tv.sfr.fr/home';
      if (nom.includes('universal')) return estFreeUltraOuDelta ? 'https://tv.free.fr/replay/151' : ('https://www.primevideo.com/search?phrase=' + q);
      if (nom.includes('sooner')) return estSoonerAbonne ? 'https://tv.free.fr/vod/portal_home/14' : 'https://www.sooner.fr';
      if (nom.includes('shadowz')) return 'https://tv.free.fr/vod/portal_home/47';
      if (nom.includes('insomnia')) return guideTvOptionCanalCine ? 'https://www.canalplus.com/chaines/insomnia/' : 'https://tv.free.fr/vod/portal_home/11';
      if (nom.includes('ina madelen') || nom === 'ina') return 'https://tv.free.fr/vod/portal_home/49';
      if (nom.includes('pluto')) return q ? ('https://pluto.tv/fr/search/?term=' + q) : 'https://pluto.tv/fr/search/';
      if (nom.includes('canal') && nom.includes('vod')) return 'https://vod.canalplus.com/?nav_search=' + q;
      if (nom.includes('canal')) return 'https://www.canalplus.com/?nav_search=' + q;
      if (nom.includes('orange')) return 'https://video-a-la-demande.orange.fr/?nav_search=' + q;
      if (nom.includes('netflix')) return 'https://www.netflix.com/browse';
      if (nom.includes('prime') || nom.includes('amazon')) return 'https://www.primevideo.com/search?phrase=' + q;
      if (nom.includes('disney')) return q ? ('https://www.disneyplus.com/fr-fr/browse/search?nav_search=' + q) : 'https://www.disneyplus.com/fr-fr/browse/search';
      if (nom.includes('tf1')) {
        if (s && s.url && /^https:\/\/www\.tf1\.fr\//i.test(s.url) && !s.url.includes('/recherche')) return s.url;
        if (prog && prog.tf1_url && /^https:\/\/www\.tf1\.fr\//i.test(prog.tf1_url)) return prog.tf1_url;
        return q ? ('https://www.tf1.fr/programmes-tv/films?nav_search=' + q) : 'https://www.tf1.fr/programmes-tv/films';
      }
      if (nom.includes('m6') || nom.includes('6play')) return q ? ('https://www.m6.fr/recherche?query=' + q) : 'https://www.m6.fr/recherche';
      if (nom.includes('france')) {
        if (s && s.url && /^https:\/\/www\.france\.tv\//i.test(s.url) && !s.url.includes('/recherche')) return s.url;
        if (prog && prog.francetv_url && /^https:\/\/www\.france\.tv\//i.test(prog.francetv_url)) return prog.francetv_url;
        return q ? ('https://www.france.tv/recherche/?nav_search=' + q) : 'https://www.france.tv/recherche/';
      }
      if (nom.includes('apple')) return 'https://tv.apple.com/fr/search?term=' + q;
      if (nom.includes('paramount')) return 'https://www.paramountplus.com/fr/search/?q=' + q;
      if (nom.includes('max')) return 'https://play.max.com/search?q=' + q;
      if (nom.includes('plex')) return 'https://watch.plex.tv/search?q=' + q;
      return 'https://www.google.com/search?q=' + encodeURIComponent(titre + ' ' + ((s && s.nom) || 'streaming'));
  }
}

// État des options de la carte C411 (var : accessibles avant l'init de la vue Médias)
var c411TypeRecherche = 'general';
var c411FiltreFr = false;
var c411SeqRecherche = 0;
var C411_LIBELLES_TYPES = { general: 'Général', films: 'Films', series: 'Séries', audio: 'Livres audio', epub: 'EPUB', pdf: 'PDF' };

function c411LibelleOptions(type, fr) {
  const morceaux = [];
  if (type && type !== 'general') morceaux.push(C411_LIBELLES_TYPES[type] || type);
  if (fr) morceaux.push('Français');
  return morceaux.length ? ' (' + morceaux.join(' · ') + ')' : '';
}

function c411ChoisirType(type) {
  c411TypeRecherche = C411_LIBELLES_TYPES[type] ? type : 'general';
  document.querySelectorAll('#c411-options .c411-chip[data-c411-type]').forEach(function (chip) {
    const actif = chip.dataset.c411Type === c411TypeRecherche;
    chip.classList.toggle('actif', actif);
    chip.setAttribute('aria-pressed', actif ? 'true' : 'false');
  });
}

function c411BasculerFr(actif) {
  c411FiltreFr = !!actif;
  const chip = $('c411-opt-fr');
  if (chip) {
    chip.classList.toggle('actif', c411FiltreFr);
    chip.setAttribute('aria-pressed', c411FiltreFr ? 'true' : 'false');
  }
}

// Poubelle : vide le champ, les résultats, le compteur et remet les options par défaut, sans recharger la page
function c411ToutEffacer() {
  c411SeqRecherche++;
  const champ = $('c411-recherche-input');
  if (champ) champ.value = '';
  const zone = $('c411-resultats-zone');
  if (zone) zone.style.display = 'none';
  if ($('c411-resultats-titre')) $('c411-resultats-titre').textContent = '';
  if ($('c411-resultats-liste')) $('c411-resultats-liste').innerHTML = '';
  if ($('btn-c411-rechercher')) $('btn-c411-rechercher').disabled = false;
  c411ChoisirType('general');
  c411BasculerFr(false);
  if (champ) champ.focus();
}

function rechercherSurMediaC411(titre) {
  const q = (titre || '').trim();
  if (!q) return;
  c411ChoisirType('general');
  vue('medias', document.querySelector('.item[data-vue="medias"]'));
  const inp = $('c411-recherche-input');
  if (inp) inp.value = q;
  const btn = $('btn-c411-rechercher');
  if (btn) btn.click();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

let modalRegarderTvInit = false;
let progRegarderTvCourant = null;

function ouvrirChoixRegarderTv(prog) {
  const modal = $('modal-guidetv-regarder');
  if (!modal) return;
  progRegarderTvCourant = prog || null;
  const info = $('modal-regarder-prog-info');
  if (info) {
    const morceaux = [];
    if (prog && prog.chaine_nom) morceaux.push(prog.chaine_nom);
    if (prog && prog.titre) morceaux.push(prog.titre);
    info.textContent = morceaux.length
      ? (morceaux.join(' · ') + ' — choisissez votre plateforme :')
      : 'Sélectionnez votre service TV en direct :';
  }

  const lienFtv = $('btn-regarder-freetv');
  const lienCp = $('btn-regarder-canalplus');
  const subFtv = $('lbl-regarder-freetv-sub');
  const subCp = $('lbl-regarder-canalplus-sub');
  if (lienFtv) lienFtv.href = 'https://tv.free.fr/home/channels';
  if (lienCp) lienCp.href = 'https://www.canalplus.com/live/';
  if (subFtv) subFtv.textContent = 'tv.free.fr · Chaînes en direct';
  if (subCp) subCp.textContent = 'canalplus.com/live · Direct';

  if (prog && (prog.chaine_nom || prog.chaine_num)) {
    appelService('POST', '/guidetv/lecteur/resoudre', {
      chaine: prog.chaine_nom || '',
      num: Number(prog.chaine_num || 0),
      plateforme: 'freetv',
      titre: prog.titre || ''
    }).then(function (rep) {
      if (!rep || !rep.ok) return;
      if (lienFtv && rep.freetv_url) lienFtv.href = rep.freetv_url;
      if (lienCp && rep.canal_url) lienCp.href = rep.canal_url;
      if (subFtv && rep.oqee_id) subFtv.textContent = `tv.free.fr · Canal OQEE #${rep.oqee_id}`;
      if (subCp && rep.canal_id) subCp.textContent = `canalplus.com · Chaîne #${rep.canal_id}`;
    }).catch(function () {});
  }

  if (!modalRegarderTvInit) {
    modalRegarderTvInit = true;
    const fermer = function () { modal.hidden = true; };
    if ($('btn-fermer-modal-regarder')) {
      $('btn-fermer-modal-regarder').addEventListener('click', fermer);
    }
    modal.addEventListener('click', function (ev) {
      if (ev.target === modal) fermer();
    });
    if ($('btn-regarder-freetv')) {
      $('btn-regarder-freetv').addEventListener('click', fermer);
    }
    if ($('btn-regarder-canalplus')) {
      $('btn-regarder-canalplus').addEventListener('click', fermer);
    }
    if ($('btn-regarder-mini-ecran')) {
      $('btn-regarder-mini-ecran').addEventListener('click', function () {
        const pr = progRegarderTvCourant || {};
        fermer();
        if (typeof window.lecteurTvLireChaine === 'function') {
          window.lecteurTvLireChaine({
            nom: pr.chaine_nom || 'TF1',
            num: Number(pr.chaine_num || 0),
            plateforme: (typeof window.lecteurTvGetSource === 'function' ? window.lecteurTvGetSource() : 'freetv'),
            titre: pr.titre || ''
          });
        }
      });
    }
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && !modal.hidden) fermer();
    });
  }
  modal.hidden = false;
}

async function afficherDetailsProgramme(p) {
  const modal = $('modal-guidetv-details');
  if (!modal) return;

  let progComplet = p;
  if (p.tmdb_id && (!p.cast || !p.streaming_fr)) {
    try {
      const typeMedia = p.media_type || (p.categorie && p.categorie.toLowerCase().includes('série') ? 'tv' : 'movie');
      const detRep = await appelService('GET', `/guidetv/programme/tmdb_${typeMedia}_${p.tmdb_id}`);
      if (detRep && detRep.ok && detRep.programme) {
        progComplet = Object.assign({}, p, detRep.programme);
      }
    } catch (e) {}
  }

  const banniere = $('modal-details-banniere');
  const banniereImg = progComplet.backdrop || progComplet.image_hd || progComplet.image || '';
  if (banniere) {
    banniere.style.backgroundImage = banniereImg ? `url('${banniereImg}')` : 'none';
  }
  const badgeChaine = $('modal-details-chaine');
  if (badgeChaine) {
    if (progComplet.chaine_nom) {
      badgeChaine.innerHTML = `<img src="${progComplet.chaine_logo}" height="20" style="object-fit:contain;"> <strong>${progComplet.chaine_nom} (Canal ${progComplet.chaine_num})</strong>`;
    } else {
      badgeChaine.innerHTML = `<strong>${progComplet.media_type === 'tv' ? '📺 Série' : '🎬 Film'} · ${progComplet.annee || ''}</strong>`;
    }
  }
  if ($('modal-details-titre')) $('modal-details-titre').textContent = progComplet.titre;
  const texteSynopsisModal = progComplet.tmdb_resume || progComplet.synopsis || 'Aucun synopsis disponible.';
  if ($('modal-details-synopsis')) $('modal-details-synopsis').textContent = texteSynopsisModal;

  // Petit HP vocal xAI Studio dans Fiche & Synopsis
  const btnHpModal = $('btn-modal-details-hp');
  const zoneVoixModal = $('modal-details-voix-zone');
  const statutVoixModal = $('modal-details-voix-statut');
  const audioVoixModal = $('modal-details-audio');
  if (audioVoixModal) {
    try { audioVoixModal.pause(); } catch (_) {}
    audioVoixModal.removeAttribute('src');
    audioVoixModal.hidden = true;
  }
  if (zoneVoixModal) zoneVoixModal.hidden = true;
  if (statutVoixModal) statutVoixModal.textContent = '';
  if (btnHpModal) {
    btnHpModal.disabled = false;
    btnHpModal.onclick = async function () {
      const aLire = ((progComplet.titre || '') + '. ' + texteSynopsisModal).trim();
      if (!aLire) return;
      btnHpModal.disabled = true;
      if (zoneVoixModal) zoneVoixModal.hidden = false;
      if (statutVoixModal) {
        statutVoixModal.style.color = '#8ab4f8';
        statutVoixModal.textContent = '⏳ Génération audio xAI Studio en arrière-plan…';
      }
      if (audioVoixModal) {
        try { audioVoixModal.pause(); } catch (_) {}
        audioVoixModal.hidden = true;
      }
      try {
        const rep = await appelService('POST', '/voix/xai/lire', { texte: aLire, voix: 'auto' });
        if (rep && rep.ok && rep.audio_b64) {
          const mime = rep.mime || 'audio/mpeg';
          if (statutVoixModal) {
            statutVoixModal.style.color = '#00ba7c';
            statutVoixModal.textContent = `🔊 Lecture vocale : ${rep.voix || 'xAI Voice'} (${rep.langue === 'en' ? 'Anglais · auto' : 'Français'})`;
          }
          if (audioVoixModal) {
            audioVoixModal.src = 'data:' + mime + ';base64,' + rep.audio_b64;
            audioVoixModal.hidden = false;
            audioVoixModal.play().catch(function () {});
          }
        } else if (statutVoixModal) {
          statutVoixModal.style.color = '#f4212e';
          statutVoixModal.textContent = '⚠ ' + ((rep && rep.erreur) || 'Erreur lors de la génération audio.');
        }
      } catch (err) {
        if (statutVoixModal) {
          statutVoixModal.style.color = '#f4212e';
          statutVoixModal.textContent = '⚠ ' + (err.message || err);
        }
      } finally {
        btnHpModal.disabled = false;
      }
    };
  }

  const metas = $('modal-details-metas');
  if (metas) {
    const duree = progComplet.duree_min ? `${progComplet.duree_min} minutes` : '';
    const note = (progComplet.tmdb_note || progComplet.note) ? `★ ${progComplet.tmdb_note || progComplet.note}/10 (${progComplet.tmdb_vote_count || progComplet.vote_count || 0} avis TMDb)` : '';
    const horaires = progComplet.debut_heure ? `🕒 ${progComplet.debut_heure} - ${progComplet.fin_heure}` : '';
    metas.innerHTML = `
      ${horaires ? `<span>${horaires}</span>` : ''}
      <span>🏷 ${progComplet.categorie || (progComplet.genres ? progComplet.genres.join(', ') : 'Cinéma')}</span>
      ${duree ? `<span>⏱ ${duree}</span>` : ''}
      ${progComplet.csa ? `<span>🛡 ${progComplet.csa}</span>` : ''}
      ${note ? `<strong style="color:#ffd700;">${note}</strong>` : ''}
    `;
  }

  // Zone streaming (disponibilité plateformes — cliquables, dédupliquées)
  const zoneStreaming = $('modal-details-streaming-zone');
  const logosStreaming = $('modal-details-streaming-logos');
  if (zoneStreaming && logosStreaming) {
    if (progComplet.streaming_fr && progComplet.streaming_fr.length > 0) {
      zoneStreaming.hidden = false;
      const vusMod = new Set();
      const platsMod = [];
      progComplet.streaming_fr.forEach(function (s) {
        if (!s) return;
        const idN = Number(s.id || 0);
        const nl = (s.nom || '').toLowerCase();
        const fam = (idN === 538 || nl.includes('plex')) ? 'plex'
          : (idN === 8 || idN === 1796 || nl.includes('netflix')) ? 'netflix'
          : ((idN === 119 || idN === 2100 || nl.includes('prime video')) && !nl.includes('channel')) ? 'prime'
          : (idN === 337 || nl.includes('disney')) ? 'disney'
          : ([1899, 1825, 2101].includes(idN) || nl.includes('hbo') || nl === 'max' || nl === 'max amazon channel') ? 'hbomax'
          : ([531, 582, 2303, 1853].includes(idN) || nl.includes('paramount')) ? 'paramount'
          : ([350, 2243].includes(idN) || nl.includes('apple tv+')) ? 'appletv'
          : ([685, 56].includes(idN) || nl.includes('ciné+') || nl.includes('cine+') || nl.includes('ocs')) ? 'cineocs'
          : (idN === 1889 || nl.includes('universal+')) ? 'universal'
          : (idN === 1754 || nl.includes('tf1')) ? 'tf1'
          : (idN ? 'id:' + idN : 'nom:' + nl);
        if (vusMod.has(fam)) return;
        vusMod.add(fam);
        platsMod.push(s);
      });
      logosStreaming.innerHTML = platsMod.map(function (s) {
        const hrefS = urlPlateformeStreaming(s, progComplet);
        const srcS = LOGOS_STREAMING_LOCAUX.has(Number(s.id)) ? ('icones/streaming/plat-' + s.id + '.png') : (s.logo || '');
        const estViaCanal = Boolean(s.via_canal);
        const sourcesTxt = Array.isArray(s.sources_canal) && s.sources_canal.length ? (' via ' + s.sources_canal.join(', ')) : '';
        const infoTitre = estViaCanal
          ? ('Peut être inclus sur Canal+ (options Ciné Séries ou La Totale' + sourcesTxt + ') — cliquer pour rechercher sur Canal+')
          : ('Ouvrir sur ' + (s.nom || 'Plateforme'));
        const styleLien = estViaCanal
          ? 'display:inline-flex; align-items:center; gap:6px; background:linear-gradient(135deg,#18181b,#271519); padding:4px 10px; border-radius:6px; border:1px solid #e2001a99; text-decoration:none; color:#fff;'
          : 'display:inline-flex; align-items:center; gap:6px; background:#202327; padding:4px 10px; border-radius:6px; border:1px solid #2f3336; text-decoration:none; color:#e7e9ea;';
        const badgeCanal = estViaCanal
          ? `<span style="font-size:10px; font-weight:700; color:#fda4af; background:#e2001a28; border:1px solid #e2001a66; border-radius:4px; padding:1px 5px;">${s.detail_canal || 'Ciné Séries / La Totale'}</span>`
          : '';
        return `
          <a href="${hrefS}" target="_blank" rel="noopener" title="${infoTitre.replace(/"/g, '&quot;')}" style="${styleLien}">
            ${srcS ? `<img src="${srcS}" style="width:20px; height:20px; border-radius:4px; object-fit:cover;" onerror="this.style.display='none'">` : ''}
            <span style="font-size:12px; font-weight:600; color:#e7e9ea;">${s.nom}</span>
            ${badgeCanal}
          </a>
        `;
      }).join('');
    } else {
      zoneStreaming.hidden = true;
    }
  }

  // Zone casting (acteurs cliquables → lance automatiquement la recherche de tous leurs films & séries)
  const zoneCasting = $('modal-details-casting-zone');
  const listeCasting = $('modal-details-casting-liste');
  if (zoneCasting && listeCasting) {
    if (progComplet.cast && progComplet.cast.length > 0) {
      zoneCasting.hidden = false;
      listeCasting.innerHTML = progComplet.cast.map(function (act) {
        const nomEsc = (act.nom || '').replace(/"/g, '&quot;');
        return `
          <button type="button" class="tv-cast-item" data-acteur="${nomEsc}" title="Rechercher tous les films et séries avec ${nomEsc}">
            <img src="${act.photo || 'https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france/tv-fr.png'}" alt="${nomEsc}" class="tv-cast-photo">
            <div class="tv-cast-nom">${act.nom || ''}</div>
            <div class="doux petit tv-cast-role">${act.role || ''}</div>
          </button>
        `;
      }).join('');
      listeCasting.querySelectorAll('.tv-cast-item').forEach(function (btnAct) {
        btnAct.addEventListener('click', function () {
          const nomActeur = (this.dataset.acteur || '').trim();
          if (!nomActeur) return;
          modal.hidden = true;
          const inp = $('guidetv-recherche-input');
          if (inp) inp.value = nomActeur;
          lancerRechercheGuideTv();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        });
      });
    } else {
      zoneCasting.hidden = true;
    }
  }

  // Bande annonce + Programme complet 24h de la chaîne Freebox (si chaîne EPG Freebox)
  const baZone = $('modal-details-ba-zone');
  if (baZone) {
    let htmlBa = '';
    if (progComplet.bande_annonce) {
      htmlBa += `<a class="pilule" href="${progComplet.bande_annonce.url}" target="_blank" style="text-decoration:none; display:inline-flex; align-items:center; gap:6px; margin-right:8px;">▶ Bande-annonce YouTube</a>`;
    }
    if (progComplet.chaine_uuid) {
      htmlBa += `<button type="button" class="pilule" id="btn-modal-grille-24h" style="display:inline-flex; align-items:center; gap:6px;">📅 Programme 24h (${_escFbHtml(progComplet.chaine_nom || 'Chaîne')})</button>`;
      htmlBa += `<div id="modal-grille-24h-liste" hidden style="margin-top:10px; max-height:240px; overflow-y:auto; display:flex; flex-direction:column; gap:6px; background:#0f1319; border:1px solid #2f3336; border-radius:8px; padding:10px;"></div>`;
    }
    baZone.innerHTML = htmlBa;
    const btn24h = $('btn-modal-grille-24h');
    if (btn24h && progComplet.chaine_uuid) {
      btn24h.addEventListener('click', async function () {
        const cont = $('modal-grille-24h-liste');
        if (!cont) return;
        if (!cont.hidden && cont.dataset.charge === '1') { cont.hidden = true; return; }
        cont.hidden = false;
        cont.innerHTML = '<div class="doux petit">Chargement de la programmation 24h…</div>';
        try {
          const r24 = await appelService('GET', '/guidetv/epg/chaine/' + encodeURIComponent(progComplet.chaine_uuid));
          const items = (r24 && r24.ok && Array.isArray(r24.programmes)) ? r24.programmes : [];
          if (!items.length) {
            cont.innerHTML = '<div class="doux petit">Aucun autre programme annoncé sur les prochaines 24h.</div>';
            return;
          }
          cont.dataset.charge = '1';
          cont.innerHTML = items.map(function (it) {
            const actifStyle = it.en_cours ? 'border-color:#1d9bf0; background:#142233;' : 'border-color:#262b33; background:#16181c;';
            return `
              <div style="display:flex; gap:10px; align-items:flex-start; padding:6px 8px; border-radius:6px; border:1px solid; ${actifStyle}">
                <span style="font-family:monospace; font-size:12px; font-weight:700; color:${it.en_cours ? '#38bdf8' : '#9ca3af'}; white-space:nowrap;">${_escFbHtml(it.debut_heure)}–${_escFbHtml(it.fin_heure)}</span>
                <div style="min-width:0; flex:1;">
                  <div style="font-size:12.5px; font-weight:600; color:#e7e9ea;">${_escFbHtml(it.titre)}${it.en_cours ? ' <span style="color:#38bdf8; font-size:10px;">● EN DIRECT</span>' : ''}</div>
                  ${it.categorie ? `<div class="doux petit" style="font-size:11px;">${_escFbHtml(it.categorie)} · ${it.duree_min} min</div>` : ''}
                </div>
              </div>
            `;
          }).join('');
        } catch (err) {
          cont.innerHTML = '<div class="doux petit">Erreur chargement grille 24h.</div>';
        }
      });
    }
  }

  const lienTv = $('modal-details-lien-tv');
  if (lienTv) {
    if (progComplet.est_plex_local || progComplet.source === 'plex') {
      lienTv.hidden = false;
      lienTv.textContent = '▶ Regarder sur Plex Web';
      lienTv.href = progComplet.lien_direct || window.nmUrlService('plex_web', 'https://app.plex.tv/desktop');
      lienTv.onclick = null;
    } else if (progComplet.est_pluto || progComplet.source === 'pluto_tv') {
      lienTv.hidden = false;
      lienTv.textContent = '▶ Regarder sur Pluto TV';
      lienTv.href = progComplet.direct_url || 'https://pluto.tv/fr/live-tv';
      lienTv.onclick = null;
    } else if (progComplet.est_rakuten || progComplet.source === 'rakuten_tv' || progComplet.est_rakuten_avod || progComplet.source === 'rakuten_avod') {
      lienTv.hidden = false;
      lienTv.textContent = '▶ Regarder sur Rakuten TV';
      lienTv.href = progComplet.direct_url || progComplet.rakuten_url || 'https://www.rakuten.tv/fr/live_channels/top-movies-rakuten-tv';
      lienTv.onclick = null;
    } else if (progComplet.direct_url) {
      lienTv.hidden = false;
      lienTv.textContent = 'Regarder';
      lienTv.href = 'https://tv.free.fr/home/channels';
      lienTv.onclick = function (e) {
        e.preventDefault();
        ouvrirChoixRegarderTv(progComplet);
      };
    } else {
      lienTv.hidden = true;
    }
  }
  modal.hidden = false;
}

const IDS_FORFAIT_FREEBOX = {
  ultra: [381, 119, 8, 337, 1889],
  delta: [119, 8, 1889],
  pop: [9901],
  revolution: [9901],
  aucun: [],
};
const IDS_OPTION_CANAL_CINE = [1899, 531, 350, 685, 1735];

function preCocherPlateformesForfait(ids) {
  (ids || []).forEach(function (id) {
    const cb = document.querySelector('.cb-abo-plat[value="' + id + '"]');
    if (cb) cb.checked = true;
  });
}

async function ouvrirConfigGuideTv() {
  const modal = $('modal-guidetv-config-box');
  if (!modal) return;
  try {
    const rep = await appelService('GET', '/guidetv/config');
    if (rep && rep.ok && rep.config) {
      $('cfg-tmdb-cle').value = '';
      $('cfg-tmdb-statut').textContent = rep.config.cle_tmdb_active
        ? `Jeton / Clé actif(ve) : ${rep.config.cle_tmdb_masquee}`
        : 'Aucune clé TMDb configurée (visuels standards).';
      if ($('cfg-forfait-freebox')) {
        $('cfg-forfait-freebox').value = rep.config.forfait_freebox || 'aucun';
      }
      if ($('cfg-option-canal-cine')) {
        const optCan = Boolean(rep.config.option_canal_cine_series);
        $('cfg-option-canal-cine').checked = optCan;
        guideTvOptionCanalCine = optCan;
      }
      if ($('cfg-sans-vod-payante')) {
        $('cfg-sans-vod-payante').checked = (rep.config.sans_vod_payante !== false);
      }
      if ($('cfg-cafeyn-actif')) {
        $('cfg-cafeyn-actif').checked = (rep.config.cafeyn_actif !== false);
      }
    }
    const repPlat = await appelService('GET', '/guidetv/streaming/plateformes');
    if (repPlat && repPlat.ok && repPlat.plateformes) {
      guideTvPlateformes = repPlat.plateformes;
      guideTvVodPayantes = Array.isArray(repPlat.vod_payantes) ? repPlat.vod_payantes : [];
      guideTvVodPayantesIds = new Set(
        guideTvVodPayantes.filter(function (v) { return v.abonne; }).map(function (v) { return Number(v.id); })
      );
      const grilleVod = $('cfg-vod-grille');
      if (grilleVod) {
        grilleVod.innerHTML = guideTvVodPayantes.map(function (p) {
          const checked = p.abonne ? 'checked' : '';
          return `
            <label style="display:flex; align-items:center; gap:8px; background:#16181c; padding:6px 10px; border-radius:6px; border:1px solid #2f3336; cursor:pointer; font-size:12px;">
              <input type="checkbox" class="cb-vod-plat" value="${p.id}" ${checked}>
              ${iconePlateformeStreaming(p)}
              <span style="color:#e7e9ea;">${p.nom}</span>
            </label>
          `;
        }).join('');
      }
      const grille = $('cfg-abos-grille');
      if (grille) {
        grille.innerHTML = repPlat.plateformes.map(function (p) {
          const checked = p.abonne ? 'checked' : '';
          return `
            <label style="display:flex; align-items:center; gap:8px; background:#16181c; padding:6px 10px; border-radius:6px; border:1px solid #2f3336; cursor:pointer; font-size:12px;">
              <input type="checkbox" class="cb-abo-plat" value="${p.id}" ${checked}>
              ${iconePlateformeStreaming(p)}
              <span style="color:#e7e9ea;">${p.nom}</span>
            </label>
          `;
        }).join('');
      }
    }
    const selFb = $('cfg-forfait-freebox');
    if (selFb && !selFb.dataset.lie) {
      selFb.dataset.lie = '1';
      selFb.addEventListener('change', function () {
        preCocherPlateformesForfait(IDS_FORFAIT_FREEBOX[selFb.value] || []);
      });
    }
    const cbCanal = $('cfg-option-canal-cine');
    if (cbCanal && !cbCanal.dataset.lie) {
      cbCanal.dataset.lie = '1';
      cbCanal.addEventListener('change', function () {
        if (cbCanal.checked) preCocherPlateformesForfait(IDS_OPTION_CANAL_CINE);
      });
    }
  } catch (err) {}
  modal.hidden = false;
}

async function sauverConfigGuideTv() {
  const cle = $('cfg-tmdb-cle').value.trim();
  const checkboxes = document.querySelectorAll('.cb-abo-plat:checked');
  const abos = Array.from(checkboxes).map(function (cb) { return parseInt(cb.value, 10); });
  const checkboxesVod = document.querySelectorAll('.cb-vod-plat:checked');
  const vodPayantes = Array.from(checkboxesVod).map(function (cb) { return parseInt(cb.value, 10); });
  const forfaitFreebox = ($('cfg-forfait-freebox') && $('cfg-forfait-freebox').value) || 'aucun';
  const optionCanalCine = Boolean($('cfg-option-canal-cine') && $('cfg-option-canal-cine').checked);
  const sansVodPayante = $('cfg-sans-vod-payante') ? Boolean($('cfg-sans-vod-payante').checked) : true;
  const cafeynActif = $('cfg-cafeyn-actif') ? Boolean($('cfg-cafeyn-actif').checked) : true;
  const abosFinaux = cafeynActif ? abos : abos.filter(function (x) { return Number(x) !== 9903; });

  const btn = $('btn-sauver-cfg-tmdb');
  btn.disabled = true;
  btn.textContent = 'Enregistrement...';
  try {
    const charge = {
      abonnements: abosFinaux,
      vod_payantes: vodPayantes,
      forfait_freebox: forfaitFreebox,
      option_canal_cine_series: optionCanalCine,
      sans_vod_payante: sansVodPayante,
      cafeyn_actif: cafeynActif,
    };
    if (cle) charge.cle_tmdb = cle;
    const rep = await appelService('POST', '/guidetv/config', charge);
    if (rep && rep.ok) {
      guideTvForfaitFreebox = (forfaitFreebox || 'aucun').toLowerCase();
      guideTvOptionCanalCine = optionCanalCine;
      appliquerModeleFreebox();
      guideTvMasquerVodPayante = sansVodPayante;
      guideTvVodPayantesIds = new Set(vodPayantes.map(Number));
      if (typeof window.appliquerVisibiliteCafeyn === 'function') window.appliquerVisibiliteCafeyn(cafeynActif);
      if (typeof window.rafraichirResumeMagneto === 'function') window.rafraichirResumeMagneto(false);
      await appelService('POST', '/guidetv/streaming/abonnements', { abonnements: abosFinaux });
      $('modal-guidetv-config-box').hidden = true;
      await chargerPlateformesStreaming();
      chargerGuideTv();
      chargerGuideTvSoirSommaire();
    }
  } catch (err) {
    alert('Erreur enregistrement config : ' + (err.message || err));
  } finally {
    btn.disabled = false;
    btn.textContent = 'Enregistrer';
  }
}

// ------------------------------------------------------------------ Spotify (Lot 10)
let spotifyEtatCache = null;

async function rafraichirSpotify() {
  const miniTitre = $('spotify-mini-titre');
  const miniArtiste = $('spotify-mini-artiste');
  const miniPochette = $('spotify-mini-pochette');
  const miniBarre = $('spotify-mini-progression');
  const btnPlay = $('sp-btn-play');
  const btnShuffle = $('sp-btn-shuffle');
  const statutTexte = $('spotify-statut-texte');
  const pastille = $('spotify-pastille');

  try {
    const rep = await appelService('GET', '/spotify/etat');
    if (!rep || !rep.ok) return;
    spotifyEtatCache = rep;

    if (statutTexte) {
      statutTexte.textContent = rep.en_lecture ? 'En lecture' : (rep.connecte ? 'En pause' : 'Prêt');
    }
    if (pastille) {
      const pt = $('spotify-point');
      if (pt) pt.className = 'point ' + (rep.en_lecture ? 'vert' : (rep.connecte ? 'jaune' : 'vert'));
    }

    if (miniTitre) {
      miniTitre.textContent = rep.titre || (rep.connecte ? 'Aucune lecture en cours' : 'Spotify Web Player');
    }
    if (miniArtiste) {
      miniArtiste.textContent = rep.artiste || (rep.connecte ? 'Connecté' : 'Anti-pub actif');
    }
    if (miniPochette) {
      if (rep.pochette) {
        miniPochette.style.backgroundImage = `url('${rep.pochette}')`;
      } else {
        miniPochette.style.backgroundImage = 'none';
      }
    }
    if (miniBarre) {
      miniBarre.style.width = (rep.progression_pct || 0) + '%';
    }
    if (btnPlay) {
      btnPlay.textContent = rep.en_lecture ? '⏸' : '▶';
    }
    if (btnShuffle) {
      btnShuffle.classList.toggle('actif', !!rep.aleatoire);
    }

    // Mise à jour de la vue dédiée si visible
    if ($('sp-vue-titre')) {
      $('sp-vue-titre').textContent = rep.titre || 'Prêt pour la lecture';
      $('sp-vue-artiste').textContent = rep.artiste || 'Spotify Web Player (anti-pub actif)';
      if ($('sp-vue-pochette')) {
        $('sp-vue-pochette').style.backgroundImage = rep.pochette ? `url('${rep.pochette}')` : 'none';
      }
      if ($('sp-vue-barre')) $('sp-vue-barre').style.width = (rep.progression_pct || 0) + '%';
      if ($('sp-vue-play')) $('sp-vue-play').textContent = rep.en_lecture ? '⏸' : '▶';
      if ($('sp-vue-nom-appareil')) $('sp-vue-nom-appareil').textContent = rep.appareil || 'Lecteur Web';
      if ($('sp-vue-volume') && rep.volume_pct !== undefined) $('sp-vue-volume').value = rep.volume_pct;
      if ($('sp-vue-shuffle')) $('sp-vue-shuffle').classList.toggle('actif', !!rep.aleatoire);

      const msEnMinSec = function (ms) {
        if (!ms) return '0:00';
        const s = Math.floor(ms / 1000);
        const m = Math.floor(s / 60);
        const reste = s % 60;
        return m + ':' + (reste < 10 ? '0' : '') + reste;
      };
      if ($('sp-vue-temps-ecoule')) $('sp-vue-temps-ecoule').textContent = msEnMinSec(rep.progression_ms);
      if ($('sp-vue-temps-total')) $('sp-vue-temps-total').textContent = msEnMinSec(rep.duree_ms);
    }
  } catch (err) {
    if (statutTexte) statutTexte.textContent = 'Hors ligne';
  }
}

async function envoyerActionSpotify(action, valeur) {
  try {
    const rep = await appelService('POST', '/spotify/action', { action: action, valeur: valeur });
    if ((!rep || !rep.ok) && action === 'play') {
      chrome.tabs.create({ url: 'https://open.spotify.com' });
    }
    setTimeout(rafraichirSpotify, 300);
  } catch (err) {
    if (action === 'play') {
      chrome.tabs.create({ url: 'https://open.spotify.com' });
    }
  }
}

async function rafraichirSpotifyVue() {
  await rafraichirSpotify();
  const liste = $('sp-liste-playlists');
  if (!liste) return;

  try {
    const rep = await appelService('GET', '/spotify/playlists');
    const playlists = (rep && rep.playlists) || [];
    if (playlists.length > 0) {
      liste.innerHTML = '';
      playlists.forEach(function (pl) {
        const carte = document.createElement('div');
        carte.className = 'spotify-carte-pl';
        carte.style.cssText = 'background:#181818; border:1px solid #282828; border-radius:8px; padding:12px; cursor:pointer;';
        const imgHtml = pl.image
          ? `<div style="width:100%; height:120px; background-image:url('${pl.image}'); background-size:cover; background-position:center; border-radius:6px;"></div>`
          : `<div style="width:100%; height:120px; background:#282828; border-radius:6px; display:flex; align-items:center; justify-content:center; color:#1db954; font-size:32px;">♪</div>`;
        carte.innerHTML = `
          ${imgHtml}
          <div style="margin-top:8px; font-weight:700; font-size:13px; color:#fff; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${pl.nom}</div>
          <div class="doux petit">${pl.nb_titres} titres</div>
        `;
        carte.addEventListener('click', async function () {
          try {
            await appelService('POST', '/spotify/lire', { uri: pl.uri });
            setTimeout(rafraichirSpotify, 500);
          } catch (e) {
            chrome.tabs.create({ url: 'https://open.spotify.com/playlist/' + pl.id });
          }
        });
        liste.appendChild(carte);
      });
    }
  } catch (err) {}

  try {
    const repCfg = await appelService('GET', '/spotify/config');
    if (repCfg && repCfg.ok && repCfg.config) {
      if ($('sp-cfg-client-id')) $('sp-cfg-client-id').value = '';
      if ($('sp-cfg-statut')) {
        $('sp-cfg-statut').textContent = repCfg.config.client_id_actif
          ? `Client ID actif : ${repCfg.config.client_id_masque}`
          : 'Aucun Client ID configuré. Le lecteur Web et l\'anti-pub restent pleinement fonctionnels.';
      }
    }
  } catch (err) {}
}

async function sauverConfigSpotify() {
  if (!$('sp-cfg-client-id') || !$('btn-sp-sauver-cfg')) return;
  const cid = $('sp-cfg-client-id').value.trim();
  const btn = $('btn-sp-sauver-cfg');
  btn.disabled = true;
  btn.textContent = 'Enregistrement...';
  try {
    const rep = await appelService('POST', '/spotify/config', { client_id: cid });
    if (rep && rep.ok) {
      $('sp-panneau-config').hidden = true;
      rafraichirSpotifyVue();
    }
  } catch (err) {
    alert('Erreur enregistrement : ' + (err.message || err));
  } finally {
    btn.disabled = false;
    btn.textContent = 'Enregistrer';
  }
}

function verifier1Password() {
  const btn = $('btn-raccourci-1password');
  if (!btn) return;
  const urlStore = 'https://chromewebstore.google.com/detail/1password-%E2%80%93-password-mana/aeblfdkhhhdcdjpifhhbdiojplfjncoa';

  btn.onclick = function (e) {
    e.preventDefault();
    if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.create) {
      chrome.tabs.create({ url: urlStore });
    } else {
      window.open(urlStore, '_blank');
    }
  };

  const marquerInstalle = function (id) {
    btn.textContent = '🔑 1Password (Installé ✓)';
    btn.classList.add('claire');
    btn.style.color = '#00ba7c';
    btn.style.borderColor = '#00ba7c';
    btn.title = '1Password est installé et actif dans votre navigateur';
    btn.onclick = function (e) {
      e.preventDefault();
      if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.create) {
        chrome.tabs.create({ url: 'chrome://extensions/?id=' + (id || 'aeblfdkhhhdcdjpifhhbdiojplfjncoa') });
      }
    };
  };

  if (typeof chrome !== 'undefined' && chrome.management && chrome.management.getAll) {
    chrome.management.getAll(function (extensions) {
      if (chrome.runtime.lastError || !extensions) return;
      const unPass = extensions.find(function (ext) {
        return (ext.id === 'aeblfdkhhhdcdjpifhhbdiojplfjncoa' || (ext.name && ext.name.toLowerCase().includes('1password'))) && ext.enabled;
      });
      if (unPass) {
        marquerInstalle(unPass.id);
      }
    });
  }

  // Redirection globale pour toute URL Web Store tronquée par Ungoogled
  if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.onUpdated) {
    chrome.tabs.onUpdated.addListener(function (tabId, changeInfo, tab) {
      const u = (changeInfo.url || (tab && tab.url) || '');
      if (u && (u.includes('qjz9zk') && u.includes('webstore') || u.includes('chrome.google.com/webstore'))) {
        chrome.tabs.update(tabId, { url: 'https://chromewebstore.google.com/' });
      }
    });
  }
}

// ------------------------------------------------------------------ démarrage
async function demarrer() {
  const r = await chrome.storage.local.get('accueil');
  reglages = Object.assign({}, DEFAUT, r.accueil || {});
  reglages.colonnes = Object.assign({ gauche: false, droite: false }, reglages.colonnes || {});
  appliquerColonnes();
  remplirMoteurs($('moteur'));
  remplirMoteurs($('reglage-moteur'));
  $('nom-utilisateur').textContent = reglages.nom;
  $('avatar').textContent = (reglages.nom || '?').charAt(0).toUpperCase();
  $('nom-machine').textContent = reglages.machine;
  $('reglage-nom').value = reglages.nom;
  $('reglage-machine').value = reglages.machine;
  $('bandeau-moteur').hidden = !!reglages.bandeauMoteurFait;

  $('recherche').addEventListener('submit', rechercher);
  [$('moteur'), $('reglage-moteur')].forEach(function (s) {
    s.addEventListener('change', function () { reglages.moteur = s.value; $('moteur').value = s.value; $('reglage-moteur').value = s.value; sauver(); });
  });
  $('reglage-nom').addEventListener('change', function () { reglages.nom = $('reglage-nom').value.trim() || DEFAUT.nom; sauver(); $('nom-utilisateur').textContent = reglages.nom; $('avatar').textContent = reglages.nom.charAt(0).toUpperCase(); });
  $('reglage-machine').addEventListener('change', function () { reglages.machine = $('reglage-machine').value.trim(); sauver(); $('nom-machine').textContent = reglages.machine; });

  function carteQbitAccueilVisible() {
    try { return localStorage.getItem('nm_accueil_carte_qbittorrent_v1') === '1'; } catch (_) { return false; }
  }
  function appliquerCarteQbitAccueil() {
    const el = $('carte-qbittorrent');
    if (!el) return;
    const on = carteQbitAccueilVisible();
    el.hidden = !on;
    el.style.display = on ? '' : 'none';
    const cb = $('reglage-carte-qbit');
    if (cb) cb.checked = on;
  }
  appliquerCarteQbitAccueil();
  if ($('reglage-carte-qbit')) {
    $('reglage-carte-qbit').addEventListener('change', function () {
      try { localStorage.setItem('nm_accueil_carte_qbittorrent_v1', this.checked ? '1' : '0'); } catch (_) {}
      appliquerCarteQbitAccueil();
    });
  }

  const ouvrirReglageMoteur = function () { chrome.tabs.create({ url: 'chrome://settings/search' }); };
  $('moteur-reglage').addEventListener('click', ouvrirReglageMoteur);
  $('reglage-moteur-adresse').addEventListener('click', ouvrirReglageMoteur);
  $('moteur-fait').addEventListener('click', function () { reglages.bandeauMoteurFait = true; sauver(); $('bandeau-moteur').hidden = true; });
  $('replier-gauche').addEventListener('click', function () { basculer('gauche'); });
  $('replier-droite').addEventListener('click', function () { basculer('droite'); });
  if ($('btn-fermer-gauche')) {
    $('btn-fermer-gauche').addEventListener('click', function () { basculer('gauche'); });
  }
  initAccordeons();
  verifier1Password();
  document.addEventListener('keydown', function (e) {
    const cible = e.target;
    if (e.ctrlKey || e.altKey || e.metaKey || (cible && /^(INPUT|SELECT|TEXTAREA)$/.test(cible.tagName))) { return; }
    if (e.key === '[') { e.preventDefault(); basculer('gauche'); }
    if (e.key === ']') { e.preventDefault(); basculer('droite'); }
  });
  document.querySelectorAll('.item').forEach(function (el) {
    el.addEventListener('click', function (e) {
      if (!el.dataset.vue) {
        // C'est un lien direct (ex: Web Store) : ouvrir via chrome.tabs.create pour garantir l'absence de substitution
        if (el.href) {
          e.preventDefault();
          if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.create) {
            chrome.tabs.create({ url: el.href });
          } else {
            window.open(el.href, '_blank');
          }
        }
        return;
      }
      e.preventDefault();
      vue(el.dataset.vue, el);
    });
  });
  document.querySelectorAll('.onglet').forEach(function (o) { o.addEventListener('click', function () { onglet(o.dataset.onglet); }); });
  $('tuiles-modifier').addEventListener('click', function () {
    const modif = $('tuiles').classList.toggle('modif');
    $('ajout-tuile').hidden = !modif;
    $('tuiles-modifier').textContent = modif ? 'Terminé' : 'Modifier';
  });
  $('ajout-tuile').addEventListener('submit', ajouterTuile);
  $('tuiles-auto').addEventListener('click', async function () { reglages.tuiles = null; await sauver(); afficherTuiles(); });
  $('tor-ouvrir').addEventListener('click', ouvrirTor);
  $('tor-ouvrir-2').addEventListener('click', ouvrirTor);
  $('tor-arreter').addEventListener('click', arreterTor);
  PAYS_TOR.forEach(function (p) { const o = document.createElement('option'); o.value = p[0]; o.textContent = p[1]; $('tor-pays').appendChild(o); });
  $('tor-pays').addEventListener('change', async function () {
    const s = $('tor-pays'); s.disabled = true; $('tor-pays-texte').textContent = 'Changement de pays…';
    try { afficherTor(await appelService('POST', '/tor/pays', { pays: s.value })); }
    catch (err) { $('tor-pays-texte').textContent = 'Pays : ' + (err.message || err); }
    finally { s.disabled = false; }
  });
  function rafraichirToutApresConnexion() {
    rafraichirService();
    rafraichirBloqueur();
    rafraichirWireGuard();
    rafraichirFreebox();
    rafraichirFreeboxVue();
    rafraichirMedias();
    rafraichirQBittorrent();
    chargerGuideTvSoirSommaire();
    chargerPlateformesStreaming();
    if (typeof guideTvMode !== 'undefined' && guideTvMode) {
      chargerGuideTv();
    }
    rafraichirSpotify();
    rafraichirBots();
    chargerActuDonnees();
    chargerBoiteX();
    verifierEtatAssistantAuDemarrage();
    chargerGestionScripts();
    actualiserC411Vue();
  }
  chrome.storage.onChanged.addListener(function (ch, zone) {
    if (zone === 'session' && ch.jetonService) {
      rafraichirToutApresConnexion();
    }
  });

  $('btn-nouveau-script').addEventListener('click', function () {
    $('form-script').hidden = false;
    $('script-nom').value = '';
    $('script-code').value = '// ==UserScript==\n// @name Mon Script\n// @description Nouveau script personnalisé\n// @version 1.0.0\n// @match *://*/*\n// @run-at document-idle\n// @world ISOLATED\n// ==/UserScript==\n\nconsole.log("Script maison actif !");\n';
  });
  $('btn-annuler-script').addEventListener('click', function () { $('form-script').hidden = true; });
  $('form-script').addEventListener('submit', async function (e) {
    e.preventDefault();
    const nom = $('script-nom').value.trim();
    const code = $('script-code').value;
    if (!nom || !code) return;
    try {
      await appelService('POST', '/scripts', { nom: nom, code: code });
      $('form-script').hidden = true;
      chargerGestionScripts();
    } catch (err) {
      alert('Erreur: ' + err.message);
    }
  });

  $('btn-vpn-config').addEventListener('click', function () {
    const f = $('vpn-config-form');
    f.hidden = !f.hidden;
  });
  $('btn-vpn-fermer-conf').addEventListener('click', function () { $('vpn-config-form').hidden = true; });
  $('btn-vpn-sauver-conf').addEventListener('click', async function () {
    const texte = $('vpn-config-texte').value.trim();
    if (!texte) return;
    try {
      await appelService('POST', '/wireguard/importer', { contenu: texte });
      $('vpn-config-form').hidden = true;
      $('vpn-config-texte').value = '';
      rafraichirWireGuard();
    } catch (err) {
      alert('Erreur WireGuard: ' + err.message);
    }
  });
  $('btn-vpn-toggle').addEventListener('click', async function () {
    const btn = $('btn-vpn-toggle');
    const estActif = btn.textContent === 'Déconnecter';
    btn.disabled = true;
    btn.textContent = estActif ? 'Arrêt...' : 'Connexion...';
    try {
      await appelService('POST', estActif ? '/wireguard/deconnecter' : '/wireguard/connecter', {});
      rafraichirWireGuard();
    } catch (err) {
      alert('Erreur WireGuard: ' + err.message);
      rafraichirWireGuard();
    } finally {
      btn.disabled = false;
    }
  });

  if ($('btn-associer-freebox')) {
    $('btn-associer-freebox').addEventListener('click', function () {
      vue('freebox', document.querySelector('.item[data-vue="freebox"]'));
      lancerAppairageFreebox($('btn-associer-freebox'));
    });
  }

  if ($('btn-vue-associer-fb')) {
    $('btn-vue-associer-fb').addEventListener('click', function () {
      lancerAppairageFreebox($('btn-vue-associer-fb'));
    });
  }

  if ($('btn-vue-freebox')) {
    $('btn-vue-freebox').addEventListener('click', function () {
      vue('freebox', document.querySelector('.item[data-vue="freebox"]'));
    });
  }

  if ($('btn-rafraichir-fb')) {
    $('btn-rafraichir-fb').addEventListener('click', function () {
      rafraichirFreeboxVue();
    });
  }

  const ajouterTorrent = async function (inputId) {
    const champ = $(inputId);
    const url = (champ && champ.value.trim()) || '';
    if (!url) return;
    try {
      await appelService('POST', '/medias/qbittorrent/action', { action: 'add', urls: url });
      champ.value = '';
      await rafraichirQBittorrent();
    } catch (err) {
      alert('Erreur ajout torrent : ' + (err.message || err));
    }
  };
  if ($('btn-qbit-ajouter')) {
    $('btn-qbit-ajouter').addEventListener('click', function () { ajouterTorrent('qbit-ajout-url'); });
  }
  if ($('btn-vue-qbit-ajouter')) {
    $('btn-vue-qbit-ajouter').addEventListener('click', function () { ajouterTorrent('vue-qbit-ajout-url'); });
  }

  const lancerRechercheC411 = async function () {
    const champ = $('c411-recherche-input');
    const q = (champ && champ.value.trim()) || '';
    if (!q) return;
    const zone = $('c411-resultats-zone');
    const titre = $('c411-resultats-titre');
    const liste = $('c411-resultats-liste');
    const btn = $('btn-c411-rechercher');
    const seq = ++c411SeqRecherche;
    const typeRech = c411TypeRecherche;
    const avecFr = c411FiltreFr;
    const suffixeOpts = c411LibelleOptions(typeRech, avecFr);
    if (zone) zone.style.display = 'block';
    if (titre) titre.textContent = 'Recherche de « ' + q + ' »' + suffixeOpts + ' sur l\'API C411...';
    if (liste) liste.innerHTML = '<p class="doux petit">Interrogation sécurisée de C411 en cours...</p>';
    if (btn) btn.disabled = true;

    try {
      const rep = await appelService('GET', '/medias/c411/recherche?q=' + encodeURIComponent(q)
        + '&type=' + encodeURIComponent(typeRech) + (avecFr ? '&fr=1' : ''));
      // Remise à zéro (poubelle) ou nouvelle recherche pendant l'attente : on ignore cette réponse
      if (seq !== c411SeqRecherche) return;
      if (!rep || !rep.ok) {
        if (rep && (rep.besoin_cle || rep.cle_invalide)) {
          if ($('c411-cfg-zone')) $('c411-cfg-zone').hidden = false;
          if ($('c411-point-cle')) $('c411-point-cle').className = 'point rouge';
          if ($('c411-texte-cle')) $('c411-texte-cle').textContent = rep.cle_invalide ? 'Clé Torznab refusée' : 'Non configurée';
          if (liste) {
            const msgDetail = (rep.message || rep.erreur || 'Collez votre clé API Torznab C411 ci-dessus.').replace(/</g, '&lt;');
            liste.innerHTML = `
              <div style="background:#221515; border:1px solid #772222; border-radius:6px; padding:12px; color:#ffb0b0; font-size:12px;">
                <b>${rep.cle_invalide ? 'Clé API C411 refusée par Torznab :' : 'Clé API Torznab C411 requise :'}</b>
                <p style="margin:6px 0;">${msgDetail}</p>
                <div style="margin-top:10px;">
                  <a href="https://c411.org/torrents?search=${encodeURIComponent(q)}" target="_blank" class="pilule claire" style="text-decoration:none; display:inline-flex; align-items:center; gap:4px; font-size:11px;">
                    <svg class="ic-inline-nb" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3.6 9h16.8M3.6 15h16.8"/><path d="M12 3a13 13 0 0 1 0 18M12 3a13 13 0 0 0 0 18"/></svg>Ouvrir la recherche « ${q} » sur le site C411 &nearr;
                  </a>
                </div>
              </div>
            `;
          }
          return;
        }
        if (liste) {
          liste.innerHTML = `
            <div style="background:#221515; border:1px solid #772222; border-radius:6px; padding:10px; color:#ffb0b0; font-size:12px;">
              <b>Erreur :</b> ${rep && rep.erreur ? rep.erreur : 'Service C411 temporairement indisponible'}.
              <div style="margin-top:8px;">
                <a href="https://c411.org/torrents?search=${encodeURIComponent(q)}" target="_blank" class="pilule claire" style="text-decoration:none; font-size:11px;">
                  <svg class="ic-inline-nb" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3.6 9h16.8M3.6 15h16.8"/><path d="M12 3a13 13 0 0 1 0 18M12 3a13 13 0 0 0 0 18"/></svg>Ouvrir sur le site C411 &nearr;
                </a>
              </div>
            </div>
          `;
        }
        return;
      }

      const items = rep.resultats || [];
      if (items.length === 0) {
        if (titre) titre.textContent = 'Aucun résultat trouvé sur C411 pour « ' + q + ' »' + suffixeOpts + '.';
        if (liste) liste.innerHTML = '<p class="doux petit">Vérifie l\'orthographe, essaie un titre original'
          + (typeRech !== 'general' || avecFr ? ' ou repasse en recherche Générale sans « Français »' : '') + '.'
          + (rep.exclus_par_filtre ? ' (' + rep.exclus_par_filtre + ' résultat(s) écarté(s) par le filtre EPUB/PDF/Français.)' : '') + '</p>';
        return;
      }

      if (titre) titre.textContent = `${items.length} torrent(s) trouvé(s) sur C411 pour « ${q} »${suffixeOpts} :`;
      if (liste) {
        liste.innerHTML = '';
        items.forEach(function (t) {
          const ligne = document.createElement('div');
          ligne.className = 'c411-ligne';
          const nomEsc = (t.nom || '').replace(/"/g, '&quot;');
          const titreInfo = (t.titre_tmdb || t.nom || '').replace(/"/g, '&quot;')
            + (t.annee_tmdb ? ' (' + t.annee_tmdb + ')' : '')
            + (t.note_tmdb ? ' · ★ ' + t.note_tmdb : '');
          const iconeType = t.media_type === 'livre_audio' ? '🎧' : (t.est_livre ? '📖' : (t.media_type === 'tv' ? '📺' : '🎬'));
          const miniHtml = t.affiche
            ? `<img src="${t.affiche}" alt="${titreInfo}" title="${titreInfo}" loading="lazy" onerror="this.parentElement.textContent='${iconeType}'">`
            : `<span>${iconeType}</span>`;

          ligne.innerHTML = `
            <div class="c411-miniature-wrap" title="${titreInfo}">
              ${miniHtml}
            </div>
            <div style="flex:1; min-width:0;">
              <div style="font-weight:600; font-size:13px; color:#fff; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${nomEsc}">${t.nom}</div>
              <div class="doux petit" style="display:flex; gap:10px; margin-top:3px; flex-wrap:wrap; align-items:center;">
                <span>📦 ${t.taille}</span>
                <span style="color:#00ba7c;">▲ ${t.seeders} seeds</span>
                <span style="color:#f91880;">▼ ${t.leechers} leeches</span>
                <span>🏷 ${t.categorie || 'Vidéo'}</span>
                ${t.note_tmdb ? `<span style="color:#ffd400;">★ ${t.note_tmdb}</span>` : ''}
              </div>
            </div>
            <div style="display:flex; gap:6px; align-items:center; flex-shrink:0;">
              ${t.est_livre ? `<button class="c411-btn-mini btn-c411-readarr-livre" type="button" title="Envoyer « ${titreInfo} » à Readarr (repli qBittorrent « livres » si rejeté)">
                <img src="icones/logo-readarr.svg" alt="Readarr">
              </button>` : ''}
              ${t.est_livre && window.c411LibreseerrActif ? `<button class="c411-btn-mini btn-c411-libreseerr" type="button" title="Demander « ${titreInfo} » sur Libreseerr">
                <img src="icones/logo-libreseerr.svg" alt="Libreseerr">
              </button>` : ''}
              ${t.est_livre ? '' : `<button class="c411-btn-mini btn-c411-radarr" type="button" title="Envoyer « ${titreInfo} » à Radarr">
                <img src="icones/logo-radarr.png" alt="Radarr">
              </button>
              <button class="c411-btn-mini btn-c411-overseerr" type="button" title="Demander « ${titreInfo} » sur Overseerr">
                <img src="icones/logo-overseerr.png" alt="Overseerr">
              </button>`}
              <button class="pilule claire btn-dl-c411" type="button" style="font-size:11px; padding:4px 10px;"${t.est_livre ? ' title="Envoyer à qBittorrent dans la catégorie « livres »"' : ''}>⬇ qBittorrent</button>
              <a class="pilule" href="${t.fiche_url}" target="_blank" style="text-decoration:none; font-size:11px; padding:4px 8px;">Fiche</a>
            </div>
          `;

          const btnRadarr = ligne.querySelector('.btn-c411-radarr');
          if (btnRadarr) {
            btnRadarr.addEventListener('click', async function () {
              btnRadarr.disabled = true;
              try {
                const rr = await appelService('POST', '/medias/radarr/ajouter', {
                  tmdb_id: t.tmdb_id || null,
                  media_type: t.media_type || 'movie',
                  titre: t.titre_tmdb || t.nom || '',
                  annee: t.annee_tmdb || ''
                });
                if (rr && rr.ok) {
                  btnRadarr.classList.remove('err');
                  btnRadarr.classList.add('ok');
                  btnRadarr.title = '✓ ' + (rr.message || 'Ajouté à Radarr');
                  btnRadarr.innerHTML = '<span style="color:#00ba7c; font-weight:800; font-size:14px;">✓</span>';
                } else if (rr && rr.besoin_cle && rr.ouvrir_url) {
                  btnRadarr.title = rr.erreur || 'Ouverture dans Radarr…';
                  window.open(rr.ouvrir_url, '_blank');
                } else {
                  btnRadarr.classList.add('err');
                  btnRadarr.title = (rr && rr.erreur) || 'Erreur Radarr';
                  if (rr && rr.ouvrir_url) window.open(rr.ouvrir_url, '_blank');
                }
              } catch (e) {
                btnRadarr.classList.add('err');
                btnRadarr.title = 'Erreur Radarr : ' + (e.message || e);
              } finally {
                btnRadarr.disabled = false;
              }
            });
          }

          const btnOverseerr = ligne.querySelector('.btn-c411-overseerr');
          if (btnOverseerr) {
            btnOverseerr.addEventListener('click', async function () {
              btnOverseerr.disabled = true;
              try {
                const ro = await appelService('POST', '/medias/overseerr/demander', {
                  tmdb_id: t.tmdb_id || null,
                  media_type: t.media_type || 'movie',
                  titre: t.titre_tmdb || t.nom || '',
                  annee: t.annee_tmdb || ''
                });
                if (ro && ro.ok) {
                  btnOverseerr.classList.remove('err');
                  btnOverseerr.classList.add('ok');
                  btnOverseerr.title = '✓ ' + (ro.message || 'Demande envoyée à Overseerr');
                  btnOverseerr.innerHTML = '<span style="color:#00ba7c; font-weight:800; font-size:14px;">✓</span>';
                } else if (ro && ro.ouvrir_url) {
                  btnOverseerr.title = ro.erreur || 'Ouverture sur Overseerr…';
                  window.open(ro.ouvrir_url, '_blank');
                } else {
                  btnOverseerr.classList.add('err');
                  btnOverseerr.title = (ro && ro.erreur) || 'Erreur Overseerr';
                }
              } catch (e) {
                btnOverseerr.classList.add('err');
                btnOverseerr.title = 'Erreur Overseerr : ' + (e.message || e);
              } finally {
                btnOverseerr.disabled = false;
              }
            });
          }

          const btnLibre = ligne.querySelector('.btn-c411-libreseerr');
          if (btnLibre) {
            btnLibre.addEventListener('click', function () {
              const base = (window.c411UrlLibreseerr || window.nmUrlService('libreseerr', '')).replace(/\/+$/, '');
              if (!base) return;
              const titreRech = (t.nom || '').replace(/\[.*?\]/g, ' ').replace(/[._]+/g, ' ').replace(/\b(FR|FRENCH|VFF|EPUB|PDF|MP3|M4B|NOTAG|INTEGRALE)\b.*$/i, '').trim();
              window.open(base + '/search?query=' + encodeURIComponent(titreRech || t.nom || ''), '_blank', 'noopener');
            });
          }
          const btnDl = ligne.querySelector('.btn-dl-c411');
          const btnReadarrLivre = ligne.querySelector('.btn-c411-readarr-livre');
          if (btnReadarrLivre) {
            btnReadarrLivre.addEventListener('click', async function () {
              btnReadarrLivre.disabled = true;
              btnReadarrLivre.classList.remove('ok', 'err');
              let rr = null;
              try {
                rr = await appelService('POST', '/medias/c411/readarr', { url: t.download_url, nom: t.nom, taille_octets: t.taille_octets || 0, date_pub: t.date_pub || '', media_type: t.media_type || '' });
              } catch (e) {
                rr = { ok: false, accepte: false, repli_qbit: true, raisons: [], erreur: 'Service injoignable : ' + (e.message || e) };
              }
              btnReadarrLivre.disabled = false;
              if (rr && rr.ok && rr.accepte) {
                btnReadarrLivre.classList.add('ok');
                btnReadarrLivre.title = '✓ ' + (rr.message || 'Accepté par Readarr') + (rr.titre_normalise ? ' — ' + rr.titre_normalise : '');
                btnReadarrLivre.innerHTML = '<span style="color:#00ba7c; font-weight:800; font-size:14px;">✓</span>';
                return;
              }
              btnReadarrLivre.classList.add('err');
              const raisons = (rr && rr.raisons && rr.raisons.length) ? rr.raisons.join(' · ') : '';
              const motif = (rr && rr.erreur) ? rr.erreur : 'Rejeté par Readarr';
              btnReadarrLivre.title = '✗ ' + motif + (raisons ? ' : ' + raisons : '');
              if (rr && rr.repli_qbit && btnDl && !btnDl.disabled) {
                const ok = window.confirm('Readarr : ' + motif + (raisons ? '\n\nRaison : ' + raisons : '') + '\n\nEnvoyer plutôt à qBittorrent (catégorie « livres ») ?');
                if (ok) btnDl.click();
              }
            });
          }
          if (btnDl) {
            btnDl.addEventListener('click', async function () {
              btnDl.disabled = true;
              btnDl.textContent = 'Envoi...';
              try {
                const rdl = await appelService('POST', '/medias/c411/telecharger', { url: t.download_url, nom: t.nom, categorie: t.est_livre ? 'livres' : '' });
                if (rdl && rdl.ok) {
                  btnDl.textContent = '✓ Lancé';
                  btnDl.style.background = '#00ba7c';
                  btnDl.style.color = '#fff';
                  setTimeout(rafraichirQBittorrent, 500);
                } else {
                  btnDl.textContent = 'Erreur';
                }
              } catch (e) {
                btnDl.textContent = 'Erreur';
              }
            });
          }
          liste.appendChild(ligne);
        });
      }
    } catch (err) {
      if (liste) liste.innerHTML = '<p class="doux petit">Erreur lors de la recherche C411 : ' + (err.message || err) + '</p>';
    } finally {
      if (btn) btn.disabled = false;
    }
  };

  if ($('btn-c411-rechercher')) {
    $('btn-c411-rechercher').addEventListener('click', lancerRechercheC411);
  }
  if ($('c411-recherche-input')) {
    $('c411-recherche-input').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); lancerRechercheC411(); }
    });
  }
  // Options de recherche C411 (type + Français) et poubelle de remise à zéro
  document.querySelectorAll('#c411-options .c411-chip[data-c411-type]').forEach(function (chip) {
    chip.addEventListener('click', function () {
      c411ChoisirType(chip.dataset.c411Type);
      const champ = $('c411-recherche-input');
      if (champ && champ.value.trim()) lancerRechercheC411();
    });
  });
  if ($('c411-opt-fr')) {
    $('c411-opt-fr').addEventListener('click', function () {
      c411BasculerFr(!c411FiltreFr);
      const champ = $('c411-recherche-input');
      if (champ && champ.value.trim()) lancerRechercheC411();
    });
  }
  if ($('btn-c411-effacer')) {
    $('btn-c411-effacer').addEventListener('click', c411ToutEffacer);
  }
  if ($('btn-toggle-cfg-c411')) {
    $('btn-toggle-cfg-c411').addEventListener('click', function () {
      const z = $('c411-cfg-zone');
      if (z) z.hidden = !z.hidden;
    });
  }
  if ($('btn-c411-sauver-cle')) {
    $('btn-c411-sauver-cle').addEventListener('click', async function () {
      const btn = this;
      const cle = $('c411-cle-input').value.trim();
      const msg = $('c411-cfg-message');
      btn.disabled = true;
      if (msg) { msg.style.color = '#71767b'; msg.textContent = 'Test de la clé sur l\'API Torznab C411...'; }
      try {
        const rep = await appelService('POST', '/medias/c411/config', { cle_api: cle });
        if (rep && rep.ok) {
          if (rep.valide) {
            if (msg) { msg.style.color = '#00ba7c'; msg.textContent = '✓ ' + (rep.message_test || 'Clé API Torznab C411 validée !'); }
            if ($('c411-point-cle')) $('c411-point-cle').className = 'point vert';
            if ($('c411-texte-cle')) $('c411-texte-cle').textContent = 'API Torznab OK';
            setTimeout(function () { if ($('c411-cfg-zone')) $('c411-cfg-zone').hidden = true; }, 1600);
          } else {
            if (msg) { msg.style.color = '#f4212e'; msg.textContent = '✗ ' + (rep.message_test || 'Clé refusée par C411'); }
            if ($('c411-point-cle')) $('c411-point-cle').className = 'point ' + (rep.cle_configuree ? 'rouge' : 'jaune');
            if ($('c411-texte-cle')) $('c411-texte-cle').textContent = rep.cle_configuree ? 'Clé Torznab refusée' : 'Non configurée';
          }
        }
      } catch (e) {
        if (msg) { msg.style.color = '#f4212e'; msg.textContent = 'Erreur sauvegarde : ' + (e.message || e); }
      } finally {
        btn.disabled = false;
      }
    });
  }

  // Configuration clé API Overseerr
  if ($('btn-toggle-cfg-overseerr')) {
    $('btn-toggle-cfg-overseerr').addEventListener('click', function () {
      const z = $('overseerr-cfg-zone');
      if (z) z.hidden = !z.hidden;
    });
  }
  if ($('btn-overseerr-sauver-cle')) {
    $('btn-overseerr-sauver-cle').addEventListener('click', async function () {
      const cle = ($('overseerr-cle-input') && $('overseerr-cle-input').value.trim()) || '';
      const msg = $('overseerr-cfg-msg');
      if (!cle) {
        if (msg) { msg.style.color = '#ffd400'; msg.textContent = 'Saisir une clé API Overseerr.'; }
        return;
      }
      this.disabled = true;
      try {
        const rep = await appelService('POST', '/medias/config', { service: 'overseerr', cle_api: cle });
        if (rep && rep.ok) {
          if (msg) { msg.style.color = '#00ba7c'; msg.textContent = '✓ Clé API Overseerr enregistrée'; }
          if ($('overseerr-cle-input')) $('overseerr-cle-input').value = '';
          setTimeout(function () { if ($('overseerr-cfg-zone')) $('overseerr-cfg-zone').hidden = true; }, 1300);
        }
      } catch (e) {
        if (msg) { msg.style.color = '#f4212e'; msg.textContent = 'Erreur : ' + (e.message || e); }
      } finally {
        this.disabled = false;
      }
    });
  }

  // Configuration API Radarr, Sonarr et Lidarr
  document.querySelectorAll('[data-arr-toggle]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      const s = this.dataset.arrToggle;
      const zone = $('arr-cfg-' + s);
      if (zone) zone.hidden = !zone.hidden;
    });
  });
  document.querySelectorAll('[data-arr-sauver]').forEach(function (btn) {
    btn.addEventListener('click', async function () {
      const s = this.dataset.arrSauver;
      const inputUrl = $('arr-url-' + s);
      const inputCle = $('arr-cle-' + s);
      const msg = $('arr-msg-' + s);
      const url = (inputUrl && inputUrl.value.trim()) || '';
      const cle = (inputCle && inputCle.value.trim()) || '';
      this.disabled = true;
      if (msg) { msg.style.color = '#71767b'; msg.textContent = 'Connexion API en cours...'; }
      try {
        const rep = await appelService('POST', '/medias/arr/config', { service: s, url: url, cle_api: cle });
        if (rep && rep.ok && rep.etat) {
          rendreServiceArr(s, rep.etat);
          if (inputCle) inputCle.value = '';
          if (rep.etat.connecte_api) {
            if (msg) {
              msg.style.color = '#00ba7c';
              msg.textContent = '✓ Connecté (' + (rep.etat.version ? 'v' + rep.etat.version : 'OK') + ')';
            }
            setTimeout(function () { if ($('arr-cfg-' + s)) $('arr-cfg-' + s).hidden = true; }, 1400);
          } else {
            if (msg) {
              msg.style.color = rep.etat.en_ligne ? '#ffd400' : '#f4212e';
              msg.textContent = '⚠ ' + (rep.etat.erreur || 'Impossible de valider la clé API');
            }
          }
        }
      } catch (e) {
        if (msg) { msg.style.color = '#f4212e'; msg.textContent = 'Erreur : ' + (e.message || e); }
      } finally {
        this.disabled = false;
      }
    });
  });

  // Clic sur les tuiles Freebox encapsulées (accès direct API sans mot de passe)
  document.querySelectorAll('.fb-tuile').forEach(function (btn) {
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      const action = btn.dataset.fbAction;
      if (action) {
        ouvrirModaleFreebox(action);
      }
    });
  });

  // Liens externes Freebox OS
  document.querySelectorAll('#btn-vue-ouvrir-fbx, #btn-ouvrir-fbx-os').forEach(function (lien) {
    lien.addEventListener('click', function (e) {
      e.preventDefault();
      assurerEtOuvrirFreebox('http://mafreebox.freebox.fr/');
    });
  });

  // Fermeture et actualisation modale Freebox
  if ($('modale-fb-fermer')) {
    $('modale-fb-fermer').addEventListener('click', function () {
      $('modale-freebox').hidden = true;
    });
  }
  if ($('modale-freebox')) {
    $('modale-freebox').addEventListener('click', function (e) {
      if (e.target === $('modale-freebox')) {
        $('modale-freebox').hidden = true;
      }
    });
  }
  if ($('modale-fb-actualiser')) {
    $('modale-fb-actualiser').addEventListener('click', function () {
      const act = $('modale-freebox').dataset.actionCourante;
      if (act) ouvrirModaleFreebox(act);
    });
  }
  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && $('modale-freebox') && !$('modale-freebox').hidden) {
      $('modale-freebox').hidden = true;
    }
  });

  // Bouton d'accès direct Tor dans la barre supérieure
  if ($('btn-haut-tor')) {
    $('btn-haut-tor').addEventListener('click', function () {
      vue('tor', document.querySelector('.item[data-vue="tor"]'));
    });
  }

  // Guide TV (Lot 9)
  if ($('btn-guidetv-tout-voir')) {
    $('btn-guidetv-tout-voir').addEventListener('click', function () {
      vue('guidetv', document.querySelector('.item[data-vue="guidetv"]'));
    });
  }
  if ($('btn-mode-soir')) {
    $('btn-mode-soir').addEventListener('click', function () {
      guideTvAbonnementFiltre = null;
      rendreBarreAbonnements();
      chargerGuideTv('soir');
    });
  }
  if ($('btn-mode-direct')) {
    $('btn-mode-direct').addEventListener('click', function () {
      guideTvAbonnementFiltre = null;
      rendreBarreAbonnements();
      chargerGuideTv('direct');
    });
  }
  if ($('btn-mode-epg')) {
    $('btn-mode-epg').addEventListener('click', function () {
      guideTvAbonnementFiltre = null;
      rendreBarreAbonnements();
      chargerGuideTv('epg');
    });
  }
  if ($('btn-mode-catalogue')) {
    $('btn-mode-catalogue').addEventListener('click', function () {
      guideTvAbonnementFiltre = null;
      rendreBarreAbonnements();
      chargerGuideTv('catalogue');
    });
  }
  document.querySelectorAll('#guidetv-creneaux-epg .filtre-pill[data-creneau]').forEach(function (pil) {
    pil.addEventListener('click', function () {
      document.querySelectorAll('#guidetv-creneaux-epg .filtre-pill[data-creneau]').forEach(function (x) { x.classList.remove('actif'); });
      this.classList.add('actif');
      guideTvCreneauEpg = this.dataset.creneau || 'maintenant';
      chargerGuideTv('epg');
    });
  });
  if ($('guidetv-filtre-chaine-input')) {
    $('guidetv-filtre-chaine-input').addEventListener('input', function () {
      guideTvFiltreChaine = (this.value || '').trim();
      rendreGrilleGuideTv();
    });
  }
  if ($('btn-guidetv-gerer-abos')) {
    $('btn-guidetv-gerer-abos').addEventListener('click', ouvrirConfigGuideTv);
  }
  if ($('btn-guidetv-recherche')) {
    $('btn-guidetv-recherche').addEventListener('click', lancerRechercheGuideTv);
  }
  if ($('guidetv-recherche-input')) {
    $('guidetv-recherche-input').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        lancerRechercheGuideTv();
      }
    });
  }
  if ($('btn-guidetv-effacer-recherche')) {
    $('btn-guidetv-effacer-recherche').addEventListener('click', function () {
      $('guidetv-recherche-input').value = '';
      lancerRechercheGuideTv();
    });
  }
  if ($('btn-guidetv-recherche-cafeyn')) {
    $('btn-guidetv-recherche-cafeyn').addEventListener('click', lancerRechercheCafeyn);
  }
  if ($('guidetv-recherche-cafeyn-input')) {
    let timerCafSearch = null;
    $('guidetv-recherche-cafeyn-input').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        clearTimeout(timerCafSearch);
        lancerRechercheCafeyn();
      }
    });
    $('guidetv-recherche-cafeyn-input').addEventListener('input', function () {
      const val = this.value.trim();
      if ($('btn-guidetv-effacer-cafeyn')) $('btn-guidetv-effacer-cafeyn').hidden = !val;
      clearTimeout(timerCafSearch);
      if (val.length >= 2 || (val.length === 0 && guideTvAbonnementFiltre === 9903)) {
        timerCafSearch = setTimeout(lancerRechercheCafeyn, 180);
      }
    });
  }
  if ($('btn-guidetv-effacer-cafeyn')) {
    $('btn-guidetv-effacer-cafeyn').addEventListener('click', function () {
      if ($('guidetv-recherche-cafeyn-input')) $('guidetv-recherche-cafeyn-input').value = '';
      lancerRechercheCafeyn();
    });
  }
  if ($('btn-guidetv-actualiser')) {
    $('btn-guidetv-actualiser').addEventListener('click', async function () {
      this.disabled = true;
      this.textContent = 'Actualisation...';
      try {
        await appelService('POST', '/guidetv/actualiser');
        await chargerGuideTv();
        await chargerGuideTvSoirSommaire();
      } catch (e) {
        alert('Erreur actualisation : ' + (e.message || e));
      } finally {
        this.disabled = false;
        this.textContent = 'Actualiser';
      }
    });
  }
  window.gtvRechargerApresDroits = async function () {
    try {
      if (typeof window.lecteurTvRechargerChaines === 'function') {
        await window.lecteurTvRechargerChaines();
      }
    } catch (_) {}
    if (guideTvMode === 'soir' || guideTvMode === 'direct' || guideTvMode === 'epg') {
      await chargerGuideTv();
    }
    try { await chargerGuideTvSoirSommaire(); } catch (_) {}
  };
  if ($('btn-guidetv-check-droits')) {
    $('btn-guidetv-check-droits').addEventListener('click', async function () {
      const btn = this;
      btn.disabled = true;
      btn.textContent = 'Vérification...';
      try {
        const rep = await appelService('POST', '/guidetv/droits/verifier', { source: 'both', forcer: true });
        await window.gtvRechargerApresDroits();
        const dr = (rep && rep.droits) || {};
        if (dr.ok) {
          btn.title = `Free TV : ${dr.freetv_nb || 0} incluses (${dr.freetv_masquees || 0} masquées) · Canal+ : ${dr.canal_nb || 0} incluses (${dr.canal_masquees || 0} masquées)`;
        }
      } catch (e) {
        alert('Erreur vérification chaînes : ' + (e.message || e));
      } finally {
        btn.disabled = false;
        btn.textContent = '✓ Chaînes abo';
      }
    });
  }
  if ($('btn-guidetv-config')) {
    $('btn-guidetv-config').addEventListener('click', ouvrirConfigGuideTv);
  }
  if ($('btn-sauver-cfg-tmdb')) {
    $('btn-sauver-cfg-tmdb').addEventListener('click', sauverConfigGuideTv);
  }
  if ($('btn-annuler-cfg-tmdb')) {
    $('btn-annuler-cfg-tmdb').addEventListener('click', function () {
      $('modal-guidetv-config-box').hidden = true;
    });
  }
  if ($('btn-fermer-modal-cfg')) {
    $('btn-fermer-modal-cfg').addEventListener('click', function () {
      $('modal-guidetv-config-box').hidden = true;
    });
  }
  const stopAudioModalDetails = function () {
    const a = $('modal-details-audio');
    if (a) { try { a.pause(); } catch (_) {} }
  };
  if ($('btn-fermer-modal-details')) {
    $('btn-fermer-modal-details').addEventListener('click', function () {
      stopAudioModalDetails();
      $('modal-guidetv-details').hidden = true;
    });
  }
  ['modal-guidetv-details', 'modal-guidetv-config-box'].forEach(function (mId) {
    const m = $(mId);
    if (m) {
      m.addEventListener('click', function (e) {
        if (e.target === m) {
          if (mId === 'modal-guidetv-details') stopAudioModalDetails();
          m.hidden = true;
        }
      });
    }
  });
  document.querySelectorAll('#guidetv-filtres .filtre-pill[data-cat]').forEach(function (pilule) {
    pilule.addEventListener('click', function () {
      document.querySelectorAll('#guidetv-filtres .filtre-pill[data-cat]').forEach(function (p) { p.classList.remove('actif'); });
      this.classList.add('actif');
      guideTvFiltre = this.dataset.cat || 'tous';
      if (guideTvFiltre === 'film') {
        guideTvCafeynJourAuto = false;
      }
      if (guideTvFiltre === 'pluto' || guideTvFiltre === 'rakuten' || guideTvFiltre === 'tnt' || guideTvFiltre === 'freebox') {
        if (guideTvAbonnementFiltre !== null) {
          guideTvAbonnementFiltre = null;
          rendreBarreAbonnements();
        }
        if (guideTvMode !== 'direct' && guideTvMode !== 'epg') {
          chargerGuideTv('direct');
        } else {
          rendreGrilleGuideTv();
        }
      } else if (guideTvFiltre === 'film' || guideTvFiltre === 'serie') {
        if (guideTvMode === 'direct' || guideTvMode === 'recherche') {
          rendreGrilleGuideTv();
        } else {
          guideTvMode = 'catalogue';
          actualiserBoutonsMode();
          chargerCatalogueStreaming();
        }
      } else if (guideTvFiltre === 'tous') {
        if (guideTvMode === 'catalogue' || guideTvAbonnementFiltre !== null) {
          guideTvAbonnementFiltre = null;
          guideTvMode = 'catalogue';
          actualiserBoutonsMode();
          rendreBarreAbonnements();
          chargerCatalogueStreaming();
        } else {
          rendreGrilleGuideTv();
        }
      } else {
        rendreGrilleGuideTv();
      }
    });
  });

  if (location.hash === '#scripts') {
    vue('scripts', document.querySelector('.item[data-vue="scripts"]'));
  } else if (location.hash === '#freebox') {
    vue('freebox', document.querySelector('.item[data-vue="freebox"]'));
  } else if (location.hash === '#medias') {
    vue('medias', document.querySelector('.item[data-vue="medias"]'));
  } else if (location.hash === '#guidetv') {
    vue('guidetv', document.querySelector('.item[data-vue="guidetv"]'));
  } else if (location.hash === '#spotify') {
    vue('spotify', document.querySelector('.item[data-vue="spotify"]'));
  } else if (location.hash === '#applemusic') {
    vue('applemusic', document.querySelector('.item[data-vue="applemusic"]'));
  } else if (location.hash === '#youtubemusic') {
    vue('youtubemusic', document.querySelector('.item[data-vue="youtubemusic"]'));
  }

  // Commandes YouTube Music intégré
  if ($('btn-ytm-accueil')) $('btn-ytm-accueil').addEventListener('click', function () {
    const f = $('iframe-youtubemusic'); if (f) f.src = 'https://music.youtube.com/';
  });
  if ($('btn-ytm-recharger')) $('btn-ytm-recharger').addEventListener('click', function () {
    const f = $('iframe-youtubemusic'); if (f) f.src = f.src || 'https://music.youtube.com/';
  });

  // Commandes Spotify (Lot 10)
  if ($('sp-btn-prev')) $('sp-btn-prev').addEventListener('click', function () { envoyerActionSpotify('previous'); });
  if ($('sp-btn-play')) $('sp-btn-play').addEventListener('click', function () {
    const action = (spotifyEtatCache && spotifyEtatCache.en_lecture) ? 'pause' : 'play';
    envoyerActionSpotify(action);
  });
  if ($('sp-btn-next')) $('sp-btn-next').addEventListener('click', function () { envoyerActionSpotify('next'); });
  if ($('sp-btn-shuffle')) $('sp-btn-shuffle').addEventListener('click', function () { envoyerActionSpotify('shuffle'); });

  if ($('sp-vue-prev')) $('sp-vue-prev').addEventListener('click', function () { envoyerActionSpotify('previous'); });
  if ($('sp-vue-play')) $('sp-vue-play').addEventListener('click', function () {
    const action = (spotifyEtatCache && spotifyEtatCache.en_lecture) ? 'pause' : 'play';
    envoyerActionSpotify(action);
  });
  if ($('sp-vue-next')) $('sp-vue-next').addEventListener('click', function () { envoyerActionSpotify('next'); });
  if ($('sp-vue-shuffle')) $('sp-vue-shuffle').addEventListener('click', function () { envoyerActionSpotify('shuffle'); });
  if ($('sp-vue-volume')) {
    $('sp-vue-volume').addEventListener('change', function () {
      envoyerActionSpotify('volume', Number(this.value));
    });
  }

  if ($('btn-voir-vue-spotify')) {
    $('btn-voir-vue-spotify').addEventListener('click', function () {
      vue('spotify', document.querySelector('.item[data-vue="spotify"]'));
    });
  }
  if ($('carte-spotify-web-direct')) {
    $('carte-spotify-web-direct').addEventListener('click', function () {
      chrome.tabs.create({ url: 'https://open.spotify.com/collection/tracks' });
    });
  }
  document.querySelectorAll('.sp-pl-btn, .sp-carte-quick').forEach(function (btn) {
    btn.addEventListener('click', function () {
      const embedUri = btn.dataset.embed;
      if (embedUri) {
        const iframe = $('sp-embed-iframe');
        if (iframe) {
          iframe.src = 'https://open.spotify.com/embed/' + embedUri + '?utm_source=generator&theme=0';
        }
        if ($('sp-embed-titre')) {
          $('sp-embed-titre').textContent = '▶ Lecteur Web Intégré';
        }
        document.querySelectorAll('.sp-pl-btn').forEach(function (b) { b.classList.remove('claire'); });
        if (btn.classList.contains('sp-pl-btn')) btn.classList.add('claire');
        document.querySelectorAll('.sp-res-item.actif').forEach(function (el) { el.classList.remove('actif'); });
      }
    });
  });

  // Moteur de recherche musicale pour le lecteur web intégré Spotify
  function formaterDureeMusique(sec) {
    const s = parseInt(sec, 10) || 0;
    if (s <= 0) return '';
    const min = Math.floor(s / 60);
    const reste = s % 60;
    return min + ':' + (reste < 10 ? '0' : '') + reste;
  }

  function chargerDansLecteurIntegre(item, elemCarte) {
    const iframe = $('sp-embed-iframe');
    if (!iframe || !item || !item.embed_url) return;
    iframe.src = item.embed_url;
    if ($('sp-embed-titre')) {
      const lib = item.artiste && item.artiste !== 'Lien Spotify direct'
        ? (item.titre + ' — ' + item.artiste)
        : item.titre;
      $('sp-embed-titre').textContent = '▶ En lecture : ' + lib;
    }
    document.querySelectorAll('.sp-pl-btn').forEach(function (b) { b.classList.remove('claire'); });
    document.querySelectorAll('.sp-res-item.actif').forEach(function (el) { el.classList.remove('actif'); });
    if (elemCarte) elemCarte.classList.add('actif');
    const wrapper = $('sp-embed-wrapper');
    if (wrapper) {
      wrapper.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }

  async function executerRechercheMusique() {
    const input = $('sp-recherche-input');
    const selectType = $('sp-recherche-type');
    const zone = $('sp-recherche-resultats-zone');
    const liste = $('sp-recherche-liste');
    const statut = $('sp-recherche-statut');
    const btnChercher = $('btn-sp-rechercher');
    const btnEffacer = $('btn-sp-effacer-recherche');
    if (!input || !zone || !liste) return;

    const q = input.value.trim();
    if (!q) {
      zone.hidden = true;
      if (btnEffacer) btnEffacer.hidden = true;
      return;
    }

    const type = (selectType && selectType.value) || 'track';
    zone.hidden = false;
    if (btnEffacer) btnEffacer.hidden = false;
    if (btnChercher) {
      btnChercher.disabled = true;
      btnChercher.textContent = '⏳…';
    }
    if (statut) statut.textContent = 'Recherche en cours pour « ' + q + ' »…';
    liste.innerHTML = '';

    try {
      const url = '/spotify/rechercher?q=' + encodeURIComponent(q) + '&type=' + encodeURIComponent(type) + '&limite=12';
      const rep = await appelService('GET', url);
      const resultats = (rep && rep.resultats) || [];
      if (!rep || !rep.ok) {
        if (statut) statut.textContent = (rep && rep.erreur) || 'Erreur lors de la recherche musicale.';
        return;
      }
      if (resultats.length === 0) {
        if (statut) statut.textContent = 'Aucun résultat trouvé pour « ' + q + ' ». Essayez un autre titre ou artiste.';
        return;
      }

      if (statut) {
        statut.textContent = resultats.length + ' résultat' + (resultats.length > 1 ? 's' : '') + ' trouvé' + (resultats.length > 1 ? 's' : '') + ' — cliquez sur un titre pour le lancer dans le lecteur intégré :';
      }

      resultats.forEach(function (item, idx) {
        const ligne = document.createElement('div');
        ligne.className = 'sp-res-item';

        const imgWrap = document.createElement('div');
        imgWrap.className = 'sp-res-cover';
        if (item.image) {
          const img = document.createElement('img');
          img.src = item.image;
          img.alt = '';
          img.loading = 'lazy';
          imgWrap.appendChild(img);
        } else {
          imgWrap.textContent = '♪';
        }

        const infos = document.createElement('div');
        infos.className = 'sp-res-infos';
        const titreEl = document.createElement('div');
        titreEl.className = 'sp-res-titre';
        titreEl.textContent = item.titre || 'Sans titre';
        const sousEl = document.createElement('div');
        sousEl.className = 'sp-res-sous';
        const morceauxSous = [item.artiste, item.album].filter(Boolean);
        sousEl.textContent = morceauxSous.join(' · ');
        infos.append(titreEl, sousEl);

        const actions = document.createElement('div');
        actions.className = 'sp-res-actions';
        const dureeTxt = formaterDureeMusique(item.duree_sec);
        if (dureeTxt) {
          const dureeEl = document.createElement('span');
          dureeEl.className = 'doux petit';
          dureeEl.textContent = dureeTxt;
          actions.appendChild(dureeEl);
        }

        const btnLire = document.createElement('button');
        btnLire.type = 'button';
        btnLire.className = 'pilule claire sp-res-btn-lire';
        btnLire.textContent = '▶ Écouter';
        btnLire.addEventListener('click', function (ev) {
          ev.stopPropagation();
          chargerDansLecteurIntegre(item, ligne);
        });
        actions.appendChild(btnLire);

        if (item.spotify_url) {
          const lienSp = document.createElement('a');
          lienSp.href = item.spotify_url;
          lienSp.target = '_blank';
          lienSp.rel = 'noopener noreferrer';
          lienSp.className = 'pilule sp-res-btn-ext';
          lienSp.title = 'Ouvrir sur Spotify Web';
          lienSp.textContent = '↗';
          lienSp.addEventListener('click', function (ev) { ev.stopPropagation(); });
          actions.appendChild(lienSp);
        }

        ligne.addEventListener('click', function () {
          chargerDansLecteurIntegre(item, ligne);
        });

        ligne.append(imgWrap, infos, actions);
        liste.appendChild(ligne);

        // Si l'utilisateur a collé directement un lien Spotify, lancement immédiat dans le lecteur
        if (rep.source === 'spotify_direct' && idx === 0) {
          chargerDansLecteurIntegre(item, ligne);
        }
      });
    } catch (err) {
      if (statut) statut.textContent = 'Erreur de recherche : ' + (err.message || err);
    } finally {
      if (btnChercher) {
        btnChercher.disabled = false;
        btnChercher.textContent = '🔍 Chercher';
      }
    }
  }

  if ($('sp-recherche-form')) {
    $('sp-recherche-form').addEventListener('submit', function (e) {
      e.preventDefault();
      executerRechercheMusique();
    });
  }
  if ($('sp-recherche-type')) {
    $('sp-recherche-type').addEventListener('change', function () {
      if ($('sp-recherche-input') && $('sp-recherche-input').value.trim()) {
        executerRechercheMusique();
      }
    });
  }
  if ($('btn-sp-effacer-recherche')) {
    $('btn-sp-effacer-recherche').addEventListener('click', function () {
      if ($('sp-recherche-input')) {
        $('sp-recherche-input').value = '';
        $('sp-recherche-input').focus();
      }
      if ($('sp-recherche-resultats-zone')) $('sp-recherche-resultats-zone').hidden = true;
      $('btn-sp-effacer-recherche').hidden = true;
    });
  }
  if ($('btn-sp-fermer-resultats')) {
    $('btn-sp-fermer-resultats').addEventListener('click', function () {
      if ($('sp-recherche-resultats-zone')) $('sp-recherche-resultats-zone').hidden = true;
    });
  }
  if ($('btn-spotify-config-toggle')) {
    $('btn-spotify-config-toggle').addEventListener('click', function () {
      const p = $('sp-panneau-config');
      if (p) {
        if (p.tagName.toLowerCase() === 'details') {
          p.open = !p.open;
        } else {
          p.hidden = !p.hidden;
        }
      }
    });
  }
  if ($('btn-sp-sauver-cfg')) {
    $('btn-sp-sauver-cfg').addEventListener('click', sauverConfigSpotify);
  }

  // ==========================================================================
  // Apple Music (recherche officielle & lecteur web intégré)
  // ==========================================================================
  function chargerEmbedAppleMusic(embedUrl, libelle) {
    const iframe = $('am-embed-iframe');
    if (!iframe || !embedUrl) return;
    iframe.src = embedUrl;
    iframe.height = embedUrl.includes('?i=') ? '185' : '380';
    if ($('am-embed-titre')) {
      $('am-embed-titre').textContent = libelle ? ('▶ En lecture : ' + libelle) : '▶ Lecteur Web Intégré';
    }
    const wrap = $('am-embed-wrapper');
    if (wrap) wrap.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  document.querySelectorAll('.am-pl-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      document.querySelectorAll('.am-pl-btn').forEach(function (b) { b.classList.remove('claire'); });
      this.classList.add('claire');
      const emb = this.dataset.embed;
      if (emb) chargerEmbedAppleMusic(emb, this.textContent.trim());
    });
  });

  document.querySelectorAll('.am-carte-quick').forEach(function (carte) {
    carte.addEventListener('click', function () {
      const emb = this.dataset.embed;
      const lib = this.dataset.titre || '';
      if (emb) chargerEmbedAppleMusic(emb, lib);
    });
  });

  if ($('carte-applemusic-web-direct')) {
    $('carte-applemusic-web-direct').addEventListener('click', function () {
      window.open('https://music.apple.com/fr/library/recently-added', '_blank');
    });
  }

  async function executerRechercheAppleMusic() {
    const inp = $('am-recherche-input');
    const sel = $('am-recherche-type');
    const zone = $('am-recherche-resultats-zone');
    const liste = $('am-recherche-liste');
    const statut = $('am-recherche-statut');
    const btnChercher = $('btn-am-rechercher');
    const btnEffacer = $('btn-am-effacer-recherche');
    const q = (inp && inp.value.trim()) || '';
    const type = (sel && sel.value) || 'song';
    if (!q) return;

    if (btnEffacer) btnEffacer.hidden = false;
    if (zone) zone.hidden = false;
    if (statut) statut.textContent = 'Recherche Apple Music pour « ' + q + ' »…';
    if (liste) liste.innerHTML = '';
    if (btnChercher) {
      btnChercher.disabled = true;
      btnChercher.textContent = 'Recherche…';
    }

    try {
      const rep = await appelService('GET', '/applemusic/rechercher?q=' + encodeURIComponent(q) + '&type=' + encodeURIComponent(type) + '&limite=14');
      if (!rep || !rep.ok) {
        if (statut) statut.textContent = (rep && rep.erreur) || 'Aucun résultat trouvé.';
        return;
      }
      const items = rep.resultats || [];
      if (statut) statut.textContent = items.length + ' résultat(s) Apple Music pour « ' + q + ' » — cliquez pour écouter dans le lecteur :';
      if (!items.length || !liste) return;

      items.forEach(function (item, idx) {
        const ligne = document.createElement('div');
        ligne.className = 'sp-res-ligne';

        const imgWrap = document.createElement('div');
        imgWrap.className = 'sp-res-img';
        if (item.image) {
          const im = document.createElement('img');
          im.src = item.image;
          im.alt = item.titre || '';
          im.loading = 'lazy';
          imgWrap.appendChild(im);
        } else {
          imgWrap.textContent = '🎵';
        }

        const infos = document.createElement('div');
        infos.className = 'sp-res-infos';
        const titreEl = document.createElement('div');
        titreEl.className = 'sp-res-titre';
        titreEl.textContent = item.titre || 'Sans titre';
        const sousEl = document.createElement('div');
        sousEl.className = 'sp-res-sous doux petit';
        const meta = [item.artiste, item.album, item.duree].filter(Boolean).join(' · ');
        sousEl.textContent = meta || 'Apple Music';
        infos.append(titreEl, sousEl);

        const actions = document.createElement('div');
        actions.className = 'sp-res-actions';

        const btnLire = document.createElement('button');
        btnLire.type = 'button';
        btnLire.className = 'pilule claire sp-res-btn-lire';
        btnLire.textContent = item.embed_url ? '▶ Écouter' : '🔍 Titres';
        btnLire.addEventListener('click', function (ev) {
          ev.stopPropagation();
          if (item.embed_url) {
            liste.querySelectorAll('.sp-res-ligne.actif').forEach(function (el) { el.classList.remove('actif'); });
            ligne.classList.add('actif');
            chargerEmbedAppleMusic(item.embed_url, item.titre + (item.artiste ? ' — ' + item.artiste : ''));
          } else {
            if ($('am-recherche-type')) $('am-recherche-type').value = 'song';
            if ($('am-recherche-input')) $('am-recherche-input').value = item.titre || q;
            executerRechercheAppleMusic();
          }
        });
        actions.appendChild(btnLire);

        if (item.url) {
          const lienAm = document.createElement('a');
          lienAm.href = item.url;
          lienAm.target = '_blank';
          lienAm.rel = 'noopener noreferrer';
          lienAm.className = 'pilule sp-res-btn-ext';
          lienAm.title = 'Ouvrir sur Apple Music';
          lienAm.textContent = '↗';
          lienAm.addEventListener('click', function (ev) { ev.stopPropagation(); });
          actions.appendChild(lienAm);
        }

        ligne.addEventListener('click', function () { btnLire.click(); });
        ligne.append(imgWrap, infos, actions);
        liste.appendChild(ligne);

        if (rep.direct && idx === 0 && item.embed_url) {
          chargerEmbedAppleMusic(item.embed_url, item.titre);
        }
      });
    } catch (err) {
      if (statut) statut.textContent = 'Erreur de recherche : ' + (err.message || err);
    } finally {
      if (btnChercher) {
        btnChercher.disabled = false;
        btnChercher.textContent = '🔍 Chercher';
      }
    }
  }

  if ($('am-recherche-form')) {
    $('am-recherche-form').addEventListener('submit', function (e) {
      e.preventDefault();
      executerRechercheAppleMusic();
    });
  }
  if ($('am-recherche-type')) {
    $('am-recherche-type').addEventListener('change', function () {
      if ($('am-recherche-input') && $('am-recherche-input').value.trim()) {
        executerRechercheAppleMusic();
      }
    });
  }
  if ($('btn-am-effacer-recherche')) {
    $('btn-am-effacer-recherche').addEventListener('click', function () {
      if ($('am-recherche-input')) {
        $('am-recherche-input').value = '';
        $('am-recherche-input').focus();
      }
      if ($('am-recherche-resultats-zone')) $('am-recherche-resultats-zone').hidden = true;
      $('btn-am-effacer-recherche').hidden = true;
    });
  }
  if ($('btn-am-fermer-resultats')) {
    $('btn-am-fermer-resultats').addEventListener('click', function () {
      if ($('am-recherche-resultats-zone')) $('am-recherche-resultats-zone').hidden = true;
    });
  }

  // ==========================================================================
  // Communication & Optimus (Lot 11)
  // ==========================================================================
  let contextePageCourante = null;
  let botActif = 'optimus';
  const botsConfig = {
    optimus: { nom: 'Optimus', avatar: '🤖', desc: 'Assistant intelligent de navigation' },
    redacteur: { nom: 'Rédacteur', avatar: '✍️', desc: 'Spécialiste de la rédaction et synthèse' }
  };

  function echapperHtml(str) {
    if (!str) return '';
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function formaterMarkdown(texte) {
    if (!texte) return '';
    let html = echapperHtml(texte);
    // Code blocks ```...```
    html = html.replace(/```([\s\S]*?)```/g, function (_, code) {
      return '<pre><code>' + code.trim() + '</code></pre>';
    });
    // Inline code `...`
    html = html.replace(/`([^`]+)`/g, '<code>$1</code>');
    // Gras **...**
    html = html.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
    // Italique *...*
    html = html.replace(/\*([^*]+)\*/g, '<i>$1</i>');
    // Citations > ...
    html = html.replace(/^>\s+(.*)$/gm, '<blockquote>$1</blockquote>');
    // Puces • ou -
    html = html.replace(/^[•\-]\s+(.*)$/gm, '<li>$1</li>');
    html = html.replace(/(<li>.*<\/li>)/gs, '<ul>$1</ul>');
    // Retours à la ligne
    html = html.replace(/\n\n+/g, '<br><br>').replace(/\n/g, '<br>');
    return html;
  }

  async function rafraichirBots() {
    try {
      const rep = await appelService('/bots/liste');
      if (rep && rep.ok) {
        botActif = rep.bot_actif || 'optimus';
        const b = botsConfig[botActif] || { nom: 'Optimus', avatar: '🤖' };
        if ($('comm-bot-nom')) $('comm-bot-nom').textContent = b.nom;
        if ($('comm-avatar')) $('comm-avatar').textContent = b.avatar;
        if ($('comm-bot-desc')) $('comm-bot-desc').textContent = b.desc;
        if ($('comm-select-bot')) $('comm-select-bot').value = botActif;
        if ($('comm-moteur-source')) {
          $('comm-moteur-source').textContent = rep.cle_active ? 'Gemini (' + (rep.modele || 'flash') + ')' : 'Prêt (Local)';
        }
        if ($('optimus-statut-texte')) {
          $('optimus-statut-texte').textContent = rep.cle_active ? 'Gemini Prêt' : 'En ligne';
        }
      }
    } catch (e) {
      // Ignorer
    }
  }

  async function joindrePageActive(estMini) {
    try {
      if (estMini && $('btn-optimus-mini-joindre-page')) $('btn-optimus-mini-joindre-page').textContent = '⏳';
      // 1. Si l'utilisateur a déjà collé une URL dans le champ de saisie, l'extraire en priorité
      const saisieChamp = (($('comm-input') && $('comm-input').value) || ($('optimus-mini-input') && $('optimus-mini-input').value) || '').trim();
      const matchUrlChamp = saisieChamp.match(/https?:\/\/[^\s<>"]+?/i);
      let rep = null;
      if (matchUrlChamp) {
        rep = await appelService('/bots/extraire_url?url=' + encodeURIComponent(matchUrlChamp[0])).catch(function () { return null; });
      }
      // 2. Sinon chercher un onglet web externe ouvert via chrome.tabs (en priorité YouTube ou le dernier onglet web)
      if ((!rep || !rep.ok) && typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.query) {
        try {
          const onglets = await chrome.tabs.query({});
          const externes = (onglets || []).filter(function (t) {
            return t && t.url && /^https?:\/\//i.test(t.url);
          });
          if (externes.length > 0) {
            const cible = externes.find(function (t) { return /youtube\.com\/watch|youtu\.be\//i.test(t.url); })
              || externes.sort(function (a, b) { return (b.lastAccessed || 0) - (a.lastAccessed || 0); })[0];
            if (cible && cible.url) {
              rep = await appelService('/bots/extraire_url?url=' + encodeURIComponent(cible.url)).catch(function () { return null; });
            }
          }
        } catch (_) {}
      }
      // 3. Repli sur /bots/page_courante (CDP) uniquement si c'est une vraie page web externe
      if (!rep || !rep.ok) {
        const repCdp = await appelService('/bots/page_courante').catch(function () { return null; });
        if (repCdp && repCdp.ok && /^https?:\/\//i.test(repCdp.url || '')) {
          rep = repCdp;
        }
      }
      if (rep && rep.ok) {
        contextePageCourante = rep;
        const titre = rep.titre || 'Page active';
        // Mise à jour vue dédiée
        if ($('comm-contexte-titre')) $('comm-contexte-titre').textContent = titre;
        if ($('comm-contexte-url')) $('comm-contexte-url').textContent = rep.url || '';
        if ($('comm-page-contexte-barre')) $('comm-page-contexte-barre').hidden = false;
        // Mise à jour widget colonne gauche
        if ($('optimus-mini-page-titre')) $('optimus-mini-page-titre').textContent = titre;
        if ($('optimus-mini-page-badge')) $('optimus-mini-page-badge').hidden = false;
        if ($('optimus-apercu')) {
          $('optimus-apercu').textContent = 'Page jointe : « ' + titre + ' ». Cliquez sur Envoyer pour analyser.';
        }
      } else {
        if ($('optimus-apercu')) $('optimus-apercu').textContent = 'Aucun onglet web externe détecté à analyser.';
      }
    } catch (e) {
      // Ignorer
    } finally {
      if ($('btn-optimus-mini-joindre-page')) $('btn-optimus-mini-joindre-page').textContent = '📄';
    }
  }

  function retirerPageActive() {
    contextePageCourante = null;
    if ($('comm-page-contexte-barre')) $('comm-page-contexte-barre').hidden = true;
    if ($('optimus-mini-page-badge')) $('optimus-mini-page-badge').hidden = true;
    if ($('optimus-apercu')) {
      $('optimus-apercu').textContent = 'Votre copilote de navigation. Posez-lui une question ou envoyez-lui la page active pour analyse.';
    }
  }

  function ajouterBulleMessage(role, texte, botId, source) {
    const conteneur = $('comm-messages');
    if (!conteneur) return;
    const estUser = role === 'user';
    const bInfo = botsConfig[botId || botActif] || { nom: 'Optimus', avatar: '🤖' };
    const avatar = estUser ? (reglages.nom ? reglages.nom.charAt(0).toUpperCase() : 'S') : bInfo.avatar;
    const auteur = estUser ? (reglages.nom || 'Vous') : (bInfo.nom + (source ? ' · ' + source : ''));

    const elMsg = document.createElement('div');
    elMsg.className = 'bulle-message ' + (estUser ? 'bulle-user' : 'bulle-bot');
    elMsg.innerHTML = `
      <div class="bulle-avatar">${avatar}</div>
      <div class="bulle-contenu">
        <div class="bulle-auteur">${auteur}</div>
        <div class="bulle-texte">${formaterMarkdown(texte)}</div>
      </div>
    `;
    conteneur.appendChild(elMsg);
    conteneur.scrollTop = conteneur.scrollHeight;
  }

  async function envoyerMessageCommunication(messageTexte, estMini) {
    const texte = (messageTexte || '').trim();
    if (!texte && !contextePageCourante) return;
    const promptFinal = texte || 'Peux-tu me résumer les points essentiels de cette page ?';

    // Affichage dans le chat
    ajouterBulleMessage('user', promptFinal);
    if ($('comm-chargement')) $('comm-chargement').hidden = false;
    if ($('comm-input')) $('comm-input').value = '';
    if ($('optimus-mini-input')) $('optimus-mini-input').value = '';
    if (estMini && $('optimus-apercu')) $('optimus-apercu').textContent = 'Optimus analyse et réfléchit...';

    const pageAEnvoyer = contextePageCourante ? {
      titre: String(contextePageCourante.titre || ''),
      url: String(contextePageCourante.url || ''),
      texte: String(contextePageCourante.texte || ''),
    } : null;

    try {
      const rep = await appelService('/bots/message', 'POST', {
        message: promptFinal,
        page_contexte: pageAEnvoyer,
        bot_id: botActif
      });
      if ($('comm-chargement')) $('comm-chargement').hidden = true;

      if (rep && rep.ok) {
        ajouterBulleMessage('bot', rep.reponse, rep.bot_id, rep.source);
        if ($('optimus-apercu')) {
          const extrait = rep.reponse.replace(/[*#•>\-_]/g, '').trim();
          $('optimus-apercu').textContent = extrait.slice(0, 140) + (extrait.length > 140 ? '...' : '');
        }
      } else {
        const err = rep ? rep.erreur : 'Erreur de communication';
        ajouterBulleMessage('bot', 'Désolé, une erreur est survenue : ' + err);
      }
    } catch (e) {
      if ($('comm-chargement')) $('comm-chargement').hidden = true;
      ajouterBulleMessage('bot', 'Désolé, je ne parviens pas à joindre le service : ' + e.message);
    }
  }

  const URL_GOOGLE_IA_ACCUEIL = 'https://www.google.com/search?udm=50&hl=fr';

  let _googleIaUrlEnCours = '';

  function demanderInjectionMicroGoogleIa() {
    setTimeout(function () {
      appelService('POST', '/google/ia/injecter-micro', {}).catch(function () {});
    }, 350);
    setTimeout(function () {
      appelService('POST', '/google/ia/injecter-micro', {}).catch(function () {});
    }, 1100);
  }

  // Relais postMessage pour le polyfill SpeechRecognition exécuté dans les iframes encapsulées (Google Mode IA)
  if (!window.__nmAccueilSrBridgeLie) {
    window.__nmAccueilSrBridgeLie = true;
    window.addEventListener('message', async function (ev) {
      if (!ev || !ev.data || ev.data.type !== 'NM_SR_TRANSCRIRE') return;
      if (!ev.source || ev.source === window) return;
      const msgId = ev.data.id;
      try {
        const j = await jetonService(false);
        const headers = { 'Content-Type': 'application/json' };
        if (j) headers['X-Jeton-Page'] = j;
        const r = await fetch(SERVICE + '/voix/transcrire-b64', {
          method: 'POST',
          headers: headers,
          body: JSON.stringify({
            audio_b64: ev.data.audioB64 || '',
            langue: ev.data.langue || 'fr-FR'
          })
        });
        const data = await r.json().catch(function () { return {}; });
        ev.source.postMessage({
          type: 'NM_SR_RESULTAT',
          id: msgId,
          ok: Boolean(data && data.ok),
          texte: (data && data.texte) || '',
          erreur: (data && data.erreur) || ''
        }, '*');
      } catch (err) {
        try {
          ev.source.postMessage({
            type: 'NM_SR_RESULTAT',
            id: msgId,
            ok: false,
            texte: '',
            erreur: (err && err.message) || 'Erreur relais vocal Accueil'
          }, '*');
        } catch (_) {}
      }
    });
  }

  function attacherLoadIframeGoogleIa(iframe) {
    if (!iframe || iframe.dataset.nmLoadMicroLie) return;
    iframe.dataset.nmLoadMicroLie = '1';
    iframe.addEventListener('load', function () {
      demanderInjectionMicroGoogleIa();
    });
  }

  async function ouvrirGoogleIa(requete) {
    const q = (requete || '').trim();
    const urlCible = q
      ? ('https://www.google.com/search?udm=50&hl=fr&q=' + encodeURIComponent(q))
      : URL_GOOGLE_IA_ACCUEIL;
    _googleIaUrlEnCours = urlCible;
    if (typeof activerRegleEncapsulationBrowser === 'function') {
      try { await activerRegleEncapsulationBrowser(); } catch (_) {}
    }
    vue('communication', document.querySelector('.item[data-vue="communication"]'));
    const iframe = $('iframe-google-ia');
    if (iframe) {
      attacherLoadIframeGoogleIa(iframe);
      iframe.src = urlCible;
    }
    if ($('lien-google-ia-externe')) $('lien-google-ia-externe').href = urlCible;
    if ($('optimus-mini-input') && q) $('optimus-mini-input').value = '';
    demanderInjectionMicroGoogleIa();
  }

  async function resumerOngletActifDansGoogleIa() {
    const btnMini = $('btn-optimus-mini-joindre-page');
    if (btnMini) btnMini.textContent = '⏳';
    try {
      let urlTrouvee = '';
      if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.query) {
        const onglets = await chrome.tabs.query({});
        const externes = (onglets || []).filter(function (t) {
          return t && t.url && /^https?:\/\//i.test(t.url) && !/google\.com\/search\?.*udm=50/i.test(t.url);
        });
        if (externes.length > 0) {
          const cible = externes.find(function (t) { return /youtube\.com\/watch|youtu\.be\//i.test(t.url); })
            || externes.sort(function (a, b) { return (b.lastAccessed || 0) - (a.lastAccessed || 0); })[0];
          if (cible && cible.url) urlTrouvee = cible.url;
        }
      }
      if (!urlTrouvee) {
        try {
          const repCdp = await appelService('/bots/page_courante');
          if (repCdp && repCdp.ok && /^https?:\/\//i.test(repCdp.url || '')) {
            urlTrouvee = repCdp.url;
          }
        } catch (_) {}
      }
      if (urlTrouvee) {
        const estYt = /youtube\.com\/watch|youtu\.be\//i.test(urlTrouvee);
        const prompt = estYt
          ? ('Résume en français en 5 points clés avec les horodatages cette vidéo YouTube : ' + urlTrouvee)
          : ('Résume en français en 5 points clés cette page web : ' + urlTrouvee);
        await ouvrirGoogleIa(prompt);
      } else {
        await ouvrirGoogleIa('');
      }
    } finally {
      if (btnMini) btnMini.textContent = '📄';
    }
  }

  async function initialiserCommunicationVue() {
    if (typeof activerRegleEncapsulationBrowser === 'function') {
      try { await activerRegleEncapsulationBrowser(); } catch (_) {}
    }
    const iframe = $('iframe-google-ia');
    if (iframe) {
      attacherLoadIframeGoogleIa(iframe);
      if (!_googleIaUrlEnCours && (!iframe.src || iframe.src === 'about:blank')) {
        iframe.src = URL_GOOGLE_IA_ACCUEIL;
        if ($('lien-google-ia-externe')) $('lien-google-ia-externe').href = URL_GOOGLE_IA_ACCUEIL;
      }
      demanderInjectionMicroGoogleIa();
    }
  }

  window.initialiserCommunicationVue = initialiserCommunicationVue;
  window.ouvrirGoogleIa = ouvrirGoogleIa;

  // Boutons de la vue Google IA
  if ($('btn-google-ia-accueil')) {
    $('btn-google-ia-accueil').addEventListener('click', function () {
      ouvrirGoogleIa('');
    });
  }
  if ($('btn-google-ia-onglet')) {
    $('btn-google-ia-onglet').addEventListener('click', function () {
      resumerOngletActifDansGoogleIa();
    });
  }
  if ($('btn-google-ia-recharger')) {
    $('btn-google-ia-recharger').addEventListener('click', function () {
      const iframe = $('iframe-google-ia');
      if (iframe) iframe.src = iframe.src && iframe.src !== 'about:blank' ? iframe.src : URL_GOOGLE_IA_ACCUEIL;
    });
  }

  // Événements du widget Google IA dans la barre latérale gauche (Entrée ou Micro -> page interne Google Mode IA)
  if ($('form-google-ia-mini')) {
    $('form-google-ia-mini').addEventListener('submit', function (e) {
      e.preventDefault();
      ouvrirGoogleIa($('optimus-mini-input') ? $('optimus-mini-input').value : '');
    });
  }
  if ($('optimus-mini-input')) {
    $('optimus-mini-input').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        ouvrirGoogleIa(this.value);
      }
    });
  }
  if ($('btn-optimus-mini-joindre-page')) {
    $('btn-optimus-mini-joindre-page').addEventListener('click', function () {
      resumerOngletActifDansGoogleIa();
    });
  }
  if ($('btn-optimus-mini-annuler-page')) {
    $('btn-optimus-mini-annuler-page').addEventListener('click', retirerPageActive);
  }
  if ($('btn-optimus-ouvrir-vue')) {
    $('btn-optimus-ouvrir-vue').addEventListener('click', function () {
      ouvrirGoogleIa('');
    });
  }

  // Modale Réglages IA
  if ($('btn-comm-reglages')) {
    $('btn-comm-reglages').addEventListener('click', async function () {
      const modal = $('modal-reglages-ia');
      if (!modal) return;
      modal.hidden = false;
      try {
        const rep = await appelService('/bots/config');
        if (rep && rep.ok && rep.config) {
          if ($('select-ia-modele')) $('select-ia-modele').value = rep.config.modele || 'gemini-2.5-flash';
          if ($('input-ia-cle')) {
            $('input-ia-cle').value = '';
            $('input-ia-cle').placeholder = rep.config.cle_gemini_active ? 'Clé enregistrée (••••••••)' : 'Coller votre clé Google AI Studio ici...';
          }
        }
      } catch (e) {
        // Ignorer
      }
    });
  }
  if ($('btn-fermer-ia-modale')) {
    $('btn-fermer-ia-modale').addEventListener('click', function () {
      if ($('modal-reglages-ia')) $('modal-reglages-ia').hidden = true;
    });
  }
  if ($('btn-ia-annuler')) {
    $('btn-ia-annuler').addEventListener('click', function () {
      if ($('modal-reglages-ia')) $('modal-reglages-ia').hidden = true;
    });
  }
  if ($('btn-ia-tester')) {
    $('btn-ia-tester').addEventListener('click', async function () {
      const msgEl = $('ia-test-msg');
      const cle = $('input-ia-cle') ? $('input-ia-cle').value.trim() : '';
      const modele = $('select-ia-modele') ? $('select-ia-modele').value : 'gemini-2.5-flash';
      this.disabled = true;
      if (msgEl) { msgEl.style.color = '#9ca3af'; msgEl.textContent = '⏳ Test de connexion à l’API Google Gemini…'; }
      try {
        const res = await appelService('POST', '/bots/tester-gemini', { cle_gemini: cle || null, modele: modele });
        if (res && res.ok) {
          if (msgEl) { msgEl.style.color = '#00ba7c'; msgEl.textContent = '✓ ' + (res.message || 'API Google OK'); }
        } else {
          if (msgEl) { msgEl.style.color = '#f4212e'; msgEl.textContent = '✗ ' + ((res && res.erreur) || 'Erreur API Google'); }
        }
      } catch (e) {
        if (msgEl) { msgEl.style.color = '#f4212e'; msgEl.textContent = '✗ ' + (e.message || e); }
      } finally {
        this.disabled = false;
      }
    });
  }
  if ($('btn-ia-sauvegarder')) {
    $('btn-ia-sauvegarder').addEventListener('click', async function () {
      const cle = $('input-ia-cle') ? $('input-ia-cle').value.trim() : '';
      const modele = $('select-ia-modele') ? $('select-ia-modele').value : 'gemini-2.5-flash';
      const corps = { modele: modele };
      if (cle) corps.cle_gemini = cle;

      this.disabled = true;
      this.textContent = 'Enregistrement...';
      try {
        await appelService('/bots/config', 'POST', corps);
        if ($('modal-reglages-ia')) $('modal-reglages-ia').hidden = true;
        await rafraichirBots();
        ajouterBulleMessage('bot', 'Réglages enregistrés ! Modèle actif : ' + modele + (cle ? ' avec clé Gemini activée.' : ''));
      } catch (e) {
        alert('Erreur lors de l\'enregistrement : ' + e.message);
      } finally {
        this.disabled = false;
        this.textContent = 'Enregistrer';
      }
    });
  }

  // ==================== Lot 13 : Actualités & Tendances ====================
  let actuArticles = [];
  let actuTendances = [];
  let actuComptes = [];
  let actuFiltre = 'tous';
  let actuRecherche = '';

  async function chargerActuDonnees(forcer = false) {
    try {
      if (forcer) {
        await appelService('POST', '/actu/actualiser', {});
      }
      const [repFlux, repTendances, repComptes] = await Promise.all([
        appelService('GET', '/actu/flux?limite=120'),
        appelService('GET', '/actu/tendances?limite=15'),
        appelService('GET', '/actu/comptes')
      ]);

      if (repFlux && repFlux.articles) actuArticles = repFlux.articles;
      if (repTendances && repTendances.tendances) actuTendances = repTendances.tendances;
      if (repComptes && repComptes.comptes) actuComptes = repComptes.comptes;

      rendreActuVue();
      rendreActuOnglet();
      rendreActuMini();
    } catch (e) {
      console.warn('[Navigateur] Erreur chargement actu :', e);
    }
  }

  const SVG_ACTU_HP = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';

  function escActuAttr(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function renderBoutonEcouterActu(a, compact) {
    const etatAudio = (typeof window.actuAudioEtat === 'function') ? window.actuAudioEtat() : null;
    const actif = Boolean(etatAudio && etatAudio.lectureActive && etatAudio.url === (a.lien || ''));
    const cls = 'btn-actu-ecouter' + (compact ? ' compact' : '') + (actif ? ' en-lecture' : '');
    const lib = compact ? '' : '<span>Écouter</span>';
    return `<button type="button" class="${cls}" data-actu-lien="${escActuAttr(a.lien)}" data-actu-titre="${escActuAttr(a.titre)}" data-actu-desc="${escActuAttr(a.description)}" data-actu-source="${escActuAttr(a.source)}" title="Écouter l'article complet en audio (sans ouvrir la page)" aria-label="Écouter l'article complet">${SVG_ACTU_HP}${lib}</button>`;
  }

  function cablerBoutonsAudioConteneur(idConteneur) {
    const c = $(idConteneur);
    if (!c || c.dataset.actuAudioLie) return;
    c.dataset.actuAudioLie = '1';
    c.addEventListener('click', function (e) {
      const btn = e.target && e.target.closest ? e.target.closest('.btn-actu-ecouter') : null;
      if (!btn) return;
      e.preventDefault();
      e.stopPropagation();
      if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
      if (typeof window.lireArticleActuAudio === 'function') {
        window.lireArticleActuAudio({
          lien: btn.dataset.actuLien || '',
          titre: btn.dataset.actuTitre || '',
          description: btn.dataset.actuDesc || '',
          source: btn.dataset.actuSource || ''
        });
      }
    });
  }

  cablerBoutonsAudioConteneur('actu-grille-articles');
  cablerBoutonsAudioConteneur('onglet-actu-liste');
  cablerBoutonsAudioConteneur('actu-mini-articles');

  function rendreActuVue() {
    const conteneur = $('actu-grille-articles');
    if (!conteneur) return;

    // Filtrage
    let articlesAffiches = actuArticles.slice();
    if (actuFiltre === 'comptes') {
      // Vue spéciale comptes
      conteneur.innerHTML = actuComptes.map(function (c) {
        return `
          <a class="carte-article" href="${c.dernier_lien || c.url}" target="_blank">
            <div class="compte-avatar">${(c.nom || 'C')[0]}</div>
            <div class="carte-article-corps">
              <div class="carte-article-meta">
                <span class="badge-source">${c.nom}</span>
                <span class="doux">${c.handle || ''}</span>
                <span class="doux" style="margin-left:auto;">${c.date || 'Récemment'}</span>
              </div>
              <div class="carte-article-titre">${c.dernier_post || c.description || 'Dernière mise à jour'}</div>
              <div class="carte-article-desc">${c.description || ''}</div>
            </div>
          </a>
        `;
      }).join('');
      if ($('actu-vide')) $('actu-vide').hidden = actuComptes.length > 0;
      return;
    }

    if (actuFiltre !== 'tous') {
      articlesAffiches = articlesAffiches.filter(function (a) {
        return (a.categorie || '').toLowerCase() === actuFiltre.toLowerCase();
      });
    }

    if (actuRecherche) {
      const q = actuRecherche.toLowerCase();
      articlesAffiches = articlesAffiches.filter(function (a) {
        return (a.titre || '').toLowerCase().includes(q) || (a.description || '').toLowerCase().includes(q) || (a.source || '').toLowerCase().includes(q);
      });
    }

    if ($('actu-vide')) $('actu-vide').hidden = articlesAffiches.length > 0;

    conteneur.innerHTML = articlesAffiches.map(function (a) {
      const imgHtml = a.image ? `<div class="carte-article-vignette" style="background-image:url('${a.image}');"></div>` : '';
      const iconeHtml = a.source_icone ? `<img src="${a.source_icone}" style="width:14px; height:14px; vertical-align:middle; margin-right:4px; border-radius:2px;" onerror="this.style.display='none'">` : '';
      return `
        <a class="carte-article" href="${a.lien}" target="_blank">
          ${imgHtml}
          <div class="carte-article-corps">
            <div class="carte-article-meta">
              <span class="badge-source">${iconeHtml}${a.source}</span>
              <span class="doux">·</span>
              <span class="doux">${a.date}</span>
              <span class="pastille claire" style="margin-left:auto; font-size:10px;">${a.categorie}</span>
              ${renderBoutonEcouterActu(a, false)}
            </div>
            <div class="carte-article-titre">${a.titre}</div>
            <div class="carte-article-desc">${a.description}</div>
          </div>
        </a>
      `;
    }).join('');

    // Tendances dans la vue
    const tConteneur = $('actu-tendances-liste');
    if (tConteneur) {
      tConteneur.innerHTML = actuTendances.map(function (t) {
        const traficHtml = t.trafic ? `<span class="tendance-trafic">${t.trafic}</span>` : '';
        return `<a class="tendance-pilule" href="${t.lien}" target="_blank"># ${t.titre} ${traficHtml}</a>`;
      }).join('');
    }

    // Comptes dans la vue
    const cConteneur = $('actu-comptes-liste');
    if (cConteneur) {
      cConteneur.innerHTML = actuComptes.map(function (c) {
        return `
          <a class="compte-card" href="${c.url}" target="_blank">
            <div class="compte-avatar">${(c.nom || 'C')[0]}</div>
            <div style="flex:1; overflow:hidden;">
              <div style="font-size:12px; font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${c.nom} <span class="doux petit">${c.handle || ''}</span></div>
              <div class="doux petit" style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${c.dernier_post || c.description || ''}</div>
            </div>
          </a>
        `;
      }).join('');
    }
  }

  function rendreActuOnglet() {
    const conteneur = $('onglet-actu-liste');
    if (!conteneur) return;
    const items = actuArticles.slice(0, 10);
    if (!items.length) {
      conteneur.innerHTML = '<p class="doux">Chargement des actualités...</p>';
      return;
    }
    conteneur.innerHTML = items.map(function (a) {
      const iconeHtml = a.source_icone ? `<img src="${a.source_icone}" style="width:12px; height:12px; vertical-align:middle; margin-right:3px; border-radius:2px;" onerror="this.style.display='none'">` : '';
      return `
        <a class="carte-article-mini" href="${a.lien}" target="_blank" style="padding:10px; background:#16181c; border:1px solid #2f3336; border-radius:8px;">
          <div class="carte-article-mini-meta" style="display:flex; align-items:center; gap:6px;">
            <span class="badge-source">${iconeHtml}${a.source}</span>
            <span>${a.date}</span>
            <span style="margin-left:auto;">${renderBoutonEcouterActu(a, true)}</span>
          </div>
          <div class="carte-article-mini-titre">${a.titre}</div>
        </a>
      `;
    }).join('');
  }

  function rendreActuMini() {
    // Colonne droite : tendances
    const tCont = $('actu-mini-tendances');
    if (tCont) {
      tCont.innerHTML = actuTendances.slice(0, 8).map(function (t) {
        return `<a class="tendance-pilule" href="${t.lien}" target="_blank" title="Rechercher sur Google">${t.titre}</a>`;
      }).join('');
    }
    // Colonne droite : dernières dépêches
    const aCont = $('actu-mini-articles');
    if (aCont) {
      aCont.innerHTML = actuArticles.slice(0, 4).map(function (a) {
        const iconeHtml = a.source_icone ? `<img src="${a.source_icone}" style="width:12px; height:12px; vertical-align:middle; margin-right:3px; border-radius:2px;" onerror="this.style.display='none'">` : '';
        return `
          <a class="carte-article-mini" href="${a.lien}" target="_blank">
            <div class="carte-article-mini-titre">${a.titre}</div>
            <div class="carte-article-mini-meta" style="display:flex; align-items:center; gap:6px;">
              <span class="badge-source">${iconeHtml}${a.source}</span>
              <span>${a.date}</span>
              <span style="margin-left:auto;">${renderBoutonEcouterActu(a, true)}</span>
            </div>
          </a>
        `;
      }).join('');
    }
    chargerBoiteX();
  }

  let sessionXCache = { connecte: false, handle: '', nom: '', avatar: '' };
  let detectionXEnCours = false;
  let ecouteursXInitialises = false;

  async function detecterSessionX() {
    if (detectionXEnCours) return sessionXCache;
    detectionXEnCours = true;
    const etat = { connecte: false, handle: '', nom: '', avatar: '' };
    try {
      // 1. Détection instantanée via les cookies de session du navigateur (x.com / twitter.com)
      if (typeof chrome !== 'undefined' && chrome.cookies && chrome.cookies.get) {
        const checks = [
          { url: 'https://x.com', name: 'auth_token' },
          { url: 'https://x.com', name: 'twid' },
          { url: 'https://twitter.com', name: 'auth_token' },
          { url: 'https://twitter.com', name: 'twid' }
        ];
        for (let i = 0; i < checks.length; i++) {
          try {
            const ck = await chrome.cookies.get(checks[i]);
            if (ck && ck.value) {
              etat.connecte = true;
              break;
            }
          } catch (_) {}
        }
      }

      // 2. Détection d'un onglet X déjà ouvert sur une page authentifiée (ex. x.com/home)
      if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.query) {
        try {
          const ongletsX = await chrome.tabs.query({ url: ['*://x.com/*', '*://*.x.com/*', '*://twitter.com/*', '*://*.twitter.com/*'] });
          if (ongletsX && ongletsX.length > 0) {
            const ongletCo = ongletsX.find(function (t) {
              const u = (t.url || '').toLowerCase();
              return !u.includes('/i/flow/login') && !u.includes('/login') && !u.includes('/i/flow/signup');
            });
            if (ongletCo) {
              etat.connecte = true;
            }
          }
        } catch (_) {}
      }

      // 3. Enrichissement optionnel via le service local (récupère automatiquement @pseudo et avatar si un onglet X est ouvert)
      try {
        const rep = await appelService('GET', '/actu/x-session');
        if (rep && rep.ok) {
          if (rep.connecte) etat.connecte = true;
          if (rep.handle) {
            etat.handle = rep.handle;
            localStorage.setItem('nav_compte_x_handle', rep.handle);
          }
          if (rep.nom) {
            etat.nom = rep.nom;
            localStorage.setItem('nav_compte_x_nom', rep.nom);
          }
          if (rep.avatar) {
            etat.avatar = rep.avatar;
            localStorage.setItem('nav_compte_x_avatar', rep.avatar);
          }
        }
      } catch (_) {}
    } finally {
      detectionXEnCours = false;
    }

    sessionXCache = etat;
    if (etat.connecte) {
      localStorage.setItem('nav_compte_x_connecte', '1');
    } else if (typeof chrome !== 'undefined' && chrome.cookies && chrome.cookies.get) {
      // Si chrome.cookies est bien actif et qu'aucun cookie de session n'est trouvé, la session X n'est plus active
      localStorage.removeItem('nav_compte_x_connecte');
    }
    return etat;
  }

  function appliquerAffichageCompteX() {
    const etatDeco = $('x-etat-deconnecte');
    const etatCo = $('x-etat-connecte');
    const pseudoAffiche = $('x-connecte-pseudo');
    const detailAffiche = $('x-connecte-detail');
    const avatarAffiche = $('x-connecte-avatar');

    const handleSauvegarde = (sessionXCache.handle || localStorage.getItem('nav_compte_x_handle') || '').trim();
    const nomSauvegarde = (sessionXCache.nom || localStorage.getItem('nav_compte_x_nom') || '').trim();
    const avatarSauvegarde = (sessionXCache.avatar || localStorage.getItem('nav_compte_x_avatar') || '').trim();
    const estConnecte = Boolean(sessionXCache.connecte || handleSauvegarde || localStorage.getItem('nav_compte_x_connecte') === '1');

    if (estConnecte) {
      const propre = handleSauvegarde
        ? (handleSauvegarde.startsWith('@') ? handleSauvegarde : '@' + handleSauvegarde)
        : (nomSauvegarde || 'Compte 𝕏');
      if (pseudoAffiche) pseudoAffiche.textContent = propre;
      if (detailAffiche) {
        detailAffiche.textContent = sessionXCache.connecte ? '● Session 𝕏 active' : '● Connecté';
      }
      if (avatarAffiche) {
        if (avatarSauvegarde && avatarSauvegarde.startsWith('https://')) {
          avatarAffiche.textContent = '';
          const img = document.createElement('img');
          img.src = avatarSauvegarde;
          img.alt = '';
          img.style.cssText = 'width:100%; height:100%; object-fit:cover; display:block;';
          avatarAffiche.appendChild(img);
        } else {
          avatarAffiche.textContent = handleSauvegarde && handleSauvegarde.replace('@', '')[0]
            ? handleSauvegarde.replace('@', '')[0].toUpperCase()
            : '𝕏';
        }
      }
      if (etatDeco) etatDeco.hidden = true;
      if (etatCo) etatCo.hidden = false;
    } else {
      if (etatDeco) etatDeco.hidden = false;
      if (etatCo) etatCo.hidden = true;
    }
  }

  function chargerBoiteX() {
    const conteneurListe = $('x-fil-droite-liste');

    // 1. Gestion immédiate + détection automatique réelle de la session 𝕏 dans le navigateur
    appliquerAffichageCompteX();
    detecterSessionX().then(appliquerAffichageCompteX).catch(function () {});

    if (!ecouteursXInitialises) {
      ecouteursXInitialises = true;
      if (typeof chrome !== 'undefined' && chrome.cookies && chrome.cookies.onChanged) {
        chrome.cookies.onChanged.addListener(function (ch) {
          const dom = (ch && ch.cookie && ch.cookie.domain || '').toLowerCase();
          const nom = ch && ch.cookie && ch.cookie.name;
          if ((dom.includes('x.com') || dom.includes('twitter.com')) && (nom === 'auth_token' || nom === 'twid')) {
            detecterSessionX().then(appliquerAffichageCompteX).catch(function () {});
          }
        });
      }
      document.addEventListener('visibilitychange', function () {
        if (!document.hidden) {
          detecterSessionX().then(appliquerAffichageCompteX).catch(function () {});
        }
      });
    }

    // 2. Rendu des posts 𝕏
    if (!conteneurListe) return;

    // Filtre les posts 𝕏 ou Twitter
    let postsX = actuArticles.filter(function (a) {
      return (a.categorie || '') === '𝕏' || (a.source || '').toLowerCase().includes('𝕏') || (a.source || '').toLowerCase().includes('twitter');
    });

    // Si pas de posts de flux RSS 𝕏 purs, on prend les comptes suivis ou les posts récents
    if (postsX.length === 0 && actuComptes && actuComptes.length > 0) {
      postsX = actuComptes.map(function (c) {
        return {
          titre: c.dernier_post || c.description || 'Actualité 𝕏',
          source: c.nom || '𝕏',
          handle: c.handle || '',
          lien: c.dernier_lien || c.url || 'https://x.com',
          date: c.date || 'En direct'
        };
      });
    }

    if (postsX.length === 0) {
      // Données de secours réalistes
      postsX = [
        {
          titre: 'Mise à jour du Freebox Server (Revolution/Pop/Delta/Ultra) 4.13.7 déployée.',
          source: 'Freebox Dev',
          handle: '@FreeboxDev',
          lien: 'https://dev.freebox.fr/blog/?cat=1',
          date: 'Récemment'
        },
        {
          titre: 'Supervision réseau Free Fibre : stabilités et débits en cours.',
          source: 'Free 1337',
          handle: '@Free_1337',
          lien: 'https://x.com/Free_1337',
          date: 'Il y a 1h'
        },
        {
          titre: 'Les nouveautés Freebox Ultra et débits Wi-Fi 7 disponibles.',
          source: 'Univers Freebox',
          handle: '@UniversFreebox',
          lien: 'https://www.universfreebox.com',
          date: 'Il y a 2h'
        }
      ];
    }

    conteneurListe.innerHTML = postsX.slice(0, 4).map(function (p) {
      const handleTexte = p.handle ? `<span style="font-size:10px; color:#71767b;">${p.handle}</span>` : '';
      return `
        <a href="${p.lien}" target="_blank" style="display:block; text-decoration:none; padding:8px 10px; background:#16181c; border:1px solid #2f3336; border-radius:8px; transition:border-color 0.2s;" onmouseover="this.style.borderColor='#1d9bf0'" onmouseout="this.style.borderColor='#2f3336'">
          <div style="display:flex; align-items:center; gap:6px; margin-bottom:4px;">
            <span style="font-size:11px; font-weight:700; color:#e7e9ea;">${p.source}</span>
            ${handleTexte}
            <span style="font-size:10px; color:#71767b; margin-left:auto;">${p.date || 'Récemment'}</span>
          </div>
          <div style="font-size:11px; line-height:1.35; color:#cfd9de; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden;">${p.titre}</div>
          <div style="margin-top:4px; font-size:10px; color:#1d9bf0; display:flex; align-items:center; gap:4px;">
            <svg viewBox="0 0 24 24" width="10" height="10" fill="#1d9bf0"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
            Voir le post ↗
          </div>
        </a>
      `;
    }).join('');
  }

  async function chargerActuVue() {
    await chargerActuDonnees();
  }
  window.chargerActuVue = chargerActuVue;
  window.chargerActuDonnees = chargerActuDonnees;

  async function chargerActuOnglet() {
    await chargerActuDonnees();
  }

  // Déplacement des catégories Actualités (sauf « Tous » qui reste toujours en tête)
  const CLE_ORDRE_CAT_ACTU = 'nm_actu_ordre_categories_v1';

  function lireOrdreCategoriesActu() {
    try {
      const brut = localStorage.getItem(CLE_ORDRE_CAT_ACTU);
      const arr = JSON.parse(brut || '[]');
      return Array.isArray(arr) ? arr.map(String).filter(function (c) { return c && c !== 'tous'; }) : [];
    } catch (_) {
      return [];
    }
  }

  function sauverOrdreCategoriesActu(ordre) {
    const propre = (ordre || []).map(String).filter(function (c) { return c && c !== 'tous'; });
    try { localStorage.setItem(CLE_ORDRE_CAT_ACTU, JSON.stringify(propre)); } catch (_) {}
    return propre;
  }

  function appliquerOrdreCategoriesSurConteneur(conteneur, ordre) {
    if (!conteneur) return;
    const boutons = Array.from(conteneur.querySelectorAll('.pilule-filtre'));
    if (!boutons.length) return;
    const btnTous = boutons.find(function (b) { return (b.dataset.cat || '').toLowerCase() === 'tous'; });
    const autres = boutons.filter(function (b) { return b !== btnTous; });
    const refOrdre = Array.isArray(ordre) ? ordre : lireOrdreCategoriesActu();
    autres.sort(function (a, b) {
      const ia = refOrdre.indexOf(a.dataset.cat || '');
      const ib = refOrdre.indexOf(b.dataset.cat || '');
      if (ia === -1 && ib === -1) return 0;
      if (ia === -1) return 1;
      if (ib === -1) return -1;
      return ia - ib;
    });
    if (btnTous) conteneur.appendChild(btnTous);
    autres.forEach(function (b) { conteneur.appendChild(b); });
  }

  function deplacerCategorieDansOrdre(catSource, catCible, apres) {
    if (!catSource || catSource.toLowerCase() === 'tous') return lireOrdreCategoriesActu();
    const contPrincip = $('filtres-actu');
    const courant = contPrincip
      ? Array.from(contPrincip.querySelectorAll('.pilule-filtre')).map(function (b) { return b.dataset.cat || ''; }).filter(function (c) { return c && c !== 'tous'; })
      : lireOrdreCategoriesActu();
    const sansSrc = courant.filter(function (c) { return c !== catSource; });
    if (!catCible || catCible.toLowerCase() === 'tous') {
      sansSrc.unshift(catSource);
    } else {
      const idx = sansSrc.indexOf(catCible);
      if (idx === -1) {
        sansSrc.push(catSource);
      } else {
        sansSrc.splice(apres ? idx + 1 : idx, 0, catSource);
      }
    }
    const ordreFinal = sauverOrdreCategoriesActu(sansSrc);
    appliquerOrdreCategoriesSurConteneur($('filtres-actu'), ordreFinal);
    appliquerOrdreCategoriesSurConteneur($('onglet-actu-filtres'), ordreFinal);
    return ordreFinal;
  }

  function initialiserGlisserCategoriesActu() {
    const ordreInitial = lireOrdreCategoriesActu();
    ['filtres-actu', 'onglet-actu-filtres'].forEach(function (contId) {
      const cont = $(contId);
      if (!cont) return;
      appliquerOrdreCategoriesSurConteneur(cont, ordreInitial);
      if (cont.dataset.dndCatLie) return;
      cont.dataset.dndCatLie = '1';
      let catDrag = '';

      cont.querySelectorAll('.pilule-filtre').forEach(function (btn) {
        const cat = (btn.dataset.cat || '').trim();
        const estTous = cat.toLowerCase() === 'tous';
        btn.draggable = !estTous;
        btn.classList.toggle('cat-fixe', estTous);
        btn.classList.toggle('cat-deplacable', !estTous);
        if (!estTous) {
          btn.title = (btn.title ? btn.title + ' · ' : '') + 'Glisser pour déplacer cette catégorie';
        }

        btn.addEventListener('dragstart', function (ev) {
          if (estTous) {
            ev.preventDefault();
            return;
          }
          catDrag = cat;
          btn.classList.add('cat-dragging');
          if (ev.dataTransfer) {
            ev.dataTransfer.effectAllowed = 'move';
            ev.dataTransfer.setData('text/plain', cat);
          }
        });

        btn.addEventListener('dragend', function () {
          catDrag = '';
          cont.querySelectorAll('.pilule-filtre').forEach(function (b) {
            b.classList.remove('cat-dragging', 'cat-drag-over');
          });
        });

        btn.addEventListener('dragover', function (ev) {
          const src = catDrag || (ev.dataTransfer && ev.dataTransfer.getData('text/plain')) || '';
          if (!src || src === cat) return;
          ev.preventDefault();
          if (ev.dataTransfer) ev.dataTransfer.dropEffect = 'move';
          btn.classList.add('cat-drag-over');
        });

        btn.addEventListener('dragleave', function () {
          btn.classList.remove('cat-drag-over');
        });

        btn.addEventListener('drop', function (ev) {
          ev.preventDefault();
          btn.classList.remove('cat-drag-over');
          const src = catDrag || (ev.dataTransfer && ev.dataTransfer.getData('text/plain')) || '';
          if (!src || src === cat || src.toLowerCase() === 'tous') return;
          if (estTous) {
            // Jamais avant « Tous » : insérer juste après « Tous »
            deplacerCategorieDansOrdre(src, 'tous', true);
            return;
          }
          const rect = btn.getBoundingClientRect();
          const apres = (ev.clientX - rect.left) > (rect.width / 2);
          deplacerCategorieDansOrdre(src, cat, apres);
        });
      });
    });
  }

  initialiserGlisserCategoriesActu();
  window.deplacerCategorieActu = function (catSource, catCible, apres) {
    return deplacerCategorieDansOrdre(catSource, catCible, Boolean(apres));
  };
  window.ordreCategoriesActu = function (contId) {
    const cont = $(contId || 'filtres-actu');
    if (!cont) return [];
    return Array.from(cont.querySelectorAll('.pilule-filtre')).map(function (b) { return b.dataset.cat || ''; });
  };

  // Événements filtres actu
  document.querySelectorAll('#filtres-actu .pilule-filtre').forEach(function (btn) {
    btn.addEventListener('click', function () {
      document.querySelectorAll('#filtres-actu .pilule-filtre').forEach(function (b) { b.classList.remove('actif'); });
      this.classList.add('actif');
      actuFiltre = this.dataset.cat || 'tous';
      rendreActuVue();
    });
  });

  document.querySelectorAll('#onglet-actu-filtres .pilule-filtre').forEach(function (btn) {
    btn.addEventListener('click', function () {
      document.querySelectorAll('#onglet-actu-filtres .pilule-filtre').forEach(function (b) { b.classList.remove('actif'); });
      this.classList.add('actif');
      const cat = this.dataset.cat || 'tous';
      const conteneur = $('onglet-actu-liste');
      if (!conteneur) return;
      let filtres = actuArticles;
      if (cat !== 'tous') filtres = filtres.filter(function (a) { return (a.categorie || '').toLowerCase() === cat.toLowerCase(); });
      conteneur.innerHTML = filtres.slice(0, 10).map(function (a) {
        const iconeHtml = a.source_icone ? `<img src="${a.source_icone}" style="width:12px; height:12px; vertical-align:middle; margin-right:3px; border-radius:2px;" onerror="this.style.display='none'">` : '';
        return `
          <a class="carte-article-mini" href="${a.lien}" target="_blank" style="padding:10px; background:#16181c; border:1px solid #2f3336; border-radius:8px;">
            <div class="carte-article-mini-meta" style="display:flex; align-items:center; gap:6px;">
              <span class="badge-source">${iconeHtml}${a.source}</span>
              <span>${a.date}</span>
              <span style="margin-left:auto;">${renderBoutonEcouterActu(a, true)}</span>
            </div>
            <div class="carte-article-mini-titre">${a.titre}</div>
          </a>
        `;
      }).join('');
    });
  });

  if ($('actu-recherche-input')) {
    $('actu-recherche-input').addEventListener('input', function () {
      actuRecherche = this.value.trim();
      rendreActuVue();
    });
  }

  if ($('btn-actu-actualiser')) {
    $('btn-actu-actualiser').addEventListener('click', async function () {
      this.disabled = true;
      this.textContent = 'Chargement...';
      try {
        await chargerActuDonnees(true);
      } finally {
        this.disabled = false;
        this.textContent = '↻ Actualiser';
      }
    });
  }

  if ($('btn-actualiser-actu-mini')) {
    $('btn-actualiser-actu-mini').addEventListener('click', async function () {
      this.disabled = true;
      try {
        await chargerActuDonnees(true);
      } finally {
        this.disabled = false;
      }
    });
  }

  if ($('btn-onglet-actu-voir-tout')) {
    $('btn-onglet-actu-voir-tout').addEventListener('click', function () {
      vue('actu', document.querySelector('.item[data-vue="actu"]'));
    });
  }

  // Modale gestion des sources
  if ($('btn-actu-sources')) {
    $('btn-actu-sources').addEventListener('click', async function () {
      const modal = $('modal-actu-sources');
      if (!modal) return;
      modal.style.display = 'flex';
      modal.hidden = false;
      try {
        const rep = await appelService('GET', '/actu/config');
        if (rep && rep.ok && rep.config) {
          const sources = rep.config.sources || [];
          const lCont = $('liste-sources-modal');
          if (lCont) {
            lCont.innerHTML = sources.map(function (s, idx) {
              return `
                <div style="display:flex; justify-content:space-between; align-items:center; background:#16181c; padding:8px 12px; border-radius:8px; border:1px solid #2f3336;">
                  <div>
                    <div style="font-size:13px; font-weight:600;">${s.nom} <span class="doux petit">(${s.categorie})</span></div>
                    <div class="doux petit" style="font-size:11px;">${s.url}</div>
                  </div>
                  <input type="checkbox" class="source-toggle-cb" data-id="${s.id}" ${s.actif ? 'checked' : ''}>
                </div>
              `;
            }).join('');
          }
        }
      } catch (e) {
        console.warn('[Navigateur] Erreur chargement config sources :', e);
      }
    });
  }

  function fermerModalSources() {
    const modal = $('modal-actu-sources');
    if (modal) {
      modal.style.display = 'none';
      modal.hidden = true;
    }
  }

  if ($('btn-fermer-modal-sources')) $('btn-fermer-modal-sources').addEventListener('click', fermerModalSources);
  if ($('btn-sauver-sources')) {
    $('btn-sauver-sources').addEventListener('click', async function () {
      try {
        const rep = await appelService('GET', '/actu/config');
        if (rep && rep.ok && rep.config) {
          const cfg = rep.config;
          document.querySelectorAll('.source-toggle-cb').forEach(function (cb) {
            const sid = cb.dataset.id;
            const src = (cfg.sources || []).find(function (x) { return x.id === sid; });
            if (src) src.actif = cb.checked;
          });
          await appelService('POST', '/actu/config', cfg);
          await chargerActuDonnees(true);
        }
      } catch (e) {
        console.warn('Erreur sauvegarde sources :', e);
      }
      fermerModalSources();
    });
  }

  if ($('btn-ajouter-source')) {
    $('btn-ajouter-source').addEventListener('click', async function () {
      const nomInput = $('nouvelle-source-nom');
      const urlInput = $('nouvelle-source-url');
      if (!nomInput || !urlInput) return;
      const nom = nomInput.value.trim();
      const url = urlInput.value.trim();
      if (!nom || !url) {
        alert('Veuillez renseigner un nom et une adresse de flux.');
        return;
      }
      try {
        const rep = await appelService('GET', '/actu/config');
        if (rep && rep.ok && rep.config) {
          const cfg = rep.config;
          cfg.sources = cfg.sources || [];
          const newId = 'custom-' + Date.now();
          cfg.sources.push({
            id: newId,
            nom: nom,
            url: url,
            categorie: 'Tech',
            actif: true
          });
          await appelService('POST', '/actu/config', cfg);
          nomInput.value = '';
          urlInput.value = '';
          alert('Source ajoutée avec succès !');
          fermerModalSources();
          await chargerActuDonnees(true);
        }
      } catch (e) {
        alert('Erreur lors de l\'ajout de la source : ' + e.message);
      }
    });
  }

  // Événements Boîte 𝕏 (Actualités & Connexion Compte)
  const basculerFormHandleX = function () {
    const form = $('x-form-handle');
    if (form) {
      form.hidden = !form.hidden;
      if (!form.hidden && $('input-x-handle')) {
        $('input-x-handle').value = localStorage.getItem('nav_compte_x_handle') || '';
        $('input-x-handle').focus();
      }
    }
  };
  if ($('btn-x-associer-handle')) {
    $('btn-x-associer-handle').addEventListener('click', basculerFormHandleX);
  }
  if ($('btn-x-editer-handle')) {
    $('btn-x-editer-handle').addEventListener('click', basculerFormHandleX);
  }
  if ($('btn-valider-x-handle')) {
    $('btn-valider-x-handle').addEventListener('click', function () {
      const inp = $('input-x-handle');
      if (inp && inp.value.trim()) {
        let val = inp.value.trim();
        if (!val.startsWith('@')) val = '@' + val;
        localStorage.setItem('nav_compte_x_handle', val);
        sessionXCache.handle = val;
        inp.value = '';
        if ($('x-form-handle')) $('x-form-handle').hidden = true;
        appliquerAffichageCompteX();
      }
    });
  }
  if ($('input-x-handle')) {
    $('input-x-handle').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        if ($('btn-valider-x-handle')) $('btn-valider-x-handle').click();
      }
    });
  }
  if ($('btn-deconnecter-x')) {
    $('btn-deconnecter-x').addEventListener('click', function () {
      localStorage.removeItem('nav_compte_x_handle');
      localStorage.removeItem('nav_compte_x_nom');
      localStorage.removeItem('nav_compte_x_avatar');
      localStorage.removeItem('nav_compte_x_connecte');
      sessionXCache = { connecte: false, handle: '', nom: '', avatar: '' };
      appliquerAffichageCompteX();
    });
  }

  // Événement Bouton Optimus gauche
  if ($('btn-gauche-chat-optimus')) {
    $('btn-gauche-chat-optimus').addEventListener('click', function () {
      vue('communication', document.querySelector('.item[data-vue="communication"]'));
    });
  }

  if (location.hash === '#actu') {
    vue('actu', document.querySelector('.item[data-vue="actu"]'));
  } else if (location.hash === '#assistant' || location.hash === '#bienvenue') {
    vue('assistant');
  }

  // ==================== Lot 14 : Assistant de premier démarrage ====================
  let etapeAssistantCourante = 1;

  function basculerEtapeAssistant(num) {
    etapeAssistantCourante = num;
    for (let i = 1; i <= 6; i++) {
      const el = $('etape-assistant-1'.replace('1', i));
      if (el) el.hidden = (i !== num);
      const bulle = document.querySelector(`.bulle-etape[data-etape="${i}"]`);
      if (bulle) {
        bulle.classList.toggle('actif', i === num);
        bulle.classList.toggle('complete', i < num);
      }
    }
    if (num === 2) rafraichirStatutAssistantFreebox();
    if (num === 6) chargerRecapitulatifAssistant();
  }

  async function rafraichirStatutAssistantFreebox() {
    const el = $('ast-fb-statut');
    if (!el) return;
    try {
      const rep = await appelService('GET', '/freebox/etat');
      if (rep && rep.joignable) {
        el.textContent = rep.appaire ? '🟢 Connecté et appairé à la Freebox Ultra' : '🟡 Freebox Ultra détectée sur le réseau (non appairée)';
        if ($('ast-btn-associer-fb')) {
          $('ast-btn-associer-fb').disabled = rep.appaire;
          $('ast-btn-associer-fb').textContent = rep.appaire ? 'Appairé ✔' : 'Associer ce navigateur';
        }
      } else {
        el.textContent = '⚪ Freebox non détectée sur ce réseau';
      }
    } catch (e) {
      el.textContent = 'Service indisponible';
    }
  }

  async function chargerRecapitulatifAssistant() {
    const cont = $('ast-recap-liste');
    if (!cont) return;
    cont.innerHTML = '<p class="doux">Vérification de la configuration...</p>';
    try {
      const rep = await appelService('GET', '/assistant/etat');
      const s = (rep && rep.services) || {};
      const items = [
        { nom: 'Profil & Recherche', actif: true, desc: 'Prénom personnalisé et moteur de recherche actif.' },
        { nom: 'Anti-pub intégré', actif: true, desc: '116 000+ règles actives sans extension tierce.' },
        { nom: 'Freebox Ultra', actif: !!s.freebox, desc: s.freebox ? 'Appairé sans mot de passe.' : 'Non configuré (accessible plus tard).' },
        { nom: 'Optimus (Google Gemini)', actif: !!s.gemini, desc: s.gemini ? 'Clé Gemini chiffrée DPAPI active.' : 'Mode local autonome actif.' },
        { nom: 'Spotify sans pub', actif: !!s.spotify, desc: s.spotify ? 'Lecteur & télécommande connectés.' : 'Web Player sans pub prêt.' },
        { nom: 'Guide TV TMDb', actif: !!s.tmdb, desc: s.tmdb ? 'Fiches et affiches HD connectées.' : 'Programme TNT officiel prêt.' }
      ];

      cont.innerHTML = items.map(function (it) {
        return `
          <div class="recap-item-box">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <span style="font-weight:700; font-size:13px;">${it.nom}</span>
              <span class="pastille ${it.actif ? '' : 'claire'}" style="font-size:10px;">${it.actif ? '🟢 Prêt' : '⚪ Facultatif'}</span>
            </div>
            <div class="doux petit" style="font-size:11px; margin-top:2px;">${it.desc}</div>
          </div>
        `;
      }).join('');
    } catch (e) {
      cont.innerHTML = '<p class="doux">Erreur lors de la vérification de l\'état.</p>';
    }
  }

  function initialiserAssistantVue() {
    basculerEtapeAssistant(1);
  }

  async function verifierEtatAssistantAuDemarrage() {
    try {
      const rep = await appelService('GET', '/assistant/etat');
      if (rep && rep.ok && !rep.complete) {
        if ($('bandeau-assistant')) $('bandeau-assistant').hidden = false;
      }
    } catch (e) {}
  }

  // Navigation dans l'assistant
  document.querySelectorAll('.btn-suivant-etape').forEach(function (btn) {
    btn.addEventListener('click', function () {
      const vers = Number(this.dataset.vers || 1);
      basculerEtapeAssistant(vers);
    });
  });

  document.querySelectorAll('.btn-precedent-etape').forEach(function (btn) {
    btn.addEventListener('click', function () {
      const vers = Number(this.dataset.vers || 1);
      basculerEtapeAssistant(vers);
    });
  });

  document.querySelectorAll('.btn-passer-etape').forEach(function (btn) {
    btn.addEventListener('click', function () {
      const vers = Number(this.dataset.vers || 1);
      basculerEtapeAssistant(vers);
    });
  });

  // Actions étapes spécifiques
  if ($('ast-btn-associer-fb')) {
    $('ast-btn-associer-fb').addEventListener('click', function () {
      if ($('ast-fb-guide')) $('ast-fb-guide').hidden = false;
      lancerAppairageFreebox(this);
    });
  }

  if ($('ast-btn-sauver-gemini')) {
    $('ast-btn-sauver-gemini').addEventListener('click', async function () {
      const cle = $('ast-cle-gemini') ? $('ast-cle-gemini').value.trim() : '';
      if (cle) {
        try {
          await appelService('POST', '/bots/config', { cle_gemini: cle });
        } catch (e) {
          console.warn('Erreur sauvegarde Gemini :', e);
        }
      }
    });
  }

  if ($('ast-btn-sauver-spotify')) {
    $('ast-btn-sauver-spotify').addEventListener('click', async function () {
      const idClient = $('ast-cle-spotify') ? $('ast-cle-spotify').value.trim() : '';
      if (idClient) {
        try {
          await appelService('POST', '/spotify/config', { client_id: idClient });
        } catch (e) {
          console.warn('Erreur sauvegarde Spotify :', e);
        }
      }
    });
  }

  if ($('ast-btn-sauver-tmdb')) {
    $('ast-btn-sauver-tmdb').addEventListener('click', async function () {
      const cle = $('ast-cle-tmdb') ? $('ast-cle-tmdb').value.trim() : '';
      if (cle) {
        try {
          await appelService('POST', '/guidetv/config', { cle_tmdb: cle });
        } catch (e) {
          console.warn('Erreur sauvegarde TMDb :', e);
        }
      }
    });
  }

  if ($('ast-btn-terminer')) {
    $('ast-btn-terminer').addEventListener('click', async function () {
      this.disabled = true;
      this.textContent = 'Enregistrement...';
      try {
        await appelService('POST', '/assistant/valider', {});
        if ($('bandeau-assistant')) $('bandeau-assistant').hidden = true;
        vue('accueil', document.querySelector('.item[data-vue="accueil"]'));
      } catch (e) {
        alert('Erreur validation assistant : ' + (e.message || e));
      } finally {
        this.disabled = false;
        this.textContent = '🚀 Commencer à naviguer';
      }
    });
  }

  // Bandeau accueil & Réglages
  if ($('btn-bandeau-assistant-ouvrir')) {
    $('btn-bandeau-assistant-ouvrir').addEventListener('click', function () {
      vue('assistant');
    });
  }
  if ($('btn-bandeau-assistant-ignorer')) {
    $('btn-bandeau-assistant-ignorer').addEventListener('click', async function () {
      if ($('bandeau-assistant')) $('bandeau-assistant').hidden = true;
      try {
        await appelService('POST', '/assistant/valider', {});
      } catch (e) {}
    });
  }
  if ($('btn-relancer-assistant')) {
    $('btn-relancer-assistant').addEventListener('click', async function () {
      try {
        await appelService('POST', '/assistant/reinitialiser', {});
      } catch (e) {}
      vue('assistant');
    });
  }

  // Écouteurs pour le journal des logs et diagnostic
  if ($('btn-basculer-logs')) $('btn-basculer-logs').addEventListener('click', basculerLogs);
  if ($('btn-actualiser-logs')) $('btn-actualiser-logs').addEventListener('click', actualiserLogs);
  if ($('btn-vider-logs')) $('btn-vider-logs').addEventListener('click', viderLogs);
  if ($('btn-copier-logs')) $('btn-copier-logs').addEventListener('click', copierLogs);

// ------------------------------------------------------------------ Étoile favoris dans la barre de recherche
async function remplirDestinationsFavoriRecherche() {
  const selBarre = $('fav-rec-dossier-barre');
  const selBj = $('fav-rec-dossier-bj');
  if (selBarre) {
    selBarre.innerHTML = '<option value="1">⭐ Barre de favoris (racine)</option><option value="">— Ne pas ajouter à la barre —</option>';
    try {
      const arbre = await chrome.bookmarks.getTree();
      const barre = (arbre[0] && arbre[0].children && arbre[0].children[0]) || null;
      if (barre && Array.isArray(barre.children)) {
        barre.children.forEach(function (n) {
          if (!n.url) {
            const opt = document.createElement('option');
            opt.value = n.id;
            opt.textContent = '📁 Barre › ' + (n.title || 'Dossier');
            selBarre.appendChild(opt);
          }
        });
      }
    } catch (_) {}
  }
  if (selBj) {
    selBj.innerHTML = '<option value="">— Ne pas ajouter aux Raccourcis —</option><option value="__racine__">🏠 Raccourcis Accueil (racine)</option>';
    const liste = await tuilesActuelles();
    (liste || []).forEach(function (it) {
      if (it && it.type === 'dossier') {
        const opt = document.createElement('option');
        opt.value = it.id;
        opt.textContent = '📂 Raccourcis › ' + (it.nom || 'Dossier');
        selBj.appendChild(opt);
      }
    });
  }
}

function initialiserEtoileFavorisRecherche() {
  const btn = $('btn-favori-recherche');
  const pop = $('popover-favori-recherche');
  if (!btn || !pop || btn.dataset.lie) return;
  btn.dataset.lie = '1';

  const ouvrir = async () => {
    await remplirDestinationsFavoriRecherche();
    const saisie = ($('q') && $('q').value || '').trim();
    const inpUrl = $('fav-rec-url');
    const inpNom = $('fav-rec-nom');
    if (saisie) {
      const u = lienSur(saisie) ? saisie : (versAdresse(saisie) || '');
      if (u && inpUrl) {
        inpUrl.value = u;
        if (inpNom && !inpNom.value.trim()) {
          try { inpNom.value = new URL(u).hostname.replace(/^www\./, ''); } catch (_) {}
        }
      } else if (inpNom) {
        inpNom.value = saisie;
      }
    }
    pop.hidden = false;
    btn.classList.add('actif');
    btn.textContent = '★';
    if (inpUrl && !inpUrl.value) inpUrl.focus();
    else if (inpNom) inpNom.focus();
  };

  const fermer = () => {
    pop.hidden = true;
    btn.classList.remove('actif');
    btn.textContent = '☆';
  };

  btn.addEventListener('click', function () {
    if (pop.hidden) ouvrir(); else fermer();
  });
  if ($('btn-fav-rec-fermer')) $('btn-fav-rec-fermer').addEventListener('click', fermer);

  if ($('btn-fav-rec-valider')) {
    $('btn-fav-rec-valider').addEventListener('click', async function () {
      const st = $('fav-rec-statut');
      let url = ($('fav-rec-url').value || '').trim();
      if (!lienSur(url)) url = versAdresse(url) || '';
      if (!url) {
        if (st) { st.style.color = '#f59e0b'; st.textContent = 'Saisis une adresse web valide (ex: https://exemple.fr).'; }
        return;
      }
      const nom = ($('fav-rec-nom').value || '').trim() || extraireDomaineUrl(url).replace(/^www\./, '') || url;
      const destBarre = $('fav-rec-dossier-barre') ? $('fav-rec-dossier-barre').value : '1';
      const destBj = $('fav-rec-dossier-bj') ? $('fav-rec-dossier-bj').value : '';
      const actions = [];

      if (destBarre) {
        try {
          await chrome.bookmarks.create({ parentId: destBarre, title: nom, url: url });
          actions.push('Barre de favoris');
        } catch (e) {
          if (st) { st.style.color = '#f4212e'; st.textContent = 'Erreur favori navigateur : ' + (e.message || e); }
          return;
        }
      }
      if (destBj) {
        const liste = (await tuilesActuelles()).slice();
        if (destBj === '__racine__') {
          liste.push({ id: 'lien_' + Date.now(), type: 'lien', nom: nom, url: url, icone: '' });
          actions.push('Raccourcis Accueil');
        } else {
          const dos = liste.find(function (d) { return d && d.type === 'dossier' && d.id === destBj; });
          if (dos) {
            if (!Array.isArray(dos.items)) dos.items = [];
            dos.items.push({ id: 'lien_' + Date.now(), nom: nom, url: url, icone: '' });
            actions.push('Dossier « ' + (dos.nom || 'Dossier') + ' »');
          }
        }
        await sauverRaccourcisBonjourr(liste);
        afficherTuiles();
      }
      if (!actions.length) {
        if (st) { st.style.color = '#f59e0b'; st.textContent = 'Choisis au moins une destination (Barre de favoris ou Raccourcis).'; }
        return;
      }
      if (st) { st.style.color = '#00ba7c'; st.textContent = '★ Ajouté dans : ' + actions.join(' + ') + ' !'; }
      $('fav-rec-nom').value = '';
      $('fav-rec-url').value = '';
      setTimeout(fermer, 1100);
    });
  }
}

async function chargerNouveautesFreeCineAccueil() {
  const cont = $('freecine-news-liste');
  const nbEl = $('freecine-news-nb');
  const btnTout = $('btn-freecine-news-guide');
  if (btnTout && !btnTout.dataset.lie) {
    btnTout.dataset.lie = '1';
    btnTout.addEventListener('click', function () {
      guideTvAbonnementFiltre = 9901;
      guideTvMode = 'catalogue';
      guideTvFiltre = 'tous';
      vue('guidetv', document.querySelector('.item[data-vue="guidetv"]'));
      setTimeout(function () {
        if (typeof chargerCatalogueStreaming === 'function') chargerCatalogueStreaming();
      }, 150);
    });
  }
  if (!cont) return;
  try {
    const rep = await appelService('GET', '/guidetv/streaming/catalogue?type=all&providers=9901');
    const items = (rep && rep.ok && Array.isArray(rep.resultats)) ? rep.resultats : [];
    if (nbEl) nbEl.textContent = items.length ? (items.length + ' titres') : 'Catalogue';
    if (!items.length) {
      cont.innerHTML = '<p class="doux petit">Aucune nouveauté Free Ciné disponible pour le moment.</p>';
      return;
    }
    // Prioriser les "Nouveautés" et les titres avec affiche HD
    const tries = items.slice().sort(function (a, b) {
      const aN = /nouveaut/i.test(a.categorie || '') ? 1 : 0;
      const bN = /nouveaut/i.test(b.categorie || '') ? 1 : 0;
      if (bN !== aN) return bN - aN;
      return (b.image_hd ? 1 : 0) - (a.image_hd ? 1 : 0);
    }).slice(0, 14);

    cont.innerHTML = tries.map(function (it) {
      const href = it.freecine_url || it.direct_url || 'https://tv.free.fr/home/oqee_cine';
      const img = it.image_hd || it.backdrop || '';
      const badge = it.categorie || 'Free Ciné';
      const titre = (it.titre || '').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const badgeSafe = badge.replace(/</g, '&lt;').replace(/>/g, '&gt;');
      return `
        <a class="fc-mini-carte" href="${href}" target="_blank" rel="noopener" title="${titre} — ${badgeSafe}">
          <div class="fc-mini-affiche">
            ${img ? `<img src="${img}" alt="" loading="lazy">` : ''}
            <span class="fc-mini-badge">${badgeSafe}</span>
          </div>
          <div class="fc-mini-titre">${titre}</div>
        </a>
      `;
    }).join('');
  } catch (e) {
    cont.innerHTML = '<p class="doux petit">Catalogue Free Ciné momentanément indisponible.</p>';
  }
}

async function declencherAutoLogin1PasswordAuDemarrage(tentative = 0) {
  try {
    if (sessionStorage.getItem('nm_1p_autologin_session') === '1') return;
    const etat = await appelService('GET', '/scripts/1password/etat');
    if (etat && etat.ok && etat.demarrage_auto === false) {
      sessionStorage.setItem('nm_1p_autologin_session', '1');
      if (typeof chargerConfig1PasswordScript === 'function') {
        chargerConfig1PasswordScript().catch(function () {});
      }
      return;
    }
    if (etat && etat.ok && etat.configure) {
      const dejaComplet = Boolean(
        (etat.extension_installee ? etat.extension_connectee : true) && etat.web_connecte
      );
      if (dejaComplet) {
        sessionStorage.setItem('nm_1p_autologin_session', '1');
        if (typeof chargerConfig1PasswordScript === 'function') {
          chargerConfig1PasswordScript().catch(function () {});
        }
        return;
      }
      const rep = await appelService('POST', '/scripts/1password/autologin', { forcer: false });
      if (rep && rep.en_cours) {
        if (tentative < 4) {
          setTimeout(function () { declencherAutoLogin1PasswordAuDemarrage(tentative + 1); }, 3000);
        }
        return;
      }
      if (rep && rep.ok && (rep.connecte || rep.extension_connectee || rep.web_connecte || rep.soumis)) {
        sessionStorage.setItem('nm_1p_autologin_session', '1');
      } else if (tentative < 4) {
        setTimeout(function () { declencherAutoLogin1PasswordAuDemarrage(tentative + 1); }, 3000);
      }
      if (typeof chargerConfig1PasswordScript === 'function') {
        chargerConfig1PasswordScript().catch(function () {});
      }
    }
  } catch (_) {
    if (tentative < 4) {
      setTimeout(function () { declencherAutoLogin1PasswordAuDemarrage(tentative + 1); }, 3000);
    }
  }
}

async function prechargerCafeynEnArrierePlan() {
  try {
    if (Array.isArray(_cafeynCacheComplet) && _cafeynCacheComplet.length) return;
    const cfgRep = await appelService('GET', '/guidetv/config').catch(function () { return null; });
    if (cfgRep && cfgRep.ok && cfgRep.config && cfgRep.config.cafeyn_actif === false) return;
    const rep = await appelService('GET', '/guidetv/streaming/catalogue?type=all&providers=9903&page=1');
    if (rep && rep.ok && Array.isArray(rep.resultats) && rep.resultats.length) {
      _cafeynCacheComplet = rep.resultats;
    }
  } catch (_) {}
}

// ------------------------------------------------------------------ Menu latéral gauche interactif (glisser-déposer + persistance)
function initialiserMenuGaucheInteractif() {
  const conteneur = $('menu-gauche-liste');
  if (!conteneur || conteneur.dataset.dragInit) return;
  conteneur.dataset.dragInit = '1';

  const CLE_ORDRE = 'nm_ordre_menu_gauche';

  const appliquerOrdre = (ordre) => {
    if (!Array.isArray(ordre) || !ordre.length) return;
    const mapItems = new Map();
    Array.from(conteneur.querySelectorAll(':scope > .item[data-menu-id]')).forEach(function (el) {
      mapItems.set(el.dataset.menuId, el);
    });
    ordre.forEach(function (id) {
      const el = mapItems.get(id);
      if (el) {
        conteneur.appendChild(el);
        mapItems.delete(id);
      }
    });
    // Conserver à la fin tout nouvel item éventuel
    mapItems.forEach(function (el) { conteneur.appendChild(el); });
  };

  const sauverOrdre = () => {
    const ordre = Array.from(conteneur.querySelectorAll(':scope > .item[data-menu-id]'))
      .map(function (el) { return el.dataset.menuId; });
    try { localStorage.setItem(CLE_ORDRE, JSON.stringify(ordre)); } catch (_) {}
    try {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        chrome.storage.local.set({ [CLE_ORDRE]: ordre });
      }
    } catch (_) {}
  };

  // Restaurer l'ordre sauvegardé instantanément
  try {
    const brut = localStorage.getItem(CLE_ORDRE);
    if (brut) appliquerOrdre(JSON.parse(brut));
  } catch (_) {}
  try {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.get([CLE_ORDRE], function (res) {
        if (res && Array.isArray(res[CLE_ORDRE]) && res[CLE_ORDRE].length) {
          appliquerOrdre(res[CLE_ORDRE]);
        }
      });
    }
  } catch (_) {}

  let itemGlisse = null;

  const nettoyerClasses = () => {
    conteneur.querySelectorAll('.menu-en-glissement, .menu-drop-avant, .menu-drop-apres').forEach(function (el) {
      el.classList.remove('menu-en-glissement', 'menu-drop-avant', 'menu-drop-apres');
    });
  };

  Array.from(conteneur.querySelectorAll(':scope > .item[data-menu-id]')).forEach(function (item) {
    item.draggable = true;

    item.addEventListener('dragstart', function (ev) {
      itemGlisse = item;
      item.classList.add('menu-en-glissement');
      if (ev.dataTransfer) {
        ev.dataTransfer.effectAllowed = 'move';
        ev.dataTransfer.setData('text/plain', item.dataset.menuId || '');
      }
    });

    item.addEventListener('dragover', function (ev) {
      if (!itemGlisse || itemGlisse === item) return;
      ev.preventDefault();
      if (ev.dataTransfer) ev.dataTransfer.dropEffect = 'move';
      const rect = item.getBoundingClientRect();
      const avant = (ev.clientY - rect.top) < (rect.height / 2);
      conteneur.querySelectorAll('.menu-drop-avant, .menu-drop-apres').forEach(function (el) {
        if (el !== item) el.classList.remove('menu-drop-avant', 'menu-drop-apres');
      });
      item.classList.toggle('menu-drop-avant', avant);
      item.classList.toggle('menu-drop-apres', !avant);
    });

    item.addEventListener('dragleave', function () {
      item.classList.remove('menu-drop-avant', 'menu-drop-apres');
    });

    item.addEventListener('drop', function (ev) {
      if (!itemGlisse || itemGlisse === item) return;
      ev.preventDefault();
      const rect = item.getBoundingClientRect();
      const avant = (ev.clientY - rect.top) < (rect.height / 2);
      if (avant) {
        conteneur.insertBefore(itemGlisse, item);
      } else {
        conteneur.insertBefore(itemGlisse, item.nextSibling);
      }
      nettoyerClasses();
      sauverOrdre();
    });

    item.addEventListener('dragend', function () {
      itemGlisse = null;
      nettoyerClasses();
    });
  });
}

// ------------------------------------------------------------------ Widgets interactifs Centre & Droite (déplacer + minimiser 2/3 lignes)
function initialiserZoneWidgetsInteractifs(conteneur, cleStockage, selecteurItems, labelsParId) {
  if (!conteneur || conteneur.dataset.widgetsInit) return;
  conteneur.dataset.widgetsInit = '1';

  const CYCLES = ['tout', '3l', '2l', 'replie'];
  const LIBELLES_TAILLE = {
    tout: '↕ Tout',
    '3l': '≡ 3 lig.',
    '2l': '═ 2 lig.',
    replie: '▸ Replié'
  };

  let etat = { ordre: [], tailles: {} };

  const chargerEtatLocal = () => {
    try {
      const brut = localStorage.getItem(cleStockage);
      if (brut) {
        const parsed = JSON.parse(brut);
        if (parsed && typeof parsed === 'object') {
          if (Array.isArray(parsed.ordre)) etat.ordre = parsed.ordre;
          if (parsed.tailles && typeof parsed.tailles === 'object') etat.tailles = parsed.tailles;
        }
      }
    } catch (_) {}
  };

  const sauverEtat = () => {
    etat.ordre = Array.from(conteneur.querySelectorAll(selecteurItems))
      .map(function (el) { return el.id; })
      .filter(Boolean);
    try { localStorage.setItem(cleStockage, JSON.stringify(etat)); } catch (_) {}
    try {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        chrome.storage.local.set({ [cleStockage]: etat });
      }
    } catch (_) {}
  };

  const appliquerOrdre = () => {
    if (!etat.ordre || !etat.ordre.length) return;
    const map = new Map();
    Array.from(conteneur.querySelectorAll(selecteurItems)).forEach(function (el) {
      if (el.id) map.set(el.id, el);
    });
    etat.ordre.forEach(function (id) {
      const el = map.get(id);
      if (el) {
        conteneur.appendChild(el);
        map.delete(id);
      }
    });
    map.forEach(function (el) { conteneur.appendChild(el); });
  };

  const appliquerTaille = (el, mode) => {
    const m = CYCLES.includes(mode) ? mode : 'tout';
    el.dataset.taille = m;
    const btn = el.querySelector('.widget-btn-taille');
    if (btn) {
      btn.textContent = LIBELLES_TAILLE[m];
      btn.title = 'Changer la hauteur : Tout → 3 lignes → 2 lignes → Replié';
    }
  };

  chargerEtatLocal();
  appliquerOrdre();

  let widgetGlisse = null;
  let dragAutoriseSur = null;

  const nettoyerClasses = () => {
    conteneur.querySelectorAll('.widget-en-glissement, .widget-drop-avant, .widget-drop-apres').forEach(function (el) {
      el.classList.remove('widget-en-glissement', 'widget-drop-avant', 'widget-drop-apres');
    });
  };

  Array.from(conteneur.querySelectorAll(selecteurItems)).forEach(function (widget) {
    if (!widget.id) return;
    widget.classList.add('widget-modulaire');

    const estRaccourcis = widget.id === 'carte-raccourcis';
    const btnTaille = document.createElement('button');
    btnTaille.type = 'button';
    btnTaille.className = estRaccourcis ? 'bj-btn-glass widget-btn-taille' : 'widget-btn-ctrl widget-btn-taille';

    const poignee = document.createElement('span');
    poignee.className = estRaccourcis ? 'bj-btn-glass widget-poignee' : 'widget-btn-ctrl widget-poignee';
    poignee.textContent = '⋮⋮';
    poignee.title = 'Glisser pour déplacer ce bloc';
    poignee.setAttribute('aria-label', 'Déplacer ce bloc');

    if (estRaccourcis) {
      const barreBj = widget.querySelector('.bj-actions-barre');
      if (barreBj) {
        barreBj.prepend(btnTaille);
        barreBj.prepend(poignee);
      }
    } else {
      const barre = document.createElement('div');
      barre.className = 'widget-barre-mini';
      const titreMini = document.createElement('span');
      titreMini.className = 'widget-titre-mini';
      titreMini.textContent = (labelsParId && labelsParId[widget.id]) || widget.id;
      barre.append(titreMini, btnTaille, poignee);
      widget.prepend(barre);
    }

    appliquerTaille(widget, etat.tailles[widget.id] || 'tout');

    btnTaille.addEventListener('click', function (ev) {
      ev.stopPropagation();
      const cur = widget.dataset.taille || 'tout';
      const suivant = CYCLES[(CYCLES.indexOf(cur) + 1) % CYCLES.length];
      etat.tailles[widget.id] = suivant;
      appliquerTaille(widget, suivant);
      sauverEtat();
    });

    // Activer le draggable UNIQUEMENT quand on saisit la poignée (pour ne pas casser le drag interne des icônes Bonjourr)
    poignee.addEventListener('mousedown', function () {
      dragAutoriseSur = widget;
      widget.draggable = true;
    });
    document.addEventListener('mouseup', function () {
      if (dragAutoriseSur === widget && !widgetGlisse) {
        widget.draggable = false;
        dragAutoriseSur = null;
      }
    });

    widget.addEventListener('dragstart', function (ev) {
      if (dragAutoriseSur !== widget) {
        // Laisse passer le drag interne (ex: icônes/dossiers Raccourcis)
        return;
      }
      widgetGlisse = widget;
      widget.classList.add('widget-en-glissement');
      if (ev.dataTransfer) {
        ev.dataTransfer.effectAllowed = 'move';
        ev.dataTransfer.setData('text/nm-widget', widget.id);
      }
    });

    widget.addEventListener('dragover', function (ev) {
      if (!widgetGlisse || widgetGlisse === widget || widgetGlisse.parentElement !== conteneur) return;
      ev.preventDefault();
      if (ev.dataTransfer) ev.dataTransfer.dropEffect = 'move';
      const rect = widget.getBoundingClientRect();
      const avant = (ev.clientY - rect.top) < (rect.height / 2);
      conteneur.querySelectorAll('.widget-drop-avant, .widget-drop-apres').forEach(function (c) {
        if (c !== widget) c.classList.remove('widget-drop-avant', 'widget-drop-apres');
      });
      widget.classList.toggle('widget-drop-avant', avant);
      widget.classList.toggle('widget-drop-apres', !avant);
    });

    widget.addEventListener('dragleave', function () {
      widget.classList.remove('widget-drop-avant', 'widget-drop-apres');
    });

    widget.addEventListener('drop', function (ev) {
      if (!widgetGlisse || widgetGlisse === widget || widgetGlisse.parentElement !== conteneur) return;
      ev.preventDefault();
      const rect = widget.getBoundingClientRect();
      const avant = (ev.clientY - rect.top) < (rect.height / 2);
      if (avant) {
        conteneur.insertBefore(widgetGlisse, widget);
      } else {
        conteneur.insertBefore(widgetGlisse, widget.nextSibling);
      }
      nettoyerClasses();
      sauverEtat();
    });

    widget.addEventListener('dragend', function () {
      if (widgetGlisse === widget) {
        widgetGlisse = null;
        dragAutoriseSur = null;
        widget.draggable = false;
        nettoyerClasses();
      }
    });
  });

  // Synchroniser depuis chrome.storage.local au démarrage
  try {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.get([cleStockage], function (res) {
        const s = res && res[cleStockage];
        if (s && typeof s === 'object') {
          if (Array.isArray(s.ordre) && s.ordre.length) {
            etat.ordre = s.ordre;
            appliquerOrdre();
          }
          if (s.tailles && typeof s.tailles === 'object') {
            etat.tailles = s.tailles;
            Array.from(conteneur.querySelectorAll(selecteurItems)).forEach(function (w) {
              if (w.id && s.tailles[w.id]) appliquerTaille(w, s.tailles[w.id]);
            });
          }
        }
      });
    }
  } catch (_) {}
}

function initialiserWidgetsCentreEtDroite() {
  initialiserZoneWidgetsInteractifs(
    $('onglet-moi'),
    'nm_widgets_centre_v1',
    ':scope > .carte[id]',
    {
      'carte-raccourcis': 'Raccourcis',
      'carte-qbittorrent': 'qBittorrent',
      'carte-freecine-news': 'Nouveautés Free Ciné',
      'carte-guidetv-soir': 'Ce soir à la télé'
    }
  );
  initialiserZoneWidgetsInteractifs(
    $('droite'),
    'nm_widgets_droite_v1',
    ':scope > .boite[id]:not([hidden])',
    {
      'boite-lecteur-tv': 'Direct TV & Vidéo',
      'boite-droite-x': 'Actualités 𝕏',
      'boite-messagerie-abos': 'Messagerie Abos',
      'boite-ligue1': 'Sport',
      'boite-actu': 'Tendances & Actu',
      'boite-medias': 'CMS & NAS'
    }
  );
}

// ------------------------------------------------------------------ Vue Browser encapsulé multi-onglets (Ouvrir ici + déblocage iframe DNR)
const browserOnglets = [];
let browserOngletActifId = null;
let browserModeReseau = 'direct'; // 'direct' | 'wg' | 'tor' | 'cg'
const dernieresInfosIp = {
  direct: '',
  wg: '',
  wgPays: '',
  tor: '',
  torPays: '',
  cg: '',
  cgPays: '',
  cgConnecte: false,
  wgActif: false,
  torActif: false
};

function extraireUrlReelleBrowser(url) {
  const s = String(url || '').trim();
  if (!s) return '';
  if (/\/(wireguard|tor|cyberghost)\/naviguer\b/i.test(s)) {
    try {
      const u = new URL(s);
      const inner = u.searchParams.get('url');
      if (inner) return inner;
    } catch (_) {}
  }
  return s;
}

function estUrlLocaleLan(url) {
  try {
    const h = new URL(url).hostname.toLowerCase();
    return /^(localhost|127\.|192\.168\.|10\.|172\.(1[6-9]|2\d|3[0-1])\.)/.test(h) || h === 'mafreebox.freebox.fr';
  } catch (_) {
    return false;
  }
}

function construireUrlBrowserSelonMode(urlReelle, mode, jSession) {
  const propre = extraireUrlReelleBrowser(urlReelle);
  if (!propre) return '';
  const m = mode || browserModeReseau || 'direct';
  if (m === 'direct') return propre;
  if ((m === 'tor' || m === 'cg') && estUrlLocaleLan(propre)) return propre;
  const route = m === 'wg' ? '/wireguard/naviguer' : (m === 'tor' ? '/tor/naviguer' : '/cyberghost/naviguer');
  return SERVICE + route + '?url=' + encodeURIComponent(propre) + (jSession ? '&jeton=' + encodeURIComponent(jSession) : '');
}

function majAffichageIpBrowser() {
  const ptHaut = $('btn-haut-ip-point');
  const txtHaut = $('btn-haut-ip-texte');
  const ptBrowser = $('btn-browser-ip-point');
  const txtBtnBrowser = $('btn-browser-ip-texte');
  const btnBrowser = $('btn-browser-ip-vpn');
  const elVal = $('popover-ip-valeur');
  const elBadge = $('popover-ip-badge');
  const elMode = $('popover-ip-mode-detecte');
  const btnDirect = $('btn-popover-mode-direct');

  let modeEffectif = browserModeReseau || 'direct';
  if (modeEffectif === 'wg' && !dernieresInfosIp.wgActif) modeEffectif = 'direct';
  if (modeEffectif === 'tor' && !dernieresInfosIp.torActif) modeEffectif = 'direct';
  if (modeEffectif === 'cg' && !dernieresInfosIp.cgConnecte) modeEffectif = 'direct';

  let ipAffichee = dernieresInfosIp.direct || '';
  let modeLabel = 'Connexion directe (FAI)';
  let txtPiluleBrowser = ipAffichee ? ('Local · ' + ipAffichee) : 'IP locale…';
  let txtPiluleHaut = ipAffichee ? ('IP · ' + ipAffichee) : 'VPN & Tor';

  if (modeEffectif === 'wg') {
    ipAffichee = dernieresInfosIp.wg || ipAffichee;
    modeLabel = 'Browser encapsulé via VPN WireGuard';
    txtPiluleBrowser = 'WG · ' + (dernieresInfosIp.wg || 'Connecté');
    txtPiluleHaut = 'WG · ' + (dernieresInfosIp.wg || 'VPN');
  } else if (modeEffectif === 'tor') {
    ipAffichee = dernieresInfosIp.tor || ipAffichee;
    modeLabel = 'Browser encapsulé via Tunnel Tor';
    txtPiluleBrowser = 'Tor · ' + (dernieresInfosIp.tor || 'Actif');
    txtPiluleHaut = 'Tor · ' + (dernieresInfosIp.tor || 'Actif');
  } else if (modeEffectif === 'cg') {
    ipAffichee = dernieresInfosIp.cg || ipAffichee;
    modeLabel = 'Browser encapsulé via CyberGhost (' + (dernieresInfosIp.cgPays || 'VPN') + ')';
    txtPiluleBrowser = 'CG · ' + (dernieresInfosIp.cg || dernieresInfosIp.cgPays || 'Actif');
    txtPiluleHaut = 'CG · ' + (dernieresInfosIp.cg || dernieresInfosIp.cgPays || 'VPN');
  }

  if (elVal) elVal.textContent = ipAffichee || 'IP locale indisponible';
  if (elMode) elMode.textContent = modeLabel;
  if (elBadge) {
    elBadge.textContent = modeEffectif === 'direct' ? 'LOCAL' : modeEffectif.toUpperCase();
    elBadge.className = 'badge-etat-ip badge-ip-' + modeEffectif;
  }
  if (btnDirect) btnDirect.hidden = (modeEffectif === 'direct');

  const classePastille = 'pastille-point-ip ' + (modeEffectif === 'direct' ? '' : modeEffectif);
  if (ptHaut) { ptHaut.className = classePastille; ptHaut.title = modeLabel + (ipAffichee ? ' : ' + ipAffichee : ''); }
  if (ptBrowser) { ptBrowser.className = classePastille; ptBrowser.title = modeLabel + (ipAffichee ? ' : ' + ipAffichee : ''); }
  if (txtBtnBrowser) txtBtnBrowser.textContent = txtPiluleBrowser;
  if (txtHaut) txtHaut.textContent = txtPiluleHaut;
  if (btnBrowser) {
    btnBrowser.classList.toggle('wg-actif', modeEffectif === 'wg');
    btnBrowser.classList.toggle('tor-actif', modeEffectif === 'tor');
    btnBrowser.classList.toggle('cg-actif', modeEffectif === 'cg');
  }
}

async function appliquerModeReseauBrowser(nouveauMode, rechargerOngletActif = true) {
  browserModeReseau = nouveauMode || 'direct';
  majAffichageIpBrowser();
  if (!rechargerOngletActif) return;
  const courant = browserOnglets.find(function (t) { return t.id === browserOngletActifId; });
  if (!courant || !courant.iframe) return;
  const urlReelle = extraireUrlReelleBrowser(courant.urlReelle || courant.url);
  if (!urlReelle) return;
  const jSession = browserModeReseau === 'direct' ? '' : await jetonService(true);
  const srcCible = construireUrlBrowserSelonMode(urlReelle, browserModeReseau, jSession);
  if (browserModeReseau === 'direct') {
    await preparerCookiesPourIframe(urlReelle);
  }
  courant.urlReelle = urlReelle;
  courant.url = srcCible;
  courant.modeReseau = browserModeReseau;
  courant.iframe.src = srcCible;
  rendreBarreOngletsBrowser();
}

async function activerRegleEncapsulationBrowser() {
  try {
    if (typeof chrome === 'undefined' || !chrome.declarativeNetRequest || !chrome.runtime || !chrome.runtime.id) return;
    const headersARetirer = [
      { header: 'x-frame-options', operation: 'remove' },
      { header: 'content-security-policy', operation: 'remove' },
      { header: 'content-security-policy-report-only', operation: 'remove' },
      { header: 'frame-options', operation: 'remove' },
      { header: 'cross-origin-opener-policy', operation: 'remove' },
      { header: 'cross-origin-embedder-policy', operation: 'remove' },
      { header: 'cross-origin-resource-policy', operation: 'remove' }
    ];

    // 1. Règles dynamiques : déblocage iframe pour l'extension Accueil + Google Mode IA + YouTube / Rakuten / Pluto
    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: [99001, 99002, 99003, 99004, 99005, 99006, 99007, 99008, 99009, 99010],
      addRules: [
        {
          id: 99001,
          priority: 10,
          action: { type: 'modifyHeaders', responseHeaders: headersARetirer },
          condition: {
            initiatorDomains: [chrome.runtime.id],
            resourceTypes: ['sub_frame']
          }
        },
        {
          id: 99002,
          priority: 25,
          action: { type: 'modifyHeaders', responseHeaders: headersARetirer },
          condition: {
            urlFilter: '||google.com/',
            resourceTypes: ['sub_frame']
          }
        },
        {
          id: 99003,
          priority: 30,
          action: { type: 'modifyHeaders', responseHeaders: headersARetirer },
          condition: {
            urlFilter: '||youtube.com/',
            resourceTypes: ['sub_frame']
          }
        },
        {
          id: 99004,
          priority: 30,
          action: { type: 'modifyHeaders', responseHeaders: headersARetirer },
          condition: {
            urlFilter: '||rakuten.tv/',
            resourceTypes: ['sub_frame']
          }
        },
        {
          id: 99005,
          priority: 30,
          action: { type: 'modifyHeaders', responseHeaders: headersARetirer },
          condition: {
            urlFilter: '||pluto.tv/',
            resourceTypes: ['sub_frame']
          }
        },
        {
          id: 99006,
          priority: 30,
          action: { type: 'modifyHeaders', responseHeaders: headersARetirer },
          condition: {
            urlFilter: '||ligue1.com/',
            resourceTypes: ['sub_frame']
          }
        },
        {
          id: 99007,
          priority: 30,
          action: { type: 'modifyHeaders', responseHeaders: headersARetirer },
          condition: {
            urlFilter: '||dicelaboratory.com/',
            resourceTypes: ['sub_frame']
          }
        },
        {
          id: 99008,
          priority: 30,
          action: { type: 'modifyHeaders', responseHeaders: headersARetirer },
          condition: {
            urlFilter: '||molotov.tv/',
            resourceTypes: ['sub_frame']
          }
        },
        {
          id: 99009,
          priority: 30,
          action: { type: 'modifyHeaders', responseHeaders: headersARetirer },
          condition: {
            urlFilter: '||plex.tv/',
            resourceTypes: ['sub_frame']
          }
        },
        {
          id: 99010,
          priority: 30,
          action: { type: 'modifyHeaders', responseHeaders: headersARetirer },
          condition: {
            urlFilter: '||onvesper.com/',
            resourceTypes: ['sub_frame', 'xmlhttprequest']
          }
        }
      ]
    });

    // 2. Règle de session ciblée sur CET onglet Accueil uniquement (attendue avant de charger l'iframe !)
    if (chrome.tabs && chrome.tabs.getCurrent && chrome.declarativeNetRequest.updateSessionRules) {
      await new Promise(function (resolve) {
        chrome.tabs.getCurrent(async function (tab) {
          try {
            if (tab && typeof tab.id === 'number') {
              const ruleId = 99100 + (tab.id % 800);
              await chrome.declarativeNetRequest.updateSessionRules({
                removeRuleIds: [ruleId],
                addRules: [{
                  id: ruleId,
                  priority: 20,
                  action: { type: 'modifyHeaders', responseHeaders: headersARetirer },
                  condition: {
                    tabIds: [tab.id],
                    resourceTypes: ['sub_frame']
                  }
                }]
              });
            }
          } catch (_) {}
          resolve();
        });
      });
    }
  } catch (e) {
    console.debug('DNR Browser info :', e);
  }
}

function normaliserUrlBrowser(saisie) {
  const txt = String(saisie || '').trim();
  if (!txt) return '';
  if (/^https?:\/\//i.test(txt)) return txt;
  if (/^(localhost|\d{1,3}(\.\d{1,3}){3})(:\d+)?(\/.*)?$/i.test(txt)) return 'http://' + txt;
  if (/^[^\s]+\.[^\s]{2,}$/i.test(txt)) return 'https://' + txt;
  return 'https://www.qwant.com/?q=' + encodeURIComponent(txt);
}

function titreCourtUrlBrowser(url, titreCustom) {
  if (titreCustom && String(titreCustom).trim()) return String(titreCustom).trim();
  try {
    const u = new URL(url);
    return u.hostname.replace(/^www\./, '') + (u.port ? ':' + u.port : '');
  } catch (_) {
    return url.slice(0, 24);
  }
}

function rendreBarreOngletsBrowser() {
  const barre = $('browser-onglets');
  const zone = $('browser-frames-zone');
  const vide = $('browser-vide');
  const inp = $('browser-url-input');
  const lienExt = $('btn-browser-externe');
  if (!barre || !zone) return;

  barre.textContent = '';
  if (vide) vide.hidden = browserOnglets.length > 0;

  browserOnglets.forEach(function (tab) {
    const actif = tab.id === browserOngletActifId;
    if (tab.iframe) tab.iframe.hidden = !actif;

    const btn = document.createElement('div');
    btn.className = 'browser-tab' + (actif ? ' actif' : '');
    btn.title = tab.urlReelle || extraireUrlReelleBrowser(tab.url);

    const spanT = document.createElement('span');
    spanT.className = 'browser-tab-titre';
    spanT.textContent = tab.titre;

    const btnX = document.createElement('button');
    btnX.type = 'button';
    btnX.className = 'browser-tab-fermer';
    btnX.textContent = '×';
    btnX.title = 'Fermer cet onglet';
    btnX.addEventListener('click', function (ev) {
      ev.stopPropagation();
      fermerOngletBrowser(tab.id);
    });

    btn.addEventListener('click', function () {
      activerOngletBrowser(tab.id);
    });

    btn.append(spanT, btnX);
    barre.appendChild(btn);
  });

  const courant = browserOnglets.find(function (t) { return t.id === browserOngletActifId; });
  const btn1pLogin = $('btn-browser-1p-login');
  if (courant) {
    const urlAffichee = courant.urlReelle || extraireUrlReelleBrowser(courant.url);
    if (inp) inp.value = urlAffichee;
    if (lienExt) lienExt.href = urlAffichee;
    if (btn1pLogin) btn1pLogin.hidden = !/1password\.(com|eu|ca)/i.test(urlAffichee || '');
  } else {
    if (inp) inp.value = '';
    if (lienExt) lienExt.href = 'about:blank';
    if (btn1pLogin) btn1pLogin.hidden = true;
  }
  majBoutonsNavHistorique();
}

function majBoutonsNavHistorique() {
  const courant = browserOnglets.find(function (t) { return t.id === browserOngletActifId; });
  const btnPrec = $('btn-browser-precedent');
  const btnSuiv = $('btn-browser-suivant');
  if (!btnPrec || !btnSuiv) return;
  if (!courant || !courant.historique || !courant.historique.length) {
    btnPrec.disabled = true;
    btnSuiv.disabled = true;
    return;
  }
  const idx = typeof courant.indexHistorique === 'number' ? courant.indexHistorique : 0;
  btnPrec.disabled = (idx <= 0);
  btnSuiv.disabled = (idx >= (courant.historique.length - 1));
}

function activerOngletBrowser(id) {
  browserOngletActifId = id;
  rendreBarreOngletsBrowser();
}

function fermerOngletBrowser(id) {
  const idx = browserOnglets.findIndex(function (t) { return t.id === id; });
  if (idx === -1) return;
  const tab = browserOnglets[idx];
  if (tab.iframe && tab.iframe.parentElement) tab.iframe.remove();
  browserOnglets.splice(idx, 1);
  if (browserOngletActifId === id) {
    const suivant = browserOnglets[idx] || browserOnglets[idx - 1] || null;
    browserOngletActifId = suivant ? suivant.id : null;
  }
  rendreBarreOngletsBrowser();
}

async function preparerCookiesPourIframe(url) {
  try {
    if (typeof chrome === 'undefined' || !chrome.cookies || !/^https:\/\//i.test(url || '')) return;
    const u = new URL(url);
    const host = (u.hostname || '').toLowerCase();
    if (!host || /^(localhost|127\.|192\.168\.|10\.)/.test(host)) return;
    const parts = host.split('.');
    const baseDomain = parts.length >= 2 ? parts.slice(-2).join('.') : host;
    const domainesCibles = [baseDomain];
    if (host.includes('tv.free.fr') || baseDomain === 'free.fr') {
      domainesCibles.push('oqee.net', 'tv.free.fr');
    } else if (baseDomain === 'canalplus.com' || baseDomain === 'canal-plus.com') {
      domainesCibles.push('canal-plus.com', 'canalplus.com');
    } else if (baseDomain === 'ligue1.com') {
      domainesCibles.push('plus.ligue1.com', 'onvesper.com', 'dicelaboratory.com');
    } else if (baseDomain === 'molotov.tv') {
      domainesCibles.push('app.molotov.tv', 'fubo.tv');
    } else if (baseDomain.startsWith('1password.')) {
      domainesCibles.push('1password.com', '1password.eu');
    }
    const uniques = Array.from(new Set(domainesCibles));
    const promesses = [];
    for (let d = 0; d < uniques.length; d++) {
      const dom = uniques[d];
      const tous = await chrome.cookies.getAll({ domain: dom }).catch(function () { return []; });
      for (let i = 0; i < tous.length; i++) {
        const c = tous[i];
        if (!c || !c.name || c.sameSite === 'no_restriction') continue;
        const cDom = (c.domain || '').replace(/^\./, '').toLowerCase();
        if (!cDom.endsWith(dom)) continue;
        const details = {
          url: 'https://' + cDom + (c.path || '/'),
          name: c.name,
          value: c.value,
          path: c.path || '/',
          secure: true,
          httpOnly: Boolean(c.httpOnly),
          sameSite: 'no_restriction',
          storeId: c.storeId
        };
        if (!c.hostOnly) details.domain = c.domain;
        if (typeof c.expirationDate === 'number') details.expirationDate = c.expirationDate;
        promesses.push(chrome.cookies.set(details).catch(function () {}));
      }
    }
    if (promesses.length) await Promise.all(promesses);
  } catch (e) {
    console.debug('preparerCookiesPourIframe info :', e);
  }
}
window.preparerCookiesPourIframe = preparerCookiesPourIframe;

async function declencherAutoLogin1PasswordDansIframe(url, forcer) {
  if (!/1password\.(com|eu|ca)/i.test(url || '')) return;
  const btn = $('btn-browser-1p-login');
  if (btn) {
    btn.disabled = true;
    btn.textContent = '⏳ Connexion…';
  }
  try {
    const rep = await appelService('POST', '/scripts/1password/autologin-iframe', {
      url: url || '',
      forcer: Boolean(forcer)
    });
    if (btn) {
      if (rep && rep.connecte) {
        btn.textContent = '✓ Connecté 1P';
      } else if (rep && rep.soumis) {
        btn.textContent = '✓ Validé 1P';
      } else {
        btn.textContent = '🔑 Auto-login';
      }
    }
  } catch (_) {
    if (btn) btn.textContent = '🔑 Auto-login';
  } finally {
    if (btn) {
      btn.disabled = false;
      setTimeout(function () {
        if ($('btn-browser-1p-login') && !$('btn-browser-1p-login').disabled) {
          $('btn-browser-1p-login').textContent = '🔑 Auto-login';
        }
      }, 4000);
    }
  }
}

async function ouvrirDansBrowserTor(urlBrute, titreCustom) {
  const url = normaliserUrlBrowser(extraireUrlReelleBrowser(urlBrute));
  if (!url) return;
  browserModeReseau = 'tor';
  majAffichageIpBrowser();
  const label = titreCustom || ('🧅 Tor · ' + titreCourtUrlBrowser(url, ''));
  await ouvrirDansBrowser(url, label, false, 'tor');
}

async function ouvrirDansBrowserWireGuard(urlBrute, titreCustom) {
  const url = normaliserUrlBrowser(extraireUrlReelleBrowser(urlBrute));
  if (!url) return;
  browserModeReseau = 'wg';
  majAffichageIpBrowser();
  const label = titreCustom || ('WG · ' + titreCourtUrlBrowser(url, ''));
  await ouvrirDansBrowser(url, label, false, 'wg');
}

async function ouvrirDansBrowserCyberGhost(urlBrute, titreCustom) {
  const url = normaliserUrlBrowser(extraireUrlReelleBrowser(urlBrute));
  if (!url) return;
  browserModeReseau = 'cg';
  majAffichageIpBrowser();
  const label = titreCustom || ('CG · ' + titreCourtUrlBrowser(url, ''));
  await ouvrirDansBrowser(url, label, false, 'cg');
}

async function ouvrirDansBrowser(urlBrute, titreCustom, forcerNouvelOnglet, modeForce) {
  const brut = String(urlBrute || '').trim();
  if (!brut) return;
  let modeDetecte = modeForce || '';
  if (!modeDetecte) {
    if (/\/tor\/naviguer\b/i.test(brut)) modeDetecte = 'tor';
    else if (/\/wireguard\/naviguer\b/i.test(brut)) modeDetecte = 'wg';
    else if (/\/cyberghost\/naviguer\b/i.test(brut)) modeDetecte = 'cg';
  }
  const urlReelle = normaliserUrlBrowser(extraireUrlReelleBrowser(brut));
  if (!urlReelle) return;
  const modeEffectif = modeDetecte || browserModeReseau || 'direct';
  if (modeEffectif === 'direct' && /^https?:\/\/([^/]+\.)?netflix\.com(\/|$)/i.test(urlReelle) && typeof window.ouvrirFenetreDrm === 'function') {
    await window.ouvrirFenetreDrm(urlReelle, { mode: 'fenetre' });
    return;
  }
  // WhatsApp Web bloque les iframes via Sec-Fetch-Dest: iframe (HTTP 400 côté serveur) -> ouvrir dans un onglet dédié compatible
  if (modeEffectif === 'direct' && /^https?:\/\/((web|api)\.)?whatsapp\.com(\/|$)|^https?:\/\/wa\.me(\/|$)/i.test(urlReelle)) {
    const estRacineWa = /^https?:\/\/web\.whatsapp\.com\/?(\?.*)?$/i.test(urlReelle);
    if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.query) {
      try {
        if (estRacineWa) {
          const existants = await chrome.tabs.query({ url: 'https://web.whatsapp.com/*' });
          if (existants && existants.length && typeof existants[0].id === 'number') {
            await chrome.tabs.update(existants[0].id, { active: true });
            return;
          }
        }
        await chrome.tabs.create({ url: urlReelle, active: true });
        return;
      } catch (_) {}
    }
    window.open(urlReelle, '_blank', 'noopener');
    return;
  }
  if (modeDetecte) {
    browserModeReseau = modeDetecte;
    majAffichageIpBrowser();
  }

  vue('browser', document.querySelector('.item[data-vue="browser"]'));

  const jSession = modeEffectif === 'direct' ? '' : await jetonService(true);
  const url = construireUrlBrowserSelonMode(urlReelle, modeEffectif, jSession);
  if (modeEffectif === 'direct') {
    await preparerCookiesPourIframe(urlReelle);
  }

  if (!forcerNouvelOnglet) {
    const existant = browserOnglets.find(function (t) {
      return (t.urlReelle && t.urlReelle === urlReelle) || t.url === url;
    });
    if (existant) {
      existant.urlReelle = urlReelle;
      if (existant.url !== url || existant.modeReseau !== modeEffectif) {
        existant.url = url;
        existant.modeReseau = modeEffectif;
        if (existant.iframe) existant.iframe.src = url;
      }
      activerOngletBrowser(existant.id);
      if (/1password\.(com|eu|ca)/i.test(urlReelle)) {
        declencherAutoLogin1PasswordDansIframe(urlReelle, false);
      }
      return;
    }
  }

  const zone = $('browser-frames-zone');
  if (!zone) return;

  const id = 'br_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
  const iframe = document.createElement('iframe');
  iframe.className = 'browser-frame';
  iframe.src = url;
  iframe.setAttribute('allow', 'autoplay; fullscreen; clipboard-read; clipboard-write; encrypted-media; picture-in-picture; microphone *; camera *; display-capture *; speaker-selection *');
  iframe.setAttribute('referrerpolicy', 'no-referrer-when-downgrade');
  zone.appendChild(iframe);

  if (/1password\.(com|eu|ca)/i.test(urlReelle)) {
    iframe.addEventListener('load', function () {
      setTimeout(function () { declencherAutoLogin1PasswordDansIframe(urlReelle, false); }, 500);
    });
    setTimeout(function () { declencherAutoLogin1PasswordDansIframe(urlReelle, false); }, 1500);
  }

  browserOnglets.push({
    id: id,
    url: url,
    urlReelle: urlReelle,
    modeReseau: modeEffectif,
    titre: titreCourtUrlBrowser(urlReelle, titreCustom),
    iframe: iframe,
    historique: [urlReelle],
    indexHistorique: 0
  });
  browserOngletActifId = id;
  rendreBarreOngletsBrowser();
  majBoutonsNavHistorique();
}

function initialiserVueBrowser() {
  window.ouvrirDansBrowser = ouvrirDansBrowser;
  window.ouvrirDansBrowserTor = ouvrirDansBrowserTor;
  window.ouvrirDansBrowserWireGuard = ouvrirDansBrowserWireGuard;
  window.ouvrirDansBrowserCyberGhost = ouvrirDansBrowserCyberGhost;
  window.appliquerModeReseauBrowser = appliquerModeReseauBrowser;
  window.titreCourtUrlBrowser = titreCourtUrlBrowser;
  activerRegleEncapsulationBrowser();

  if (!window.__nmBrowserUrlMsgLie) {
    window.__nmBrowserUrlMsgLie = true;
    window.addEventListener('message', function (ev) {
      if (!ev || !ev.data || ev.data.type !== 'nm-browser-url' || !ev.data.url) return;
      const onglet = browserOnglets.find(function (t) {
        return t.iframe && t.iframe.contentWindow === ev.source;
      }) || browserOnglets.find(function (t) { return t.id === browserOngletActifId; });
      if (!onglet) return;
      const reelle = extraireUrlReelleBrowser(ev.data.url);
      if (!reelle) return;
      onglet.urlReelle = reelle;
      onglet.titre = titreCourtUrlBrowser(reelle, '');
      if (onglet.id === browserOngletActifId) {
        const inp = $('browser-url-input');
        const lienExt = $('btn-browser-externe');
        if (inp && document.activeElement !== inp) inp.value = reelle;
        if (lienExt) lienExt.href = reelle;
      }
      rendreBarreOngletsBrowser();
    });
  }

  const form = $('form-browser-nav');
  if (form && !form.dataset.lie) {
    form.dataset.lie = '1';
    form.addEventListener('submit', async function (ev) {
      ev.preventDefault();
      const saisie = ($('browser-url-input').value || '').trim();
      const urlReelle = normaliserUrlBrowser(extraireUrlReelleBrowser(saisie));
      if (!urlReelle) return;
      const modeEffectif = browserModeReseau || 'direct';
      const jSession = modeEffectif === 'direct' ? '' : await jetonService(true);
      const srcEffectif = construireUrlBrowserSelonMode(urlReelle, modeEffectif, jSession);
      const courant = browserOnglets.find(function (t) { return t.id === browserOngletActifId; });
      if (courant && courant.iframe) {
        if (modeEffectif === 'direct') await preparerCookiesPourIframe(urlReelle);
        if ((courant.urlReelle || courant.url) !== urlReelle) {
          if (!courant.historique) courant.historique = [courant.urlReelle || courant.url];
          if (typeof courant.indexHistorique !== 'number') courant.indexHistorique = 0;
          if (courant.indexHistorique < courant.historique.length - 1) {
            courant.historique = courant.historique.slice(0, courant.indexHistorique + 1);
          }
          courant.historique.push(urlReelle);
          courant.indexHistorique = courant.historique.length - 1;
        }
        courant.urlReelle = urlReelle;
        courant.url = srcEffectif;
        courant.modeReseau = modeEffectif;
        courant.titre = titreCourtUrlBrowser(urlReelle, '');
        courant.iframe.src = srcEffectif;
        rendreBarreOngletsBrowser();
        majBoutonsNavHistorique();
        if (/1password\.(com|eu|ca)/i.test(urlReelle)) {
          setTimeout(function () { declencherAutoLogin1PasswordDansIframe(urlReelle, false); }, 1000);
        }
      } else {
        ouvrirDansBrowser(urlReelle, '', true, modeEffectif);
      }
    });
  }

  const btn1pBrowser = $('btn-browser-1p-login');
  if (btn1pBrowser && !btn1pBrowser.dataset.lie) {
    btn1pBrowser.dataset.lie = '1';
    btn1pBrowser.addEventListener('click', function () {
      const courant = browserOnglets.find(function (t) { return t.id === browserOngletActifId; });
      const u = (courant && courant.url) || 'https://my.1password.com/';
      declencherAutoLogin1PasswordDansIframe(u, true);
    });
  }

  const btnNew = $('btn-browser-nouvel-onglet');
  if (btnNew && !btnNew.dataset.lie) {
    btnNew.dataset.lie = '1';
    btnNew.addEventListener('click', function () {
      const inp = $('browser-url-input');
      if (inp) {
        inp.value = '';
        inp.focus();
      }
      browserOngletActifId = null;
      rendreBarreOngletsBrowser();
    });
  }

  // Bouton Maison pour revenir sur la page du module précédent
  const btnMaison = $('btn-browser-maison');
  if (btnMaison && !btnMaison.dataset.lie) {
    btnMaison.dataset.lie = '1';
    btnMaison.addEventListener('click', function () {
      revenirModulePrecedant();
    });
  }

  // Bouton Précédent (Retour d'historique)
  const btnPrec = $('btn-browser-precedent');
  if (btnPrec && !btnPrec.dataset.lie) {
    btnPrec.dataset.lie = '1';
    btnPrec.addEventListener('click', async function () {
      const courant = browserOnglets.find(function (t) { return t.id === browserOngletActifId; });
      if (!courant) return;
      try {
        if (courant.iframe && courant.iframe.contentWindow) {
          courant.iframe.contentWindow.history.back();
        }
      } catch (e) {}
      if (courant.historique && courant.indexHistorique > 0) {
        courant.indexHistorique--;
        const prevReelle = extraireUrlReelleBrowser(courant.historique[courant.indexHistorique]);
        const jSession = browserModeReseau === 'direct' ? '' : await jetonService(true);
        const srcEffectif = construireUrlBrowserSelonMode(prevReelle, browserModeReseau, jSession);
        courant.urlReelle = prevReelle;
        courant.url = srcEffectif;
        courant.modeReseau = browserModeReseau;
        if (courant.iframe) courant.iframe.src = srcEffectif;
        const inp = $('browser-url-input');
        if (inp) inp.value = prevReelle;
        courant.titre = titreCourtUrlBrowser(prevReelle, '');
        rendreBarreOngletsBrowser();
      }
      majBoutonsNavHistorique();
    });
  }

  // Bouton Suivant (Avance d'historique)
  const btnSuiv = $('btn-browser-suivant');
  if (btnSuiv && !btnSuiv.dataset.lie) {
    btnSuiv.dataset.lie = '1';
    btnSuiv.addEventListener('click', async function () {
      const courant = browserOnglets.find(function (t) { return t.id === browserOngletActifId; });
      if (!courant) return;
      try {
        if (courant.iframe && courant.iframe.contentWindow) {
          courant.iframe.contentWindow.history.forward();
        }
      } catch (e) {}
      if (courant.historique && courant.indexHistorique < (courant.historique.length - 1)) {
        courant.indexHistorique++;
        const nextReelle = extraireUrlReelleBrowser(courant.historique[courant.indexHistorique]);
        const jSession = browserModeReseau === 'direct' ? '' : await jetonService(true);
        const srcEffectif = construireUrlBrowserSelonMode(nextReelle, browserModeReseau, jSession);
        courant.urlReelle = nextReelle;
        courant.url = srcEffectif;
        courant.modeReseau = browserModeReseau;
        if (courant.iframe) courant.iframe.src = srcEffectif;
        const inp = $('browser-url-input');
        if (inp) inp.value = nextReelle;
        courant.titre = titreCourtUrlBrowser(nextReelle, '');
        rendreBarreOngletsBrowser();
      }
      majBoutonsNavHistorique();
    });
  }

  const btnReload = $('btn-browser-recharger');
  if (btnReload && !btnReload.dataset.lie) {
    btnReload.dataset.lie = '1';
    btnReload.addEventListener('click', async function () {
      const courant = browserOnglets.find(function (t) { return t.id === browserOngletActifId; });
      if (courant && courant.iframe) {
        const urlReelle = extraireUrlReelleBrowser(courant.urlReelle || courant.url);
        const jSession = browserModeReseau === 'direct' ? '' : await jetonService(true);
        const srcEffectif = construireUrlBrowserSelonMode(urlReelle, browserModeReseau, jSession);
        if (browserModeReseau === 'direct') await preparerCookiesPourIframe(urlReelle);
        courant.urlReelle = urlReelle;
        courant.url = srcEffectif;
        courant.modeReseau = browserModeReseau;
        courant.iframe.src = srcEffectif;
        if (/1password\.(com|eu|ca)/i.test(urlReelle)) {
          setTimeout(function () { declencherAutoLogin1PasswordDansIframe(urlReelle, true); }, 1000);
        }
      }
    });
  }

  const btnLarge = $('btn-browser-large');
  if (btnLarge && !btnLarge.dataset.lie) {
    btnLarge.dataset.lie = '1';
    btnLarge.addEventListener('click', function () {
      const de = document.documentElement;
      const estLarge = de.classList.contains('sans-droite');
      de.classList.toggle('sans-droite', !estLarge);
      btnLarge.textContent = estLarge ? '⛶ Large' : '◧ Normal';
    });
  }

  // Initialisation du popover IP, VPN & Tor
  initialiserPopoverIpVpn();

  // Bouton Tor "🌐 Ouvrir ici" dans la vue Navigation Tor
  const btnTorIci = $('vue-tor-btn-ici');
  if (btnTorIci && !btnTorIci.dataset.lie) {
    btnTorIci.dataset.lie = '1';
    btnTorIci.addEventListener('click', function () {
      const inpTor = $('vue-tor-url-nav');
      const u = (inpTor && inpTor.value.trim()) || 'https://check.torproject.org/?lang=fr';
      ouvrirDansBrowserTor(u, '');
    });
  }

  // Délégation globale pour tous les boutons "🌐 Ouvrir ici" et "🧅 Tor ici" de l'application
  if (!document.body.dataset.ouvrirIciLie) {
    document.body.dataset.ouvrirIciLie = '1';
    document.addEventListener('click', function (ev) {
      const btnTor = ev.target && ev.target.closest ? ev.target.closest('[data-ouvrir-tor-ici]') : null;
      if (btnTor) {
        ev.preventDefault();
        const uTor = btnTor.getAttribute('data-ouvrir-tor-ici') || '';
        const tTor = btnTor.getAttribute('data-ouvrir-titre') || '';
        if (uTor) ouvrirDansBrowserTor(uTor, tTor);
        return;
      }
      const btn = ev.target && ev.target.closest ? ev.target.closest('[data-ouvrir-ici], [data-ouvrir-ici-cible]') : null;
      if (!btn) return;
      ev.preventDefault();
      let url = btn.getAttribute('data-ouvrir-ici') || '';
      if (!url) {
        const cibleId = btn.getAttribute('data-ouvrir-ici-cible');
        const lienCible = cibleId ? $(cibleId) : null;
        if (lienCible && lienCible.href) url = lienCible.href;
      }
      const titre = btn.getAttribute('data-ouvrir-titre') || '';
      if (url) ouvrirDansBrowser(url, titre, false);
    });
  }
}

// ==============================================================================
// Popover Flottant IP, VPN WireGuard, CyberGhost & Tunnel Tor (Changer d'IP)
// ==============================================================================
let popoverIpInitialise = false;

async function rafraichirDonneesPopoverIp(forcer) {
  const elVal = $('popover-ip-valeur');
  const torBadge = $('popover-tor-badge');
  const torTxt = $('popover-tor-statut-txt');
  const torSelPays = $('popover-tor-select-pays');
  const wgBadge = $('popover-wg-badge');
  const wgTxt = $('popover-wg-config-txt');
  const wgSel = $('popover-wg-select-profil');
  const btnWgTog = $('btn-popover-wg-toggle');
  const btnWgSup = $('btn-popover-wg-supprimer');
  const cgBadge = $('popover-cg-badge');
  const cgTxt = $('popover-cg-statut-txt');
  const cgSel = $('popover-cg-select-pays');
  const btnCgTog = $('btn-popover-cg-connecter');

  try {
    const [repTor, repTorEtat, repWg, repCg] = await Promise.all([
      appelService('GET', '/tor/ips').catch(() => null),
      appelService('GET', '/tor/etat').catch(() => null),
      appelService('GET', '/wireguard/etat').catch(() => null),
      appelService('GET', '/cyberghost/etat' + (forcer ? '?forcer=1' : '')).catch(() => null)
    ]);

    // 1. WireGuard (uniquement les profils .conf WireGuard)
    if (repWg) {
      const estWgActif = Boolean(repWg.actif || (repWg.etat && repWg.etat.actif));
      dernieresInfosIp.wgActif = estWgActif;
      dernieresInfosIp.wg = repWg.ip_wg || repWg.ip || '';
      dernieresInfosIp.wgPays = repWg.pays_wg || '';

      const listeProfils = Array.isArray(repWg.profils) ? repWg.profils : [];
      const selNom = repWg.profil_selectionne || repWg.profil_actif || repWg.tunnel_nom || (listeProfils[0] && (listeProfils[0].nom || listeProfils[0])) || '';

      if (wgBadge) {
        wgBadge.textContent = estWgActif ? 'Connecté' : (listeProfils.length ? 'Prêt' : 'Sans .conf');
        wgBadge.className = 'tor-ip-badge ' + (estWgActif ? 'badge-ok' : 'badge-gris');
      }
      if (btnWgTog) {
        btnWgTog.textContent = estWgActif ? '■ Couper WireGuard' : '▶ Connecter WireGuard';
        btnWgTog.style.background = '';
        btnWgTog.style.borderColor = '';
      }
      if (wgTxt) {
        wgTxt.textContent = selNom
          ? (selNom + '.conf' + (dernieresInfosIp.wg ? ' · ' + dernieresInfosIp.wg : ''))
          : 'Aucune config .conf importée';
      }
      if (btnWgSup) {
        btnWgSup.disabled = listeProfils.length === 0;
      }
      if (wgSel) {
        wgSel.innerHTML = '';
        if (listeProfils.length > 0) {
          listeProfils.forEach(function (p) {
            const nom = (typeof p === 'string') ? p : (p && p.nom ? p.nom : '');
            if (!nom) return;
            const ep = (typeof p === 'object' && p && p.endpoint) ? ' (' + p.endpoint.split(':')[0] + ')' : '';
            const opt = document.createElement('option');
            opt.value = nom;
            opt.textContent = nom + '.conf' + ep;
            if (nom === selNom) opt.selected = true;
            wgSel.appendChild(opt);
          });
        } else {
          const optVide = document.createElement('option');
          optVide.value = '';
          optVide.textContent = 'Aucune config .conf';
          wgSel.appendChild(optVide);
        }
      }
    }

    // 2. Tor (uniquement PAYS_TOR)
    if (torSelPays) {
      if (torSelPays.options.length === 0) {
        PAYS_TOR.forEach(function (p) {
          const opt = document.createElement('option');
          opt.value = p[0];
          opt.textContent = p[1];
          torSelPays.appendChild(opt);
        });
      }
      if (repTorEtat && repTorEtat.pays && !torSelPays.matches(':focus')) {
        torSelPays.value = repTorEtat.pays;
      }
    }
    if (repTor && repTor.ip_navigateur) {
      dernieresInfosIp.direct = repTor.ip_navigateur;
    }
    if (repTor && repTor.tor_actif) {
      dernieresInfosIp.torActif = true;
      dernieresInfosIp.tor = repTor.ip_tor || '';
      dernieresInfosIp.torPays = repTor.pays_tor || '';
      if (torBadge) {
        torBadge.textContent = 'Tor Actif';
        torBadge.className = 'tor-ip-badge badge-tor';
      }
      if (torTxt) {
        torTxt.textContent = repTor.ip_tor ? ('IP : ' + repTor.ip_tor + (repTor.pays_tor ? ' (' + repTor.pays_tor + ')' : '')) : 'Circuit établi';
      }
    } else {
      dernieresInfosIp.torActif = false;
      dernieresInfosIp.tor = '';
      if (torBadge) {
        torBadge.textContent = 'Inactif';
        torBadge.className = 'tor-ip-badge badge-gris';
      }
      if (torTxt) torTxt.textContent = 'Circuit Tor arrêté';
    }

    // 3. CyberGhost (strictement les 4 pays CyberGhost)
    if (repCg) {
      const estCgActif = Boolean(repCg.connecte || repCg.actif || (repCg.etat && (repCg.etat.connecte || repCg.etat.actif)));
      dernieresInfosIp.cgConnecte = estCgActif;
      dernieresInfosIp.cg = repCg.ip_cg || repCg.ip || '';
      dernieresInfosIp.cgPays = repCg.pays_fr || repCg.pays || '';

      if (cgBadge) {
        cgBadge.textContent = estCgActif ? 'Connecté' : (repCg.installe === false ? 'À installer' : 'Prêt');
        cgBadge.className = 'tor-ip-badge ' + (estCgActif ? 'badge-ok' : 'badge-cg');
      }
      if (btnCgTog) {
        btnCgTog.textContent = estCgActif ? '■ Couper CyberGhost' : '▶ Connecter Pays';
      }
      if (cgTxt) {
        if (estCgActif && dernieresInfosIp.cg) {
          cgTxt.textContent = dernieresInfosIp.cg + ' (' + (repCg.pays_fr || repCg.pays) + ')';
        } else if (estCgActif) {
          cgTxt.textContent = 'Connecté · ' + (repCg.pays_fr || repCg.pays || 'VPN');
        } else {
          cgTxt.textContent = repCg.pays_fr ? 'Pays sélectionné : ' + repCg.pays_fr : 'Sélection de pays CyberGhost';
        }
      }
      if (cgSel && repCg.pays && !cgSel.matches(':focus')) {
        const opt = Array.from(cgSel.options).find(o => o.value.toLowerCase() === String(repCg.pays).toLowerCase());
        if (opt) cgSel.value = opt.value;
      }
    }

    // Ajuster automatiquement le mode Browser si aucun mode manuel choisi ou tunnel coupé
    if (browserModeReseau === 'cg' && !dernieresInfosIp.cgConnecte) browserModeReseau = 'direct';
    if (browserModeReseau === 'wg' && !dernieresInfosIp.wgActif) browserModeReseau = 'direct';
    if (browserModeReseau === 'tor' && !dernieresInfosIp.torActif) browserModeReseau = 'direct';
    majAffichageIpBrowser();

  } catch (err) {
    if (elVal) elVal.textContent = 'IP indisponible';
  }
}

function initialiserPopoverIpVpn() {
  if (popoverIpInitialise) return;
  popoverIpInitialise = true;

  const pop = $('popover-ip-vpn');
  const btnHaut = $('btn-haut-ip-vpn');
  const btnBrowser = $('btn-browser-ip-vpn');
  const btnFermer = $('btn-fermer-popover-ip');
  const btnRafraichir = $('btn-popover-rafraichir-ip');
  const btnDirect = $('btn-popover-mode-direct');
  const wgMsg = $('popover-wg-msg');
  const torTxtEl = $('popover-tor-statut-txt');
  const cgTxtEl = $('popover-cg-statut-txt');

  function majMsgWg(txt, estErr) {
    if (!wgMsg) return;
    wgMsg.style.color = estErr ? '#f87171' : '#d1d5db';
    wgMsg.textContent = txt || '';
  }

  function majMsgStatutEl(el, txt) {
    if (!el) return;
    el.style.color = '#f87171';
    el.textContent = txt || '';
  }

  function togglePopover(ev) {
    if (ev) ev.stopPropagation();
    if (!pop) return;
    const estCache = pop.hidden;
    pop.hidden = !estCache;
    if (!pop.hidden) {
      rafraichirDonneesPopoverIp(true);
    }
  }

  if (btnHaut) btnHaut.addEventListener('click', togglePopover);
  if (btnBrowser) btnBrowser.addEventListener('click', togglePopover);
  if (btnFermer) btnFermer.addEventListener('click', function () { if (pop) pop.hidden = true; });
  if (btnRafraichir) btnRafraichir.addEventListener('click', function () { rafraichirDonneesPopoverIp(true); });
  if (btnDirect) {
    btnDirect.addEventListener('click', async function () {
      await appliquerModeReseauBrowser('direct', true);
      await rafraichirDonneesPopoverIp(false);
    });
  }

  // Fermer si clic à l'extérieur
  document.addEventListener('click', function (ev) {
    if (!pop || pop.hidden) return;
    if (pop.contains(ev.target)) return;
    if (btnHaut && btnHaut.contains(ev.target)) return;
    if (btnBrowser && btnBrowser.contains(ev.target)) return;
    pop.hidden = true;
  });

  // Pays de sortie Tor dédié
  const selTorPays = $('popover-tor-select-pays');
  if (selTorPays) {
    selTorPays.addEventListener('change', async function () {
      try {
        await appelService('POST', '/tor/pays', { pays: selTorPays.value });
        await rafraichirDonneesPopoverIp(false);
      } catch (e) {
        majMsgStatutEl(torTxtEl, 'Erreur pays Tor : ' + (e.message || e));
      }
    });
  }

  // Action 1 : Basculer l'onglet actif sous Tor (sans ouvrir de nouvelle fenêtre)
  const btnTorBascule = $('btn-popover-tor-basculer');
  if (btnTorBascule) {
    btnTorBascule.addEventListener('click', async function () {
      const courant = browserOnglets.find(t => t.id === browserOngletActifId);
      if (pop) pop.hidden = true;
      if (courant) {
        await appliquerModeReseauBrowser('tor', true);
        await rafraichirDonneesPopoverIp(false);
      } else {
        const inp = $('browser-url-input');
        const url = (inp && inp.value.trim()) || 'https://check.torproject.org/?lang=fr';
        await ouvrirDansBrowserTor(url);
        await rafraichirDonneesPopoverIp(false);
      }
    });
  }

  // Action 2 : Nouvelle IP Tor
  const btnTorNouveau = $('btn-popover-tor-ip-nouvelle');
  if (btnTorNouveau) {
    btnTorNouveau.addEventListener('click', async function () {
      btnTorNouveau.disabled = true;
      btnTorNouveau.textContent = '⏳ Renouvellement…';
      try {
        await appelService('POST', '/tor/nouveau-circuit', {});
        await rafraichirDonneesPopoverIp(true);
      } catch (e) {
        majMsgStatutEl(torTxtEl, 'Erreur circuit Tor : ' + (e.message || e));
      } finally {
        btnTorNouveau.disabled = false;
        btnTorNouveau.innerHTML = '<svg class="ic-inline-nb" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>Changer d\'IP Tor';
      }
    });
  }

  // Action 3 : Fenêtre Tor
  const btnTorFen = $('btn-popover-tor-fenetre');
  if (btnTorFen) {
    btnTorFen.addEventListener('click', async function () {
      const inp = $('browser-url-input');
      const courant = browserOnglets.find(t => t.id === browserOngletActifId);
      const u = (courant && (courant.urlReelle || courant.url)) || (inp && inp.value.trim()) || 'https://check.torproject.org/?lang=fr';
      try {
        await appelService('POST', '/tor/fenetre', { url: extraireUrlReelleBrowser(u) });
        if (pop) pop.hidden = true;
      } catch (e) {
        majMsgStatutEl(torTxtEl, 'Erreur fenêtre Tor : ' + (e.message || e));
      }
    });
  }

  // WireGuard : Sélection d'un .conf enregistré
  const selWgProfil = $('popover-wg-select-profil');
  if (selWgProfil) {
    selWgProfil.addEventListener('change', async function () {
      const nom = selWgProfil.value;
      if (!nom) return;
      try {
        await appelService('POST', '/wireguard/selectionner', { nom: nom });
        majMsgWg('Profil actif : ' + nom + '.conf', false);
        await rafraichirDonneesPopoverIp(false);
        await rafraichirModuleWireGuardVueTor();
        if (browserModeReseau === 'wg') await appliquerModeReseauBrowser('wg', true);
      } catch (e) {
        majMsgWg('Erreur sélection : ' + (e.message || e), true);
      }
    });
  }

  // WireGuard : Ajout d'un ou plusieurs .conf
  const inpPopWg = $('input-popover-wg-conf');
  if (inpPopWg) {
    inpPopWg.addEventListener('change', async function (ev) {
      const fichiers = Array.from(ev.target.files || []);
      if (!fichiers.length) return;
      majMsgWg('Ajout en cours (' + fichiers.length + ')…', false);
      try {
        let dernier = null;
        for (let i = 0; i < fichiers.length; i++) {
          const contenu = await fichiers[i].text();
          dernier = await appelService('POST', '/wireguard/importer', { contenu: contenu, nom: fichiers[i].name });
        }
        majMsgWg('✓ ' + ((dernier && dernier.profil_selectionne) || fichiers[0].name) + '.conf enregistrée', false);
        await rafraichirDonneesPopoverIp(false);
        await rafraichirModuleWireGuardVueTor();
      } catch (e) {
        majMsgWg('Erreur ajout : ' + (e.message || e), true);
      }
      inpPopWg.value = '';
    });
  }

  // WireGuard : Suppression d'un .conf enregistré
  const btnWgSup = $('btn-popover-wg-supprimer');
  if (btnWgSup) {
    btnWgSup.addEventListener('click', async function () {
      const nom = ($('popover-wg-select-profil') && $('popover-wg-select-profil').value) || '';
      if (!nom) return;
      btnWgSup.disabled = true;
      try {
        await appelService('POST', '/wireguard/supprimer', { nom: nom });
        if (browserModeReseau === 'wg') {
          await appliquerModeReseauBrowser('direct', true);
        }
        majMsgWg('✓ ' + nom + '.conf supprimée', false);
        await rafraichirDonneesPopoverIp(false);
        await rafraichirModuleWireGuardVueTor();
      } catch (e) {
        majMsgWg('Erreur suppression : ' + (e.message || e), true);
      } finally {
        btnWgSup.disabled = false;
      }
    });
  }

  // Action 4 : Connecter / Couper WireGuard (corrige { nom } et bascule le Browser si connecté)
  const btnWgToggle = $('btn-popover-wg-toggle');
  if (btnWgToggle) {
    btnWgToggle.addEventListener('click', async function () {
      btnWgToggle.disabled = true;
      try {
        const repWg = await appelService('GET', '/wireguard/etat');
        const estActif = Boolean(repWg && (repWg.actif || (repWg.etat && repWg.etat.actif)));
        const selProf = $('popover-wg-select-profil');
        const nom = (selProf && selProf.value) || '';
        if (estActif) {
          await appelService('POST', '/wireguard/deconnecter', { nom: nom });
          if (browserModeReseau === 'wg') await appliquerModeReseauBrowser('direct', true);
          majMsgWg('Tunnel WireGuard coupé', false);
        } else {
          if (!nom) {
            if ($('input-popover-wg-conf')) $('input-popover-wg-conf').click();
            return;
          }
          const res = await appelService('POST', '/wireguard/connecter', { nom: nom });
          if (res && res.erreur && !res.actif) {
            majMsgWg(res.erreur, true);
          } else {
            majMsgWg('✓ Connecté (' + nom + '.conf)', false);
            await rafraichirDonneesPopoverIp(false);
            await appliquerModeReseauBrowser('wg', true);
          }
        }
        await rafraichirDonneesPopoverIp(false);
        await rafraichirModuleWireGuardVueTor();
      } catch (e) {
        majMsgWg('Erreur WireGuard : ' + (e.message || e), true);
      } finally {
        btnWgToggle.disabled = false;
      }
    });
  }

  // Action 5 : Basculer l'onglet actif sous WireGuard (sans ouvrir de nouvelle fenêtre)
  const btnWgBascule = $('btn-popover-wg-basculer');
  if (btnWgBascule) {
    btnWgBascule.addEventListener('click', async function () {
      btnWgBascule.disabled = true;
      try {
        const repWg = await appelService('GET', '/wireguard/etat');
        const selProf = $('popover-wg-select-profil');
        const nom = (selProf && selProf.value) || '';
        if (!(repWg && repWg.actif)) {
          if (!nom) {
            majMsgWg('Ajoute d’abord un fichier .conf WireGuard', true);
            return;
          }
          const c = await appelService('POST', '/wireguard/connecter', { nom: nom });
          if (!c || !c.actif) {
            majMsgWg((c && c.erreur) || 'Tunnel WireGuard indisponible', true);
            return;
          }
        }
        const courant = browserOnglets.find(t => t.id === browserOngletActifId);
        if (pop) pop.hidden = true;
        if (courant) {
          await appliquerModeReseauBrowser('wg', true);
        } else {
          const inp = $('browser-url-input');
          const url = (inp && inp.value.trim()) || 'https://www.mon-ip.com';
          await ouvrirDansBrowserWireGuard(url);
        }
        await rafraichirDonneesPopoverIp(false);
      } finally {
        btnWgBascule.disabled = false;
      }
    });
  }

  // Action 6 : Fenêtre WireGuard
  const btnWgFen = $('btn-popover-wg-fenetre');
  if (btnWgFen) {
    btnWgFen.addEventListener('click', async function () {
      const selProf = $('popover-wg-select-profil');
      const nom = (selProf && selProf.value) || '';
      const inp = $('browser-url-input');
      const courant = browserOnglets.find(t => t.id === browserOngletActifId);
      const u = (courant && (courant.urlReelle || courant.url)) || (inp && inp.value.trim()) || 'https://www.mon-ip.com';
      try {
        await appelService('POST', '/wireguard/fenetre', { url: extraireUrlReelleBrowser(u), nom: nom });
        if (pop) pop.hidden = true;
      } catch (e) {
        majMsgWg('Erreur fenêtre WireGuard : ' + (e.message || e), true);
      }
    });
  }

  // Action 7 : Connecter / Couper CyberGhost Pays (en arrière-plan, applique sur le Browser encapsulé sans ouvrir de fenêtre)
  const btnCgConnecter = $('btn-popover-cg-connecter');
  if (btnCgConnecter) {
    btnCgConnecter.addEventListener('click', async function () {
      btnCgConnecter.disabled = true;
      btnCgConnecter.textContent = '⏳ Connexion…';
      try {
        const selPays = $('popover-cg-select-pays');
        const pays = (selPays && selPays.value) || 'Germany';
        const repCg = await appelService('GET', '/cyberghost/etat');
        const estConnecte = Boolean(repCg && (repCg.connecte || repCg.actif || (repCg.etat && repCg.etat.connecte)));
        const memePays = estConnecte && repCg.pays && repCg.pays.toLowerCase() === pays.toLowerCase();
        if (memePays) {
          await appelService('POST', '/cyberghost/deconnecter', {});
          if (browserModeReseau === 'cg') await appliquerModeReseauBrowser('direct', true);
          await rafraichirDonneesPopoverIp(true);
        } else {
          const r = await appelService('POST', '/cyberghost/connecter', { pays: pays });
          if (r && r.ok === false) {
            majMsgStatutEl(cgTxtEl, r.erreur || 'Connexion CyberGhost indisponible');
          } else {
            await rafraichirDonneesPopoverIp(true);
            await appliquerModeReseauBrowser('cg', true);
          }
        }
        await rafraichirModuleCyberGhostVueTor(false);
      } catch (e) {
        majMsgStatutEl(cgTxtEl, 'Erreur CyberGhost : ' + (e.message || e));
      } finally {
        btnCgConnecter.disabled = false;
        rafraichirDonneesPopoverIp(false);
      }
    });
  }

  const selCgPop = $('popover-cg-select-pays');
  if (selCgPop) {
    selCgPop.addEventListener('change', async function () {
      if (dernieresInfosIp.cgConnecte) {
        const btn = $('btn-popover-cg-connecter');
        if (btn) btn.disabled = true;
        try {
          await appelService('POST', '/cyberghost/connecter', { pays: selCgPop.value });
          await rafraichirDonneesPopoverIp(true);
          if (browserModeReseau === 'cg') await appliquerModeReseauBrowser('cg', true);
        } finally {
          if (btn) btn.disabled = false;
        }
      }
    });
  }

  // Action 8 : Fenêtre CyberGhost dédiée (ouverture manuelle explicite)
  const btnCgFen = $('btn-popover-cg-fenetre');
  if (btnCgFen) {
    btnCgFen.addEventListener('click', async function () {
      const selPays = $('popover-cg-select-pays');
      const pays = (selPays && selPays.value) || 'Germany';
      const inp = $('browser-url-input');
      const courant = browserOnglets.find(t => t.id === browserOngletActifId);
      const u = (courant && (courant.urlReelle || courant.url)) || (inp && inp.value.trim()) || 'https://www.my-ip-finder.fr/';
      try {
        await appelService('POST', '/cyberghost/fenetre', { url: extraireUrlReelleBrowser(u), pays: pays });
        if (pop) pop.hidden = true;
      } catch (e) {
        majMsgStatutEl(cgTxtEl, 'Erreur fenêtre CyberGhost : ' + (e.message || e));
      }
    });
  }

  // Action 9 : Ouvrir la gestion complète Tor & VPN
  const btnGestion = $('btn-popover-ouvrir-gestion-complete');
  if (btnGestion) {
    btnGestion.addEventListener('click', function () {
      if (pop) pop.hidden = true;
      const elMenu = document.querySelector('.item[data-vue="tor"]');
      vue('tor', elMenu);
    });
  }

  // Détection initiale en arrière-plan
  rafraichirDonneesPopoverIp(false);
}
window.initialiserPopoverIpVpn = initialiserPopoverIpVpn;

// ==============================================================================
// Zone du haut modifiable (Réduite / Dépliée)
// ==============================================================================
function initialiserZoneHautReductible() {
  const btnReduire = $('btn-reduire-zone-haut');
  const icReduire = $('reduire-ic');
  const centre = $('centre');
  if (!btnReduire || !centre) return;

  function appliquerEtat(reduit) {
    centre.classList.toggle('zone-haut-reduite', reduit);
    if (icReduire) icReduire.textContent = reduit ? '▼' : '▲';
    btnReduire.title = reduit
      ? 'Agrandir la zone du haut (restaurer la hauteur normale et les pastilles)'
      : 'Réduire la zone du haut (gagner de l\'espace écran)';
  }

  const etatEnregistre = localStorage.getItem('zone_haut_reduite') === '1';
  if (etatEnregistre) appliquerEtat(true);

  if (!btnReduire.dataset.lie) {
    btnReduire.dataset.lie = '1';
    btnReduire.addEventListener('click', function () {
      const estReduit = centre.classList.contains('zone-haut-reduite');
      const nouvEtat = !estReduit;
      appliquerEtat(nouvEtat);
      if (nouvEtat) {
        localStorage.setItem('zone_haut_reduite', '1');
      } else {
        localStorage.removeItem('zone_haut_reduite');
      }
    });
  }
}
window.initialiserZoneHautReductible = initialiserZoneHautReductible;

// ==============================================================================
// Module Audio Tutoriel (Style N&B + Lecteur vocal configuré)
// ==============================================================================
let syntheseTutoEnCours = false;
let audioTutoEl = null;
let audioTutoCacheMem = null;
let reqTutoSeq = 0;

function initialiserTutoAudioZoneHaut() {
  const btnHp = $('btn-audio-tuto');
  const icHp = $('hp-ic');
  const toastAudio = $('toast-tuto-audio');
  const toastTxt = $('toast-tuto-audio-texte');
  const btnStop = $('btn-toast-tuto-stop');
  if (!btnHp) return;

  const VOIX_TUTO_XAI = NM_PERSO.xai_voix_tuto || NM_PERSO.xai_voix_fr || 'auto';
  const LIB_VOIX_TUTO = (VOIX_TUTO_XAI && VOIX_TUTO_XAI !== 'auto') ? VOIX_TUTO_XAI : 'voix configurée';
  const TEXTE_TUTO_HAUT = "Bienvenue sur votre zone de navigation haute. Les onglets vous permettent d'accéder rapidement à vos flux : Pour moi, Maison, Actualités, navigation Tor sécurisée et Journaux de logs. Utilisez le bouton avec la flèche pour réduire ou déplier cette zone haute afin de gagner un maximum d'espace à l'écran. À droite, accédez à votre profil personnalisé et au menu de changement d'adresse IP avec le VPN WireGuard, CyberGhost et le Tunnel Tor. Pour couper ou désactiver cette fonction de tutoriel vocal à tout moment, cliquez simplement sur ce petit haut-parleur.";
  const CACHE_NAME = 'nm-tuto-audio-xai-v1';
  const CACHE_KEY_URL = 'https://local.navigateur/tuto-zone-haut?voix=' + encodeURIComponent(VOIX_TUTO_XAI) + '&len=' + TEXTE_TUTO_HAUT.length;

  const SVG_HP_ACTIF = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';
  const SVG_HP_COUPE = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>';

  function majAffichageHp(actif) {
    btnHp.classList.toggle('actif', actif);
    btnHp.classList.toggle('coupe', !actif);
    document.documentElement.classList.toggle('tuto-audio-masque', !actif);
    if (icHp) icHp.innerHTML = actif ? SVG_HP_ACTIF : SVG_HP_COUPE;
    btnHp.title = actif
      ? ('Tutoriel audio actif · ' + LIB_VOIX_TUTO + ' (Cliquez sur le petit HP pour couper ou désactiver)')
      : ('Tutoriel audio désactivé (Cliquez sur le petit HP pour réactiver et écouter)');
  }

  // Vérifier si l'utilisateur l'a désactivé
  const estDesactive = localStorage.getItem('tuto_audio_desactive') === '1';
  majAffichageHp(!estDesactive);

  function arreterAudio() {
    reqTutoSeq++;
    if (typeof window.arreterTutorielAudio === 'function') {
      try { window.arreterTutorielAudio(); } catch (_) {}
    }
    if (audioTutoEl) {
      try {
        audioTutoEl.onended = null;
        audioTutoEl.onerror = null;
        audioTutoEl.pause();
        audioTutoEl.src = '';
      } catch (_) {}
      audioTutoEl = null;
    }
    if (typeof window.speechSynthesis !== 'undefined') {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
    syntheseTutoEnCours = false;
    btnHp.classList.remove('en-lecture');
    if (toastAudio) toastAudio.hidden = true;
  }

  async function lireAudioCache() {
    if (audioTutoCacheMem) return audioTutoCacheMem;
    if (typeof caches === 'undefined') return '';
    try {
      const cache = await caches.open(CACHE_NAME);
      const rep = await cache.match(CACHE_KEY_URL);
      if (rep) {
        const dataUrl = await rep.text();
        if (dataUrl && dataUrl.startsWith('data:audio')) {
          audioTutoCacheMem = dataUrl;
          return dataUrl;
        }
      }
    } catch (_) {}
    return '';
  }

  async function sauverAudioCache(dataUrl) {
    audioTutoCacheMem = dataUrl;
    if (typeof caches === 'undefined') return;
    try {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(CACHE_KEY_URL, new Response(dataUrl, {
        headers: { 'Content-Type': 'text/plain; charset=utf-8' }
      }));
    } catch (_) {}
  }

  function lireDataUrl(dataUrl, reqId) {
    if (reqId !== reqTutoSeq || !syntheseTutoEnCours) return;
    const el = new Audio(dataUrl);
    audioTutoEl = el;
    if (toastTxt) toastTxt.textContent = 'Explication vocale de la zone du haut (' + LIB_VOIX_TUTO + ')…';
    el.onended = function () {
      if (audioTutoEl === el) arreterAudio();
    };
    el.onerror = function () {
      if (audioTutoEl === el) arreterAudio();
    };
    el.play().catch(function () {
      if (audioTutoEl === el) arreterAudio();
    });
  }

  function lancerRepliNavigateur(reqId) {
    if (reqId !== reqTutoSeq || !syntheseTutoEnCours) return;
    if (typeof window.speechSynthesis === 'undefined') {
      arreterAudio();
      return;
    }
    const u = new SpeechSynthesisUtterance(TEXTE_TUTO_HAUT);
    u.lang = 'fr-FR';
    u.rate = 1.05;
    u.pitch = 1.0;

    const voixList = window.speechSynthesis.getVoices();
    const voixFr = voixList.find(v => v.lang === 'fr-FR' || v.lang.startsWith('fr'));
    if (voixFr) u.voice = voixFr;

    u.onstart = function () {
      if (toastAudio && syntheseTutoEnCours) {
        toastAudio.hidden = false;
        if (toastTxt) toastTxt.textContent = 'Explication vocale de la zone du haut (voix de secours)…';
      }
    };
    u.onend = function () {
      if (reqId === reqTutoSeq) arreterAudio();
    };
    u.onerror = function () {
      if (reqId === reqTutoSeq) arreterAudio();
    };
    window.speechSynthesis.speak(u);
  }

  async function lancerAudio() {
    if (typeof window.lancerTutoVueActive === 'function') {
      return window.lancerTutoVueActive();
    }
    arreterAudio();
    const reqId = ++reqTutoSeq;
    syntheseTutoEnCours = true;
    btnHp.classList.add('en-lecture');
    if (toastAudio) toastAudio.hidden = false;

    const cacheData = await lireAudioCache();
    if (reqId !== reqTutoSeq || !syntheseTutoEnCours) return;
    if (cacheData) {
      lireDataUrl(cacheData, reqId);
      return;
    }

    if (toastTxt) toastTxt.textContent = 'Génération vocale (' + LIB_VOIX_TUTO + ')…';
    try {
      const rep = await appelService('POST', '/voix/xai/lire', {
        texte: TEXTE_TUTO_HAUT,
        voix: VOIX_TUTO_XAI
      });
      if (reqId !== reqTutoSeq || !syntheseTutoEnCours) return;
      if (rep && rep.ok && rep.audio_b64) {
        const mime = rep.mime || 'audio/mpeg';
        const dataUrl = 'data:' + mime + ';base64,' + rep.audio_b64;
        await sauverAudioCache(dataUrl);
        lireDataUrl(dataUrl, reqId);
        return;
      }
    } catch (_) {}

    // Repli automatique vers la synthèse locale uniquement si xAI Studio est indisponible
    lancerRepliNavigateur(reqId);
  }

  if (!btnHp.dataset.lie) {
    btnHp.dataset.lie = '1';
    btnHp.addEventListener('click', function () {
      if (syntheseTutoEnCours || btnHp.classList.contains('en-lecture')) {
        arreterAudio();
        majAffichageHp(false);
        localStorage.setItem('tuto_audio_desactive', '1');
        return;
      }

      const estActif = btnHp.classList.contains('actif');
      if (estActif) {
        arreterAudio();
        majAffichageHp(false);
        localStorage.setItem('tuto_audio_desactive', '1');
      } else {
        majAffichageHp(true);
        localStorage.removeItem('tuto_audio_desactive');
        lancerAudio();
      }
    });
  }

  if (btnStop && !btnStop.dataset.lie) {
    btnStop.dataset.lie = '1';
    btnStop.addEventListener('click', function () {
      arreterAudio();
    });
  }
}
window.initialiserTutoAudioZoneHaut = initialiserTutoAudioZoneHaut;

// ==============================================================================
// Gestion de l'Avatar & Profil (Haut à droite + Dans le rectangle)
// ==============================================================================
function initialiserPersonnalisationAvatar() {
  const elProfilHaut = $('profil-haut');
  const modaleOverlay = $('modale-avatar-overlay');
  const btnFermer = $('btn-fermer-modale-avatar');
  const btnAnnuler = $('avatar-btn-annuler');
  const btnEnregistrer = $('avatar-btn-enregistrer');
  const btnRedemarrer = $('avatar-btn-redemarrer');
  const dropZone = $('avatar-drop-zone');
  const inputFile = $('avatar-input-file');
  const inputNom = $('avatar-input-nom');
  const canvasCrop = $('avatar-canvas-crop');
  const imgToolbar = $('img-apercu-toolbar');
  const imgRectangle = $('img-apercu-rectangle');
  const nomRectangle = $('apercu-menu-nom');
  const statutMsg = $('avatar-statut-msg');
  const elAvatarHaut = $('avatar');

  // Éléments spécifiques Génération IA Banana
  const inputBananaPrompt = $('avatar-banana-prompt');
  const selectBananaStyle = $('avatar-banana-style');
  const btnGenererBanana = $('btn-generer-avatar-banana');
  const bananaChargement = $('avatar-banana-chargement');
  const bananaChargementTxt = $('avatar-banana-chargement-txt');
  const presetsGrille = $('avatar-presets-grille');

  let imageB64Active = '';

  const PRESETS_ORIGAMI = [
    {
      id: 'panda',
      nom: 'Panda Origami',
      bg: '#b4a7d6',
      svg: '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><circle cx="50" cy="50" r="48" fill="#b4a7d6"/><polygon points="26,22 18,34 32,38" fill="#1e1e24"/><polygon points="74,22 82,34 68,38" fill="#1e1e24"/><polygon points="50,28 30,42 70,42" fill="#ffffff"/><polygon points="30,42 22,62 50,78" fill="#ffffff"/><polygon points="70,42 78,62 50,78" fill="#e2e8f0"/><polygon points="32,48 44,52 38,60" fill="#1e1e24"/><polygon points="68,48 56,52 62,60" fill="#1e1e24"/><polygon points="46,64 54,64 50,70" fill="#1e1e24"/></svg>'
    },
    {
      id: 'renard',
      nom: 'Renard Origami',
      bg: '#fde047',
      svg: '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><circle cx="50" cy="50" r="48" fill="#fde047"/><polygon points="20,24 38,48 18,52" fill="#ea580c"/><polygon points="80,24 62,48 82,52" fill="#c2410c"/><polygon points="50,30 24,54 50,86" fill="#f97316"/><polygon points="50,30 76,54 50,86" fill="#ea580c"/><polygon points="50,60 36,68 50,86" fill="#ffffff"/><polygon points="50,60 64,68 50,86" fill="#f1f5f9"/><polygon points="46,80 54,80 50,86" fill="#18181b"/></svg>'
    },
    {
      id: 'chat',
      nom: 'Chat Origami',
      bg: '#cbd5e1',
      svg: '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><circle cx="50" cy="50" r="48" fill="#cbd5e1"/><polygon points="24,24 40,46 18,48" fill="#475569"/><polygon points="76,24 60,46 82,48" fill="#334155"/><polygon points="50,34 22,58 50,82" fill="#64748b"/><polygon points="50,34 78,58 50,82" fill="#475569"/><polygon points="34,54 44,58 38,66" fill="#38bdf8"/><polygon points="66,54 56,58 62,66" fill="#0284c7"/><polygon points="46,72 54,72 50,78" fill="#f43f5e"/></svg>'
    },
    {
      id: 'dragon',
      nom: 'Dragon Origami',
      bg: '#a5f3fc',
      svg: '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><circle cx="50" cy="50" r="48" fill="#a5f3fc"/><polygon points="30,20 18,44 42,42" fill="#059669"/><polygon points="50,22 36,46 64,46" fill="#10b981"/><polygon points="70,20 82,44 58,42" fill="#047857"/><polygon points="50,46 22,76 50,86" fill="#059669"/><polygon points="50,46 78,76 50,86" fill="#047857"/><polygon points="44,54 48,54 46,60" fill="#fbbf24"/><polygon points="56,54 52,54 54,60" fill="#f59e0b"/></svg>'
    },
    {
      id: 'elephant',
      nom: 'Éléphant Origami',
      bg: '#fbcfe8',
      svg: '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><circle cx="50" cy="50" r="48" fill="#fbcfe8"/><polygon points="18,34 38,32 26,62" fill="#2563eb"/><polygon points="82,34 62,32 74,62" fill="#1d4ed8"/><polygon points="50,28 32,54 68,54" fill="#3b82f6"/><polygon points="44,54 56,54 50,86" fill="#1e40af"/><polygon points="38,48 42,48 40,54" fill="#ffffff"/><polygon points="62,48 58,48 60,54" fill="#ffffff"/></svg>'
    },
    {
      id: 'lapin',
      nom: 'Lapin Origami',
      bg: '#93c5fd',
      svg: '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><circle cx="50" cy="50" r="48" fill="#93c5fd"/><polygon points="34,14 44,42 26,38" fill="#f43f5e"/><polygon points="66,14 56,42 74,38" fill="#e11d48"/><polygon points="50,38 28,62 50,84" fill="#fb7185"/><polygon points="50,38 72,62 50,84" fill="#f43f5e"/><polygon points="46,72 54,72 50,78" fill="#be123c"/></svg>'
    },
    {
      id: 'pingouin',
      nom: 'Pingouin Origami',
      bg: '#fed7aa',
      svg: '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><circle cx="50" cy="50" r="48" fill="#fed7aa"/><polygon points="50,20 28,52 72,52" fill="#0f172a"/><polygon points="28,52 18,74 50,84" fill="#0f172a"/><polygon points="72,52 82,74 50,84" fill="#1e293b"/><polygon points="50,34 38,58 50,78" fill="#ffffff"/><polygon points="50,34 62,58 50,78" fill="#f8fafc"/><polygon points="44,54 56,54 50,66" fill="#f97316"/></svg>'
    },
    {
      id: 'flamant',
      nom: 'Flamant Origami',
      bg: '#fce7f3',
      svg: '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><circle cx="50" cy="50" r="48" fill="#fce7f3"/><polygon points="62,20 44,34 68,42" fill="#ec4899"/><polygon points="44,34 32,48 46,58" fill="#db2777"/><polygon points="46,58 36,84 66,72" fill="#f472b6"/><polygon points="66,72 78,54 54,54" fill="#db2777"/><polygon points="42,32 34,38 42,42" fill="#18181b"/></svg>'
    },
    {
      id: 'corgi',
      nom: 'Corgi Origami',
      bg: '#bbf7d0',
      svg: '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><circle cx="50" cy="50" r="48" fill="#bbf7d0"/><polygon points="26,20 40,42 18,44" fill="#d97706"/><polygon points="74,20 60,42 82,44" fill="#b45309"/><polygon points="50,30 26,56 74,56" fill="#f59e0b"/><polygon points="26,56 50,84 74,56" fill="#d97706"/><polygon points="50,48 42,66 58,66" fill="#ffffff"/><polygon points="46,64 54,64 50,70" fill="#18181b"/></svg>'
    },
    {
      id: 'silhouette',
      nom: 'Chrome Classique',
      bg: '#18191c',
      svg: '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><circle cx="50" cy="50" r="48" fill="#18191c"/><circle cx="50" cy="38" r="16" fill="#ffffff"/><path d="M22,82 C22,66 34,60 50,60 C66,60 78,66 78,82 Z" fill="#ffffff"/></svg>'
    },
    {
      id: 'astronaute',
      nom: 'Cosmique 3D',
      bg: '#1e1b4b',
      svg: '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><circle cx="50" cy="50" r="48" fill="#1e1b4b"/><circle cx="50" cy="46" r="24" fill="#ffffff"/><ellipse cx="50" cy="46" rx="18" ry="14" fill="#0f172a"/><path d="M38,40 Q50,34 62,40 Q58,52 38,40 Z" fill="#38bdf8"/><path d="M26,82 C26,68 36,66 50,66 C64,66 74,68 74,82 Z" fill="#e2e8f0"/></svg>'
    },
    {
      id: 'robot',
      nom: 'Robot Futuriste',
      bg: '#0f172a',
      svg: '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><circle cx="50" cy="50" r="48" fill="#0f172a"/><rect x="26" y="30" width="48" height="38" rx="8" fill="#334155"/><rect x="32" y="38" width="36" height="14" rx="4" fill="#0f172a"/><circle cx="40" cy="45" r="4" fill="#06b6d4"/><circle cx="60" cy="45" r="4" fill="#06b6d4"/><line x1="50" y1="20" x2="50" y2="30" stroke="#06b6d4" stroke-width="4"/><circle cx="50" cy="18" r="5" fill="#22d3ee"/></svg>'
    }
  ];

  function rafraichirAvatarEnTete() {
    if (!elAvatarHaut) return;
    const testImg = new Image();
    const url = 'http://127.0.0.1:9223/profil/avatar?t=' + Date.now();
    testImg.onload = function () {
      elAvatarHaut.textContent = '';
      const img = document.createElement('img');
      img.src = url;
      img.alt = 'Avatar';
      img.style.cssText = 'width:100%; height:100%; border-radius:50%; object-fit:cover; display:block;';
      elAvatarHaut.appendChild(img);
    };
    testImg.onerror = function () {
      if (reglages && reglages.nom) {
        elAvatarHaut.textContent = reglages.nom.charAt(0).toUpperCase();
      }
    };
    testImg.src = url;
  }

  function ouvrirModale() {
    if (!modaleOverlay) return;
    modaleOverlay.hidden = false;
    modaleOverlay.style.display = 'flex';
    if (statutMsg) statutMsg.style.display = 'none';
    if (btnRedemarrer) btnRedemarrer.style.display = 'none';

    const nomActuel = (reglages && reglages.nom) || 'Navigateur X';
    if (inputNom) inputNom.value = nomActuel;
    if (nomRectangle) nomRectangle.textContent = nomActuel;

    const url = 'http://127.0.0.1:9223/profil/avatar?t=' + Date.now();
    if (imgToolbar) imgToolbar.src = url;
    if (imgRectangle) imgRectangle.src = url;

    initialiserGaleriePresets();
  }

  function fermerModale() {
    if (!modaleOverlay) return;
    modaleOverlay.hidden = true;
    modaleOverlay.style.display = 'none';
  }

  if (elProfilHaut) {
    elProfilHaut.addEventListener('click', ouvrirModale);
  }
  if (btnFermer) btnFermer.addEventListener('click', fermerModale);
  if (btnAnnuler) btnAnnuler.addEventListener('click', fermerModale);

  const btnDepuisReglages = $('btn-ouvrir-avatar-depuis-reglages');
  if (btnDepuisReglages) btnDepuisReglages.addEventListener('click', ouvrirModale);

  if (inputNom && nomRectangle) {
    inputNom.addEventListener('input', function () {
      nomRectangle.textContent = inputNom.value.trim() || 'Navigateur X';
    });
  }

  // Gestion des onglets de la modale
  const tabBtns = document.querySelectorAll('.avatar-onglet-btn');
  tabBtns.forEach((btn) => {
    btn.addEventListener('click', function () {
      tabBtns.forEach((b) => b.classList.remove('actif'));
      btn.classList.add('actif');
      const cible = btn.dataset.avatarTab;
      ['banana', 'upload', 'presets'].forEach((tab) => {
        const sec = $(`avatar-section-${tab}`);
        if (sec) sec.style.display = tab === cible ? 'flex' : 'none';
      });
    });
  });

  // Puces de suggestion pour le prompt Banana
  document.querySelectorAll('.avatar-tag-chip').forEach((chip) => {
    chip.addEventListener('click', function () {
      if (inputBananaPrompt) inputBananaPrompt.value = chip.dataset.prompt || '';
      if (selectBananaStyle && chip.dataset.style) selectBananaStyle.value = chip.dataset.style;
      genererAvatarBanana();
    });
  });

  function appliquerImageDansCanvasEtApercus(sourceImage, msgConfirmation) {
    const ctx = canvasCrop.getContext('2d');
    canvasCrop.width = 256;
    canvasCrop.height = 256;
    ctx.clearRect(0, 0, 256, 256);

    const minDim = Math.min(sourceImage.width, sourceImage.height);
    const sx = (sourceImage.width - minDim) / 2;
    const sy = (sourceImage.height - minDim) / 2;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(sourceImage, sx, sy, minDim, minDim, 0, 0, 256, 256);

    imageB64Active = canvasCrop.toDataURL('image/png');
    if (imgToolbar) imgToolbar.src = imageB64Active;
    if (imgRectangle) imgRectangle.src = imageB64Active;

    if (msgConfirmation) afficherStatut(msgConfirmation, 'succes');
  }

  function chargerSvgDansCanvas(svgString, nomPreset) {
    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = function () {
      appliquerImageDansCanvasEtApercus(img, `Avatar « ${nomPreset} » sélectionné. Cliquez sur « Enregistrer l'avatar » pour valider.`);
      URL.revokeObjectURL(url);
    };
    img.src = url;
  }

  function initialiserGaleriePresets() {
    if (!presetsGrille || presetsGrille.children.length > 0) return;
    presetsGrille.textContent = '';
    PRESETS_ORIGAMI.forEach((preset, index) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'avatar-preset-item' + (index === 0 ? ' actif' : '');
      btn.title = preset.nom;
      btn.innerHTML = preset.svg;
      btn.addEventListener('click', function () {
        document.querySelectorAll('.avatar-preset-item').forEach((p) => p.classList.remove('actif'));
        btn.classList.add('actif');
        chargerSvgDansCanvas(preset.svg, preset.nom);
      });
      presetsGrille.appendChild(btn);
    });
  }

  // Générateur IA Banana
  async function genererAvatarBanana() {
    const promptVal = (inputBananaPrompt ? inputBananaPrompt.value : '').trim();
    if (!promptVal || promptVal.length < 2) {
      afficherStatut('Veuillez entrer une description pour votre avatar (au moins 2 caractères).', 'erreur');
      return;
    }
    const styleVal = selectBananaStyle ? selectBananaStyle.value : 'origami';

    if (btnGenererBanana) {
      btnGenererBanana.disabled = true;
      btnGenererBanana.style.opacity = '0.6';
    }
    if (bananaChargement) {
      bananaChargement.style.display = 'flex';
      if (bananaChargementTxt) bananaChargementTxt.textContent = 'Génération avec Google Nano Banana en cours (format 1:1)...';
    }

    try {
      const rep = await appelService('POST', '/profil/avatar/generer-banana', {
        prompt: promptVal,
        style: styleVal
      });

      if (rep && rep.ok && rep.b64) {
        const mime = rep.mime || 'image/png';
        const imgSrc = `data:${mime};base64,${rep.b64}`;
        const img = new Image();
        img.onload = function () {
          appliquerImageDansCanvasEtApercus(img, '✨ Avatar généré avec succès par Banana ! Cliquez sur « Enregistrer l\'avatar » pour valider.');
        };
        img.src = imgSrc;
      } else {
        afficherStatut(rep?.erreur || 'Erreur lors de la génération Banana.', 'erreur');
      }
    } catch (err) {
      afficherStatut('Erreur lors de la génération avec Banana : ' + String(err), 'erreur');
    } finally {
      if (btnGenererBanana) {
        btnGenererBanana.disabled = false;
        btnGenererBanana.style.opacity = '1';
      }
      if (bananaChargement) bananaChargement.style.display = 'none';
    }
  }

  if (btnGenererBanana) {
    btnGenererBanana.addEventListener('click', genererAvatarBanana);
  }

  function traiterFichierImage(file) {
    if (!file || !file.type.startsWith('image/')) {
      afficherStatut('Veuillez sélectionner un fichier image valide (PNG, JPG, WebP, GIF, SVG...).', 'erreur');
      return;
    }

    const reader = new FileReader();
    reader.onload = function (e) {
      const srcData = e.target.result;
      const img = new Image();
      img.onload = function () {
        appliquerImageDansCanvasEtApercus(img, `Image chargée et recadrée en carré haute définition 256×256 (${img.width}×${img.height} source).`);
      };
      img.src = srcData;
    };
    reader.readAsDataURL(file);
  }

  function afficherStatut(msg, type = 'info') {
    if (!statutMsg) return;
    statutMsg.style.display = 'block';
    statutMsg.textContent = msg;
    if (type === 'erreur') {
      statutMsg.style.background = 'rgba(239, 68, 68, 0.15)';
      statutMsg.style.border = '1px solid rgba(239, 68, 68, 0.4)';
      statutMsg.style.color = '#f87171';
    } else if (type === 'succes') {
      statutMsg.style.background = 'rgba(0, 186, 124, 0.15)';
      statutMsg.style.border = '1px solid rgba(0, 186, 124, 0.4)';
      statutMsg.style.color = '#00ba7c';
    } else {
      statutMsg.style.background = 'rgba(29, 155, 240, 0.15)';
      statutMsg.style.border = '1px solid rgba(29, 155, 240, 0.4)';
      statutMsg.style.color = '#1d9bf0';
    }
  }

  if (dropZone && inputFile) {
    dropZone.addEventListener('click', function () {
      inputFile.click();
    });
    inputFile.addEventListener('change', function () {
      if (inputFile.files && inputFile.files[0]) {
        traiterFichierImage(inputFile.files[0]);
      }
    });

    dropZone.addEventListener('dragover', function (e) {
      e.preventDefault();
      dropZone.classList.add('dragover');
    });
    dropZone.addEventListener('dragleave', function () {
      dropZone.classList.remove('dragover');
    });
    dropZone.addEventListener('drop', function (e) {
      e.preventDefault();
      dropZone.classList.remove('dragover');
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
        traiterFichierImage(e.dataTransfer.files[0]);
      }
    });
  }

  if (btnEnregistrer) {
    btnEnregistrer.addEventListener('click', async function () {
      const nomChoisi = (inputNom ? inputNom.value : '').trim() || 'Navigateur X';

      if (!imageB64Active) {
        afficherStatut('Veuillez d\'abord choisir une image, générer un avatar avec Banana ou sélectionner un modèle de la galerie.', 'erreur');
        return;
      }

      btnEnregistrer.disabled = true;
      btnEnregistrer.textContent = 'Enregistrement…';

      try {
        const rep = await appelService('POST', '/profil/avatar/enregistrer', {
          image_b64: imageB64Active,
          nom: nomChoisi
        });

        if (rep && rep.ok) {
          afficherStatut('✅ Avatar et profil enregistrés avec succès ! Cliquez sur « Relancer le navigateur maintenant » ci-dessous pour l\'appliquer immédiatement à la barre d\'outils et au menu.', 'succes');
          if (btnRedemarrer) btnRedemarrer.style.display = 'inline-block';

          rafraichirAvatarEnTete();
          if ($('nom-utilisateur')) $('nom-utilisateur').textContent = nomChoisi;
          if (reglages) reglages.nom = nomChoisi;
        } else {
          afficherStatut(rep?.erreur || 'Erreur lors de l\'enregistrement de l\'avatar.', 'erreur');
        }
      } catch (err) {
        afficherStatut('Erreur de communication : ' + String(err), 'erreur');
      } finally {
        btnEnregistrer.disabled = false;
        btnEnregistrer.textContent = 'Enregistrer l\'avatar';
      }
    });
  }

  if (btnRedemarrer) {
    btnRedemarrer.addEventListener('click', async function () {
      btnRedemarrer.disabled = true;
      btnRedemarrer.textContent = 'Redémarrage en cours…';
      try {
        await appelService('POST', '/relancer', {});
      } catch (_) {}
    });
  }
}

  initialiserMenuGaucheInteractif();
  initialiserWidgetsCentreEtDroite();
  initialiserVueBrowser();
  afficherTuiles();
  initialiserFondEtBonjourr();
  initialiserEtoileFavorisRecherche();
  afficherFavoris();
  chargerAvatarGoogleProfil();
  initialiserPersonnalisationAvatar();
  initialiserPopoverIpVpn();
  initialiserZoneHautReductible();
  initialiserTutoAudioZoneHaut();
  chargerNouveautesFreeCineAccueil();
  chargerGestionScripts();
  setTimeout(declencherAutoLogin1PasswordAuDemarrage, 2500);
  setTimeout(prechargerCafeynEnArrierePlan, 3200);
  setTimeout(actualiserVoixStudioAuDemarrage, 1000);
  initialiserRechercheVocale();
  initialiserAmazonEvenements();
  rafraichirBloqueur();
  rafraichirService();
  rafraichirWireGuard();
  rafraichirFreebox();
  rafraichirFreeboxVue();
  rafraichirMedias();
  rafraichirQBittorrent();
  chargerGuideTvSoirSommaire();
  chargerPlateformesStreaming();
  rafraichirSpotify();
  rafraichirBots();
  chargerActuDonnees();
  chargerBoiteX();
  initialiserBoiteLigue1();
  verifierEtatAssistantAuDemarrage();
  setInterval(function () {
    if (!document.hidden) {
      rafraichirService();
      rafraichirBloqueur();
      rafraichirWireGuard();
      rafraichirFreebox();
      rafraichirMedias();
      rafraichirQBittorrent();
      rafraichirSpotify();
      rafraichirBots();
      chargerActuDonnees();
    }
  }, 15000);
  window.accueilPret = true;
}

// ==================== Sport : Ligue 1 + autres compétitions (L2, National, Top 14, Pro D2, LDC, F1) ====================
// Sélecteur segmenté de compétitions (style Tous / Spliiit / Sharesub). Dernier choix mémorisé (nm_sport_comp).
const SPORT_CHAINE_CANAL = { nom: 'Canal+ Sport', url: 'https://www.canalplus.com/sport/', logo: 'icones/logo-canalplus-sport.png' };
const SPORT_COMPS = [
  { id: 'l1', court: 'L1', titre: 'Ligue 1', route: '/sport/ligue1', logo: 'icones/logo-ligue1.png',
    chaines: [SPORT_CHAINE_CANAL, { nom: 'Ligue 1+', url: 'https://plus.ligue1.com/home', logo: 'icones/logo-ligue1plus.png' }] },
  { id: 'l2', court: 'L2', titre: 'Ligue 2', route: '/sport/competition?code=l2', chaines: [] },
  { id: 'nat', court: 'NAT', titre: 'National (Ligue 3)', route: '/sport/competition?code=nat', chaines: [] },
  { id: 'top14', court: 'TOP 14', titre: 'Top 14', route: '/sport/competition?code=top14', chaines: [] },
  { id: 'prod2', court: 'PRO D2', titre: 'Pro D2', route: '/sport/competition?code=prod2', chaines: [] },
  { id: 'ldc', court: 'LDC', titre: 'Ligue des Champions', route: '/sport/competition?code=ldc', chaines: [] },
  { id: 'f1', court: 'F1', titre: 'Formule 1', route: '/sport/competition?code=f1', chaines: [] }
];
const SPORT_ONGLETS_MATCH = [['resultats', 'Matchs'], ['avenir', 'À venir'], ['classement', 'Classement']];
const SPORT_ONGLETS_F1 = [['courses', 'Courses'], ['avenir', 'À venir'], ['pilotes', 'Pilotes'], ['ecuries', 'Écuries']];

let sportComp = 'l1';
try { sportComp = localStorage.getItem('nm_sport_comp') || 'l1'; } catch (_) {}
if (!SPORT_COMPS.some(function (c) { return c.id === sportComp; })) sportComp = 'l1';
const sportCache = {};
let sportPoll = null;
let ligue1Donnees = null;
let ligue1Onglet = 'resultats';
let ligue1ClassementComplet = false;

function l1Esc(t) {
  return String(t === null || t === undefined ? '' : t).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function sportCompCourante() {
  return SPORT_COMPS.find(function (c) { return c.id === sportComp; }) || SPORT_COMPS[0];
}
function sportChainesCourantes() {
  const d = ligue1Donnees;
  if (d && Array.isArray(d.chaines) && d.chaines.length) return d.chaines;
  if (d && d.ok && sportComp !== 'l1') return [];
  return sportCompCourante().chaines || [];
}

function htmlMiniChainesLigue1() {
  const ch = sportChainesCourantes();
  if (!ch.length) return '';
  return `
    <div class="l1-mini-chaines">
      ${ch.map(function (c) {
        return `<a class="l1-mini-chaine" href="${l1Esc(c.url)}" target="_blank" rel="noopener" title="Voir sur ${l1Esc(c.nom)}">${c.logo ? `<img src="${l1Esc(c.logo)}" alt="${l1Esc(c.nom)}">` : `<span>${l1Esc(c.nom)}</span>`}</a>`;
      }).join('')}
    </div>
  `;
}

function rendreChainesSport() {
  const barre = $('l1-chaines-barre');
  if (!barre) return;
  const ch = sportChainesCourantes();
  if (!ch.length) { barre.hidden = true; barre.innerHTML = ''; return; }
  barre.hidden = false;
  barre.style.gridTemplateColumns = ch.length === 1 ? '1fr' : '1fr 1fr';
  barre.innerHTML = ch.map(function (c) {
    const aLogoLarge = /canal/i.test(c.nom);
    return `<a class="l1-chaine-btn" href="${l1Esc(c.url)}" target="_blank" rel="noopener" title="Regarder sur ${l1Esc(c.nom)}">${c.logo ? `<img src="${l1Esc(c.logo)}" alt="${l1Esc(c.nom)}" class="${aLogoLarge ? 'l1-chaine-logo-large' : 'l1-chaine-logo-carre'}">${aLogoLarge ? '' : `<span>${l1Esc(c.nom)}</span>`}` : `<span>${l1Esc(c.nom)}</span>`}</a>`;
  }).join('');
}

function rendreSelecteurSport() {
  const bar = $('l1-comps');
  if (!bar) return;
  bar.querySelectorAll('.l1-comp').forEach(function (b) {
    b.classList.toggle('actif', b.dataset.comp === sportComp);
    b.setAttribute('aria-selected', b.dataset.comp === sportComp ? 'true' : 'false');
  });
  const logo = $('l1-logo-comp');
  if (logo) {
    const comp = sportCompCourante();
    const src = comp.logo || '';  // logos distants non affichés (look noir et blanc, pas de dépendance réseau)
    if (src) { logo.src = src; logo.hidden = false; logo.onerror = function () { logo.hidden = true; }; }
    else { logo.hidden = true; }
    logo.alt = comp.titre;
  }
}

function rendreOngletsSport() {
  const cont = $('l1-onglets');
  if (!cont) return;
  const defs = sportComp === 'f1' ? SPORT_ONGLETS_F1 : SPORT_ONGLETS_MATCH;
  if (!defs.some(function (d) { return d[0] === ligue1Onglet; })) ligue1Onglet = defs[0][0];
  cont.innerHTML = defs.map(function (d) {
    return `<button class="l1-onglet ${d[0] === ligue1Onglet ? 'actif' : ''}" data-l1-tab="${d[0]}" type="button">${d[1]}</button>`;
  }).join('');
}

function htmlTableauClassementLigue1(lignes) {
  return `
    <table class="l1-table">
      <thead>
        <tr>
          <th>Club</th>
          <th class="num">MJ</th>
          <th class="num">DB</th>
          <th class="num">Pts</th>
        </tr>
      </thead>
      <tbody>
        ${lignes.map(function (c) {
          return `
            <tr>
              <td>
                <div class="l1-equipe-id">
                  <span class="l1-rang ${c.zone || ''}">${c.rang}</span>
                  ${c.logo ? `<img src="${l1Esc(c.logo)}" alt="" class="l1-ecusson" loading="lazy">` : ''}
                  <span>${l1Esc(c.nom)}</span>
                </div>
              </td>
              <td class="num doux">${l1Esc(c.mj)}</td>
              <td class="num doux">${l1Esc(c.db)}</td>
              <td class="num"><strong>${l1Esc(c.pts)}</strong></td>
            </tr>
          `;
        }).join('')}
      </tbody>
    </table>
  `;
}

function htmlLigneEquipeSport(logo, nom, score, gagnant) {
  const aScore = score !== null && score !== undefined;
  return `
    <div class="l1-equipe-ligne ${gagnant ? 'gagnant' : ''}">
      <div class="l1-equipe-id">
        ${logo ? `<img src="${l1Esc(logo)}" alt="" class="l1-ecusson" loading="lazy">` : ''}
        <span>${l1Esc(nom)}</span>
      </div>
      ${aScore ? `<span class="l1-score">${l1Esc(score)}</span>` : ''}
    </div>
  `;
}

function htmlMatchSport(m, modeAvenir) {
  if (modeAvenir) {
    return `
      <div class="l1-match">
        <div class="l1-match-equipes">
          ${htmlLigneEquipeSport(m.dom_logo, m.dom_nom, undefined, false)}
          ${htmlLigneEquipeSport(m.ext_logo, m.ext_nom, undefined, false)}
        </div>
        <div class="l1-match-meta">
          <strong>${l1Esc(m.date_lib || '')}</strong>
          <span>${l1Esc(m.heure_lib || '')}</span>
          ${htmlMiniChainesLigue1()}
        </div>
      </div>
    `;
  }
  const sd = (m.dom_score !== null && m.dom_score !== undefined) ? m.dom_score : '-';
  const se = (m.ext_score !== null && m.ext_score !== undefined) ? m.ext_score : '-';
  return `
    <div class="l1-match ${m.en_direct ? 'direct' : ''}">
      <div class="l1-match-equipes">
        ${htmlLigneEquipeSport(m.dom_logo, m.dom_nom, sd, m.gagnant === 'dom')}
        ${htmlLigneEquipeSport(m.ext_logo, m.ext_nom, se, m.gagnant === 'ext')}
      </div>
      <div class="l1-match-meta ${m.en_direct ? 'direct' : ''}">
        <strong>${l1Esc(m.statut)}</strong>
        <span>${l1Esc(m.date_lib || '')}</span>
        ${m.en_direct ? htmlMiniChainesLigue1() : ''}
      </div>
    </div>
  `;
}

function sportTexteJournee(d) {
  const comp = sportCompCourante();
  if (!d || !d.ok) return comp.titre;
  if (comp.id === 'f1') return 'Saison ' + (d.saison || '') + (d.journee ? ' · GP ' + d.journee + ' sur ' + (d.total_journees || '') : '');
  if (comp.id === 'ldc') return d.journee ? 'Phase de ligue · journée ' + d.journee + ' sur ' + (d.total_journees || 8) : 'Ligue des Champions';
  if (d.journee) return 'Journée ' + d.journee + ' sur ' + (d.total_journees || '');
  return comp.id === 'l1' ? "Ligue 1 McDonald's" : comp.titre;
}

function htmlTableauF1(lignes, equipes, complet) {
  const aff = complet ? lignes : lignes.slice(0, 10);
  return `
    <table class="l1-table">
      <thead><tr><th>${equipes ? 'Écurie' : 'Pilote'}</th><th class="num">V</th><th class="num">Pts</th></tr></thead>
      <tbody>
        ${aff.map(function (c) {
          return `
            <tr>
              <td>
                <div class="l1-equipe-id">
                  <span class="l1-rang">${l1Esc(c.rang)}</span>
                  <span>${l1Esc(c.nom)}${!equipes && c.ecurie ? `<span class="l1-ligne-sub">${l1Esc(c.ecurie)}</span>` : ''}</span>
                </div>
              </td>
              <td class="num doux">${l1Esc(c.victoires)}</td>
              <td class="num"><strong>${l1Esc(c.pts)}</strong></td>
            </tr>
          `;
        }).join('')}
      </tbody>
    </table>
    ${lignes.length > 10 ? `<div style="text-align:center; margin-top:8px;"><button class="pilule" id="btn-l1-toggle-clas" type="button" style="font-size:11px; padding:4px 12px;">${complet ? 'Réduire (Top 10)' : 'Afficher tout (' + lignes.length + ')'}</button></div>` : ''}
  `;
}

function rendreBoiteF1(cont, d) {
  if (ligue1Onglet === 'courses') {
    const c = d.derniere;
    if (!c) { cont.innerHTML = '<p class="doux petit">Aucune course disputée pour l\'instant.</p>'; return; }
    const res = c.resultats || [];
    const aff = ligue1ClassementComplet ? res : res.slice(0, 10);
    cont.innerHTML = `
      <div class="l1-sous-bloc-titre"><span>${l1Esc(c.nom)} · ${l1Esc(c.date_lib || '')}</span></div>
      <table class="l1-table">
        <thead><tr><th>Pilote</th><th class="num">Temps</th><th class="num">Pts</th></tr></thead>
        <tbody>
          ${aff.map(function (x) {
            return `
              <tr>
                <td><div class="l1-equipe-id"><span class="l1-rang">${l1Esc(x.pos)}</span><span>${l1Esc(x.pilote)}<span class="l1-ligne-sub">${l1Esc(x.ecurie)}</span></span></div></td>
                <td class="num doux" style="font-size:10.5px;">${l1Esc(x.temps)}</td>
                <td class="num"><strong>${l1Esc(x.pts)}</strong></td>
              </tr>`;
          }).join('')}
        </tbody>
      </table>
      ${res.length > 10 ? `<div style="text-align:center; margin-top:8px;"><button class="pilule" id="btn-l1-toggle-clas" type="button" style="font-size:11px; padding:4px 12px;">${ligue1ClassementComplet ? 'Réduire (Top 10)' : 'Afficher tout (' + res.length + ')'}</button></div>` : ''}
    `;
  } else if (ligue1Onglet === 'avenir') {
    const av = d.a_venir || [];
    cont.innerHTML = av.length
      ? `<div class="l1-matchs-liste">${av.map(function (g) {
          return `
            <div class="l1-match">
              <div class="l1-match-equipes">
                <div class="l1-equipe-ligne"><div class="l1-equipe-id"><span><strong>${l1Esc(g.nom)}</strong><span class="l1-ligne-sub">${l1Esc(g.circuit || g.lieu || '')}${g.lieu && g.circuit ? ' · ' + l1Esc(g.lieu) : ''}</span></span></div></div>
              </div>
              <div class="l1-match-meta">
                <strong>${l1Esc(g.date_lib || '')}</strong>
                <span>${l1Esc(g.heure_lib || '')}</span>
                ${htmlMiniChainesLigue1()}
              </div>
            </div>`;
        }).join('')}</div>`
      : '<p class="doux petit">Aucun Grand Prix à venir cette saison.</p>';
  } else if (ligue1Onglet === 'pilotes') {
    cont.innerHTML = (d.pilotes || []).length ? htmlTableauF1(d.pilotes, false, ligue1ClassementComplet) : '<p class="doux petit">Classement pilotes indisponible.</p>';
  } else {
    cont.innerHTML = (d.ecuries || []).length ? htmlTableauF1(d.ecuries, true, ligue1ClassementComplet) : '<p class="doux petit">Classement écuries indisponible.</p>';
  }
  const btnTog = $('btn-l1-toggle-clas');
  if (btnTog) {
    btnTog.addEventListener('click', function () {
      ligue1ClassementComplet = !ligue1ClassementComplet;
      rendreBoiteLigue1();
    });
  }
}

function rendreBoiteLigue1() {
  const cont = $('l1-contenu');
  const txtJ = $('l1-journee-texte');
  if (!cont) return;
  rendreSelecteurSport();
  rendreChainesSport();

  if (!ligue1Donnees) {
    if (txtJ) txtJ.textContent = 'Chargement…';
    cont.innerHTML = '<p class="doux petit" style="margin:6px 0;">Chargement de ' + l1Esc(sportCompCourante().titre) + '…</p>';
    return;
  }
  if (ligue1Donnees.chargement) {
    const p = ligue1Donnees.progression || {};
    if (txtJ) txtJ.textContent = 'Chargement…';
    cont.innerHTML = '<p class="doux petit" style="margin:6px 0;">Récupération des données gratuites en cours' + (p.sur ? ' (' + p.fait + '/' + p.sur + ')' : '') + '…</p>';
    return;
  }
  if (!ligue1Donnees.ok) {
    if (txtJ) txtJ.textContent = sportCompCourante().titre;
    cont.innerHTML = '<p class="doux petit" style="margin:6px 0;">Données ' + l1Esc(sportCompCourante().titre) + ' momentanément indisponibles' + (ligue1Donnees.erreur && /429/.test(ligue1Donnees.erreur) ? ' (source gratuite saturée, réessaie dans une minute avec ↻)' : '') + '.</p>';
    return;
  }

  if (txtJ) txtJ.textContent = sportTexteJournee(ligue1Donnees);

  if (ligue1Donnees.type === 'f1') { rendreBoiteF1(cont, ligue1Donnees); return; }

  const res = ligue1Donnees.resultats || [];
  const avenir = ligue1Donnees.a_venir || [];
  const clas = ligue1Donnees.classement || [];
  const noteClas = ligue1Donnees.classement_note ? `<p class="doux petit" style="margin:6px 0; font-size:10.5px;">${l1Esc(ligue1Donnees.classement_note)}</p>` : '';

  if (ligue1Onglet === 'resultats') {
    const matchsHtml = res.length
      ? `<div class="l1-matchs-liste">${res.slice(0, 6).map(function (m) { return htmlMatchSport(m, false); }).join('')}</div>`
      : '<p class="doux petit">Aucun résultat récent disponible.</p>';

    const top4Html = clas.length
      ? `
        <div class="l1-sous-bloc-titre">
          <span>Classement · Top 4</span>
          <button class="lien petit" id="btn-l1-voir-clas" type="button" style="font-size:11px;">Tout voir (${clas.length}) →</button>
        </div>
        ${htmlTableauClassementLigue1(clas.slice(0, 4))}
      `
      : '';

    cont.innerHTML = matchsHtml + top4Html;
    const btnVoirClas = $('btn-l1-voir-clas');
    if (btnVoirClas) {
      btnVoirClas.addEventListener('click', function () {
        ligue1Onglet = 'classement';
        ligue1ClassementComplet = true;
        rendreOngletsSport();
        rendreBoiteLigue1();
      });
    }
    return;
  }

  if (ligue1Onglet === 'avenir') {
    if (!avenir.length) {
      cont.innerHTML = '<p class="doux petit">Aucun match à venir programmé dans les prochains jours.</p>';
      return;
    }
    cont.innerHTML = `<div class="l1-matchs-liste">${avenir.slice(0, 8).map(function (m) { return htmlMatchSport(m, true); }).join('')}</div>`;
    return;
  }

  // Onglet Classement
  if (!clas.length) {
    cont.innerHTML = '<p class="doux petit">Classement indisponible.</p>' + noteClas;
    return;
  }
  const affiche = ligue1ClassementComplet ? clas : clas.slice(0, 6);
  cont.innerHTML = `
    ${htmlTableauClassementLigue1(affiche)}
    ${clas.length > 6 ? `<div style="text-align:center; margin-top:8px;"><button class="pilule" id="btn-l1-toggle-clas" type="button" style="font-size:11px; padding:4px 12px;">${ligue1ClassementComplet ? 'Réduire (Top 6)' : 'Afficher tout le classement (' + clas.length + ')'}</button></div>` : ''}
    ${noteClas}
  `;
  const btnTog = $('btn-l1-toggle-clas');
  if (btnTog) {
    btnTog.addEventListener('click', function () {
      ligue1ClassementComplet = !ligue1ClassementComplet;
      rendreBoiteLigue1();
    });
  }
}

async function chargerLigue1(forcer, tentative) {
  const comp = sportCompCourante();
  const id = comp.id;
  clearTimeout(sportPoll);
  try {
    let url = comp.route;
    if (forcer) url += (url.indexOf('?') >= 0 ? '&' : '?') + 'forcer=true';
    const rep = await appelService('GET', url);
    if (rep) {
      sportCache[id] = rep;
      if (id === sportComp) {
        ligue1Donnees = rep;
        rendreBoiteLigue1();
        // Sources gratuites lentes (National, Pro D2) : on réinterroge jusqu'à réception des données
        if (rep.chargement && (tentative || 0) < 60) {
          sportPoll = setTimeout(function () { if (id === sportComp) chargerLigue1(false, (tentative || 0) + 1); }, 6000);
        }
      }
    }
  } catch (e) {
    const cont = $('l1-contenu');
    if (cont && id === sportComp && !sportCache[id]) {
      cont.innerHTML = '<p class="doux petit">Impossible de charger ' + l1Esc(comp.titre) + '.</p>';
    }
  }
}

function choisirCompetitionSport(id) {
  if (!SPORT_COMPS.some(function (c) { return c.id === id; })) return;
  sportComp = id;
  try { localStorage.setItem('nm_sport_comp', id); } catch (_) {}
  ligue1ClassementComplet = false;
  ligue1Onglet = id === 'f1' ? 'courses' : 'resultats';
  ligue1Donnees = sportCache[id] || null;
  rendreOngletsSport();
  rendreBoiteLigue1();
  chargerLigue1(false);
}

function initialiserBoiteLigue1() {
  const barreComps = $('l1-comps');
  if (barreComps) {
    barreComps.addEventListener('click', function (ev) {
      const b = ev.target.closest('.l1-comp');
      if (b) choisirCompetitionSport(b.dataset.comp);
    });
  }
  const barreOnglets = $('l1-onglets');
  if (barreOnglets) {
    barreOnglets.addEventListener('click', function (ev) {
      const b = ev.target.closest('.l1-onglet');
      if (!b) return;
      ligue1Onglet = b.dataset.l1Tab || 'resultats';
      barreOnglets.querySelectorAll('.l1-onglet').forEach(function (x) { x.classList.toggle('actif', x === b); });
      rendreBoiteLigue1();
    });
  }
  const btnAct = $('btn-actualiser-ligue1');
  if (btnAct) {
    btnAct.addEventListener('click', function () {
      chargerLigue1(true);
    });
  }
  ligue1Onglet = sportComp === 'f1' ? 'courses' : 'resultats';
  rendreOngletsSport();
  rendreSelecteurSport();
  chargerLigue1(false);
}

// ==================== Amazon : Compte & Surveillance des prix ====================
let amazonInitFait = false;

function formaterPrixEur(v) {
  if (v === null || v === undefined || isNaN(Number(v))) return '—';
  return Number(v).toFixed(2).replace('.', ',') + ' €';
}

async function verifierSessionAmazon() {
  const pt = $('amz-point-statut');
  const txt = $('amz-statut-texte');
  if (!pt || !txt) return;
  let connecte = false;
  if (typeof chrome !== 'undefined' && chrome.cookies && chrome.cookies.get) {
    const checks = [
      { url: 'https://www.amazon.fr', name: 'x-main' },
      { url: 'https://www.amazon.fr', name: 'at-acbfr' },
      { url: 'https://www.amazon.fr', name: 'at-main' },
      { url: 'https://www.amazon.com', name: 'x-main' }
    ];
    for (let i = 0; i < checks.length; i++) {
      try {
        const ck = await chrome.cookies.get(checks[i]);
        if (ck && ck.value) {
          connecte = true;
          break;
        }
      } catch (_) {}
    }
  }
  pt.className = 'point ' + (connecte ? 'vert' : 'gris');
  txt.textContent = connecte ? 'Compte Amazon connecté' : 'Non connecté sur Amazon.fr';
}

function construireCourbePrixSvg(article) {
  const histRaw = Array.isArray(article.historique) ? article.historique.filter(function (h) { return h && typeof h.prix === 'number' && h.prix > 0; }) : [];
  let points = histRaw.slice(-24);
  if (!points.length && typeof article.prix_actuel === 'number' && article.prix_actuel > 0) {
    points = [{ date: article.derniere_verif || 'Actuel', prix: article.prix_actuel }];
  }
  const wrap = document.createElement('div');
  wrap.className = 'amz-courbe-bloc';

  if (!points.length) {
    wrap.innerHTML = '<div class="amz-courbe-vide">Ouvrez la fiche Amazon ou cliquez sur ↻ Actualiser pour afficher le prix &amp; la courbe</div>';
    return wrap;
  }

  // Si un seul point enregistré, on duplique pour tracer une ligne horizontale de référence propre
  const serie = points.length === 1
    ? [{ date: points[0].date, prix: points[0].prix }, { date: 'Actuel', prix: points[0].prix }]
    : points;

  const prixVals = serie.map(function (p) { return p.prix; });
  if (typeof article.prix_cible === 'number' && article.prix_cible > 0) {
    prixVals.push(article.prix_cible);
  }
  let minP = Math.min.apply(null, prixVals);
  let maxP = Math.max.apply(null, prixVals);
  if (maxP - minP < 0.01) {
    minP = Math.max(0, minP * 0.92);
    maxP = maxP * 1.08;
  } else {
    const marge = (maxP - minP) * 0.15;
    minP = Math.max(0, minP - marge);
    maxP = maxP + marge;
  }

  const W = 176;
  const H = 48;
  const padX = 6;
  const padY = 6;
  const xStep = (W - padX * 2) / Math.max(1, serie.length - 1);
  const yFor = function (val) {
    const ratio = (val - minP) / Math.max(0.001, maxP - minP);
    return (H - padY) - ratio * (H - padY * 2);
  };

  const coords = serie.map(function (p, i) {
    return {
      x: Number((padX + i * xStep).toFixed(1)),
      y: Number(yFor(p.prix).toFixed(1)),
      prix: p.prix,
      date: p.date || ''
    };
  });

  const delta = article.variation_pct || 0;
  const couleur = article.objectif_atteint || delta < 0 ? '#00ba7c' : (delta > 0 ? '#f87171' : '#ff9900');
  const gradId = 'amzGrad_' + String(article.asin || Math.random()).replace(/[^a-zA-Z0-9]/g, '');

  const polylinePts = coords.map(function (c) { return c.x + ',' + c.y; }).join(' ');
  const areaPts = coords[0].x + ',' + (H - padY) + ' ' + polylinePts + ' ' + coords[coords.length - 1].x + ',' + (H - padY);

  let ligneCibleSvg = '';
  if (typeof article.prix_cible === 'number' && article.prix_cible > 0) {
    const yCib = yFor(article.prix_cible).toFixed(1);
    ligneCibleSvg = `<line x1="${padX}" y1="${yCib}" x2="${W - padX}" y2="${yCib}" stroke="#00ba7c" stroke-width="1" stroke-dasharray="3,3" opacity="0.75"><title>Prix cible : ${formaterPrixEur(article.prix_cible)}</title></line>`;
  }

  const cerclesSvg = coords.map(function (c, idx) {
    const r = idx === coords.length - 1 ? 3.2 : 2;
    return `<circle cx="${c.x}" cy="${c.y}" r="${r}" fill="${couleur}"><title>${c.date} : ${formaterPrixEur(c.prix)}</title></circle>`;
  }).join('');

  wrap.innerHTML = `
    <svg class="amz-courbe-svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Évolution du prix">
      <defs>
        <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${couleur}" stop-opacity="0.35"/>
          <stop offset="100%" stop-color="${couleur}" stop-opacity="0.02"/>
        </linearGradient>
      </defs>
      ${ligneCibleSvg}
      <polygon points="${areaPts}" fill="url(#${gradId})"/>
      <polyline points="${polylinePts}" fill="none" stroke="${couleur}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      ${cerclesSvg}
    </svg>
    <div class="amz-courbe-legende">
      <span>Min ${formaterPrixEur(article.prix_min)}</span>
      <span>${points.length} relevé${points.length > 1 ? 's' : ''}</span>
      <span>Max ${formaterPrixEur(article.prix_max)}</span>
    </div>
  `;
  return wrap;
}

function rendreArticlesAmazon(articles) {
  const liste = $('amz-liste-articles');
  if (!liste) return;
  liste.textContent = '';
  if (!articles || !articles.length) {
    const p = document.createElement('p');
    p.className = 'doux petit';
    p.textContent = 'Aucun article surveillé pour l\u2019instant. Collez un lien Amazon ci-dessus ou cliquez sur « Surveiller ce prix » directement sur une page produit Amazon.fr.';
    liste.appendChild(p);
    return;
  }

  articles.forEach(function (a) {
    const carte = document.createElement('div');
    carte.className = 'amz-article-carte' + (a.objectif_atteint ? ' cible-atteinte' : '');

    const imgWrap = document.createElement('div');
    imgWrap.className = 'amz-article-img';
    if (a.image) {
      const img = document.createElement('img');
      img.src = a.image;
      img.alt = '';
      img.loading = 'lazy';
      imgWrap.appendChild(img);
    } else {
      imgWrap.textContent = '📦';
    }

    const infos = document.createElement('div');
    infos.className = 'amz-article-infos';
    const titre = document.createElement('a');
    titre.className = 'amz-article-titre';
    titre.href = a.url || ('https://www.amazon.fr/dp/' + a.asin);
    titre.target = '_blank';
    titre.rel = 'noopener noreferrer';
    titre.textContent = a.titre || ('Article ' + a.asin);

    const metas = document.createElement('div');
    metas.className = 'amz-article-metas doux petit';
    const parts = ['ASIN : ' + a.asin];
    if (a.prix_initial !== null && a.prix_initial !== undefined) parts.push('Départ : ' + formaterPrixEur(a.prix_initial));
    if (a.prix_cible !== null && a.prix_cible !== undefined) parts.push('Cible : ' + formaterPrixEur(a.prix_cible));
    if (a.derniere_verif) parts.push('Vérifié : ' + a.derniere_verif);
    metas.textContent = parts.join(' · ');
    infos.append(titre, metas);

    const courbe = construireCourbePrixSvg(a);

    const blocPrix = document.createElement('div');
    blocPrix.className = 'amz-article-prix-bloc';
    const libAct = document.createElement('span');
    libAct.className = 'doux';
    libAct.style.fontSize = '10px';
    libAct.textContent = 'Prix actuel';
    const prixAct = document.createElement('div');
    prixAct.className = 'amz-prix-actuel';
    prixAct.textContent = formaterPrixEur(a.prix_actuel);
    blocPrix.append(libAct, prixAct);

    if (a.objectif_atteint) {
      const b = document.createElement('span');
      b.className = 'amz-badge-baisse';
      b.textContent = '🎯 Objectif atteint';
      blocPrix.appendChild(b);
    } else if (a.variation_pct !== null && a.variation_pct !== undefined) {
      const b = document.createElement('span');
      if (a.variation_pct < 0) {
        b.className = 'amz-badge-baisse';
        b.textContent = '▼ ' + a.variation_pct + '%';
      } else if (a.variation_pct > 0) {
        b.className = 'amz-badge-hausse';
        b.textContent = '▲ +' + a.variation_pct + '%';
      } else {
        b.className = 'amz-badge-stable';
        b.textContent = '• Stable';
      }
      blocPrix.appendChild(b);
    }

    const actions = document.createElement('div');
    actions.className = 'amz-article-actions';
    const ouvrir = document.createElement('a');
    ouvrir.className = 'pilule';
    ouvrir.href = a.url || ('https://www.amazon.fr/dp/' + a.asin);
    ouvrir.target = '_blank';
    ouvrir.rel = 'noopener noreferrer';
    ouvrir.style.textDecoration = 'none';
    ouvrir.textContent = 'Voir ↗';

    const ouvrirIci = document.createElement('button');
    ouvrirIci.className = 'pilule';
    ouvrirIci.type = 'button';
    ouvrirIci.title = 'Ouvrir cette fiche produit Amazon dans Browser';
    ouvrirIci.innerHTML = '<svg class="ic-inline-nb" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3.6 9h16.8M3.6 15h16.8"/><path d="M12 3a13 13 0 0 1 0 18M12 3a13 13 0 0 0 0 18"/></svg>Ici';
    ouvrirIci.setAttribute('data-ouvrir-ici', ouvrir.href);
    ouvrirIci.setAttribute('data-ouvrir-titre', (a.titre || 'Amazon').slice(0, 26));

    const btnMajPrix = document.createElement('button');
    btnMajPrix.className = 'pilule';
    btnMajPrix.type = 'button';
    btnMajPrix.title = 'Saisir un nouveau relevé de prix';
    btnMajPrix.textContent = '✎';
    btnMajPrix.addEventListener('click', async function () {
      const saisie = prompt('Entrez le prix actuel en € pour ' + (a.titre || a.asin) + ' :', a.prix_actuel != null ? String(a.prix_actuel) : '');
      if (saisie === null || !saisie.trim()) return;
      try {
        const rep = await appelService('POST', '/amazon/ajouter', { asin: a.asin, url: a.url, prix: saisie.trim() });
        if (rep && rep.ok) rendreArticlesAmazon(rep.articles || []);
      } catch (_) {}
    });

    const suppr = document.createElement('button');
    suppr.className = 'pilule';
    suppr.type = 'button';
    suppr.title = 'Retirer de la surveillance';
    suppr.textContent = '✕';
    suppr.addEventListener('click', async function () {
      try {
        const rep = await appelService('POST', '/amazon/supprimer', { asin: a.asin });
        if (rep && rep.ok) rendreArticlesAmazon(rep.articles || []);
      } catch (_) {}
    });
    actions.append(ouvrirIci, ouvrir, btnMajPrix, suppr);

    carte.append(imgWrap, infos, courbe, blocPrix, actions);
    liste.appendChild(carte);
  });
}

async function rafraichirAmazonVue() {
  verifierSessionAmazon();
  try {
    const rep = await appelService('GET', '/amazon/articles');
    if (rep && rep.ok) {
      rendreArticlesAmazon(rep.articles || []);
    }
  } catch (err) {
    if ($('amz-liste-articles')) {
      $('amz-liste-articles').innerHTML = '<p class="doux petit">Service local indisponible.</p>';
    }
  }
}

function initialiserAmazonEvenements() {
  if (amazonInitFait) return;
  amazonInitFait = true;
  const form = $('amz-form-ajout');
  if (form) {
    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      const urlInp = $('amz-ajout-url');
      const cibleInp = $('amz-ajout-cible');
      const msg = $('amz-message');
      const btn = $('btn-amz-ajouter');
      const val = (urlInp && urlInp.value.trim()) || '';
      if (!val) return;
      if (btn) { btn.disabled = true; btn.textContent = '⏳ Ajout…'; }
      if (msg) msg.textContent = 'Analyse de la fiche produit Amazon…';
      try {
        const payload = { url: val };
        if (cibleInp && cibleInp.value) payload.prix_cible = parseFloat(cibleInp.value);
        const rep = await appelService('POST', '/amazon/ajouter', payload);
        if (rep && rep.ok) {
          if (urlInp) urlInp.value = '';
          if (cibleInp) cibleInp.value = '';
          if (msg) msg.textContent = '✅ Article ajouté à la surveillance des prix.';
          rendreArticlesAmazon(rep.articles || []);
        } else {
          if (msg) msg.textContent = '⚠️ ' + ((rep && rep.erreur) || 'Impossible d\u2019ajouter cet article.');
        }
      } catch (err) {
        if (msg) msg.textContent = 'Erreur : ' + (err.message || err);
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = '+ Surveiller'; }
      }
    });
  }

  if ($('btn-amz-actualiser-prix')) {
    $('btn-amz-actualiser-prix').addEventListener('click', async function () {
      const btn = $('btn-amz-actualiser-prix');
      const msg = $('amz-message');
      btn.disabled = true;
      btn.textContent = '⏳ Vérification…';
      if (msg) msg.textContent = 'Actualisation des prix sur Amazon.fr…';
      try {
        const rep = await appelService('POST', '/amazon/actualiser', {});
        if (rep && rep.ok) {
          rendreArticlesAmazon(rep.articles || []);
          if (msg) msg.textContent = `✅ Vérification terminée (${rep.nb_actualises || 0} prix mis à jour).`;
        }
      } catch (err) {
        if (msg) msg.textContent = 'Erreur actualisation : ' + (err.message || err);
      } finally {
        btn.disabled = false;
        btn.textContent = '↻ Actualiser les prix';
      }
    });
  }
}

// ==================== Recherche vocale (Capture directe sur le micro du navigateur -> WAV 16 kHz) ====================
let voixEnEcoute = false;
let voixArreterManuel = null;

function afficherToastVocal(texte, persistant) {
  let toast = $('toast-recherche-vocale');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'toast-recherche-vocale';
    toast.className = 'toast-vocal';
    document.body.appendChild(toast);
  }
  toast.textContent = texte;
  toast.classList.add('visible');
  clearTimeout(toast._timer);
  if (!persistant) {
    toast._timer = setTimeout(function () {
      toast.classList.remove('visible');
    }, 3400);
  }
}

function appliquerTexteVocal(cibleId, actionSpec, texte) {
  const champ = $(cibleId);
  if (!champ || !texte) return;
  champ.value = texte;
  champ.focus();
  champ.dispatchEvent(new Event('input', { bubbles: true }));
  if (!actionSpec) return;
  if (actionSpec.startsWith('form:')) {
    const f = $(actionSpec.slice(5));
    if (f) f.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  } else if (actionSpec.startsWith('click:')) {
    const b = $(actionSpec.slice(6));
    if (b) b.click();
  }
}

function reechantillonnerPcm16k(chunks, tauxOrigine) {
  let totalLen = 0;
  for (let i = 0; i < chunks.length; i++) totalLen += chunks[i].length;
  const fusion = new Float32Array(totalLen);
  let off = 0;
  for (let i = 0; i < chunks.length; i++) {
    fusion.set(chunks[i], off);
    off += chunks[i].length;
  }
  const cibleRate = 16000;
  if (tauxOrigine === cibleRate) return fusion;
  const ratio = tauxOrigine / cibleRate;
  const nouvLen = Math.max(1, Math.round(fusion.length / ratio));
  const out = new Float32Array(nouvLen);
  for (let i = 0; i < nouvLen; i++) {
    const pos = i * ratio;
    const idx = Math.floor(pos);
    const frac = pos - idx;
    const a = fusion[idx] || 0;
    const b = fusion[Math.min(idx + 1, fusion.length - 1)] || 0;
    out[i] = a + (b - a) * frac;
  }
  return out;
}

function encoderWavPcm16(samples, sampleRate) {
  const dataLen = samples.length * 2;
  const buf = new ArrayBuffer(44 + dataLen);
  const view = new DataView(buf);
  const ecrireStr = function (offset, str) {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };
  ecrireStr(0, 'RIFF');
  view.setUint32(4, 36 + dataLen, true);
  ecrireStr(8, 'WAVE');
  ecrireStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  ecrireStr(36, 'data');
  view.setUint32(40, dataLen, true);
  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }
  return new Blob([buf], { type: 'audio/wav' });
}

async function choisirContraintesMicroPhysique() {
  const base = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
  try {
    if (navigator.mediaDevices && navigator.mediaDevices.enumerateDevices) {
      const devs = await navigator.mediaDevices.enumerateDevices();
      const physique = (devs || []).find(function (d) {
        if (!d || d.kind !== 'audioinput' || !d.deviceId || d.deviceId === 'default' || d.deviceId === 'communications') return false;
        const lbl = (d.label || '').trim();
        if (!lbl) return false;
        return !/voicewave|easeus|voicemeeter|vb-audio|steam streaming|oculus|virtual desktop|cable output/i.test(lbl);
      });
      if (physique && physique.deviceId) {
        return { audio: Object.assign({ deviceId: { ideal: physique.deviceId } }, base) };
      }
    }
  } catch (_) {}
  return { audio: base };
}

function enregistrerAudioNavigateur() {
  return new Promise(async function (resolve, reject) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      reject(new Error('Accès microphone indisponible dans ce navigateur.'));
      return;
    }
    let stream = null;
    try {
      const contraintes = await choisirContraintesMicroPhysique();
      try {
        stream = await navigator.mediaDevices.getUserMedia(contraintes);
      } catch (_) {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      }
    } catch (err) {
      reject(new Error('Microphone refusé ou introuvable (' + (err.name || err.message) + ').'));
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const ctx = new AudioCtx();
    const src = ctx.createMediaStreamSource(stream);
    const proc = ctx.createScriptProcessor(4096, 1, 1);
    const gainZero = ctx.createGain();
    gainZero.gain.value = 0;
    const chunks = [];
    const debut = Date.now();
    let bruitFond = 0.004;
    let nbCalib = 0;
    let sommeCalib = 0;
    let dureeParoleCumuleeMs = 0;
    let paroleDetectee = false;
    let dernierSonTs = debut;
    let fini = false;

    const terminer = function () {
      if (fini) return;
      fini = true;
      voixArreterManuel = null;
      try { proc.disconnect(); gainZero.disconnect(); src.disconnect(); } catch (_) {}
      try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (_) {}
      const sr = ctx.sampleRate || 48000;
      try { ctx.close(); } catch (_) {}
      const pcm16k = reechantillonnerPcm16k(chunks, sr);
      resolve(encoderWavPcm16(pcm16k, 16000));
    };

    voixArreterManuel = terminer;

    proc.onaudioprocess = function (ev) {
      if (fini) return;
      const input = ev.inputBuffer.getChannelData(0);
      chunks.push(new Float32Array(input));
      const dureeBlocMs = (input.length / (ctx.sampleRate || 48000)) * 1000;
      let sum = 0;
      for (let i = 0; i < input.length; i++) sum += input[i] * input[i];
      const rms = Math.sqrt(sum / input.length);
      const maintenant = Date.now();
      const ecoule = maintenant - debut;

      // Vumètre visuel en temps réel pour confirmer que le micro capte bien la voix
      const barres = rms > 0.08 ? '▁▃▅▇█' : (rms > 0.04 ? '▁▃▅▇' : (rms > 0.015 ? '▁▃▅' : (rms > 0.005 ? '▁▃' : '▁')));
      afficherToastVocal('🎙️ Écoute… ' + barres + '  (parlez puis pause, ou cliquez sur le micro)', true);

      // Période de grâce 500 ms (anti-clic souris + calibration bruit ambiant)
      if (ecoule < 500) {
        nbCalib++;
        sommeCalib += rms;
        bruitFond = Math.max(0.002, Math.min(0.03, sommeCalib / Math.max(1, nbCalib)));
      } else {
        const seuil = Math.max(0.015, bruitFond * 2.5);
        if (rms > seuil) {
          dureeParoleCumuleeMs += dureeBlocMs;
          dernierSonTs = maintenant;
          if (dureeParoleCumuleeMs >= 250) {
            paroleDetectee = true;
          }
        }
      }

      if (paroleDetectee && (maintenant - dernierSonTs) > 1900 && ecoule > 1200) {
        terminer();
      } else if (!paroleDetectee && ecoule > 12000) {
        terminer();
      } else if (ecoule > 25000) {
        terminer();
      }
    };

    src.connect(proc);
    proc.connect(gainZero);
    gainZero.connect(ctx.destination);
  });
}

async function transcrireWavLocal(wavBlob) {
  const j = await jetonService(false);
  const headers = { 'Content-Type': 'audio/wav' };
  if (j) headers['X-Jeton-Page'] = j;
  const r = await fetch(SERVICE + '/voix/transcrire?langue=fr-FR', {
    method: 'POST',
    headers: headers,
    body: wavBlob
  });
  const data = await r.json().catch(function () { return {}; });
  if (data && data.ok && data.texte) {
    return data.texte;
  }
  throw new Error((data && data.erreur) || 'Aucune parole reconnue.');
}

function initialiserRechercheVocale() {
  document.querySelectorAll('.btn-micro').forEach(function (btn) {
    if (btn.dataset.microInit) return;
    btn.dataset.microInit = '1';
    btn.addEventListener('click', async function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (voixEnEcoute) {
        if (typeof voixArreterManuel === 'function') voixArreterManuel();
        return;
      }
      voixEnEcoute = true;
      btn.classList.add('en-ecoute');
      afficherToastVocal('🎙️ Écoute… ▁ (parlez près du micro)', true);
      try {
        const wavBlob = await enregistrerAudioNavigateur();
        afficherToastVocal('⏳ Transcription en français (Whisper)…', true);
        const texte = await transcrireWavLocal(wavBlob);
        afficherToastVocal('🎙️ « ' + texte + ' »');
        appliquerTexteVocal(btn.dataset.microCible, btn.dataset.microAction, texte);
      } catch (err) {
        afficherToastVocal('⚠️ ' + (err.message || 'Impossible de reconnaître la voix'));
      } finally {
        voixEnEcoute = false;
        voixArreterManuel = null;
        btn.classList.remove('en-ecoute');
      }
    });
  });
}

async function chargerAvatarGoogleProfil() {
  const av = $('avatar');
  if (!av) return;
  try {
    const r = await fetch(SERVICE + '/profil/avatar?t=' + Date.now());
    if (r.ok) {
      const blob = await r.blob();
      if (blob && blob.size > 200) {
        av.textContent = '';
        const img = document.createElement('img');
        img.src = URL.createObjectURL(blob);
        img.alt = 'Avatar profil';
        img.className = 'avatar-img-profil';
        img.style.cssText = 'width:100%; height:100%; border-radius:50%; object-fit:cover; display:block;';
        av.appendChild(img);
        return;
      }
    }
    // Secours Google si présent
    const j = await jetonService(false);
    const headers = j ? { 'X-Jeton-Page': j } : {};
    const rG = await fetch(SERVICE + '/google/avatar', { headers: headers });
    if (!rG.ok) return;
    const blobG = await rG.blob();
    if (!blobG || blobG.size < 200) return;
    const urlObj = URL.createObjectURL(blobG);
    av.textContent = '';
    const img = document.createElement('img');
    img.src = urlObj;
    img.alt = 'Compte Google';
    img.className = 'avatar-img-google';
    img.style.cssText = 'width:100%; height:100%; border-radius:50%; object-fit:cover; display:block;';
    av.appendChild(img);
  } catch (_) {}
}

// ==================== Synchronisation Compte Google (Raccourcis & Favoris) ====================
let googleSyncProfils = [];
let googleSyncConfig = null;
let googleSyncEnCours = false;

async function synchroniserNoeudsFavoris(parentId, items) {
  if (!chrome.bookmarks || !parentId || !Array.isArray(items) || !items.length) return 0;
  let ajoutes = 0;
  const existants = await chrome.bookmarks.getChildren(parentId);
  const urlsExistantes = new Set();
  const dossiersExistants = new Map();
  existants.forEach(function (n) {
    if (n.url) {
      urlsExistantes.add(n.url);
    } else if (n.title) {
      dossiersExistants.set(n.title.toLowerCase(), n.id);
    }
  });

  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (!it) continue;
    if (it.type === 'url' && it.url) {
      if (!urlsExistantes.has(it.url)) {
        try {
          await chrome.bookmarks.create({ parentId: parentId, title: it.nom || it.url, url: it.url });
          urlsExistantes.add(it.url);
          ajoutes++;
        } catch (_) {}
      }
    } else if (it.type === 'folder' && it.nom) {
      const cle = it.nom.toLowerCase();
      let dossierId = dossiersExistants.get(cle);
      if (!dossierId) {
        try {
          const cree = await chrome.bookmarks.create({ parentId: parentId, title: it.nom });
          dossierId = cree && cree.id;
          if (dossierId) dossiersExistants.set(cle, dossierId);
        } catch (_) {}
      }
      if (dossierId && Array.isArray(it.children) && it.children.length) {
        ajoutes += await synchroniserNoeudsFavoris(dossierId, it.children);
      }
    }
  }
  return ajoutes;
}

async function lancerSynchroGoogle(silencieux) {
  if (googleSyncEnCours) return;
  const sel = $('google-sync-profil');
  const statut = $('google-sync-statut');
  const badge = $('google-sync-badge');
  const btn = $('btn-google-sync-lancer');
  const optFav = $('google-sync-opt-favoris');
  const optTuiles = $('google-sync-opt-tuiles');
  const optAuto = $('google-sync-opt-auto');

  const profilId = (sel && sel.value) || (googleSyncConfig && googleSyncConfig.profil) || 'Default';
  const faireFav = optFav ? optFav.checked : true;
  const faireTuiles = optTuiles ? optTuiles.checked : true;
  const autoSync = optAuto ? optAuto.checked : true;

  googleSyncEnCours = true;
  if (btn) {
    btn.disabled = true;
    btn.textContent = '⏳ Synchronisation…';
  }
  if (statut && !silencieux) {
    statut.textContent = 'Lecture des raccourcis et favoris de votre compte Google…';
  }

  try {
    const rep = await appelService('GET', '/google/raccourcis?profil=' + encodeURIComponent(profilId));
    if (!rep || !rep.ok) {
      if (statut) statut.textContent = (rep && rep.erreur) || 'Impossible de lire les favoris Google Chrome.';
      return;
    }

    let nbAjoutesFav = 0;
    if (faireFav && typeof chrome !== 'undefined' && chrome.bookmarks) {
      const arbre = await chrome.bookmarks.getTree();
      const racines = (arbre && arbre[0] && arbre[0].children) || [];
      const barreId = racines[0] && racines[0].id;
      const autresId = racines[1] && racines[1].id;
      if (barreId && Array.isArray(rep.barre_favoris)) {
        nbAjoutesFav += await synchroniserNoeudsFavoris(barreId, rep.barre_favoris);
      }
      if (autresId && Array.isArray(rep.autres_favoris) && rep.autres_favoris.length) {
        nbAjoutesFav += await synchroniserNoeudsFavoris(autresId, rep.autres_favoris);
      }
    }

    if (faireTuiles && Array.isArray(rep.tuiles) && rep.tuiles.length) {
      const actuelles = Array.isArray(reglages.tuiles) ? reglages.tuiles.slice() : [];
      const vues = new Set();
      const fusion = [];
      // Conserve d'abord l'ordre personnalisé par l'utilisateur
      actuelles.forEach(function (t) {
        if (t && t.url && !vues.has(t.url)) {
          vues.add(t.url);
          fusion.push(t);
        }
      });
      // Ajoute ensuite les éventuels nouveaux raccourcis Google non présents
      rep.tuiles.forEach(function (t) {
        if (t && t.url && !vues.has(t.url) && fusion.length < 24) {
          vues.add(t.url);
          fusion.push({ nom: t.nom || t.url, url: t.url });
        }
      });
      reglages.tuiles = fusion.slice(0, 24);
      await sauver();
      afficherTuiles();
    }

    afficherFavoris();

    const maintenant = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    const emailAff = rep.email || rep.nom_profil || profilId;
    await appelService('POST', '/google/config', {
      profil: profilId,
      auto_sync: autoSync,
      importer_barre_favoris: faireFav,
      importer_tuiles: faireTuiles,
      derniere_synchro: maintenant,
      email: emailAff
    });

    try {
      await chrome.storage.local.set({ googleSyncDernierTs: { profil: profilId, ts: rep.modifie_ts || 0 } });
    } catch (_) {}

    if (badge) {
      badge.textContent = '☁️ ' + emailAff + ' · synchro ' + maintenant;
    }
    if (statut) {
      const detailAjout = nbAjoutesFav > 0 ? (' (' + nbAjoutesFav + ' nouveau' + (nbAjoutesFav > 1 ? 'x' : '') + ' importé' + (nbAjoutesFav > 1 ? 's' : '') + ')') : ' (déjà à jour)';
      statut.textContent = '✅ Synchronisé avec ' + emailAff + ' : ' + rep.nb_tuiles + ' raccourcis accueil, ' + rep.nb_total + ' favoris Google' + detailAjout + '.';
    }
  } catch (err) {
    if (statut && !silencieux) {
      statut.textContent = 'Erreur de synchronisation : ' + (err.message || err);
    }
  } finally {
    googleSyncEnCours = false;
    if (btn) {
      btn.disabled = false;
      btn.textContent = '🔄 Synchroniser maintenant';
    }
  }
}

async function initialiserGoogleSync() {
  const panneau = $('google-sync-panneau');
  const sel = $('google-sync-profil');
  const badge = $('google-sync-badge');
  const statut = $('google-sync-statut');
  const optFav = $('google-sync-opt-favoris');
  const optTuiles = $('google-sync-opt-tuiles');
  const optAuto = $('google-sync-opt-auto');
  if (!panneau || !sel) return;

  const basculerPanneau = function () {
    panneau.hidden = !panneau.hidden;
  };
  if ($('btn-google-sync-toggle')) $('btn-google-sync-toggle').addEventListener('click', basculerPanneau);
  if ($('btn-google-sync-rapide')) $('btn-google-sync-rapide').addEventListener('click', basculerPanneau);
  if ($('btn-google-sync-fermer')) $('btn-google-sync-fermer').addEventListener('click', function () { panneau.hidden = true; });
  if ($('btn-google-sync-lancer')) $('btn-google-sync-lancer').addEventListener('click', function () { lancerSynchroGoogle(false); });

  const sauverOptions = function () {
    try {
      appelService('POST', '/google/config', {
        profil: sel.value,
        auto_sync: optAuto ? optAuto.checked : true,
        importer_barre_favoris: optFav ? optFav.checked : true,
        importer_tuiles: optTuiles ? optTuiles.checked : true
      });
    } catch (_) {}
  };
  sel.addEventListener('change', sauverOptions);
  if (optFav) optFav.addEventListener('change', sauverOptions);
  if (optTuiles) optTuiles.addEventListener('change', sauverOptions);
  if (optAuto) optAuto.addEventListener('change', sauverOptions);

  try {
    const rep = await appelService('GET', '/google/profils');
    if (!rep || !rep.ok) return;
    googleSyncProfils = rep.profils || [];
    googleSyncConfig = rep.config || {};

    sel.innerHTML = '';
    if (!googleSyncProfils.length) {
      const o = document.createElement('option');
      o.value = '';
      o.textContent = 'Aucun profil Google Chrome détecté sur ce PC';
      sel.appendChild(o);
      if ($('btn-google-sync-lancer')) $('btn-google-sync-lancer').disabled = true;
      if (statut) statut.textContent = 'Connectez votre compte dans Google Chrome sur ce PC pour synchroniser vos raccourcis.';
      return;
    }

    googleSyncProfils.forEach(function (p) {
      const o = document.createElement('option');
      o.value = p.id;
      const libCompte = p.email ? (p.email + ' (' + p.nom + ')') : p.nom;
      o.textContent = libCompte + ' — ' + p.nb_raccourcis_barre + ' raccourcis · ' + p.nb_total_favoris + ' favoris';
      sel.appendChild(o);
    });

    if (googleSyncConfig.profil && googleSyncProfils.some(function (p) { return p.id === googleSyncConfig.profil; })) {
      sel.value = googleSyncConfig.profil;
    }
    if (optFav && typeof googleSyncConfig.importer_barre_favoris === 'boolean') optFav.checked = googleSyncConfig.importer_barre_favoris;
    if (optTuiles && typeof googleSyncConfig.importer_tuiles === 'boolean') optTuiles.checked = googleSyncConfig.importer_tuiles;
    if (optAuto && typeof googleSyncConfig.auto_sync === 'boolean') optAuto.checked = googleSyncConfig.auto_sync;

    const profilActif = googleSyncProfils.find(function (p) { return p.id === sel.value; }) || googleSyncProfils[0];
    if (badge && profilActif) {
      const emailAff = profilActif.email || profilActif.nom;
      badge.textContent = googleSyncConfig.derniere_synchro
        ? ('☁️ ' + emailAff + ' · synchro ' + googleSyncConfig.derniere_synchro)
        : ('☁️ ' + emailAff + ' disponible');
    }

    // Synchronisation automatique si activée et si de nouveaux raccourcis sont présents dans Chrome
    if (googleSyncConfig.auto_sync !== false && profilActif) {
      let dernier = null;
      try {
        const st = await chrome.storage.local.get('googleSyncDernierTs');
        dernier = st && st.googleSyncDernierTs;
      } catch (_) {}
      if (!dernier || dernier.profil !== profilActif.id || (dernier.ts || 0) < (profilActif.modifie_ts || 0)) {
        lancerSynchroGoogle(true);
      }
    }
  } catch (_) {}
}

// ==================== Système de Journalisation (Logs) ====================
async function chargerEtatLogs() {
  try {
    const rep = await appelService('GET', '/logs/etat');
    if (!rep) return;
    const estActif = !!rep.actif;
    if ($('logs-statut-badge')) {
      const pt = $('logs-point');
      if (pt) {
        pt.className = 'point ' + (estActif ? 'vert' : 'rouge');
      }
    }
    if ($('logs-texte-statut')) {
      $('logs-texte-statut').textContent = estActif ? 'Actif' : 'Inactif';
    }
    if ($('btn-basculer-logs')) {
      $('btn-basculer-logs').textContent = estActif ? 'Désactiver' : 'Activer';
      $('btn-basculer-logs').style.background = estActif ? '#221515' : '#152215';
      $('btn-basculer-logs').style.color = estActif ? '#ff8080' : '#80ff80';
    }
    if ($('logs-taille-info')) {
      const ko = Math.round((rep.taille_octets || 0) / 1024);
      $('logs-taille-info').textContent = `Fichier : logs/service.log (${ko} Ko, ${rep.lignes || 0} lignes)`;
    }
    actualiserLogs();
  } catch (err) {
    console.warn('Erreur chargement état logs:', err);
  }
}

async function basculerLogs() {
  try {
    await appelService('POST', '/logs/basculer');
    chargerEtatLogs();
  } catch (err) {
    console.error('Erreur bascule logs:', err);
  }
}

async function actualiserLogs() {
  try {
    const zone = $('logs-visualiseur') || $('logs-zone-texte');
    if (!zone) return;
    const rep = await appelService('GET', '/logs/lire?lignes=200');
    if (rep) {
      let texte = rep.contenu;
      if (texte === undefined && rep.lignes) {
        texte = rep.lignes.join('\n');
      }
      texte = texte || '(Aucun log enregistré pour l\u2019instant)';
      if ('value' in zone) {
        zone.value = texte;
      } else {
        zone.textContent = texte;
      }
      zone.scrollTop = zone.scrollHeight;
    }
  } catch (err) {
    console.warn('Erreur lecture logs:', err);
  }
}

async function viderLogs() {
  if (!confirm('Voulez-vous vraiment vider le journal des logs ?')) return;
  try {
    await appelService('POST', '/logs/vider');
    chargerEtatLogs();
  } catch (err) {
    console.error('Erreur vidage logs:', err);
  }
}

function copierLogs() {
  const zone = $('logs-visualiseur') || $('logs-zone-texte');
  if (!zone) return;
  const texte = ('value' in zone ? zone.value : zone.textContent) || '';
  if (!texte) return;
  navigator.clipboard.writeText(texte).then(function () {
    const btn = $('btn-copier-logs');
    if (btn) {
      const txt = btn.textContent;
      btn.textContent = '✅ Copié !';
      setTimeout(function () { btn.textContent = txt; }, 1500);
    }
  });
}

// Capture des erreurs d'interface pour le journal
window.addEventListener('error', function (e) {
  try {
    appelService('POST', '/logs/consigner', {
      source: 'interface',
      message: `${e.message} (${e.filename}:${e.lineno}:${e.colno})`,
      niveau: 'error'
    });
  } catch (_) {}
});

window.addEventListener('unhandledrejection', function (e) {
  try {
    appelService('POST', '/logs/consigner', {
      source: 'interface',
      message: `Rejet de promesse non géré : ${String(e.reason && (e.reason.message || e.reason))}`,
      niveau: 'error'
    });
  } catch (_) {}
});

appliquerPersoLocalDom();
demarrer();


// Plans des chaînes & packs opérateurs (Free, Orange, Bouygues) + vérification / remplacement auto par Gemini si lien HS
(function () {
  function initPlansOperateurs() {
    const sel = document.getElementById('cfg-plan-chaines-operateur');
    const btnIci = document.getElementById('btn-voir-plan-operateur');
    const btnExt = document.getElementById('btn-ouvrir-plan-operateur');
    const btnGem = document.getElementById('btn-gemini-plan-operateur');
    const statut = document.getElementById('statut-plan-operateur');
    if (!sel) return;

    function majStatut(txt, couleur) {
      if (!statut) return;
      statut.textContent = txt || '';
      statut.style.color = couleur || '';
    }

    function opCourant() {
      const opt = sel.options[sel.selectedIndex];
      return (opt && opt.dataset && opt.dataset.op) || 'free';
    }

    // Charger les URLs les plus récentes mémorisées par le service
    if (typeof window.appelService === 'function') {
      window.appelService('GET', '/guidetv/plans-operateurs').then(function (rep) {
        if (!rep || !rep.ok || !rep.plans) return;
        Array.from(sel.options).forEach(function (opt) {
          const op = opt.dataset && opt.dataset.op;
          if (op && rep.plans[op] && rep.plans[op].url) {
            opt.value = rep.plans[op].url;
          }
        });
      }).catch(function () {});
    }

    async function verifierEtOuvrir(mode, forcerRecherche) {
      const opt = sel.options[sel.selectedIndex];
      const op = opCourant();
      let url = sel.value;
      const titre = (opt && opt.textContent) || 'Plan des chaînes';

      if (btnIci) btnIci.disabled = true;
      if (btnExt) btnExt.disabled = true;
      if (btnGem) btnGem.disabled = true;
      majStatut(forcerRecherche ? 'Recherche du dernier PDF officiel avec Gemini…' : 'Vérification du lien PDF…', '#9ca3af');

      try {
        if (typeof window.appelService === 'function') {
          const rep = await window.appelService('POST', '/guidetv/plans-operateurs/verifier', {
            operateur: op,
            forcer_recherche: Boolean(forcerRecherche)
          });
          if (rep && rep.url) {
            url = rep.url;
            if (opt) opt.value = url;
          }
          if (rep && rep.mis_a_jour) {
            majStatut('✓ Lien HS remplacé automatiquement par Gemini !', '#86efac');
          } else if (rep && rep.ok) {
            majStatut('✓ Lien officiel vérifié.', '#86efac');
          } else {
            majStatut('⚠ ' + ((rep && rep.erreur) || 'Lien indisponible'), '#fca5a5');
            if (forcerRecherche) return;
          }
        }
      } catch (_) {
        majStatut('', '');
      } finally {
        if (btnIci) btnIci.disabled = false;
        if (btnExt) btnExt.disabled = false;
        if (btnGem) btnGem.disabled = false;
      }

      if (!url || mode === 'check') return;
      if (mode === 'ici' && typeof window.ouvrirDansBrowser === 'function') {
        window.ouvrirDansBrowser(url, titre.split('—')[0].trim() + ' · Chaînes', true);
      } else {
        window.open(url, '_blank', 'noopener');
      }
    }

    if (btnIci) btnIci.addEventListener('click', function () { verifierEtOuvrir('ici', false); });
    if (btnExt) btnExt.addEventListener('click', function () { verifierEtOuvrir('ext', false); });
    if (btnGem) btnGem.addEventListener('click', function () { verifierEtOuvrir('check', true); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initPlansOperateurs);
  else initPlansOperateurs();
})();
