/**
 * Lance la suite de tests à des dates sensibles (week-end, fin de mois, fin d'année, nuit),
 * pour repérer les tests qui dépendent du jour où ils tournent. npm run test:dates
 */
const { spawnSync } = require('child_process');
const path = require('path');
const dates = process.argv.slice(2).length ? process.argv.slice(2) : [
  '2026-11-29T10:00:00', // dimanche
  '2026-11-30T08:44:00', // lundi
  '2026-12-31T23:30:00', // veille du changement d'année, tard
  '2027-01-01T00:30:00', // 1er janvier
  '2027-02-28T12:00:00', // fin février
  '2027-03-31T22:00:00', // fin de trimestre, soir
  '2027-04-30T09:00:00', // échéance URSSAF
  '2027-07-14T09:00:00', // jour férié, milieu d'année
  '2027-12-26T09:00:00'  // dimanche de fin d'année
];
let ko = 0;
dates.forEach((d) => {
  const r = spawnSync(process.execPath, ['-r', path.join(__dirname, 'horloge-test.js'), path.join(__dirname, 'test-socle.js')],
    { env: Object.assign({}, process.env, { KA_DATE_TEST: d }), encoding: 'utf8' });
  const sortie = (r.stdout || '') + (r.stderr || '');
  const bilan = (sortie.match(/\d+\/\d+ tests réussis/) || ['?'])[0];
  const echecs = sortie.split('\n').filter((l) => /ÉCHEC/.test(l));
  console.log(d + ' : ' + bilan + (echecs.length ? '\n  ' + echecs.join('\n  ') : ''));
  if (r.status !== 0 || echecs.length) ko++;
});
process.exit(ko ? 1 : 0);
