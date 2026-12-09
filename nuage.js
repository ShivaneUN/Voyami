// ==========================================================
//  NUAGE.JS — la connexion au programme Cloudflare (worker.js)
//  - les voyages, photos et commentaires sont gardés en ligne
//  - seul l'organisateur (avec le mot de passe) peut modifier
//  Si le site tourne ailleurs (GitHub Pages, ou ton ordinateur),
//  Nuage.actif = false et le site marche comme avant, avec le
//  voyage de donnees.js.
// ==========================================================
(function () {
  const abonnes = [];

  async function appel(chemin, options) {
    const o = Object.assign({ credentials: "same-origin" }, options || {});
    if (o.corps !== undefined) {
      o.method = o.method || "POST";
      o.headers = Object.assign({ "content-type": "application/json" }, o.headers || {});
      o.body = JSON.stringify(o.corps);
      delete o.corps;
    }
    const r = await fetch("/api/" + chemin, o);
    let data = null;
    try { data = await r.json(); } catch (e) {}
    if (!r.ok || data === null) {
      const err = new Error((data && data.erreur) || "Erreur " + r.status);
      err.statut = r.status;
      throw err;
    }
    return data;
  }

  const Nuage = {
    actif: false,
    organisateur: false,
    pret: null,
    appel,

    // Appelle fn() à chaque connexion / déconnexion
    surChangement(fn) { abonnes.push(fn); },

    // ---------- Connexion de l'organisateur ----------
    async seConnecter(motDePasse) {
      await appel("connexion", { corps: { motDePasse } });
      Nuage.organisateur = true;
      document.body.classList.add("organisateur");
      abonnes.forEach((fn) => fn());
    },
    async seDeconnecter() {
      await appel("deconnexion", { corps: {} });
      Nuage.organisateur = false;
      document.body.classList.remove("organisateur");
      abonnes.forEach((fn) => fn());
    },

    // ---------- Les voyages ----------
    async lireVoyage(slug) {
      try { return await appel("voyages/" + encodeURIComponent(slug)); }
      catch (e) {
        if (e.statut === 404) return null;            // n'existe pas (encore)
        if (e.statut === 403) return { prive: true }; // existe mais privé
        throw e;
      }
    },
    listerVoyages: () => appel("voyages"),
    creerVoyage: (v) => appel("voyages", { corps: v }),
    majVoyage: (slug, champs) => appel("voyages/" + encodeURIComponent(slug), { method: "PUT", corps: champs }),
    supprimerVoyage: (slug) => appel("voyages/" + encodeURIComponent(slug), { method: "DELETE" }),

    // ---------- Photos ----------
    listerPhotos: (etape) => appel("photos?etape=" + encodeURIComponent(etape)),
    urlPhoto: (id) => "/api/photos/" + encodeURIComponent(id),
    async envoyerPhoto(etape, blob, jour) {
      const r = await fetch("/api/photos?etape=" + encodeURIComponent(etape) + (jour ? "&jour=" + encodeURIComponent(jour) : ""), { method: "POST", credentials: "same-origin", headers: { "content-type": "image/jpeg" }, body: blob });
      const data = await r.json().catch(() => null);
      if (!r.ok) throw new Error((data && data.erreur) || "Erreur");
      return data;
    },
    rendrePrivee: (id, privee) => appel("photos/" + encodeURIComponent(id), { method: "PATCH", corps: { privee } }),
    changerJour: (id, jour) => appel("photos/" + encodeURIComponent(id), { method: "PATCH", corps: { jour } }),
    supprimerPhoto: (id) => appel("photos/" + encodeURIComponent(id), { method: "DELETE" }),

    // ---------- Commentaires ----------
    listerCommentaires: (etape) => appel("commentaires?etape=" + encodeURIComponent(etape)),
    ecrireCommentaire: (c) => appel("commentaires", { corps: c }),
    supprimerCommentaire: (id, jeton) => appel("commentaires/" + encodeURIComponent(id), { method: "DELETE", headers: jeton ? { "x-jeton": jeton } : {} })
  };

  // Transforme un nom en morceau d'adresse : « Phnom Penh ! » → « phnom-penh »
  Nuage.cle = function (nom, max) {
    return String(nom || "").normalize("NFD").replace(/[̀-ͯ]/g, "")
      .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, max || 60) || "voyage";
  };

  // Est-ce que le programme Cloudflare répond ?
  // En attendant la réponse, on cache le bouton Modifier (voir style.css)
  document.body.classList.add("nuage-attente");
  Nuage.pret = (location.protocol === "file:" ? Promise.reject(new Error("fichier")) : appel("moi"))
    .then((moi) => {
      Nuage.actif = true;
      Nuage.organisateur = !!moi.organisateur;
      Nuage.motDePasseRegle = !!moi.motDePasseRegle;
      document.body.classList.add("nuage");
      document.body.classList.toggle("organisateur", Nuage.organisateur);
      return true;
    })
    .catch(() => false)
    .finally(() => document.body.classList.remove("nuage-attente"));

  window.Nuage = Nuage;
})();
