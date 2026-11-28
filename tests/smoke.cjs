// Test de fumée : ouvre le jeu dans Chrome sans tête, parcourt toutes les pages et joue un peu.
// Usage : node tests/smoke.cjs [dossier-captures]
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

(async () => {
  const shots = process.argv[2] || '/tmp/pellicule-shots';
  fs.mkdirSync(shots, { recursive: true });
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--allow-file-access-from-files'] });
  const page = await browser.newPage({ viewport: { width: 1360, height: 900 } });
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  const url = 'file://' + path.resolve(__dirname, '..', 'index.html');
  const t0 = Date.now();
  await page.goto(url);
  await page.waitForFunction(() => window.Pellicule && window.Pellicule.Cat && window.Pellicule.Cat.ready, null, { timeout: 60000 });
  console.log('chargement', Date.now() - t0, 'ms', await page.evaluate(() => ({ load: Pellicule.Cat.loadMs, total: Pellicule.Cat.total, films: Pellicule.Cat.films.length, people: Pellicule.Cat.people.length, boosters: Pellicule.Cat.boosters.map(b => b.id + ':' + b.count).join(' '), albums: Pellicule.Cat.albums.length, byR: Pellicule.Cat.countByRarity })));
  const shot = async (name) => { await page.waitForTimeout(400); await page.screenshot({ path: path.join(shots, name + '.png') }); };
  await shot('01-accueil');

  // ouvre un booster gratuit (page d'ouverture comme Kyara)
  await page.click('#openSel');
  await page.waitForSelector('.open-page .pk');
  await shot('02-booster-ferme');
  await page.click('.open-page .pk', { force: true });
  await page.waitForSelector('.reveal');
  await page.waitForTimeout(600);
  await shot('03a-revelation-dos');
  await page.click('.reveal', { force: true });
  await page.waitForTimeout(900);
  await shot('03b-revelation-carte');
  for (let k = 0; k < 3; k++) { await page.click('.reveal', { force: true }); await page.waitForTimeout(700); }
  await shot('03b2-miniatures');
  await page.click('.thumbs button.th[data-v="0"]', { force: true });
  await page.waitForTimeout(500);
  await shot('03b3-revoir-miniature');
  const thumbs = await page.$$eval('.thumbs button.th', (x) => x.length);
  console.log('miniatures révélées:', thumbs);
  await page.click('#all');
  await page.waitForTimeout(800);
  await shot('03c-resume');
  await page.click('text=Changer de booster');
  await page.waitForTimeout(500);
  // ×5
  await page.goto(url + '#/ouvrir/films');
  await page.waitForSelector('.open-page .mult');
  await page.click('.mult button[data-m="5"]');
  await page.click('#go');
  await page.waitForSelector('.grid-reveal');
  await page.click('#all'); await page.waitForTimeout(2200);
  await shot('03d-x5-resume');
  await page.goto(url + '#/');

  // ouvre 30 boosters par script pour remplir la collection
  await page.evaluate(() => {
    const S = Pellicule.State, B = Pellicule;
    S.data.stock.n = 200; S.data.popcorn = 5000;
    for (let i = 0; i < 60; i++) B.Boosters.open(B.Cat.boosterById[i % 3 ? 'mix' : 'films'], 'free');
  });
  const pages = ['#/collection', '#/collection/albums', '#/marche', '#/marche/vendre', '#/marche/encheres', '#/marche/echanges', '#/marche/activite',
    '#/missions', '#/jouer', '#/profil', '#/renaissance', '#/raretes', '#/infos', '#/catalogue', '#/booster/acteurs', '#/wiki', '#/reglages'];
  let i = 4;
  for (const h of pages) {
    await page.goto(url + h);
    await page.waitForFunction(() => window.Pellicule.Cat.ready, null, { timeout: 60000 });
    await page.waitForTimeout(300);
    await shot(String(i++).padStart(2, '0') + '-' + h.replace(/[#/]+/g, '-').replace(/^-/, ''));
  }
  // fiches : un film possédé, une personne non possédée
  const ids = await page.evaluate(() => {
    const own = Object.keys(Pellicule.State.data.cards);
    const film = own.find(id => id[0] === 'f' && Pellicule.Cat.byId[id].cast.length > 2) || own[0];
    const locked = Pellicule.Cat.films.find(p => !Pellicule.State.owned(p.id) && p.rarity >= 4).id;
    return { film, locked };
  });
  for (const [k, id] of Object.entries(ids)) {
    await page.goto(url + '#/fiche/' + id); await page.waitForFunction(() => window.Pellicule.Cat.ready); await page.waitForTimeout(300);
    await shot(String(i++).padStart(2, '0') + '-fiche-' + k);
  }
  // jeux
  for (const g of ['quel-film', 'casting', 'populaire', 'chrono', 'memoire', 'pellicule21', 'raid', 'main']) {
    await page.goto(url + '#/jouer/' + g); await page.waitForFunction(() => window.Pellicule.Cat.ready); await page.waitForTimeout(3500);
    await shot(String(i++).padStart(2, '0') + '-jeu-' + g);
  }
  // raid complet + main du jour
  await page.goto(url + '#/jouer/raid'); await page.waitForFunction(() => window.Pellicule.Cat.ready);
  const picks = await page.$$('.picker [data-pick]');
  for (let k = 0; k < 5; k++) { const p = await page.$$('.picker [data-pick]'); await p[k].click(); }
  await page.click('#go'); await page.waitForTimeout(9000);
  await shot(String(i++).padStart(2, '0') + '-raid-fin');
  await page.goto(url + '#/jouer/main'); await page.waitForFunction(() => window.Pellicule.Cat.ready);
  await page.click('#stop'); await page.waitForTimeout(500);
  await shot(String(i++).padStart(2, '0') + '-main-fin');
  // mobile
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(url + '#/'); await page.waitForFunction(() => window.Pellicule.Cat.ready); await page.waitForTimeout(500);
  await shot(String(i++).padStart(2, '0') + '-mobile-accueil');
  await page.goto(url + '#/collection'); await page.waitForFunction(() => window.Pellicule.Cat.ready); await page.waitForTimeout(500);
  await shot(String(i++).padStart(2, '0') + '-mobile-collection');

  console.log('état', await page.evaluate(() => ({ uniques: Pellicule.State.uniqueCount(), pop: Pellicule.State.data.popcorn, tickets: Pellicule.State.data.tickets, claim: Pellicule.Missions.claimableCount() })));
  console.log(errors.length ? 'ERREURS:\n' + errors.join('\n') : 'Aucune erreur JS');
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
