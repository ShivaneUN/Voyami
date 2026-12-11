// ==========================================================
//  TRADUCTEUR.JS — traduire un texte collé (gratuit)
//  Passe par /api/traduire (MyMemory, mis en cache).
//  Pas de photo ni de voix dans cette version.
// ==========================================================
(function () {
  const bouton = document.getElementById("tradBouton");
  const panneau = document.getElementById("tradPanneau");
  const convBouton = document.getElementById("convBouton");
  const convPanneau = document.getElementById("convPanneau");
  const de = document.getElementById("tradDe");
  const vers = document.getElementById("tradVers");
  const inverser = document.getElementById("tradInverser");
  const texte = document.getElementById("tradTexte");
  const resultat = document.getElementById("tradResultat");
  const copier = document.getElementById("tradCopier");
  const note = document.getElementById("tradNote");
  if (!bouton || !panneau) return;

  let minuterie = null;

  function fermer(b, p) {
    p.hidden = true;
    b.setAttribute("aria-expanded", "false");
  }

  bouton.addEventListener("click", () => {
    const ouvert = !panneau.hidden;
    panneau.hidden = ouvert;
    bouton.setAttribute("aria-expanded", ouvert ? "false" : "true");
    if (!ouvert) {
      fermer(convBouton, convPanneau);
      texte.focus();
    }
  });
  if (convBouton) {
    convBouton.addEventListener("click", () => fermer(bouton, panneau));
  }

  async function traduire() {
    const t = texte.value.trim();
    resultat.textContent = "";
    if (!t) return;
    if (de.value === vers.value) {
      note.textContent = "Choisis deux langues différentes.";
      return;
    }
    note.textContent = "Traduction en cours…";
    try {
      const adresse = "/api/traduire?de=" + encodeURIComponent(de.value) +
        "&vers=" + encodeURIComponent(vers.value) + "&texte=" + encodeURIComponent(t);
      const r = await fetch(adresse);
      const donnees = await r.json();
      if (!r.ok) throw new Error(donnees.erreur || "erreur");
      resultat.textContent = donnees.texte;
      note.textContent = "Traduction gratuite et automatique : elle peut être imprécise, surtout pour les phrases courtes.";
    } catch (e) {
      note.textContent = e.message && e.message !== "erreur" ? e.message : "Traduction impossible pour le moment. Réessaie plus tard.";
    }
  }

  // On attend une courte pause avant de traduire, pour ne pas envoyer chaque lettre
  texte.addEventListener("input", () => {
    clearTimeout(minuterie);
    minuterie = setTimeout(traduire, 700);
  });
  de.addEventListener("change", traduire);
  vers.addEventListener("change", traduire);
  inverser.addEventListener("click", () => {
    const a = de.value;
    de.value = vers.value;
    vers.value = a;
    traduire();
  });
  copier.addEventListener("click", async () => {
    if (!resultat.textContent) return;
    try {
      await navigator.clipboard.writeText(resultat.textContent);
      note.textContent = "Traduction copiée.";
    } catch (e) {
      note.textContent = "Copie impossible sur cet appareil.";
    }
  });
})();
