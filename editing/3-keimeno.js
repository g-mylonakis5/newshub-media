'use strict';

// Βήμα 3 — λόγος σε κείμενο, με τον χρόνο κάθε λέξης.
//
// Η δουλειά γίνεται στο whisper.py· εδώ μόνο το καλούμε και μετράμε.
// Χωρίς αυτό το βήμα, το ψαλίδι του βήματος 4 δεν έχει πού να πατήσει:
// οι παύσεις βρίσκονται με κατώφλι, τα «εεε» όμως χρειάζονται λέξεις.
//
// ΠΟΣΟ ΑΡΓΕΙ: μετρημένο σε αυτό το μηχάνημα, «medium» σε επεξεργαστή
// θέλει περίπου διπλάσιο χρόνο από τη διάρκεια του ήχου — 47 λεπτά ήχου
// πήραν 87 λεπτά. Το «large-v3» περίπου διπλάσια από αυτά.
//
//   node editing/3-keimeno.js <wav> [φάκελος] [--montelo large-v3]

const fs = require('fs');
const path = require('path');

const E = require('./ergaleia.js');

function apomagnitofonise(eisodos, exodos, montelo = 'medium') {
  E.trexe(E.python(), [
    path.join(__dirname, 'whisper.py'), eisodos, exodos, montelo,
  ]);
}

function main() {
  const eisodos = process.argv[2];
  if (!eisodos || !fs.existsSync(eisodos)) {
    console.error('Πες μου ποιο wav: node editing/3-keimeno.js <wav>');
    process.exit(1);
  }

  const ergasia = (process.argv[3] && !process.argv[3].startsWith('--'))
    ? process.argv[3] : path.dirname(eisodos);
  const exodos = path.join(ergasia, '3-lexeis.json');

  const i = process.argv.indexOf('--montelo');
  const montelo = i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : 'medium';

  E.vima(3, 'Λόγος σε κείμενο');

  const d = E.diarkeia(eisodos);
  console.log(`${E.lepta(d)} ήχου με μοντέλο «${montelo}».`);
  console.log(`Υπολόγισε γύρω στα ${Math.round(d * 2 / 60)}′ — πήγαινε για καφέ.\n`);

  apomagnitofonise(eisodos, exodos, montelo);

  const j = JSON.parse(fs.readFileSync(exodos, 'utf8'));
  const lexeis = j.segments.reduce((s, x) => s + x.words.length, 0);
  const asafeis = j.segments
    .flatMap((x) => x.words)
    .filter((w) => w.p < 0.5).length;

  console.log(`\nΒγήκε: ${exodos}`);
  console.log(`  λέξεις          : ${lexeis}`);
  console.log(`  αβέβαιες (<50%) : ${asafeis}`
    + ` (${lexeis ? (100 * asafeis / lexeis).toFixed(1) : 0}%)`);

  return { arxeio: exodos, lexeis, asafeis };
}

if (require.main === module) main();

module.exports = { apomagnitofonise, main };
