'use strict';

// Είναι όλα στη θέση τους;
//
//   node editing/elegxos.js
//
// Το τρέχει η «1-ΕΓΚΑΤΑΣΤΑΣΗ» στο τέλος, και μπορείς να το τρέξεις και
// μόνο του όποτε κάτι δεν δουλεύει.
//
// ΓΙΑΤΙ ΕΔΩ ΚΑΙ ΟΧΙ ΣΤΟ .bat: το pip και το winget βάζουν τα εκτελέσιμα
// σε φακέλους που ΔΕΝ είναι στο PATH. Ένα σκέτο «auto-editor --version»
// από το batch απαντάει «δεν βρέθηκε» σε μηχάνημα όπου όλα δουλεύουν
// μια χαρά — και τρομάζει τον άνθρωπο χωρίς λόγο. Το ergaleia.js ξέρει
// ήδη πού να ψάξει· ρωτάμε αυτό.

const E = require('./ergaleia.js');

const ERGALEIA = [
  ['ffmpeg', E.ffmpeg],
  ['ffprobe', E.ffprobe],
  ['Python', E.python],
  ['auto-editor', E.autoEditor],
];

function main() {
  const leipoun = [];

  console.log('');
  for (const [onoma, vres] of ERGALEIA) {
    try {
      vres();
      console.log(`   εντάξει  ${onoma}`);
    } catch (err) {
      console.log(`   ΛΕΙΠΕΙ   ${onoma}`);
      leipoun.push(onoma);
    }
  }

  // Το faster_whisper είναι βιβλιοθήκη, όχι πρόγραμμα: δεν έχει
  // «--version» να τρέξουμε. Το φορτώνουμε για να δούμε αν υπάρχει.
  try {
    E.trexe(E.python(), ['-c', 'import faster_whisper'], { siopi: true });
    console.log('   εντάξει  faster-whisper');
  } catch (err) {
    console.log('   ΛΕΙΠΕΙ   faster-whisper');
    leipoun.push('faster-whisper');
  }

  console.log('');
  if (leipoun.length) {
    console.log(`  ΔΕΝ ΜΠΗΚΑΝ ΟΛΑ. Λείπει: ${leipoun.join(', ')}`);
    process.exit(1);
  }

  console.log('  ΟΛΑ ΕΤΟΙΜΑ.');
  return 0;
}

if (require.main === module) main();

module.exports = { main };
