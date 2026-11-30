/**
 * Dossiers Drive des affaires.
 *
 *   Kartes Affaires — Dossiers/           (racine, paramètre drive.dossier_racine)
 *     2026/                               (un dossier par année, d'après le n° KI-AAAA-NNN ou KA-…)
 *       KA-2026-012 — Acheteur — Objet/   (un dossier par affaire, lien dans la fiche)
 *         01 DCE, 02 Questions et visite              → à la création (En étude)
 *         03 Candidature, 04 Offre, 05 Dépôt          → au passage en Go
 *         06 Résultat                                 → au résultat (gagnée, perdue, sans suite)
 *         07 Exécution, 08 Facturation                → au passage en Gagnée
 * Les noms des sous-dossiers sont des paramètres (drive.sous_dossiers_*).
 * Une erreur Drive ne bloque jamais l'affaire : elle est notée dans le journal de l'affaire.
 */

var ETAPES_DRIVE = {
  etude: 'drive.sous_dossiers_etude',
  go: 'drive.sous_dossiers_go',
  resultat: 'drive.sous_dossiers_resultat',
  gagnee: 'drive.sous_dossiers_gagnee'
};

/** Identifiant Drive tiré d'une URL ou d'un identifiant collé tel quel. */
function Drive_id_(v) {
  var t = String(v || '').trim();
  var m = t.match(/\/folders\/([\w-]{10,})/) || t.match(/[?&]id=([\w-]{10,})/);
  return m ? m[1] : (/^[\w-]{10,}$/.test(t) ? t : '');
}

function Drive_racine_() {
  var id = Drive_id_(Params_texte('drive.dossier_racine', ''));
  if (id) {
    try { var d = DriveApp.getFolderById(id); if (!d.isTrashed()) return d; } catch (e) { /* recréé ci-dessous */ }
  }
  var racine = DriveApp.createFolder(Params_texte('drive.nom_racine', 'Kartes Affaires — Dossiers'));
  Params_enregistrer('drive.dossier_racine', racine.getUrl());
  return racine;
}

/** Sous-dossier de nom donné (créé s'il n'existe pas). */
function Drive_sousDossier_(parent, nom) {
  var it = parent.getFoldersByName(nom);
  return it.hasNext() ? it.next() : parent.createFolder(nom);
}

function Drive_nomAffaire_(a) {
  var propre = function (s, n) {
    s = String(s || '').replace(/[\\/:*?"<>|#%]+/g, ' ').replace(/\s+/g, ' ').trim();
    return s.length > n ? s.slice(0, n - 1).trim() + '…' : s;
  };
  return [a.id, propre(a.acheteur, 50), propre(a.objet, 70)].filter(String).join(' — ');
}

function Drive_dossierAffaire_(a) {
  var id = Drive_id_(a.lien_dce);
  if (!id) return null;
  try { var d = DriveApp.getFolderById(id); return d.isTrashed() ? null : d; } catch (e) { return null; }
}

/** Crée (ou retrouve) le dossier de l'affaire et les sous-dossiers des étapes atteintes. Renvoie son URL. */
function Drive_preparerAffaire(idAffaire) {
  var a = Affaires_get_(idAffaire);
  var dossier = Drive_dossierAffaire_(a);
  if (!dossier) {
    var annee = (String(a.id).match(/^K[AI]-(\d{4})-/) || [])[1] || Utilities.formatDate(new Date(), APP.FUSEAU, 'yyyy');
    dossier = Drive_sousDossier_(Drive_sousDossier_(Drive_racine_(), annee), Drive_nomAffaire_(a));
    Db_maj(TABLES.AFFAIRES, a.id, { lien_dce: dossier.getUrl() });
  }
  Drive_etapes_(a.statut).forEach(function (etape) {
    Params_liste(ETAPES_DRIVE[etape]).forEach(function (nom) { Drive_sousDossier_(dossier, nom); });
  });
  return dossier.getUrl();
}

/** Étapes atteintes pour un statut. */
function Drive_etapes_(statut) {
  var e = ['etude'];
  if (['Go', 'Déposée', 'Abandonnée', 'Gagnée', 'Perdue', 'Sans suite', 'Soldée'].indexOf(statut) >= 0) e.push('go');
  if (['Gagnée', 'Perdue', 'Sans suite', 'Soldée'].indexOf(statut) >= 0) e.push('resultat');
  if (['Gagnée', 'Soldée'].indexOf(statut) >= 0) e.push('gagnee');
  return e;
}

/** Version sûre : une erreur Drive est notée dans le journal de l'affaire, sans bloquer. */
function Drive_preparerAffaireSansErreur_(idAffaire) {
  if (Params_texte('drive.actif', 'oui').toLowerCase() !== 'oui') return '';
  try {
    return Drive_preparerAffaire(idAffaire);
  } catch (e) {
    console.error('Dossier Drive ' + idAffaire + ' : ' + e.message);
    try { Affaires_ajouterNote(idAffaire, 'Dossier Drive non créé : ' + e.message); } catch (e2) { /* sans effet */ }
    return '';
  }
}

/** Crée les dossiers des affaires qui n'en ont pas (lancé par installer). */
function creerDossiersManquants() {
  var n = 0;
  Affaires_lister().forEach(function (a) {
    if (!Drive_dossierAffaire_(a) && Drive_preparerAffaireSansErreur_(a.id)) n++;
  });
  console.log(n + ' dossier(s) Drive créé(s).');
  return n;
}

// ——— Pièces de l'affaire : liste et dépôt depuis la fiche ———

/** Taille maximale d'un fichier déposé depuis l'app (octets). Au-delà : dépôt direct dans Drive. */
var PIECE_TAILLE_MAX = 20 * 1024 * 1024;

/** Sous-dossier proposé par défaut selon le statut : [groupe de sous-dossiers, rang dans le groupe]. */
var PIECE_DOSSIER_STATUT = {
  'En étude': ['etude', 0], 'No-go': ['etude', 0],
  'Go': ['go', 1], 'Déposée': ['go', 2], 'Abandonnée': ['go', 1],
  'Perdue': ['resultat', 0], 'Sans suite': ['resultat', 0],
  'Gagnée': ['gagnee', 0], 'Soldée': ['gagnee', 1]
};

function Drive_dossierDefaut_(statut) {
  var r = PIECE_DOSSIER_STATUT[statut] || ['etude', 0];
  var liste = Params_liste(ETAPES_DRIVE[r[0]]);
  return liste[r[1]] || liste[liste.length - 1] || '';
}

/** Dossier de l'affaire, créé s'il manque (lève une erreur si Drive est désactivé). */
function Drive_dossierAffaireOuCreer_(a) {
  var d = Drive_dossierAffaire_(a);
  if (d) return d;
  if (Params_texte('drive.actif', 'oui').toLowerCase() !== 'oui') throw new Error('Les dossiers Drive sont désactivés (paramètre drive.actif).');
  Drive_preparerAffaire(a.id);
  return Drive_dossierAffaire_(Affaires_get_(a.id));
}

/**
 * Dossier d'un marché subséquent : « 04 Offre / MS-05 — Objet » dans le dossier de l'accord-cadre (créé par l'app
 * à la saisie de la consultation ; retrouvé par son n° si l'objet a changé). Renvoie l'URL, '' si Drive est désactivé.
 */
function Drive_dossierSubsequent_(idAffaire, numero, objet) {
  if (Params_texte('drive.actif', 'oui').toLowerCase() !== 'oui') return '';
  var a = Affaires_get_(idAffaire);
  var dossier = Drive_dossierAffaireOuCreer_(a);
  var nomOffre = Params_liste('drive.sous_dossiers_go').filter(function (n) { return /offre/i.test(n); })[0] || '04 Offre';
  var offre = Drive_sousDossier_(dossier, nomOffre);
  var it = offre.getFolders(), prefixe = String(numero).toUpperCase() + ' ';
  while (it.hasNext()) {
    var d = it.next();
    if ((String(d.getName()).toUpperCase() + ' ').indexOf(prefixe) === 0) return d.getUrl();
  }
  var propre = String(objet || '').replace(/[\\/:*?"<>|#%]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (propre.length > 60) propre = propre.slice(0, 59).trim() + '…';
  return offre.createFolder(numero + (propre ? ' — ' + propre : '')).getUrl();
}

/** Sous-dossiers d'un dossier d'étape (dossiers des marchés subséquents), hors « Archives ». */
function Drive_sousDossiers_(d) {
  var out = [], it = d.getFolders();
  while (it.hasNext()) { var s = it.next(); if (!/^archives$/i.test(String(s.getName()).trim())) out.push(s); }
  return out;
}

function Drive_fichiers_(dossier) {
  var liste = [], it = dossier.getFiles();
  while (it.hasNext()) {
    var f = it.next();
    liste.push({ id: f.getId(), nom: f.getName(), url: f.getUrl(), taille: f.getSize(), date: f.getDateCreated() });
  }
  liste.sort(function (x, y) { return y.date - x.date; });
  return liste.map(function (f) { f.date = Utilities.formatDate(f.date, APP.FUSEAU, 'dd/MM/yyyy'); return f; });
}

/** Sous-dossiers de l'affaire (par ordre de nom) et leurs fichiers ; fichiers posés à la racine du dossier en tête. */
function Drive_pieces(idAffaire) {
  var a = Affaires_get_(idAffaire);
  var dossier = Drive_dossierAffaire_(a);
  if (!dossier) return { url: '', dossiers: [], parDefaut: '', tailleMax: PIECE_TAILLE_MAX };
  // Étape de chaque sous-dossier (etude, go, resultat, gagnee) et son rang dans la liste du paramètre :
  // la fiche range ainsi chaque dossier dans son sous-onglet (Consultation, Offre, Résultat, Livrables…).
  var etapes = {};
  Object.keys(ETAPES_DRIVE).forEach(function (e) {
    Params_liste(ETAPES_DRIVE[e]).forEach(function (nom, i) { etapes[nom] = { etape: e, rang: i }; });
  });
  var dossiers = [], it = dossier.getFolders();
  while (it.hasNext()) {
    var d = it.next();
    var et = etapes[d.getName()] || { etape: '', rang: -1 };
    dossiers.push({ nom: d.getName(), url: d.getUrl(), fichiers: Drive_fichiers_(d), etape: et.etape, rang: et.rang });
    // Dossiers des marchés subséquents (un niveau de plus), rangés avec leur dossier d'étape
    if (et.etape) Drive_sousDossiers_(d).forEach(function (s) {
      dossiers.push({ nom: d.getName() + '/' + s.getName(), url: s.getUrl(), fichiers: Drive_fichiers_(s), etape: et.etape, rang: et.rang });
    });
  }
  dossiers.sort(function (x, y) { return x.nom < y.nom ? -1 : x.nom > y.nom ? 1 : 0; });
  var racine = Drive_fichiers_(dossier);
  if (racine.length) dossiers.unshift({ nom: '', url: dossier.getUrl(), fichiers: racine, etape: '', rang: -1 });
  var defaut = Drive_dossierDefaut_(a.statut);
  if (!dossiers.some(function (d) { return d.nom === defaut; })) defaut = dossiers.length ? dossiers[dossiers.length - 1].nom : '';
  return { url: dossier.getUrl(), dossiers: dossiers, parDefaut: defaut, tailleMax: PIECE_TAILLE_MAX };
}

/**
 * Dépose un fichier (contenu en base64) dans un sous-dossier de l'affaire.
 * Un fichier de même nom n'est pas écrasé : le nouveau reçoit le suffixe « (2) », « (3) »…
 */
function Drive_deposer(idAffaire, sousDossier, fichier) {
  var a = Affaires_get_(idAffaire);
  if (!fichier || !fichier.nom || typeof fichier.donnees !== 'string') throw new Error('Fichier vide ou illisible.');
  var octets = Utilities.base64Decode(fichier.donnees);
  if (octets.length > PIECE_TAILLE_MAX) {
    throw new Error('« ' + fichier.nom + ' » dépasse ' + Math.round(PIECE_TAILLE_MAX / 1048576) + ' Mo : déposez-le directement dans le dossier Drive.');
  }
  var dossier = Drive_dossierAffaireOuCreer_(a);
  var nomDossier = String(sousDossier || '').trim();
  var cible = dossier;
  nomDossier.split('/').map(function (x) { return x.trim(); }).filter(String).forEach(function (n) { cible = Drive_sousDossier_(cible, n); });
  var nom = Drive_nomLibre_(cible, String(fichier.nom).replace(/[\\/]+/g, ' ').trim());
  var cree = cible.createFile(Utilities.newBlob(octets, fichier.type || 'application/octet-stream', nom));
  Affaires_ajouterNote(a.id, 'Pièce déposée : ' + (nomDossier ? nomDossier + ' / ' : '') + nom);
  return { nom: nom, url: cree.getUrl(), dossier: nomDossier };
}

/**
 * Met à la corbeille Drive un fichier du dossier de l'affaire (récupérable 30 jours dans la corbeille Drive).
 * Seul un fichier rangé dans le dossier de l'affaire ou l'un de ses sous-dossiers peut être mis à la corbeille ;
 * les dossiers eux-mêmes ne sont jamais touchés.
 */
function Drive_supprimer(idAffaire, idFichier) {
  var a = Affaires_get_(idAffaire);
  var dossier = Drive_dossierAffaire_(a);
  if (!dossier || !idFichier) throw new Error('Fichier introuvable dans le dossier de l\'affaire.');
  var trouve = null, ou = '';
  var chercher = function (d, nom) {
    var it = d.getFiles();
    while (!trouve && it.hasNext()) { var f = it.next(); if (f.getId() === idFichier) { trouve = f; ou = nom; } }
  };
  chercher(dossier, '');
  var sd = dossier.getFolders();
  while (!trouve && sd.hasNext()) {
    var d = sd.next();
    chercher(d, d.getName());
    if (!trouve) Drive_sousDossiers_(d).forEach(function (s) { if (!trouve) chercher(s, d.getName() + '/' + s.getName()); });
  }
  if (!trouve) throw new Error('Fichier introuvable dans le dossier de l\'affaire (déjà supprimé ou déplacé ?).');
  var nom = trouve.getName();
  try {
    trouve.setTrashed(true);
  } catch (e) {
    throw new Error('« ' + nom + ' » ne peut pas être supprimé depuis l\'app : il appartient sans doute à l\'ancien compte Kompa. ' +
      'Supprimez-le dans Drive avec ce compte, ou transférez-en la propriété au compte Kartes.');
  }
  Affaires_ajouterNote(a.id, 'Pièce supprimée (corbeille Drive) : ' + (ou ? ou + ' / ' : '') + nom);
  return { nom: nom, dossier: ou };
}

function Drive_nomLibre_(dossier, nom) {
  var existe = function (n) { return dossier.getFilesByName(n).hasNext(); };
  if (!existe(nom)) return nom;
  var m = nom.match(/^(.*?)(\.[^.]{1,8})?$/);
  for (var i = 2; i < 100; i++) {
    var n = m[1] + ' (' + i + ')' + (m[2] || '');
    if (!existe(n)) return n;
  }
  return nom;
}
