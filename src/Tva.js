/**
 * Franchise en base de TVA (art. 293 B du CGI) — suivi et bascule (30/11/2026).
 *
 * Règles (prestations de services, seuils en paramètres) :
 *  - CA encaissé de l'année précédente > seuil de base (37 500 €) : TVA due depuis le 1er janvier ;
 *  - CA de l'année > seuil majoré (41 250 €) : TVA due dès le jour du dépassement (encaissement qui le provoque) ;
 *  - CA de l'année > seuil de base, sans dépasser le majoré : franchise gardée cette année, perdue au 1er janvier suivant.
 * CA = encaissements HT (factures non annulées), comme pour l'URSSAF.
 */

var TVA_TAUX_NORMAL = 20;

/** Encaissements HT non annulés : [{ date (Date), montant, numero, date_facture, tva }]. */
function Tva_encaissements_() {
  return Db_lire(TABLES.FACTURES).filter(function (f) {
    return f.qonto_statut !== 'annulée' && date_(f.date_encaissement) && montant_(f.montant_encaisse) > 0;
  }).map(function (f) {
    return { date: aujourdhui_(date_(f.date_encaissement)), montant: montant_(f.montant_encaisse), numero: String(f.numero || ''),
      date_facture: date_(f.date), tva: montant_(f.montant_tva) };
  }).sort(function (a, b) { return a.date - b.date; });
}

/**
 * État de la franchise pour l'année de `quand` :
 * { annee, base, majore, caPrecedent, ca, etat: 'franchise'|'perdue au 1er janvier'|'due', depuis (aaaa-mm-jj), motif,
 *   resteBase, resteMajore, alerte (≥ seuil.alerte_pct du seuil de base), prevision: [textes], sansTva: [n° de facture] }
 */
function Tva_etat(quand) {
  var auj = aujourdhui_(quand), an = auj.getFullYear();
  var base = Params_nombre('seuil.tva_franchise', 37500), majore = Params_nombre('seuil.tva_majore', 41250);
  var enc = Tva_encaissements_();
  var caPrec = 0, ca = 0, dateMajore = null;
  enc.forEach(function (e) {
    var y = e.date.getFullYear();
    if (y === an - 1) caPrec += e.montant;
    if (y === an && e.date <= auj) {
      ca += e.montant;
      if (!dateMajore && ca > majore + 0.005) dateMajore = e.date;
    }
  });
  var etat = 'franchise', depuis = '', motif = '';
  if (base && caPrec > base + 0.005) {
    etat = 'due'; depuis = an + '-01-01';
    motif = 'CA ' + (an - 1) + ' de ' + Courriers_euros_(caPrec) + ', au-delà du seuil de ' + Courriers_euros_(base);
  } else if (majore && dateMajore) {
    etat = 'due'; depuis = jourIso_(dateMajore);
    motif = 'seuil majoré de ' + Courriers_euros_(majore) + ' dépassé le ' + Utilities.formatDate(dateMajore, APP.FUSEAU, 'dd/MM/yyyy');
  } else if (base && ca > base + 0.005) {
    etat = 'perdue au 1er janvier'; depuis = (an + 1) + '-01-01';
    motif = 'CA ' + an + ' de ' + Courriers_euros_(ca) + ', au-delà du seuil de ' + Courriers_euros_(base);
  }
  // Prévision : encaissements certains (affaires gagnées) de l'année et de la suivante
  var prevision = [];
  try {
    var p = Previsionnel_ca(auj);
    var cert = function (y) { var l = p.annees.filter(function (x) { return x.annee === y; })[0]; return l ? l.certain : 0; };
    if (etat === 'franchise' && majore && cert(an) > majore + 0.005) prevision.push('Encaissements prévus ' + an + ' : ' + Courriers_euros_(cert(an)) + ', au-delà du seuil majoré : TVA due dès le jour du dépassement.');
    else if (etat === 'franchise' && base && cert(an) > base + 0.005) prevision.push('Encaissements prévus ' + an + ' : ' + Courriers_euros_(cert(an)) + ', au-delà du seuil de base : franchise perdue au 1er janvier ' + (an + 1) + '.');
    if (etat !== 'due' && majore && cert(an + 1) > majore + 0.005) prevision.push('Encaissements prévus ' + (an + 1) + ' : ' + Courriers_euros_(cert(an + 1)) + ', au-delà du seuil majoré.');
  } catch (e) { /* prévisionnel indisponible : pas de prévision */ }
  // Contrôle : factures émises depuis la bascule sans TVA
  var sansTva = [];
  if (etat === 'due') {
    var dDepuis = date_(depuis);
    Db_lire(TABLES.FACTURES).forEach(function (f) {
      var df = date_(f.date);
      if (f.qonto_statut === 'annulée' || !df || aujourdhui_(df) < dDepuis || !f.numero) return;
      if (!(montant_(f.montant_tva) > 0)) sansTva.push(String(f.numero));
    });
  }
  var pct = Params_nombre('seuil.alerte_pct', 80) / 100;
  return {
    annee: an, base: base, majore: majore, caPrecedent: arrondi_(caPrec), ca: arrondi_(ca), etat: etat, depuis: depuis, motif: motif,
    resteBase: arrondi_(base - ca), resteMajore: arrondi_(majore - ca), alerte: etat === 'franchise' && base > 0 && ca >= base * pct,
    prevision: prevision, sansTva: sansTva, taux: TVA_TAUX_NORMAL
  };
}

/** Mention TVA des courriers et factures : franchise ou TVA en sus. */
function Tva_mention_(quand) {
  var e = null;
  try { e = Tva_etat(quand); } catch (x) { e = null; }
  return e && e.etat === 'due' ? 'TVA en sus au taux de ' + TVA_TAUX_NORMAL + ' %' : 'TVA non applicable, art. 293 B du CGI';
}

/** Alertes pour l'accueil, le téléphone et l'e-mail du matin : [texte]. */
function Tva_alertes_(quand) {
  var e = Tva_etat(quand), out = [];
  var jma = function (iso) { var m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[3] + '/' + m[2] + '/' + m[1] : iso; };
  if (e.etat === 'due') {
    out.push('TVA due depuis le ' + jma(e.depuis) + ' (' + e.motif + ') : factures avec TVA ' + e.taux + ' %, déclarations de TVA. Marche à suivre : Finances › URSSAF, CFE et TVA.');
    if (e.sansTva.length) out.push('Facture(s) sans TVA émise(s) depuis la bascule : ' + e.sansTva.join(', ') + '. À corriger par une facture rectificative ou un avoir.');
  } else if (e.etat === 'perdue au 1er janvier') {
    out.push('Franchise de TVA perdue au 1er janvier ' + (e.annee + 1) + ' (' + e.motif + ') : préparez la facturation avec TVA. Au-delà de ' +
      Courriers_euros_(e.majore) + ' encaissés en ' + e.annee + ', la TVA est due dès le jour du dépassement.');
  } else if (e.alerte) {
    out.push('Franchise de TVA : ' + Courriers_euros_(e.ca) + ' encaissés en ' + e.annee + ', plus que ' + Courriers_euros_(Math.max(e.resteBase, 0)) +
      ' avant le seuil de ' + Courriers_euros_(e.base) + ' (et ' + Courriers_euros_(Math.max(e.resteMajore, 0)) + ' avant le seuil majoré : TVA due dès le dépassement).');
  }
  return out;
}
