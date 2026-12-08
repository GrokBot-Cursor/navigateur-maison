// Navigateur maison - fenêtre du bloqueur (clic sur l'icône). Aussi ouverte en arrière-plan par le
// service local (popup.html?api=1) pour lire ou changer les réglages via window.bloqueurApi.
'use strict';

window.bloqueurApi = function (message) { return chrome.runtime.sendMessage(message); };

const modePage = new URLSearchParams(location.search).has('api');
let ongletActuel = null;
let siteActuel = '';
let ongletZones = 'site'; // 'site' | 'tous'

const SVG_X = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';

function $(id) { return document.getElementById(id); }

function nombre(n) { return Number(n || 0).toLocaleString('fr-FR'); }

function creerLigneZone(site, z) {
  const item = document.createElement('div');
  item.className = 'zone-item';

  const txt = document.createElement('div');
  txt.className = 'zone-texte';

  const lib = document.createElement('div');
  lib.className = 'zone-lib';
  lib.textContent = z.libelle || z.selecteur;
  lib.title = z.selecteur;

  const sel = document.createElement('div');
  sel.className = 'zone-sel';
  sel.textContent = z.selecteur;
  sel.title = z.selecteur;

  txt.appendChild(lib);
  txt.appendChild(sel);

  const btnSuppr = document.createElement('button');
  btnSuppr.type = 'button';
  btnSuppr.className = 'zone-suppr';
  btnSuppr.title = 'Supprimer ce filtre et réafficher la zone';
  btnSuppr.innerHTML = SVG_X;
  btnSuppr.addEventListener('click', async function () {
    await window.bloqueurApi({ type: 'supprimerZonePerso', site: site, id: z.id, selecteur: z.selecteur });
    await afficherZones();
  });

  item.appendChild(txt);
  item.appendChild(btnSuppr);
  return item;
}

async function afficherZones() {
  const rep = await window.bloqueurApi({ type: 'zonesPerso', site: siteActuel });
  const zonesSite = (rep && Array.isArray(rep.zones)) ? rep.zones : [];
  const tousSites = (rep && Array.isArray(rep.tousSites)) ? rep.tousSites : [];
  const totalTous = tousSites.reduce(function (acc, g) { return acc + (g.zones ? g.zones.length : 0); }, 0);

  $('nb-zones-site').textContent = String(zonesSite.length);
  $('nb-zones-tous').textContent = String(totalTous);
  $('tab-zones-site').classList.toggle('actif', ongletZones === 'site');
  $('tab-zones-tous').classList.toggle('actif', ongletZones === 'tous');

  const conteneur = $('liste-zones');
  conteneur.innerHTML = '';

  if (ongletZones === 'site') {
    $('pied-zones-site').hidden = zonesSite.length === 0 || !siteActuel;
    if (!siteActuel) {
      conteneur.innerHTML = '<div class="zones-vide">Ouvrez un site web pour filtrer des zones.</div>';
      return;
    }
    if (!zonesSite.length) {
      conteneur.innerHTML = '<div class="zones-vide">Aucune zone filtrée sur ce site. Cliquez sur « Filtrer une zone » pour masquer un encart.</div>';
      return;
    }
    zonesSite.forEach(function (z) {
      conteneur.appendChild(creerLigneZone(siteActuel, z));
    });
  } else {
    $('pied-zones-site').hidden = true;
    if (!tousSites.length) {
      conteneur.innerHTML = '<div class="zones-vide">Aucune zone personnalisée enregistrée pour le moment.</div>';
      return;
    }
    tousSites.forEach(function (groupe) {
      const ent = document.createElement('div');
      ent.className = 'zone-site-entete';
      const nomS = document.createElement('span');
      nomS.textContent = groupe.site + ' (' + groupe.zones.length + ')';
      const btnTout = document.createElement('button');
      btnTout.type = 'button';
      btnTout.className = 'btn-lien-danger';
      btnTout.textContent = 'Effacer';
      btnTout.addEventListener('click', async function () {
        await window.bloqueurApi({ type: 'effacerZonesSite', site: groupe.site });
        await afficherZones();
      });
      ent.appendChild(nomS);
      ent.appendChild(btnTout);
      conteneur.appendChild(ent);

      groupe.zones.forEach(function (z) {
        conteneur.appendChild(creerLigneZone(groupe.site, z));
      });
    });
  }
}

async function afficher() {
  const e = await window.bloqueurApi({ type: 'etat' });
  $('actif').checked = !!e.actif;
  $('sous-etat').textContent = e.actif ? 'Protection active' : 'Bloqueur coupé partout';
  $('total').textContent = nombre(e.compteur && e.compteur.total);
  $('depuis').textContent = e.compteur ? 'depuis le ' + new Date(e.compteur.depuis).toLocaleDateString('fr-FR') : '';
  const infos = e.infos || {};
  const t = infos.totaux || {};
  $('listes').textContent = infos.date
    ? 'Listes du ' + new Date(infos.date).toLocaleString('fr-FR') + ' · ' + nombre(t.blocage) + ' règles · ' + nombre(t.generiques) + ' masquages'
    : 'Listes : en cours de préparation…';
  $('erreur').textContent = (e.erreurs && e.erreurs.length) ? e.erreurs[e.erreurs.length - 1] : '';

  if (ongletActuel && /^https?:/.test(ongletActuel.url || '')) {
    const s = await window.bloqueurApi({ type: 'siteDe', url: ongletActuel.url });
    siteActuel = s.site || '';
    $('bloc-site').hidden = false;
    $('site').textContent = siteActuel;
    $('bloques-site').textContent = nombre(s.bloques);
    $('couper').textContent = s.coupe ? 'Réactiver' : 'Couper sur ce site';
    $('couper').classList.toggle('coupe', !!s.coupe);
    $('couper').dataset.coupe = s.coupe ? '1' : '';
    $('couper').dataset.site = siteActuel;
  } else {
    siteActuel = '';
    $('bloc-site').hidden = true;
    ongletZones = 'tous';
  }
  await afficherZones();
}

async function demarrer() {
  if (modePage) {
    document.body.classList.add('page');
  } else {
    const onglets = await chrome.tabs.query({ active: true, currentWindow: true });
    ongletActuel = onglets[0] || null;
  }

  $('actif').addEventListener('change', async function () {
    await window.bloqueurApi({ type: 'actif', actif: $('actif').checked });
    if (ongletActuel) { chrome.tabs.reload(ongletActuel.id); }
    afficher();
  });

  $('couper').addEventListener('click', async function () {
    const b = $('couper');
    await window.bloqueurApi({ type: 'site', site: b.dataset.site, couper: !b.dataset.coupe });
    if (ongletActuel) { chrome.tabs.reload(ongletActuel.id); }
    afficher();
  });

  $('filtrer-zone').addEventListener('click', async function () {
    if (!ongletActuel) return;
    const rep = await window.bloqueurApi({ type: 'demarrerSelecteurZone', tabId: ongletActuel.id });
    if (rep && rep.ok) {
      window.close();
    } else {
      $('erreur').textContent = (rep && rep.erreur) || 'Impossible de filtrer sur cette page.';
    }
  });

  $('tab-zones-site').addEventListener('click', function () {
    ongletZones = 'site';
    afficherZones();
  });

  $('tab-zones-tous').addEventListener('click', function () {
    ongletZones = 'tous';
    afficherZones();
  });

  $('btn-effacer-zones-site').addEventListener('click', async function () {
    if (!siteActuel) return;
    await window.bloqueurApi({ type: 'effacerZonesSite', site: siteActuel });
    await afficherZones();
  });

  $('remise').addEventListener('click', async function () {
    await window.bloqueurApi({ type: 'remiseCompteur' });
    afficher();
  });

  await afficher();
  window.bloqueurPret = true;
}

demarrer();
