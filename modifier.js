// ==========================================================
//  MODIFIER.JS — le mode « Modifier »
//  Tu peux tout changer : étapes, ordre, nuits, couleurs,
//  photos, hôtels, activités, date de départ.
//  Les changements sont gardés dans le navigateur (localStorage).
// ==========================================================
(function () {
  let brouillon = null;   // la copie qu'on modifie
  let avant = "";         // le voyage au moment d'entrer (pour Annuler)
  let budgetAvant = 0;
  let sel = 0;            // l'étape ouverte dans le formulaire
  let ecran = "liste";    // sur téléphone : "liste" ou "etape"
  let dernierFocus = null;

  const ed = $("edition");
  const fen = $("fenetres");
  const chevron = `<svg class="ed-chevron" width="8" height="14" viewBox="0 0 8 14" aria-hidden="true"><path d="M1 1l6 6-6 6" stroke="#c4b4a2" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const chevronToujours = chevron.replace('class="ed-chevron" ', "");
  const poigneeSvg = `<svg width="12" height="18" viewBox="0 0 12 18" aria-hidden="true"><g fill="#b8a898"><circle cx="3" cy="3" r="1.6"/><circle cx="9" cy="3" r="1.6"/><circle cx="3" cy="9" r="1.6"/><circle cx="9" cy="9" r="1.6"/><circle cx="3" cy="15" r="1.6"/><circle cx="9" cy="15" r="1.6"/></g></svg>`;
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const nombre = (t) => { const n = parseFloat(String(t).replace(",", ".").replace(/[^\d.]/g, "")); return isNaN(n) ? 0 : n; };
  const pluriel = (n, mot) => n + " " + mot + (n > 1 ? "s" : "");

  // ---------- Entrer / sortir ----------
  const enLigne = () => !!(window.Nuage && Nuage.actif);
  function ouvrirModifier() {
    if (!VOYAGE) return;
    if (enLigne() && !Nuage.organisateur) return; // seul l'organisateur modifie
    brouillon = clone(VOYAGE);
    avant = JSON.stringify(brouillon);
    budgetAvant = calculerBudget(brouillon, personnes).min;
    sel = Math.min(choisie, Math.max(0, brouillon.etapes.length - 1));
    ecran = "liste";
    fermerFiche();
    document.body.classList.add("edition");
    tout();
    window.scrollTo(0, 0);
  }
  window.ouvrirModifier = ouvrirModifier;

  function sortir(enregistrer) {
    if (enregistrer) {
      VOYAGE = normaliser(brouillon);
      garderVoyage(VOYAGE);
      choisie = Math.min(sel, Math.max(0, VOYAGE.etapes.length - 1));
    }
    fermerFenetre();
    document.body.classList.remove("edition", "ecran-liste", "ecran-etape");
    dessinerTout();
    cadrer();
    if (enregistrer) toast("Voyage enregistré");
    const btn = document.querySelector(estTelephone() ? ".dock [data-modifier]" : ".entete [data-modifier]");
    if (btn) btn.focus({ preventScroll: true });
  }

  function annuler() {
    if (JSON.stringify(brouillon) === avant) return sortir(false);
    confirmer({
      titre: "Annuler tes changements ?",
      message: "Tout ce que tu as changé depuis que tu as appuyé sur « Modifier » sera perdu.",
      oui: "Annuler les changements", non: "Continuer à modifier",
      action: () => sortir(false)
    });
  }

  // ---------- Dessiner le mode Modifier ----------
  function tout() {
    entete();
    liste();
    formulaire();
    apercu();
  }

  function entete() {
    document.body.classList.toggle("ecran-liste", ecran === "liste");
    document.body.classList.toggle("ecran-etape", ecran === "etape");
    document.querySelectorAll("[data-depart]").forEach((i) => { if (document.activeElement !== i) i.value = brouillon.depart; });
    const d = datesEtapes(brouillon);
    $("edRetourDate").textContent = d.length ? "→ retour le " + jourMois(d[d.length - 1].fin) : "";
    $("edRetour").textContent = ecran === "etape" ? "‹ Étapes" : "Annuler";
    $("edTitreTel").textContent = ecran === "etape" ? "Étape " + (sel + 1) : "Modifier";
  }

  function liste() {
    const d = datesEtapes(brouillon);
    const fin = d.length ? jourMois(d[d.length - 1].fin) : "";
    $("edListe").innerHTML = `
      <div class="depart depart-tel" style="display:none;margin:0 2px 10px;background:var(--fond)">
        <label for="edDepartTel">Départ</label>
        <input type="date" id="edDepartTel" data-depart value="${esc(brouillon.depart)}">
        <span>${fin ? "→ " + fin : ""}</span>
      </div>
      <p>Étapes · glisse ⋮⋮ pour changer l'ordre</p>
      ${brouillon.etapes.map((e, i) => `
        <div class="ed-ligne${i === sel ? " active" : ""}" data-ligne="${i}" style="--couleur:${esc(e.couleur)}">
          <button type="button" class="supprimer-glisse" data-action="suppr-etape" data-i="${i}" tabindex="-1">Supprimer</button>
          <div class="ed-ligne-contenu">
            <button type="button" class="ed-poignee" data-poignee="${i}" aria-label="Déplacer ${esc(e.nom)} (flèches haut et bas)">${poigneeSvg}</button>
            <span class="pastille">${i + 1}</span>
            <button type="button" class="ed-ligne-btn" data-action="choisir" data-i="${i}" aria-current="${i === sel}">
              <span class="txt"><strong>${esc(e.nom)}</strong><small>${dateCourte(d[i].debut, d[i].fin)} · ${pluriel(e.nuits, "nuit")}</small></span>
              ${chevron}
            </button>
          </div>
        </div>`).join("")}
      <button type="button" class="ajouter" data-action="ajouter-etape" style="margin-top:8px">+ Ajouter une étape</button>`;
  }

  function formulaire() {
    const f = $("edForm");
    const e = brouillon.etapes[sel];
    if (!e) {
      f.innerHTML = `<p class="vide">Il n'y a plus d'étape. Ajoute-en une pour commencer.</p>
        <button type="button" class="ajouter" data-action="ajouter-etape">+ Ajouter une étape</button>`;
      return;
    }
    const d = datesEtapes(brouillon)[sel];
    const photo = photoSure(e.photo);
    const photoLien = photo.startsWith("data:") ? "" : photo;
    f.style.setProperty("--couleur", e.couleur);
    f.innerHTML = `
      <div class="ed-form-haut">
        <p>Étape ${sel + 1} sur ${brouillon.etapes.length} · ${dateCourte(d.debut, d.fin)}</p>
        <button type="button" class="lien-texte danger" data-action="suppr-etape" data-i="${sel}">Supprimer cette étape</button>
      </div>

      <div class="ed-rangee">
        <div class="champ flex">
          <label for="fNom">Nom de l'étape</label>
          <input id="fNom" class="saisie grand" data-champ="nom" value="${esc(e.nom)}" autocomplete="off">
        </div>
        <div class="champ">
          <span id="lblNuits">Nuits</span>
          <div class="compteur" role="group" aria-labelledby="lblNuits" style="background:var(--beige);padding:0 4px">
            <button type="button" data-action="nuits" data-d="-1" aria-label="Une nuit de moins">−</button>
            <output aria-live="polite">${e.nuits}</output>
            <button type="button" data-action="nuits" data-d="1" aria-label="Une nuit de plus">+</button>
          </div>
        </div>
      </div>

      <div class="champ">
        <span id="lblCouleur">Couleur</span>
        <div class="couleurs" role="group" aria-labelledby="lblCouleur">
          ${COULEURS.map((c) => `<button type="button" data-action="couleur" data-c="${c}" aria-pressed="${c === e.couleur}" aria-label="Couleur ${c}" style="color:${c}"><span style="background:${c}"></span></button>`).join("")}
        </div>
      </div>

      <div class="champ">
        <label for="fResume">En quelques mots (affiché sous l'étape)</label>
        <input id="fResume" class="saisie" data-champ="resume" value="${esc(e.resume)}" placeholder="Ex. : temples, marché, coucher de soleil">
      </div>

      <div class="champ">
        <span>Photo</span>
        <div class="ed-photo">
          <div class="ed-photo-apercu" id="fPhotoApercu" style="background-image:${photo ? `url('${esc(photo)}')` : "none"}" role="img" aria-label="Aperçu de la photo"></div>
          <div class="ed-photo-actions">
            <label class="cache-texte" for="fPhoto">Lien de la photo</label>
            <input id="fPhoto" class="saisie" data-champ="photo" value="${esc(photoLien)}" placeholder="${photo && !photoLien ? "Photo de ton appareil ✓" : "Colle le lien d'une image (https://…)"}">
            <div class="boutons">
              <button type="button" class="bouton beige petit" data-action="photo-fichier">Depuis mon appareil</button>
              ${photo ? `<button type="button" class="bouton beige petit" data-action="photo-retirer">Retirer</button>` : ""}
            </div>
          </div>
        </div>
      </div>

      <div class="champ">
        <span class="ed-section-titre">Hôtels · le rond = l'hôtel compté dans le budget</span>
        <div class="ed-boite" role="radiogroup" aria-label="Hôtel choisi">
          ${e.hotels.map((h, k) => `
            <div class="ed-item">
              <button type="button" class="radio" role="radio" aria-checked="${h.choisi}" data-action="hotel-choisir" data-k="${k}" aria-label="Choisir ${esc(h.nom || "cet hôtel")}"><span></span></button>
              <button type="button" class="ed-item-btn" data-action="hotel-ouvrir" data-k="${k}">
                <span class="txt"><strong>${esc(h.nom || "Hôtel sans nom")}</strong><small>${h.site ? esc(h.site) : lienSur(h.lien) ? "Lien ↗" : "Pas de lien"}</small></span>
                <span class="prix">${euros(h.prix)} / nuit</span>${chevronToujours}
              </button>
            </div>`).join("")}
          <button type="button" class="ajouter" data-action="hotel-ajouter">+ Ajouter un hôtel${e.hotels.length ? " à comparer" : ""}</button>
        </div>
      </div>

      <div class="champ">
        <span class="ed-section-titre">Activités · l'interrupteur = compter dans le budget</span>
        <div class="ed-boite">
          ${e.activites.map((a, k) => {
            const gratuit = !a.min && !a.max;
            return `
            <div class="ed-item${a.inclus === false ? " off" : ""}">
              <button type="button" class="interrupteur" role="switch" aria-checked="${a.inclus !== false}" data-action="act-inclus" data-k="${k}" aria-label="Compter ${esc(a.nom || "cette activité")} dans le budget"><span></span></button>
              <button type="button" class="ed-item-btn" data-action="act-ouvrir" data-k="${k}">
                <span class="txt"><strong>${esc(a.nom || "Activité sans nom")}</strong><small>${a.groupe ? "pour le groupe" : "par personne"}${lienSur(a.lien) ? " · lien ↗" : ""}</small></span>
                <span class="prix" style="${gratuit ? "color:var(--gratuit)" : ""}">${gratuit ? "Gratuit" : plage(a.min, a.max)}</span>${chevronToujours}
              </button>
            </div>`;
          }).join("")}
          <button type="button" class="ajouter" data-action="act-ajouter">+ Ajouter une activité</button>
        </div>
      </div>
      ${formulaireTransport(e)}
      <button type="button" class="bouton-danger suppr-bas" data-action="suppr-etape" data-i="${sel}" style="border:1.5px solid #f0e2cf">Supprimer cette étape</button>`;
  }

  // ----- La partie Transport du formulaire -----
  function formulaireTransport(e) {
    const t = e.transports || { trajets: [], surPlace: [] };
    const trajets = t.trajets.map((tr, j) => `
      <div class="ed-trajet" role="radiogroup" aria-label="${esc(tr.titre || "Trajet")} : option choisie">
        <div class="ed-trajet-haut">
          <button type="button" class="ed-item-btn" data-action="trajet-ouvrir" data-j="${j}">
            <span class="txt"><strong>${esc(tr.titre || "Trajet sans titre")}</strong><small>${tr.note ? esc(tr.note.slice(0, 70)) + (tr.note.length > 70 ? "…" : "") : "Touche pour modifier le titre et la note"}</small></span>${chevronToujours}
          </button>
        </div>
        ${tr.options.map((o, k) => {
          const gratuit = !o.min && !o.max;
          return `
          <div class="ed-item">
            <button type="button" class="radio" role="radio" aria-checked="${o.choisi}" data-action="option-choisir" data-j="${j}" data-k="${k}" aria-label="Choisir ${esc(o.nom || "cette option")}"><span></span></button>
            <button type="button" class="ed-item-btn" data-action="option-ouvrir" data-j="${j}" data-k="${k}">
              <span class="txt"><strong>${esc(o.nom || "Option sans nom")}</strong><small>${o.groupe ? "pour le groupe" : "par personne"}${o.liens.length ? " · " + pluriel(o.liens.length, "lien") : ""}</small></span>
              <span class="prix" style="${gratuit ? "color:var(--gratuit)" : ""}">${gratuit ? "Gratuit" : plage(o.min, o.max)}</span>${chevronToujours}
            </button>
          </div>`;
        }).join("")}
        <button type="button" class="ajouter" data-action="option-ajouter" data-j="${j}">+ Ajouter une option</button>
      </div>`).join("");
    const surPlace = t.surPlace.map((sp, k) => `
      <div class="ed-item">
        <button type="button" class="ed-item-btn" data-action="surplace-ouvrir" data-k="${k}">
          <span class="txt"><strong>${esc(sp.nom || "Lieu sans nom")}</strong><small>${esc((sp.details || "").split("\n")[0].slice(0, 70)) || "Pas de détails"}</small></span>${chevronToujours}
        </button>
      </div>`).join("");
    return `
      <div class="champ">
        <span class="ed-section-titre">Transport · le rond = l'option comptée dans le budget</span>
        <div class="ed-boite">
          ${trajets}
          <button type="button" class="ajouter" data-action="trajet-ajouter">+ Ajouter un trajet</button>
        </div>
      </div>
      <div class="champ">
        <span class="ed-section-titre">Sur place, depuis l'hôtel</span>
        <div class="ed-boite">
          ${surPlace}
          <button type="button" class="ajouter" data-action="surplace-ajouter">+ Ajouter un lieu</button>
        </div>
      </div>`;
  }

  function apercu() {
    const e = brouillon.etapes[sel];
    const b = calculerBudget(brouillon, personnes);
    const diff = Math.round(b.min - budgetAvant);
    let mini = "";
    if (e) {
      const d = datesEtapes(brouillon)[sel];
      const h = e.hotels.find((x) => x.choisi);
      const photo = photoSure(e.photo);
      mini = `
        <p>Aperçu en direct</p>
        <div class="mini" style="--couleur:${esc(e.couleur)};--teinte:${teinte(e.couleur)}">
          <div class="mini-photo" style="background-image:${photo ? `url('${esc(photo)}')` : "none"}"></div>
          <div class="mini-corps">
            <p class="n">Étape ${sel + 1} sur ${brouillon.etapes.length}</p>
            <p class="t">${esc(e.nom)}</p>
            <p class="d">${dateLongue(d.debut, d.fin)} · ${pluriel(e.nuits, "nuit")}</p>
            ${h ? `<div class="mini-hotel"><strong>${esc(h.nom)}</strong><span>${e.nuits} × ${euros(h.prix)} = ${euros(h.prix * e.nuits)}</span></div>` : `<p class="d" style="margin-top:8px">Pas d'hôtel choisi</p>`}
            <p class="d" style="margin-top:6px">${pluriel(e.activites.filter((a) => a.inclus !== false).length, "activité")} dans le budget</p>
          </div>
        </div>`;
    }
    $("edApercu").innerHTML = `
      ${mini}
      <div class="budget">
        <div class="budget-haut"><span>Nouveau total · ${personnes} pers.</span><strong>${Math.round(b.min).toLocaleString("fr-FR")}${Math.round(b.max) > Math.round(b.min) ? " – " + Math.round(b.max).toLocaleString("fr-FR") : ""} €</strong></div>
        <p>${diff === 0 ? "Pareil qu'avant" : (diff > 0 ? "+" : "−") + Math.abs(diff).toLocaleString("fr-FR") + " € par rapport à avant"}</p>
      </div>
      <div class="ed-astuce">
        ${aDesTransports(brouillon) ? `<p style="margin-bottom:${enLigne() ? 0 : 12}px">Transport : calculé avec les options choisies dans chaque étape (${euros(budgetTransport(brouillon, 1).min)} par personne).</p>` : `<div class="champ" style="margin-bottom:12px">
          <label for="fTransport">Transport : total des trajets pour 1 personne (€)</label>
          <input id="fTransport" class="saisie" inputmode="decimal" data-transport value="${esc(String(brouillon.transportParPersonne).replace(".", ","))}">
        </div>`}
        ${enLigne() ? "" : `<p>Tes changements sont gardés <strong>dans ce navigateur</strong>. Pour que ta famille les voie aussi, télécharge <strong>voyage.json</strong> et mets-le dans le dossier du site sur GitHub.</p>
        <div class="boutons">
          <button type="button" class="bouton beige petit" data-action="exporter">Télécharger voyage.json</button>
          <button type="button" class="bouton beige petit" data-action="reinitialiser">Revenir à la version publiée</button>
          <a class="bouton beige petit" href="voyage-cambodge.html">Ancienne version</a>
        </div>`}
      </div>`;
  }

  // ---------- Les actions (clics) ----------
  function changer(fn, garderFocus) {
    fn();
    tout();
    if (garderFocus) {
      const el = ed.querySelector(garderFocus) || fen.querySelector(garderFocus);
      if (el) el.focus({ preventScroll: true });
    }
  }

  let ignorerClic = false;
  ed.addEventListener("click", (ev) => {
    if (ignorerClic) { ignorerClic = false; ev.preventDefault(); return; }
    const b = ev.target.closest("[data-action]");
    if (!b) {
      // Un clic ailleurs referme une ligne glissée
      ed.querySelectorAll(".ed-ligne.glisse").forEach((l) => l.classList.remove("glisse"));
      return;
    }
    const e = brouillon.etapes[sel];
    const k = +b.dataset.k;
    switch (b.dataset.action) {
      case "choisir":
        sel = +b.dataset.i;
        if (estTelephone()) ecran = "etape";
        tout();
        if (estTelephone()) { window.scrollTo(0, 0); $("fNom") && $("fNom").focus({ preventScroll: true }); }
        else ed.querySelector(`[data-action="choisir"][data-i="${sel}"]`).focus();
        break;
      case "nuits":
        changer(() => { e.nuits = Math.min(60, Math.max(1, e.nuits + +b.dataset.d)); }, `[data-action="nuits"][data-d="${b.dataset.d}"]`);
        break;
      case "couleur":
        changer(() => { e.couleur = b.dataset.c; }, `[data-action="couleur"][data-c="${b.dataset.c}"]`);
        break;
      case "photo-fichier": choisirPhoto(); break;
      case "photo-retirer": changer(() => { e.photo = ""; }, "#fPhoto"); break;
      case "hotel-choisir":
        changer(() => { e.hotels.forEach((h, i) => { h.choisi = i === k ? !h.choisi : false; }); }, `[data-action="hotel-choisir"][data-k="${k}"]`);
        break;
      case "hotel-ouvrir": ouvrirItem("hotel", k, false, b); break;
      case "hotel-ajouter":
        e.hotels.push({ nom: "", prix: 0, site: "", lien: "", choisi: !e.hotels.some((h) => h.choisi) });
        tout(); ouvrirItem("hotel", e.hotels.length - 1, true, b);
        break;
      case "act-inclus":
        changer(() => { e.activites[k].inclus = e.activites[k].inclus === false; }, `[data-action="act-inclus"][data-k="${k}"]`);
        break;
      case "act-ouvrir": ouvrirItem("act", k, false, b); break;
      case "act-ajouter":
        e.activites.push({ nom: "", min: 0, max: 0, groupe: false, lien: "", note: "", inclus: true });
        tout(); ouvrirItem("act", e.activites.length - 1, true, b);
        break;
      case "trajet-ouvrir": ouvrirTransport("trajet", +b.dataset.j, -1, false, b); break;
      case "trajet-ajouter": {
        const t = lesTransports(e), suivante = brouillon.etapes[sel + 1];
        t.trajets.push({ titre: suivante ? "Aller à " + suivante.nom : "", note: "", options: [] });
        tout(); ouvrirTransport("trajet", t.trajets.length - 1, -1, true, b);
        break;
      }
      case "option-choisir": {
        const j = +b.dataset.j;
        changer(() => { lesTransports(e).trajets[j].options.forEach((o, i) => { o.choisi = i === k ? !o.choisi : false; }); }, `[data-action="option-choisir"][data-j="${j}"][data-k="${k}"]`);
        break;
      }
      case "option-ouvrir": ouvrirTransport("option", +b.dataset.j, k, false, b); break;
      case "option-ajouter": {
        const j = +b.dataset.j, tr = lesTransports(e).trajets[j];
        tr.options.push({ nom: "", min: 0, max: 0, groupe: false, details: "", liens: [], choisi: !tr.options.some((o) => o.choisi) });
        tout(); ouvrirTransport("option", j, tr.options.length - 1, true, b);
        break;
      }
      case "surplace-ouvrir": ouvrirTransport("surplace", -1, k, false, b); break;
      case "surplace-ajouter": {
        const t = lesTransports(e);
        t.surPlace.push({ nom: "", details: "", liens: [] });
        tout(); ouvrirTransport("surplace", -1, t.surPlace.length - 1, true, b);
        break;
      }
      case "ajouter-etape": ouvrirAjout(b); break;
      case "suppr-etape": supprimerEtape(+b.dataset.i, b); break;
      case "exporter": exporter(); break;
      case "reinitialiser":
        confirmer({
          titre: "Revenir à la version publiée ?",
          message: "Ce que tu as enregistré dans ce navigateur sera effacé. Tu retrouveras le voyage tel qu'il est sur le site.",
          oui: "Tout effacer", non: "Garder mes changements",
          action: async () => {
            try { localStorage.removeItem(CLE_VOYAGE); } catch (x) {}
            VOYAGE = await chargerVoyage();
            sortir(false);
            toast("Version publiée rétablie");
          }
        });
        break;
    }
  });

  // Champs texte de l'étape (nom, résumé, lien de photo)
  ed.addEventListener("input", (ev) => {
    const t = ev.target;
    const e = brouillon.etapes[sel];
    if (t.dataset.champ && e) {
      e[t.dataset.champ] = t.value;
      if (t.dataset.champ === "photo") {
        const p = photoSure(t.value);
        $("fPhotoApercu").style.backgroundImage = p ? `url('${p.replace(/'/g, "%27")}')` : "none";
      }
      liste(); apercu(); entete();
    }
    if (t.hasAttribute("data-transport")) { brouillon.transportParPersonne = nombre(t.value); apercuSansChamp(); }
  });
  // Met à jour le budget sans redessiner le champ qu'on est en train de taper
  function apercuSansChamp() {
    const pos = $("fTransport").selectionStart;
    apercu();
    const f = $("fTransport"); f.focus(); try { f.setSelectionRange(pos, pos); } catch (x) {}
  }
  ed.addEventListener("change", (ev) => {
    const t = ev.target;
    if (t.hasAttribute("data-depart") && t.value) { brouillon.depart = t.value; tout(); }
  });

  // En-tête
  $("edAnnuler").addEventListener("click", annuler);
  $("edEnregistrer").addEventListener("click", () => sortir(true));
  $("edRetour").addEventListener("click", () => {
    if (ecran === "etape") { ecran = "liste"; tout(); window.scrollTo(0, 0); }
    else annuler();
  });
  $("edOk").addEventListener("click", () => {
    if (ecran === "etape") { ecran = "liste"; tout(); window.scrollTo(0, 0); }
    else sortir(true);
  });
  document.querySelectorAll("[data-modifier]").forEach((b) => b.addEventListener("click", ouvrirModifier));
  window.addEventListener("resize", () => { if (document.body.classList.contains("edition")) entete(); });

  // ---------- Glisser pour réorganiser (poignée ⋮⋮) ----------
  let glisse = null;
  ed.addEventListener("pointerdown", (ev) => {
    const p = ev.target.closest("[data-poignee]");
    if (!p) return;
    ev.preventDefault();
    glisse = { i: +p.dataset.poignee };
    marquerDeplace();
    window.addEventListener("pointermove", bouger);
    window.addEventListener("pointerup", lacher, { once: true });
    window.addEventListener("pointercancel", lacher, { once: true });
  });
  function bouger(ev) {
    if (!glisse) return;
    const lignes = [...ed.querySelectorAll("[data-ligne]")];
    let cible = lignes.length - 1;
    for (let k = 0; k < lignes.length; k++) {
      const r = lignes[k].getBoundingClientRect();
      if (ev.clientY < r.top + r.height / 2) { cible = k; break; }
    }
    if (cible !== glisse.i) { deplacer(glisse.i, cible); glisse.i = cible; liste(); marquerDeplace(); }
  }
  function lacher() {
    window.removeEventListener("pointermove", bouger);
    glisse = null;
    tout();
  }
  function marquerDeplace() {
    const l = ed.querySelector(`[data-ligne="${glisse.i}"]`);
    if (l) l.classList.add("deplace");
  }
  function deplacer(de, vers) {
    const [x] = brouillon.etapes.splice(de, 1);
    brouillon.etapes.splice(vers, 0, x);
    if (sel === de) sel = vers;
    else if (de < sel && vers >= sel) sel--;
    else if (de > sel && vers <= sel) sel++;
  }
  // Au clavier : flèches haut / bas sur la poignée
  ed.addEventListener("keydown", (ev) => {
    const p = ev.target.closest("[data-poignee]");
    if (!p || (ev.key !== "ArrowUp" && ev.key !== "ArrowDown")) return;
    ev.preventDefault();
    const i = +p.dataset.poignee;
    const j = i + (ev.key === "ArrowUp" ? -1 : 1);
    if (j < 0 || j >= brouillon.etapes.length) return;
    deplacer(i, j);
    tout();
    ed.querySelector(`[data-poignee="${j}"]`).focus();
  });

  // ---------- Glisser une ligne vers la gauche = Supprimer ----------
  let swipe = null;
  ed.addEventListener("pointerdown", (ev) => {
    const c = ev.target.closest(".ed-ligne-contenu");
    if (!c || ev.target.closest("[data-poignee]")) return;
    swipe = { x: ev.clientX, y: ev.clientY, ligne: c.parentElement, fait: false };
  });
  ed.addEventListener("pointermove", (ev) => {
    if (!swipe || swipe.fait) return;
    const dx = ev.clientX - swipe.x, dy = ev.clientY - swipe.y;
    if (Math.abs(dx) > 40 && Math.abs(dy) < 30) {
      swipe.fait = true;
      ignorerClic = true;
      ed.querySelectorAll(".ed-ligne.glisse").forEach((l) => { if (l !== swipe.ligne) l.classList.remove("glisse"); });
      swipe.ligne.classList.toggle("glisse", dx < 0);
      swipe.ligne.querySelector(".supprimer-glisse").tabIndex = dx < 0 ? 0 : -1;
    }
  });
  ed.addEventListener("pointerup", () => {
    if (swipe && swipe.fait) setTimeout(() => { ignorerClic = false; }, 60);
    swipe = null;
  });

  // ---------- Supprimer une étape ----------
  function supprimerEtape(i, declencheur) {
    const e = brouillon.etapes[i];
    if (!e) return;
    const d = datesEtapes(brouillon);
    const reste = brouillon.etapes.length - 1 - i;
    const finApres = d.length ? plusJours(d[d.length - 1].fin, -e.nuits) : null;
    const morceaux = [];
    const nh = e.hotels.length, na = e.activites.length;
    if (nh) morceaux.push(nh === 1 ? "Son hôtel" : "Ses " + nh + " hôtels");
    if (na) morceaux.push((morceaux.length ? (na === 1 ? "son activité" : "ses " + na + " activités") : (na === 1 ? "Son activité" : "Ses " + na + " activités")));
    confirmer({
      titre: "Supprimer " + e.nom + " ?",
      message: [
        morceaux.length ? morceaux.join(" et ") + (morceaux.length > 1 || /s$/.test(morceaux[0]) ? " partent" : " part") + " avec elle" : "",
        reste ? "Les étapes suivantes avancent de " + pluriel(e.nuits, "nuit") : "",
        finApres && brouillon.etapes.length > 1 ? "Le retour passe au " + jourMois(finApres) : ""
      ].filter(Boolean).map((x) => x.replace(/\.?$/, ".")).join(" "),
      oui: "Supprimer l'étape", non: "Annuler",
      retour: declencheur,
      action: () => {
        const sauvegarde = clone(brouillon), selAvant = sel;
        brouillon.etapes.splice(i, 1);
        if (sel >= brouillon.etapes.length) sel = Math.max(0, brouillon.etapes.length - 1);
        else if (sel > i) sel--;
        ecran = "liste";
        tout();
        toast(e.nom + " supprimée", () => { brouillon = sauvegarde; sel = selAvant; tout(); });
      }
    });
  }

  // ---------- Photo depuis l'appareil (réduite pour tenir en mémoire) ----------
  function choisirPhoto() {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.onchange = () => {
      const f = input.files[0];
      if (!f) return;
      const lecteur = new FileReader();
      lecteur.onload = () => {
        const img = new Image();
        img.onload = () => {
          const max = 1200, r = Math.min(1, max / Math.max(img.width, img.height));
          const c = document.createElement("canvas");
          c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
          c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
          brouillon.etapes[sel].photo = c.toDataURL("image/jpeg", 0.78);
          tout();
          toast("Photo ajoutée");
        };
        img.src = lecteur.result;
      };
      lecteur.readAsDataURL(f);
    };
    input.click();
  }

  // ---------- Télécharger voyage.json ----------
  function exporter() {
    const blob = new Blob([JSON.stringify(normaliser(brouillon), null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "voyage.json";
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    toast("voyage.json téléchargé");
  }

  // ==========================================================
  //  LES FENÊTRES
  // ==========================================================
  function ouvrirFenetre(html, declencheur) {
    dernierFocus = declencheur || document.activeElement;
    fen.innerHTML = `<div class="fenetre-voile" data-voile>${html}</div>`;
    const premier = fen.querySelector("[data-premier]") || fen.querySelector("input, button");
    if (premier) premier.focus();
  }
  function fermerFenetre() {
    if (!fen.innerHTML) return;
    fen.innerHTML = "";
    if (dernierFocus && document.contains(dernierFocus)) dernierFocus.focus({ preventScroll: true });
    dernierFocus = null;
  }
  let surFermer = null; // ce qu'on fait si on ferme avec Échap ou un clic à côté
  fen.addEventListener("click", (ev) => {
    if (ev.target.hasAttribute("data-voile") && surFermer) surFermer();
  });
  document.addEventListener("keydown", (ev) => {
    if (!document.body.classList.contains("edition")) return;
    if (ev.key === "Escape" && fen.innerHTML && surFermer) { ev.preventDefault(); surFermer(); }
    // Garde le clavier dans la fenêtre ouverte
    if (ev.key === "Tab" && fen.innerHTML) {
      const f = [...fen.querySelectorAll("button, input, textarea, a[href]")].filter((x) => !x.disabled);
      if (!f.length) return;
      if (ev.shiftKey && document.activeElement === f[0]) { ev.preventDefault(); f[f.length - 1].focus(); }
      else if (!ev.shiftKey && document.activeElement === f[f.length - 1]) { ev.preventDefault(); f[0].focus(); }
    }
  });

  // ----- Confirmer (supprimer, annuler…) -----
  function confirmer(o) {
    surFermer = () => { surFermer = null; fermerFenetre(); };
    ouvrirFenetre(`
      <div class="fenetre confirmer" role="alertdialog" aria-modal="true" aria-labelledby="cTitre" aria-describedby="cMsg">
        <div class="carte-blanche">
          <div class="msg"><h2 id="cTitre">${esc(o.titre)}</h2><p id="cMsg">${esc(o.message)}</p></div>
          <button type="button" class="oui" data-c="oui">${esc(o.oui)}</button>
        </div>
        <button type="button" class="non" data-c="non" data-premier>${esc(o.non)}</button>
      </div>`, o.retour);
    fen.querySelector('[data-c="non"]').onclick = surFermer;
    fen.querySelector('[data-c="oui"]').onclick = () => { surFermer = null; fen.innerHTML = ""; o.action(); };
  }

  // ----- Petit message en bas avec « Annuler » -----
  let minuteur = null;
  function toast(texte, defaire) {
    let t = document.querySelector(".toast");
    if (!t) { t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
    t.innerHTML = `<span>${esc(texte)}</span>${defaire ? '<button type="button">Annuler</button>' : ""}`;
    if (defaire) t.querySelector("button").onclick = () => { defaire(); t.remove(); };
    clearTimeout(minuteur);
    minuteur = setTimeout(() => t.remove(), defaire ? 7000 : 2500);
  }

  // ----- Une activité ou un hôtel -----
  function ouvrirItem(type, k, nouveau, declencheur) {
    const e = brouillon.etapes[sel];
    const tab = type === "act" ? e.activites : e.hotels;
    const item = tab[k];
    const copie = clone(item);
    const fermer = (garder) => {
      surFermer = null;
      if (!garder) { if (nouveau) tab.splice(k, 1); else tab[k] = copie; }
      else if (nouveau && !String(item.nom).trim()) tab.splice(k, 1); // rien tapé : on n'ajoute rien
      fermerFenetre(); tout();
    };
    surFermer = () => fermer(false);
    const titre = type === "act" ? (nouveau ? "Nouvelle activité" : "Activité") : (nouveau ? "Nouvel hôtel" : "Hôtel");
    const corps = type === "act" ? `
      <div class="groupe">
        <div class="groupe-ligne"><label for="iNom">Nom</label><input id="iNom" data-i="nom" value="${esc(item.nom)}" placeholder="Ex. : Croisière sur le Mékong" data-premier></div>
        <div class="groupe-ligne"><label for="iMin">Prix</label><input id="iMin" data-i="min" inputmode="decimal" value="${item.min ? String(item.min).replace(".", ",") : ""}" placeholder="0 = gratuit" style="max-width:110px"><span aria-hidden="true" style="color:var(--texte-doux)">à</span><label class="cache-texte" for="iMax">Prix maximum (facultatif)</label><input id="iMax" data-i="max" inputmode="decimal" value="${item.max ? String(item.max).replace(".", ",") : ""}" placeholder="max. (facultatif)"></div>
        <div class="groupe-ligne"><span class="lbl" id="iParLbl">Le prix est</span><div class="segment" role="group" aria-labelledby="iParLbl"><button type="button" data-i-groupe="0" aria-pressed="${!item.groupe}">par personne</button><button type="button" data-i-groupe="1" aria-pressed="${!!item.groupe}">pour le groupe</button></div></div>
        <div class="groupe-ligne"><label for="iLien">Lien</label><input id="iLien" data-i="lien" type="url" value="${esc(item.lien)}" placeholder="https://…"></div>
      </div>
      <div class="groupe"><div class="groupe-ligne" style="justify-content:space-between"><span id="iInclusLbl" style="font-size:15px">Compter dans le budget</span><button type="button" class="interrupteur" role="switch" aria-checked="${item.inclus !== false}" aria-labelledby="iInclusLbl" data-i-inclus><span></span></button></div></div>
      <div class="groupe"><div class="groupe-ligne" style="align-items:flex-start"><label for="iNote" style="padding-top:12px">Petite note</label><textarea id="iNote" data-i="note" placeholder="Affichée sous le nom dans la fiche">${esc(item.note)}</textarea></div></div>
      ${nouveau ? "" : `<button type="button" class="bouton-danger" data-i-suppr>Supprimer l'activité</button>`}` : `
      <div class="groupe">
        <div class="groupe-ligne"><label for="iNom">Nom</label><input id="iNom" data-i="nom" value="${esc(item.nom)}" placeholder="Ex. : Riverside Lodge" data-premier></div>
        <div class="groupe-ligne"><label for="iPrix">Prix / nuit</label><input id="iPrix" data-i="prix" inputmode="decimal" value="${item.prix ? String(item.prix).replace(".", ",") : ""}" placeholder="en €"></div>
        <div class="groupe-ligne"><label for="iSite">Site</label><input id="iSite" data-i="site" value="${esc(item.site)}" placeholder="Ex. : Booking, Airbnb…"></div>
        <div class="groupe-ligne"><label for="iLien">Lien</label><input id="iLien" data-i="lien" type="url" value="${esc(item.lien)}" placeholder="https://…"></div>
      </div>
      <div class="groupe"><div class="groupe-ligne" style="justify-content:space-between"><span style="display:flex;flex-direction:column"><span id="iChoisiLbl" style="font-size:15px">C'est l'hôtel choisi</span><small style="font-size:12px;color:var(--texte-doux)">Les autres restent pour comparer</small></span><button type="button" class="interrupteur" role="switch" aria-checked="${item.choisi}" aria-labelledby="iChoisiLbl" data-i-choisi><span></span></button></div></div>
      <div class="info" id="iInfo"></div>
      ${nouveau ? "" : `<button type="button" class="bouton-danger" data-i-suppr>Supprimer l'hôtel</button>`}`;
    ouvrirFenetre(`
      <div class="fenetre" role="dialog" aria-modal="true" aria-labelledby="iTitre">
        <div class="fenetre-haut">
          <button type="button" class="lien-texte" data-i-annuler>Annuler</button>
          <h2 id="iTitre">${titre}</h2>
          <button type="button" class="lien-texte" data-i-ok>OK</button>
        </div>
        <div class="fenetre-corps">${corps}</div>
      </div>`, declencheur);

    const info = () => { const i = $("iInfo"); if (i) i.textContent = e.nuits + " nuit" + (e.nuits > 1 ? "s" : "") + " × " + euros(item.prix) + " = " + euros(item.prix * e.nuits) + (item.choisi ? " dans le budget" : " (pas compté)"); };
    info();
    const f = fen.querySelector(".fenetre");
    f.addEventListener("input", (ev) => {
      const champ = ev.target.dataset.i;
      if (!champ) return;
      item[champ] = ["min", "max", "prix"].includes(champ) ? nombre(ev.target.value) : ev.target.value;
      info(); liste(); apercu();
    });
    f.addEventListener("click", (ev) => {
      const t = ev.target.closest("button");
      if (!t) return;
      if (t.hasAttribute("data-i-annuler")) fermer(false);
      else if (t.hasAttribute("data-i-ok")) fermer(true);
      else if (t.dataset.iGroupe != null) {
        item.groupe = t.dataset.iGroupe === "1";
        f.querySelectorAll("[data-i-groupe]").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.iGroupe === t.dataset.iGroupe)));
      } else if (t.hasAttribute("data-i-inclus")) {
        item.inclus = item.inclus === false; t.setAttribute("aria-checked", String(item.inclus));
      } else if (t.hasAttribute("data-i-choisi")) {
        item.choisi = !item.choisi;
        if (item.choisi) e.hotels.forEach((h) => { if (h !== item) h.choisi = false; });
        t.setAttribute("aria-checked", String(item.choisi)); info();
      } else if (t.hasAttribute("data-i-suppr")) {
        const sauvegarde = clone(brouillon);
        tab.splice(k, 1);
        surFermer = null; fermerFenetre(); tout();
        toast((type === "act" ? "Activité" : "Hôtel") + " supprimé" + (type === "act" ? "e" : ""), () => { brouillon = sauvegarde; tout(); });
      }
      apercu();
    });
    f.addEventListener("keydown", (ev) => { if (ev.key === "Enter" && ev.target.tagName === "INPUT") fermer(true); });
  }

  // ----- Un trajet, une option de trajet ou un lieu « sur place » -----
  function lesTransports(e) { return e.transports || (e.transports = { trajets: [], surPlace: [] }); }
  function ouvrirTransport(type, j, k, nouveau, declencheur) {
    const e = brouillon.etapes[sel];
    const t = lesTransports(e);
    const tab = type === "trajet" ? t.trajets : type === "option" ? t.trajets[j].options : t.surPlace;
    const idx = type === "trajet" ? j : k;
    const item = tab[idx];
    const copie = clone(item);
    const cleNomItem = type === "trajet" ? "titre" : "nom";
    const fermer = (garder) => {
      surFermer = null;
      if (!garder) { if (nouveau) tab.splice(idx, 1); else tab[idx] = copie; }
      else if (nouveau && !String(item[cleNomItem]).trim()) tab.splice(idx, 1); // rien tapé : on n'ajoute rien
      fermerFenetre(); tout();
    };
    surFermer = () => fermer(false);
    const champLiens = `
      <div class="groupe"><div class="groupe-ligne" style="align-items:flex-start"><label for="tLiens" style="padding-top:12px">Liens</label><textarea id="tLiens" data-t-liens placeholder="Un lien par ligne. Tu peux mettre un nom avant :\nGiant Ibis https://www.giantibis.com">${esc(liensEnTexte(item.liens))}</textarea></div></div>`;
    let titre, corps, supprTexte;
    if (type === "trajet") {
      titre = nouveau ? "Nouveau trajet" : "Trajet";
      supprTexte = "Supprimer ce trajet";
      corps = `
        <div class="groupe">
          <div class="groupe-ligne"><label for="tTitre">Titre</label><input id="tTitre" data-t="titre" value="${esc(item.titre)}" placeholder="Ex. : Aller à Kampot" data-premier></div>
          <div class="groupe-ligne" style="align-items:flex-start"><label for="tNote" style="padding-top:12px">Note</label><textarea id="tNote" data-t="note" placeholder="Ex. : Horaires à confirmer">${esc(item.note)}</textarea></div>
        </div>
        <p style="margin:0 6px;font-size:13px;line-height:1.4;color:var(--texte-doux)">Les options (bus, bateau, taxi…) s'ajoutent sous le trajet, dans la fiche.</p>`;
    } else if (type === "option") {
      titre = nouveau ? "Nouvelle option" : "Option de trajet";
      supprTexte = "Supprimer cette option";
      corps = `
        <div class="groupe">
          <div class="groupe-ligne"><label for="tNom">Nom</label><input id="tNom" data-t="nom" value="${esc(item.nom)}" placeholder="Ex. : Bus VIP, ferry, taxi…" data-premier></div>
          <div class="groupe-ligne"><label for="tMin">Prix</label><input id="tMin" data-t="min" inputmode="decimal" value="${item.min ? String(item.min).replace(".", ",") : ""}" placeholder="0 = gratuit" style="max-width:110px"><span aria-hidden="true" style="color:var(--texte-doux)">à</span><label class="cache-texte" for="tMax">Prix maximum (facultatif)</label><input id="tMax" data-t="max" inputmode="decimal" value="${item.max ? String(item.max).replace(".", ",") : ""}" placeholder="max. (facultatif)"></div>
          <div class="groupe-ligne"><span class="lbl" id="tParLbl">Le prix est</span><div class="segment" role="group" aria-labelledby="tParLbl"><button type="button" data-t-groupe="0" aria-pressed="${!item.groupe}">par personne</button><button type="button" data-t-groupe="1" aria-pressed="${!!item.groupe}">pour le groupe</button></div></div>
          <div class="groupe-ligne" style="align-items:flex-start"><label for="tDetails" style="padding-top:12px">Détails</label><textarea id="tDetails" data-t="details" placeholder="Horaires, durée, d'où ça part…">${esc(item.details)}</textarea></div>
        </div>
        ${champLiens}
        <div class="groupe"><div class="groupe-ligne" style="justify-content:space-between"><span style="display:flex;flex-direction:column"><span id="tChoisiLbl" style="font-size:15px">C'est l'option choisie</span><small style="font-size:12px;color:var(--texte-doux)">Comptée dans le budget</small></span><button type="button" class="interrupteur" role="switch" aria-checked="${item.choisi}" aria-labelledby="tChoisiLbl" data-t-choisi><span></span></button></div></div>`;
    } else {
      titre = nouveau ? "Nouveau lieu" : "Sur place";
      supprTexte = "Supprimer ce lieu";
      corps = `
        <div class="groupe">
          <div class="groupe-ligne"><label for="tNom">Lieu</label><input id="tNom" data-t="nom" value="${esc(item.nom)}" placeholder="Ex. : Palais Royal, port…" data-premier></div>
          <div class="groupe-ligne" style="align-items:flex-start"><label for="tDetails" style="padding-top:12px">Comment y aller</label><textarea id="tDetails" data-t="details" placeholder="Ex. : tuktuk ~5 min · ~2–4 €">${esc(item.details)}</textarea></div>
        </div>
        ${champLiens}`;
    }
    ouvrirFenetre(`
      <div class="fenetre" role="dialog" aria-modal="true" aria-labelledby="tFenTitre">
        <div class="fenetre-haut">
          <button type="button" class="lien-texte" data-t-annuler>Annuler</button>
          <h2 id="tFenTitre">${titre}</h2>
          <button type="button" class="lien-texte" data-t-ok>OK</button>
        </div>
        <div class="fenetre-corps">${corps}
          ${nouveau ? "" : `<button type="button" class="bouton-danger" data-t-suppr>${supprTexte}</button>`}
        </div>
      </div>`, declencheur);

    const f = fen.querySelector(".fenetre");
    f.addEventListener("input", (ev) => {
      const tg = ev.target;
      if (tg.hasAttribute("data-t-liens")) item.liens = texteEnLiens(tg.value);
      else if (tg.dataset.t) item[tg.dataset.t] = ["min", "max"].includes(tg.dataset.t) ? nombre(tg.value) : tg.value;
      else return;
      liste(); apercu();
    });
    f.addEventListener("click", (ev) => {
      const b = ev.target.closest("button");
      if (!b) return;
      if (b.hasAttribute("data-t-annuler")) fermer(false);
      else if (b.hasAttribute("data-t-ok")) fermer(true);
      else if (b.dataset.tGroupe != null) {
        item.groupe = b.dataset.tGroupe === "1";
        f.querySelectorAll("[data-t-groupe]").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.tGroupe === b.dataset.tGroupe)));
      } else if (b.hasAttribute("data-t-choisi")) {
        item.choisi = !item.choisi;
        if (item.choisi) tab.forEach((o) => { if (o !== item) o.choisi = false; });
        b.setAttribute("aria-checked", String(item.choisi));
      } else if (b.hasAttribute("data-t-suppr")) {
        const sauvegarde = clone(brouillon);
        tab.splice(idx, 1);
        surFermer = null; fermerFenetre(); tout();
        toast((type === "trajet" ? "Trajet supprimé" : type === "option" ? "Option supprimée" : "Lieu supprimé"), () => { brouillon = sauvegarde; tout(); });
      }
      apercu();
    });
    f.addEventListener("keydown", (ev) => { if (ev.key === "Enter" && ev.target.tagName === "INPUT") fermer(true); });
  }

  // ----- Ajouter une étape -----
  function ouvrirAjout(declencheur) {
    const utilisees = brouillon.etapes.map((x) => x.couleur);
    const aj = {
      nom: "", lieu: null, resultats: [], cherche: "",
      pos: brouillon.etapes.length - 1, nuits: 2,
      couleur: COULEURS.find((c) => !utilisees.includes(c)) || COULEURS[0]
    };
    surFermer = () => { surFermer = null; fermerFenetre(); };
    ouvrirFenetre(`
      <div class="fenetre" role="dialog" aria-modal="true" aria-labelledby="aTitre">
        <div class="fenetre-haut">
          <button type="button" class="lien-texte" data-a="annuler">Annuler</button>
          <h2 id="aTitre">Nouvelle étape</h2>
          <button type="button" class="lien-texte" data-a="ajouter">Ajouter</button>
        </div>
        <div class="fenetre-corps">
          <div class="groupe"><div class="groupe-ligne">
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="5.2" stroke="#9a8a7a" stroke-width="1.6" fill="none"/><path d="M11 11l3.5 3.5" stroke="#9a8a7a" stroke-width="1.6" stroke-linecap="round"/></svg>
            <label class="cache-texte" for="aNom">Nom de la ville ou du lieu</label>
            <input id="aNom" placeholder="Ville ou lieu (ex. : Kep)" autocomplete="off" data-premier>
          </div></div>
          <div class="groupe suggestions" id="aSugg" aria-live="polite"></div>
          <p class="groupe-titre">Où dans le voyage ?</p>
          <div class="groupe places" id="aPlaces" role="group" aria-label="Position de la nouvelle étape"></div>
          <div class="groupe">
            <div class="groupe-ligne" style="justify-content:space-between;padding-right:6px">
              <span id="aNuitsLbl" style="font-size:15px;color:var(--texte-doux)">Nuits</span>
              <div class="compteur" role="group" aria-labelledby="aNuitsLbl" style="background:var(--beige);height:44px;padding:0 2px">
                <button type="button" data-a="moins" aria-label="Une nuit de moins">−</button>
                <output id="aNuits">${aj.nuits}</output>
                <button type="button" data-a="plus" aria-label="Une nuit de plus">+</button>
              </div>
            </div>
            <div class="groupe-ligne" style="justify-content:space-between">
              <span id="aCoulLbl" style="font-size:15px;color:var(--texte-doux)">Couleur</span>
              <div class="couleurs" id="aCouleurs" role="group" aria-labelledby="aCoulLbl" style="justify-content:flex-end"></div>
            </div>
          </div>
          <div class="info" id="aInfo"></div>
          <p style="margin:0 6px;font-size:13px;line-height:1.4;color:var(--texte-doux)">Tu ajouteras l'hôtel, la photo et les activités juste après, dans la fiche de l'étape.</p>
        </div>
      </div>`, declencheur);

    const f = fen.querySelector(".fenetre");
    function places() {
      const choix = [{ v: -1, t: "Au début" }].concat(brouillon.etapes.map((x, i) => ({ v: i, t: "Après " + x.nom })));
      $("aPlaces").innerHTML = choix.map((c) => `<button type="button" data-a="place" data-v="${c.v}" aria-pressed="${c.v === aj.pos}">${esc(c.t)}</button>`).join("");
    }
    function couleurs() {
      $("aCouleurs").innerHTML = COULEURS.map((c) => `<button type="button" data-a="couleur" data-c="${c}" aria-pressed="${c === aj.couleur}" aria-label="Couleur ${c}" style="color:${c};width:28px"><span style="background:${c};width:20px;height:20px"></span></button>`).join("");
    }
    function sugg() {
      const z = $("aSugg");
      if (aj.cherche === "en cours") { z.innerHTML = `<p class="vide" style="padding:0 14px">Recherche…</p>`; return; }
      if (!aj.resultats.length) {
        z.innerHTML = aj.nom.trim().length > 1 && aj.cherche === "fini"
          ? `<p class="vide" style="padding:0 14px">Lieu pas trouvé : l'étape sera ajoutée sans point sur la carte.</p>` : "";
        return;
      }
      z.innerHTML = aj.resultats.map((r, i) => `
        <button type="button" data-a="lieu" data-r="${i}" aria-pressed="${aj.lieu === r}">
          <svg width="14" height="18" viewBox="0 0 14 18" aria-hidden="true"><path d="M7 17s5.5-5.6 5.5-10A5.5 5.5 0 0 0 1.5 7c0 4.4 5.5 10 5.5 10z" stroke="#b45309" stroke-width="1.5" fill="none"/><circle cx="7" cy="7" r="2" fill="#b45309"/></svg>
          <span><strong style="font-size:15px">${esc(r.nom)}</strong><small>${esc(r.ou)}</small></span>
        </button>`).join("");
    }
    function infos() {
      const nom = aj.nom.trim() || "La nouvelle étape";
      const n = aj.pos + 2;
      const apres = brouillon.etapes[aj.pos + 1];
      const d = datesEtapes(brouillon);
      const fin = d.length ? plusJours(d[d.length - 1].fin, aj.nuits) : plusJours(dateDepart(brouillon), aj.nuits);
      $("aInfo").textContent = nom + " devient l'étape " + n + ". " +
        (apres ? "À partir de " + apres.nom + ", les dates se décalent de " + pluriel(aj.nuits, "nuit") + ". " : "") +
        ("Retour le " + jourMois(fin)).replace(/\.?$/, ".");
      $("aNuits").textContent = aj.nuits;
    }
    places(); couleurs(); sugg(); infos();

    let attente = null, numero = 0;
    $("aNom").addEventListener("input", (ev) => {
      aj.nom = ev.target.value; aj.lieu = null; aj.resultats = [];
      infos();
      clearTimeout(attente);
      if (aj.nom.trim().length < 2) { aj.cherche = ""; sugg(); return; }
      aj.cherche = "en cours"; sugg();
      const ici = ++numero;
      attente = setTimeout(async () => {
        try {
          const r = await fetch("https://nominatim.openstreetmap.org/search?format=json&limit=4&accept-language=fr&q=" + encodeURIComponent(aj.nom.trim()));
          const data = await r.json();
          if (ici !== numero) return;
          aj.resultats = data.map((x) => {
            const morceaux = String(x.display_name || "").split(",").map((s) => s.trim());
            return { nom: x.name || morceaux[0], ou: morceaux.slice(1, 4).join(", "), lat: +x.lat, lng: +x.lon };
          });
          if (aj.resultats.length) aj.lieu = aj.resultats[0];
        } catch (x) { aj.resultats = []; }
        aj.cherche = "fini"; sugg();
      }, 450);
    });
    $("aNom").addEventListener("keydown", (ev) => { if (ev.key === "Enter") { ev.preventDefault(); valider(); } });

    function valider() {
      if (!aj.nom.trim()) { $("aNom").focus(); $("aNom").placeholder = "Écris d'abord le nom de l'étape"; return; }
      const nouvelle = {
        nom: aj.lieu ? aj.lieu.nom : aj.nom.trim(), nuits: aj.nuits, couleur: aj.couleur, resume: "",
        lat: aj.lieu ? aj.lieu.lat : null, lng: aj.lieu ? aj.lieu.lng : null,
        photo: "", hotels: [], activites: []
      };
      brouillon.etapes.splice(aj.pos + 1, 0, nouvelle);
      sel = aj.pos + 1;
      ecran = "etape";
      surFermer = null; fen.innerHTML = ""; dernierFocus = null;
      tout();
      window.scrollTo(0, 0);
      toast(nouvelle.nom + " ajoutée");
      if ($("fResume")) $("fResume").focus({ preventScroll: true });
    }

    f.addEventListener("click", (ev) => {
      const b = ev.target.closest("[data-a]");
      if (!b) return;
      switch (b.dataset.a) {
        case "annuler": surFermer(); break;
        case "ajouter": valider(); break;
        case "place": aj.pos = +b.dataset.v; places(); infos(); f.querySelector(`[data-a="place"][data-v="${aj.pos}"]`).focus(); break;
        case "couleur": aj.couleur = b.dataset.c; couleurs(); f.querySelector(`[data-a="couleur"][data-c="${aj.couleur}"]`).focus(); break;
        case "moins": aj.nuits = Math.max(1, aj.nuits - 1); infos(); break;
        case "plus": aj.nuits = Math.min(60, aj.nuits + 1); infos(); break;
        case "lieu": aj.lieu = aj.resultats[+b.dataset.r]; sugg(); f.querySelector(`[data-a="lieu"][data-r="${b.dataset.r}"]`).focus(); break;
      }
    });
  }
})();
