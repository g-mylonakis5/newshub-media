'use strict';

// Βήμα 6 — ο μονταρισμένος ήχος ξαναγίνεται βίντεο.
//
//   node editing/6-vinteo.js <φάκελος εργασίας> --vinteo <πρωτότυπο.mp4>
//
// ΓΙΑΤΙ ΥΠΑΡΧΕΙ: η αλυσίδα Α έπαιρνε mp4 και γύριζε mp3. Για το
// Buzzsprout αρκεί, αλλά το YouTube θέλει βίντεο — και χωρίς αυτό το
// βήμα ανέβαινε εκεί το ΑΜΟΝΤΑΡΙΣΤΟ αρχείο, με τις σιωπές και τα «εεε»
// μέσα. Δύο διαφορετικές εκδόσεις του ίδιου επεισοδίου.
//
// ΓΙΑΤΙ ΕΙΝΑΙ ΕΥΚΟΛΟ: το βίντεο των επεισοδίων δεν είναι γυρισμένο. Είναι
// μία ακίνητη κάρτα — λογότυπο, όνομα εκπομπής, φωτογραφία καλεσμένου —
// με τον ήχο από πάνω. Το επιβεβαιώσαμε καρέ-καρέ. Άρα δεν χρειάζεται
// να κοπεί η εικόνα μαζί με τον ήχο: φτάνει ΕΝΑ καρέ και ο νέος ήχος.
//
// ΤΙ ΧΑΝΕΤΑΙ: η κάρτα έχει μια μικρή κυματομορφή που κουνιέται. Εδώ
// παγώνει. Ο άλλος δρόμος — να κοπεί το ίδιο το βίντεο στα σημεία του
// 4-kopes.json — τη διατηρεί, αλλά θέλει επανακωδικοποίηση ολόκληρης
// της ώρας και μισής: 20-40 λεπτά ανά επεισόδιο αντί για 3. Το αφεντικό
// διάλεξε την ταχύτητα (30 Δεκ 2026).

const fs = require('fs');
const path = require('path');

const E = require('./ergaleia.js');

const PLATOS = 1920;
const YPSOS = 1080;

// Η εικόνα δεν αλλάζει ΠΟΤΕ, άρα κάθε καρέ πέρα από το πρώτο είναι
// αντίγραφο. Μετρημένο σε επεισόδιο 7,5 λεπτών (30 Δεκ 2026), και
// αναγωγή σε επεισόδιο 1,5 ώρας:
//
//   25 fps  176s  →  35′   408 MB
//   10 fps   67s  →  13′   468 MB
//    5 fps   36s  →   7′   540 MB
//
// Όσο πέφτει ο ρυθμός μεγαλώνει το αρχείο: το x264 μοιράζει bits ανά
// καρέ, κι όταν τα καρέ λιγοστεύουν το καθένα παίρνει περισσότερα. Στα
// 10 fps με crf 24 βγαίνουν 12′ και 384 MB — καλύτερο και από τα δύο.
const KARE = 10;

// Καρέ-κλειδί κάθε πέντε δευτερόλεπτα. Χωρίς κανένα, το «-tune
// stillimage» βγάζει ένα μόνο στην αρχή: το αρχείο γίνεται μικροσκοπικό,
// αλλά ο player δεν μπορεί να πάει στο 48ο λεπτό χωρίς να διαβάσει τα
// προηγούμενα 47.
//
// Στα 2 δευτερόλεπτα όμως το αρχείο φούσκωνε: 71 MB για 7,5 λεπτά, που
// σε επεισόδιο 1,5 ώρας βγάζει 860 MB (μετρημένο, 30 Δεκ 2026). Κάθε
// καρέ-κλειδί είναι ολόκληρη εικόνα 1080p. Στα 5 δευτερόλεπτα το
// σύρσιμο της μπάρας μένει άνετο και το αρχείο πέφτει στο μισό.
const KARE_KLEIDI = KARE * 5;

// crf: μικρότερο = καλύτερο και μεγαλύτερο. Δεν πάμε πιο πάνω από 24:
// η κάρτα είναι ΟΛΗ κείμενο, και το κείμενο είναι το πρώτο που θολώνει.
const POIOTITA = 24;
const ICHOS_KBPS = 192;

// Από πού παίρνουμε το καρέ. Όχι από την αρχή: τα πρώτα δευτερόλεπτα
// είναι συχνά fade-in από μαύρο, και θα κολλούσαμε μαύρη οθόνη.
const STIGMI = 60;

// ---------------------------------------------------------------------

// Έχει το αρχείο εικόνα, ή είναι σκέτος ήχος; Αν ο άνθρωπος έσυρε mp3,
// δεν υπάρχει καρέ να πάρουμε και το βήμα απλώς δεν τρέχει.
function echeiVinteo(arxeio) {
  try {
    const r = E.trexe(E.ffprobe(), [
      '-v', 'error', '-select_streams', 'v:0',
      '-show_entries', 'stream=codec_type', '-of', 'csv=p=0', arxeio,
    ], { siopi: true });
    return String(r.stdout).trim() === 'video';
  } catch (err) {
    return false;
  }
}

function exofylloApoVinteo(vinteo, exodos) {
  // Σε μικρό δοκιμαστικό αρχείο το 60ό δευτερόλεπτο μπορεί να μην
  // υπάρχει καν. Παίρνουμε ό,τι πιο κοντά γίνεται στη μέση.
  let stigmi = STIGMI;
  try {
    const d = E.diarkeia(vinteo);
    if (d < STIGMI * 2) stigmi = Math.max(0, d / 2);
  } catch (err) { /* κρατάμε το 60 */ }

  // Η κάρτα μπαίνει ολόκληρη μέσα στο 16:9, χωρίς κόψιμο. Το «decrease»
  // τη χωράει· το «pad» γεμίζει ό,τι περισσέψει με μαύρο. Αν η κάρτα
  // είναι ήδη 16:9 — που είναι, γιατί βγήκε από το ίδιο το βίντεο —
  // δεν περισσεύει τίποτα.
  //
  // ΓΙΑΤΙ ΕΔΩ ΚΑΙ ΟΧΙ ΣΤΟ ΒΙΝΤΕΟ: στην πρώτη δοκιμή το scale και το pad
  // έτρεχαν ως φίλτρο πάνω στο βίντεο, δηλαδή ξανά και ξανά σε καθένα
  // από τα 11.250 καρέ της ίδιας ακίνητης εικόνας. 534 δευτερόλεπτα για
  // 7,5 λεπτά ήχου. Γίνεται ΜΙΑ φορά, πάνω στο jpg.
  E.ffmpegSiopi([
    '-hide_banner', '-nostats', '-y',
    '-ss', String(stigmi), '-i', vinteo, '-frames:v', '1', '-q:v', '2',
    '-vf', `scale=${PLATOS}:${YPSOS}:force_original_aspect_ratio=decrease,`
      + `pad=${PLATOS}:${YPSOS}:(ow-iw)/2:(oh-ih)/2:black,setsar=1`,
    exodos,
  ]);
  return exodos;
}

function ftiaxeVinteo({ eikona, ichos, exodos }) {
  E.ffmpegSiopi([
    '-hide_banner', '-nostats', '-y',
    '-loop', '1', '-framerate', String(KARE), '-i', eikona,
    '-i', ichos,
    '-c:v', 'libx264', '-tune', 'stillimage', '-preset', 'veryfast',
    '-crf', String(POIOTITA), '-pix_fmt', 'yuv420p',
    '-g', String(KARE_KLEIDI), '-keyint_min', String(KARE_KLEIDI),
    '-c:a', 'aac', '-b:a', `${ICHOS_KBPS}k`,
    '-shortest', '-movflags', '+faststart',
    exodos,
  ]);

  return exodos;
}

// Όλο το βήμα, όπως το καλεί η αλυσίδα. Γυρίζει null όταν δεν είχε
// νόημα να τρέξει — ο καλών το λέει στον άνθρωπο, δεν σκάει.
function vgaleVinteo({ eisodos, ergasia, ichos }) {
  if (!echeiVinteo(eisodos)) return null;

  const eikona = path.join(ergasia, 'exofyllo.jpg');
  if (!fs.existsSync(eikona)) exofylloApoVinteo(eisodos, eikona);

  const exodos = path.join(ergasia, '6-teliko.mp4');
  ftiaxeVinteo({ eikona, ichos, exodos });

  return exodos;
}

// ---------------------------------------------------------------------

function parametros(onoma) {
  const i = process.argv.indexOf(`--${onoma}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : null;
}

function main() {
  const ergasia = process.argv[2];
  const vinteo = parametros('vinteo');

  if (!ergasia || !vinteo) {
    console.error('node editing/6-vinteo.js <φάκελος εργασίας>'
      + ' --vinteo <πρωτότυπο.mp4>');
    process.exit(1);
  }

  const ichos = path.join(ergasia, '5-teliko.mp3');
  if (!fs.existsSync(ichos)) {
    console.error(`Δεν βρίσκω το ${ichos}. Τρέξε πρώτα την αλυσίδα Α.`);
    process.exit(1);
  }

  const exodos = vgaleVinteo({
    eisodos: path.resolve(vinteo), ergasia, ichos,
  });

  if (!exodos) {
    console.error('Το αρχείο δεν έχει εικόνα — δεν βγαίνει βίντεο.');
    process.exit(2);
  }

  console.log(exodos);
}

if (require.main === module) main();

module.exports = { echeiVinteo, exofylloApoVinteo, ftiaxeVinteo, vgaleVinteo };
