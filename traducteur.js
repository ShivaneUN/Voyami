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
  const lienGoogle = document.getElementById("tradGoogle");

  // Lien vers Google Traduction avec le texte et les langues déjà remplis
  function majLienGoogle() {
    if (!lienGoogle) return;
    const t = texte.value.trim();
    if (!t) { lienGoogle.hidden = true; return; }
    lienGoogle.href = "https://translate.google.com/?sl=" + encodeURIComponent(de.value) +
      "&tl=" + encodeURIComponent(vers.value) + "&text=" + encodeURIComponent(t) + "&op=translate";
    lienGoogle.hidden = false;
  }
  const phrasesEl = document.getElementById("tradPhrases");

  // Phrases utiles dans la langue d'arrivée, avec leur prononciation
  function dessinerPhrases() {
    if (!phrasesEl || typeof PHRASES_UTILES === "undefined") return;
    phrasesEl.textContent = "";
    const liste = PHRASES_UTILES[vers.value] || [];
    if (!liste.length) return;
    const titre = document.createElement("p");
    titre.className = "conv-titre";
    titre.textContent = "Phrases utiles (prononciation approximative)";
    phrasesEl.appendChild(titre);
    liste.forEach((p) => {
      const ligne = document.createElement("div");
      ligne.className = "conv-phrase";
      const bloc = document.createElement("div");
      const txt = document.createElement("strong");
      txt.textContent = p.texte;
      const pro = document.createElement("span");
      pro.textContent = " · " + p.prono;
      const sens = document.createElement("small");
      sens.textContent = p.sens;
      bloc.appendChild(txt);
      bloc.appendChild(pro);
      bloc.appendChild(document.createElement("br"));
      bloc.appendChild(sens);
      const b = document.createElement("button");
      b.type = "button";
      b.className = "conv-inverser";
      b.textContent = "Copier";
      b.setAttribute("aria-label", "Copier : " + p.texte);
      b.addEventListener("click", async () => {
        try { await navigator.clipboard.writeText(p.texte); note.textContent = "Phrase copiée."; }
        catch (e) { note.textContent = "Copie impossible sur cet appareil."; }
      });
      ligne.appendChild(bloc);
      ligne.appendChild(b);
      phrasesEl.appendChild(ligne);
    });
  }
  dessinerPhrases();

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

  // Appel direct depuis le téléphone du visiteur : MyMemory accepte les appels du navigateur,
  // et la limite gratuite est comptée par visiteur (pas par le serveur Cloudflare, bloqué en 403).
  function codes(c) { return c === "km" ? ["km", "km-KH"] : [c]; }

  async function traduire() {
    const t = texte.value.trim();
    resultat.textContent = "";
    if (!t) return;
    if (de.value === vers.value) {
      note.textContent = "Choisis deux langues différentes.";
      return;
    }
    if (new TextEncoder().encode(t).length > 500) {
      note.textContent = "Texte trop long (500 caractères maximum environ).";
      return;
    }
    note.textContent = "Traduction en cours…";
    let trouve = "";
    let raison = "";
    try {
      for (const a of codes(de.value)) {
        for (const b of codes(vers.value)) {
          const adresse = "https://api.mymemory.translated.net/get?q=" + encodeURIComponent(t) +
            "&langpair=" + encodeURIComponent(a + "|" + b);
          const r = await fetch(adresse);
          if (!r.ok) { raison = "HTTP " + r.status; continue; }
          const d = await r.json();
          const recu = (d && d.responseData && d.responseData.translatedText) || "";
          raison = (d && d.responseDetails) || raison;
          if (/QUOTA|MYMEMORY WARNING|USED ALL AVAILABLE/i.test(recu + " " + raison)) {
            raison = "Limite gratuite atteinte pour aujourd'hui. Réessaie demain.";
            break;
          }
          if (recu && (Number(d.responseStatus) === 200 || isNaN(Number(d.responseStatus)))) { trouve = recu; break; }
        }
        if (trouve || raison.indexOf("Limite") === 0) break;
      }
      if (trouve) {
        resultat.textContent = trouve;
        note.textContent = "Traduction gratuite et automatique : elle peut être imprécise, surtout pour les phrases courtes.";
      } else {
        note.textContent = "Pas de traduction disponible. " + (raison || "Essaie une phrase plus courte.");
      }
    } catch (e) {
      note.textContent = "Traduction impossible : le service ne répond pas depuis ton appareil. Vérifie ta connexion, puis réessaie.";
    }
  }

  // On attend une courte pause avant de traduire, pour ne pas envoyer chaque lettre
  texte.addEventListener("input", () => {
    majLienGoogle();
    clearTimeout(minuterie);
    minuterie = setTimeout(traduire, 700);
  });
  de.addEventListener("change", () => { majLienGoogle(); traduire(); });
  vers.addEventListener("change", () => { dessinerPhrases(); majLienGoogle(); traduire(); });
  inverser.addEventListener("click", () => {
    const a = de.value;
    de.value = vers.value;
    vers.value = a;
    majLienGoogle();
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
