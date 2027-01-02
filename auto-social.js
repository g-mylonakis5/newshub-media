'use strict';

// Βάζει μόνο του πράγματα στην ουρά των social, με φίλτρα.
//
// ΔΕΝ ανεβάζει τίποτα. Γράφει στο ίδιο data/social-queue.json που
// γεμίζουν και οι δημοσιογράφοι από το διαχειριστικό, και το ανέβασμα
// το κάνει όπως πάντα το post-social.js. Ένα μονοπάτι προς τις
// πλατφόρμες, ένα σημείο αποτυχίας.
//
//   node auto-social.js         — γράφει στην ουρά
//   node auto-social.js --dry   — λέει τι θα έβαζε, δεν γράφει
//
// Οι κανόνες ζουν στο data/social-rules.json και αλλάζουν από το
// διαχειριστικό. Με «on: false» αυτό το αρχείο δεν κάνει τίποτα.

const fs = require('fs');
const path = require('path');

const DATA = path.join(__dirname, 'data');
const RULES_FILE = path.join(DATA, 'social-rules.json');
const QUEUE_FILE = path.join(DATA, 'social-queue.json');

const DRY = process.argv.includes('--dry');

// Πόσα βάζει ΚΑΘΕ τρέξιμο. Το workflow τρέχει κάθε 15 λεπτά, οπότε το
// ένα είναι που απλώνει τα ποστ μέσα στη μέρα αντί να τα ρίξει μαζί.
const ANA_TREXIMO = 1;

// ---------------------------------------------------------------------
// Ώρα Αθήνας
// ---------------------------------------------------------------------

// Ο GitHub τρέχει σε UTC. Τον χειμώνα διαφέρει δύο ώρες από εμάς και το
// καλοκαίρι τρεις — άρα «μετά τις 8» σε UTC θα σήμαινε «μετά τις 10 ή 11»
// για τον αναγνώστη, και οι ώρες σιωπής θα έπεφταν αλλού κάθε εξάμηνο.
function athina(d) {
  const p = {};
  new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Athens',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(d).forEach((x) => { p[x.type] = x.value; });

  return {
    mera: `${p.year}-${p.month}-${p.day}`,
    ora: Number(p.hour),
  };
}

// ---------------------------------------------------------------------
// Διάβασμα
// ---------------------------------------------------------------------

function diavase(file, alt) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (err) {
    if (err.code === 'ENOENT') return alt;
    throw err;
  }
}

function lista(file) {
  const d = diavase(file, null);
  if (!d) return [];
  if (Array.isArray(d)) return d;
  for (const v of Object.values(d)) if (Array.isArray(v)) return v;
  return [];
}

// Χωρίς τόνους και κεφαλαία, για να πιάνει ο αποκλεισμός τη λέξη όπως
// κι αν γράφτηκε. Το τελικό σίγμα γίνεται σίγμα — στις
// απομαγνητοφωνήσεις λείπει ούτως ή άλλως.
function flat(s) {
  return String(s || '')
    .toLocaleLowerCase('el-GR')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/ς/g, 'σ')
    .trim();
}

// ---------------------------------------------------------------------
// Οι υποψήφιοι
// ---------------------------------------------------------------------

// Όλα τα είδη γίνονται μία λίστα με το ίδιο σχήμα. Ό,τι διαφορά έχουν
// τα αρχεία τους μένει εδώ και δεν φτάνει στα φίλτρα.
function ypopsifia() {
  const out = [];

  for (const a of lista(path.join(DATA, 'news.json'))) {
    if (!a || !a.id || !a.url) continue;
    out.push({
      kind: 'news',
      id: a.id,
      title: a.title || '',
      date: a.date || '',
      image: a.image_large || a.image_thumb || '',
      category: a.category || '',
      // Για τις ειδήσεις ο σύνδεσμος είναι δικός ΤΟΥΣ — ο αναγνώστης
      // πρέπει να προσγειώνεται στο newshub.gr. Ρητή απαίτηση.
      ref: a.url,
      link: a.url,
    });
  }

  for (const e of lista(path.join(DATA, 'episodes.json'))) {
    if (!e || !e.id) continue;
    out.push({
      kind: 'podcast',
      id: e.id,
      title: e.title || '',
      date: e.date || '',
      image: e.image || '',
      category: '',
      ref: e.id,
      link: '',
    });
  }

  for (const v of lista(path.join(DATA, 'videos.json'))) {
    if (!v || !v.id) continue;
    out.push({
      kind: 'video',
      id: v.id,
      title: v.title || '',
      date: v.date || '',
      image: v.image || '',
      category: '',
      ref: v.id,
      link: '',
    });
  }

  for (const a of lista(path.join(DATA, 'articles.json'))) {
    if (!a || !a.id) continue;
    // Τα προσχέδια δεν έχουν σελίδα. Θα ανέβαινε σύνδεσμος στο πουθενά.
    if (a.status !== 'published') continue;
    out.push({
      kind: 'article',
      id: a.id,
      title: a.title || '',
      date: a.date || '',
      image: a.image || '',
      category: a.category || '',
      ref: a.id,
      link: '',
    });
  }

  return out;
}

// ---------------------------------------------------------------------
// Τα φίλτρα
// ---------------------------------------------------------------------

function perna(it, rules, tora) {
  if (!rules.eidi[it.kind]) return 'είδος';

  const t = Date.parse(it.date);
  if (!t || isNaN(t)) return 'χωρίς ημερομηνία';
  if (t > tora + 60 * 60 * 1000) return 'μελλοντικό';
  if (tora - t > rules.palaiotero_ores * 60 * 60 * 1000) return 'παλιό';

  if (!String(it.title).trim()) return 'χωρίς τίτλο';

  // Η κατηγορία κρίνει ΜΟΝΟ όσα έχουν κατηγορία. Τα επεισόδια και τα
  // βίντεο δεν έχουν — αυτά τα κρίνει το «είδος» από πάνω, αλλιώς μια
  // λίστα κατηγοριών θα τα έσβηνε όλα σιωπηλά.
  if (rules.katigories.length && it.category
      && !rules.katigories.some((k) => flat(k) === flat(it.category))) {
    return 'κατηγορία';
  }

  const titlos = flat(it.title);
  for (const lexi of rules.apokleismos) {
    const l = flat(lexi);
    if (l && titlos.includes(l)) return `λέξη «${lexi}»`;
  }

  return '';
}

// ---------------------------------------------------------------------
// Το πρόγραμμα της μέρας
// ---------------------------------------------------------------------

// Πόσο απέχουν τα ποστ μεταξύ τους. Το παράθυρο της μέρας μοιρασμένο
// στο πλαφόν: με 8-23 και 20 ποστ βγαίνει ένα κάθε 45 λεπτά. Χωρίς αυτό
// θα έβγαιναν και τα 20 μέσα σε πέντε ώρες και μετά σιωπή.
function kenoLepta(rules) {
  const parathyro = (rules.ores.os - rules.ores.apo) * 60;
  return Math.max(15, Math.floor(parathyro / Math.max(1, rules.max_imera)));
}

function main() {
  const rules = diavase(RULES_FILE, null);
  if (!rules) {
    console.log('Δεν υπάρχει data/social-rules.json — δεν κάνω τίποτα.');
    return 0;
  }
  if (!rules.on) {
    console.log('Ο αυτόματος είναι σβηστός.');
    return 0;
  }

  const targets = Object.keys(rules.targets || {}).filter((t) => rules.targets[t]);
  if (!targets.length) {
    console.log('Καμία πλατφόρμα αναμμένη.');
    return 0;
  }

  const queue = diavase(QUEUE_FILE, { posts: [] });
  if (!Array.isArray(queue.posts)) queue.posts = [];

  const now = new Date();
  const tora = now.getTime();
  const { mera, ora } = athina(now);

  if (ora < rules.ores.apo || ora >= rules.ores.os) {
    console.log(`Ώρα Αθήνας ${ora}:00 — έξω από το ${rules.ores.apo}-${rules.ores.os}. Σιωπή.`);
    return 0;
  }

  // Το πλαφόν μετράει ΚΑΙ όσα έβαλε άνθρωπος. Το όριο του X είναι κοινό,
  // και ο δημοσιογράφος προηγείται της μηχανής.
  const simera = queue.posts.filter((p) => p.at && athina(new Date(p.at)).mera === mera);
  if (simera.length >= rules.max_imera) {
    console.log(`Σήμερα έχουν μπει ${simera.length} — το πλαφόν είναι ${rules.max_imera}. Σταματώ.`);
    return 0;
  }

  // Το κενό μετριέται από το τελευταίο ΑΥΤΟΜΑΤΟ. Αν ο δημοσιογράφος
  // ανέβασε τώρα κάτι δικό του, δεν είναι λόγος να καθυστερήσει η ροή.
  const autoTeleftaio = queue.posts
    .filter((p) => p.by === 'auto' && p.at)
    .map((p) => Date.parse(p.at))
    .filter((t) => !isNaN(t))
    .sort((a, b) => b - a)[0];

  const keno = kenoLepta(rules);
  if (autoTeleftaio && tora - autoTeleftaio < keno * 60 * 1000) {
    const menoun = Math.ceil((keno * 60 * 1000 - (tora - autoTeleftaio)) / 60000);
    console.log(`Το τελευταίο αυτόματο μπήκε πριν λίγο — ακόμα ${menoun}′.`);
    return 0;
  }

  // Ό,τι έχει περάσει ποτέ από την ουρά δεν ξαναμπαίνει, ό,τι κι αν
  // απέγινε. Ένα ποστ δύο φορές είναι χειρότερο από ένα ποστ λιγότερο.
  const idi = new Set(queue.posts.map((p) => `${p.kind}:${p.ref || p.link || ''}`));

  const kopika = {};
  const etoima = ypopsifia()
    .filter((it) => {
      if (idi.has(`${it.kind}:${it.ref}`)) { kopika.ανέβηκε = (kopika.ανέβηκε || 0) + 1; return false; }
      const giati = perna(it, rules, tora);
      if (giati) { kopika[giati] = (kopika[giati] || 0) + 1; return false; }
      return true;
    })
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date));

  console.log(`Υποψήφια: ${etoima.length}. Κόπηκαν: `
    + (Object.keys(kopika).length
      ? Object.entries(kopika).map(([k, v]) => `${k} ${v}`).join(', ')
      : '—'));

  if (!etoima.length) return 0;

  const perno = etoima.slice(0, Math.min(ANA_TREXIMO, rules.max_imera - simera.length));

  for (const it of perno) {
    const entry = {
      id: `${now.toISOString().replace(/[-:.TZ]/g, '').slice(0, 14)}-auto-${it.kind}-${it.id}`.slice(0, 180),
      kind: it.kind,
      ref: it.ref,
      title: it.title,
      image: it.image || '',
      text: it.title,
      targets: targets,
      status: 'pending',
      at: now.toISOString(),
      by: 'auto',
    };
    if (it.link) entry.link = it.link;

    console.log(`${DRY ? '[δοκιμή] ' : ''}→ ${it.kind}: ${it.title.slice(0, 80)}`);
    if (!DRY) queue.posts.unshift(entry);
  }

  if (DRY) {
    console.log('Δοκιμή — δεν γράφτηκε τίποτα.');
    return 0;
  }

  fs.writeFileSync(QUEUE_FILE, JSON.stringify(queue, null, 2) + '\n');
  console.log(`Μπήκαν ${perno.length}. Σήμερα σύνολο ${simera.length + perno.length}/${rules.max_imera}.`);
  return 0;
}

process.exit(main());
