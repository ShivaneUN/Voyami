// ==========================================================
//  APP.JS — l'affichage du voyage (mode lecture)
//  Normalement tu n'as pas besoin d'y toucher : les textes,
//  prix et liens sont dans donnees.js (ou dans le mode Modifier).
// ==========================================================

const CLE_VOYAGE = "voyageCambodgeNouveau_v1"; // ce que tu as modifié, gardé dans ce navigateur
const CLE_PERS = "voyageCambodgePeople";       // le nombre de personnes (partagé avec l'ancienne version)
const EUR_EN_RIELS = 4600;
const COULEURS = ["#b45309", "#15803d", "#0f766e", "#1d4ed8", "#0e7490", "#be185d", "#b91c1c", "#6d28d9", "#a16207", "#4d7c0f"];
const MOIS_COURTS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const MOIS_LONGS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

// Le voyage à afficher : index.html?v=cambodge (sans ?v= : le Cambodge)
const SLUG_VOYAGE = (new URLSearchParams(location.search).get("v") || "cambodge").toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 60) || "cambodge";
let INFO_VOYAGE = { titre: "Cambodge", visibilite: "public", afficher_prix: true, afficher_budget: true }; // réglages de partage (en ligne)
let choixManuel = false; // l'utilisateur a déjà choisi une étape

let VOYAGE = null;   // le voyage affiché
let choisie = 0;     // l'étape ouverte
let personnes = 2;
try { personnes = parseInt(localStorage.getItem(CLE_PERS), 10) || 2; } catch (e) {}

// ---------- Petits outils ----------
const $ = (id) => document.getElementById(id);
const estTelephone = () => window.matchMedia("(max-width: 899px)").matches;

// Protège le texte tapé par l'utilisateur avant de l'afficher
function esc(t) {
  return String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
// N'accepte que les vrais liens internet
function lienSur(url) { return /^https?:\/\//i.test(String(url || "").trim()) ? String(url).trim() : ""; }
function photoSure(url) { const u = String(url || "").trim(); return /^https?:\/\//i.test(u) || /^data:image\//i.test(u) ? u : ""; }

function euros(n) {
  n = Number(n) || 0;
  return n.toLocaleString("fr-FR", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }) + " €";
}
function plage(a, b) {
  return b && b > a ? euros(a).replace(" €", "") + "–" + euros(b) : euros(a);
}
// Couleur très claire à partir de la couleur d'une étape
function teinte(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || "");
  if (!m) return "#f6ede1";
  const n = parseInt(m[1], 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(255 - (255 - v) * 0.14));
  return "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("");
}

// ---------- Dates ----------
function dateDepart(v) {
  const p = String(v.depart || "").split("-").map(Number);
  return p.length === 3 && p[0] ? new Date(p[0], p[1] - 1, p[2]) : new Date(2026, 11, 7);
}
function plusJours(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
// Pour chaque étape : date d'arrivée et de départ
function datesEtapes(v) {
  let d = dateDepart(v);
  return v.etapes.map((e) => { const debut = d; d = plusJours(d, e.nuits); return { debut, fin: d }; });
}
function dateCourte(a, b) {
  return a.getMonth() === b.getMonth()
    ? a.getDate() + "–" + b.getDate() + " " + MOIS_COURTS[b.getMonth()]
    : a.getDate() + " " + MOIS_COURTS[a.getMonth()] + "–" + b.getDate() + " " + MOIS_COURTS[b.getMonth()];
}
function dateLongue(a, b) {
  return a.getMonth() === b.getMonth()
    ? a.getDate() + " → " + b.getDate() + " " + MOIS_LONGS[b.getMonth()]
    : a.getDate() + " " + MOIS_LONGS[a.getMonth()] + " → " + b.getDate() + " " + MOIS_LONGS[b.getMonth()];
}
function jourMois(d) { return d.getDate() + " " + MOIS_COURTS[d.getMonth()]; }

// ---------- Budget ----------
// Hôtels : prix × nuits (pour la chambre). Activités et transport : × personnes
// (sauf une activité marquée « pour le groupe »).
function calculerBudget(v, pers) {
  let hotels = 0, actMin = 0, actMax = 0;
  v.etapes.forEach((e) => {
    const h = e.hotels.find((x) => x.choisi);
    if (h) hotels += (Number(h.prix) || 0) * e.nuits;
    e.activites.forEach((a) => {
      if (a.inclus === false) return;
      const fois = a.groupe ? 1 : pers;
      const min = Number(a.min) || 0;
      const max = Number(a.max) > min ? Number(a.max) : min;
      actMin += min * fois; actMax += max * fois;
    });
  });
  const t = budgetTransport(v, pers);
  return { hotels, actMin, actMax, transport: t.min, transportMax: t.max, min: hotels + actMin + t.min, max: hotels + actMax + t.max };
}

// ---------- Transports ----------
// Le transport compté = l'option choisie de chaque trajet (× personnes, sauf « pour le groupe »).
// S'il n'y a encore aucun trajet nulle part, on garde l'ancien total « par personne ».
function aDesTransports(v) { return v.etapes.some((e) => e.transports); }
function budgetTransport(v, pers) {
  if (!aDesTransports(v)) { const t = (Number(v.transportParPersonne) || 0) * pers; return { min: t, max: t }; }
  let min = 0, max = 0;
  v.etapes.forEach((e) => {
    ((e.transports && e.transports.trajets) || []).forEach((tr) => {
      const o = (tr.options || []).find((x) => x.choisi);
      if (!o) return;
      const fois = o.groupe ? 1 : pers;
      const a = Number(o.min) || 0, b = Number(o.max) > a ? Number(o.max) : a;
      min += a * fois; max += b * fois;
    });
  });
  return { min, max };
}
// Un lien : { texte, url }. On montre le nom, sinon le nom du site.
function domaine(url) { try { return new URL(url).hostname.replace(/^www\./, ""); } catch (e) { return "lien"; } }
function normaliserLiens(ls) {
  return (Array.isArray(ls) ? ls : []).map((l) => ({ texte: String((l && l.texte) || "").trim(), url: String((l && l.url) || "").trim() })).filter((l) => lienSur(l.url));
}
// Texte « un lien par ligne » ⇄ liste de liens (« Giant Ibis https://… »)
function liensEnTexte(ls) { return (ls || []).map((l) => (l.texte ? l.texte + " " : "") + l.url).join("\n"); }
function texteEnLiens(t) {
  return String(t || "").split("\n").map((ligne) => {
    const m = ligne.match(/https?:\/\/\S+/i);
    if (!m) return null;
    const texte = (ligne.slice(0, m.index) + ligne.slice(m.index + m[0].length)).replace(/[\s:—–-]+$/, "").trim();
    return { texte, url: m[0] };
  }).filter(Boolean);
}
function normaliserTransports(t) {
  return {
    trajets: ((t && t.trajets) || []).map((tr) => ({
      titre: tr.titre || "", note: tr.note || "",
      options: (tr.options || []).map((o) => ({
        nom: o.nom || "", min: Number(o.min) || 0, max: Number(o.max) || 0, groupe: !!o.groupe,
        details: o.details || "", liens: normaliserLiens(o.liens), choisi: !!o.choisi
      }))
    })),
    surPlace: ((t && t.surPlace) || []).map((sp) => ({ nom: sp.nom || "", details: sp.details || "", liens: normaliserLiens(sp.liens) }))
  };
}
// Reprend les transports de l'ancienne version pour les étapes qui n'en ont pas encore
function cleNom(n) { return String(n || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); }
function completerTransports(v) {
  if (typeof TRANSPORTS_PAR_DEFAUT === "undefined") return v;
  const parNom = {};
  Object.keys(TRANSPORTS_PAR_DEFAUT).forEach((k) => { parNom[cleNom(k)] = TRANSPORTS_PAR_DEFAUT[k]; });
  v.etapes.forEach((e) => {
    if (e.transports) return;
    const t = parNom[cleNom(e.nom)];
    if (t) e.transports = normaliserTransports(t);
  });
  return v;
}

// ---------- Chargement / enregistrement ----------
// Remet chaque étape « en ordre » (champs manquants, nombres…)
function normaliser(v) {
  const n = JSON.parse(JSON.stringify(v || VOYAGE_PAR_DEFAUT));
  n.depart = n.depart || VOYAGE_PAR_DEFAUT.depart;
  n.transportParPersonne = Number(n.transportParPersonne) || 0;
  n.etapes = (n.etapes || []).map((e, i) => ({
    nom: e.nom || "Nouvelle étape",
    nuits: Math.max(1, parseInt(e.nuits, 10) || 1),
    couleur: e.couleur || COULEURS[i % COULEURS.length],
    resume: e.resume || "",
    lat: typeof e.lat === "number" ? e.lat : null,
    lng: typeof e.lng === "number" ? e.lng : null,
    photo: e.photo || "",
    hotels: (e.hotels || []).map((h) => ({ nom: h.nom || "", prix: Number(h.prix) || 0, site: h.site || "", lien: h.lien || "", choisi: !!h.choisi })),
    activites: (e.activites || []).map((a) => ({
      nom: a.nom || "", min: Number(a.min) || 0, max: Number(a.max) || 0, groupe: !!a.groupe,
      lien: a.lien || "", note: a.note || "", inclus: a.inclus !== false
    })),
    transports: e.transports ? normaliserTransports(e.transports) : null
  }));
  return n;
}
async function chargerVoyage() {
  const v = await chargerVoyageBrut();
  if (v && SLUG_VOYAGE === "cambodge") completerTransports(v);
  return v;
}
async function chargerVoyageBrut() {
  // 0. En ligne (Cloudflare) : le voyage partagé, le même pour tout le monde
  if (window.Nuage && await Nuage.pret) {
    try {
      const v = await Nuage.lireVoyage(SLUG_VOYAGE);
      if (v && v.prive) return null; // voyage privé : introuvable pour les visiteurs
      if (v) {
        INFO_VOYAGE = { titre: v.titre, visibilite: v.visibilite, afficher_prix: v.afficher_prix, afficher_budget: v.afficher_budget !== false, max_photos: v.max_photos || 30 };
        return normaliser(v.donnees && v.donnees.etapes ? v.donnees : { etapes: [] });
      }
      // Première fois : l'organisateur met en ligne le voyage du Cambodge
      if (Nuage.organisateur && SLUG_VOYAGE === "cambodge") {
        let depart = VOYAGE_PAR_DEFAUT;
        try { const g = localStorage.getItem(CLE_VOYAGE); if (g) depart = JSON.parse(g); } catch (e) {}
        const donnees = normaliser(depart);
        await Nuage.creerVoyage({ slug: "cambodge", titre: "Cambodge", donnees, visibilite: "public", afficher_prix: true });
        return donnees;
      }
      if (SLUG_VOYAGE !== "cambodge") return null; // introuvable ou pas partagé
      // Le Cambodge n'est pas encore en ligne : on montre la version du site
      return normaliser(VOYAGE_PAR_DEFAUT);
    } catch (e) { /* problème de connexion : on continue avec la version locale */ }
  }
  // 1. Ce que tu as modifié dans ce navigateur
  try {
    const garde = localStorage.getItem(CLE_VOYAGE);
    if (garde) return normaliser(JSON.parse(garde));
  } catch (e) {}
  // 2. Le fichier voyage.json publié sur le site (s'il existe)
  try {
    const r = await fetch("voyage.json", { cache: "no-store" });
    if (r.ok) return normaliser(await r.json());
  } catch (e) {}
  // 3. Les données de départ (donnees.js)
  return normaliser(VOYAGE_PAR_DEFAUT);
}
function garderVoyage(v) {
  if (window.Nuage && Nuage.actif) {
    Nuage.majVoyage(SLUG_VOYAGE, { donnees: v }).catch(() => alert("Le voyage n'a pas pu être enregistré en ligne. Vérifie ta connexion et réessaie."));
    return true;
  }
  try { localStorage.setItem(CLE_VOYAGE, JSON.stringify(v)); return true; }
  catch (e) { alert("Impossible d'enregistrer : la mémoire du navigateur est pleine (photos trop lourdes ?)."); return false; }
}

// ==========================================================
//  AFFICHAGE
// ==========================================================
function dessinerTitre() {
  const t = INFO_VOYAGE.titre || "Voyage";
  $("titreVoyage").textContent = t;
  if ($("titreEdition")) $("titreEdition").textContent = t;
  document.title = "Voyami · " + t;
}
// L'étape où l'on est aujourd'hui (ou -1 si on n'est pas en voyage)
function etapeDuJour() {
  const auj = new Date(); auj.setHours(0, 0, 0, 0);
  return datesEtapes(VOYAGE).findIndex((d) => d.debut <= auj && auj < d.fin);
}
function dessinerAujourdhui() {
  const i = etapeDuJour();
  const b = $("aujourdhui");
  b.hidden = i < 0;
  if (i < 0) return;
  const e = VOYAGE.etapes[i], d = datesEtapes(VOYAGE)[i];
  b.style.setProperty("--couleur", e.couleur);
  b.innerHTML = `<span class="pastille">${i + 1}</span><span class="aj-txt"><small>Aujourd'hui</small><strong>${esc(e.nom)} · jusqu'au ${jourMois(d.fin)}</strong></span>`;
}

function dessinerResume() {
  const d = datesEtapes(VOYAGE);
  const nuits = VOYAGE.etapes.reduce((s, e) => s + e.nuits, 0);
  if (!d.length) { $("resume").textContent = "Aucune étape pour l'instant"; return; }
  $("resume").textContent = jourMois(d[0].debut) + " → " + jourMois(d[d.length - 1].fin) + " · " + (nuits + 1) + " jours · " +
    nuits + " nuits · " + VOYAGE.etapes.length + " étape" + (VOYAGE.etapes.length > 1 ? "s" : "");
}

// Petits chiffres « nouveau » : photos, puis commentaires
function pastillesEtape(i) {
  const n = window.nouveauxEtape ? window.nouveauxEtape(i) : null;
  if (!n || (!n.photos && !n.commentaires)) return "";
  return `<span class="etape-nouveau">${n.photos ? `<span class="pastille-n" title="Nouvelles photos" aria-label="${n.photos} nouvelle(s) photo(s)">▣ ${n.photos}</span>` : ""}${n.commentaires ? `<span class="pastille-n" title="Nouveaux commentaires" aria-label="${n.commentaires} nouveau(x) commentaire(s)">💬 ${n.commentaires}</span>` : ""}</span>`;
}
function dessinerListe() {
  const d = datesEtapes(VOYAGE);
  $("liste").innerHTML = VOYAGE.etapes.map((e, i) => `
    <div class="etape${i === choisie ? " active" : ""}${i === etapeDuJour() ? " du-jour" : ""}" style="--couleur:${esc(e.couleur)};--teinte:${teinte(e.couleur)}">
      <button type="button" class="etape-btn" data-i="${i}" aria-current="${i === choisie}">
        <span class="pastille">${i + 1}</span>
        <span class="etape-nom">${esc(e.nom)}</span>
        <span class="etape-dates">${dateCourte(d[i].debut, d[i].fin)} · ${e.nuits} n.</span>
        ${pastillesEtape(i)}
      </button>
      <div class="etape-plus">
        <span>${esc(e.resume)}</span>
        <button type="button" data-ouvrir="${i}">Fiche ›</button>
      </div>
    </div>`).join("") || `<p class="vide" style="padding:0 12px">Aucune étape. Appuie sur « Modifier » pour en ajouter.</p>`;
}

function dessinerFiche() {
  const fiche = $("fiche");
  const e = VOYAGE.etapes[choisie];
  fiche.hidden = !e;
  if (!e) return;
  const d = datesEtapes(VOYAGE)[choisie];
  fiche.style.setProperty("--couleur", e.couleur);
  fiche.style.setProperty("--teinte", teinte(e.couleur));
  const photo = photoSure(e.photo);
  const img = $("fichePhoto");
  if (photo) { img.src = photo; img.style.visibility = "visible"; } else { img.removeAttribute("src"); img.style.visibility = "hidden"; }
  img.alt = "Photo : " + e.nom;
  $("ficheEtape").textContent = "Étape " + (choisie + 1) + " sur " + VOYAGE.etapes.length;
  $("ficheNom").textContent = e.nom;
  $("ficheDates").textContent = dateLongue(d.debut, d.fin) + " · " + e.nuits + " nuit" + (e.nuits > 1 ? "s" : "");

  const h = e.hotels.find((x) => x.choisi);
  const carteHotel = $("ficheHotel");
  carteHotel.hidden = !h;
  if (h) {
    const lien = lienSur(h.lien);
    if (lien) carteHotel.href = lien; else carteHotel.removeAttribute("href");
    $("hotelNom").textContent = h.nom || "Hôtel";
    $("hotelPrix").textContent = euros(h.prix);
    $("hotelSite").textContent = lien ? "Réserver" + (h.site ? " sur " + h.site : "") + " ›" : "";
  }

  $("ficheActs").innerHTML = e.activites.length ? e.activites.map((a) => {
    const gratuit = !a.min && !a.max;
    const prix = gratuit ? "Gratuit" : plage(a.min, a.max) + (a.groupe ? " (groupe)" : "");
    const lien = lienSur(a.lien);
    const bouton = lien ? `<a class="act-lien" href="${esc(lien)}" target="_blank" rel="noopener" aria-label="Voir : ${esc(a.nom)}">Voir ›</a>` : "";
    const note = a.note ? `<small>${esc(a.note)}</small>` : "";
    const hors = a.inclus === false ? `<small>Pas compté dans le budget</small>` : "";
    return `<li class="${a.inclus === false ? "hors" : ""}"><span class="act-nom"><span>${esc(a.nom)}${note}${hors}</span></span><span class="act-droite"><span class="act-prix${gratuit ? " gratuit" : ""}">${prix}</span>${bouton}</span></li>`;
  }).join("") : `<li><span class="vide">Pas encore d'activité.</span></li>`;
  dessinerTransports(e);
  fiche.querySelector(".fiche-corps").scrollTop = 0;
  if (window.dessinerAlbum) window.dessinerAlbum(e);
}

function liensHtml(ls) {
  return (ls || []).map((l) => `<a class="tr-lien" href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.texte || domaine(l.url))} ↗</a>`).join("");
}
function dessinerTransports(e) {
  const zone = $("ficheTransport");
  if (!zone) return;
  const t = e.transports;
  const vide = !t || (!t.trajets.length && !t.surPlace.length);
  $("ficheTransportTitre").hidden = vide;
  zone.hidden = vide;
  if (vide) { zone.innerHTML = ""; return; }
  const trajets = t.trajets.map((tr) => `
    <div class="tr-trajet">
      <p class="tr-titre">${esc(tr.titre || "Trajet")}</p>
      ${tr.note ? `<p class="tr-note">${esc(tr.note)}</p>` : ""}
      <ul class="tr-options">
        ${tr.options.map((o) => {
          const gratuit = !o.min && !o.max;
          return `<li class="${o.choisi ? "choisi" : ""}">
            <div class="tr-haut">
              <span class="tr-nom">${esc(o.nom || "Option")}${o.choisi ? ` <span class="tr-badge">Choisi</span>` : ""}</span>
              <span class="act-prix${gratuit ? " gratuit" : ""}">${gratuit ? "Gratuit" : plage(o.min, o.max) + (o.groupe ? " (groupe)" : " / pers.")}</span>
            </div>
            ${o.details ? `<p class="tr-details">${esc(o.details)}</p>` : ""}
            ${o.liens.length ? `<div class="tr-liens">${liensHtml(o.liens)}</div>` : ""}
          </li>`;
        }).join("") || `<li><span class="vide">Pas encore d'option.</span></li>`}
      </ul>
    </div>`).join("");
  const surPlace = t.surPlace.length ? `
    <div class="tr-trajet">
      <p class="tr-titre">Sur place, depuis l'hôtel</p>
      <ul class="tr-options">
        ${t.surPlace.map((sp) => `<li>
          <div class="tr-haut"><span class="tr-nom">${esc(sp.nom || "Lieu")}</span></div>
          ${sp.details ? `<p class="tr-details">${esc(sp.details)}</p>` : ""}
          ${sp.liens.length ? `<div class="tr-liens">${liensHtml(sp.liens)}</div>` : ""}
        </li>`).join("")}
      </ul>
    </div>` : "";
  zone.innerHTML = surPlace + trajets;
}

function dessinerBudget() {
  const b = calculerBudget(VOYAGE, personnes);
  $("budgetTitre").textContent = "Total · " + personnes + " pers.";
  $("budgetTotal").textContent = Math.round(b.min).toLocaleString("fr-FR") + (Math.round(b.max) > Math.round(b.min) ? " – " + Math.round(b.max).toLocaleString("fr-FR") : "") + " €";
  $("budgetDetail").textContent = "Hôtels " + Math.round(b.hotels) + " € · Activités " + Math.round(b.actMin) +
    (Math.round(b.actMax) > Math.round(b.actMin) ? "–" + Math.round(b.actMax) : "") + " € · Transport " + Math.round(b.transport) + (Math.round(b.transportMax) > Math.round(b.transport) ? "–" + Math.round(b.transportMax) : "") +
    " € · ≈ " + (b.min * EUR_EN_RIELS / 1e6).toLocaleString("fr-FR", { maximumFractionDigits: 1 }) + " M de riels · hors vols et repas";
  $("nbPers").textContent = personnes;
  $("nbPers2").textContent = personnes;
}

// ---------- La carte ----------
let carte = null, calque = null, fondPlan = null, fondSatellite = null;
const marqueurs = [];
// Outil de diagnostic : voyami.juvana.cc/?sans=carte (ou photos, satellite, nouveau, visionneuse) coupe une partie du site
const SANS = (new URLSearchParams(location.search).get("sans") || "").split(",");
window.SANS = SANS;
function creerCarte() {
  if (SANS.includes("carte")) return;
  if (typeof L === "undefined" || carte) return; // la carte n'a pas pu charger
  carte = L.map("map", { zoomControl: !estTelephone() });
  // Deux fonds de carte : le plan (OpenStreetMap) et le satellite (Esri)
  fondPlan = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 18, keepBuffer: 1, updateWhenZooming: false, detectRetina: false, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  });
  fondSatellite = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
    maxZoom: 17, keepBuffer: 1, updateWhenZooming: false, updateWhenIdle: true, detectRetina: false, attribution: "Imagerie &copy; Esri, Maxar, Earthstar Geographics"
  });
  // Le satellite est le fond par défaut
  if (SANS.includes("satellite")) fondPlan.addTo(carte);
  else {
    fondSatellite.addTo(carte);
    $("fondBascule").textContent = "Plan";
    $("fondBascule").setAttribute("aria-pressed", "true");
  }
  $("fondBascule").addEventListener("click", () => {
    const sat = carte.hasLayer(fondSatellite);
    if (sat) { carte.removeLayer(fondSatellite); carte.addLayer(fondPlan); }
    else { carte.removeLayer(fondPlan); carte.addLayer(fondSatellite); }
    $("fondBascule").textContent = sat ? "Satellite" : "Plan";
    $("fondBascule").setAttribute("aria-pressed", String(!sat));
  });
  calque = L.layerGroup().addTo(carte);
  // Pendant un placement de photo : le prochain toucher sur la carte donne la position
  carte.on("click", (e) => {
    if (window.placementPhoto && window.placementPhoto.actif()) {
      window.placementPhoto.valider(e.latlng.lat, e.latlng.lng);
      carteEnPlacement(false);
    }
  });
}

// ---------- Les photos sur la carte ----------
let photosCarte = [], calquePhotos = null;
const marqueursPhotos = {};
// ---------- Ville et pays de chaque photo (recherche d'après la position GPS) ----------
const CLE_LIEUX = "voyamiLieux";
let lieuxCache = {};
try { lieuxCache = JSON.parse(localStorage.getItem(CLE_LIEUX) || "{}") || {}; } catch (e) { lieuxCache = {}; }
const lieuxEnAttente = {};
let fileLieux = Promise.resolve();
function cleLieu(lat, lng) { return lat.toFixed(3) + "," + lng.toFixed(3); }
// Une seule requête à la fois, espacée d'une seconde (règle du service de recherche)
function chercherLieu(lat, lng) {
  const cle = cleLieu(lat, lng);
  if (lieuxCache[cle]) return Promise.resolve(lieuxCache[cle]);
  if (lieuxEnAttente[cle]) return lieuxEnAttente[cle];
  lieuxEnAttente[cle] = fileLieux = fileLieux.then(() => new Promise((ok) => setTimeout(ok, 1000)))
    .then(() => fetch("https://nominatim.openstreetmap.org/reverse?format=json&zoom=10&accept-language=fr&lat=" + lat + "&lon=" + lng))
    .then((r) => r.json())
    .then((d) => {
      const a = (d && d.address) || {};
      const ville = a.city || a.town || a.village || a.municipality || a.county || a.state || "";
      const res = { ville, pays: a.country || "" };
      if (ville || res.pays) { lieuxCache[cle] = res; try { localStorage.setItem(CLE_LIEUX, JSON.stringify(lieuxCache)); } catch (e) {} }
      return res;
    })
    .catch(() => null)
    .finally(() => { delete lieuxEnAttente[cle]; });
  return lieuxEnAttente[cle];
}
function texteLieu(p, e) {
  const l = p.lat != null ? lieuxCache[cleLieu(p.lat, p.lng)] : null;
  if (!l) return e.nom;
  return [l.ville, l.pays].filter(Boolean).join(", ") || e.nom;
}
// Les photos sont dessinées petit à petit : seulement celles qui sont à l'écran (les plus proches du centre d'abord), par petits paquets
const MAX_PHOTOS_CARTE = 30;
let majPhotosMinuteur = 0, lotMinuteur = 0, etiquettesFixes = true, vignettesCarte = false;
// Plus on zoome, plus il y a de vignettes (les plus proches du centre d'abord)
function nbVignettes(zoom) { return zoom < 9 ? 0 : zoom < 10 ? 6 : zoom < 11 ? 10 : zoom < 12 ? 16 : zoom < 13 ? 22 : MAX_PHOTOS_CARTE; }
let calquePoints = null, rendu = null;
function positionPhoto(p) {
  const e = VOYAGE.etapes[p.etapeIndex];
  if (!e) return null;
  const lat = p.lat != null ? p.lat : e.lat, lng = p.lng != null ? p.lng : e.lng;
  return lat == null || lng == null ? null : { lat, lng, e };
}
function creerMarqueurPhoto(p, pos, fixe) {
  const e = pos.e;
  const icone = L.divIcon({
    className: "",
    html: `<div class="pin-photo${p.approx ? " approx" : ""}" title="${esc(e.nom)}">${p.mini ? `<img src="${esc(Nuage.urlMini(p.id))}" alt="" loading="lazy">` : ""}<b>${p.etapeIndex + 1}</b></div>`,
    iconSize: [32, 32], iconAnchor: [16, 16]
  });
  const m = L.marker([pos.lat, pos.lng], { icon: icone, keyboard: true, title: e.nom + (p.approx ? " (position de l'étape)" : "") });
  m.bindTooltip(texteLieu(p, e), { permanent: fixe, direction: "right", offset: [14, 0], className: "pin-nom" });
  m.on("click", () => ouvrirPhotoCarte(p));
  m.addTo(calquePhotos);
  marqueursPhotos[p.id] = m;
  // Cherche la ville si elle n'est pas encore connue, puis met à jour l'étiquette
  if (!p.approx && p.lat != null && !lieuxCache[cleLieu(p.lat, p.lng)]) {
    chercherLieu(p.lat, p.lng).then((l) => { if (l) m.setTooltipContent(texteLieu(p, e)); });
  }
  return m;
}
function majPhotosVisibles() {
  if (!carte || !VOYAGE) return;
  if (!carte._loaded) { carte.once("load", majPhotosVisibles); return; } // la carte n'a pas encore sa position de départ
  if (!calquePhotos) calquePhotos = L.layerGroup().addTo(carte);
  clearTimeout(lotMinuteur);
  const zone = carte.getBounds().pad(0.15), centre = carte.getCenter();
  const candidates = [];
  photosCarte.forEach((p) => {
    const pos = positionPhoto(p);
    if (!pos || !zone.contains([pos.lat, pos.lng])) return;
    candidates.push({ p, pos, d: centre.distanceTo([pos.lat, pos.lng]) });
  });
  candidates.sort((x, y) => x.d - y.d);
  const gardees = candidates.slice(0, nbVignettes(carte.getZoom()));
  // Les noms restent affichés s'il y a peu de photos à l'écran ; sinon ils apparaissent au toucher
  const fixes = gardees.length <= 12;
  if (fixes !== etiquettesFixes) { calquePhotos.clearLayers(); Object.keys(marqueursPhotos).forEach((k) => delete marqueursPhotos[k]); etiquettesFixes = fixes; }
  const voulues = new Set(gardees.map((x) => x.p.id));
  Object.keys(marqueursPhotos).forEach((id) => { if (!voulues.has(id)) { calquePhotos.removeLayer(marqueursPhotos[id]); delete marqueursPhotos[id]; } });
  const aAjouter = gardees.filter((x) => !marqueursPhotos[x.p.id]);
  (function lot() {
    aAjouter.splice(0, 6).forEach((x) => { if (!marqueursPhotos[x.p.id]) creerMarqueurPhoto(x.p, x.pos, etiquettesFixes); });
    if (aAjouter.length) lotMinuteur = setTimeout(lot, 40);
  })();
}
function dessinerPoints() {
  if (!rendu) rendu = L.canvas({ padding: 0.3 });
  if (!calquePoints) calquePoints = L.layerGroup().addTo(carte);
  calquePoints.clearLayers();
  photosCarte.forEach((p) => {
    const pos = positionPhoto(p);
    if (!pos) return;
    const c = VOYAGE.etapes[p.etapeIndex].couleur || "#b45309";
    L.circleMarker([pos.lat, pos.lng], { renderer: rendu, radius: 6, weight: 2, color: "#fff", fillColor: p.approx ? "#999" : "#b45309", fillOpacity: 1 })
      .on("click", () => ouvrirPhotoCarte(p)).addTo(calquePoints);
  });
}
function dessinerPhotosCarte() {
  if (!carte) return;
  if (!calquePhotos) calquePhotos = L.layerGroup().addTo(carte);
  calquePhotos.clearLayers();
  dessinerPoints();
  Object.keys(marqueursPhotos).forEach((k) => delete marqueursPhotos[k]);
  majPhotosVisibles();
  if (!carte._photosEcoute) {
    carte._photosEcoute = true;
    carte.on("moveend", () => { clearTimeout(majPhotosMinuteur); majPhotosMinuteur = setTimeout(majPhotosVisibles, 200); });
  }
}
function ouvrirPhotoCarte(p) {
  const e = VOYAGE.etapes[p.etapeIndex];
  const pos = positionPhoto(p);
  if (!e || !pos) return;

  const jour = p.jour ? p.jour.slice(8) + "/" + p.jour.slice(5, 7) : "sans jour";
  const html = `<div class="pin-fiche"><div class="pin-apercu">${p.mini ? `<img src="${esc(Nuage.urlMini(p.id))}" alt="">` : ""}<div><strong>${esc(texteLieu(p, e))}</strong><span>${esc(e.nom)} · ${esc(jour)}${p.approx ? " · position de l'étape" : ""}</span></div></div><button type="button" class="pin-fiche-bouton" data-voir-photo="${esc(p.id)}" data-etape="${p.etapeIndex}">Voir dans l'album</button></div>`;
  L.popup({ offset: [0, -4] }).setLatLng([pos.lat, pos.lng]).setContent(html).openOn(carte);
}
document.addEventListener("click", (ev) => {
  const b = ev.target.closest("[data-voir-photo]");
  if (!b) return;
  const i = +b.dataset.etape;
  if (carte) carte.closePopup();
  choisir(i, true);
  if (window.voirPhotoDansAlbum) window.voirPhotoDansAlbum(i, b.dataset.voirPhoto);
});
// Recharge les points photo (appelé par l'album après un envoi ou une modification)
window.rafraichirPhotosCarte = async function () {
  photosCarte = window.photosDesEtapes ? await window.photosDesEtapes() : [];
  dessinerPhotosCarte();
};
// « Voir sur la carte » depuis l'album
window.montrerPhotoSurCarte = function (id, etape) {
  fermerFiche();
  if (!carte) return;
  const p = photosCarte.find((x) => x.id === id);
  const pos = p && positionPhoto(p);
  if (pos) {
    carte.flyTo([pos.lat, pos.lng], Math.max(carte.getZoom(), 13), { duration: 0.6 });
    setTimeout(() => ouvrirPhotoCarte(p), 650);
  } else if (etape && etape.lat != null) carte.flyTo([etape.lat, etape.lng], 12);
};
// Mode placement : l'organisateur touche la carte pour placer une photo
function carteEnPlacement(actif, p) {
  $("placementBandeau").hidden = !actif;
  $("map").classList.toggle("en-placement", !!actif);
  if (actif) fermerFiche();
  else if (window.placementPhoto) window.placementPhoto.annuler();
}
window.carteEnPlacement = carteEnPlacement;
$("placementAnnuler").addEventListener("click", () => carteEnPlacement(false));
function icone(i) {
  const e = VOYAGE.etapes[i];
  return L.divIcon({
    className: "",
    html: `<div class="pin${i === choisie ? " active" : ""}${i === etapeDuJour() ? " du-jour" : ""}" style="background:${esc(e.couleur)}">${i + 1}</div>`,
    iconSize: [28, 28], iconAnchor: [14, 14]
  });
}
function dessinerCarte() {
  if (!carte) return;
  calque.clearLayers();
  marqueurs.length = 0;
  const points = [];
  VOYAGE.etapes.forEach((e, i) => {
    if (e.lat == null || e.lng == null) { marqueurs.push(null); return; }
    points.push([e.lat, e.lng]);
    const m = L.marker([e.lat, e.lng], { icon: icone(i), title: e.nom, keyboard: true, zIndexOffset: i === choisie ? 1000 : 0 }).addTo(calque);
    m.on("click", () => choisir(i, estTelephone()));
    marqueurs.push(m);
  });
  if (points.length > 1) L.polyline(points, { color: "#7a2e0e", weight: 2.5, opacity: 0.55, dashArray: "6 8" }).addTo(calque);
  // Les photos peuvent être arrivées avant la carte : on les dessine maintenant
  dessinerPhotosCarte();
}
function cadrer() {
  if (!carte) return;
  carte.invalidateSize();
  const pts = VOYAGE.etapes.filter((e) => e.lat != null).map((e) => [e.lat, e.lng]);
  if (pts.length) carte.fitBounds(L.latLngBounds(pts), { padding: estTelephone() ? [18, 18] : [50, 50], maxZoom: 10 });
  else carte.setView([12.5, 104.9], 6);
}

// ---------- Choisir une étape, ouvrir / fermer la fiche ----------
function choisir(i, ouvrir) {
  const n = VOYAGE.etapes.length;
  if (!n) return;
  choisie = ((i % n) + n) % n;
  dessinerListe();
  dessinerFiche();
  marqueurs.forEach((m, k) => { if (m) { m.setIcon(icone(k)); m.setZIndexOffset(k === choisie ? 1000 : 0); } });
  const e = VOYAGE.etapes[choisie];
  if (carte && !estTelephone() && e.lat != null) carte.panTo([e.lat, e.lng], { animate: true });
  if (ouvrir) ouvrirFiche();
}
// Sur téléphone, la carte reste en haut ; la fiche s'affiche dessous, en 3 onglets
function montrerOnglet(nom) {
  $("fiche").dataset.onglet = nom;
  document.querySelectorAll("#onglets [data-onglet]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.onglet === nom)));
}
function ouvrirFiche() {
  if (!estTelephone()) return;
  montrerOnglet("infos");
  $("fiche").classList.add("ouverte");
  $("voile").classList.add("visible");
  $("fermer").focus({ preventScroll: true });
}
function fermerFiche() {
  $("fiche").classList.remove("ouverte");
  $("voile").classList.remove("visible");
}
// ---------- Carte en plein écran (téléphone) ----------
function ouvrirCarteGrande(on) {
  document.body.classList.toggle("carte-grande", on);
  if (on) {
    $("carteEtapes").innerHTML = VOYAGE.etapes.map((e, i) =>
      `<button type="button" class="carte-etape${i === choisie ? " on" : ""}" data-i="${i}">${esc(e.nom)}</button>`).join("");
  }
  if (carte) setTimeout(() => { carte.invalidateSize(); if (!on) cadrer(); }, 60);
}
$("carteAgrandir").addEventListener("click", () => ouvrirCarteGrande(true));
$("carteFermer").addEventListener("click", () => ouvrirCarteGrande(false));
$("carteEtapes").addEventListener("click", (ev) => {
  const b = ev.target.closest("[data-i]");
  if (!b) return;
  choisir(+b.dataset.i, false);
  const e = VOYAGE.etapes[+b.dataset.i];
  if (carte && e.lat != null) carte.flyTo([e.lat, e.lng], 11, { duration: 0.6 });
  $("carteEtapes").querySelectorAll(".carte-etape").forEach((x) => x.classList.toggle("on", x === b));
});
document.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && document.body.classList.contains("carte-grande")) ouvrirCarteGrande(false); });

$("onglets").addEventListener("click", (ev) => {
  const b = ev.target.closest("[data-onglet]");
  if (b) { montrerOnglet(b.dataset.onglet); if (window.marquerVu) window.marquerVu(choisie, b.dataset.onglet); }
});

// Redessine tout le mode lecture (appelé aussi après une modification)
function dessinerTout() {
  if (choisie >= VOYAGE.etapes.length) choisie = Math.max(0, VOYAGE.etapes.length - 1);
  const nuage = window.Nuage && Nuage.actif;
  const visiteur = !!nuage && !Nuage.organisateur;
  document.body.classList.toggle("sans-prix", visiteur && !INFO_VOYAGE.afficher_prix);
  document.body.classList.toggle("sans-budget", visiteur && INFO_VOYAGE.afficher_budget === false);
  dessinerTitre();
  dessinerAujourdhui();
  dessinerResume();
  dessinerListe();
  dessinerFiche();
  dessinerBudget();
  dessinerCarte();
  // Les photos sont demandées ici, une fois le voyage chargé (sinon la liste est vide au démarrage)
  if (window.rafraichirPhotosCarte) window.rafraichirPhotosCarte();
}

// ---------- Les clics ----------
$("liste").addEventListener("click", (ev) => {
  const ouvrir = ev.target.closest("[data-ouvrir]");
  if (ouvrir) return choisir(+ouvrir.dataset.ouvrir, true);
  const btn = ev.target.closest(".etape-btn");
  if (btn) choisir(+btn.dataset.i, false);
});
$("liste").addEventListener("click", () => { choixManuel = true; }, true);
$("aujourdhui").addEventListener("click", () => { choixManuel = true; choisir(etapeDuJour(), true); });
$("prec").addEventListener("click", () => choisir(choisie - 1, false));
$("suiv").addEventListener("click", () => choisir(choisie + 1, false));
$("fermer").addEventListener("click", fermerFiche);
$("voile").addEventListener("click", fermerFiche);
document.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && !document.body.classList.contains("edition")) fermerFiche(); });
document.querySelectorAll("[data-pers]").forEach((b) => b.addEventListener("click", () => {
  personnes = Math.min(20, Math.max(1, personnes + +b.dataset.pers));
  try { localStorage.setItem(CLE_PERS, String(personnes)); } catch (e) {}
  dessinerBudget();
}));
$("fichePhoto").addEventListener("error", function () { this.style.visibility = "hidden"; });
$("fichePhoto").addEventListener("load", function () { this.style.visibility = "visible"; });
window.addEventListener("resize", () => { if (!estTelephone()) fermerFiche(); cadrer(); });

// ---------- Lancement ----------
(async function () {
  VOYAGE = await chargerVoyage();
  if (!VOYAGE) {
    document.body.classList.add("voyage-introuvable");
    $("introuvable").hidden = false;
    document.title = "Voyami · Voyage introuvable";
    return;
  }
  const auj = etapeDuJour();
  if (auj >= 0) choisie = auj;
  creerCarte();
  dessinerTout();
  cadrer();
  const peutModifier = !(window.Nuage && Nuage.actif) || Nuage.organisateur;
  if (location.hash === "#modifier" && peutModifier && window.ouvrirModifier) window.ouvrirModifier();
  // Connexion ou déconnexion de l'organisateur : on recharge pour tout remettre à jour
  if (window.Nuage && Nuage.actif) Nuage.surChangement(() => location.reload());
})();
