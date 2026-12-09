// ==========================================================
//  ALBUM.JS — l'album photo et les commentaires de chaque étape
//  Les photos et les commentaires sont gardés en ligne par
//  Cloudflare (voir nuage.js et worker.js).
// ==========================================================
(function () {
  if (!window.Nuage) return;

  const CLE_MES_COMS = "voyamiMesCommentaires"; // les commentaires écrits depuis ce navigateur
  const CLE_NOM = "voyamiMonPrenom";
  // Photos max par étape : réglage du voyage (30, 50 ou 100)
  const maxPhotos = () => (typeof INFO_VOYAGE !== "undefined" && INFO_VOYAGE.max_photos) || 30;
  const JOURS_SEM = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];
  const MOIS_C = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
  const $ = (id) => document.getElementById(id);

  let pret = false;       // Cloudflare a répondu
  let etapeCle = "";      // l'étape affichée
  let photos = [];        // photos de l'étape
  let epinglee = null;    // id de la photo choisie pour le commentaire
  let tour = 0;           // évite qu'un vieux chargement écrase le plus récent
  let enAttente = null;
  let joursEtape = [];    // les jours de l'étape : [{ cle: "2026-12-07", date }]
  let filtreJour = "tous"; // pastille choisie dans l'album
  let reponseA = null;    // commentaire auquel on répond : { id, nom }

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

  // ---------- Les jours ----------
  const cleJour = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  function dateDeCle(cle) { const p = cle.split("-").map(Number); return new Date(p[0], p[1] - 1, p[2]); }
  const courtJour = (cle) => { const d = dateDeCle(cle); return d.getDate() + " " + MOIS_C[d.getMonth()]; };
  function titreJour(cle) {
    const d = dateDeCle(cle), i = joursEtape.findIndex((j) => j.cle === cle);
    return (i >= 0 ? "Jour " + (i + 1) + " · " : "") + JOURS_SEM[d.getDay()] + " " + d.getDate() + " " + MOIS_C[d.getMonth()];
  }
  // Jours de l'étape : de l'arrivée au départ (inclus)
  function calculerJours(etape) {
    joursEtape = [];
    if (typeof VOYAGE === "undefined" || !VOYAGE || typeof datesEtapes !== "function") return;
    const i = VOYAGE.etapes.indexOf(etape);
    const d = datesEtapes(VOYAGE)[i];
    if (!d) return;
    for (let x = new Date(d.debut); x <= d.fin && joursEtape.length < 60; x.setDate(x.getDate() + 1)) joursEtape.push({ cle: cleJour(x) });
  }
  // Photos rangées : par jour (dans l'ordre), puis celles sans jour
  const triPhotos = (liste) => liste.slice().sort((a, b) => (a.jour || "9999").localeCompare(b.jour || "9999") || String(a.cree_le).localeCompare(String(b.cree_le)));

  // Lit la date de prise de vue dans la photo (données EXIF d'un JPEG)
  async function dateDeLaPhoto(fichier) {
    try {
      const buf = await fichier.slice(0, 262144).arrayBuffer();
      const v = new DataView(buf);
      if (v.getUint16(0) !== 0xffd8) return null;
      let pos = 2;
      while (pos + 4 < v.byteLength) {
        const marque = v.getUint16(pos), taille = v.getUint16(pos + 2);
        if (marque === 0xffe1 && v.getUint32(pos + 4) === 0x45786966) { // « Exif »
          const t = pos + 10, petit = v.getUint16(t) === 0x4949;
          const u16 = (o) => v.getUint16(t + o, petit), u32 = (o) => v.getUint32(t + o, petit);
          const lire = (ifd, tag) => {
            const n = u16(ifd);
            for (let k = 0; k < n; k++) {
              const e = ifd + 2 + k * 12;
              if (u16(e) === tag) return { type: u16(e + 2), nb: u32(e + 4), val: e + 8 };
            }
            return null;
          };
          const texte = (ent) => { if (!ent) return null; const o = ent.nb > 4 ? u32(ent.val) : ent.val; let s = ""; for (let k = 0; k < ent.nb - 1 && t + o + k < v.byteLength; k++) s += String.fromCharCode(v.getUint8(t + o + k)); return s; };
          const ifd0 = u32(4);
          const exifPtr = lire(ifd0, 0x8769);
          let d = exifPtr ? texte(lire(u32(exifPtr.val), 0x9003)) : null;   // DateTimeOriginal
          if (!d) d = texte(lire(ifd0, 0x0132));                              // DateTime
          const m = d && d.match(/^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2})/);
          return m && m[1] !== "0000" ? { jour: m[1] + "-" + m[2] + "-" + m[3], heure: Number(m[4]) + " h " + m[5] } : null;
        }
        if ((marque & 0xff00) !== 0xff00 || marque === 0xffda) break;
        pos += 2 + taille;
      }
    } catch (e) {}
    return null;
  }

  // ---------- L'album ----------
  async function chargerPhotos(cle) { try { return await Nuage.listerPhotos(cle); } catch (e) { return []; } }
  function vignette(p) {
    const orga = Nuage.organisateur, on = p.id === epinglee;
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
  }
  function dessinerPhotos() {
    const orga = Nuage.organisateur;
    const zone = $("albumGrille");
    $("albumTitre").textContent = "Album" + (photos.length ? " · " + photos.length + " photo" + (photos.length > 1 ? "s" : "") : "");
    if (!photos.length) {
      zone.innerHTML = `<p class="vide">Pas encore de photo.</p>`;
    } else {
      // Groupes : un par jour qui a des photos, puis « Autres photos » (sans jour)
      const groupes = [];
      photos.forEach((p) => {
        const cle = p.jour || "";
        let g = groupes.find((x) => x.cle === cle);
        if (!g) { g = { cle, photos: [] }; groupes.push(g); }
        g.photos.push(p);
      });
      if (filtreJour !== "tous" && !groupes.some((g) => g.cle === filtreJour)) filtreJour = "tous";
      const pastilles = groupes.length > 1 ? `<div class="album-jours" role="tablist" aria-label="Choisir un jour">
          <button type="button" role="tab" data-filtre="tous" aria-selected="${filtreJour === "tous"}">Tous</button>
          ${groupes.map((g) => `<button type="button" role="tab" data-filtre="${esc(g.cle)}" aria-selected="${filtreJour === g.cle}">${g.cle ? esc(courtJour(g.cle)) : "Autres"}</button>`).join("")}
        </div>` : "";
      const visibles = filtreJour === "tous" ? groupes : groupes.filter((g) => g.cle === filtreJour);
      zone.innerHTML = pastilles + visibles.map((g) => `<div class="album-groupe">
          <p class="album-jour-titre">${g.cle ? esc(titreJour(g.cle)) : "Autres photos"} <span>· ${g.photos.length} photo${g.photos.length > 1 ? "s" : ""}</span></p>
          <div class="album-grille">${g.photos.map(vignette).join("")}</div>
        </div>`).join("");
    }
    $("albumAide").hidden = !photos.some((p) => !p.privee);
    $("albumOrga").hidden = !orga;
    if (orga) $("albumCompte").textContent = photos.length + " / " + maxPhotos() + " photos dans l'étape";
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
  // Fenêtre « Ajouter des photos » : chaque photo reçoit un jour (trouvé tout seul si possible)
  let envoi = null;
  async function ouvrirEnvoi(fichiers) {
    const tous = [...fichiers].filter((f) => /^image\//.test(f.type) || /\.(jpe?g|png|heic|webp)$/i.test(f.name));
    envoi = { cle: etapeCle, tous: [], photos: [], trop: 0 };
    for (const f of tous) {
      const d = await dateDeLaPhoto(f);
      const dansEtape = d && joursEtape.some((j) => j.cle === d.jour);
      envoi.tous.push({ fichier: f, url: URL.createObjectURL(f), date: d, jour: dansEtape ? d.jour : null });
    }
    limiterEnvoi();
    const voile = document.createElement("div");
    voile.className = "fenetre-voile";
    voile.id = "envoiVoile";
    voile.innerHTML = `<div class="fenetre envoi" role="dialog" aria-modal="true" aria-labelledby="envoiTitre">
        <div class="fenetre-haut">
          <button type="button" class="lien-texte" data-envoi-annuler>Annuler</button>
          <h2 id="envoiTitre"></h2>
          <span style="width: 60px"></span>
        </div>
        <div class="fenetre-corps">
          <p class="envoi-compte" id="envoiCompte"></p>
          <div class="envoi-liste" id="envoiListe"></div>
          <div class="envoi-max">
            <span id="envoiMaxLabel">Photos max par étape</span>
            <div class="segments" role="radiogroup" aria-labelledby="envoiMaxLabel" id="envoiMax"></div>
          </div>
          <p class="partage-erreur" id="envoiEtat" role="status"></p>
          <button type="button" class="bouton fonce" id="envoiOk"></button>
        </div>
      </div>`;
    document.body.appendChild(voile);
    dessinerEnvoi();
    voile.addEventListener("click", clicEnvoi);
    voile.addEventListener("keydown", (e) => { if (e.key === "Escape") fermerEnvoi(); });
    voile.querySelector("[data-envoi-annuler]").focus();
  }
  // Garde seulement les photos qui ont encore de la place dans l'étape
  function limiterEnvoi() {
    const place = Math.max(0, maxPhotos() - photos.length);
    envoi.photos = envoi.tous.slice(0, place);
    envoi.trop = envoi.tous.length - envoi.photos.length;
  }
  function dessinerEnvoi() {
    if (!envoi) return;
    const n = envoi.photos.length;
    $("envoiTitre").textContent = n ? "Ajouter " + n + " photo" + (n > 1 ? "s" : "") : "Plus de place";
    $("envoiCompte").innerHTML = esc(etapeNomCourant()) + " · <b>" + photos.length + " / " + maxPhotos() + "</b> photos dans l'étape" +
      (envoi.trop > 0 ? `<br><span class="envoi-trop">${envoi.trop} photo${envoi.trop > 1 ? "s" : ""} en trop : elle${envoi.trop > 1 ? "s ne seront pas envoyées" : " ne sera pas envoyée"}, sauf si tu augmentes le maximum.</span>` : "");
    $("envoiListe").innerHTML = envoi.photos.map((p, k) => {
      const info = p.date ? (p.jour ? "Prise le " + courtJour(p.date.jour) + " à " + p.date.heure + " · jour trouvé tout seul" : "Prise le " + courtJour(p.date.jour) + " · hors de cette étape, choisis le jour")
        : "Pas de date dans la photo · choisis le jour";
      return `<div class="envoi-photo">
          <img src="${esc(p.url)}" alt="">
          <div>
            <p class="${p.jour ? "" : "envoi-a-choisir"}">${esc(info)}</p>
            <div class="envoi-jours" role="radiogroup" aria-label="Jour de la photo ${k + 1}">
              ${joursEtape.map((j) => `<button type="button" role="radio" data-k="${k}" data-jour="${j.cle}" aria-checked="${p.jour === j.cle}">${esc(courtJour(j.cle))}</button>`).join("")}
            </div>
          </div>
        </div>`;
    }).join("");
    $("envoiMax").innerHTML = [30, 50, 100].map((m) => `<button type="button" role="radio" data-max="${m}" aria-checked="${maxPhotos() === m}">${m}</button>`).join("");
    const manque = envoi.photos.filter((p) => !p.jour).length;
    const ok = $("envoiOk");
    ok.textContent = !n ? "Fermer" : manque ? "Choisis le jour de " + manque + " photo" + (manque > 1 ? "s" : "") : "Envoyer " + (n > 1 ? "les " + n + " photos" : "la photo");
    ok.disabled = n > 0 && manque > 0;
  }
  function etapeNomCourant() { return (enAttente && enAttente.nom) || ""; }
  async function clicEnvoi(e) {
    if (e.target.id === "envoiVoile" || e.target.closest("[data-envoi-annuler]")) return fermerEnvoi();
    const j = e.target.closest("[data-jour]");
    if (j) { envoi.photos[+j.dataset.k].jour = j.dataset.jour; return dessinerEnvoi(); }
    const m = e.target.closest("[data-max]");
    if (m) {
      const nouveau = +m.dataset.max;
      try { await Nuage.majVoyage(SLUG_VOYAGE, { max_photos: nouveau }); INFO_VOYAGE.max_photos = nouveau; }
      catch (x) { $("envoiEtat").textContent = "Réglage non enregistré. Réessaie."; return; }
      limiterEnvoi(); dessinerEnvoi(); dessinerPhotos();
      return;
    }
    if (e.target.closest("#envoiOk")) {
      if (!envoi.photos.length) return fermerEnvoi();
      await envoyerTout();
    }
  }
  async function envoyerTout() {
    const ok = $("envoiOk"), etat = $("envoiEtat"), cle = envoi.cle;
    ok.disabled = true;
    let faites = 0, ratees = 0;
    for (const p of envoi.photos) {
      ok.textContent = "Envoi " + (faites + ratees + 1) + " sur " + envoi.photos.length + "…";
      try { await Nuage.envoyerPhoto(cle, await reduire(p.fichier), p.jour); faites++; }
      catch (x) { ratees++; etat.textContent = x.message || "Une photo n'a pas pu être envoyée."; }
    }
    $("albumEtat").textContent = faites ? faites + " photo" + (faites > 1 ? "s ajoutées" : " ajoutée") : "";
    if (!ratees) fermerEnvoi(); else { ok.disabled = false; ok.textContent = "Fermer"; envoi.photos = []; envoi.tous = []; }
    if (cle === etapeCle) { photos = triPhotos(await chargerPhotos(cle)); dessinerPhotos(); }
  }
  function fermerEnvoi() {
    const v = $("envoiVoile");
    if (envoi) envoi.tous.forEach((p) => URL.revokeObjectURL(p.url));
    envoi = null;
    if (v) v.remove();
  }

  // ---------- Les commentaires ----------
  async function chargerComs(cle) {
    try { return await Nuage.listerCommentaires(cle); }
    catch (e) { return e.statut === 404 ? [] : null; } // voyage pas encore en ligne : pas de commentaires
  }
  function unCom(c, mes, reponse) {
    const p = c.photo_id && photos.find((x) => x.id === c.photo_id && !x.privee);
    const suppr = Nuage.organisateur || mes[c.id] ? `<button type="button" class="com-suppr" data-suppr-com="${esc(c.id)}" aria-label="Supprimer ${reponse ? "cette réponse" : "ce commentaire"}"><span>${croix("#b91c1c")}</span></button>` : "";
    const vignette = p ? `<a class="com-photo" href="${esc(Nuage.urlPhoto(p.id))}" data-voir="${esc(p.id)}" aria-label="Voir la photo épinglée en grand"><img src="${esc(Nuage.urlPhoto(p.id))}" alt="" loading="lazy"></a>` : "";
    const badge = c.orga ? " · organisateur" : "";
    const repondre = reponse ? "" : `<button type="button" class="com-repondre" data-repondre="${esc(c.id)}" data-nom="${esc(c.nom)}">Répondre</button>`;
    return `<li class="com${reponse ? " reponse" : ""}${c.orga ? " par-orga" : ""}">${suppr}
        <div class="com-texte"><p><strong>${esc(c.nom)}</strong> <small>· ${ilYa(c.cree_le)}${badge}</small></p><p>${esc(c.texte)}</p>${repondre}</div>${vignette}
      </li>`;
  }
  function dessinerComs(coms) {
    const ul = $("coms");
    if (!coms) { ul.innerHTML = `<li class="vide">Impossible de charger les commentaires.</li>`; return; }
    $("comTitre").textContent = "Commentaires" + (coms.length ? " · " + coms.length : "");
    const mes = lireMesComs();
    const racines = coms.filter((c) => !c.parent_id);
    if (reponseA && !racines.some((c) => c.id === reponseA.id)) { reponseA = null; dessinerReponseA(); }
    ul.innerHTML = racines.map((c) => {
      const reps = coms.filter((r) => r.parent_id === c.id);
      return unCom(c, mes, false) + (reps.length ? `<li class="com-reponses"><ul>${reps.map((r) => unCom(r, mes, true)).join("")}</ul></li>` : "");
    }).join("");
  }
  function dessinerReponseA() {
    $("comReponseA").hidden = !reponseA;
    if (reponseA) $("comReponseNom").textContent = reponseA.nom;
    $("comTexte").placeholder = reponseA ? "Ta réponse…" : "Un petit mot…";
    $("comPublier").textContent = reponseA ? "Répondre" : "Publier";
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
      await Nuage.ecrireCommentaire({ id, etape: etapeCle, nom, texte, photo_id: epinglee, parent_id: reponseA ? reponseA.id : null, jeton });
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
    reponseA = null; dessinerReponseA();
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
    filtreJour = "tous";
    reponseA = null; dessinerReponseA();
    calculerJours(etape);
    $("album").hidden = false;
    $("albumGrille").innerHTML = "";
    $("coms").innerHTML = "";
    $("albumEtat").textContent = "";
    const [p, coms] = await Promise.all([chargerPhotos(etapeCle), chargerComs(etapeCle)]);
    if (t !== tour) return;
    photos = triPhotos(p);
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
      photos = triPhotos(await chargerPhotos(etapeCle)); dessinerPhotos(); rafraichirComs();
      return;
    }
    const priv = ev.target.closest("[data-privee]");
    if (priv) {
      const p = photos.find((x) => x.id === priv.dataset.privee);
      if (!p) return;
      try { await Nuage.rendrePrivee(p.id, !p.privee); } catch (e) {}
      photos = triPhotos(await chargerPhotos(etapeCle)); dessinerPhotos(); rafraichirComs();
      return;
    }
    const filtre = ev.target.closest("[data-filtre]");
    if (filtre) { filtreJour = filtre.dataset.filtre; dessinerPhotos(); return; }
    const voir = ev.target.closest("[data-voir]");
    if (voir) ouvrirVisionneuse(voir.dataset.voir, voir);
  });
  $("albumFichiers").addEventListener("change", (ev) => { const f = ev.target.files; if (f && f.length) ouvrirEnvoi(f); ev.target.value = ""; });
  $("comAnnulerReponse").addEventListener("click", () => { reponseA = null; dessinerReponseA(); $("comTexte").focus(); });
  $("comRetirer").addEventListener("click", () => { epinglee = null; dessinerPhotos(); });
  $("comForm").addEventListener("submit", publier);
  $("coms").addEventListener("click", (ev) => {
    const voir = ev.target.closest("[data-voir]");
    if (voir) { ev.preventDefault(); ouvrirVisionneuse(voir.dataset.voir, voir); return; }
    const rep = ev.target.closest("[data-repondre]");
    if (rep) { reponseA = { id: rep.dataset.repondre, nom: rep.dataset.nom }; dessinerReponseA(); $("comTexte").focus(); return; }
    const b = ev.target.closest("[data-suppr-com]");
    if (b && confirm("Supprimer ce commentaire ? (ses réponses aussi)")) supprimerCom(b.dataset.supprCom);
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
    // Organisateur : changer le jour de la photo
    $("visJourBloc").hidden = !Nuage.organisateur || !joursEtape.length;
    if (Nuage.organisateur) {
      $("visJour").innerHTML = (p.jour ? "" : `<option value="">Pas de jour</option>`) +
        joursEtape.map((j) => `<option value="${j.cle}"${p.jour === j.cle ? " selected" : ""}>${esc(titreJour(j.cle))}</option>`).join("");
    }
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
  $("visJour").addEventListener("change", async () => {
    const p = photos[visIndex], jour = $("visJour").value || null;
    if (!p) return;
    try { await Nuage.changerJour(p.id, jour); p.jour = jour; } catch (e) { return; }
    const id = p.id;
    photos = triPhotos(photos);
    visIndex = photos.findIndex((x) => x.id === id);
    dessinerPhotos(); visDessiner();
  });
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
