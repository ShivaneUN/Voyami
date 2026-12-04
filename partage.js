// ==========================================================
//  PARTAGE.JS — la fenêtre « Partager » (seulement pour l'organisateur)
//  Nom du voyage, qui peut le voir, afficher ou non les prix.
// ==========================================================
(function () {
  if (!window.Nuage) return; // le bouton n'apparaît que pour l'organisateur
  const MODES = [["prive", "Privé"], ["lien", "Avec le lien"], ["public", "Public"]];
  let boite = null, mode = "public", prix = true, budget = true, dernierFocus = null;

  const lien = () => location.origin + location.pathname + "?v=" + encodeURIComponent(SLUG_VOYAGE);

  function dessiner() {
    boite.querySelector("[data-modes]").innerHTML = MODES.map(([v, t]) =>
      `<button type="button" role="radio" aria-checked="${v === mode}" data-mode="${v}">${t}</button>`).join("");
    boite.querySelector("[data-avec-lien]").hidden = mode === "prive";
    boite.querySelector("[data-prix]").setAttribute("aria-checked", String(prix));
    boite.querySelector("[data-budget]").setAttribute("aria-checked", String(budget));
  }

  function ouvrir(ev) {
    dernierFocus = ev && ev.currentTarget;
    mode = INFO_VOYAGE.visibilite || "public";
    prix = INFO_VOYAGE.afficher_prix !== false;
    budget = INFO_VOYAGE.afficher_budget !== false;
    boite = document.createElement("div");
    boite.className = "fenetre-voile";
    boite.innerHTML = `
      <div class="fenetre partage" role="dialog" aria-modal="true" aria-labelledby="pTitre">
        <div class="fenetre-haut">
          <button type="button" class="lien-texte" data-fermer>Annuler</button>
          <h2 id="pTitre">Partager</h2>
          <button type="button" class="lien-texte" data-ok>OK</button>
        </div>
        <div class="fenetre-corps">
          <div class="champ">
            <label for="pNom">Nom du voyage</label>
            <input id="pNom" class="saisie" maxlength="80" value="">
          </div>
          <div class="champ">
            <span id="pQui">Qui peut voir ce voyage ?</span>
            <div class="segments" role="radiogroup" aria-labelledby="pQui" data-modes></div>
          </div>
          <div class="partage-avec-lien" data-avec-lien>
            <div class="partage-lien">
              <span class="partage-url"></span>
              <button type="button" class="bouton fonce petit" data-copier>Copier</button>
            </div>
          </div>
          <div class="partage-avec-lien">
            <p class="partage-sous-titre">Ce que voient les visiteurs</p>
            <div class="partage-ligne">
              <span id="pPrix">Afficher les prix</span>
              <button type="button" class="interrupteur" role="switch" aria-labelledby="pPrix" data-prix><span></span></button>
            </div>
            <div class="partage-ligne">
              <span id="pBudget">Afficher le budget total</span>
              <button type="button" class="interrupteur" role="switch" aria-labelledby="pBudget" data-budget><span></span></button>
            </div>
          </div>
          <p class="partage-erreur" role="alert"></p>
          <button type="button" class="lien-texte danger" data-supprimer>Supprimer ce voyage</button>
        </div>
      </div>`;
    document.body.appendChild(boite);
    boite.querySelector("#pNom").value = INFO_VOYAGE.titre || "";
    boite.querySelector(".partage-url").textContent = lien().replace(/^https?:\/\//, "");
    dessiner();
    boite.querySelector("#pNom").focus();

    boite.addEventListener("click", async (e) => {
      if (e.target === boite || e.target.closest("[data-fermer]")) return fermer();
      const m = e.target.closest("[data-mode]");
      if (m) { mode = m.dataset.mode; dessiner(); return; }
      if (e.target.closest("[data-prix]")) { prix = !prix; dessiner(); return; }
      if (e.target.closest("[data-budget]")) { budget = !budget; dessiner(); return; }
      const c = e.target.closest("[data-copier]");
      if (c) {
        try { await navigator.clipboard.writeText(lien()); c.textContent = "Copié"; }
        catch (x) { prompt("Copie ce lien :", lien()); }
        return;
      }
      if (e.target.closest("[data-ok]")) return enregistrer();
      if (e.target.closest("[data-supprimer]")) return supprimer();
    });
    boite.addEventListener("keydown", (e) => { if (e.key === "Escape") fermer(); });
  }

  function fermer() {
    if (!boite) return;
    boite.remove(); boite = null;
    if (dernierFocus) dernierFocus.focus({ preventScroll: true });
  }

  async function enregistrer() {
    const titre = boite.querySelector("#pNom").value.trim().slice(0, 80) || INFO_VOYAGE.titre || "Voyage";
    try {
      await Nuage.majVoyage(SLUG_VOYAGE, { titre, visibilite: mode, afficher_prix: prix, afficher_budget: budget });
      INFO_VOYAGE = { titre, visibilite: mode, afficher_prix: prix, afficher_budget: budget };
      fermer();
      dessinerTout();
    } catch (x) {
      boite.querySelector(".partage-erreur").textContent = "Pas enregistré. Vérifie ta connexion et réessaie.";
    }
  }

  async function supprimer() {
    if (!confirm("Supprimer « " + (INFO_VOYAGE.titre || "ce voyage") + " » ? Ses étapes seront effacées pour de bon.")) return;
    try { await Nuage.supprimerVoyage(SLUG_VOYAGE); location.href = "accueil.html"; }
    catch (x) { boite.querySelector(".partage-erreur").textContent = "Le voyage n'a pas pu être supprimé."; }
  }

  document.querySelectorAll("[data-partager]").forEach((b) => b.addEventListener("click", ouvrir));
})();
