/**
 * Module Navigateur - Popup Capture & Impression
 */

const btnPageEntiere = document.getElementById('btn-page-entiere');
const btnImprimer = document.getElementById('btn-imprimer');
const btnPdf = document.getElementById('btn-pdf');
const divStatut = document.getElementById('statut');

function afficherStatut(message, type = 'info', fichier = null) {
  divStatut.style.display = 'flex';
  divStatut.className = 'statut ' + type;

  if (fichier) {
    divStatut.innerHTML = `<span>${message}</span> <div><a id="lien-ouvrir">Ouvrir</a><a id="lien-dossier">Dossier</a></div>`;
    document.getElementById('lien-ouvrir')?.addEventListener('click', () => {
      chrome.runtime.sendMessage({ type: 'OUVRIR_FICHIER', chemin: fichier });
    });
    document.getElementById('lien-dossier')?.addEventListener('click', () => {
      chrome.runtime.sendMessage({ type: 'OUVRIR_DOSSIER', chemin: fichier });
    });
  } else {
    divStatut.textContent = message;
  }
}

function desactiverBoutons(bloquer) {
  btnPageEntiere.disabled = bloquer;
  btnImprimer.disabled = bloquer;
  btnPdf.disabled = bloquer;
}

btnPageEntiere.addEventListener('click', async () => {
  desactiverBoutons(true);
  afficherStatut('Capture pleine page en cours...', 'info');

  chrome.runtime.sendMessage({ type: 'ACTION_CAPTURE_PAGE', complete: true, format_pdf: false }, (rep) => {
    desactiverBoutons(false);
    if (rep && rep.ok) {
      afficherStatut('Capture enregistrée !', 'succes', rep.chemin);
      setTimeout(() => window.close(), 3000);
    } else {
      afficherStatut(rep?.erreur || 'Erreur lors de la capture.', 'erreur');
    }
  });
});

btnImprimer.addEventListener('click', async () => {
  desactiverBoutons(true);
  afficherStatut('Ouverture de l\'impression...', 'info');

  chrome.runtime.sendMessage({ type: 'ACTION_IMPRIMER_PAGE' }, (rep) => {
    window.close();
  });
});

btnPdf.addEventListener('click', async () => {
  desactiverBoutons(true);
  afficherStatut('Génération du PDF complet...', 'info');

  chrome.runtime.sendMessage({ type: 'ACTION_CAPTURE_PAGE', complete: true, format_pdf: true }, (rep) => {
    desactiverBoutons(false);
    if (rep && rep.ok) {
      afficherStatut('Document PDF créé !', 'succes', rep.chemin);
      setTimeout(() => window.close(), 3000);
    } else {
      afficherStatut(rep?.erreur || 'Erreur lors de l\'export PDF.', 'erreur');
    }
  });
});
