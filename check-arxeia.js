'use strict';

// Πόσα αρχεία ανεβαίνουν — και πόσα μας επιτρέπει η Cloudflare.
//
// ΓΙΑΤΙ ΥΠΑΡΧΕΙ (15 Δεκ 2026)
// Στις 14 Δεκ στις 20:00 το site πέρασε τα 20.000 αρχεία, που είναι το
// όριο της Cloudflare Pages στο δωρεάν πλάνο. Από εκείνη τη στιγμή ΚΑΘΕ
// ανέβασμα απέτυχε — 83 στη σειρά, με τρεις προσπάθειες η καθεμία. Ο
// ζωντανός ιστότοπος έμεινε παγωμένος 16 ώρες: καμία είδηση, κανένα
// επεισόδιο, καμία αλλαγή πρωτοσέλιδου. Το κατάλαβε το αφεντικό, όχι
// εμείς. Ο Φύλακας δεν το έπιασε γιατί κανείς δεν μετρούσε αρχεία.
//
// Δύο δουλειές, όχι μία:
//   1. ΦΡΕΝΟ   — πάνω από το όριο δεν προσπαθούμε καν. Το σφάλμα της
//                Cloudflare είναι στα αγγλικά και δεν λέει τι να κάνεις.
//   2. ΚΑΜΠΑΝΑ — κοντά στο όριο χτυπάει νωρίς, όσο υπάρχει χρόνος.
//                Αυτό λείπει περισσότερο: το όριο δεν έρχεται ξαφνικά,
//                έρχεται με ~80 αρχεία τη μέρα. Θέλουμε εβδομάδες
//                προειδοποίηση, όχι ένα κόκκινο run.
//
//   node check-arxeia.js [φάκελος]
//
// Έξοδος: 0 εντάξει · 1 πάνω από το όριο (φρένο) · 2 κοντά (καμπάνα)

const fs = require('fs');
const path = require('path');

// Το όριο της Cloudflare Pages στο δωρεάν πλάνο. Στα πληρωμένα είναι
// 100.000 — αν κάποτε πληρώσουμε, αλλάζει ΜΟΝΟ αυτός ο αριθμός.
// https://developers.cloudflare.com/pages/platform/limits
const ORIO = 20000;

// Πότε χτυπάει η καμπάνα. Στα 18.000 μένουν ~2.000 αρχεία, δηλαδή
// περίπου 25 μέρες με τον σημερινό ρυθμό — αρκετός χρόνος να κάνουμε
// κάτι χωρίς βιασύνη.
const KAMPANA = 18000;

// Πόσα αρχεία προστίθενται τη μέρα.
//
// Ήταν 80: κάθε άρθρο έφερνε ΔΥΟ αρχεία, τη σελίδα του και το κομμάτι
// του στο pagefind. Από τις 15 Δεκ 2026 το κομμάτι ζει μόνο όσο το
// άρθρο είναι στη ροή — μετά η σελίδα βγαίνει από το pagefind και το
// κομμάτι σβήνει. Άρα κάθε άρθρο αφήνει πίσω του ΕΝΑ αρχείο.
//
//   ~40 άρθρα + ~4 βίντεο τη μέρα
const ANA_MERA = 45;

function metra(fakelos) {
  let plithos = 0;
  const anaFakelo = new Map();

  (function perpata(d, riza) {
    let onomata;
    try {
      onomata = fs.readdirSync(d, { withFileTypes: true });
    } catch {
      return;
    }

    for (const o of onomata) {
      const pliris = path.join(d, o.name);
      if (o.isDirectory()) {
        perpata(pliris, riza);
      } else if (o.isFile()) {
        plithos++;
        const sxetiko = path.relative(riza, d).split(path.sep).slice(0, 2).join('/') || '.';
        anaFakelo.set(sxetiko, (anaFakelo.get(sxetiko) || 0) + 1);
      }
    }
  }(fakelos, fakelos));

  return { plithos, anaFakelo };
}

function main() {
  const fakelos = process.argv[2] || path.join(__dirname, 'public');

  if (!fs.existsSync(fakelos)) {
    console.error(`Δεν υπάρχει ο φάκελος ${fakelos}. Έτρεξε το χτίσιμο;`);
    process.exit(1);
  }

  const { plithos, anaFakelo } = metra(fakelos);
  const perithorio = ORIO - plithos;

  console.log(`Αρχεία προς ανέβασμα: ${plithos.toLocaleString('el')}`
    + ` από ${ORIO.toLocaleString('el')}`);

  const megala = [...anaFakelo.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);
  console.log('Οι μεγαλύτεροι φάκελοι:');
  for (const [onoma, n] of megala) {
    console.log(`  ${String(n).padStart(6)}  ${onoma}`);
  }

  if (plithos >= ORIO) {
    console.error('');
    console.error('ΦΡΕΝΟ: ξεπεράσαμε το όριο της Cloudflare Pages.');
    console.error('Το ανέβασμα ΘΑ αποτύχει — δεν το δοκιμάζουμε καν.');
    console.error('');
    console.error('Τι να κοιτάξεις, με τη σειρά:');
    console.error('  1. pagefind/fragment — ένα αρχείο ΑΝΑ σελίδα που');
    console.error('     μπαίνει στην αναζήτηση. Ο πιο γρήγορος τρόπος να');
    console.error('     πέσει είναι να βγει μια κατηγορία σελίδων από το');
    console.error('     pagefind και να πάρει δικό της ευρετήριο — όπως');
    console.error('     έγινε με τα βίντεο (δες videos-index.js).');
    console.error('  2. Σελίδες που δεν τις ζητάει κανείς και μπορούν να');
    console.error('     σβήσουν.');
    console.error('  3. Πληρωμένο πλάνο: 100.000 αρχεία, ~250 € τον χρόνο.');
    console.error('     Τότε αλλάζει μόνο το ORIO εδώ μέσα.');
    process.exit(1);
  }

  if (plithos >= KAMPANA) {
    const meres = Math.round(perithorio / ANA_MERA);
    console.error('');
    console.error(`ΚΑΜΠΑΝΑ: μένουν ${perithorio.toLocaleString('el')} αρχεία`
      + ` — περίπου ${meres} μέρες με τον σημερινό ρυθμό.`);
    console.error('Το ανέβασμα περνάει ακόμα. Έχουμε χρόνο, αλλά όχι πολύ.');
    process.exit(2);
  }

  const meres = Math.round(perithorio / ANA_MERA);
  console.log(`Περιθώριο: ${perithorio.toLocaleString('el')} αρχεία`
    + ` — περίπου ${meres} μέρες.`);
  process.exit(0);
}

if (require.main === module) main();

module.exports = { metra, ORIO, KAMPANA, ANA_MERA };
