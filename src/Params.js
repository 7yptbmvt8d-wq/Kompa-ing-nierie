/**
 * Paramètres (onglet « Paramètres ») : clé, valeur, commentaire.
 * Listes : valeurs séparées par « ; ». Nombres : chiffres seuls, sans espace ni €.
 * installer() ajoute les clés manquantes sans jamais écraser une valeur saisie.
 */

var SEP_LISTE = ';';

/** Groupes affichés dans l'écran Paramètres (préfixe de clé → titre). */
var GROUPES_PARAMETRES = [
  ['veille', 'Veille — sources et filtres'],
  ['zone', 'Zones'],
  ['score', 'Barème du pré-score'],
  ['capacite', 'Capacité visée'],
  ['seuil', 'Seuils de CA'],
  ['echeance', 'Échéances et relances'],
  ['email', 'E-mail du matin'],
  ['courrier', 'Courriers'],
  ['fiscal', 'Déclarations URSSAF'],
  ['drive', 'Dossiers Drive'],
  ['liste', 'Listes de valeurs'],
  ['sauvegarde', 'Sauvegarde'],
  ['facture', 'Factures et retards de paiement'],
  ['app', 'Application']
];

/** Valeurs initiales : [clé, valeur, commentaire]. */
var PARAMETRES_DEFAUT = [
  // Veille (§ 3.1, 3.2)
  ['veille.cpv', '71241000;71242000;71541000;71310000;71530000;71311000;71311300',
    'Codes CPV retenus (§ 3.2) — à valider'],
  ['veille.mots_cles', 'assistance à maîtrise d\'ouvrage;AMO;programmation;étude de faisabilité;études préalables;conduite d\'opération;assistance technique',
    'Mots-clés retenus dans l\'objet — à valider'],
  ['veille.mots_cles_coeur', 'faisabilité;programmation;conduite d\'opération',
    'Mots-clés « cœur de mission » (30 pts au critère Mission)'],
  ['veille.exclusions', 'marché de travaux;AMO juridique;AMO financière;assurance;délégation de service public;délégations de service public;dsp ;concession;comptab;budget;plan local d\'urbanisme;plu ;déchet;collecte;rivière;ruisseau;inondation;bassin versant;copropriété;géomètre;topograph;amiante;termite;xylophage;jeux d\'enfants;scénographie;services graphiques;multimédia;recrutement;ressources humaines;effectifs;communication;informatique;systèmes d\'information;tourisme;touristique;portuaire;nettoyage;restauration collective;approvisionnement;illumination;pyrotechni;cartographie;sensibilisation;biodiversité;renaturation;écolog;notation;émetteur;contentieux;enquête publique;enquêtes publiques;décence;logistique;ordonnancement;opc ;géotechni;fourniture;location;prestations artistiques;événementiel;évènementiel;assistance technique générale;digue;gemapi;cours d\'eau;ouvrage d\'art;ouvrages d\'art;restauration hydraulique;aménagement hydraulique;fleuve;délégation du service public;délégations du service public',
    'Avis écartés si l\'objet contient l\'un de ces termes — à valider'],
  ['veille.acheteurs_exclus', 'minarm;ministère des armées;ministère de la défense;armées;armée de terre;armée de l\'air;marine nationale;légion étrangère;infrastructure de la défense;esid ;usid ;sid ;gsbdd;base de défense;direction générale de l\'armement;dga ;commissariat des armées;service de santé des armées;énergie opérationnelle;plateforme achats finances;pfaf;onacvg;ecpad',
    'Acheteurs jamais retenus (cumul d\'activités : aucun marché du Ministère des Armées, quelle que soit la procédure) : comparés au nom de l\'acheteur et à l\'objet'],
  ['veille.exclusions_souples', 'foncier;financ;juridique;mobilité;déplacement;transport', 'Exclusions levées si l\'objet cite un équipement (ex. « accompagnement foncier pour un projet de collège »)'],
  ['veille.batiment_requis', 'oui', 'Ne garder que les avis dont l\'objet relève du BTP (bâtiment, second œuvre, VRD, eau, énergie et réseaux) : oui ou non'],
  ['veille.exclusions_a_verifier', 'pmpfci;pidaf;dfci;débroussaill;forêt;forestier;enfance;jeux olympiques;olympique;tourisme;culture;sport',
    'AMO sans mot du bâtiment : écartée malgré tout si l\'objet contient l\'un de ces termes'],
  ['veille.batiment_amo_souple', 'oui', 'AMO explicite sans mot du bâtiment (ex. « assistance technique à maîtrise d\'ouvrage pour les marchés de travaux ») : gardée en « possible », bâtiment à vérifier (oui) ou écartée (non)'],
  ['veille.mots_batiment', 'bâtiment;construction;réhabilitation;rénovation;restructuration;extension;patrimoine;immobili;équipement;locaux;programmation;faisabilité;conduite d\'opération;études préalables;école;groupe scolaire;scolaire;collège;lycée;crèche;cantine;cuisine;restaurant;gymnase;piscine;stade;salle;médiathèque;bibliothèque;musée;mairie;hôtel de ville;marché couvert;halle;théâtre;cinéma;maison;centre;pôle;équipement;caserne;gendarmerie;police;ehpad;foyer;résidence;logement;église;chapelle;château;couvent;bâtiment;locaux;bureaux;second œuvre;cvc;chauffage;ventilation;climatisation;chaufferie;génie climatique;plomberie;sanitaire;électricité;électrique;courants faibles;ssi ;sécurité incendie;désenfumage;ascenseur;photovoltaïque;énergétique;thermique;menuiserie;toiture;couverture;étanchéité;façade;travaux;génie civil;infrastructure;voirie;vrd ;réseaux;réseau;aménagement;espace public;espaces publics;parking;stationnement;piste cyclable;voie verte;zac ;lotissement;eau potable;assainissement;station d\'épuration;eaux pluviales;pluvial;adduction;éclairage public;réseau de chaleur;irve ;borne de recharge;très haut débit;fibre optique', 'Mots du domaine BTP : bâtiment, second œuvre (CVC, plomberie, électricité…), VRD et aménagements, eau et assainissement, énergie et réseaux (au moins un requis si veille.batiment_requis = oui)'],
  ['veille.equipements', 'école;groupe scolaire;scolaire;collège;lycée;crèche;cantine;cuisine;restaurant;gymnase;piscine;stade;salle;médiathèque;bibliothèque;musée;mairie;hôtel de ville;marché couvert;halle;théâtre;cinéma;maison;centre;pôle;équipement;caserne;gendarmerie;police;ehpad;foyer;résidence;logement;église;chapelle;château;couvent;bâtiment;locaux;bureaux;voirie;parking;gare routière;pôle d\'échanges;espace public;espaces publics', 'Types d\'équipements (lèvent les exclusions souples)'],
  ['veille.hors_zone', 'non', 'Collecter aussi les avis hors zone (hors PACA-Corse) : oui ou non'],
  ['veille.exclusion_moe', 'mission de maîtrise d\'œuvre',
    'Écarté si l\'objet contient ce terme…'],
  ['veille.exception_moe', 'assistance à maîtrise d\'ouvrage',
    '… sauf s\'il contient aussi celui-ci'],
  ['veille.libelle_gmail', 'Veille', 'Libellé Gmail des alertes des plateformes'],
  ['veille.heure_collecte', '6', 'Heure de la collecte quotidienne (0-23)'],
  ['veille.apprentissage', 'oui', 'oui : le pré-score des nouveaux avis tient compte de vos décisions passées (mots des avis ignorés, No-go, étudiés)'],
  ['veille.apprentissage_min', '15', 'Nombre de décisions (avis ignorés ou étudiés, No-go) à partir duquel l\'apprentissage s\'applique'],
  ['veille.ecartes_jours', '7', 'Consultations d\'alertes e-mail écartées par les filtres gardées N jours dans l\'onglet « Avis écartés », avec le motif (visibles en bas de l\'écran Veille)'],
  ['veille.archivage_jours', '60', 'Avis échus depuis plus de N jours déplacés dans l\'onglet « Avis archivés » (allège l\'écran Veille)'],
  ['veille.fenetre_jours', '3', 'Avis BOAMP et alertes des N derniers jours (le dédoublonnage évite les reprises)'],
  ['veille.plateformes_domaines', 'marches-publics.gouv.fr;marches-publics.info;aws-france.com;atline.fr;achatpublic.com;marches-securises.fr;e-marchespublics.com;marchesonline.com;francemarches.com;klekoon.com;maximilien.fr;demat-ampa.fr;awsolutions.fr;boamp.fr;ampmetropole.fr;safetender.com;ville-gap.fr;maregionsud.fr;departement13.fr;laprovencemarchespublics.com',
    'Domaines des plateformes : sert à repérer le lien de la consultation dans les alertes e-mail'],

  // Zones (§ 3.2)
  ['zone.departements_paca', '04;05;06;13;83;84;2A;2B', 'Départements de la zone (PACA + Corse)'],
  ['zone.libelle_paca', 'PACA-Corse', 'Libellé de zone pour ces départements'],
  ['zone.libelle_france', 'France — présentiel à vérifier', 'Libellé de zone pour les autres'],

  // Pré-score (§ 3.4)
  ['score.zone_paca', '25', 'Zone PACA'],
  ['score.zone_france', '10', 'Zone France hors PACA'],
  ['score.mission_coeur', '30', 'Mission : mot-clé cœur'],
  ['score.mission_autre', '15', 'Mission : autre AMO technique'],
  ['score.delai_15j', '15', 'Délai avant remise ≥ 15 j'],
  ['score.delai_10j', '8', 'Délai avant remise 10 à 14 j'],
  ['score.delai_court', '0', 'Délai avant remise < 10 j (avec alerte)'],
  ['score.acheteur_commune_epci', '15', 'Acheteur commune ou EPCI'],
  ['score.acheteur_autre', '10', 'Autre acheteur public'],
  ['score.montant_compatible', '15', 'Montant compatible avec la capacité'],
  ['score.montant_inconnu', '8', 'Montant inconnu'],
  ['score.montant_hors', '0', 'Montant hors capacité'],
  ['score.apprentissage_max', '10', 'Ajustement maximal « Historique » (points) appris de vos décisions : avis ignorés et No-go en moins, affaires étudiées en plus. Ne fait jamais passer un avis en « archivé » (au pire « possible ») ; 0 = sans effet'],
  ['score.seuil_etudier', '60', 'Pré-score ≥ ce seuil : « à étudier »'],
  ['score.seuil_possible', '40', 'Pré-score ≥ ce seuil : « possible » ; en dessous : archivé'],

  // Capacité (§ 11)
  ['capacite.montant_max_mission', '', 'Montant HT maximal d\'une mission (€). Vide = seul le reste sous le plafond visé compte'],
  ['capacite.charge_annuelle_jours', '', 'Jours facturables par an (facultatif, pour le suivi de charge)'],

  // Seuils (§ 7)
  ['seuil.tva_franchise', '37500', 'Franchise de TVA, services (€)'],
  ['seuil.tva_majore', '41250', 'Franchise de TVA, seuil majoré (€)'],
  ['seuil.plafond_vise', '80000', 'Plafond de CA annuel que vous vous fixez, sous le plafond légal (€)'],
  ['seuil.micro_plafond', '83600', 'Plafond micro-entreprise, prestations de services (€)'],
  ['previsionnel.chance_gain_pct', '30', 'Chance de gain d\'une offre déposée (%), pour le potentiel pondéré : remplacée par votre taux d\'attribution réel dès 5 offres jugées sur 12 mois'],
  ['seuil.alerte_pct', '80', 'Première alerte à ce pourcentage du seuil'],

  // Déclarations URSSAF (micro-entreprise)
  ['fiscal.debut_suivi', '', 'Début du suivi des déclarations (aaaa-mm-jj) : les périodes terminées avant ne sont ni affichées en retard ni relancées. Rempli à l\'installation'],
  ['fiscal.date_creation', '2027-01-04', 'Date de création de l\'entreprise (aaaa-mm-jj) : CFE exonérée l\'année de création, base réduite de moitié l\'année suivante. Modifiable depuis la carte URSSAF de l\'accueil'],
  ['fiscal.cumul_avant', '2026-12-01', 'Agent public : demander l\'autorisation de cumul d\'activités à l\'employeur avant cette date (aaaa-mm-jj), avant la création de l\'entreprise. Vide : pas de rappel'],
  ['entreprise.siret', '49356779600021', 'SIRET de l\'entreprise (14 chiffres), attribué le 26/11/2026'],
  ['entreprise.ape', '7112B', 'Code APE (INSEE) : ingénierie, études techniques'],
  ['ac.delai_notification_mois', '3', 'Accord-cadre déposé : début estimé de la 1re période = date limite de remise + N mois (CA potentiel)'],
  ['ac.rappel_reconduction_mois', '2', 'Accord-cadre : rappel de la reconduction (ou de la fin) N mois avant la fin de la période en cours'],
  ['livre.mode_defaut', 'virement', 'Livre des recettes : mode de règlement affiché par défaut (virement, chèque, carte, prélèvement, espèces, autre), modifiable ligne par ligne'],
  ['fiscal.cfe_montant', '', 'CFE estimée pour une année pleine (€) : à remplacer par le montant de l\'avis (impots.gouv, vers la mi-novembre). Modifiable depuis la carte URSSAF de l\'accueil'],
  ['fiscal.declaration_revenus_ouverture', '04-10', 'Déclaration de revenus (impots.gouv) : date d\'ouverture du service en ligne (mois-jour), à vérifier chaque printemps'],
  ['fiscal.declaration_revenus_limite', '05-28', 'Déclaration de revenus : date limite en ligne (mois-jour), selon le département (Corse : zone 2), à vérifier chaque printemps sur impots.gouv.fr'],
  ['fiscal.periodicite', 'trimestrielle', 'Rythme de déclaration du CA à l\'URSSAF : trimestrielle ou mensuelle'],
  ['fiscal.taux_cotisations', '', 'Taux des cotisations sociales (%) — À RENSEIGNER : taux appliqué sur votre espace autoentrepreneur.urssaf.fr'],
  ['fiscal.taux_cfp', '0.2', 'Contribution à la formation professionnelle (%), professions libérales — à vérifier chaque année'],
  ['fiscal.versement_liberatoire', 'oui', 'Versement libératoire de l\'impôt sur le revenu : oui ou non'],
  ['fiscal.taux_versement_liberatoire', '2.2', 'Taux du versement libératoire (%), activité libérale (BNC) — à vérifier chaque année'],

  // Échéances (§ 5)
  ['echeance.remise_alertes_j', '7;3;1', 'Alertes avant la date limite de remise (jours)'],
  ['echeance.questions_alerte_j', '3', 'Alerte avant la date limite des questions (jours)'],
  ['echeance.visite_alerte_j', '2', 'Alerte avant la visite de site (jours)'],
  ['echeance.rejet_relance_j', '10', 'Relance des motifs du rejet si rien reçu (jours)'],
  ['echeance.paiement_public_j', '30', 'Délai de paiement public (jours)'],
  ['facture.taux_moratoire', '10.15', 'Taux des intérêts moratoires (%) : taux de refinancement de la BCE + 8 points (art. R. 2192-31 CCP), à mettre à jour chaque semestre'],
  ['facture.mise_en_demeure_j', '30', 'Retard de paiement (jours après l\'échéance) à partir duquel le courrier de relance devient une mise en demeure'],
  ['facture.indemnite_recouvrement', '40', 'Indemnité forfaitaire pour frais de recouvrement (€), due en cas de retard de paiement (art. D. 2192-35 CCP)'],
  ['echeance.validite_defaut_j', '90', 'Validité de l\'offre si non renseignée dans l\'affaire (jours)'],
  ['courrier.nom_entreprise', 'Kartes Ingénierie', 'Nom de l\'entreprise dans les courriers et documents'],
  ['courrier.email_public', 'kartes.ingenierie@gmail.com', 'Adresse e-mail publique (courriers, offres, DC1) : remplace [e-mail] dans la signature. À renseigner'],
  ['courrier.signature', 'Sébastien De Raedt EI\nKartes Ingénierie — Assistance à maîtrise d\'ouvrage\n[téléphone] · [e-mail]\nSIRET 493 567 796 00021 · TVA non applicable, art. 293 B du CGI',
    'Signature des modèles de courriers (\\n = retour à la ligne ; [e-mail] = adresse publique ci-dessus)'],

  // E-mail (§ 6)
  ['email.heure', '7', 'Heure d\'envoi de l\'e-mail du matin (0-23)'],
  ['email.destinataire', '', 'Adresse de réception (vide = compte Google de l\'app)'],
  ['email.jours', 'lun;mar;mer;jeu;ven', 'Jours d\'envoi (pas le week-end)'],
  ['email.recap_lundi', 'oui', 'Envoi le lundi même si toutes les rubriques sont vides'],
  ['email.si_rien', 'oui', 'Envoi chaque jour ouvré même sans nouvel avis, échéance ni relance (« aucun nouvel avis », avec le bilan de la collecte du matin)'],

  // Listes de valeurs (§ 4, 9)
  ['liste.statuts_affaire', 'En étude;Go;No-go;Abandonnée;Déposée;Gagnée;Perdue;Sans suite;Soldée',
    'Cycle des statuts d\'une affaire (Gagnée = notifiée et en exécution)'],
  ['liste.statuts_avis', 'nouveau;étudié;ignoré;archivé', 'Statuts d\'un avis'],
  ['liste.motifs_nogo', 'hors zone;hors compétence;références insuffisantes;délai trop court;charge;autre',
    'Motifs de No-go'],
  ['liste.types_acheteur', 'Commune;EPCI;Département;Région;État;Établissement public;Bailleur social;Autre acheteur public',
    'Types d\'acheteurs'],
  ['liste.procedures', 'MAPA;AO;Consultation directe', 'Procédures'],
  ['liste.statuts_relance', 'à faire;faite;sans objet', 'Statuts d\'une relance'],
  ['liste.pieces_types', 'note méthodologique;CV;références;prix', 'Pièces-types à améliorer'],
  ['liste.pieces_offre', 'Candidature:DC1 et DC2, ou DUME;Candidature:Attestation d\'assurance responsabilité civile professionnelle;Candidature:Références et qualifications;Offre:Acte d\'engagement;Offre:Décomposition du prix (DPGF ou BPU);Offre:Mémoire technique;Offre:CV de l\'équipe',
    'Liste type des pièces d\'une offre (catégorie:pièce), proposée dans Appel d\'offres › Offre ; à compléter selon le RC'],

  // Dossiers Drive des affaires
  ['drive.actif', 'oui', 'Créer un dossier Drive pour chaque affaire : oui ou non'],
  ['drive.dossier_racine', '', 'Dossier racine (URL ou identifiant). Vide = créé automatiquement « Kartes Affaires — Dossiers »'],
  ['drive.nom_racine', 'Kartes Affaires — Dossiers', 'Nom du dossier racine s\'il est créé automatiquement'],
  ['drive.sous_dossiers_etude', '01 DCE;02 Questions et visite', 'Sous-dossiers créés avec l\'affaire (En étude)'],
  ['drive.sous_dossiers_go', '03 Candidature;04 Offre;05 Dépôt', 'Sous-dossiers créés au passage en Go'],
  ['drive.sous_dossiers_resultat', '06 Résultat', 'Sous-dossiers créés au résultat (gagnée, perdue, sans suite)'],
  ['drive.sous_dossiers_gagnee', '07 Exécution;08 Facturation;09 Estimations', 'Sous-dossiers créés au passage en Gagnée (volet Mission : Livrables, Facturation, Estimations, dans cet ordre)'],

  // Sauvegarde (§ 2)
  ['sauvegarde.nb_copies', '8', 'Nombre de copies hebdomadaires conservées dans Drive'],

  // Application
  ['app.favicon_url', '', 'Icône de l\'onglet : URL publique se terminant par .png (vide = icône du kit)'],
  ['app.url_version_depot', '', 'Surveillance du déploiement : adresse du package.json publié (vide = dépôt GitHub de l\'app ; « non » = désactivée)'],
  ['app.url', '', 'Adresse /exec de l\'app pour les liens de l\'e-mail (vide = détectée automatiquement)']
];

var Params_cache_ = null;

/** { clé: valeur } de tous les paramètres (mémorisé pour l'exécution en cours). */
function Params_tous() {
  if (Params_cache_) return Params_cache_;
  var map = {};
  Db_lire(TABLES.PARAMETRES).forEach(function (l) { map[String(l.cle)] = l.valeur; });
  Params_cache_ = map;
  return map;
}

function Params_texte(cle, defaut) {
  var v = Params_tous()[cle];
  return v === undefined || v === null || v === '' ? (defaut === undefined ? '' : defaut) : String(v);
}

function Params_nombre(cle, defaut) {
  var t = Params_texte(cle, '').replace(/\s/g, '').replace(',', '.');
  var n = Number(t);
  return t === '' || isNaN(n) ? (defaut === undefined ? null : defaut) : n;
}

function Params_liste(cle) {
  return Params_texte(cle, '')
    .split(SEP_LISTE)
    .map(function (s) { return s.trim(); })
    .filter(function (s) { return s !== ''; });
}

/** Enregistre la valeur d'une clé existante. Les clés se créent par installer(), pas depuis l'app. */
function Params_enregistrer(cle, valeur) {
  cle = String(cle || '').trim();
  if (!cle) throw new Error('Clé de paramètre vide.');
  if (!Db_trouver(TABLES.PARAMETRES, cle)) throw new Error('Paramètre inconnu : ' + cle);
  var v = valeur === null || valeur === undefined ? '' : String(valeur).trim();
  if (v.indexOf(SEP_LISTE) >= 0) {
    v = v.split(SEP_LISTE).map(function (s) { return s.trim(); }).filter(String).join(SEP_LISTE);
  }
  var ligne = Db_maj(TABLES.PARAMETRES, cle, { valeur: v });
  Params_cache_ = null;
  return ligne;
}

/**
 * Nouvelles valeurs par défaut appliquées aux classeurs déjà installés, seulement si la valeur
 * actuelle est encore l'ancienne valeur par défaut (une valeur modifiée à la main est respectée).
 * [clé, ancienne valeur par défaut, nouvelle]
 */
var MIGRATIONS_PARAMETRES = [
  ['courrier.email_public', '', 'kartes.ingenierie@gmail.com'],
  ['drive.nom_racine', 'Kompa Affaires — Dossiers', null],
  // Renommage Kompa → Kartes Ingénierie (22/11/2026) : seulement si la valeur d'origine n'a pas été modifiée
  ['courrier.signature', 'Sébastien De Raedt EI\nKompa Ingénierie — Assistance à maîtrise d\'ouvrage\n[téléphone] · kompa.ingenierie@gmail.com\nSIRET [n°] · TVA non applicable, art. 293 B du CGI', null],
  ['zone.departements_paca', '04;05;06;13;83;84', null],
  ['zone.libelle_paca', 'PACA', null],
  ['veille.exclusions', 'marché de travaux;AMO juridique;AMO financière;assurances', null]
];

/**
 * Morceaux de texte remplacés dans une valeur, même modifiée (le reste de votre texte est conservé) :
 * [clé, ancien morceau, nouveau]. Sert à compléter les crochets à remplir (SIRET, e-mail).
 */
var REMPLACEMENTS_PARAMETRES = [
  ['courrier.signature', 'SIRET [n°]', 'SIRET 493 567 796 00021']
];

/**
 * Valeurs retirées des listes existantes, même modifiées (le reste est conservé) — 01/12/2026 : la veille couvre
 * le BTP (second œuvre, VRD, eau et assainissement, énergie et réseaux), plus seulement le bâtiment.
 */
var RETRAITS_PARAMETRES = [
  ['veille.exclusions', 'eau potable;assainissement;adduction;routier;routière;voirie;éclairage public;incendie;chaufferie;réseau de chaleur;très haut débit;hydraul']
];

/** Valeurs ajoutées aux listes existantes, même modifiées (sans doublon, sans retirer les vôtres). */
var AJOUTS_PARAMETRES = [
  ['veille.exclusions', 'digue;gemapi;cours d\'eau;ouvrage d\'art;ouvrages d\'art;restauration hydraulique;aménagement hydraulique;fleuve;délégation du service public;délégations du service public'],
  ['veille.mots_batiment', 'second œuvre;cvc;chauffage;ventilation;climatisation;chaufferie;génie climatique;plomberie;sanitaire;électricité;électrique;courants faibles;ssi ;sécurité incendie;désenfumage;ascenseur;photovoltaïque;énergétique;thermique;menuiserie;toiture;couverture;étanchéité;façade;travaux;génie civil;infrastructure;voirie;vrd ;réseaux;réseau;aménagement;espace public;espaces publics;parking;stationnement;piste cyclable;voie verte;zac ;lotissement;eau potable;assainissement;station d\'épuration;eaux pluviales;pluvial;adduction;éclairage public;réseau de chaleur;irve ;borne de recharge;très haut débit;fibre optique'],
  ['veille.equipements', 'voirie;parking;gare routière;pôle d\'échanges;espace public;espaces publics'],
  ['veille.cpv', '71311000;71311300'],
  ['veille.plateformes_domaines', 'ampmetropole.fr;safetender.com;ville-gap.fr;maregionsud.fr;departement13.fr;laprovencemarchespublics.com;aws-france.com;atline.fr'],
  ['drive.sous_dossiers_gagnee', '09 Estimations']
];

function Params_migrer_() {
  var defauts = {};
  PARAMETRES_DEFAUT.forEach(function (p) { defauts[p[0]] = p[1]; });
  var faites = [];
  MIGRATIONS_PARAMETRES.forEach(function (m) {
    var ligne = Db_trouver(TABLES.PARAMETRES, m[0]);
    var nouvelle = m[2] === null ? defauts[m[0]] : m[2];
    if (ligne && String(ligne.valeur) === m[1] && nouvelle !== m[1]) {
      Db_maj(TABLES.PARAMETRES, m[0], { valeur: nouvelle });
      faites.push(m[0]);
    }
  });
  REMPLACEMENTS_PARAMETRES.forEach(function (m) {
    var ligne = Db_trouver(TABLES.PARAMETRES, m[0]);
    if (!ligne || String(ligne.valeur).indexOf(m[1]) < 0) return;
    Db_maj(TABLES.PARAMETRES, m[0], { valeur: String(ligne.valeur).split(m[1]).join(m[2]) });
    if (faites.indexOf(m[0]) < 0) faites.push(m[0]);
  });
  // Termes comparés sans espaces ni casse ; l'espace finale d'un terme « mot entier » (« dsp ») est conservée
  var cleTerme = function (x) { return String(x).trim().toLowerCase(); };
  RETRAITS_PARAMETRES.forEach(function (m) {
    var ligne = Db_trouver(TABLES.PARAMETRES, m[0]);
    if (!ligne) return;
    var retirer = m[1].split(';').map(cleTerme);
    var bruts = String(ligne.valeur).split(';').filter(function (x) { return x.trim(); });
    var gardes = bruts.filter(function (x) { return retirer.indexOf(cleTerme(x)) < 0; });
    if (gardes.length === bruts.length) return;
    Db_maj(TABLES.PARAMETRES, m[0], { valeur: gardes.join(';') });
    if (faites.indexOf(m[0]) < 0) faites.push(m[0]);
  });
  AJOUTS_PARAMETRES.forEach(function (m) {
    var ligne = Db_trouver(TABLES.PARAMETRES, m[0]);
    if (!ligne) return;
    var bruts = String(ligne.valeur).split(';').filter(function (x) { return x.trim(); });
    var actuels = bruts.map(cleTerme);
    var manquants = m[1].split(';').filter(function (x) { return x.trim() && actuels.indexOf(cleTerme(x)) < 0; });
    if (!manquants.length) return;
    Db_maj(TABLES.PARAMETRES, m[0], { valeur: bruts.concat(manquants).join(';') });
    if (faites.indexOf(m[0]) < 0) faites.push(m[0]);
  });
  // Domaine de la veille élargi : rattrapage sur 30 jours à la prochaine collecte (avis écartés à tort)
  if (faites.indexOf('veille.mots_batiment') >= 0 || faites.indexOf('veille.exclusions') >= 0) {
    try { PropertiesService.getScriptProperties().setProperty('KA_VEILLE_RATTRAPAGE', '30'); } catch (e) { /* sans effet */ }
  }
  Params_cache_ = null;
  // Changement de libellé de zone : les avis déjà collectés suivent
  if (faites.indexOf('zone.libelle_paca') >= 0) Db_remplacerValeur_(TABLES.AVIS, 'zone', 'PACA', Params_texte('zone.libelle_paca', 'PACA'));
  return faites;
}

/** Ajoute les paramètres par défaut absents. Renvoie le nombre de clés ajoutées. */
function Params_initialiser_() {
  var existants = {};
  Db_lire(TABLES.PARAMETRES).forEach(function (l) { existants[String(l.cle)] = true; });
  var nouveaux = PARAMETRES_DEFAUT
    .filter(function (p) { return !existants[p[0]]; })
    .map(function (p) {
      // Valeur dynamique : date du jour pour le début du suivi des déclarations
      var valeur = p[0] === 'fiscal.debut_suivi' && !p[1] ? Utilities.formatDate(new Date(), APP.FUSEAU, 'yyyy-MM-dd') : p[1];
      return { cle: p[0], valeur: valeur, commentaire: p[2] };
    });
  Db_insererPlusieurs(TABLES.PARAMETRES, nouveaux);
  Params_cache_ = null;
  return nouveaux.length;
}
