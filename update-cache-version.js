// Ermittelt die Version aus derselben Dateiliste, die der Service Worker installiert.
// Nach App-Änderungen: node update-cache-version.js
// Prüfung ohne Änderung: node update-cache-version.js --check
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

const swPath = path.join(__dirname, 'sw.js');
const versionLine = /^const C = '(jassrunde-[^']+)';$/m;
const lf = text => text.replace(/\r\n/g, '\n');
const textFile = /\.(?:js|html|css|json|svg|txt|webmanifest)$/i;

function main() {
  const args = process.argv.slice(2);
  if (args.length && !(args.length === 1 && args[0] === '--check')) {
    throw Error('Aufruf: node update-cache-version.js [--check]');
  }
  const worker = lf(fs.readFileSync(swPath, 'utf8'));
  const current = worker.match(versionLine);
  const shell = worker.match(/^const F = (\[.*?\]);$/m);
  if (!current || !shell) throw Error('Cache-Version oder App-Shell-Liste in sw.js fehlt');
  const files = JSON.parse(shell[1]);
  const names = [...new Set(files.map(name => name === './' ? 'index.html' : name))];
  const hash = createHash('sha256');
  const add = (name, content) => {
    // Dateiname und Länge begrenzen die Beiträge eindeutig; Binärdateien bleiben unverändert.
    hash.update(name + '\0' + content.length + '\0');
    hash.update(content);
  };
  // Die eigene Version darf nicht in ihren Fingerabdruck eingehen; jede andere Worker-Änderung schon.
  add('sw.js', Buffer.from(worker.replace(versionLine, "const C = 'jassrunde-VERSION';")));
  for (const name of names) {
    const file = path.join(__dirname, name);
    const bytes = textFile.test(name) ? Buffer.from(lf(fs.readFileSync(file, 'utf8'))) : fs.readFileSync(file);
    add(name, bytes);
  }
  const expected = 'jassrunde-' + hash.digest('hex');
  if (current[1] === expected) {
    console.log('Cache-Version aktuell: ' + expected);
  } else if (args[0] === '--check') {
    throw Error('Cache-Version veraltet. Bitte node update-cache-version.js ausführen und sw.js übernehmen.');
  } else {
    fs.writeFileSync(swPath, worker.replace(versionLine, "const C = '" + expected + "';"));
    console.log('Cache-Version aktualisiert: ' + expected);
  }
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
