const { test: base, expect } = require('@playwright/test');

// Uncaught exceptions in the real browser must fail a test.
const test = base.extend({
  page: async ({ page }, use) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    // Verstösse gegen die Sicherheitsrichtlinie werfen keinen Fehler, darum eigens melden.
    page.on('console', message => { if (message.text().startsWith('CSP: ')) errors.push(message.text()); });
    await page.addInitScript(() => document.addEventListener('securitypolicyviolation',
      event => console.error('CSP: ' + event.violatedDirective + ' ' + event.blockedURI)));
    // Reproducible cards and bot choices, without replacing real Web Crypto.
    await page.addInitScript(() => {
      let seed = 20261230;
      Math.random = () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
      };
    });
    await use(page);
    expect(errors, 'Uncaught browser errors').toEqual([]);
  },
});

const action = (page, name) => page.locator('[data-a="' + name + '"]');
const hand = page => page.locator('.hand button');
async function openHome(page) {
  await page.goto('./');
  const install = page.getByRole('button', { name: 'Weiter zum Spiel' });
  if (await install.isVisible()) {
    await install.click();
    await expect(page.getByRole('dialog')).not.toBeVisible();
  }
  await expect(page.getByRole('heading', { name: 'Karten-Spiel' })).toBeVisible();
  await expect(action(page, 'solo')).toBeEnabled();
}
async function startSolo(page, game) {
  await openHome(page);
  const selection = page.locator('[data-a="game"][data-v="' + game + '"]');
  await selection.click();
  await expect(selection).toHaveAttribute('aria-pressed', 'true');
  await page.getByLabel('Dein Name').fill('CI Test');
  await action(page, 'solo').click();
  await expect(page.getByRole('heading', { name: 'Dein Tisch' })).toBeVisible();
  await expect(page.locator('.seat').filter({ hasText: 'CI Test' })).toBeVisible();
  await action(page, 'start').click();
  await expect.poll(() => page.evaluate(() =>
    JSON.parse(localStorage.getItem('jass-host') || '{}').S?.g)).toBe(game);
}
test('Startseite, Installationsdialog, Regeln und fehlerhafte Tischnummer', async ({ page }) => {
  const response = await page.goto('./');
  expect(response?.status()).toBe(200);
  await expect(page.getByRole('dialog', { name: 'Das Karten-Spiel als App auf deinem Handy.' })).toBeVisible();
  await page.getByRole('button', { name: 'Weiter zum Spiel' }).click();
  await expect(page.getByRole('dialog')).not.toBeVisible();
  await expect(page.getByRole('heading', { name: 'Karten-Spiel' })).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  await page.getByRole('button', { name: 'Spielregeln' }).click();
  await expect(page.getByRole('dialog', { name: 'Spielregeln' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).not.toBeVisible();
  await page.getByLabel('Tischnummer').fill('12');
  await action(page, 'join').click();
  await expect(page.locator('#toast')).toContainText('sechs Ziffern');
  await expect(page.getByRole('heading', { name: 'Karten-Spiel' })).toBeVisible();
});
test('Untere Leiste: antippen und ziehen', async ({ page }) => {
  await openHome(page);
  const bar = page.getByRole('navigation', { name: 'Hauptmenü' });
  await expect(bar.getByRole('button')).toHaveText(['Spielen', 'Regeln', 'App installieren']);
  await expect(bar).toHaveAttribute('data-i', '0');
  await action(page, 'install').click();
  await expect(bar).toHaveAttribute('data-i', '2');
  await page.getByRole('button', { name: 'Weiter zum Spiel' }).click();
  await expect(bar).toHaveAttribute('data-i', '0');
  const from = await action(page, 'dock-play').boundingBox(), to = await action(page, 'rules').boundingBox();
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 8 });
  await page.mouse.up();
  await expect(page.getByRole('dialog', { name: 'Spielregeln' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).not.toBeVisible();
  await expect(bar).toHaveAttribute('data-i', '0');
});
for (const [game, count] of [['schieber', 9], ['sepp', 7], ['hose', 3]]) {
  test(game + ': Tisch eröffnen und Karten erhalten', async ({ page }) => {
    await startSolo(page, game);
    await expect(hand(page)).toHaveCount(count);
    await expect(hand(page).first()).toHaveAttribute('aria-label', /.+/);
  });
}
test('Schieber: Trumpf/Ausspiel, Karte spielen und gespeicherte Runde fortsetzen', async ({ page }) => {
  await startSolo(page, 'schieber');
  await expect(hand(page)).toHaveCount(9);
  // Either the human selects trump or the bots do; wait for an actual legal human turn.
  const mode = action(page, 'mode').first();
  const tip = action(page, 'tip');
  await expect(mode.or(tip).first()).toBeVisible({ timeout: 25000 });
  if (await mode.isVisible()) await mode.click();
  await expect(tip).toBeVisible({ timeout: 25000 });
  await tip.click();
  const play = action(page, 'play-selected');
  await expect(play).toBeVisible();
  await play.click();
  await expect(hand(page)).toHaveCount(8);
  await page.reload();
  await expect(action(page, 'resume')).toBeVisible();
  await action(page, 'resume').click();
  await expect(hand(page)).toHaveCount(8);
});
test('PWA: nach Erstladen ohne Netzwerk starten', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'Offline-Service-Worker wird auf Chromium geprüft.');
  await openHome(page);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  const cached = await page.evaluate(async () => {
    const cacheName = (await caches.keys()).find(key => key.startsWith('jassrunde-'));
    if (!cacheName) return [];
    return (await (await caches.open(cacheName)).keys()).map(request => new URL(request.url).pathname);
  });
  expect(cached).toEqual(expect.arrayContaining([
    '/jassrunde/', '/jassrunde/engine.js', '/jassrunde/ui.js', '/jassrunde/cards.js'
  ]));
  await context.setOffline(true);
  try {
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: 'Karten-Spiel' })).toBeVisible();
    await action(page, 'solo').click();
    await action(page, 'start').click();
    await expect(hand(page)).toHaveCount(9);
  } finally {
    await context.setOffline(false);
  }
});
