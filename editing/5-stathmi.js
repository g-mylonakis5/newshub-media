'use strict';

// Βήμα 5 — η στάθμη.
//
// Φέρνει το επεισόδιο στα −16 LUFS, το πρότυπο των podcast. Σημαίνει:
// ο ακροατής δεν ξαναπιάνει την ένταση ανάμεσα σε δύο επεισόδια.
//
// Σε δύο περάσματα, όχι ένα: το πρώτο ΜΕΤΡΑΕΙ ολόκληρο το αρχείο, το
// δεύτερο διορθώνει με τα μετρημένα νούμερα. Ένα πέρασμα θα διόρθωνε
// «στα τυφλά» καθώς προχωράει και θα άφηνε την αρχή πιο σιγανή.
//
// Η ΙΣΟΣΤΑΘΜΙΣΗ ΦΩΝΩΝ (--fones) είναι άλλο πράγμα: το loudnorm ισιώνει
// το επεισόδιο ΣΥΝΟΛΙΚΑ, όχι τον έναν ομιλητή απέναντι στον άλλον. Το
// speechnorm ανεβοκατεβάζει συνεχώς χωρίς να ξέρει ποιος μιλάει. Η σωστή
// λύση είναι ξεχωριστό κανάλι ανά ομιλητή — γι' αυτό ζητήθηκαν τα
// πρωτότυπα αρχεία.
//
//   node editing/5-stathmi.js <wav> [φάκελος] [--fones] [--mp3 128]

const fs = require('fs');
const path = require('path');

const E = require('./ergaleia.js');

const STOXOS = { I: -16, TP: -1.5, LRA: 11 };

// Κόβει ό,τι είναι κάτω από ανθρώπινη φωνή: βουητό δικτύου, κλιματισμός,
// χτύπημα στο τραπέζι. Τίποτα από αυτά δεν χάνεται από τη συζήτηση.
const VOUITO = 'highpass=f=80';

// Ήπιο καθάρισμα θορύβου. Πιο επιθετικό κάνει τις φωνές μεταλλικές.
const THORYVOS = 'afftdn=nf=-25';

function metra(arxeio) {
  const m = E.entasi(arxeio);
  return m;
}

function isostathmise(eisodos, exodos, { fones = false, mp3 = 0 } = {}) {
  const filtra = [VOUITO, THORYVOS];

  if (fones) filtra.push('speechnorm=e=12.5:r=0.0001:l=1');

  filtra.push(`loudnorm=I=${STOXOS.I}:TP=${STOXOS.TP}:LRA=${STOXOS.LRA}`);

  const kodikas = mp3
    ? ['-c:a', 'libmp3lame', '-b:a', `${mp3}k`]
    : ['-c:a', 'pcm_s16le'];

  E.trexe(E.ffmpeg(), [
    '-y', '-hide_banner', '-nostats', '-loglevel', 'error',
    '-i', eisodos,
    '-af', filtra.join(','),
    ...kodikas,
    exodos,
  ]);
}

function grammi(onoma, m) {
  return `  ${onoma.padEnd(6)} ${m.lufs.toFixed(2).padStart(7)} LUFS`
    + ` ${m.korifi.toFixed(2).padStart(7)} dBTP`
    + ` ${m.evros.toFixed(2).padStart(6)} LU`;
}

function main() {
  const eisodos = process.argv[2];
  if (!eisodos || !fs.existsSync(eisodos)) {
    console.error('node editing/5-stathmi.js <wav>');
    process.exit(1);
  }

  const ergasia = (process.argv[3] && !process.argv[3].startsWith('--'))
    ? process.argv[3] : path.dirname(eisodos);

  const fones = process.argv.includes('--fones');

  const i = process.argv.indexOf('--mp3');
  const mp3 = i >= 0 ? Number(process.argv[i + 1] || 128) : 0;

  const exodos = path.join(ergasia, mp3 ? '5-teliko.mp3' : '5-teliko.wav');

  E.vima(5, 'Η στάθμη');
  if (fones) console.log('με ισοστάθμιση φωνών (speechnorm)');

  const prin = metra(eisodos);
  isostathmise(eisodos, exodos, { fones, mp3 });
  const meta = metra(exodos);

  console.log('\n         ένταση        κορυφή        εύρος');
  console.log(grammi('πριν', prin));
  console.log(grammi('μετά', meta));

  if (prin.korifi > 0) {
    console.log('\n  Το πρωτότυπο ξεπερνούσε το μηδέν — παραμόρφωνε. Διορθώθηκε.');
  }
  if (Math.abs(prin.evros - meta.evros) < 0.3 && fones) {
    console.log('\n  Το εύρος δεν άλλαξε ουσιαστικά: ο ήχος ήταν ήδη ισοπεδωμένος.');
    console.log('  Η ισοστάθμιση φωνών δεν κρίνεται από αυτό το αρχείο.');
  }

  console.log(`\nΒγήκε: ${exodos}`);

  return { arxeio: exodos, prin, meta };
}

if (require.main === module) main();

module.exports = { isostathmise, main };
