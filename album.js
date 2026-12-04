// ==========================================================
//  ALBUM.JS — l'album photo et les commentaires de chaque étape
//  Les photos et les commentaires sont gardés en ligne par
//  Cloudflare (voir nuage.js et worker.js).
// ==========================================================
(function () {
  if (!window.Nuage) return;

  const CLE_MES_COMS = "voyamiMesCommentaires"; // les commentaires écrits depuis ce navigateur
  const CLE_NOM = "voyamiMonPrenom";
  const MAX_PHOTOS = 30;
  const $ = (id) => document.getElementById(id);

  let pret = false;       // Cloudflare a répondu
  let etapeCle = "";      // l'étape affichée
  let photos = [];        // photos de l'étape
  let epinglee = null;    // id de la photo choisie pour le commentaire
  let tour = 0;           // évite qu'un vieux chargement écrase le plus récent
  let enAttente = null;

  // ---------- Outils ----------
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // Chaque étape a sa clé : « cambodge/siem-reap »
  const cleEtape = (nom) => SLUG_VOYAGE + "/" + Nuage.cle(nom || "etape", 80);
  function nouvelId() {
    if (crypto.randomUUID) return crypto.randomUUID();
    const b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
    return h.slice(0, 8) + "-" + h.slice(8, 12) + "-" + h.slice(12, 16) + "-" + h.slice(16, 20) + "-" + h.slice(20);
  }
  const nouveauJeton = () => [...crypto.getRandomValues(new Uint8Array(24))].map((x) => x.toString(16).padStart(2, "0")).join("");
  function lireMesComs() { try { return JSON.parse(localStorage.getItem(CLE_MES_COMS)) || {}; } catch (e) { return {}; } }
  function garderMesComs(m) { try { localStorage.setItem(CLE_MES_COMS, JSON.stringify(m)); } catch (e) {} }
  function ilYa(date) {
    const s = Math.max(0, (Date.now() - new Date(date).getTime()) / 1000);
    if (s < 60) return "à l'instant";
    if (s < 3600) return "il y a " + Math.floor(s / 60) + " min";
    if (s < 86400) return "il y a " + Math.floor(s / 3600) + " h";
    if (s < 172800) return "hier";
    return new Date(date).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
  }
  const croix = (couleur) => `<svg width="10" height="10" viewBox="0 0 14 14" aria-hidden="true"><path d="M2 2l10 10M12 2L2 12" stroke="${couleur}" stroke-width="2.4" stroke-linecap="round"/></svg>`;

  // ---------- L'album ----------
  async function chargerPhotos(cle) { try { return await Nuage.listerPhotos(cle); } catch (e) { return []; } }
  function dessinerPhotos() {
    const orga = Nuage.organisateur;
    const grille = $("albumGrille");
    if (!photos.length) {
      grille.innerHTML = `<p class="vide">Pas encore de photo.</p>`;
    } else {
      grille.innerHTML = photos.map((p) => {
        const on = p.id === epinglee;
        const outils = orga ? `
          <button type="button" class="photo-suppr" data-suppr-photo="${esc(p.id)}" aria-label="Supprimer cette photo"><span>${croix("#b91c1c")}</span></button>
          <button type="button" class="photo-privee${p.privee ? " oui" : ""}" data-privee="${esc(p.id)}" aria-pressed="${p.privee}" aria-label="${p.privee ? "Photo privée, la rendre visible" : "Rendre cette photo privée"}">
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 5.5V4a3 3 0 0 1 6 0v1.5M2.5 5.5h7v5h-7z" stroke="currentColor" stroke-width="1.4" fill="none" stroke-linejoin="round"/></svg>${p.privee ? "Privée" : ""}
          </button>` : "";
        return `<div class="photo${on ? " epinglee" : ""}${p.privee ? " privee" : ""}">
          <button type="button" class="photo-btn" data-voir="${esc(p.id)}" aria-label="Voir la photo en grand${on ? " (épinglée à ton commentaire)" : ""}">
            <img src="${esc(Nuage.urlPhoto(p.id))}" alt="" loading="lazy">
          </button>${outils}
        </div>`;
      }).join("");
    }
    $("albumAide").hidden = !photos.some((p) => !p.privee);
    $("albumOrga").hidden = !orga;
    dessinerEpingle();
  }
  function dessinerEpingle() {
    const p = photos.find((x) => x.id === epinglee);
    if (!p) epinglee = null;
    $("comEpingle").hidden = !p;
    if (p) $("comEpingleImg").src = Nuage.urlPhoto(p.id);
  }

  // Réduit la photo (1600 px max, moins de 1 Mo) avant de l'envoyer
  async function reduire(fichier) {
    const img = await createImageBitmap(fichier);
    let cote = 1600, qualite = 0.82, blob = null;
    for (let essai = 0; essai < 5; essai++) {
      const echelle = Math.min(1, cote / Math.max(img.width, img.height));
      const toile = document.createElement("canvas");
      toile.width = Math.round(img.width * echelle);
      toile.height = Math.round(img.height * echelle);
      toile.getContext("2d").drawImage(img, 0, 0, toile.width, toile.height);
      blob = await new Promise((ok) => toile.toBlob(ok, "image/jpeg", qualite));
      if (blob && blob.size < 1000000) return blob;
      cote = Math.round(cote * 0.8); qualite = Math.max(0.6, qualite - 0.06);
    }
    return blob;
  }
  async function ajouterPhotos(fichiers) {
    const etat = $("albumEtat");
    const place = MAX_PHOTOS - photos.length;
    const liste = [...fichiers].slice(0, Math.max(0, place));
    if (!liste.length) { etat.textContent = "Maximum " + MAX_PHOTOS + " photos par étape."; return; }
    const cle = etapeCle;
    let faites = 0;
    for (const f of liste) {
      etat.textContent = "Envoi " + (faites + 1) + " sur " + liste.length + "…";
      try { await Nuage.envoyerPhoto(cle, await reduire(f)); faites++; }
      catch (e) { etat.textContent = "Une photo n'a pas pu être envoyée."; }
    }
    if (faites) etat.textContent = faites + " photo" + (faites > 1 ? "s ajoutées" : " ajoutée");
    if (fichiers.length > liste.length) etat.textContent += " · maximum " + MAX_PHOTOS + " par étape";
    if (cle === etapeCle) { photos = await chargerPhotos(cle); dessinerPhotos(); }
  }

  // ---------- Les commentaires ----------
  async function chargerComs(cle) { try { return await Nuage.listerCommentaires(cle); } catch (e) { return null; } }
  function dessinerComs(coms) {
    const ul = $("coms");
    if (!coms) { ul.innerHTML = `<li class="vide">Impossible de charger les commentaires.</li>`; return; }
    $("comTitre").textContent = "Commentaires" + (coms.length ? " · " + coms.length : "");
    const mes = lireMesComs();
    ul.innerHTML = coms.map((c) => {
      const p = c.photo_id && photos.find((x) => x.id === c.photo_id && !x.privee);
      const suppr = Nuage.organisateur || mes[c.id] ? `<button type="button" class="com-suppr" data-suppr-com="${esc(c.id)}" aria-label="Supprimer ce commentaire"><span>${croix("#b91c1c")}</span></button>` : "";
      const vignette = p ? `<a class="com-photo" href="${esc(Nuage.urlPhoto(p.id))}" data-voir="${esc(p.id)}" aria-label="Voir la photo épinglée en grand"><img src="${esc(Nuage.urlPhoto(p.id))}" alt="" loading="lazy"></a>` : "";
      return `<li class="com">${suppr}
        <div class="com-texte"><p><strong>${esc(c.nom)}</strong> <small>· ${ilYa(c.cree_le)}</small></p><p>${esc(c.texte)}</p></div>${vignette}
      </li>`;
    }).join("");
  }
  async function rafraichirComs() {
    const cle = etapeCle, t = tour;
    const coms = await chargerComs(cle);
    if (cle === etapeCle && t === tour) dessinerComs(coms);
  }
  async function publier(ev) {
    ev.preventDefault();
    const nom = $("comNom").value.trim().slice(0, 40) || "Anonyme";
    const texte = $("comTexte").value.trim().slice(0, 500);
    $("comErreur").textContent = "";
    if (!texte) return;
    const bouton = $("comPublier");
    bouton.disabled = true;
    const id = nouvelId(), jeton = nouveauJeton();
    try {
      await Nuage.ecrireCommentaire({ id, etape: etapeCle, nom, texte, photo_id: epinglee, jeton });
    } catch (e) {
      bouton.disabled = false;
      $("comErreur").textContent = "Le commentaire n'a pas pu être envoyé. Réessaie.";
      return;
    }
    bouton.disabled = false;
    const mes = lireMesComs(); mes[id] = jeton; garderMesComs(mes);
    try { localStorage.setItem(CLE_NOM, nom === "Anonyme" ? "" : nom); } catch (e) {}
    $("comTexte").value = "";
    epinglee = null;
    dessinerPhotos();
    rafraichirComs();
  }
  async function supprimerCom(id) {
    const mes = lireMesComs();
    try { await Nuage.supprimerCommentaire(id, mes[id]); delete mes[id]; garderMesComs(mes); } catch (e) {}
    rafraichirComs();
  }

  // ---------- L'organisateur : connexion par mot de passe ----------
  function majOrganisateur() {
    $("orga").hidden = false; // le bouton n'apparaît que si Cloudflare répond
    $("orgaTexte").textContent = Nuage.organisateur ? "Se déconnecter" : "Organisateur";
    $("orgaEtat").textContent = "";
    $("orgaForm").hidden = true;
    $("orgaBouton").setAttribute("aria-expanded", "false");
  }

  // ---------- Afficher l'étape (appelé par app.js) ----------
  async function afficherEtape(etape) {
    if (!pret || !etape) return;
    etapeCle = cleEtape(etape.nom);
    const t = ++tour;
    epinglee = null;
    $("album").hidden = false;
    $("albumGrille").innerHTML = "";
    $("coms").innerHTML = "";
    $("albumEtat").textContent = "";
    const [p, coms] = await Promise.all([chargerPhotos(etapeCle), chargerComs(etapeCle)]);
    if (t !== tour) return;
    photos = p;
    dessinerPhotos();
    dessinerComs(coms);
  }
  window.dessinerAlbum = function (etape) { enAttente = etape; if (pret) afficherEtape(etape); };

  // ---------- Les clics ----------
  $("albumGrille").addEventListener("click", async (ev) => {
    const suppr = ev.target.closest("[data-suppr-photo]");
    if (suppr) {
      if (!confirm("Supprimer cette photo ?")) return;
      try { await Nuage.supprimerPhoto(suppr.dataset.supprPhoto); } catch (e) {}
      photos = await chargerPhotos(etapeCle); dessinerPhotos(); rafraichirComs();
      return;
    }
    const priv = ev.target.closest("[data-privee]");
    if (priv) {
      const p = photos.find((x) => x.id === priv.dataset.privee);
      if (!p) return;
      try { await Nuage.rendrePrivee(p.id, !p.privee); } catch (e) {}
      photos = await chargerPhotos(etapeCle); dessinerPhotos(); rafraichirComs();
      return;
    }
    const voir = ev.target.closest("[data-voir]");
    if (voir) ouvrirVisionneuse(voir.dataset.voir, voir);
  });
  $("albumFichiers").addEventListener("change", (ev) => { const f = ev.target.files; if (f && f.length) ajouterPhotos(f); ev.target.value = ""; });
  $("comRetirer").addEventListener("click", () => { epinglee = null; dessinerPhotos(); });
  $("comForm").addEventListener("submit", publier);
  $("coms").addEventListener("click", (ev) => {
    const voir = ev.target.closest("[data-voir]");
    if (voir) { ev.preventDefault(); ouvrirVisionneuse(voir.dataset.voir, voir); return; }
    const b = ev.target.closest("[data-suppr-com]");
    if (b && confirm("Supprimer ce commentaire ?")) supprimerCom(b.dataset.supprCom);
  });
  $("orgaBouton").addEventListener("click", async () => {
    if (Nuage.organisateur) { try { await Nuage.seDeconnecter(); } catch (e) {} return; }
    $("orgaForm").hidden = !$("orgaForm").hidden;
    $("orgaBouton").setAttribute("aria-expanded", String(!$("orgaForm").hidden));
    if (!$("orgaForm").hidden) $("orgaMdp").focus();
  });
  $("orgaForm").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    try { await Nuage.seConnecter($("orgaMdp").value); }
    catch (e) { $("orgaEtat").textContent = e.message; }
  });

  // ---------- La photo en grand (visionneuse) ----------
  let visIndex = 0, visDernierFocus = null, etapeNom = "";
  const vis = $("visionneuse");
  function visDessiner() {
    const p = photos[visIndex];
    if (!p) return fermerVisionneuse();
    $("visImg").src = Nuage.urlPhoto(p.id);
    $("visImg").alt = "Photo " + (visIndex + 1) + " de " + etapeNom;
    $("visEtape").textContent = etapeNom;
    $("visPos").textContent = (visIndex + 1) + " sur " + photos.length;
    const plusieurs = photos.length > 1;
    $("visPrec").hidden = !plusieurs;
    $("visSuiv").hidden = !plusieurs;
    $("visVignettes").hidden = !plusieurs;
    $("visVignettes").innerHTML = photos.map((x, k) =>
      `<button type="button" class="vis-vignette${k === visIndex ? " active" : ""}" data-k="${k}" aria-label="Voir la photo ${k + 1}"${k === visIndex ? ' aria-current="true"' : ""}><img src="${esc(Nuage.urlPhoto(x.id))}" alt="" loading="lazy"></button>`).join("");
    const active = $("visVignettes").querySelector(".active");
    if (active) active.scrollIntoView({ block: "nearest", inline: "center" });
    // Épingler : pas pour une photo privée
    const on = epinglee === p.id;
    $("visEpingler").hidden = !!p.privee;
    $("visEpingler").classList.toggle("on", on);
    $("visEpinglerTexte").textContent = on ? "Épinglée à mon commentaire" : "Épingler à mon commentaire";
    // On charge à l'avance les photos d'à côté
    [visIndex - 1, visIndex + 1].forEach((k) => { const q = photos[(k + photos.length) % photos.length]; if (q) new Image().src = Nuage.urlPhoto(q.id); });
  }
  function ouvrirVisionneuse(id, declencheur) {
    const k = photos.findIndex((x) => x.id === id);
    if (k < 0) return;
    visIndex = k;
    visDernierFocus = declencheur || document.activeElement;
    etapeNom = (enAttente && enAttente.nom) || "";
    vis.hidden = false;
    document.body.classList.add("vis-ouverte");
    visDessiner();
    $("visFermer").focus({ preventScroll: true });
  }
  function fermerVisionneuse() {
    if (vis.hidden) return;
    vis.hidden = true;
    document.body.classList.remove("vis-ouverte");
    if (visDernierFocus && document.contains(visDernierFocus)) visDernierFocus.focus({ preventScroll: true });
  }
  function aller(pas) {
    if (photos.length < 2) return;
    visIndex = (visIndex + pas + photos.length) % photos.length;
    visDessiner();
  }
  $("visFermer").addEventListener("click", fermerVisionneuse);
  $("visPrec").addEventListener("click", () => aller(-1));
  $("visSuiv").addEventListener("click", () => aller(1));
  $("visVignettes").addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-k]");
    if (b) { visIndex = +b.dataset.k; visDessiner(); }
  });
  $("visScene").addEventListener("click", (ev) => { if (ev.target === $("visScene")) fermerVisionneuse(); });
  $("visEpingler").addEventListener("click", () => {
    const p = photos[visIndex];
    if (!p || p.privee) return;
    epinglee = epinglee === p.id ? null : p.id;
    dessinerPhotos();
    if (epinglee) { fermerVisionneuse(); $("comTexte").focus(); } else visDessiner();
  });
  document.addEventListener("keydown", (ev) => {
    if (vis.hidden) return;
    if (ev.key === "Escape") { ev.preventDefault(); fermerVisionneuse(); }
    else if (ev.key === "ArrowLeft") { ev.preventDefault(); aller(-1); }
    else if (ev.key === "ArrowRight") { ev.preventDefault(); aller(1); }
    else if (ev.key === "Tab") { // on reste dans la fenêtre
      const f = [...vis.querySelectorAll("button:not([hidden])")].filter((b) => b.offsetParent !== null);
      if (!f.length) return;
      const i = f.indexOf(document.activeElement);
      if (ev.shiftKey && i <= 0) { ev.preventDefault(); f[f.length - 1].focus(); }
      else if (!ev.shiftKey && i === f.length - 1) { ev.preventDefault(); f[0].focus(); }
    }
  });
  // Glisser le doigt à gauche / à droite (pas pendant un zoom à deux doigts)
  let debutX = null, debutY = 0;
  $("visScene").addEventListener("touchstart", (ev) => {
    debutX = ev.touches.length === 1 && !(window.visualViewport && window.visualViewport.scale > 1.05) ? ev.touches[0].clientX : null;
    debutY = ev.touches[0].clientY;
  }, { passive: true });
  $("visScene").addEventListener("touchend", (ev) => {
    if (debutX === null) return;
    const dx = ev.changedTouches[0].clientX - debutX, dy = ev.changedTouches[0].clientY - debutY;
    debutX = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) aller(dx < 0 ? 1 : -1);
  });

  // ---------- Lancement ----------
  try { $("comNom").value = localStorage.getItem(CLE_NOM) || ""; } catch (e) {}
  Nuage.pret.then((ok) => {
    if (!ok) return;
    pret = true;
    majOrganisateur();
    // Si la fiche était déjà affichée avant que Cloudflare réponde
    if (!enAttente && typeof VOYAGE !== "undefined" && VOYAGE && typeof choisie !== "undefined") enAttente = VOYAGE.etapes[choisie];
    if (enAttente) afficherEtape(enAttente);
  });
})();
