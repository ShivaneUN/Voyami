// ==========================================================
//  CONVERTISSEUR.JS — convertir des devises (bouton Convertir)
//  Les taux viennent de /api/taux (Frankfurter, mis en cache).
//  Visible par tout le monde. Les choix sont gardés sur
//  l'appareil du visiteur.
// ==========================================================
(function () {
  const CLE_CHOIX = "voyamiConvChoix";
  const PRIORITES = ["EUR", "USD", "KHR", "THB", "VND", "MYR", "SGD", "IDR", "GBP", "CNY", "JPY", "KRW", "AUD", "CHF", "CAD"];
  const bouton = document.getElementById("convBouton");
  const panneau = document.getElementById("convPanneau");
  const montant = document.getElementById("convMontant");
  const base = document.getElementById("convBase");
  const puces = document.getElementById("convPuces");
  const resultats = document.getElementById("convResultats");
  const note = document.getElementById("convNote");
  const recherche = document.getElementById("convRecherche");
  if (!bouton || !panneau) return;

  let choix = lireChoix();
  let taux = null; // { base, date, taux: { EUR: 1.08, ... } }

  function lireChoix() {
    try {
      const v = JSON.parse(localStorage.getItem(CLE_CHOIX) || "null");
      if (Array.isArray(v) && v.length) return v;
    } catch (e) { /* on garde la valeur par défaut */ }
    return ["KHR", "USD"];
  }
  function sauverChoix() {
    try { localStorage.setItem(CLE_CHOIX, JSON.stringify(choix)); } catch (e) { /* stockage indisponible */ }
  }
  function decimales(devise) { return devise === "KHR" || devise === "JPY" ? 0 : 2; }
  function formater(n, devise) {
    return n.toLocaleString("fr-FR", { minimumFractionDigits: decimales(devise), maximumFractionDigits: decimales(devise) });
  }

  async function chargerTaux() {
    const b = base.value;
    const cle = "voyamiTaux_" + b;
    try {
      const r = await fetch("/api/taux?base=" + encodeURIComponent(b));
      if (!r.ok) throw new Error("taux");
      taux = await r.json();
      try { localStorage.setItem(cle, JSON.stringify(taux)); } catch (e) { /* ok */ }
      note.textContent = "Taux de référence officiels du " + taux.date + " (banques centrales, via Frankfurter). Le change réel peut varier.";
    } catch (e) {
      // Pas de réseau : on prend le dernier taux gardé sur l'appareil
      let garde = null;
      try { garde = JSON.parse(localStorage.getItem(cle) || "null"); } catch (err) { garde = null; }
      taux = garde;
      note.textContent = garde
        ? "Taux du " + garde.date + " (hors ligne). Le change réel peut varier."
        : "Taux indisponibles pour le moment.";
    }
    dessiner();
  }

  function dessiner() {
    puces.textContent = "";
    resultats.textContent = "";
    if (!taux) return;

    const toutes = Object.keys(taux.taux).filter((d) => d !== base.value);
    toutes.sort((a, b) => {
      const pa = PRIORITES.indexOf(a), pb = PRIORITES.indexOf(b);
      if (pa !== -1 || pb !== -1) return (pa === -1 ? 99 : pa) - (pb === -1 ? 99 : pb);
      return a.localeCompare(b);
    });

    // Sans recherche : les devises courantes et celles déjà choisies.
    // Avec recherche : seulement les codes qui correspondent.
    const q = (recherche ? recherche.value : "").trim().toUpperCase();
    let devises;
    if (q) {
      devises = toutes.filter((d) => d.indexOf(q) !== -1).slice(0, 15);
    } else {
      devises = toutes.filter((d) => PRIORITES.indexOf(d) !== -1 || choix.indexOf(d) !== -1);
    }
    // Les devises choisies restent visibles, même si la recherche ne les montre pas
    choix.forEach((d) => { if (devises.indexOf(d) === -1 && taux.taux[d] !== undefined) devises.push(d); });

    devises.forEach((d) => {
      const actif = choix.indexOf(d) !== -1;
      const p = document.createElement("button");
      p.type = "button";
      p.className = "conv-puce" + (actif ? " actif" : "");
      p.textContent = d;
      p.setAttribute("aria-pressed", actif ? "true" : "false");
      p.addEventListener("click", () => {
        const i = choix.indexOf(d);
        if (i === -1) choix.push(d); else choix.splice(i, 1);
        sauverChoix();
        dessiner();
      });
      puces.appendChild(p);
    });
    if (q && !devises.length) {
      const vide = document.createElement("p");
      vide.className = "conv-vide";
      vide.textContent = "Aucune devise ne correspond.";
      puces.appendChild(vide);
    }

    const m = parseFloat(montant.value) || 0;
    const aAfficher = choix.filter((d) => taux.taux[d] !== undefined);
    if (!aAfficher.length) {
      const p = document.createElement("p");
      p.className = "conv-vide";
      p.textContent = "Choisis au moins une devise d'arrivée.";
      resultats.appendChild(p);
      return;
    }
    aAfficher.forEach((d) => {
      const ligne = document.createElement("div");
      ligne.className = "conv-resultat";
      const nom = document.createElement("span");
      nom.textContent = d;
      const val = document.createElement("strong");
      val.textContent = formater(m * taux.taux[d], d);
      ligne.appendChild(nom);
      ligne.appendChild(val);
      resultats.appendChild(ligne);
    });
  }

  bouton.addEventListener("click", () => {
    const ouvert = !panneau.hidden;
    panneau.hidden = ouvert;
    bouton.setAttribute("aria-expanded", ouvert ? "false" : "true");
    if (!ouvert && !taux) chargerTaux();
  });
  montant.addEventListener("input", dessiner);
  if (recherche) recherche.addEventListener("input", dessiner);
  base.addEventListener("change", chargerTaux);
})();
