
// Ο φύλακας του δελτίου.
//
// ΓΙΑΤΙ ΥΠΑΡΧΕΙ: από τις 2 ως τις 12 Δεκ 2026 κανένα δελτίο δεν έφυγε
// αυτόματα και ΚΑΝΕΙΣ δεν το πήρε είδηση για δέκα μέρες. Το cron του
// GitHub ξυπνούσε λάθος μέρα, το script σωστά αρνιόταν, και η σιωπή
// έμοιαζε με κανονική λειτουργία. Αυτό το αρχείο κάνει τη σιωπή θόρυβο.
//
// Τι ελέγχει: για κάθε είδος δελτίου, η τελευταία προγραμματισμένη μέρα
// που ΠΕΡΑΣΕ (μαζί με περιθώριο) έχει αντίστοιχη εγγραφή στο ιστορικό;
// Αν όχι, βγαίνει με κωδικό 1 και ο Φύλακας ανοίγει issue.
//
//   node check-newsletter.js
//
// Οι μέρες και οι ώρες ΔΕΝ ορίζονται εδώ — έρχονται από το
// send-newsletter.js, για να μην υπάρχουν δύο αλήθειες.

const fs = require('fs');
const path = require('path');

const { EIDI, ARXEIO } = require('./send-newsletter.js');

// Πόσες ώρες μετά την ώρα του δελτίου θεωρούμε ότι «άργησε αρκετά».
// Ο Φύλακας τρέχει κάθε 3 ώρες, άρα μικρότερο περιθώριο δεν κερδίζει
// τίποτα και κινδυνεύει να φωνάξει ενώ το δελτίο φεύγει εκείνη τη στιγμή.
const PERITHORIO_ORES = 3;

// Πριν από αυτή τη μέρα δεν κοιτάμε: το ρολόι της Cloudflare μπήκε στις
// 12 Δεκ 2026. Χωρίς το πάτωμα, ο φύλακας θα φώναζε για κάθε δελτίο που
// δεν έφυγε ΠΡΙΝ φτιαχτεί ο μηχανισμός — θόρυβος για κάτι που ξέρουμε.
// Η μεταβλητή υπάρχει για να ΔΟΚΙΜΑΖΕΤΑΙ ο φύλακας: ένας φύλακας που
// δεν τον έχεις δει να φωνάζει δεν ξέρεις αν φωνάζει.
const ARCHI = process.env.NEWSLETTER_ARCHI || '2026-12-13';

const IMERES = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

// Τι μέρα και ώρα είναι στην Αθήνα. Ο runner του GitHub τρέχει σε UTC
// και η Ελλάδα αλλάζει ώρα δύο φορές τον χρόνο.
function athina(stigmi) {
  const meri = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Athens',
    weekday: 'short', year: 'numeric', month: '2-digit',
    day: '2-digit', hour: '2-digit', hour12: false,
  }).formatToParts(stigmi);

  const pare = (t) => meri.find((p) => p.type === t).value;

  return {
    // Το EIDI γράφει τις μέρες ως «Fri», «Tue» — κρατάμε και τα δύο
    // ώστε η σύγκριση να γίνεται με τη ΔΙΚΗ του γραφή, όχι με δική μας.
    mera: IMERES[pare('weekday')],
    onoma: pare('weekday'),
    ora: Number(pare('hour')) % 24,
    imerominia: `${pare('year')}-${pare('month')}-${pare('day')}`,
  };
}

// Η τελευταία προγραμματισμένη μέρα αυτού του δελτίου που έχει περάσει
// μαζί με το περιθώριο. Γυρνάμε μέρα-μέρα προς τα πίσω: το ημερολόγιο
// είναι πιο αξιόπιστο από αριθμητική σε χιλιοστά του δευτερολέπτου.
function teleftaiaPouPerase(orismos, tora) {
  for (let piso = 0; piso <= 14; piso++) {
    const stigmi = new Date(tora.getTime() - piso * 24 * 60 * 60 * 1000);
    const a = athina(stigmi);

    if (!orismos.meres.includes(a.onoma)) continue;

    // Για τη σημερινή μέρα: πέρασε η ώρα συν το περιθώριο;
    if (piso === 0 && a.ora < orismos.ora + PERITHORIO_ORES) continue;

    return a.imerominia;
  }

  return '';
}

function imerominiaAthinas(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return athina(d).imerominia;
}

function main() {
  const tora = new Date();

  let arxeio = { istoriko: [] };
  if (fs.existsSync(ARXEIO)) {
    try {
      arxeio = JSON.parse(fs.readFileSync(ARXEIO, 'utf8'));
    } catch (err) {
      console.error(`Το ${path.basename(ARXEIO)} δεν διαβάζεται: ${err.message}`);
      process.exit(1);
    }
  }

  const istoriko = Array.isArray(arxeio.istoriko) ? arxeio.istoriko : [];
  const provlimata = [];

  for (const [eidos, orismos] of Object.entries(EIDI)) {
    const mera = teleftaiaPouPerase(orismos, tora);

    if (!mera) {
      console.log(`${eidos}: καμία προγραμματισμένη μέρα τις τελευταίες δύο βδομάδες.`);
      continue;
    }

    if (mera < ARCHI) {
      console.log(`${eidos}: η τελευταία μέρα (${mera}) είναι πριν τον φύλακα — προσπερνώ.`);
      continue;
    }

    // Ψάχνουμε αν ο μηχανισμός ΕΤΡΕΞΕ, όχι αν έφυγε μήνυμα. Μέρα χωρίς
    // καινούργιο υλικό γράφει κι αυτή εγγραφή, με kommatia 0: σιωπή από
    // επιλογή δεν είναι βλάβη.
    const eggrafi = istoriko.find(
      (it) => it && it.eidos === eidos && imerominiaAthinas(it.pote) === mera,
    );

    if (eggrafi) {
      console.log(eggrafi.kommatia
        ? `${eidos}: έφυγε κανονικά στις ${mera} (${eggrafi.paralipes} παραλήπτες). ✓`
        : `${eidos}: έτρεξε στις ${mera}, δεν είχε τίποτα καινούργιο. ✓`);
    } else {
      provlimata.push(`${eidos}: ΔΕΝ έφυγε στις ${mera} (${orismos.ora}:00 Αθήνας).`);
    }
  }

  if (provlimata.length) {
    provlimata.forEach((p) => console.error(`  ✗ ${p}`));
    console.error('\nΤο δελτίο δεν έφυγε. Κοίτα πρώτα τον Worker newshub-roloi:');
    console.error('  npx wrangler tail   — τυπώνει τι λέει κάθε λεπτό');
    process.exit(1);
  }

  console.log('\nΌλα τα δελτία έφυγαν στην ώρα τους.');
}

main();
