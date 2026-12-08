/**
 * Module Navigateur - Bouton Écran CRT pour les sous-titres vidéo en direct
 * Permet d'activer / désactiver les sous-titres en 1 seul clic depuis la barre d'outils.
 */

const SERVICE_LOCAL = 'http://127.0.0.1:9223';

async function lireEtat() {
  try {
    const res = await chrome.storage.local.get(['sousTitresFrActifs', 'sousTitresLangueCible']);
    const actif = typeof res.sousTitresFrActifs === 'boolean' ? res.sousTitresFrActifs : true;
    const cible = res.sousTitresLangueCible || 'fr';
    return { actif, cible };
  } catch (_) {
    return { actif: true, cible: 'fr' };
  }
}

async function majAffichageAction(actif) {
  try {
    if (actif) {
      await chrome.action.setBadgeText({ text: 'ON' });
      await chrome.action.setBadgeBackgroundColor({ color: '#ffffff' });
      if (chrome.action.setBadgeTextColor) await chrome.action.setBadgeTextColor({ color: '#000000' }).catch(() => {});
      await chrome.action.setTitle({ title: 'Sous-titres vidéo : ACTIFS (cliquer pour couper)' });
    } else {
      await chrome.action.setBadgeText({ text: 'OFF' });
      await chrome.action.setBadgeBackgroundColor({ color: '#272a30' });
      if (chrome.action.setBadgeTextColor) await chrome.action.setBadgeTextColor({ color: '#d4d8dd' }).catch(() => {});
      await chrome.action.setTitle({ title: 'Sous-titres vidéo : COUPÉS (cliquer pour activer)' });
    }
  } catch (_) {}
}

async function basculerEtat(forcerEtat = null) {
  const actuel = await lireEtat();
  const nouvelEtat = forcerEtat !== null ? Boolean(forcerEtat) : !actuel.actif;

  await chrome.storage.local.set({ sousTitresFrActifs: nouvelEtat });
  await majAffichageAction(nouvelEtat);

  // Couper la boucle audio locale si désactivé
  if (!nouvelEtat) {
    try {
      fetch(SERVICE_LOCAL + '/soustitres/loopback/arreter', { method: 'POST' }).catch(() => {});
    } catch (_) {}
  }

  // Notifier tous les onglets web ouverts
  try {
    const tabs = await chrome.tabs.query({});
    for (const tab of tabs) {
      if (tab.id && tab.url && /^https?:\/\//i.test(tab.url)) {
        // Envoi message standard
        chrome.tabs.sendMessage(tab.id, {
          type: 'MAJ_SOUS_TITRES_FR',
          actif: nouvelEtat,
          cible: actuel.cible
        }).catch(() => {});

        // Injection postMessage direct pour réactivité immédiate dans le DOM
        chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: (etat) => {
            window.postMessage({
              source: 'nm-barre-verticale',
              type: 'NM_ST_TOGGLE',
              force: etat
            }, '*');
          },
          args: [nouvelEtat]
        }).catch(() => {});
      }
    }
  } catch (_) {}

  return nouvelEtat;
}

// Clic direct sur l'icône Écran CRT dans la barre d'outils
chrome.action.onClicked.addListener(async (tab) => {
  await basculerEtat();
});

// Initialisation au démarrage et lors de l'installation
chrome.runtime.onStartup.addListener(async () => {
  const etat = await lireEtat();
  await majAffichageAction(etat.actif);
});

chrome.runtime.onInstalled.addListener(async () => {
  const etat = await lireEtat();
  await majAffichageAction(etat.actif);
});

// Écoute des changements de storage synchronisés (par exemple si modifié via traducteur)
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.sousTitresFrActifs) {
    majAffichageAction(Boolean(changes.sousTitresFrActifs.newValue));
  }
});

// Écoute des messages internes
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || !msg.type) return false;

  if (msg.type === 'GET_ETAT_SOUS_TITRES') {
    lireEtat().then(e => sendResponse(e));
    return true;
  }

  if (msg.type === 'SET_ETAT_SOUS_TITRES') {
    basculerEtat(Boolean(msg.actif)).then(res => sendResponse({ ok: true, actif: res }));
    return true;
  }
});

// Initialisation immédiate
lireEtat().then(e => majAffichageAction(e.actif));
