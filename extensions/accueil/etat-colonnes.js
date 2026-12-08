// Applique tout de suite l'état replié des colonnes (copie dans localStorage) pour éviter un saut à l'affichage.
(function () {
  try {
    var e = JSON.parse(localStorage.getItem('colonnes') || '{}');
    if (e.gauche) { document.documentElement.classList.add('sans-gauche'); }
    if (e.droite) { document.documentElement.classList.add('sans-droite'); }
  } catch (x) { /* rien */ }
})();
