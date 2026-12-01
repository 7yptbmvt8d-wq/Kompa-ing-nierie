/**
 * E-mail du matin (§ 6) : du lundi au vendredi à 7 h vers le compte de l'app.
 * Rubriques : nouveaux avis PACA, nouveaux avis France, échéances à 7 jours, relances à faire,
 * indicateurs. Rubriques vides masquées. Sans nouvel avis, échéance ni relance : e-mail « aucun nouvel avis »
 * avec le bilan de la collecte du matin (paramètre email.si_rien, oui par défaut — décision du 18/11/2026) ;
 * avec email.si_rien = non, pas d'envoi sauf le lundi (récapitulatif).
 *
 * Les e-mails n'acceptent pas les variables CSS : les couleurs de la charte (tokens.css)
 * sont reprises ici en valeurs.
 */

var COULEURS_EMAIL = {
  encre: '#0B1220', ardoise: '#1B263B', rouille: '#B4460E', brume: '#EEF1F6',
  gris: '#4A5568', filet: '#D5DBE5', blanc: '#FFFFFF', inverse: '#EEF2F8', inverse2: '#A3B0C4'
};
var JOURS_SEMAINE = ['dim', 'lun', 'mar', 'mer', 'jeu', 'ven', 'sam'];

/** Déclencheur quotidien (7 h). */
function envoyerEmailMatin() {
  MiseAJour_verifier_();
  return Email_envoyer_(new Date(), false);
}

/** Envoi immédiat depuis l'app (bouton de test) : ignore le jour de la semaine. */
function Email_envoyerTest() {
  return Email_envoyer_(new Date(), true);
}

function Email_envoyer_(quand, force) {
  var jour = JOURS_SEMAINE[quand.getDay()];
  var jours = Params_liste('email.jours');
  if (!force && jours.length && jours.indexOf(jour) < 0) {
    console.log('E-mail du matin : pas d\'envoi le ' + jour + '.');
    return { envoye: false, motif: 'jour non ouvré (' + jour + ')' };
  }
  Relances_synchroniser(quand);
  var props = PropertiesService.getScriptProperties();
  var dernier = props.getProperty('EMAIL_DERNIER_ENVOI');
  var mail = Email_construire(quand, dernier ? new Date(dernier) : null);
  var lundi = jour === 'lun' && Params_texte('email.recap_lundi', 'oui') === 'oui';
  var siRien = Params_texte('email.si_rien', 'oui') === 'oui';
  if (!mail.contenu && !lundi && !force && !siRien) {
    console.log('E-mail du matin : rien à signaler, pas d\'envoi.');
    return { envoye: false, motif: 'rubriques vides' };
  }
  var destinataire = Params_texte('email.destinataire', '') || Session.getEffectiveUser().getEmail();
  MailApp.sendEmail({ to: destinataire, subject: mail.sujet, htmlBody: mail.html, body: mail.texte, name: APP.NOM });
  props.setProperty('EMAIL_DERNIER_ENVOI', quand.toISOString());
  return { envoye: true, destinataire: destinataire, sujet: mail.sujet };
}

/** Contenu de l'e-mail. depuis : avis créés depuis cette date (défaut : 24 h). */
function Email_construire(quand, depuis) {
  quand = quand || new Date();
  var auj = aujourdhui_(quand);
  depuis = depuis || new Date(quand.getTime() - 86400000);
  var paca = Params_texte('zone.libelle_paca', 'PACA');
  var url = Email_urlApp_();

  var nouveaux = Db_lire(TABLES.AVIS).filter(function (a) {
    return a.statut === 'nouveau' && date_(a.cree_le) && new Date(a.cree_le) > depuis;
  }).sort(function (x, y) { return (Number(y.pre_score) || 0) - (Number(x.pre_score) || 0); });
  var avisPaca = nouveaux.filter(function (a) { return a.zone === paca; });
  // Hors PACA : seuls les avis « à étudier » sont détaillés ; les « possibles » sont comptés (lisibilité).
  var horsPaca = nouveaux.filter(function (a) { return a.zone !== paca; });
  var avisFrance = horsPaca.filter(function (a) { return a.classement === 'à étudier'; });
  var autresFrance = horsPaca.length - avisFrance.length;
  var echeances = Echeances_calculer(auj, ajouterJours_(auj, 7), quand)
    .filter(function (e) { return ['Remise', 'Questions', 'Visite', 'Déclaration', 'Livrable', 'Facturation', 'Reconduction'].indexOf(e.type) >= 0; });
  var relances = Relances_aFaire(quand);
  var ind = Indicateurs_resume(quand);
  // Remises imminentes (J-3 à J0) : encadré rouge en tête de l'e-mail et dans l'objet.
  var remises = echeances.filter(function (e) { return e.type === 'Remise' && e.jours >= 0 && e.jours <= 3; })
    .sort(function (x, y) { return x.jours - y.jours; })
    .map(function (e) { return Object.assign({ pieces: e.ms ? { total: 0, pretes: 0, ms: e.piecesMs || '' } : PiecesOffre_resume_(PiecesOffre_lister(e.id_affaire)) }, e); });

  var C = COULEURS_EMAIL;
  var h = function (s) { return String(s === null || s === undefined ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
  var jr = function (d) { return Utilities.formatDate(date_(d) || new Date(d), APP.FUSEAU, 'dd/MM/yyyy'); };
  var mono = 'font-family:\'IBM Plex Mono\',Consolas,monospace;';
  var bouton = function (lien, txt) {
    return '<a href="' + h(lien) + '" style="display:inline-block;background:' + C.ardoise + ';color:' + C.inverse + ';text-decoration:none;padding:6px 12px;border-radius:4px;font-size:13px;font-weight:600">' + h(txt) + '</a>';
  };
  var section = function (titre, nb, lignes) {
    return '<tr><td style="padding:24px 24px 0"><h2 style="margin:0 0 8px;font-size:16px;color:' + C.ardoise + ';border-top:2px solid ' + C.ardoise + ';padding-top:10px">' +
      h(titre) + ' <span style="' + mono + 'color:' + C.gris + ';font-weight:400">(' + nb + ')</span></h2>' +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:14px">' + lignes + '</table></td></tr>';
  };
  var ligneAvis = function (a, etiquette) {
    var jl = date_(a.date_limite) ? ecartJours_(new Date(a.date_limite), auj) : null;
    return '<tr><td style="padding:10px 0;border-bottom:1px solid ' + C.filet + ';vertical-align:top;width:44px">' +
      '<span style="' + mono + 'display:inline-block;background:' + (a.classement === 'à étudier' ? C.ardoise + ';color:' + C.inverse : C.brume + ';color:' + C.ardoise) + ';padding:2px 6px;border-radius:4px;font-weight:600">' + h(a.pre_score) + '</span></td>' +
      '<td style="padding:10px 8px;border-bottom:1px solid ' + C.filet + ';vertical-align:top">' +
      '<div style="font-weight:600">' + h(a.acheteur) + (a.departement ? ' <span style="' + mono + 'color:' + C.gris + ';font-weight:400">(' + h(a.departement) + ')</span>' : '') + '</div>' +
      '<div>' + h(a.objet) + '</div>' +
      '<div style="color:' + C.gris + ';font-size:13px">' + (jl === null ? 'Date limite inconnue' : 'Date limite <span style="' + mono + '">' + jr(a.date_limite) + '</span> (J-' + jl + ')') +
      (etiquette ? ' · <span style="color:' + C.rouille + ';font-weight:600">' + h(etiquette) + '</span>' : '') +
      ' · <a href="' + h(a.lien) + '" style="color:' + C.ardoise + '">Voir l\'avis</a></div></td>' +
      '<td style="padding:10px 0;border-bottom:1px solid ' + C.filet + ';vertical-align:top;text-align:right">' + bouton(url + '#veille', 'Étudier') + '</td></tr>';
  };
  var ligneSimple = function (date, quoi, a, lien, urgent) {
    return '<tr><td style="padding:8px 0;border-bottom:1px solid ' + C.filet + ';' + mono + 'white-space:nowrap;vertical-align:top;' + (urgent ? 'color:' + C.rouille + ';font-weight:600' : '') + '">' + h(date) + '</td>' +
      '<td style="padding:8px;border-bottom:1px solid ' + C.filet + ';vertical-align:top"><strong>' + h(quoi) + '</strong> — ' + h(a.acheteur) +
      '<div style="color:' + C.gris + ';font-size:13px">' + h(String(a.objet || '').slice(0, 140)) + '</div></td>' +
      '<td style="padding:8px 0;border-bottom:1px solid ' + C.filet + ';text-align:right;vertical-align:top"><a href="' + h(lien) + '" style="color:' + C.ardoise + '">Ouvrir</a></td></tr>';
  };

  var quandRemise = function (j) { return j === 0 ? 'aujourd\'hui' : j === 1 ? 'demain' : 'dans ' + j + ' jours'; };
  var etatPieces = function (p) {
    if (p.ms !== undefined) return 'marché subséquent' + (p.ms ? ' — pièces : ' + p.ms : '');
    if (!p.total) return 'liste des pièces non renseignée (fiche › Offre)';
    var reste = p.total - p.pretes;
    return p.pretes + ' pièce' + (p.pretes > 1 ? 's' : '') + ' prête' + (p.pretes > 1 ? 's' : '') + ' sur ' + p.total + (reste ? ' — ' + reste + ' à finir' : ' — tout est prêt');
  };
  var conseilDepot = function (e) {
    return e.jours <= 2 ? 'Déposez aujourd\'hui : la plateforme peut être lente ou saturée la veille.'
      : 'Visez un dépôt le ' + jr(ajouterJours_(e.date, -2)) + ', 48 h avant la limite.';
  };
  var corps = '';
  if (remises.length) {
    corps += '<tr><td style="padding:24px 24px 0"><div style="border:2px solid ' + C.rouille + ';border-radius:8px;background:#FDF1EA;padding:12px 16px">' +
      '<div style="color:' + C.rouille + ';font-weight:700;font-size:16px;margin-bottom:4px">Remise imminente</div>' +
      remises.map(function (e) {
        return '<div style="padding:8px 0;border-top:1px solid ' + C.filet + '">' +
          '<div><span style="' + mono + 'color:' + C.rouille + ';font-weight:600">' + (e.jours === 0 ? 'J0' : 'J-' + e.jours) + ' · ' + jr(e.date) + (e.heure ? ' à ' + e.heure : '') + '</span> — remise ' + quandRemise(e.jours) + (e.heure ? ', avant ' + e.heure : '') + '</div>' +
          '<div style="font-weight:600">' + h(e.acheteur) + '</div><div>' + h(String(e.objet || '').slice(0, 140)) + '</div>' +
          '<div style="font-size:13px;color:' + (e.pieces.total && e.pieces.pretes === e.pieces.total ? C.gris : C.rouille) + '">' + h(etatPieces(e.pieces)) + '</div>' +
          '<div style="font-size:13px;color:' + C.gris + ';margin-bottom:6px">' + h(conseilDepot(e)) + '</div>' +
          bouton(url + '#affaire/' + e.id_affaire, 'Ouvrir l\'offre') + '</div>';
      }).join('') + '</div></td></tr>';
  }
  if (avisPaca.length) corps += section('Nouveaux avis ' + paca, avisPaca.length, avisPaca.map(function (a) {
    return ligneAvis(a, /(Bâtiment|Domaine) à vérifier/.test(a.score_detail || '') ? 'domaine à vérifier' : '');
  }).join(''));
  if (avisFrance.length || autresFrance) corps += section('Nouveaux avis hors ' + paca + ' à étudier', avisFrance.length,
    avisFrance.map(function (a) { return ligneAvis(a, 'présentiel à vérifier'); }).join('') +
    (autresFrance ? '<tr><td colspan="3" style="padding:10px 0;color:' + C.gris + ';font-size:13px">+ ' + autresFrance + ' autre' + (autresFrance > 1 ? 's' : '') +
      ' avis « possible » hors ' + h(paca) + ' : <a href="' + h(url) + '#veille" style="color:' + C.ardoise + '">voir dans l\'app</a></td></tr>' : ''));
  if (echeances.length) corps += section('Échéances des 7 prochains jours', echeances.length, echeances.map(function (e) {
    return ligneSimple(jr(e.date) + (e.jours === 0 ? ' (aujourd\'hui)' : e.jours < 0 ? ' (retard)' : ' (J-' + e.jours + ')'), e.libelle, e, url + (e.id_affaire ? '#affaire/' + e.id_affaire : '#accueil'), e.urgent || e.depassee);
  }).join(''));
  if (relances.length) corps += section('Relances à faire', relances.length, relances.map(function (r) {
    return ligneSimple(jr(r.date_prevue), r.type, r, url + '#echeancier', r.jours < 0);
  }).join(''));
  // Module Estimation : panne de la mise à jour des index Insee
  var alerteEst = '';
  if (typeof Est_alerteEmail_ === 'function') { try { alerteEst = Est_alerteEmail_(); } catch (e) { alerteEst = ''; } }
  var alertesPrev = [];
  try { alertesPrev = Previsionnel_alertes_(quand); } catch (e) { alertesPrev = []; }
  if (alertesPrev.length) corps += section('CA prévisionnel : seuil dépassé', alertesPrev.length, alertesPrev.map(function (t) {
    return '<tr><td style="padding:8px 0;border-bottom:1px solid ' + C.filet + ';color:' + C.rouille + '">' + h(t) + '</td></tr>';
  }).join('') + '<tr><td style="padding:8px 0"><a href="' + h(url) + '#previsionnel" style="color:' + C.ardoise + '">Voir le CA prévisionnel</a></td></tr>');
  if (alerteEst) corps += section('Module Estimation', 1, '<tr><td style="padding:8px 0;color:' + C.rouille + '">' + h(alerteEst) + '</td></tr>');
  var alertesTva = [];
  try { alertesTva = Tva_alertes_(quand); } catch (e) { alertesTva = []; }
  try { alertesTva = alertesTva.concat(Numerotation_alertes_()); } catch (e) { /* contrôle indisponible */ }
  if (alertesTva.length) corps += section('TVA et factures', alertesTva.length, alertesTva.map(function (t) {
    return '<tr><td style="padding:8px 0;border-bottom:1px solid ' + C.filet + ';color:' + C.rouille + '">' + h(t) + '</td></tr>';
  }).join(''));
  var surveillance = [];
  try { surveillance = Surveillance_alertes_(); } catch (e) { surveillance = []; }
  if (surveillance.length) corps += section('À vérifier : fonctionnement de l\'app', surveillance.length, surveillance.map(function (s) {
    return '<tr><td style="padding:8px 0;border-bottom:1px solid ' + C.filet + ';color:' + C.rouille + '">' + h(s.texte) + '</td></tr>';
  }).join(''));
  var contenu = !!corps;
  var bilanVeille = Email_bilanVeille_(quand);
  if (!contenu) {
    corps = '<tr><td style="padding:24px 24px 0;color:' + C.gris + '">Rien de nouveau depuis le dernier envoi : pas de nouvel avis, pas d\'échéance dans les 7 jours, pas de relance à faire.' +
      '<div style="margin-top:8px;font-size:13px;' + (bilanVeille.alerte ? 'color:' + C.rouille + ';font-weight:600' : '') + '">' + h(bilanVeille.texte) + '</div></td></tr>';
  }

  // Indicateurs
  var statuts = Object.keys(ind.enCours).map(function (s) { return s + ' : <strong style="' + mono + '">' + ind.enCours[s] + '</strong>'; }).join(' · ');
  var taux = ind.attribution.gagnees + ind.attribution.perdues
    ? '<strong style="' + mono + '">' + Math.round(ind.attribution.taux * 100) + ' %</strong> (' + ind.attribution.gagnees + ' gagnée(s) / ' + (ind.attribution.gagnees + ind.attribution.perdues) + ')'
    : 'pas encore de résultat';
  var ca = ind.ca;
  var jalons = ca.jalons.map(function (j) {
    var couleur = j.etat === 'ok' ? C.gris : C.rouille;
    return '<span style="color:' + couleur + '">' + h(j.libelle) + ' <span style="' + mono + '">' + Courriers_euros_(j.seuil) + '</span>' + (j.etat === 'depasse' ? ' — dépassé' : j.etat === 'alerte' ? ' — ≥ ' + ca.alertePct + ' %' : '') + '</span>';
  }).join('<br>');
  corps += section('Indicateurs', 3,
    '<tr><td style="padding:8px 0;border-bottom:1px solid ' + C.filet + ';width:170px;color:' + C.gris + '">Affaires en cours</td><td style="padding:8px;border-bottom:1px solid ' + C.filet + '">' + (statuts || 'aucune') + '</td></tr>' +
    '<tr><td style="padding:8px 0;border-bottom:1px solid ' + C.filet + ';color:' + C.gris + '">Taux d\'attribution (12 mois)</td><td style="padding:8px;border-bottom:1px solid ' + C.filet + '">' + taux + '</td></tr>' +
    '<tr><td style="padding:8px 0;border-bottom:1px solid ' + C.filet + ';color:' + C.gris + ';vertical-align:top">CA encaissé ' + ca.annee + '</td><td style="padding:8px;border-bottom:1px solid ' + C.filet + '"><strong style="' + mono + '">' + Courriers_euros_(ca.encaisse) + '</strong> · engagé <span style="' + mono + '">' + Courriers_euros_(ca.engage) + '</span><br>' + jalons + '</td></tr>');

  var dateTxt = Utilities.formatDate(quand, APP.FUSEAU, 'dd/MM/yyyy');
  var nbAvis = avisPaca.length + horsPaca.length;
  var sujet = APP.NOM + ' — ' + dateTxt + ' — ' +
    (remises.length ? '⚠ Remise ' + (remises[0].jours === 0 ? 'aujourd\'hui' : 'J-' + remises[0].jours) + (remises.length > 1 ? ' (+' + (remises.length - 1) + ')' : '') + ' · ' : '') +
    (nbAvis ? nbAvis + (nbAvis > 1 ? ' nouveaux' : ' nouvel') + ' avis' : 'aucun nouvel avis') +
    ' · ' + echeances.length + ' échéance' + (echeances.length > 1 ? 's' : '');

  var html = '<!DOCTYPE html><html lang="fr"><body style="margin:0;background:' + C.brume + ';font-family:\'IBM Plex Sans\',Arial,sans-serif;color:' + C.encre + '">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:' + C.brume + '"><tr><td align="center" style="padding:16px 8px">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:680px;background:' + C.blanc + ';border-radius:12px;overflow:hidden">' +
    '<tr><td style="background:' + C.ardoise + ';padding:18px 24px;color:' + C.inverse + '">' +
      '<div style="font-size:12px;letter-spacing:.14em;color:' + C.inverse2 + ';font-weight:600">KARTES INGÉNIERIE</div>' +
      '<div style="font-size:20px;font-weight:700">' + APP.NOM + ' — ' + dateTxt + '</div></td></tr>' +
    corps +
    '<tr><td style="padding:24px">' + bouton(url, 'Ouvrir ' + APP.NOM) + '</td></tr>' +
    '<tr><td style="padding:12px 24px;border-top:1px solid ' + C.filet + ';color:' + C.gris + ';font-size:12px;' + mono + '">E-mail automatique du lundi au vendredi à ' + Params_nombre('email.heure', 7) + ' h — paramètres email.* de l\'app.</td></tr>' +
    '</table></td></tr></table></body></html>';

  var texte = [sujet, '']
    .concat(remises.length ? ['⚠ REMISE IMMINENTE'].concat(remises.map(function (e) {
      return '- ' + (e.jours === 0 ? 'J0' : 'J-' + e.jours) + ' ' + jr(e.date) + ' ' + e.acheteur + ' — ' + etatPieces(e.pieces) + '. ' + conseilDepot(e) + ' ' + url + '#affaire/' + e.id_affaire;
    })).concat(['']) : [])
    .concat(avisPaca.length ? ['NOUVEAUX AVIS ' + paca].concat(avisPaca.map(function (a) { return '- [' + a.pre_score + '] ' + a.acheteur + ' — ' + a.objet + ' — ' + a.lien; })).concat(['']) : [])
    .concat(avisFrance.length ? ['NOUVEAUX AVIS HORS ' + paca + ' (présentiel à vérifier)'].concat(avisFrance.map(function (a) { return '- [' + a.pre_score + '] ' + a.acheteur + ' — ' + a.objet + ' — ' + a.lien; })).concat(['']) : [])
    .concat(echeances.length ? ['ÉCHÉANCES À 7 JOURS'].concat(echeances.map(function (e) { return '- ' + jr(e.date) + ' ' + e.libelle + ' — ' + e.acheteur; })).concat(['']) : [])
    .concat(relances.length ? ['RELANCES À FAIRE'].concat(relances.map(function (r) { return '- ' + jr(r.date_prevue) + ' ' + r.type + ' — ' + r.acheteur; })).concat(['']) : [])
    .concat(contenu ? [] : ['Rien de nouveau depuis le dernier envoi.', bilanVeille.texte, ''])
    .concat(alertesPrev.length ? ['CA PRÉVISIONNEL : SEUIL DÉPASSÉ'].concat(alertesPrev.map(function (t) { return '- ' + t; })).concat(['']) : [])
    .concat(alerteEst ? ['MODULE ESTIMATION', '- ' + alerteEst, ''] : [])
    .concat(alertesTva.length ? ['TVA ET FACTURES'].concat(alertesTva.map(function (t) { return '- ' + t; })).concat(['']) : [])
    .concat(surveillance.length ? ['À VÉRIFIER : FONCTIONNEMENT DE L\'APP'].concat(surveillance.map(function (s) { return '- ' + s.texte; })).concat(['']) : [])
    .concat(['Ouvrir l\'app : ' + url]).join('\n');

  return { sujet: sujet, html: html, texte: texte, contenu: contenu,
    nombres: { remises: remises.length, avisPaca: avisPaca.length, avisFrance: horsPaca.length, echeances: echeances.length, relances: relances.length } };
}

/**
 * Bilan de la collecte du jour (onglet Journal moteur) : preuve que la veille a tourné.
 * Sans collecte enregistrée le jour de l'envoi : alerte (déclencheur absent ou en erreur).
 */
function Email_bilanVeille_(quand) {
  var jour = jourIso_(quand);
  var lignes = Db_lire(TABLES.JOURNAL_MOTEUR).filter(function (l) {
    var d = date_(l.date) || (l.date ? new Date(l.date) : null);
    return d && !isNaN(d.getTime()) && jourIso_(d) === jour && d <= quand;
  });
  var derniere = function (source) {
    var l = lignes.filter(function (x) { return x.source === source; });
    return l[l.length - 1] || null;
  };
  var boamp = derniere(SOURCE_BOAMP), gmail = derniere(SOURCE_GMAIL);
  if (!boamp) {
    return { alerte: true, texte: 'Aucune collecte de la veille enregistrée aujourd\'hui avant cet envoi : vérifiez les déclencheurs (accueil de l\'app, carte « État du socle »).' };
  }
  var n = function (v) { return Number(v) || 0; };
  var heure = Utilities.formatDate(date_(boamp.date) || new Date(boamp.date), APP.FUSEAU, 'HH:mm').replace(':', ' h ');
  var t = 'Veille de ce matin (' + heure + ') : ' + n(boamp.avis_lus) + ' avis lus au BOAMP — ' + n(boamp.exclus) + ' écartés par les filtres, ' +
    n(boamp.doublons) + ' déjà connus, ' + n(boamp.avis_retenus) + ' nouveau' + (n(boamp.avis_retenus) > 1 ? 'x' : '') +
    (gmail ? ' ; ' + n(gmail.avis_lus) + ' alerte' + (n(gmail.avis_lus) > 1 ? 's' : '') + ' e-mail de plateforme' : '') + '.';
  var erreurs = [boamp, gmail].filter(function (x) { return x && String(x.erreurs || '').trim(); });
  if (erreurs.length) t += ' Erreur : ' + erreurs.map(function (x) { return x.source + ' — ' + x.erreurs; }).join(' ; ');
  return { alerte: !!erreurs.length, texte: t };
}

function Email_urlApp_() {
  var u = Params_texte('app.url', '');
  if (u) return u;
  try { return ScriptApp.getService().getUrl() || ''; } catch (e) { return ''; }
}
