/**
 * Kartes Affaires — configuration générale et schéma du classeur (§ 9).
 *
 * Toute colonne ajoutée ici est créée au prochain lancement de installer(),
 * à la fin de l'onglet, sans toucher aux données existantes.
 */

var APP = {
  NOM: 'Kartes Affaires',
  ENTREPRISE: 'Kartes Ingénierie',
  VERSION: '1.17.0',
  CLASSEUR: 'Kartes Affaires — données',
  DOSSIER_SAUVEGARDES: 'Kartes Affaires — sauvegardes',
  ANCIEN_NOM: 'Kompa', // nom d'avant le 22/11/2026 : fichiers et dossiers renommés par la mise à jour automatique
  PROP_CLASSEUR_ID: 'CLASSEUR_ID',
  PROP_DOSSIER_SAUVEGARDES_ID: 'DOSSIER_SAUVEGARDES_ID',
  FUSEAU: 'Europe/Paris',
  // Icône de l'onglet du navigateur : icône du kit (symbole compas), servie par le dépôt GitHub public
  // (l'adresse doit se terminer par .png). Remplaçable par le paramètre app.favicon_url.
  FAVICON: 'https://raw.githubusercontent.com/7yptbmvt8d-wq/Kompa-ing-nierie/claude/amazing-cray-l4l2w9/charte/kartes-kit/logos/png/kartes-icone-192.png'
};

/** Couleurs de mise en forme du classeur (reprises des tokens de l'app). */
var THEME_CLASSEUR = {
  ENTETE_FOND: '#EEF1F4', // brume
  ENTETE_TEXTE: '#2E3A44', // ardoise
  POLICE: 'IBM Plex Sans'
};

var COLONNES_DATES = ['cree_le', 'modifie_le'];

/**
 * Tables : nom d'onglet, colonne clé, colonnes métier.
 * Les colonnes cree_le et modifie_le sont ajoutées automatiquement en fin de ligne.
 */
var TABLES = {
  AVIS: {
    onglet: 'Avis',
    cle: 'id',
    prefixe: 'AV',
    colonnes: [
      'id', 'source', 'date_parution', 'acheteur', 'type_acheteur', 'departement',
      'objet', 'cpv', 'reference_acheteur', 'montant_estime', 'date_limite',
      'lien', 'liens_autres', 'pre_score', 'zone', 'classement', 'alerte_delai',
      'statut', 'id_affaire', 'id_source', 'procedure', 'score_detail'
    ],
    nombres: ['montant_estime', 'pre_score'],
    texteBrut: ['departement', 'cpv', 'reference_acheteur', 'id_source'],
    horodatages: ['date_limite']
  },
  AFFAIRES: {
    onglet: 'Affaires',
    cle: 'id',
    prefixe: 'KI',
    colonnes: [
      // Identification
      'id', 'acheteur', 'type_acheteur', 'departement', 'objet', 'reference_acheteur',
      'procedure', 'plateforme', 'lien_avis', 'lien_dce', 'id_avis',
      // Statut courant
      'statut', 'date_statut',
      // Échéances
      'date_limite_remise', 'date_limite_questions', 'date_visite', 'validite_offre_jours',
      // Décision
      'pre_score', 'score_final', 'decision', 'motif_decision', 'date_decision',
      // Offre
      'groupement', 'cotraitant', 'tranches', 'jours_par_tranche', 'prix_jour',
      'montant_ht', 'montant_pondere', 'jours_reponse', 'date_depot', 'repartition_ca', 'tranches_etat',
      // Résultat
      'statut_final', 'date_resultat', 'attributaire', 'prix_attributaire', 'rang',
      'motifs_rejet',
      // Enseignements
      'points_faibles', 'action_corrective', 'piece_type',
      // Exécution
      'date_notification', 'montant_notifie',
      // Accord-cadre à bons de commande (26/11/2026)
      'type_marche', 'ac_debut', 'ac_duree_mois', 'ac_reconductions', 'ac_minimum', 'ac_maximum',
      // Accord-cadre : portée du DQE, attribution, part estimée (30/11/2026)
      'ac_portee_dqe', 'ac_attribution', 'ac_titulaires', 'ac_part_estimee',
      // Heure limite de remise des offres (27/11/2026), « 12:00 »
      'heure_limite_remise',
      // Journal
      'notes'
    ],
    nombres: [
      'pre_score', 'score_final', 'validite_offre_jours', 'prix_jour', 'montant_ht',
      'montant_pondere', 'jours_reponse', 'prix_attributaire', 'rang', 'montant_notifie',
      'ac_duree_mois', 'ac_reconductions', 'ac_minimum', 'ac_maximum', 'ac_titulaires', 'ac_part_estimee'
    ],
    horodatages: ['date_statut'],
    texteBrut: ['departement', 'reference_acheteur', 'repartition_ca', 'tranches_etat', 'heure_limite_remise']
  },
  HISTORIQUE: {
    onglet: 'Historique',
    cle: 'id',
    prefixe: 'HI',
    colonnes: ['id', 'id_affaire', 'ancien_statut', 'nouveau_statut', 'date', 'commentaire'],
    horodatages: ['date']
  },
  PIECES_OFFRE: {
    onglet: 'Pièces de l\'offre',
    cle: 'id',
    prefixe: 'PO',
    colonnes: ['id', 'id_affaire', 'categorie', 'libelle', 'etat', 'ordre', 'commentaire'],
    nombres: ['ordre']
  },
  LIVRABLES: {
    onglet: 'Livrables',
    cle: 'id',
    prefixe: 'LV',
    colonnes: ['id', 'id_affaire', 'tranche', 'libelle', 'date_echeance', 'etat', 'indice', 'lien', 'ordre', 'commentaire'],
    nombres: ['ordre'],
    texteBrut: ['tranche', 'indice']
  },
  BPU: {
    onglet: 'BPU',
    cle: 'id',
    prefixe: 'BP',
    colonnes: ['id', 'id_affaire', 'ordre', 'designation', 'unite', 'prix_unitaire', 'quantite_dqe', 'numero'],
    nombres: ['ordre', 'prix_unitaire', 'quantite_dqe'],
    texteBrut: ['numero'] // « 1.10 » reste « 1.10 » (pas 1,1)
  },
  BONS_COMMANDE: {
    onglet: 'Bons de commande',
    cle: 'id',
    prefixe: 'BC',
    colonnes: ['id', 'id_affaire', 'numero', 'date', 'date_delai', 'objet', 'montant', 'lignes', 'commentaire'],
    nombres: ['montant'],
    texteBrut: ['numero', 'lignes']
  },
  CRITERES: {
    onglet: 'Critères',
    cle: 'id',
    prefixe: 'CR',
    colonnes: ['id', 'id_affaire', 'critere', 'ponderation', 'note_kompa', 'note_attributaire'],
    nombres: ['ponderation', 'note_kompa', 'note_attributaire']
  },
  FACTURES: {
    onglet: 'Factures',
    cle: 'id',
    prefixe: 'FA',
    colonnes: [
      'id', 'id_affaire', 'numero', 'date', 'montant', 'date_echeance',
      'date_encaissement', 'montant_encaisse', 'tranche', 'qonto_id', 'qonto_statut', 'lien_facture', 'mode_reglement',
      // TVA de la facture (Qonto), 0 en franchise (30/11/2026)
      'montant_tva'
    ],
    nombres: ['montant', 'montant_encaisse', 'montant_tva'],
    texteBrut: ['tranche', 'qonto_id', 'numero']
  },
  RELANCES: {
    onglet: 'Relances',
    cle: 'id',
    prefixe: 'RE',
    colonnes: ['id', 'id_affaire', 'type', 'date_prevue', 'statut', 'date_faite', 'commentaire', 'cle', 'id_facture']
  },
  ACHETEURS: {
    onglet: 'Acheteurs',
    cle: 'id',
    prefixe: 'AC',
    colonnes: [
      'id', 'nom', 'type', 'departement', 'plateforme', 'contact',
      'nb_affaires', 'resultats'
    ],
    texteBrut: ['departement']
  },
  PARAMETRES: {
    onglet: 'Paramètres',
    cle: 'cle',
    colonnes: ['cle', 'valeur', 'commentaire'],
    texteBrut: ['valeur'] // évite que Sheets convertisse « 04 » en 4
  },
  DECLARATIONS: {
    onglet: 'Déclarations',
    cle: 'id',
    colonnes: ['id', 'ca_declare', 'date_declaration', 'commentaire'],
    nombres: ['ca_declare'],
    texteBrut: ['id']
  },
  SUBSEQUENTS: {
    onglet: 'Marchés subséquents',
    cle: 'id',
    prefixe: 'MS',
    colonnes: ['id', 'id_affaire', 'numero', 'objet', 'date_reception', 'date_limite', 'heure_limite', 'pieces', 'montant_offre', 'statut',
      'date_notification', 'montant_notifie', 'date_fin', 'rang', 'prix_retenu', 'commentaire', 'lien_dossier'],
    nombres: ['montant_offre', 'montant_notifie', 'rang', 'prix_retenu'],
    texteBrut: ['numero', 'heure_limite', 'objet', 'pieces', 'commentaire']
  },
  AVIS_ECARTES: {
    onglet: 'Avis écartés',
    cle: 'id',
    prefixe: 'AE',
    colonnes: ['id', 'date', 'source', 'id_source', 'acheteur', 'departement', 'objet', 'date_limite', 'lien', 'motif', 'donnees'],
    horodatages: ['date'],
    texteBrut: ['id_source', 'departement', 'objet', 'motif', 'donnees']
  },
  JOURNAL_MOTEUR: {
    onglet: 'Journal moteur',
    cle: 'id',
    prefixe: 'JM',
    colonnes: ['id', 'date', 'source', 'avis_lus', 'avis_retenus', 'erreurs', 'duree_s', 'exclus', 'doublons'],
    horodatages: ['date'],
    nombres: ['avis_lus', 'avis_retenus', 'exclus', 'doublons', 'duree_s']
  }
};

/** Avis archivés (échus depuis longtemps) : mêmes colonnes que les avis. */
TABLES.AVIS_ARCHIVES = Object.assign({}, TABLES.AVIS, { onglet: 'Avis archivés' });

/**
 * Classeurs de données. Le module Estimation a son propre classeur (bibliothèque de prix
 * volumineuse, données anonymisées) : ses tables portent classeur: 'EST'.
 */
var CLASSEURS = {
  SUIVI: { nom: APP.CLASSEUR, prop: APP.PROP_CLASSEUR_ID },
  EST: { nom: 'Kartes Estimation — données', prop: 'CLASSEUR_EST_ID' }
};

/**
 * Toutes les tables : suivi (TABLES, Code.gs) + module Estimation (EST_TABLES, Estimation.gs).
 * EST_TABLES est lu à l'appel, jamais au chargement : l'ordre des fichiers dans l'éditeur importe peu.
 */
function Tables_toutes_() {
  var t = {};
  Object.keys(TABLES).forEach(function (k) { t[k] = TABLES[k]; });
  if (typeof EST_TABLES !== 'undefined') Object.keys(EST_TABLES).forEach(function (k) { t[k] = EST_TABLES[k]; });
  return t;
}

/** Colonnes complètes d'une table (métier + dates système). */
function colonnesTable_(table) {
  return table.colonnes.concat(COLONNES_DATES);
}

/**
 * Conversion des valeurs d'une ligne pour l'interface : dates « jour » en
 * aaaa-mm-jj, horodatages en ISO (google.script.run ne transmet pas les Date).
 */
function versClient_(table, ligne) {
  var horo = ['cree_le', 'modifie_le'].concat(table.horodatages || []);
  var out = {};
  Object.keys(ligne).forEach(function (k) {
    var v = ligne[k];
    if (Object.prototype.toString.call(v) === '[object Date]') {
      out[k] = isNaN(v.getTime()) ? '' : (horo.indexOf(k) >= 0 ? v.toISOString() : jourIso_(v));
    } else {
      out[k] = v;
    }
  });
  return out;
}

/** Conversion des valeurs saisies : nombres et dates « jour » selon le schéma de la table. */
function depuisClient_(table, champs) {
  var horo = ['cree_le', 'modifie_le'].concat(table.horodatages || []);
  var out = {};
  Object.keys(champs || {}).forEach(function (k) {
    if (table.colonnes.indexOf(k) < 0) return; // champ inconnu ignoré
    var v = champs[k];
    if (v === null || v === undefined) v = '';
    if ((table.nombres || []).indexOf(k) >= 0) {
      out[k] = String(v).trim() === '' ? '' : montant_(v);
    } else if (/^date/.test(k) && horo.indexOf(k) < 0) {
      out[k] = String(v).trim() === '' ? '' : (date_(v) || '');
    } else {
      out[k] = typeof v === 'string' ? v.trim() : v;
    }
  });
  return out;
}

function jourIso_(d) {
  return Utilities.formatDate(d, APP.FUSEAU, 'yyyy-MM-dd');
}
