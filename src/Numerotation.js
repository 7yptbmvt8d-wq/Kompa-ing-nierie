/**
 * Contrôle de la numérotation des factures (30/11/2026) : numéros chronologiques, continus, sans doublon
 * (art. 242 nonies A de l'annexe II du CGI). Séries reconnues : préfixe + numéro final (« F-2027-003 »).
 * Une facture annulée garde son numéro : elle compte comme présente (pas de trou).
 */

/** Séries de numéros : { préfixe: [{ n, numero, date (Date|null) }] } (numéros sans chiffre final ignorés). */
function Numerotation_series_() {
  var series = {};
  Db_lire(TABLES.FACTURES).forEach(function (f) {
    var num = String(f.numero || '').trim();
    var m = num.match(/^(.*?)(\d+)$/);
    if (!m) return;
    var pre = m[1].toUpperCase();
    (series[pre] = series[pre] || []).push({ n: Number(m[2]), largeur: m[2].length, numero: num, date: date_(f.date) });
  });
  return series;
}

/**
 * Anomalies : [{ type: 'doublon'|'trou'|'ordre', texte }] et prochain numéro de chaque série.
 * Seules les séries d'au moins 2 factures sont contrôlées.
 */
function Numerotation_controle() {
  var series = Numerotation_series_(), anomalies = [], prochains = [];
  Object.keys(series).sort().forEach(function (pre) {
    var l = series[pre].slice().sort(function (a, b) { return a.n - b.n; });
    var der = l[l.length - 1];
    var fmt = function (n) { var s = String(n); while (s.length < der.largeur) s = '0' + s; return pre + s; };
    var recente = l.reduce(function (m, x) { return x.date && (!m || x.date > m) ? x.date : m; }, null);
    prochains.push({ serie: pre, numero: fmt(der.n + 1), recente: recente ? jourIso_(recente) : '' });
    if (l.length < 2) return;
    // Doublons
    var vus = {};
    l.forEach(function (x) {
      if (vus[x.n]) anomalies.push({ type: 'doublon', texte: 'Numéro de facture en double : ' + x.numero + '.' });
      vus[x.n] = true;
    });
    // Trous (entre le plus petit et le plus grand numéro de la série)
    var manquants = [];
    for (var n = l[0].n + 1; n < der.n; n++) if (!vus[n]) manquants.push(fmt(n));
    if (manquants.length) {
      anomalies.push({ type: 'trou', texte: 'Numéro(s) manquant(s) dans la série ' + pre + '… : ' + manquants.slice(0, 5).join(', ') +
        (manquants.length > 5 ? ' (+ ' + (manquants.length - 5) + ')' : '') + '. Une facture émise puis supprimée doit être annulée par un avoir, pas effacée.' });
    }
    // Ordre : un numéro plus grand daté avant un numéro plus petit
    for (var i = 1; i < l.length; i++) {
      if (l[i].date && l[i - 1].date && aujourdhui_(l[i].date) < aujourdhui_(l[i - 1].date)) {
        anomalies.push({ type: 'ordre', texte: 'Facture ' + l[i].numero + ' datée avant la ' + l[i - 1].numero + ' : la numérotation doit suivre l\'ordre des dates.' });
        break;
      }
    }
  });
  // Série de la facture la plus récente en tête (celle en cours)
  prochains.sort(function (a, b) { return String(b.recente).localeCompare(String(a.recente)); });
  return { anomalies: anomalies, prochains: prochains };
}

/** Textes d'alerte (accueil, e-mail). */
function Numerotation_alertes_() {
  return Numerotation_controle().anomalies.map(function (a) { return a.texte; });
}
