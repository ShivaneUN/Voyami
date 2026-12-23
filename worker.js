// ==========================================================
//  WORKER.JS — le petit programme Cloudflare de Voyami
//  Version : 2026-12-04 (2)
//  Il garde les voyages, les photos et les commentaires dans
//  la base de données D1, et vérifie le mot de passe de
//  l'organisateur.
//
//  Le mot de passe n'est PAS écrit ici : il est rangé dans
//  Cloudflare (réglage secret MOT_DE_PASSE).
//  Toutes les adresses commencent par /api/ ; le reste du
//  site (pages, images, styles) est servi tel quel.
// ==========================================================

const MAX_PHOTOS_CHOIX = [30, 50, 100];  // photos max par étape (réglable par voyage)
const EMOJIS_REACTION = ["❤️", "😍", "😂", "😮", "😢", "👏", "🔥", "🌅"];
const MAX_PHOTO_OCTETS = 1200000;      // 1,2 Mo après réduction dans le navigateur
const DUREE_SESSION = 30 * 24 * 3600;  // 30 jours
const VISIBILITES = ["prive", "lien", "public"];

// ---------- Création des tables (une seule fois) ----------
let tablesPretes = false;
async function preparer(db) {
  if (tablesPretes) return;
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS voyages (
      slug TEXT PRIMARY KEY, titre TEXT NOT NULL, donnees TEXT NOT NULL DEFAULT '{}',
      visibilite TEXT NOT NULL DEFAULT 'prive', afficher_prix INTEGER NOT NULL DEFAULT 1,
      cree_le TEXT NOT NULL, modifie_le TEXT NOT NULL)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS photos (
      id TEXT PRIMARY KEY, etape TEXT NOT NULL, image TEXT NOT NULL,
      privee INTEGER NOT NULL DEFAULT 0, cree_le TEXT NOT NULL)`),
    db.prepare(`CREATE INDEX IF NOT EXISTS photos_etape ON photos(etape)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS commentaires (
      id TEXT PRIMARY KEY, etape TEXT NOT NULL, nom TEXT NOT NULL, texte TEXT NOT NULL,
      photo_id TEXT, jeton TEXT NOT NULL, cree_le TEXT NOT NULL)`),
    db.prepare(`CREATE INDEX IF NOT EXISTS commentaires_etape ON commentaires(etape)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS tentatives (ip TEXT NOT NULL, quand INTEGER NOT NULL)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS reactions (
      commentaire_id TEXT NOT NULL, emoji TEXT NOT NULL, jeton TEXT NOT NULL,
      PRIMARY KEY (commentaire_id, emoji, jeton))`),
    db.prepare(`CREATE TABLE IF NOT EXISTS photo_likes (
      photo_id TEXT NOT NULL, jeton TEXT NOT NULL,
      PRIMARY KEY (photo_id, jeton))`)
  ]);
  // Colonnes ajoutées après coup (bases créées avant) : on ignore l'erreur si elles existent déjà
  for (const sql of [
    "ALTER TABLE voyages ADD COLUMN afficher_budget INTEGER NOT NULL DEFAULT 1",
    "ALTER TABLE voyages ADD COLUMN max_photos INTEGER NOT NULL DEFAULT 30",
    "ALTER TABLE photos ADD COLUMN jour TEXT",
    "ALTER TABLE commentaires ADD COLUMN parent_id TEXT",
    "ALTER TABLE commentaires ADD COLUMN orga INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE photos ADD COLUMN lat REAL",
    "ALTER TABLE photos ADD COLUMN lng REAL",
    "ALTER TABLE photos ADD COLUMN legende TEXT",
    "ALTER TABLE photos ADD COLUMN mini TEXT"
  ]) { try { await db.prepare(sql).run(); } catch (e) { /* déjà là */ } }
  tablesPretes = true;
}

// ---------- Petits outils ----------
const json = (data, statut = 200, entetes = {}) =>
  new Response(JSON.stringify(data), { status: statut, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...entetes } });
const erreur = (message, statut = 400) => json({ erreur: message }, statut);
const maintenant = () => new Date().toISOString();
const texte = (v, max) => String(v == null ? "" : v).trim().slice(0, max);
const estId = (v) => /^[a-zA-Z0-9-]{8,64}$/.test(String(v || ""));
const estSlug = (v) => /^[a-z0-9-]{1,60}$/.test(String(v || ""));
// Position GPS valide (lat, lng) ou null
const lirePosition = (a, b) => {
  if (a == null || b == null || a === "" || b === "") return null;
  const la = Number(a), ln = Number(b);
  return Number.isFinite(la) && Number.isFinite(ln) && Math.abs(la) <= 90 && Math.abs(ln) <= 180 ? { lat: la, lng: ln } : null;
};
const estJour = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || ""));
const estEtape = (v) => /^[a-z0-9-]{1,60}\/[a-z0-9-]{1,80}$/.test(String(v || ""));
const encodeur = new TextEncoder();

function b64url(octets) {
  let s = "";
  new Uint8Array(octets).forEach((b) => { s += String.fromCharCode(b); });
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function egal(a, b) { // comparaison en temps constant
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
async function signer(env, message) {
  const cle = await crypto.subtle.importKey("raw", encodeur.encode("voyami|" + env.MOT_DE_PASSE), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64url(await crypto.subtle.sign("HMAC", cle, encodeur.encode(message)));
}
function cookie(requete, nom) {
  const m = (requete.headers.get("cookie") || "").match(new RegExp("(?:^|;\\s*)" + nom + "=([^;]+)"));
  return m ? m[1] : "";
}

// L'organisateur est connecté si son cookie est valide
async function estOrganisateur(requete, env) {
  if (!env.MOT_DE_PASSE) return false;
  const [exp, sig] = cookie(requete, "voyami_orga").split(".");
  if (!exp || !sig || Number(exp) < Date.now() / 1000) return false;
  return egal(sig, await signer(env, "orga|" + exp));
}

// Un voyage est visible si public, « avec le lien », ou si c'est l'organisateur
async function voyageVisible(db, slug, orga) {
  if (orga) return true;
  const v = await db.prepare("SELECT visibilite FROM voyages WHERE slug = ?").bind(slug).first();
  return !!v && (v.visibilite === "public" || v.visibilite === "lien");
}
function versVoyage(r) {
  let donnees = {};
  try { donnees = JSON.parse(r.donnees); } catch (e) {}
  return { slug: r.slug, titre: r.titre, donnees, visibilite: r.visibilite, afficher_prix: !!r.afficher_prix, afficher_budget: r.afficher_budget !== 0, max_photos: r.max_photos || 30, modifie_le: r.modifie_le };
}

// ---------- Les routes /api ----------
async function api(requete, env, url) {
  const db = env.DB;
  // Diagnostic : /api/etat dit si la base et le mot de passe sont bien réglés
  if (url.pathname === "/api/etat") return json({ programme: true, base: !!db, motDePasse: !!env.MOT_DE_PASSE });
  // Taux de change (Frankfurter), gardés 6 heures pour ne pas appeler trop souvent
  if (url.pathname === "/api/taux" && requete.method === "GET") return tauxDeChange(requete, url);
  // Traduction gratuite (MyMemory), avec cache pour économiser le quota
  if (url.pathname === "/api/traduire" && requete.method === "GET") return traduire(requete, env, url);
  if (!db) return erreur("Base de données non reliée", 500);
  await preparer(db);
  const methode = requete.method;
  const chemin = url.pathname.replace(/\/+$/, "");
  const morceaux = chemin.split("/").slice(2); // ["voyages", "cambodge"]

  // Protection : les changements doivent venir du site lui-même
  if (methode !== "GET" && methode !== "HEAD") {
    const origine = requete.headers.get("origin");
    if (origine && origine !== url.origin) return erreur("Origine refusée", 403);
  }
  const orga = await estOrganisateur(requete, env);

  // --- Qui suis-je ? ---
  if (chemin === "/api/moi") return json({ organisateur: orga, motDePasseRegle: !!env.MOT_DE_PASSE });

  // --- Connexion / déconnexion ---
  if (chemin === "/api/connexion" && methode === "POST") {
    if (!env.MOT_DE_PASSE) return erreur("Le mot de passe n'est pas encore réglé dans Cloudflare.", 503);
    const ip = requete.headers.get("cf-connecting-ip") || "?";
    const depuis = Math.floor(Date.now() / 1000) - 15 * 60;
    await db.prepare("DELETE FROM tentatives WHERE quand < ?").bind(depuis).run();
    const n = await db.prepare("SELECT COUNT(*) AS n FROM tentatives WHERE ip = ?").bind(ip).first();
    if (n && n.n >= 8) return erreur("Trop d'essais. Réessaie dans 15 minutes.", 429);
    let corps = {};
    try { corps = await requete.json(); } catch (e) {}
    const essai = String(corps.motDePasse || "");
    if (!egal(await signer(env, "mdp|" + essai), await signer(env, "mdp|" + env.MOT_DE_PASSE))) {
      await db.prepare("INSERT INTO tentatives (ip, quand) VALUES (?, ?)").bind(ip, Math.floor(Date.now() / 1000)).run();
      await new Promise((r) => setTimeout(r, 800));
      return erreur("Mot de passe incorrect.", 401);
    }
    const exp = Math.floor(Date.now() / 1000) + DUREE_SESSION;
    const valeur = exp + "." + (await signer(env, "orga|" + exp));
    return json({ organisateur: true }, 200, { "set-cookie": `voyami_orga=${valeur}; Path=/; Max-Age=${DUREE_SESSION}; HttpOnly; Secure; SameSite=Lax` });
  }
  if (chemin === "/api/deconnexion" && methode === "POST") {
    return json({ organisateur: false }, 200, { "set-cookie": "voyami_orga=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax" });
  }

  // --- Les voyages ---
  if (morceaux[0] === "voyages") {
    const slug = morceaux[1];
    if (!slug) {
      if (methode === "GET") {
        const r = orga
          ? await db.prepare("SELECT * FROM voyages ORDER BY modifie_le DESC").all()
          : await db.prepare("SELECT * FROM voyages WHERE visibilite = 'public' ORDER BY modifie_le DESC").all();
        return json(r.results.map(versVoyage));
      }
      if (methode === "POST") {
        if (!orga) return erreur("Réservé à l'organisateur", 401);
        const c = await requete.json().catch(() => ({}));
        if (!estSlug(c.slug)) return erreur("Adresse du voyage invalide");
        const titre = texte(c.titre, 80);
        if (!titre) return erreur("Il manque le nom du voyage");
        const vis = VISIBILITES.includes(c.visibilite) ? c.visibilite : "prive";
        const t = maintenant();
        try {
          await db.prepare("INSERT INTO voyages (slug, titre, donnees, visibilite, afficher_prix, cree_le, modifie_le) VALUES (?, ?, ?, ?, ?, ?, ?)")
            .bind(c.slug, titre, JSON.stringify(c.donnees || {}), vis, c.afficher_prix === false ? 0 : 1, t, t).run();
        } catch (e) { return erreur("Ce voyage existe déjà", 409); }
        return json({ ok: true }, 201);
      }
    } else {
      if (!estSlug(slug)) return erreur("Voyage introuvable", 404);
      // Les identifiants des photos et des commentaires, étape par étape (pour les compteurs « nouveau »)
      if (morceaux[2] === "nouveautes" && methode === "GET") {
        if (!(await voyageVisible(db, slug, orga))) return erreur("Voyage introuvable", 404);
        const motif = slug + "/%";
        const ph = orga
          ? await db.prepare("SELECT id, etape FROM photos WHERE etape LIKE ?").bind(motif).all()
          : await db.prepare("SELECT id, etape FROM photos WHERE etape LIKE ? AND privee = 0").bind(motif).all();
        const co = await db.prepare("SELECT id, etape FROM commentaires WHERE etape LIKE ?").bind(motif).all();
        const grouper = (lignes) => { const o = {}; lignes.forEach((x) => { (o[x.etape] = o[x.etape] || []).push(x.id); }); return o; };
        return json({ photos: grouper(ph.results), commentaires: grouper(co.results) });
      }
      if (methode === "GET") {
        const r = await db.prepare("SELECT * FROM voyages WHERE slug = ?").bind(slug).first();
        if (!r) return erreur("Voyage introuvable", 404);
        if (!orga && r.visibilite === "prive") return erreur("Voyage privé", 403);
        return json(versVoyage(r));
      }
      if (!orga) return erreur("Réservé à l'organisateur", 401);
      if (methode === "PUT") {
        const c = await requete.json().catch(() => ({}));
        const champs = [], valeurs = [];
        if (c.titre !== undefined) { const t = texte(c.titre, 80); if (!t) return erreur("Il manque le nom du voyage"); champs.push("titre = ?"); valeurs.push(t); }
        if (c.donnees !== undefined) {
          const s = JSON.stringify(c.donnees);
          if (s.length > 900000) return erreur("Voyage trop lourd (photos d'étape trop grosses ?)", 413);
          champs.push("donnees = ?"); valeurs.push(s);
        }
        if (c.visibilite !== undefined) { if (!VISIBILITES.includes(c.visibilite)) return erreur("Visibilité invalide"); champs.push("visibilite = ?"); valeurs.push(c.visibilite); }
        if (c.afficher_prix !== undefined) { champs.push("afficher_prix = ?"); valeurs.push(c.afficher_prix ? 1 : 0); }
        if (c.afficher_budget !== undefined) { champs.push("afficher_budget = ?"); valeurs.push(c.afficher_budget ? 1 : 0); }
        if (c.max_photos !== undefined) { if (!MAX_PHOTOS_CHOIX.includes(Number(c.max_photos))) return erreur("Nombre de photos invalide"); champs.push("max_photos = ?"); valeurs.push(Number(c.max_photos)); }
        if (!champs.length) return json({ ok: true });
        champs.push("modifie_le = ?"); valeurs.push(maintenant());
        const r = await db.prepare(`UPDATE voyages SET ${champs.join(", ")} WHERE slug = ?`).bind(...valeurs, slug).run();
        if (!r.meta.changes) return erreur("Voyage introuvable", 404);
        return json({ ok: true });
      }
      if (methode === "DELETE") {
        await db.batch([
          db.prepare("DELETE FROM voyages WHERE slug = ?").bind(slug),
          db.prepare("DELETE FROM photo_likes WHERE photo_id IN (SELECT id FROM photos WHERE etape LIKE ?)").bind(slug + "/%"),
          db.prepare("DELETE FROM photos WHERE etape LIKE ?").bind(slug + "/%"),
          db.prepare("DELETE FROM reactions WHERE commentaire_id IN (SELECT id FROM commentaires WHERE etape LIKE ?)").bind(slug + "/%"),
          db.prepare("DELETE FROM commentaires WHERE etape LIKE ?").bind(slug + "/%")
        ]);
        return json({ ok: true });
      }
    }
  }

  // --- Les photos ---
  if (morceaux[0] === "photos") {
    const id = morceaux[1];
    if (!id) {
      const etape = url.searchParams.get("etape");
      if (!estEtape(etape)) return erreur("Étape invalide");
      if (!(await voyageVisible(db, etape.split("/")[0], orga))) return erreur("Voyage introuvable", 404);
      if (methode === "GET") {
        const mien = requete.headers.get("x-jeton") || "";
        const champsPhoto = `id, privee, jour, lat, lng, legende, cree_le, (mini IS NOT NULL) AS a_mini,
          (SELECT COUNT(*) FROM photo_likes l WHERE l.photo_id = photos.id) AS likes,
          (SELECT COUNT(*) FROM photo_likes l WHERE l.photo_id = photos.id AND l.jeton = ?) AS aime`;
        const r = orga
          ? await db.prepare(`SELECT ${champsPhoto} FROM photos WHERE etape = ? ORDER BY cree_le`).bind(mien, etape).all()
          : await db.prepare(`SELECT ${champsPhoto} FROM photos WHERE etape = ? AND privee = 0 ORDER BY cree_le`).bind(mien, etape).all();
        return json(r.results.map((p) => ({ id: p.id, privee: !!p.privee, jour: p.jour || null, lat: p.lat, lng: p.lng, legende: p.legende || "", mini: !!p.a_mini, likes: p.likes || 0, aime: !!p.aime, cree_le: p.cree_le })));
      }
      if (methode === "POST") {
        if (!orga) return erreur("Réservé à l'organisateur", 401);
        const v = await db.prepare("SELECT max_photos FROM voyages WHERE slug = ?").bind(etape.split("/")[0]).first();
        const max = (v && v.max_photos) || 30;
        const n = await db.prepare("SELECT COUNT(*) AS n FROM photos WHERE etape = ?").bind(etape).first();
        if (n.n >= max) return erreur("Maximum " + max + " photos par étape", 409);
        const jour = url.searchParams.get("jour");
        if (jour && !estJour(jour)) return erreur("Jour invalide");
        const octets = new Uint8Array(await requete.arrayBuffer());
        if (!octets.length || octets.length > MAX_PHOTO_OCTETS) return erreur("Photo trop lourde", 413);
        if (!(octets[0] === 0xff && octets[1] === 0xd8)) return erreur("Seules les photos JPEG sont acceptées", 415);
        let s = ""; for (let i = 0; i < octets.length; i += 32768) s += String.fromCharCode.apply(null, octets.subarray(i, i + 32768));
        const nouvelId = crypto.randomUUID();
        const pos = lirePosition(url.searchParams.get("lat"), url.searchParams.get("lng"));
        await db.prepare("INSERT INTO photos (id, etape, image, privee, jour, lat, lng, cree_le) VALUES (?, ?, ?, 0, ?, ?, ?, ?)")
          .bind(nouvelId, etape, btoa(s), jour || null, pos ? pos.lat : null, pos ? pos.lng : null, maintenant()).run();
        return json({ id: nouvelId }, 201);
      }
    } else {
      if (!estId(id)) return erreur("Photo introuvable", 404);
      if (methode === "GET") {
        const p = await db.prepare("SELECT etape, image, mini, privee FROM photos WHERE id = ?").bind(id).first();
        if (!p || (p.privee && !orga) || !(await voyageVisible(db, p.etape.split("/")[0], orga))) return new Response("Introuvable", { status: 404 });
        // ?mini=1 : la petite vignette (si elle existe), sinon la photo entière
        if (url.searchParams.get("mini") && !p.mini) return new Response("Pas de vignette", { status: 404 }); // jamais la grande photo à la place
        const bin = atob(url.searchParams.get("mini") ? p.mini : p.image), octets = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) octets[i] = bin.charCodeAt(i);
        return new Response(octets, { headers: { "content-type": "image/jpeg", "cache-control": p.privee ? "private, max-age=3600" : "public, max-age=86400" } });
      }
      if (!orga) return erreur("Réservé à l'organisateur", 401);
      if (methode === "PATCH") {
        const c = await requete.json().catch(() => ({}));
        if (c.privee !== undefined) await db.prepare("UPDATE photos SET privee = ? WHERE id = ?").bind(c.privee ? 1 : 0, id).run();
        if (c.jour !== undefined) {
          if (c.jour !== null && !estJour(c.jour)) return erreur("Jour invalide");
          await db.prepare("UPDATE photos SET jour = ? WHERE id = ?").bind(c.jour, id).run();
        }
        if (c.legende !== undefined) {
          await db.prepare("UPDATE photos SET legende = ? WHERE id = ?").bind(texte(c.legende, 140) || null, id).run();
        }
        if (c.mini !== undefined) {
          // Vignette envoyée par le navigateur : une petite image JPEG en base64
          const m = String(c.mini || "");
          if (!/^[A-Za-z0-9+/=]{100,24000}$/.test(m) || !m.startsWith("/9j/")) return erreur("Vignette invalide");
          await db.prepare("UPDATE photos SET mini = ? WHERE id = ?").bind(m, id).run();
        }
        if (c.position !== undefined) {
          if (c.position === null) await db.prepare("UPDATE photos SET lat = NULL, lng = NULL WHERE id = ?").bind(id).run();
          else {
            const pos = lirePosition(c.position.lat, c.position.lng);
            if (!pos) return erreur("Position invalide");
            await db.prepare("UPDATE photos SET lat = ?, lng = ? WHERE id = ?").bind(pos.lat, pos.lng, id).run();
          }
        }
        return json({ ok: true });
      }
      if (methode === "DELETE") {
        await db.batch([
          db.prepare("DELETE FROM photos WHERE id = ?").bind(id),
          db.prepare("DELETE FROM photo_likes WHERE photo_id = ?").bind(id),
          db.prepare("UPDATE commentaires SET photo_id = NULL WHERE photo_id = ?").bind(id)
        ]);
        return json({ ok: true });
      }
    }
  }

  // --- Les commentaires ---
  if (morceaux[0] === "commentaires") {
    const id = morceaux[1];
    if (!id) {
      const etape = methode === "GET" ? url.searchParams.get("etape") : null;
      if (methode === "GET") {
        if (!estEtape(etape)) return erreur("Étape invalide");
        if (!(await voyageVisible(db, etape.split("/")[0], orga))) return erreur("Voyage introuvable", 404);
        const r = await db.prepare("SELECT id, nom, texte, photo_id, parent_id, orga, cree_le FROM commentaires WHERE etape = ? ORDER BY cree_le").bind(etape).all();
        const reac = await db.prepare("SELECT commentaire_id, emoji, jeton FROM reactions WHERE commentaire_id IN (SELECT id FROM commentaires WHERE etape = ?)").bind(etape).all();
        const mien = requete.headers.get("x-jeton") || "";
        return json(r.results.map((c) => {
          const reactions = {}, mes = [];
          reac.results.forEach((x) => {
            if (x.commentaire_id !== c.id) return;
            reactions[x.emoji] = (reactions[x.emoji] || 0) + 1;
            if (x.jeton === mien) mes.push(x.emoji);
          });
          return { ...c, orga: !!c.orga, reactions, mes };
        }));
      }
      if (methode === "POST") {
        const c = await requete.json().catch(() => ({}));
        if (!estEtape(c.etape)) return erreur("Étape invalide");
        if (!(await voyageVisible(db, c.etape.split("/")[0], orga))) return erreur("Voyage introuvable", 404);
        const t = texte(c.texte, 500);
        if (!t) return erreur("Le commentaire est vide");
        if (!estId(c.id) || !/^[a-f0-9]{20,100}$/.test(String(c.jeton || ""))) return erreur("Commentaire invalide");
        const photo = estId(c.photo_id) ? c.photo_id : null;
        // Une réponse : elle répond à un commentaire de la même étape (pas à une autre réponse)
        let parent = null;
        if (c.parent_id) {
          if (!estId(c.parent_id)) return erreur("Commentaire introuvable", 404);
          const p = await db.prepare("SELECT id FROM commentaires WHERE id = ? AND etape = ? AND parent_id IS NULL").bind(c.parent_id, c.etape).first();
          if (!p) return erreur("Commentaire introuvable", 404);
          parent = p.id;
        }
        try {
          await db.prepare("INSERT INTO commentaires (id, etape, nom, texte, photo_id, parent_id, orga, jeton, cree_le) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
            .bind(c.id, c.etape, texte(c.nom, 40) || "Anonyme", t, photo, parent, orga ? 1 : 0, c.jeton, maintenant()).run();
        } catch (e) { return erreur("Commentaire déjà envoyé", 409); }
        return json({ ok: true }, 201);
      }
    } else if (methode === "DELETE") {
      if (!estId(id)) return erreur("Commentaire introuvable", 404);
      const jeton = requete.headers.get("x-jeton") || "";
      const r = orga
        ? await db.prepare("DELETE FROM commentaires WHERE id = ?").bind(id).run()
        : await db.prepare("DELETE FROM commentaires WHERE id = ? AND jeton = ?").bind(id, jeton).run();
      if (!r.meta.changes) return erreur("Tu ne peux pas supprimer ce commentaire", 403);
      // Ses réponses et leurs réactions partent avec lui
      await db.prepare("DELETE FROM reactions WHERE commentaire_id IN (SELECT id FROM commentaires WHERE parent_id = ?)").bind(id).run();
      await db.prepare("DELETE FROM reactions WHERE commentaire_id = ?").bind(id).run();
      await db.prepare("DELETE FROM commentaires WHERE parent_id = ?").bind(id).run();
      return json({ ok: true });
    }
  }

  // --- Les J'aime sur les photos (un par visiteur et par photo) ---
  if (morceaux[0] === "likes" && methode === "POST") {
    const c = await requete.json().catch(() => ({}));
    if (!estId(c.photo)) return erreur("Photo introuvable", 404);
    if (!/^[a-f0-9]{20,100}$/.test(String(c.jeton || ""))) return erreur("Visiteur invalide");
    const ph = await db.prepare("SELECT etape, privee FROM photos WHERE id = ?").bind(c.photo).first();
    if (!ph || (ph.privee && !orga)) return erreur("Photo introuvable", 404);
    if (!(await voyageVisible(db, ph.etape.split("/")[0], orga))) return erreur("Voyage introuvable", 404);
    const deja = await db.prepare("SELECT 1 AS x FROM photo_likes WHERE photo_id = ? AND jeton = ?").bind(c.photo, c.jeton).first();
    if (deja) await db.prepare("DELETE FROM photo_likes WHERE photo_id = ? AND jeton = ?").bind(c.photo, c.jeton).run();
    else await db.prepare("INSERT INTO photo_likes (photo_id, jeton) VALUES (?, ?)").bind(c.photo, c.jeton).run();
    const n = await db.prepare("SELECT COUNT(*) AS n FROM photo_likes WHERE photo_id = ?").bind(c.photo).first();
    return json({ ok: true, active: !deja, likes: n.n });
  }

  // --- Les réactions emoji (un visiteur peut mettre plusieurs emoji, une fois chacun) ---
  if (morceaux[0] === "reactions" && methode === "POST") {
    const c = await requete.json().catch(() => ({}));
    if (!estId(c.commentaire)) return erreur("Commentaire introuvable", 404);
    if (!EMOJIS_REACTION.includes(c.emoji)) return erreur("Réaction inconnue");
    if (!/^[a-f0-9]{20,100}$/.test(String(c.jeton || ""))) return erreur("Visiteur invalide");
    const com = await db.prepare("SELECT etape FROM commentaires WHERE id = ?").bind(c.commentaire).first();
    if (!com) return erreur("Commentaire introuvable", 404);
    if (!(await voyageVisible(db, com.etape.split("/")[0], orga))) return erreur("Voyage introuvable", 404);
    const deja = await db.prepare("SELECT 1 AS x FROM reactions WHERE commentaire_id = ? AND emoji = ? AND jeton = ?").bind(c.commentaire, c.emoji, c.jeton).first();
    if (deja) await db.prepare("DELETE FROM reactions WHERE commentaire_id = ? AND emoji = ? AND jeton = ?").bind(c.commentaire, c.emoji, c.jeton).run();
    else await db.prepare("INSERT INTO reactions (commentaire_id, emoji, jeton) VALUES (?, ?, ?)").bind(c.commentaire, c.emoji, c.jeton).run();
    return json({ ok: true, active: !deja });
  }

  return erreur("Adresse inconnue", 404);
}

// ---------- Taux de change ----------
async function tauxDeChange(requete, url) {
  const base = (url.searchParams.get("base") || "EUR").toUpperCase();
  if (!/^[A-Z]{3}$/.test(base)) return erreur("Devise inconnue", 400);
  const cle = new Request(url.origin + "/cache-taux/" + base);
  const cache = caches.default;
  let reponse = await cache.match(cle);
  if (!reponse) {
    const r = await fetch("https://api.frankfurter.dev/v2/rates?base=" + base);
    if (!r.ok) return erreur("Taux indisponibles pour le moment", 502);
    const liste = await r.json();
    const taux = {};
    let date = "";
    for (const ligne of liste) { taux[ligne.quote] = ligne.rate; date = ligne.date; }
    reponse = json({ base, date, taux });
    reponse.headers.set("Cache-Control", "public, max-age=21600");
    await cache.put(cle, reponse.clone());
  }
  return reponse;
}

// ---------- Traduction (MyMemory, gratuit) ----------
const LANGUES_TRADUCTION = ["km", "fr", "en"];
async function traduire(requete, env, url) {
  const de = url.searchParams.get("de") || "";
  const vers = url.searchParams.get("vers") || "";
  const texte = (url.searchParams.get("texte") || "").trim();
  if (!LANGUES_TRADUCTION.includes(de) || !LANGUES_TRADUCTION.includes(vers) || de === vers) return erreur("Langues non prises en charge", 400);
  if (!texte) return erreur("Texte vide", 400);
  if (new TextEncoder().encode(texte).length > 500) return erreur("Texte trop long (500 octets maximum)", 400);

  const cle = new Request(url.origin + "/cache-traduction/" + de + "/" + vers + "/" + encodeURIComponent(texte));
  const cache = caches.default;
  let reponse = await cache.match(cle);
  if (!reponse) {
    // Le khmer peut s'écrire "km" ou "km-KH" selon le service : on essaie les deux
    const codes = (c) => (c === "km" ? ["km", "km-KH"] : [c]);
    let traduit = "";
    let detail = "";
    for (const a of codes(de)) {
      for (const b of codes(vers)) {
        const parametres = new URLSearchParams({ q: texte, langpair: a + "|" + b });
        // Adresse e-mail facultative, rangée en secret Cloudflare (jamais dans le code)
        if (env.MYMEMORY_EMAIL) parametres.set("de", env.MYMEMORY_EMAIL);
        const r = await fetch("https://api.mymemory.translated.net/get?" + parametres.toString());
        if (!r.ok) { detail = "HTTP " + r.status; continue; }
        const donnees = await r.json();
        const statut = Number(donnees && donnees.responseStatus);
        const texteRecu = (donnees && donnees.responseData && donnees.responseData.translatedText) || "";
        detail = (donnees && donnees.responseDetails) || detail;
        // Quota gratuit épuisé : MyMemory renvoie un message d'avertissement à la place de la traduction
        if (/QUOTA|MYMEMORY WARNING|USED ALL AVAILABLE/i.test(texteRecu + " " + detail) || statut === 429) {
          return erreur("Limite gratuite atteinte pour aujourd'hui. Réessaie demain, ou ajoute l'adresse e-mail MYMEMORY_EMAIL dans les réglages Cloudflare.", 429);
        }
        if (texteRecu && (statut === 200 || isNaN(statut))) { traduit = texteRecu; break; }
        traduit = "";
      }
      if (traduit) break;
    }
    if (!traduit) return erreur("Pas de traduction disponible. " + (detail ? "Service gratuit : " + detail : "Essaie une phrase plus courte ou une autre langue."), 502);
    reponse = json({ texte: traduit });
    reponse.headers.set("Cache-Control", "public, max-age=604800");
    await cache.put(cle, reponse.clone());
  }
  return reponse;
}

export default {
  async fetch(requete, env) {
    const url = new URL(requete.url);
    if (url.pathname.startsWith("/api/")) {
      try { return await api(requete, env, url); }
      catch (e) { return erreur("Erreur du serveur", 500); }
    }
    return env.ASSETS.fetch(requete);
  }
};
