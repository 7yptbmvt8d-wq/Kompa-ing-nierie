/**
 * Accord-cadre à bons de commande (décision du 26/11/2026).
 *
 * - Offre : le bordereau des prix unitaires (BPU) est saisi ligne par ligne (désignation, unité, prix unitaire HT,
 *   quantité du détail quantitatif estimatif, DQE). Le montant du DQE devient le montant de l'offre (montant_ht).
 * - Exécution : chaque bon de commande (BC) reçu de l'acheteur remplace les tranches. Son code (n° du bon) sert de
 *   « tranche » au planning : livrables, facture, paiement, relances, Qonto (« KI-2027-004 BC-02 ») et CA prévisionnel.
 * - Périodes : début (ac_debut, à défaut la notification), durée d'une période (ac_duree_mois, 12 par défaut),
 *   nombre de reconductions (ac_reconductions) ; minimum et maximum HT par période (ac_minimum, ac_maximum).
 */

var TYPE_MARCHE_AC = 'Accord-cadre à bons de commande';
var TYPE_MARCHE_ORDINAIRE = 'Marché ordinaire';

function AC_est_(a) { return /accord/i.test(String((a && a.type_marche) || '')); }

/** Accord-cadre à marchés subséquents (chaque mission remise en concurrence entre les titulaires). */
function AC_estMS_(a) { return AC_est_(a) && /subs[ée]quent/i.test(String(a.type_marche || '')); }

// ——— Marchés subséquents (30/11/2026) ———
// Un subséquent gagné se comporte comme un bon de commande (AC_bons) : tranche du planning, facture, Qonto « KI-… MS-01 ».

var MS_STATUTS = ['à remettre', 'remis', 'gagné', 'perdu', 'sans suite'];

function AC_subsequents(idAffaire) {
  var iso = function (v) { var d = date_(v); return d ? jourIso_(d) : ''; };
  return Db_lire(TABLES.SUBSEQUENTS)
    .filter(function (m) { return String(m.id_affaire) === String(idAffaire); })
    .map(function (m) {
      return { id: String(m.id), numero: String(m.numero || ''), code: Planning_codeTranche_(m.numero), objet: String(m.objet || ''),
        date_reception: iso(m.date_reception), date_limite: iso(m.date_limite), heure_limite: String(m.heure_limite || ''), pieces: String(m.pieces || ''),
        montant_offre: arrondi_(montant_(m.montant_offre)), statut: MS_STATUTS.indexOf(String(m.statut)) >= 0 ? String(m.statut) : 'à remettre',
        date_notification: iso(m.date_notification), montant_notifie: arrondi_(montant_(m.montant_notifie)), date_fin: iso(m.date_fin),
        rang: Number(m.rang) || null, prix_retenu: arrondi_(montant_(m.prix_retenu)), commentaire: String(m.commentaire || ''), lien_dossier: String(m.lien_dossier || '') };
    })
    .sort(function (x, y) { return y.numero.localeCompare(x.numero, 'fr', { numeric: true }); });
}

function AC_prochainNumeroMS_(idAffaire) {
  var max = 0;
  AC_subsequents(idAffaire).forEach(function (m) { var n = Number((m.numero.match(/(\d+)\s*$/) || [])[1]); if (n > max) max = n; });
  var n = max + 1;
  return 'MS-' + (n < 10 ? '0' : '') + n;
}

/** Statistiques des subséquents d'un accord-cadre. */
function AC_statsMS_(liste, idAffaire) {
  var gagnes = liste.filter(function (m) { return m.statut === 'gagné'; }), perdus = liste.filter(function (m) { return m.statut === 'perdu'; });
  var codes = {};
  gagnes.forEach(function (m) { codes[m.code] = true; });
  var facture = Db_lire(TABLES.FACTURES).filter(function (f) {
    return String(f.id_affaire) === String(idAffaire) && codes[Planning_codeTranche_(f.tranche)] && f.qonto_statut !== 'annulée';
  }).reduce(function (s, f) { return s + montant_(f.montant); }, 0);
  return {
    consultations: liste.length, enCours: liste.filter(function (m) { return m.statut === 'à remettre' || m.statut === 'remis'; }).length,
    gagnes: gagnes.length, juges: gagnes.length + perdus.length,
    taux: gagnes.length + perdus.length ? gagnes.length / (gagnes.length + perdus.length) : null,
    montantGagne: arrondi_(gagnes.reduce(function (s, m) { return s + (m.montant_notifie || m.montant_offre); }, 0)),
    facture: arrondi_(facture)
  };
}

function AC_msValider_(idAffaire, champs, idExclu) {
  var a = Affaires_get_(idAffaire);
  if (!AC_estMS_(a)) throw new Error('Cette affaire n\'est pas un accord-cadre à marchés subséquents (Appel d\'offres › Offre › Type de marché).');
  var numero = String(champs.numero || '').trim() || AC_prochainNumeroMS_(idAffaire);
  var code = Planning_codeTranche_(numero);
  if (AC_subsequents(idAffaire).some(function (m) { return m.code === code && m.id !== idExclu; })) throw new Error('Le marché subséquent « ' + numero + ' » existe déjà.');
  if (!String(champs.objet || '').trim()) throw new Error('Objet du marché subséquent obligatoire.');
  var dateOuVide = function (v, lib) {
    if (!String(v || '').trim()) return '';
    var d = date_(v); if (!d) throw new Error(lib + ' : date attendue.');
    return d;
  };
  var statut = String(champs.statut || 'à remettre');
  if (MS_STATUTS.indexOf(statut) < 0) throw new Error('État inconnu : ' + statut);
  var offre = String(champs.montant_offre === undefined ? '' : champs.montant_offre).trim() ? arrondi_(AC_nombre_(champs.montant_offre, 'Montant de l\'offre')) : '';
  var notifie = String(champs.montant_notifie === undefined ? '' : champs.montant_notifie).trim() ? arrondi_(AC_nombre_(champs.montant_notifie, 'Montant notifié')) : '';
  if (statut === 'gagné' && !(notifie > 0) && !(offre > 0)) throw new Error('Marché subséquent gagné : indiquez le montant notifié (ou celui de l\'offre).');
  var heure = String(champs.heure_limite || '').trim();
  if (heure) heure = Affaires_heure_(heure);
  return {
    id_affaire: a.id, numero: numero.slice(0, 12), objet: String(champs.objet).trim().slice(0, 250),
    date_reception: dateOuVide(champs.date_reception, 'Date de réception') || aujourdhui_(),
    date_limite: dateOuVide(champs.date_limite, 'Date limite de remise'), heure_limite: heure, pieces: String(champs.pieces || '').trim().slice(0, 400),
    montant_offre: offre, statut: statut,
    date_notification: dateOuVide(champs.date_notification, 'Date de notification') || (statut === 'gagné' ? aujourdhui_() : ''),
    montant_notifie: notifie, date_fin: dateOuVide(champs.date_fin, 'Fin d\'exécution'),
    rang: String(champs.rang || '').trim() ? Math.max(1, Math.floor(AC_nombre_(champs.rang, 'Rang'))) : '',
    prix_retenu: String(champs.prix_retenu || '').trim() ? arrondi_(AC_nombre_(champs.prix_retenu, 'Prix du titulaire retenu')) : '',
    commentaire: String(champs.commentaire || '').trim().slice(0, 400)
  };
}

function AC_msAjouter(idAffaire, champs) {
  var m = Db_inserer(TABLES.SUBSEQUENTS, AC_msValider_(idAffaire, champs || {}, ''));
  // Dossier Drive du subséquent (04 Offre / MS-05 — Objet) : une erreur Drive ne bloque pas la saisie
  try {
    var url = Drive_dossierSubsequent_(idAffaire, m.numero, m.objet);
    if (url) m = Db_maj(TABLES.SUBSEQUENTS, m.id, { lien_dossier: url });
  } catch (e) {
    console.error('Dossier Drive ' + m.numero + ' : ' + e.message);
    Affaires_ajouterNote(idAffaire, 'Dossier Drive du marché subséquent ' + m.numero + ' non créé : ' + e.message);
  }
  var dl = date_(m.date_limite);
  Affaires_ajouterNote(idAffaire, 'Marché subséquent ' + m.numero + ' reçu : ' + m.objet + (dl ? ' — remise le ' + Utilities.formatDate(dl, APP.FUSEAU, 'dd/MM/yyyy') + (m.heure_limite ? ' avant ' + m.heure_limite : '') : ''));
  return m;
}

function AC_msMaj(idAffaire, idMs, champs) {
  var actuel = AC_subsequents(idAffaire).filter(function (m) { return m.id === String(idMs); })[0];
  if (!actuel) throw new Error('Marché subséquent introuvable.');
  var fusion = Object.assign({}, actuel, champs || {});
  ['montant_offre', 'montant_notifie', 'prix_retenu'].forEach(function (k) { if (fusion[k] === 0) fusion[k] = ''; });
  if (fusion.rang === null) fusion.rang = '';
  var v = AC_msValider_(idAffaire, fusion, String(idMs));
  v.lien_dossier = actuel.lien_dossier;
  var m = Db_maj(TABLES.SUBSEQUENTS, idMs, v);
  if (champs && champs.statut && champs.statut !== actuel.statut) {
    var lib = { 'remis': 'offre remise' + (v.montant_offre ? ' (' + Courriers_euros_(v.montant_offre) + ' HT)' : ''),
      'gagné': 'gagné — ' + Courriers_euros_(v.montant_notifie || v.montant_offre) + ' HT : tranche ' + v.numero + ' au planning',
      'perdu': 'perdu' + (v.rang ? ' (rang ' + v.rang + ')' : '') + (v.prix_retenu ? ', titulaire retenu à ' + Courriers_euros_(v.prix_retenu) : ''),
      'sans suite': 'sans suite', 'à remettre': 'offre à remettre' }[champs.statut];
    Affaires_ajouterNote(idAffaire, 'Marché subséquent ' + v.numero + ' : ' + lib);
  }
  return m;
}

/** Supprime un subséquent tant qu'il n'est pas facturé. */
function AC_msSupprimer(idAffaire, idMs) {
  var m = AC_subsequents(idAffaire).filter(function (x) { return x.id === String(idMs); })[0];
  if (!m) throw new Error('Marché subséquent introuvable.');
  var facture = Db_lire(TABLES.FACTURES).some(function (f) { return String(f.id_affaire) === String(idAffaire) && Planning_codeTranche_(f.tranche) === m.code && f.qonto_statut !== 'annulée'; });
  if (facture) throw new Error('Le marché subséquent ' + m.numero + ' est déjà facturé : il ne peut plus être supprimé.');
  Db_supprimerSi(TABLES.SUBSEQUENTS, function (x) { return String(x.id) === String(idMs); });
  Affaires_ajouterNote(idAffaire, 'Marché subséquent ' + m.numero + ' supprimé');
  return true;
}

/** Chance de gain d'un subséquent remis : taux sur cet accord-cadre dès 3 résultats, sinon chance de gain générale. */
function AC_chanceMS_(stats, quand) {
  if (stats.juges >= 3 && stats.taux !== null) return stats.taux;
  return Previsionnel_chance_(quand).taux;
}

// ——— BPU ———

function AC_bpu(idAffaire) {
  return Db_lire(TABLES.BPU)
    .filter(function (l) { return String(l.id_affaire) === String(idAffaire); })
    .sort(function (x, y) { return (Number(x.ordre) || 0) - (Number(y.ordre) || 0); })
    .map(function (l, i) {
      var pu = montant_(l.prix_unitaire), q = Number(String(l.quantite_dqe === '' ? 0 : l.quantite_dqe).replace(',', '.')) || 0;
      return { id: String(l.id), n: i + 1, numero: String(l.numero === '' || l.numero === undefined || l.numero === null ? i + 1 : l.numero),
        designation: String(l.designation || ''), unite: String(l.unite || ''),
        prix_unitaire: arrondi_(pu), quantite_dqe: q, montant: arrondi_(pu * q) };
    });
}

function AC_dqe_(lignes) {
  return arrondi_(lignes.reduce(function (s, l) { return s + l.montant; }, 0));
}

function AC_nombre_(v, libelle) {
  var t = String(v === undefined || v === null ? '' : v).replace(/[\s  €]/g, '').replace(',', '.');
  if (t === '') return 0;
  var n = Number(t);
  if (!(n >= 0)) throw new Error(libelle + ' : nombre attendu (« ' + v + ' »).');
  return n;
}

/**
 * Remplace le BPU de l'affaire par les lignes données [{ designation, unite, prix_unitaire, quantite_dqe }]
 * (lignes sans désignation ignorées). En accord-cadre, le montant de l'offre devient le montant du DQE.
 */
function AC_bpuEnregistrer(idAffaire, lignes) {
  var a = Affaires_get_(idAffaire);
  var propres = (lignes || []).map(function (l, i) {
    var d = String(l.designation || '').trim();
    if (!d) return null;
    return {
      id_affaire: idAffaire, ordre: (i + 1) * 10, numero: String(l.numero === undefined || l.numero === null ? '' : l.numero).trim().slice(0, 20) || String(i + 1),
      designation: d.slice(0, 400), unite: String(l.unite || '').trim().slice(0, 120),
      prix_unitaire: arrondi_(AC_nombre_(l.prix_unitaire, 'Prix unitaire de « ' + d + ' »')),
      quantite_dqe: AC_nombre_(l.quantite_dqe, 'Quantité de « ' + d + ' »')
    };
  }).filter(Boolean);
  Db_supprimerSi(TABLES.BPU, function (l) { return String(l.id_affaire) === String(idAffaire); });
  if (propres.length) Db_insererPlusieurs(TABLES.BPU, propres);
  var bpu = AC_bpu(idAffaire);
  if (AC_est_(a)) Db_maj(TABLES.AFFAIRES, idAffaire, { montant_ht: AC_dqe_(bpu) });
  return bpu;
}

/** N° de ligne d'un BPU d'acheteur : 1, 1.2, 1.2.3, 2-1, A, A1, A.2, II.3, art. 4… */
function AC_estNumeroBpu_(x) {
  var t = String(x || '').trim().replace(/^(art(icle)?\.?|n°|poste)\s*/i, '');
  return t.length > 0 && t.length <= 12 && /^([A-Z]{1,3}|\d+)([.\-\/ ]?(\d+|[A-Z]))*\.?$/i.test(t) && /\d|^[A-Z]{1,3}\.?$/i.test(t);
}

/**
 * Lit un BPU collé depuis Excel ou Google Sheets (colonnes séparées par des tabulations, ou « ; ») :
 * [n° de l'acheteur], désignation, [unité], [prix unitaire], [quantité], [montant…]. Le n° de l'acheteur
 * (1.1, A2…) est conservé. Le BPU du DCE est le plus souvent vierge de prix : une ligne sans prix est
 * gardée (prix à compléter) dès qu'elle a une unité ou une quantité. Ignorées : ligne d'en-tête,
 * titres de chapitre (n° et intitulé seuls), lignes vides.
 */
/**
 * Découpe un texte copié d'un tableur en lignes de cellules. Une cellule contenant un retour à la ligne
 * est copiée entre guillemets (« "Étude de\nfaisabilité" », guillemets internes doublés) : elle reste
 * UNE cellule (ses retours à la ligne deviennent des espaces). Séparateur : tabulation, sinon « ; ».
 */
function AC_cellules_(texte) {
  texte = String(texte || '').replace(/\r\n?/g, '\n');
  var sep = texte.indexOf('\t') >= 0 ? '\t' : ';';
  var lignes = [], ligne = [], cel = '', guillemets = false, debutCel = true;
  for (var i = 0; i < texte.length; i++) {
    var ch = texte.charAt(i);
    if (guillemets) {
      if (ch === '"') {
        if (texte.charAt(i + 1) === '"') { cel += '"'; i++; } else guillemets = false;
      } else cel += ch === '\n' ? ' ' : ch;
      continue;
    }
    if (ch === '"' && debutCel) { guillemets = true; debutCel = false; continue; }
    if (ch === sep) { ligne.push(cel); cel = ''; debutCel = true; continue; }
    if (ch === '\n') { ligne.push(cel); lignes.push(ligne); ligne = []; cel = ''; debutCel = true; continue; }
    cel += ch; debutCel = false;
  }
  if (cel !== '' || ligne.length) { ligne.push(cel); lignes.push(ligne); }
  return lignes.map(function (l) { return l.map(function (x) { return x.replace(/\s+/g, ' ').trim(); }); });
}

function AC_bpuLireTexte_(texte) {
  var parEntete = AC_bpuDepuisTableau_([{ nom: 'collage', lignes: AC_cellules_(texte) }]);
  if (parEntete.length) return parEntete;
  var out = [];
  var nb = function (x) {
    var t = String(x || '').replace(/[\s  €]/g, '').replace(/HT$/i, '');
    if (/^\d{1,3}(\.\d{3})+,\d+$/.test(t)) t = t.replace(/\./g, ''); // 1.234,56
    t = t.replace(',', '.');
    return t !== '' && !isNaN(Number(t)) ? Number(t) : null;
  };
  AC_cellules_(texte).forEach(function (c) {
    if (!c.join('').trim()) return;
    while (c.length && c[0] === '') c.shift(); // colonne vide en tête (cellules fusionnées)
    var numero = '';
    // N° de l'acheteur en tête (1.1, A2…) suivi d'une désignation en texte
    if (c.length >= 2 && AC_estNumeroBpu_(c[0]) && c[1] && nb(c[1]) === null) {
      numero = c.shift().replace(/^(art(icle)?\.?|n°|poste)\s*/i, '');
    }
    var designation = c[0] || '';
    if (!designation || nb(designation) !== null) return;
    if (/^(n°|num[ée]ro|d[ée]signation.*|libell[ée].*|intitul[ée].*|prestations?|nature des prestations|description)$/i.test(designation)) return; // en-tête
    var reste = c.slice(1);
    var unite = '';
    if (reste.length && reste[0] && nb(reste[0]) === null) unite = reste.shift();
    if (/^unit[ée]s?$/i.test(unite)) return; // en-tête
    var pu = reste.length ? nb(reste[0]) : null;
    var q = reste.length > 1 ? nb(reste[1]) : null;
    if (pu === null && !unite && q === null) return; // titre de chapitre, total : ni unité, ni prix, ni quantité
    out.push({ numero: numero, designation: designation, unite: unite, prix_unitaire: pu === null ? 0 : pu, quantite_dqe: q === null ? 0 : q, sansPrix: pu === null });
  });
  return out;
}

/**
 * Lecture d'un BPU sous forme de tableau (fichier Excel lu par le navigateur, ou texte collé avec sa ligne
 * d'en-tête) : les colonnes sont reconnues d'après leur titre, quel que soit leur ordre.
 *   n° (« N° prix », « Réf. », « Code »…), désignation, unité, précision (« Tranche quantitative »,
 *   « Observations »… ajoutée à la désignation), prix unitaire, quantité (DQE) ; « Montant », « Total » ignorés.
 * Cellules fusionnées sur plusieurs lignes (une désignation pour 2A.1 à 2A.3) : le navigateur recopie la valeur
 * vers le bas ; à défaut, une ligne avec n° et prix mais sans désignation reprend celle de la ligne au-dessus.
 * Titres de chapitre (ni unité, ni précision, ni prix, ni quantité) et lignes de total ignorés.
 * Une 2e feuille « DQE » (n° + quantité) complète les quantités d'après le n°.
 * feuilles : [{ nom, lignes: [[cellule…]…] }]. Renvoie les lignes du BPU, ou [] si aucun en-tête reconnu.
 */
var AC_ENTETES = {
  numero: /^(n\s*°|n°\s*(de\s*)?(prix|ligne|poste|article)|num[ée]ro|r[ée]f(\.|[ée]rence)?|code|art(\.|icle)?|poste|item|rep[eè]re)\b|^n°/i,
  designation: /d[ée]signation|libell[ée]|intitul[ée]|nature\s+des\s+prestations|description|prestations?\b/i,
  unite: /^unit[ée]s?(?![a-z])|unit[ée]\s+de\s+(mesure|compte|base)/i,
  precision: /tranche\s+quantitative|pr[ée]cision|observations?|seuil|conditions?|d[ée]tail|commentaire|remarques?/i,
  prix: /prix|p\.\s*u\.?|\bpu\b|tarif/i,
  quantite: /quantit|(^|[^a-z])qt[ée]?s?(?![a-z])|nombre|(^|[^a-z])nb(?![a-z])|dqe/i,
  montant: /montant|total/i
};

function AC_colonnes_(ligne) {
  var col = {};
  ligne.forEach(function (v, j) {
    var t = String(v === null || v === undefined ? '' : v).replace(/\s+/g, ' ').trim();
    if (!t || t.length > 60) return;
    var trouver = function (k) { if (col[k] === undefined && AC_ENTETES[k].test(t)) { col[k] = j; return true; } return false; };
    // « N° prix », « N° de poste », « Réf. », « Code » : n° de ligne (avant « prix »)
    if (col.numero === undefined && /^(n\s*°|num[ée]ro|r[ée]f|code|art(\.|icle)|poste|item|rep[eè]re)/i.test(t)) { col.numero = j; return; }
    if (AC_ENTETES.montant.test(t) && !/unitaire/i.test(t)) { if (col.montant === undefined) col.montant = j; return; }
    if (AC_ENTETES.prix.test(t) && !/total/i.test(t)) { if (col.prix === undefined || /unitaire/i.test(t)) col.prix = j; return; }
    if (/tranche\s+quantitative/i.test(t) && trouver('precision')) return; // précision, pas une quantité
    if (trouver('quantite')) return;
    if (trouver('unite')) return;
    if (trouver('designation')) return;
    if (trouver('precision')) return;
    trouver('numero');
  });
  return col.designation !== undefined && (col.prix !== undefined || col.quantite !== undefined || col.unite !== undefined) ? col : null;
}

function AC_texteCel_(v) { return String(v === null || v === undefined ? '' : v).replace(/\s+/g, ' ').trim(); }

function AC_nombreCel_(v) {
  if (typeof v === 'number') return v;
  var t = String(v || '').replace(/[\s\u00a0\u202f€]/g, '').replace(/HT$/i, '');
  if (/^\d{1,3}(\.\d{3})+,\d+$/.test(t)) t = t.replace(/\./g, '');
  t = t.replace(',', '.');
  return t !== '' && !isNaN(Number(t)) ? Number(t) : null;
}

function AC_bpuDepuisTableau_(feuilles) {
  var analyse = (feuilles || []).map(function (fl) {
    var lignes = fl.lignes || [];
    for (var i = 0; i < Math.min(lignes.length, 40); i++) {
      var col = AC_colonnes_(lignes[i] || []);
      if (col) return { nom: fl.nom, lignes: lignes, entete: i, col: col };
    }
    return null;
  }).filter(Boolean);
  if (!analyse.length) return [];
  // Feuille du BPU : celle qui a une colonne prix (à défaut la première reconnue) ; DQE : une autre avec quantités
  var bpuF = analyse.filter(function (a) { return a.col.prix !== undefined; })[0] || analyse[0];
  var dqeF = analyse.filter(function (a) { return a !== bpuF && a.col.quantite !== undefined && a.col.numero !== undefined; })[0] || null;
  var c = bpuF.col, out = [], dernier = null;
  bpuF.lignes.slice(bpuF.entete + 1).forEach(function (l) {
    l = l || [];
    var g = function (k) { return c[k] === undefined ? '' : AC_texteCel_(l[c[k]]); };
    var numero = g('numero'), designation = g('designation'), unite = g('unite'), precision = g('precision');
    var pu = c.prix === undefined ? null : AC_nombreCel_(l[c.prix]);
    var q = c.quantite === undefined ? null : AC_nombreCel_(l[c.quantite]);
    if (/^(sous[-\s]?)?total|^montant|^tva\b|^ttc\b/i.test(designation) || /^total/i.test(numero)) return;
    if (!designation && !numero) return;
    if (!designation && numero && dernier && (pu !== null || precision || unite)) {
      designation = dernier.designation; // cellule fusionnée non recopiée
      if (!unite) unite = dernier.unite;
    }
    if (!designation) return;
    if (!unite && !precision && pu === null && q === null) { return; } // titre de chapitre
    dernier = { designation: designation, unite: unite };
    out.push({ numero: numero.replace(/^(art(icle)?\.?|n°|poste)\s*/i, ''), designation: designation + (precision ? ' — ' + precision : ''),
      unite: unite, prix_unitaire: pu === null ? 0 : pu, quantite_dqe: q === null ? 0 : q, sansPrix: pu === null });
  });
  if (dqeF && out.length) {
    var parNumero = {};
    dqeF.lignes.slice(dqeF.entete + 1).forEach(function (l) {
      var n = AC_texteCel_((l || [])[dqeF.col.numero]), q = AC_nombreCel_((l || [])[dqeF.col.quantite]);
      if (n && q !== null) parNumero[n] = q;
    });
    out.forEach(function (x) { if (!x.quantite_dqe && parNumero[x.numero] !== undefined) x.quantite_dqe = parNumero[x.numero]; });
  }
  return out;
}

var AC_TYPES_TABLEUR = {
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
  'application/vnd.ms-excel': 'xls',
  'application/vnd.ms-excel.sheet.macroEnabled.12': 'xlsm',
  'application/vnd.oasis.opendocument.spreadsheet': 'ods',
  'text/csv': 'csv',
  'application/vnd.google-apps.spreadsheet': 'Google Sheets'
};

/**
 * Tableurs du dossier Drive de l'affaire (dossier et sous-dossiers d'étape, hors dossiers « Archives »),
 * lus directement dans Drive (et non dans la copie synchronisée de l'ordinateur) : les plus récents d'abord,
 * ceux dont le nom contient « BPU » en tête. [{ id, nom, dossier, date, type }]
 */
function AC_tableursDrive(idAffaire, avecFichier) {
  var a = Affaires_get_(idAffaire);
  var dossier = Drive_dossierAffaire_(a);
  if (!dossier) return [];
  var out = [];
  var voir = function (d, chemin) {
    var it = d.getFiles();
    while (it.hasNext()) {
      var f = it.next(), type = AC_TYPES_TABLEUR[f.getMimeType()] || (/\.(xlsx|xls|xlsm|ods|csv)$/i.test(f.getName()) ? f.getName().split('.').pop().toLowerCase() : '');
      if (!type) continue;
      out.push({ id: f.getId(), nom: f.getName(), dossier: chemin, type: type, quand: f.getLastUpdated(), fichier: avecFichier ? f : undefined,
        date: Utilities.formatDate(f.getLastUpdated(), APP.FUSEAU, 'dd/MM/yyyy HH:mm') });
    }
    var sd = d.getFolders();
    while (sd.hasNext()) {
      var s = sd.next();
      if (/^archives?$/i.test(String(s.getName()).trim())) continue; // anciens indices : jamais proposés
      if (chemin.split('/').length < 3) voir(s, chemin ? chemin + '/' + s.getName() : s.getName());
    }
  };
  voir(dossier, '');
  out.sort(function (x, y) { return (/bpu/i.test(y.nom) ? 1 : 0) - (/bpu/i.test(x.nom) ? 1 : 0) || y.quand - x.quand; });
  return out.slice(0, 60).map(function (x) { delete x.quand; if (!avecFichier) delete x.fichier; return x; });
}

/** Contenu d'un tableur du dossier de l'affaire, en base64 (.xlsx pour un Google Sheets) : { nom, base64 }. */
function AC_tableurContenu(idAffaire, idFichier) {
  var liste = AC_tableursDrive(idAffaire, true);
  var x = liste.filter(function (f) { return f.id === String(idFichier); })[0];
  if (!x) throw new Error('Fichier introuvable dans le dossier Drive de l\'affaire.');
  var octets;
  if (x.type === 'Google Sheets') {
    var rep = UrlFetchApp.fetch('https://docs.google.com/spreadsheets/d/' + x.id + '/export?format=xlsx', {
      headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true
    });
    if (rep.getResponseCode() !== 200) throw new Error('Lecture du Google Sheets refusée par Google (HTTP ' + rep.getResponseCode() + ').');
    octets = rep.getBlob().getBytes();
  } else {
    octets = x.fichier.getBlob().getBytes();
  }
  if (octets.length > 15 * 1048576) throw new Error('Fichier trop lourd (plus de 15 Mo).');
  return { nom: x.nom, base64: Utilities.base64Encode(octets) };
}

/** Supprime tout le BPU de l'affaire (erreur d'import) ; en accord-cadre, le montant de l'offre revient à 0. */
function AC_bpuSupprimer(idAffaire) {
  var n = AC_bpu(idAffaire).length;
  AC_bpuEnregistrer(idAffaire, []);
  if (n) Affaires_ajouterNote(idAffaire, 'BPU supprimé (' + n + ' ligne' + (n > 1 ? 's' : '') + ')');
  return n;
}

/** Import d'un fichier Excel lu par le navigateur : remplace le BPU (ou ajoute, ajouter = true). */
function AC_bpuImporterTableau(idAffaire, feuilles, ajouter, nomFichier) {
  var nouvelles = AC_bpuDepuisTableau_(feuilles);
  if (!nouvelles.length) throw new Error('BPU non reconnu dans ce fichier : il faut une ligne d\'en-tête avec au moins « Désignation » et « Prix unitaire » (ou « Unité », « Quantité »).');
  var bpu = AC_bpuEnregistrer(idAffaire, (ajouter ? AC_bpu(idAffaire) : []).concat(nouvelles));
  Affaires_ajouterNote(idAffaire, 'BPU importé' + (nomFichier ? ' depuis ' + String(nomFichier).slice(0, 120) : '') + ' : ' + nouvelles.length + ' lignes');
  return { ajoutees: nouvelles.length, sansPrix: nouvelles.filter(function (l) { return l.sansPrix; }).length, bpu: bpu };
}

/**
 * Lignes collées depuis un tableur : elles REMPLACENT le BPU (par défaut), ou s'ajoutent à la suite
 * (ajouter = true). Renvoie { ajoutees, sansPrix, bpu }.
 */
function AC_bpuColler(idAffaire, texte, ajouter) {
  var nouvelles = AC_bpuLireTexte_(texte);
  if (!nouvelles.length) throw new Error('Aucune ligne reconnue : sélectionnez dans le tableur les colonnes n°, désignation, unité, prix et quantité (lignes de prestations, pas seulement les titres), copiez, puis collez.');
  var bpu = AC_bpuEnregistrer(idAffaire, (ajouter ? AC_bpu(idAffaire) : []).concat(nouvelles));
  return { ajoutees: nouvelles.length, sansPrix: nouvelles.filter(function (l) { return l.sansPrix; }).length, bpu: bpu };
}

/**
 * Fichier BPU déposé par le skill dans le dossier Drive de l'affaire (04 Offre, ou tout sous-dossier) :
 * « BPU-KI-AAAA-NNN.tsv » (ou .txt), colonnes n°, désignation, unité, prix unitaire HT, quantité.
 * Renvoie le plus récent { id, nom, date } ou null.
 */
function AC_fichierSkill_(a, avecFichier) {
  try {
    var dossier = Drive_dossierAffaire_(a);
    if (!dossier) return null;
    var trouve = null;
    var voir = function (d) {
      var it = d.getFiles();
      while (it.hasNext()) {
        var f = it.next(), nom = String(f.getName());
        if (!/^BPU.*\.(tsv|txt)$/i.test(nom)) continue;
        if (!trouve || f.getDateCreated() > trouve.f.getDateCreated()) trouve = { f: f, nom: nom };
      }
    };
    voir(dossier);
    var it = dossier.getFolders();
    while (it.hasNext()) voir(it.next());
    if (!trouve) return null;
    var info = { id: trouve.f.getId(), nom: trouve.nom, date: Utilities.formatDate(trouve.f.getDateCreated(), APP.FUSEAU, 'dd/MM/yyyy HH:mm') };
    if (avecFichier) info.fichier = trouve.f;
    return info;
  } catch (e) { return null; }
}

/** Remplace le BPU de l'affaire par celui du fichier déposé par le skill. Renvoie { lignes, fichier, bpu }. */
function AC_bpuImporterSkill(idAffaire) {
  var a = Affaires_get_(idAffaire);
  var fichier = AC_fichierSkill_(a, true);
  if (!fichier) throw new Error('Aucun fichier « BPU-' + a.id + '.tsv » dans le dossier Drive de l\'affaire (le skill le dépose dans 04 Offre).');
  var lignes = AC_bpuLireTexte_(fichier.fichier.getBlob().getDataAsString('UTF-8'));
  if (!lignes.length) throw new Error('Le fichier ' + fichier.nom + ' ne contient aucune ligne de prix lisible.');
  var bpu = AC_bpuEnregistrer(idAffaire, lignes);
  Affaires_ajouterNote(idAffaire, 'BPU importé depuis ' + fichier.nom + ' (' + lignes.length + ' lignes, DQE ' + Courriers_euros_(AC_dqe_(bpu)) + ' HT)');
  return { lignes: lignes.length, fichier: fichier, bpu: bpu };
}

// ——— Périodes ———

function AC_ajouterMois_(d, n) {
  var r = new Date(d.getFullYear(), d.getMonth() + n, d.getDate());
  r.setHours(0, 0, 0, 0);
  return r;
}

/** Périodes de l'accord-cadre : [{ n, debut, fin }] (dates ISO), la période en cours et la fin au plus tard. */
function AC_periodes_(a, quand) {
  var auj = aujourdhui_(quand);
  var debut = date_(a.ac_debut) || date_(a.date_notification);
  var duree = Number(a.ac_duree_mois) || 12;
  var recon = Math.max(0, Math.floor(Number(a.ac_reconductions) || 0));
  if (!debut) return { periodes: [], courante: null, fin: '', duree: duree, reconductions: recon };
  debut = aujourdhui_(debut);
  var periodes = [];
  for (var i = 0; i <= recon; i++) {
    var d = AC_ajouterMois_(debut, i * duree), f = AC_ajouterMois_(debut, (i + 1) * duree);
    f.setDate(f.getDate() - 1);
    periodes.push({ n: i + 1, debut: jourIso_(d), fin: jourIso_(f) });
  }
  var courante = periodes.filter(function (p) { return jourIso_(auj) >= p.debut && jourIso_(auj) <= p.fin; })[0] || null;
  return { periodes: periodes, courante: courante, fin: periodes[periodes.length - 1].fin, duree: duree, reconductions: recon };
}

// ——— Bons de commande ———

function AC_lignesBon_(texte) {
  try { var v = JSON.parse(String(texte || '[]')); return Array.isArray(v) ? v : []; } catch (e) { return []; }
}

function AC_bons(idAffaire) {
  var a = null;
  try { a = Affaires_get_(idAffaire); } catch (e) { a = null; }
  if (a && AC_estMS_(a)) {
    // Marchés subséquents gagnés = « bons » : même planning, même facturation, même rattachement Qonto
    return AC_subsequents(idAffaire).filter(function (m) { return m.statut === 'gagné'; }).reverse().map(function (m) {
      return { id: m.id, numero: m.numero, code: m.code, date: m.date_notification || m.date_limite || m.date_reception, date_delai: m.date_fin,
        objet: m.objet, montant: m.montant_notifie || m.montant_offre, lignes: [], commentaire: m.commentaire, ms: true };
    });
  }
  return Db_lire(TABLES.BONS_COMMANDE)
    .filter(function (b) { return String(b.id_affaire) === String(idAffaire); })
    .map(function (b) {
      return { id: String(b.id), numero: String(b.numero || ''), code: Planning_codeTranche_(b.numero),
        date: date_(b.date) ? jourIso_(date_(b.date)) : '', date_delai: date_(b.date_delai) ? jourIso_(date_(b.date_delai)) : '',
        objet: String(b.objet || ''), montant: arrondi_(montant_(b.montant)), lignes: AC_lignesBon_(b.lignes), commentaire: String(b.commentaire || '') };
    })
    .sort(function (x, y) { return (x.date || '9') < (y.date || '9') ? -1 : (x.date || '9') > (y.date || '9') ? 1 : x.numero.localeCompare(y.numero, 'fr', { numeric: true }); });
}

/** Prochain n° proposé : BC-01, BC-02… */
function AC_prochainNumero_(idAffaire) {
  var n = AC_bons(idAffaire).length + 1;
  return 'BC-' + (n < 10 ? '0' : '') + n;
}

/**
 * Champs d'un bon : numero, date, date_delai, objet, quantites { idBpu: quantité } (prix du BPU),
 * ou montant saisi si le bon ne reprend pas le BPU. Montant = Σ quantité × prix unitaire.
 */
function AC_bonValider_(idAffaire, champs, idExclu) {
  var a = Affaires_get_(idAffaire);
  var numero = String(champs.numero || '').trim() || AC_prochainNumero_(idAffaire);
  var code = Planning_codeTranche_(numero);
  if (AC_bons(idAffaire).some(function (b) { return b.code === code && b.id !== idExclu; })) throw new Error('Le bon de commande « ' + numero + ' » existe déjà.');
  var bpu = AC_bpu(idAffaire);
  var lignes = [];
  var q = champs.quantites || {};
  bpu.forEach(function (l) {
    var n = AC_nombre_(q[l.id], 'Quantité de « ' + l.designation + ' »');
    if (n > 0) lignes.push({ numero: l.numero, designation: l.designation, unite: l.unite, prix_unitaire: l.prix_unitaire, quantite: n, montant: arrondi_(n * l.prix_unitaire) });
  });
  var montant = lignes.length ? AC_dqe_(lignes) : arrondi_(AC_nombre_(champs.montant, 'Montant du bon'));
  if (!(montant > 0)) throw new Error('Indiquez des quantités du BPU, ou le montant du bon de commande.');
  var d = date_(champs.date) || aujourdhui_();
  var delai = String(champs.date_delai || '').trim() ? date_(champs.date_delai) : '';
  if (String(champs.date_delai || '').trim() && !delai) throw new Error('Délai d\'exécution : date attendue.');
  return {
    id_affaire: a.id, numero: numero.slice(0, 12), date: d, date_delai: delai || '', objet: String(champs.objet || '').trim().slice(0, 200),
    montant: montant, lignes: JSON.stringify(lignes), commentaire: String(champs.commentaire || '').trim()
  };
}

function AC_bonAjouter(idAffaire, champs) {
  var b = Db_inserer(TABLES.BONS_COMMANDE, AC_bonValider_(idAffaire, champs || {}, ''));
  var s = AC_synthese(idAffaire);
  Affaires_ajouterNote(idAffaire, 'Bon de commande ' + b.numero + ' du ' + Utilities.formatDate(date_(b.date), APP.FUSEAU, 'dd/MM/yyyy') + ' : ' + Courriers_euros_(montant_(b.montant)) + ' HT' + (b.objet ? ' — ' + b.objet : '') +
    (s.depasse ? ' (maximum de la période dépassé)' : ''));
  return b;
}

function AC_bonMaj(idAffaire, idBon, champs) {
  var b = Db_trouver(TABLES.BONS_COMMANDE, idBon);
  if (!b || String(b.id_affaire) !== String(idAffaire)) throw new Error('Bon de commande introuvable.');
  var actuel = AC_bons(idAffaire).filter(function (x) { return x.id === String(idBon); })[0];
  var fusion = Object.assign({ numero: actuel.numero, date: actuel.date, date_delai: actuel.date_delai, objet: actuel.objet, montant: actuel.montant, commentaire: actuel.commentaire }, champs || {});
  if (!champs || !champs.quantites) {
    // Sans nouvelles quantités : lignes et montant conservés (sauf montant saisi)
    var v = AC_bonValider_(idAffaire, Object.assign({}, fusion, { quantites: {}, montant: 'montant' in (champs || {}) ? champs.montant : actuel.montant }), String(idBon));
    if (!('montant' in (champs || {}))) { v.lignes = JSON.stringify(actuel.lignes); v.montant = actuel.montant; }
    return Db_maj(TABLES.BONS_COMMANDE, idBon, v);
  }
  return Db_maj(TABLES.BONS_COMMANDE, idBon, AC_bonValider_(idAffaire, fusion, String(idBon)));
}

/** Supprime un bon tant qu'il n'est pas facturé. */
function AC_bonSupprimer(idAffaire, idBon) {
  var b = AC_bons(idAffaire).filter(function (x) { return x.id === String(idBon); })[0];
  if (!b) throw new Error('Bon de commande introuvable.');
  var facture = Db_lire(TABLES.FACTURES).some(function (f) { return String(f.id_affaire) === String(idAffaire) && Planning_codeTranche_(f.tranche) === b.code && f.qonto_statut !== 'annulée'; });
  if (facture) throw new Error('Le bon ' + b.numero + ' est déjà facturé : il ne peut plus être supprimé.');
  Db_supprimerSi(TABLES.BONS_COMMANDE, function (x) { return String(x.id) === String(idBon); });
  Affaires_ajouterNote(idAffaire, 'Bon de commande ' + b.numero + ' supprimé');
  return true;
}

/**
 * Synthèse de l'accord-cadre : périodes, bons, commandé (période en cours et total), minimum / maximum,
 * DQE de l'offre. null si l'affaire n'est pas un accord-cadre.
 */
function AC_synthese(idAffaire, quand) {
  var a = Affaires_get_(idAffaire);
  if (!AC_est_(a)) return null;
  var per = AC_periodes_(a, quand);
  var bons = AC_bons(idAffaire);
  var dans = function (b, p) { return p && b.date >= p.debut && b.date <= p.fin; };
  // Période de référence : en cours ; avant le début, la 1re ; après la fin, la dernière
  var cour = per.courante || (per.periodes.length ? (jourIso_(aujourdhui_(quand)) < per.periodes[0].debut ? per.periodes[0] : per.periodes[per.periodes.length - 1]) : null);
  var commandePeriode = arrondi_(bons.filter(function (b) { return dans(b, cour); }).reduce(function (s, b) { return s + b.montant; }, 0));
  var commandeTotal = arrondi_(bons.reduce(function (s, b) { return s + b.montant; }, 0));
  var maximum = montant_(a.ac_maximum), minimum = montant_(a.ac_minimum);
  var bpu = AC_bpu(idAffaire);
  var periodes = per.periodes.map(function (p) {
    var c = arrondi_(bons.filter(function (b) { return dans(b, p); }).reduce(function (s, b) { return s + b.montant; }, 0));
    return Object.assign({}, p, { commande: c, courante: !!(per.courante && per.courante.n === p.n), depasse: !!(maximum && c > maximum + 0.005) });
  });
  return {
    periodes: periodes, reference: cour,
    courante: cour, fin: per.fin, duree: per.duree, reconductions: per.reconductions,
    minimum: minimum || 0, maximum: maximum || 0, dqe: AC_dqe_(bpu), bpu: bpu, bons: bons,
    commandePeriode: commandePeriode, commandeTotal: commandeTotal,
    depasse: periodes.some(function (p) { return p.depasse; }) || !!(maximum && !per.periodes.length && commandeTotal > maximum + 0.005),
    minimumAtteint: !minimum || commandePeriode + 0.005 >= minimum,
    prochainNumero: AC_estMS_(a) ? AC_prochainNumeroMS_(idAffaire) : AC_prochainNumero_(idAffaire),
    subsequents: AC_estMS_(a) ? (function () { var l = AC_subsequents(idAffaire); return { liste: l, stats: AC_statsMS_(l, idAffaire) }; })() : null
  };
}

/**
 * Part estimée des commandes (0 à 1) : saisie (ac_part_estimee, %) ; sinon 100 % si seul titulaire
 * ou classé 1er en cascade, à défaut 1 ÷ nombre de titulaires.
 */
function AC_part_(a) {
  var saisie = Number(a.ac_part_estimee);
  if (saisie > 0) return Math.min(saisie, 100) / 100;
  var n = Math.max(1, Math.floor(Number(a.ac_titulaires) || 1));
  if (n === 1 || /^seul/i.test(String(a.ac_attribution || ''))) return 1;
  if (/cascade/i.test(String(a.ac_attribution || '')) && Number(a.rang) === 1) return 1;
  return 1 / n;
}

/** Le DQE porte-t-il sur une seule période ? (vide ou « Toute la durée » : non) */
function AC_dqeParPeriode_(a) {
  return /p[ée]riode/i.test(String(a.ac_portee_dqe || ''));
}

/**
 * CA potentiel d'un accord-cadre (CA prévisionnel ; jamais certain) : pour chaque période restante, le DQE
 * de la période (DQE ÷ nombre de périodes s'il couvre toute la durée ; à défaut le maximum) moins ce qui est
 * déjà commandé, × la part estimée (AC_part_) ; rangé sur l'année de début de la période (année en cours pour
 * la période en cours). Avant la notification, la 1re période commence à la date limite de remise + N mois
 * (ac.delai_notification_mois). Renvoie { annee: montant }.
 */
function AC_potentiel_(a, quand) {
  var auj = aujourdhui_(quand), anCourant = auj.getFullYear();
  if (!AC_est_(a)) return {};
  if (AC_estMS_(a) && String(a.statut) === 'Gagnée' && a.id) {
    // Titulaire : seuls les subséquents remis sont du potentiel (offre × chance de gain), sur l'année de la remise
    var liste = AC_subsequents(a.id), chance = AC_chanceMS_(AC_statsMS_(liste, a.id), auj), pot = {};
    liste.filter(function (m) { return m.statut === 'remis' && m.montant_offre > 0; }).forEach(function (m) {
      var an = Math.max(Number(String(m.date_limite || jourIso_(auj)).slice(0, 4)), anCourant);
      pot[an] = arrondi_((pot[an] || 0) + m.montant_offre * chance);
    });
    return pot;
  }
  var aEst = a;
  if (!date_(a.ac_debut) && !date_(a.date_notification)) {
    var depart = date_(a.date_limite_remise) || auj;
    aEst = Object.assign({}, a, { ac_debut: AC_ajouterMois_(aujourdhui_(depart), Params_nombre('ac.delai_notification_mois', 3)) });
  }
  var per = AC_periodes_(aEst, auj);
  var bons = a.id ? AC_bons(a.id) : [];
  var dqe = (a.id ? AC_dqe_(AC_bpu(a.id)) : 0) || montant_(a.montant_ht);
  var maximum = montant_(a.ac_maximum);
  var nb = per.periodes.length || 1;
  var reference = (dqe ? (AC_dqeParPeriode_(a) ? dqe : dqe / nb) : 0) || maximum;
  if (!(reference > 0)) return {};
  var part = AC_part_(a);
  var out = {};
  per.periodes.forEach(function (p) {
    if (p.fin < jourIso_(auj)) return;
    var commande = bons.filter(function (b) { return b.date >= p.debut && b.date <= p.fin; }).reduce(function (s, b) { return s + b.montant; }, 0);
    var reste = Math.max(reference - commande, 0);
    if (maximum) reste = Math.min(reste, Math.max(maximum - commande, 0));
    reste = reste * part;
    if (reste <= 0.005) return;
    var an = Math.max(Number(p.debut.slice(0, 4)), anCourant);
    out[an] = arrondi_((out[an] || 0) + reste);
  });
  return out;
}

/** Explication du potentiel d'un accord-cadre (prévisionnel) : « DQE sur 4 périodes, part estimée 50 % (2 titulaires, cascade) ». */
function AC_libellePotentiel_(a) {
  var n = Math.max(1, Math.floor(Number(a.ac_titulaires) || 1));
  var nbPer = (Math.max(0, Math.floor(Number(a.ac_reconductions) || 0)) + 1);
  return 'accord-cadre : ' + (AC_dqeParPeriode_(a) ? 'DQE par période' : 'DQE réparti sur ' + nbPer + ' période' + (nbPer > 1 ? 's' : '')) +
    ', part estimée ' + Math.round(AC_part_(a) * 100) + ' %' +
    (n > 1 || a.ac_attribution ? ' (' + [n > 1 ? n + ' titulaires' : '', String(a.ac_attribution || '').toLowerCase()].filter(String).join(', ') + ')' : '') +
    (!date_(a.ac_debut) && !date_(a.date_notification) ? ', début estimé' : '');
}
