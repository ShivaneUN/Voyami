// ==========================================================
//  ACCUEIL.JS — la page d'accueil : la liste des voyages
//  Visiteurs : les voyages publics. Organisateur : tous ses
//  voyages, avec le bouton « Nouveau voyage ».
// ==========================================================
(function () {
  const $ = (id) => document.getElementById(id);
  const MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
  const BADGES = { prive: "Privé", lien: "Avec le lien", public: "Public" };
  let voyages = [];

  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const photoSure = (u) => (/^https?:\/\//i.test(String(u || "").trim()) || /^data:image\//i.test(String(u || "")) ? String(u).trim() : "");

  function resume(d) {
    const etapes = (d && d.etapes) || [];
    const nuits = etapes.reduce((s, e) => s + (parseInt(e.nuits, 10) || 1), 0);
    const p = String((d && d.depart) || "").split("-").map(Number);
    let txt = etapes.length + " étape" + (etapes.length > 1 ? "s" : "");
    if (p.length === 3 && p[0]) {
      const a = new Date(p[0], p[1] - 1, p[2]), b = new Date(p[0], p[1] - 1, p[2] + nuits);
      txt = a.getDate() + " " + MOIS[a.getMonth()] + " → " + b.getDate() + " " + MOIS[b.getMonth()] + " · " + txt;
    }
    return txt;
  }
  function budget(d) {
    let total = 0;
    ((d && d.etapes) || []).forEach((e) => {
      const h = (e.hotels || []).find((x) => x.choisi);
      if (h) total += (Number(h.prix) || 0) * (parseInt(e.nuits, 10) || 1);
      (e.activites || []).forEach((a) => { if (a.inclus !== false) total += (Number(a.min) || 0) * (a.groupe ? 1 : 2); });
    });
    const avecTrajets = ((d && d.etapes) || []).some((e) => e.transports);
    if (avecTrajets) {
      d.etapes.forEach((e) => ((e.transports && e.transports.trajets) || []).forEach((tr) => {
        const o = (tr.options || []).find((x) => x.choisi);
        if (o) total += (Number(o.min) || 0) * (o.groupe ? 1 : 2);
      }));
    } else total += (Number(d && d.transportParPersonne) || 0) * 2;
    return total ? "Env. " + Math.round(total).toLocaleString("fr-FR") + " € pour 2" : "";
  }

  function dessiner() {
    const q = $("cherche").value.trim().toLowerCase();
    const liste = voyages.filter((v) => !q || v.titre.toLowerCase().includes(q) ||
      ((v.donnees && v.donnees.etapes) || []).some((e) => String(e.nom).toLowerCase().includes(q)));
    if (!liste.length) {
      $("liste").innerHTML = `<p class="vide">${voyages.length ? "Aucun voyage ne correspond." : "Aucun voyage pour l'instant."}</p>`;
      return;
    }
    $("liste").innerHTML = liste.map((v) => {
      const e0 = ((v.donnees && v.donnees.etapes) || [])[0] || {};
      const photo = photoSure(e0.photo);
      const fond = photo ? `style="background-image:url('${esc(photo.replace(/'/g, "%27"))}')"` : `style="background:${esc(e0.couleur || "#b45309")}"`;
      const badge = window.Nuage && Nuage.organisateur ? `<span class="acc-badge ${esc(v.visibilite)}">${BADGES[v.visibilite] || ""}</span>` : "";
      const prix = v.afficher_prix !== false || (window.Nuage && Nuage.organisateur) ? budget(v.donnees) : "";
      return `<a class="acc-carte" href="index.html?v=${encodeURIComponent(v.slug)}">
        <span class="acc-photo" ${fond}>${badge}</span>
        <span class="acc-infos">
          <strong>${esc(v.titre)}</strong>
          <small>${esc(resume(v.donnees))}</small>
          ${prix ? `<small class="acc-prix">${esc(prix)}</small>` : ""}
        </span>
      </a>`;
    }).join("");
  }

  async function charger() {
    if (window.Nuage && await Nuage.pret) {
      try {
        voyages = await Nuage.listerVoyages();
        // Première connexion de l'organisateur : on met en ligne le voyage du Cambodge
        if (!voyages.length && Nuage.organisateur) {
          await Nuage.creerVoyage({ slug: "cambodge", titre: "Cambodge", donnees: VOYAGE_PAR_DEFAUT, visibilite: "public", afficher_prix: true });
          voyages = await Nuage.listerVoyages();
        }
        // Pas encore en ligne : les visiteurs voient quand même le Cambodge
        if (!voyages.some((v) => v.slug === "cambodge") && !Nuage.organisateur && (await Nuage.lireVoyage("cambodge")) === null) {
          voyages.push({ slug: "cambodge", titre: "Cambodge", donnees: VOYAGE_PAR_DEFAUT, visibilite: "public", afficher_prix: true });
        }
      } catch (e) { voyages = []; }
    } else {
      voyages = [{ slug: "cambodge", titre: "Cambodge", donnees: VOYAGE_PAR_DEFAUT, visibilite: "public", afficher_prix: true }];
    }
    dessiner();
  }

  // ---------- Organisateur : connexion ----------
  function majOrga() {
    if (!window.Nuage || !Nuage.actif) { $("orgaBouton").hidden = true; return; }
    $("orgaBouton").textContent = Nuage.organisateur ? "Se déconnecter" : "Organisateur";
    $("orgaForm").hidden = true;
    $("orgaEtat").textContent = "";
  }
  $("orgaBouton").addEventListener("click", async () => {
    if (Nuage.organisateur) { try { await Nuage.seDeconnecter(); } catch (e) {} return; }
    $("orgaForm").hidden = !$("orgaForm").hidden;
    if (!$("orgaForm").hidden) $("orgaMdp").focus();
  });
  $("orgaForm").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    try { await Nuage.seConnecter($("orgaMdp").value); $("orgaMdp").value = ""; }
    catch (e) { $("orgaEtat").textContent = e.message; }
  });

  // ---------- Organisateur : nouveau voyage ----------
  $("nouveau").addEventListener("click", () => {
    $("formNouveau").hidden = false;
    $("nouveau").hidden = true;
    if (!$("nDepart").value) $("nDepart").value = new Date().toISOString().slice(0, 10);
    $("nNom").focus();
  });
  $("nAnnuler").addEventListener("click", () => { $("formNouveau").hidden = true; $("nouveau").hidden = false; });
  $("formNouveau").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const titre = $("nNom").value.trim().slice(0, 80);
    if (!titre) return;
    const slug = Nuage.cle(titre, 40) + "-" + Math.random().toString(36).slice(2, 7);
    try {
      await Nuage.creerVoyage({ slug, titre, donnees: { depart: $("nDepart").value, transportParPersonne: 0, etapes: [] }, visibilite: "prive", afficher_prix: true });
      location.href = "index.html?v=" + encodeURIComponent(slug) + "#modifier";
    } catch (e) { $("nErreur").textContent = "Le voyage n'a pas pu être créé. Réessaie."; }
  });

  $("cherche").addEventListener("input", dessiner);

  // ---------- Lancement ----------
  (async function () {
    await charger();
    majOrga();
    if (window.Nuage && Nuage.actif) Nuage.surChangement(() => { majOrga(); charger(); });
  })();
})();
