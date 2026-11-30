/**
 * Surveillance technique (30/11/2026) : ce qui peut casser sans bruit.
 *  - Déploiement : une version plus récente est publiée sur GitHub mais l'app n'a pas été mise à jour
 *    depuis plus d'une heure (le plus souvent : autorisation clasp expirée, déploiement automatique en échec).
 *  - Sauvegarde hebdomadaire : dernière copie de plus de 8 jours, ou échec de la dernière tentative.
 * Résultat mémorisé 1 h (une lecture GitHub au plus par heure). Aucune donnée n'est envoyée : simple lecture
 * du numéro de version publié (package.json du dépôt public).
 */

var SURV_PROP_ECART = 'KA_DEPOT_ECART';
var SURV_PROP_SAUVEGARDE = 'KA_DERNIERE_SAUVEGARDE';
var SURV_PROP_SAUVEGARDE_ERREUR = 'KA_SAUVEGARDE_ERREUR';
var SURV_URL_VERSION = 'https://raw.githubusercontent.com/7yptbmvt8d-wq/Kompa-ing-nierie/claude/amazing-cray-l4l2w9/package.json';

/** Alertes de surveillance : [{ cle, texte }]. */
function Surveillance_alertes_(quand) {
  var cache = null, cle = 'surveillance|' + APP.VERSION;
  try { cache = CacheService.getScriptCache(); } catch (e) { cache = null; }
  if (cache && !quand) {
    try { var c = cache.get(cle); if (c) return JSON.parse(c); } catch (e) { /* recalcul */ }
  }
  var out = [];
  try { var dep = Surveillance_deploiement_(quand); if (dep) out.push(dep); } catch (e) { console.error('Surveillance déploiement : ' + e.message); }
  try { var sau = Surveillance_sauvegarde_(quand); if (sau) out.push(sau); } catch (e) { console.error('Surveillance sauvegarde : ' + e.message); }
  if (cache && !quand) { try { cache.put(cle, JSON.stringify(out), 3600); } catch (e) { /* sans cache */ } }
  return out;
}

/** -1, 0 ou 1 selon que la version a est antérieure, égale ou postérieure à b (« 1.10.2 »). */
function Surveillance_comparer_(a, b) {
  var x = String(a || '').split('.').map(Number), y = String(b || '').split('.').map(Number);
  for (var i = 0; i < Math.max(x.length, y.length); i++) {
    var d = (x[i] || 0) - (y[i] || 0);
    if (d) return d > 0 ? 1 : -1;
  }
  return 0;
}

/** Version publiée sur GitHub, '' si illisible (réseau, dépôt déplacé). */
function Surveillance_versionPubliee_() {
  var url = Params_texte('app.url_version_depot', SURV_URL_VERSION);
  if (!url || /^non$/i.test(url)) return '';
  var r = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true });
  if (r.getResponseCode() !== 200) return '';
  var v = (JSON.parse(r.getContentText() || '{}') || {}).version;
  return /^\d+\.\d+\.\d+$/.test(String(v || '')) ? String(v) : '';
}

function Surveillance_deploiement_(quand) {
  var props = PropertiesService.getScriptProperties();
  var publiee = Surveillance_versionPubliee_();
  if (!publiee || Surveillance_comparer_(publiee, APP.VERSION) <= 0) { props.deleteProperty(SURV_PROP_ECART); return null; }
  var maintenant = quand || new Date();
  var ecart = null;
  try { ecart = JSON.parse(props.getProperty(SURV_PROP_ECART) || 'null'); } catch (e) { ecart = null; }
  if (!ecart || ecart.version !== publiee) {
    ecart = { version: publiee, depuis: maintenant.toISOString() };
    props.setProperty(SURV_PROP_ECART, JSON.stringify(ecart));
  }
  // Un déploiement normal prend une minute : au-delà d'une heure, il a échoué
  if (maintenant - new Date(ecart.depuis) < 3600000) return null;
  return { cle: 'deploiement', texte: 'La mise à jour v' + publiee + ' n\'a pas pu être installée : l\'app tourne encore en v' + APP.VERSION +
    '. Cause habituelle : autorisation de déploiement (clasp) expirée. Demandez à Claude de refaire la connexion clasp (docs/bascule-compte.md, étape E).' };
}

/** À appeler par sauvegardeHebdo : succès (date) ou échec (message). */
function Surveillance_noterSauvegarde_(erreur) {
  var props = PropertiesService.getScriptProperties();
  if (erreur) { props.setProperty(SURV_PROP_SAUVEGARDE_ERREUR, JSON.stringify({ date: new Date().toISOString(), message: String(erreur) })); return; }
  props.setProperty(SURV_PROP_SAUVEGARDE, new Date().toISOString());
  props.deleteProperty(SURV_PROP_SAUVEGARDE_ERREUR);
}

/** Date de la dernière copie dans le dossier des sauvegardes (classeurs d'avant cette surveillance). */
function Surveillance_derniereCopie_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty(APP.PROP_DOSSIER_SAUVEGARDES_ID);
  if (!id) return null;
  var it = DriveApp.getFolderById(id).getFiles(), der = null;
  while (it.hasNext()) {
    var f = it.next();
    var nom = String(f.getName());
    if (nom.indexOf(APP.CLASSEUR) !== 0 && nom.indexOf(APP.CLASSEUR.replace(/^Kartes/, APP.ANCIEN_NOM)) !== 0) continue; // copies d'avant le renommage
    var d = f.getDateCreated();
    if (!der || d > der) der = d;
  }
  if (der) props.setProperty(SURV_PROP_SAUVEGARDE, new Date(der).toISOString());
  return der;
}

function Surveillance_sauvegarde_(quand) {
  var maintenant = quand || new Date();
  var props = PropertiesService.getScriptProperties();
  var declenchee = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'sauvegardeHebdo'; });
  if (!declenchee) return { cle: 'sauvegarde', texte: 'La sauvegarde hebdomadaire n\'est pas programmée : ouvrez l\'éditeur Apps Script et lancez installer() une fois.' };
  var err = null;
  try { err = JSON.parse(props.getProperty(SURV_PROP_SAUVEGARDE_ERREUR) || 'null'); } catch (e) { err = null; }
  if (err) return { cle: 'sauvegarde', texte: 'La dernière sauvegarde hebdomadaire a échoué (' + String(err.message).slice(0, 160) + ').' };
  var der = props.getProperty(SURV_PROP_SAUVEGARDE) ? new Date(props.getProperty(SURV_PROP_SAUVEGARDE)) : Surveillance_derniereCopie_();
  if (!der) {
    // Jamais sauvegardé : alerte seulement si l'installation date de plus de 8 jours
    var debut = date_(Params_texte('fiscal.debut_suivi', ''));
    if (!debut || maintenant - debut < 8 * 86400000) return null;
    return { cle: 'sauvegarde', texte: 'Aucune sauvegarde du classeur trouvée dans le dossier « ' + APP.DOSSIER_SAUVEGARDES + ' ».' };
  }
  var jours = Math.floor((maintenant - der) / 86400000);
  if (jours <= 8) return null;
  return { cle: 'sauvegarde', texte: 'Dernière sauvegarde du classeur il y a ' + jours + ' jours (le ' + Utilities.formatDate(der, APP.FUSEAU, 'dd/MM/yyyy') +
    ') : la sauvegarde hebdomadaire ne tourne plus. Lancez installer() dans l\'éditeur Apps Script pour la reprogrammer.' };
}
