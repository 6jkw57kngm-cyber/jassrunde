const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

// Isolierte Kopie: Tests dürfen weder die Arbeitsdateien noch ihren Cache-Stand ändern.
const files = ['index.html', 'style.css', 'engine.js', 'cards.js', 'net.js',
  'motion.js', 'ui.js', 'peerjs.min.js', 'icon.png', 'icon-192.png', 'manifest.json'];
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jass-cache-version-'));
const sw = path.join(dir, 'sw.js');
const readSW = () => fs.readFileSync(sw, 'utf8');
const getVersion = () => readSW().match(/^const C = '(jassrunde-[0-9a-f]{64})';$/m)?.[1];
const run = (...args) => spawnSync(process.execPath,
  [path.join(dir, 'update-cache-version.js'), ...args], { encoding: 'utf8' });
const passes = result => assert.equal(result.status, 0, result.stderr || result.stdout);
const stale = () => {
  const original = readSW();
  const result = run('--check');
  assert.notEqual(result.status, 0, 'CI muss eine alte Cache-Version ablehnen');
  assert.match(result.stderr, /update-cache-version\.js/);
  assert.equal(readSW(), original, '--check darf sw.js nicht ändern');
};

try {
  for (const name of [...files, 'sw.js', 'update-cache-version.js']) {
    fs.copyFileSync(path.join(__dirname, name), path.join(dir, name));
  }
  // Bewusst falsche Version; die Generierung muss sie ersetzen.
  fs.writeFileSync(sw, readSW().replace(/^const C = '[^']+';$/m, "const C = 'jassrunde-0';"));
  stale();
  passes(run());
  const base = readSW(), version = getVersion();
  assert.ok(version, 'Cache-Version ist ein SHA-256-Fingerabdruck');
  passes(run('--check'));
  passes(run());
  assert.equal(readSW(), base, 'Unveränderte App ergibt dieselbe Version');

  for (const name of [...files, 'sw.js']) {
    const file = path.join(dir, name), original = fs.readFileSync(file);
    fs.appendFileSync(file, '\n');
    // Eine reine Änderung des Cache-Workers muss ebenso einen neuen Cache erzeugen.
    stale();
    passes(run());
    assert.notEqual(getVersion(), version, name + ' muss die Cache-Version ändern');
    passes(run('--check'));
    fs.writeFileSync(file, original);
    fs.writeFileSync(sw, base);
  }

  // Unterschiedliche Git-Checkout-Zeilenenden dürfen Windows und Linux nicht entzweien.
  for (const name of [...files.filter(name => !name.endsWith('.png')), 'sw.js']) {
    const file = path.join(dir, name);
    fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(/\r?\n/g, '\r\n'));
  }
  passes(run('--check'));
  console.log('Qualität OK: Cache-Version erfasst alle App-Ressourcen, ist reproduzierbar und erkennt veraltete Versionen');
} finally {
  for (const name of [...files, 'sw.js', 'update-cache-version.js']) {
    fs.rmSync(path.join(dir, name), { force: true });
  }
  fs.rmdirSync(dir);
}
