'use strict';

// Βήμα 1 — ο ήχος, όπως βγήκε από την ηχογράφηση.
//
// Δέχεται βίντεο ή ηχητικό και βγάζει ασυμπίεστο WAV. ΑΣΥΜΠΙΕΣΤΟ επίτηδες:
// τα επόμενα βήματα κόβουν και ξαναγράφουν τον ήχο πολλές φορές, και κάθε
// πέρασμα από mp3 χάνει κάτι. Συμπιέζουμε μία φορά, στο τέλος.
//
//   node editing/1-ichos.js <αρχείο> [φάκελος-εργασίας]

const fs = require('fs');
const path = require('path');

const E = require('./ergaleia.js');

function exagogi(eisodos, exodos) {
  E.trexe(E.ffmpeg(), [
    '-y', '-hide_banner', '-nostats', '-loglevel', 'error',
    '-i', eisodos,
    '-vn',                  // χωρίς εικόνα
    '-map', '0:a:0',        // το πρώτο κανάλι ήχου
    '-c:a', 'pcm_s16le',    // ασυμπίεστο
    exodos,
  ]);
}

function kanalia(arxeio) {
  const r = E.trexe(E.ffprobe(), [
    '-v', 'error', '-select_streams', 'a',
    '-show_entries', 'stream=channels,sample_rate,codec_name',
    '-of', 'csv=p=0', arxeio,
  ], { siopi: true });
  return String(r.stdout).trim().split('\n');
}

function main() {
  const eisodos = process.argv[2];
  if (!eisodos) {
    console.error('Πες μου ποιο αρχείο: node editing/1-ichos.js <αρχείο>');
    process.exit(1);
  }
  if (!fs.existsSync(eisodos)) {
    console.error(`Δεν υπάρχει: ${eisodos}`);
    process.exit(1);
  }

  const ergasia = process.argv[3] || E.fakelosErgasias(eisodos);
  const exodos = path.join(ergasia, '1-ichos.wav');

  E.vima(1, 'Ο ήχος όπως βγήκε');

  console.log(`Από: ${eisodos}`);
  kanalia(eisodos).forEach((g, i) => console.log(`  κανάλι ${i}: ${g}`));

  exagogi(eisodos, exodos);

  const d = E.diarkeia(exodos);
  const m = E.entasi(exodos);

  console.log(`\nΒγήκε: ${exodos}`);
  console.log(`  διάρκεια : ${E.lepta(d)}`);
  console.log(`  ένταση   : ${m.lufs.toFixed(2)} LUFS`);
  console.log(`  κορυφή   : ${m.korifi.toFixed(2)} dBTP`
    + `${m.korifi > 0 ? '   ← ΠΑΝΩ ΑΠΟ ΤΟ ΜΗΔΕΝ: παραμορφώνει' : ''}`);
  console.log(`  εύρος    : ${m.evros.toFixed(2)} LU`
    + `${m.evros < 5 ? '   ← πολύ σφιχτό, μάλλον έχει ήδη συμπιεστεί' : ''}`);

  return { arxeio: exodos, diarkeia: d, metrisi: m };
}

if (require.main === module) main();

module.exports = { exagogi, main };
