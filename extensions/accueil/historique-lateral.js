// Panneau latéral Historique fonctionnel (remplace le panneau History Clusters vide d'Ungoogled Chromium)

(function () {
  'use strict';

  const champQ = document.getElementById('champ-q');
  const btnClear = document.getElementById('btn-clear');
  const btnRafraichir = document.getElementById('btn-rafraichir');
  const btnOuvrirComplet = document.getElementById('btn-ouvrir-complet');
  const listeWrap = document.getElementById('liste-wrap');

  let timerRech = null;

  function formaterHeure(ts) {
    const d = new Date(ts || Date.now());
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  function libelleJour(ts) {
    const d = new Date(ts || Date.now());
    const auj = new Date();
    const debutAuj = new Date(auj.getFullYear(), auj.getMonth(), auj.getDate()).getTime();
    const debutItem = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const diffJ = Math.round((debutAuj - debutItem) / 86400000);
    const fmt = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    if (diffJ === 0) return "Aujourd'hui — " + fmt;
    if (diffJ === 1) return 'Hier — ' + fmt;
    return fmt.charAt(0).toUpperCase() + fmt.slice(1);
  }

  function hoteDe(url) {
    try { return new URL(url).hostname.replace(/^www\./i, ''); } catch (_) { return ''; }
  }

  function urlFavicon(url) {
    try {
      return chrome.runtime.getURL('/_favicon/?pageUrl=' + encodeURIComponent(url) + '&size=32');
    } catch (_) {
      return '';
    }
  }

  function chargerHistorique() {
    const q = (champQ.value || '').trim();
    btnClear.hidden = !q;

    chrome.history.search({
      text: q,
      startTime: 0,
      maxResults: 350
    }, function (items) {
      listeWrap.innerHTML = '';
      if (!Array.isArray(items) || !items.length) {
        listeWrap.innerHTML = '<div class="vide">Aucun résultat dans l\'historique.</div>';
        return;
      }

      let dernierGroupe = '';
      const frag = document.createDocumentFragment();

      for (const it of items) {
        if (!it || !it.url) continue;
        const grp = libelleJour(it.lastVisitTime);
        if (grp !== dernierGroupe) {
          dernierGroupe = grp;
          const h = document.createElement('div');
          h.className = 'groupe-titre';
          h.textContent = grp;
          frag.appendChild(h);
        }

        const lig = document.createElement('div');
        lig.className = 'item';
        lig.title = (it.title || it.url) + '\n' + it.url;

        const hr = document.createElement('span');
        hr.className = 'item-heure';
        hr.textContent = formaterHeure(it.lastVisitTime);

        const img = document.createElement('img');
        img.className = 'item-fav';
        img.src = urlFavicon(it.url);
        img.alt = '';

        const txt = document.createElement('div');
        txt.className = 'item-txt';
        const t1 = document.createElement('div');
        t1.className = 'item-titre';
        t1.textContent = it.title || it.url;
        const t2 = document.createElement('div');
        t2.className = 'item-dom';
        t2.textContent = hoteDe(it.url) || it.url;
        txt.appendChild(t1);
        txt.appendChild(t2);

        const btnSup = document.createElement('button');
        btnSup.type = 'button';
        btnSup.className = 'item-sup';
        btnSup.textContent = '✕';
        btnSup.title = 'Retirer de l\'historique';
        btnSup.addEventListener('click', function (ev) {
          ev.stopPropagation();
          chrome.history.deleteUrl({ url: it.url }, chargerHistorique);
        });

        lig.addEventListener('click', function (ev) {
          if (ev.ctrlKey || ev.metaKey || ev.button === 1) {
            chrome.tabs.create({ url: it.url, active: false });
          } else {
            chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
              if (tabs && tabs[0] && tabs[0].id) {
                chrome.tabs.update(tabs[0].id, { url: it.url });
              } else {
                chrome.tabs.create({ url: it.url, active: true });
              }
            });
          }
        });
        lig.addEventListener('auxclick', function (ev) {
          if (ev.button === 1) {
            ev.preventDefault();
            chrome.tabs.create({ url: it.url, active: false });
          }
        });

        lig.appendChild(hr);
        lig.appendChild(img);
        lig.appendChild(txt);
        lig.appendChild(btnSup);
        frag.appendChild(lig);
      }

      listeWrap.appendChild(frag);
    });
  }

  champQ.addEventListener('input', function () {
    clearTimeout(timerRech);
    timerRech = setTimeout(chargerHistorique, 140);
  });

  btnClear.addEventListener('click', function () {
    champQ.value = '';
    chargerHistorique();
    champQ.focus();
  });

  btnRafraichir.addEventListener('click', chargerHistorique);

  btnOuvrirComplet.addEventListener('click', function () {
    chrome.tabs.create({ url: 'chrome://history', active: true });
  });

  if (chrome.history && chrome.history.onVisited) {
    chrome.history.onVisited.addListener(function () {
      clearTimeout(timerRech);
      timerRech = setTimeout(chargerHistorique, 400);
    });
  }
  if (chrome.history && chrome.history.onVisitRemoved) {
    chrome.history.onVisitRemoved.addListener(chargerHistorique);
  }

  chargerHistorique();
})();
