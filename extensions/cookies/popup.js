// Navigateur maison — Gestionnaire de Cookies (voir, filtrer, éditer, importer, exporter, supprimer)

(function () {
  'use strict';

  const $ = function (id) { return document.getElementById(id); };

  if (location.search.includes('tab=1')) {
    document.body.classList.add('plein-ecran');
    const btnAg = $('btn-agrandir');
    if (btnAg) btnAg.style.display = 'none';
  }

  let urlOnglet = '';
  let domaineOnglet = '';
  let tousLesCookies = [];
  let cookiesFiltres = [];
  let clesCochees = new Set();
  let cookieSelectionne = null;
  let modeNouveau = false;
  let formatExport = 'json';
  let timerToast = null;

  function cleCookie(c) {
    return [c.storeId || '0', c.domain || '', c.path || '/', c.name || ''].join('|');
  }

  function urlPourCookie(c) {
    const proto = c.secure ? 'https://' : 'http://';
    const dom = (c.domain || domaineOnglet || 'localhost').replace(/^\./, '');
    const p = (c.path && c.path.startsWith('/')) ? c.path : '/';
    return proto + dom + p;
  }

  function afficherToast(texte, estErreur) {
    const el = $('msg-statut');
    if (!el) return;
    el.textContent = texte || '';
    el.className = 'toast' + (estErreur ? ' err' : '');
    clearTimeout(timerToast);
    if (texte) {
      timerToast = setTimeout(function () { el.textContent = ''; }, 3200);
    }
  }

  function tsVersDateHeure(ts) {
    if (!ts) return { date: '', heure: '' };
    const d = new Date(ts * 1000);
    if (Number.isNaN(d.getTime())) return { date: '', heure: '' };
    const pad = function (n) { return String(n).padStart(2, '0'); };
    return {
      date: d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()),
      heure: pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds())
    };
  }

  function dateHeureVersTs(dateStr, heureStr) {
    if (!dateStr) return undefined;
    const h = heureStr || '23:59:59';
    const d = new Date(dateStr + 'T' + h);
    if (Number.isNaN(d.getTime())) return undefined;
    return Math.floor(d.getTime() / 1000);
  }

  function remplirEditeur(c) {
    cookieSelectionne = c;
    modeNouveau = !c;
    if (!c) {
      $('ed-nom').value = '';
      $('ed-domaine').value = domaineOnglet || '';
      $('ed-chemin').value = '/';
      $('ed-samesite').value = 'unspecified';
      const demain = tsVersDateHeure(Math.floor(Date.now() / 1000) + 86400 * 30);
      $('ed-exp-date').value = demain.date;
      $('ed-exp-heure').value = demain.heure;
      $('ed-hostonly').checked = true;
      $('ed-session').checked = false;
      $('ed-secure').checked = urlOnglet.startsWith('https://');
      $('ed-httponly').checked = false;
      $('ed-valeur').value = '';
      majChampsExpiration();
      return;
    }

    $('ed-nom').value = c.name || '';
    $('ed-domaine').value = c.domain || '';
    $('ed-chemin').value = c.path || '/';
    $('ed-samesite').value = c.sameSite || 'unspecified';
    const dh = tsVersDateHeure(c.expirationDate);
    $('ed-exp-date').value = dh.date;
    $('ed-exp-heure').value = dh.heure;
    $('ed-hostonly').checked = Boolean(c.hostOnly);
    $('ed-session').checked = Boolean(c.session);
    $('ed-secure').checked = Boolean(c.secure);
    $('ed-httponly').checked = Boolean(c.httpOnly);
    $('ed-valeur').value = c.value || '';
    majChampsExpiration();
  }

  function majChampsExpiration() {
    const estSess = $('ed-session').checked;
    $('ed-exp-date').disabled = estSess;
    $('ed-exp-heure').disabled = estSess;
  }

  function afficherTableau() {
    const tbody = $('corps-cookies');
    const q = ($('champ-filtre').value || '').trim().toLowerCase();
    cookiesFiltres = tousLesCookies.filter(function (c) {
      if (!q) return true;
      return (c.name || '').toLowerCase().includes(q)
        || (c.value || '').toLowerCase().includes(q)
        || (c.domain || '').toLowerCase().includes(q);
    });

    $('lib-compteur').textContent = '(' + cookiesFiltres.length + (cookiesFiltres.length !== tousLesCookies.length ? ' / ' + tousLesCookies.length : '') + ')';

    if (!cookiesFiltres.length) {
      tbody.innerHTML = '<tr><td colspan="11" class="vide">Aucun cookie trouvé.</td></tr>';
      return;
    }

    const selCle = cookieSelectionne ? cleCookie(cookieSelectionne) : '';
    tbody.innerHTML = '';

    cookiesFiltres.forEach(function (c) {
      const k = cleCookie(c);
      const tr = document.createElement('tr');
      if (k === selCle) tr.className = 'selectionnee';

      const taille = (c.name ? c.name.length : 0) + (c.value ? c.value.length : 0);
      const expTxt = c.session ? 'Session' : (c.expirationDate ? String(Math.floor(c.expirationDate)) : '—');
      const ssTxt = c.sameSite === 'no_restriction' ? 'N' : (c.sameSite === 'lax' ? 'L' : (c.sameSite === 'strict' ? 'S' : ''));

      const tdChk = document.createElement('td');
      tdChk.className = 'col-chk';
      const chk = document.createElement('input');
      chk.type = 'checkbox';
      chk.checked = clesCochees.has(k);
      chk.addEventListener('click', function (ev) {
        ev.stopPropagation();
        if (chk.checked) clesCochees.add(k);
        else clesCochees.delete(k);
      });
      tdChk.appendChild(chk);

      const vals = [
        { cls: 'col-nom', txt: c.name || '' },
        { cls: 'col-val', txt: c.value || '' },
        { cls: 'col-dom', txt: c.domain || '' },
        { cls: 'col-path', txt: c.path || '/' },
        { cls: 'col-exp', txt: expTxt },
        { cls: 'col-sz', txt: String(taille) },
        { cls: 'col-flag', txt: c.hostOnly ? '✓' : '' },
        { cls: 'col-flag', txt: c.httpOnly ? '✓' : '' },
        { cls: 'col-flag', txt: c.secure ? '✓' : '' },
        { cls: 'col-flag', txt: ssTxt }
      ];

      tr.appendChild(tdChk);
      vals.forEach(function (v) {
        const td = document.createElement('td');
        td.className = v.cls;
        td.textContent = v.txt;
        td.title = v.txt;
        tr.appendChild(td);
      });

      tr.addEventListener('click', function () {
        remplirEditeur(c);
        tbody.querySelectorAll('tr.selectionnee').forEach(function (r) { r.classList.remove('selectionnee'); });
        tr.classList.add('selectionnee');
      });

      tbody.appendChild(tr);
    });
  }

  async function chargerCookies(garderSelection) {
    const voirTous = $('chk-tous-sites').checked;
    try {
      if (!voirTous) {
        const paramsUrl = new URLSearchParams(location.search);
        const paramCible = paramsUrl.get('url');
        if (paramCible && /^https?:\/\//i.test(paramCible)) {
          urlOnglet = paramCible;
        } else {
          const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
          const tab = tabs && tabs[0];
          urlOnglet = (tab && tab.url && /^https?:\/\//i.test(tab.url)) ? tab.url : '';
        }

        if (urlOnglet) {
          const u = new URL(urlOnglet);
          domaineOnglet = u.hostname;
          $('lib-domaine').textContent = domaineOnglet;
          const parUrl = await chrome.cookies.getAll({ url: urlOnglet });
          // Ajouter aussi les cookies du domaine racine s'il y en a sur d'autres chemins
          const parties = domaineOnglet.split('.');
          const racine = parties.length >= 2 ? parties.slice(-2).join('.') : domaineOnglet;
          const parDom = await chrome.cookies.getAll({ domain: racine });
          const map = new Map();
          (parUrl || []).concat(parDom || []).forEach(function (c) {
            map.set(cleCookie(c), c);
          });
          tousLesCookies = Array.from(map.values());
        } else {
          domaineOnglet = '';
          $('lib-domaine').textContent = 'Page système (cocher « Tous les sites »)';
          tousLesCookies = [];
        }
      } else {
        $('lib-domaine').textContent = 'Tous les sites du navigateur';
        tousLesCookies = await chrome.cookies.getAll({});
      }

      tousLesCookies.sort(function (a, b) {
        return (a.domain || '').localeCompare(b.domain || '') || (a.name || '').localeCompare(b.name || '');
      });

      // Par défaut, cocher tous les cookies du site actif
      if (!garderSelection) {
        clesCochees = new Set(tousLesCookies.map(cleCookie));
      } else {
        const existantes = new Set(tousLesCookies.map(cleCookie));
        clesCochees.forEach(function (k) { if (!existantes.has(k)) clesCochees.delete(k); });
      }

      if (cookieSelectionne) {
        const kSel = cleCookie(cookieSelectionne);
        cookieSelectionne = tousLesCookies.find(function (c) { return cleCookie(c) === kSel; }) || null;
      }
      if (!cookieSelectionne && tousLesCookies.length) {
        remplirEditeur(tousLesCookies[0]);
      } else if (!tousLesCookies.length) {
        remplirEditeur(null);
      }

      afficherTableau();
    } catch (e) {
      afficherToast('Erreur lecture cookies : ' + (e.message || e), true);
    }
  }

  // Enregistrement d'un cookie (création ou modification)
  async function enregistrerCookieCourant() {
    const nom = $('ed-nom').value.trim();
    const domSaisi = $('ed-domaine').value.trim();
    const chemin = $('ed-chemin').value.trim() || '/';
    const valeur = $('ed-valeur').value;
    const hostOnly = $('ed-hostonly').checked;
    const session = $('ed-session').checked;
    const secure = $('ed-secure').checked;
    const httpOnly = $('ed-httponly').checked;
    const sameSite = $('ed-samesite').value || 'unspecified';

    if (!nom) {
      afficherToast('Le nom du cookie est requis.', true);
      return;
    }
    const domPropre = (domSaisi || domaineOnglet || '').replace(/^\./, '');
    if (!domPropre) {
      afficherToast('Domaine requis.', true);
      return;
    }

    try {
      // Si renommage ou changement de domaine/chemin, supprimer l'ancien d'abord
      if (cookieSelectionne && !modeNouveau) {
        if (cookieSelectionne.name !== nom || cookieSelectionne.domain !== domSaisi || cookieSelectionne.path !== chemin) {
          await chrome.cookies.remove({
            url: urlPourCookie(cookieSelectionne),
            name: cookieSelectionne.name,
            storeId: cookieSelectionne.storeId
          });
        }
      }

      const details = {
        url: (secure ? 'https://' : 'http://') + domPropre + (chemin.startsWith('/') ? chemin : '/' + chemin),
        name: nom,
        value: valeur,
        path: chemin,
        secure: secure,
        httpOnly: httpOnly,
        sameSite: sameSite
      };
      if (!hostOnly) {
        details.domain = domSaisi.startsWith('.') ? domSaisi : '.' + domPropre;
      }
      if (!session) {
        const ts = dateHeureVersTs($('ed-exp-date').value, $('ed-exp-heure').value);
        if (ts) details.expirationDate = ts;
      }
      if (cookieSelectionne && cookieSelectionne.storeId) {
        details.storeId = cookieSelectionne.storeId;
      }

      const cree = await chrome.cookies.set(details);
      if (cree) {
        cookieSelectionne = cree;
        modeNouveau = false;
        afficherToast('✓ Cookie enregistré');
        await chargerCookies(true);
      } else {
        afficherToast('Impossible d’enregistrer ce cookie (vérifier Secure / SameSite).', true);
      }
    } catch (e) {
      afficherToast('Erreur : ' + (e.message || e), true);
    }
  }

  // Suppression des cookies cochés (ou sélectionné)
  async function supprimerCookiesSelectionnes() {
    let cibles = cookiesFiltres.filter(function (c) { return clesCochees.has(cleCookie(c)); });
    if (!cibles.length && cookieSelectionne) {
      cibles = [cookieSelectionne];
    }
    if (!cibles.length) {
      afficherToast('Aucun cookie sélectionné à supprimer.', true);
      return;
    }
    let nbSuppr = 0;
    for (let i = 0; i < cibles.length; i++) {
      const c = cibles[i];
      try {
        await chrome.cookies.remove({
          url: urlPourCookie(c),
          name: c.name,
          storeId: c.storeId
        });
        nbSuppr++;
      } catch (_) {}
    }
    cookieSelectionne = null;
    afficherToast('✓ ' + nbSuppr + ' cookie(s) supprimé(s)');
    await chargerCookies(false);
  }

  // Formatage Export (JSON, Netscape cookies.txt, Header Cookie)
  function cookiesAExporter() {
    const coches = cookiesFiltres.filter(function (c) { return clesCochees.has(cleCookie(c)); });
    return coches.length ? coches : cookiesFiltres;
  }

  function genererTexteExport(fmt) {
    const liste = cookiesAExporter();
    $('export-nb').textContent = String(liste.length);
    if (fmt === 'netscape') {
      const lignes = ['# Netscape HTTP Cookie File', '# Exporté par Navigateur maison'];
      liste.forEach(function (c) {
        const dom = c.hostOnly ? (c.domain || '').replace(/^\./, '') : ((c.domain || '').startsWith('.') ? c.domain : '.' + c.domain);
        const includeSub = c.hostOnly ? 'FALSE' : 'TRUE';
        const sec = c.secure ? 'TRUE' : 'FALSE';
        const exp = c.session ? '0' : String(Math.floor(c.expirationDate || 0));
        lignes.push([dom, includeSub, c.path || '/', sec, exp, c.name || '', c.value || ''].join('\t'));
      });
      return lignes.join('\n');
    }
    if (fmt === 'header') {
      return liste.map(function (c) { return c.name + '=' + c.value; }).join('; ');
    }
    // JSON standard compatible Cookie-Editor / EditThisCookie
    return JSON.stringify(liste.map(function (c) {
      return {
        domain: c.domain,
        expirationDate: c.expirationDate,
        hostOnly: c.hostOnly,
        httpOnly: c.httpOnly,
        name: c.name,
        path: c.path,
        sameSite: c.sameSite,
        secure: c.secure,
        session: c.session,
        storeId: c.storeId,
        value: c.value
      };
    }), null, 2);
  }

  function majModaleExport(fmt) {
    formatExport = fmt;
    $('btn-fmt-json').classList.toggle('primary', fmt === 'json');
    $('btn-fmt-netscape').classList.toggle('primary', fmt === 'netscape');
    $('btn-fmt-header').classList.toggle('primary', fmt === 'header');
    $('zone-export-texte').value = genererTexteExport(fmt);
    $('export-msg').textContent = '';
  }

  // Import multi-format (JSON, Netscape cookies.txt, Header Cookie)
  async function executerImport(texteBrut) {
    const brut = (texteBrut || '').trim();
    if (!brut) {
      afficherToast('Rien à importer.', true);
      return;
    }

    const aImporter = [];
    // 1. JSON
    if (brut.startsWith('[') || brut.startsWith('{')) {
      try {
        const parsed = JSON.parse(brut);
        const tab = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.cookies) ? parsed.cookies : [parsed]);
        tab.forEach(function (it) {
          if (it && it.name) aImporter.push(it);
        });
      } catch (e) {
        afficherToast('JSON invalide : ' + e.message, true);
        return;
      }
    } else if (brut.includes('\t')) {
      // 2. Netscape cookies.txt
      brut.split(/\r?\n/).forEach(function (ligne) {
        const l = ligne.trim();
        if (!l || (l.startsWith('#') && !l.startsWith('#HttpOnly_'))) return;
        let httpOnly = false;
        let corps = l;
        if (corps.startsWith('#HttpOnly_')) {
          httpOnly = true;
          corps = corps.slice(10);
        }
        const cols = corps.split('\t');
        if (cols.length >= 7) {
          const dom = cols[0];
          const exp = parseInt(cols[4], 10) || 0;
          aImporter.push({
            domain: dom,
            hostOnly: cols[1].toUpperCase() !== 'TRUE',
            path: cols[2] || '/',
            secure: cols[3].toUpperCase() === 'TRUE',
            expirationDate: exp > 0 ? exp : undefined,
            session: exp <= 0,
            httpOnly: httpOnly,
            name: cols[5],
            value: cols.slice(6).join('\t')
          });
        }
      });
    } else {
      // 3. Header Cookie: a=1; b=2
      const sansPref = brut.replace(/^cookie:\s*/i, '');
      sansPref.split(';').forEach(function (paire) {
        const idx = paire.indexOf('=');
        if (idx > 0) {
          aImporter.push({
            domain: domaineOnglet,
            hostOnly: true,
            path: '/',
            secure: urlOnglet.startsWith('https://'),
            name: paire.slice(0, idx).trim(),
            value: paire.slice(idx + 1).trim()
          });
        }
      });
    }

    if (!aImporter.length) {
      afficherToast('Aucun cookie reconnu dans les données fournies.', true);
      return;
    }

    let okCount = 0;
    let errCount = 0;
    for (let i = 0; i < aImporter.length; i++) {
      const it = aImporter[i];
      const domBrut = String(it.domain || domaineOnglet || '').trim();
      const domPropre = domBrut.replace(/^\./, '');
      if (!domPropre || !it.name) { errCount++; continue; }
      const chemin = it.path && String(it.path).startsWith('/') ? String(it.path) : '/';
      const sec = Boolean(it.secure);
      const ssRaw = String(it.sameSite || 'unspecified').toLowerCase();
      const ss = (ssRaw === 'none' || ssRaw === 'no_restriction') ? 'no_restriction'
        : (ssRaw === 'lax' || ssRaw === 'strict' ? ssRaw : 'unspecified');
      const details = {
        url: (sec || ss === 'no_restriction' ? 'https://' : 'http://') + domPropre + chemin,
        name: String(it.name),
        value: String(it.value || ''),
        path: chemin,
        secure: sec || ss === 'no_restriction',
        httpOnly: Boolean(it.httpOnly),
        sameSite: ss
      };
      if (!it.hostOnly && domBrut) {
        details.domain = domBrut;
      }
      if (!it.session && it.expirationDate && Number(it.expirationDate) > 0) {
        details.expirationDate = Number(it.expirationDate);
      }
      try {
        const res = await chrome.cookies.set(details);
        if (res) okCount++;
        else errCount++;
      } catch (_) {
        errCount++;
      }
    }

    $('modale-import').hidden = true;
    $('zone-import-texte').value = '';
    afficherToast('✓ ' + okCount + ' cookie(s) importé(s)' + (errCount ? ' (' + errCount + ' ignoré(s))' : ''), okCount === 0);
    await chargerCookies(false);
  }

  // Événements UI
  $('champ-filtre').addEventListener('input', afficherTableau);
  $('chk-tous-sites').addEventListener('change', function () { chargerCookies(false); });
  $('ed-session').addEventListener('change', majChampsExpiration);

  $('chk-entete').addEventListener('change', function () {
    const val = $('chk-entete').checked;
    cookiesFiltres.forEach(function (c) {
      if (val) clesCochees.add(cleCookie(c));
      else clesCochees.delete(cleCookie(c));
    });
    afficherTableau();
  });

  $('btn-nouveau').addEventListener('click', function () {
    remplirEditeur(null);
    $('ed-nom').focus();
    afficherToast('Nouveau cookie prêt à être saisi');
  });

  $('btn-enregistrer').addEventListener('click', enregistrerCookieCourant);
  $('btn-supprimer').addEventListener('click', supprimerCookiesSelectionnes);

  $('btn-tout-sel').addEventListener('click', function () {
    cookiesFiltres.forEach(function (c) { clesCochees.add(cleCookie(c)); });
    $('chk-entete').checked = true;
    afficherTableau();
  });
  $('btn-aucun').addEventListener('click', function () {
    clesCochees.clear();
    $('chk-entete').checked = false;
    afficherTableau();
  });
  $('btn-reset').addEventListener('click', function () {
    remplirEditeur(cookieSelectionne);
    afficherToast('Modifications annulées');
  });

  $('btn-agrandir').addEventListener('click', function () {
    const cible = chrome.runtime.getURL('popup.html?tab=1' + (urlOnglet ? '&url=' + encodeURIComponent(urlOnglet) : ''));
    chrome.tabs.create({ url: cible });
  });

  // Modale Import
  $('btn-importer').addEventListener('click', function () {
    $('modale-import').hidden = false;
    $('zone-import-texte').focus();
  });
  $('btn-fermer-import').addEventListener('click', function () { $('modale-import').hidden = true; });
  $('btn-annuler-import').addEventListener('click', function () { $('modale-import').hidden = true; });
  $('btn-valider-import').addEventListener('click', function () { executerImport($('zone-import-texte').value); });
  $('input-import-fichier').addEventListener('change', function (e) {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = function () { $('zone-import-texte').value = String(reader.result || ''); };
    reader.readAsText(f);
    e.target.value = '';
  });

  // Modale Export
  $('btn-exporter').addEventListener('click', function () {
    majModaleExport(formatExport);
    $('modale-export').hidden = false;
  });
  $('btn-fermer-export').addEventListener('click', function () { $('modale-export').hidden = true; });
  $('btn-fmt-json').addEventListener('click', function () { majModaleExport('json'); });
  $('btn-fmt-netscape').addEventListener('click', function () { majModaleExport('netscape'); });
  $('btn-fmt-header').addEventListener('click', function () { majModaleExport('header'); });

  $('btn-copier-export').addEventListener('click', async function () {
    try {
      await navigator.clipboard.writeText($('zone-export-texte').value);
      $('export-msg').textContent = '✓ Copié dans le presse-papiers !';
    } catch (_) {
      $('zone-export-texte').select();
      document.execCommand('copy');
      $('export-msg').textContent = '✓ Copié !';
    }
  });
  $('btn-dl-export').addEventListener('click', function () {
    const ext = formatExport === 'json' ? 'json' : 'txt';
    const nomFichier = 'cookies-' + (domaineOnglet || 'navigateur') + '.' + ext;
    const blob = new Blob([$('zone-export-texte').value], { type: 'text/plain;charset=utf-8' });
    const urlBlob = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = urlBlob;
    a.download = nomFichier;
    a.click();
    setTimeout(function () { URL.revokeObjectURL(urlBlob); }, 1000);
    $('export-msg').textContent = '✓ Téléchargé : ' + nomFichier;
  });

  // Raccourci Ctrl+F pour filtrer rapidement
  window.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
      e.preventDefault();
      $('champ-filtre').focus();
      $('champ-filtre').select();
    } else if (e.key === 'Escape') {
      $('modale-import').hidden = true;
      $('modale-export').hidden = true;
    }
  });

  chargerCookies(false);
})();
