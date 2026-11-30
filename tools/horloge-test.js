// Préchargé par tools/test-dates.js (node -r) : décale « maintenant » à KA_DATE_TEST dans les tests eux-mêmes.
if (process.env.KA_DATE_TEST) {
  const D = Date;
  const decal = new D(process.env.KA_DATE_TEST).getTime() - D.now();
  global.Date = class extends D {
    constructor(...a) { if (a.length) super(...a); else super(D.now() + decal); }
    static now() { return D.now() + decal; }
  };
}
