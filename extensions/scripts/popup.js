function matchMotif(url, pattern) {
  if (!url || !pattern) return false;
  if (pattern === '<all_urls>') return true;
  try {
    const escapeRegex = (str) => str.replace(/([.*+?^=!:${}()|\[\]\/\\])/g, '\\$1');
    const regexStr = '^' + pattern.split('*').map(escapeRegex).join('.*') + '$';
    return new RegExp(regexStr).test(url);
  } catch (e) {
    return false;
  }
}

async function initialiser() {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  const activeTab = tabs[0] || {};
  const url = activeTab.url || '';
  
  const elUrl = document.getElementById('url-site');
  const elNb = document.getElementById('nb-scripts-site');
  const elListe = document.getElementById('liste-scripts-onglet');
  const elTotal = document.getElementById('resume-total');

  try {
    const host = url ? new URL(url).hostname : 'Page interne';
    elUrl.textContent = host;
  } catch (e) {
    elUrl.textContent = url.slice(0, 35) + '...';
  }

  chrome.runtime.sendMessage({ action: 'getScripts' }, (res) => {
    const scripts = (res && res.scripts) || [];
    elTotal.innerHTML = `<strong>${scripts.length}</strong> script(s) installé(s) au total`;

    const matchants = scripts.filter(s => (s.matches || []).some(m => matchMotif(url, m)));
    elNb.textContent = matchants.filter(s => s.actif !== false).length;

    if (matchants.length === 0) {
      elListe.innerHTML = '<div class="discret" style="font-size:11px; padding: 4px 0;">Aucun script configuré pour ce site.</div>';
      return;
    }

    elListe.innerHTML = '';
    for (const s of matchants) {
      const item = document.createElement('div');
      item.className = 'element-script';
      item.innerHTML = `
        <div>
          <div class="nom-script">${s.nom || s.id}</div>
          <div class="desc-script">${s.description || ''}</div>
        </div>
        <label class="interrupteur">
          <input type="checkbox" ${s.actif !== false ? 'checked' : ''} data-id="${s.id}">
          <span></span>
        </label>
      `;
      const input = item.querySelector('input');
      input.addEventListener('change', async () => {
        s.actif = input.checked;
        await fetch('http://127.0.0.1:9223/scripts/activer', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ nom: s.id, actif: input.checked })
        }).catch(() => {});
        chrome.runtime.sendMessage({ action: 'recharger' });
        elNb.textContent = matchants.filter(x => x.actif !== false).length;
      });
      elListe.appendChild(item);
    }
  });

  document.getElementById('ouvrir-accueil').addEventListener('click', () => {
    chrome.tabs.create({ url: 'chrome://newtab#scripts' });
  });
}

document.addEventListener('DOMContentLoaded', initialiser);
