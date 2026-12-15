'use strict';

// Βήμα 2 — οι σιωπές.
//
// Το auto-editor κόβει τα νεκρά κενά με κατώφλι έντασης. ΔΕΝ καταλαβαίνει
// τι λέγεται — γι' αυτό υπάρχει χωριστά το βήμα 4, που πιάνει τα «εεε»
// με βάση τις λέξεις.
//
// Το κατώφλι 4% είναι συντηρητικό. Στο συμπιεσμένο mp3 του Buzzsprout
// έβγαλε μόλις 1,7% (48 δευτερόλεπτα σε 47 λεπτά) — είτε το επεισόδιο
// ήταν ήδη μονταρισμένο, είτε η συμπίεση είχε ανεβάσει το πάτωμα του
// θορύβου. Σε πρωτότυπο υλικό περιμένουμε περισσότερα· αν πάλι βγει
// ελάχιστο, ανέβασε το κατώφλι με --katofli.
//
//   node editing/2-siopes.js <wav> [φάκελος] [--katofli 6%] [--perithorio 0.2s]

const fs = require('fs');
const path = require('path');

const E = require('./ergaleia.js');

// Περιθώριο γύρω από κάθε κομμάτι ομιλίας. Χωρίς αυτό οι λέξεις
// ακούγονται κομμένες στην αρχή και στο τέλος — η ανάσα πριν τη φράση
// είναι μέρος της φράσης.
const PERITHORIO = '0.2s';
const KATOFLI = '4%';

function kopseSiopes(eisodos, exodos, { katofli = KATOFLI, perithorio = PERITHORIO } = {}) {
  E.trexe(E.autoEditor(), [
    eisodos,
    '--edit', `audio:threshold=${katofli}`,
    '--margin', perithorio,
    '--output', exodos,
    '--no-open',
  ]);
}

function parametros(onoma, prokathorismeno) {
  const i = process.argv.indexOf(`--${onoma}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : prokathorismeno;
}

function main() {
  const eisodos = process.argv[2];
  if (!eisodos || !fs.existsSync(eisodos)) {
    console.error('Πες μου ποιο wav: node editing/2-siopes.js <wav>');
    process.exit(1);
  }

  const ergasia = (process.argv[3] && !process.argv[3].startsWith('--'))
    ? process.argv[3] : path.dirname(eisodos);
  const exodos = path.join(ergasia, '2-choris-siopes.wav');

  const katofli = parametros('katofli', KATOFLI);
  const perithorio = parametros('perithorio', PERITHORIO);

  E.vima(2, 'Οι σιωπές');
  console.log(`κατώφλι ${katofli}, περιθώριο ${perithorio}`);

  const prin = E.diarkeia(eisodos);
  kopseSiopes(eisodos, exodos, { katofli, perithorio });
  const meta = E.diarkeia(exodos);

  const diafora = prin - meta;
  const pososto = prin > 0 ? (100 * diafora / prin) : 0;

  console.log(`\nΒγήκε: ${exodos}`);
  console.log(`  πριν  : ${E.lepta(prin)}`);
  console.log(`  μετά  : ${E.lepta(meta)}`);
  console.log(`  έφυγαν: ${E.lepta(diafora)} (${pososto.toFixed(1)}%)`
    + `${pososto < 2 ? '   ← ελάχιστα· δοκίμασε μεγαλύτερο --katofli' : ''}`);

  return { arxeio: exodos, prin, meta, pososto };
}

if (require.main === module) main();

module.exports = { kopseSiopes, main };
