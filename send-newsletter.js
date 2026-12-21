'use strict';

// Τα δύο δελτία:
//   podcast   — Παρασκευή από τις 12:00, τα επεισόδια και τα βίντεο της εβδομάδας
//   eidiseis  — Τρίτη και Πέμπτη από τις 13:00, τα must read
//
// «ΑΠΟ ΤΙΣ», όχι «στις». Το cron των Actions δεν είναι ρολόι: τα τρία
// πρώτα προγραμματισμένα τρεξίματα ξύπνησαν 8 ως 11 ώρες αργότερα και
// ακυρώθηκαν όλα, γιατί εδώ ζητούσαμε ΑΚΡΙΒΩΣ τη σωστή ώρα. Τώρα φεύγει
// η πρώτη φορά που θα ξυπνήσει μέσα στη σωστή μέρα και από την ώρα του
// δελτίου και μετά — και το ιστορικό εμποδίζει δεύτερο δελτίο την ίδια
// μέρα, ό,τι κι αν κάνει το cron.
//
//   node send-newsletter.js --eidos eidiseis --dry
//   node send-newsletter.js --dry          — τυπώνει, δεν στέλνει τίποτα
//   node send-newsletter.js --dry --html   — τυπώνει ΟΛΟ το HTML
//   node send-newsletter.js --se a@b.gr    — στέλνει μόνο σε μία διεύθυνση
//   node send-newsletter.js --tora         — αγνοεί τον έλεγχο ώρας
//   node send-newsletter.js                — στέλνει αληθινά
//
// Ρυθμίσεις (GitHub Secrets):
//   NEWSLETTER_KLEIDI — ΤΟ ΙΔΙΟ μυστικό με το Cloudflare Pages. Με αυτό
//                       διαβάζουμε τη λίστα ΚΑΙ υπογράφουμε τους
//                       συνδέσμους διαγραφής. Αν διαφέρει έστω κατά ένα
//                       γράμμα, οι σύνδεσμοι διαγραφής δεν θα δουλεύουν.
//   BREVO_KLEIDI      — το API key του Brevo
//   NEWSLETTER_FROM   — η διεύθυνση αποστολής
//
// ΓΙΑΤΙ ΕΝΑ ΜΗΝΥΜΑ ΑΝΑ ΣΥΝΔΡΟΜΗΤΗ: ο σύνδεσμος διαγραφής είναι
// υπογεγραμμένος για τον καθένα χωριστά. Ένα ομαδικό μήνυμα θα έδινε
// στον έναν τον σύνδεσμο του άλλου.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const { episodeUrl, videoUrl, mustReadGiaDeltio } = require('./build.js');

const SITE_URL = process.env.SITE_URL || 'https://newshubmedia.gr';
const ARXEIO = path.join(__dirname, 'data/newsletter-stalmena.json');

// Πόσα μπαίνουν στο δελτίο. Αποφασίστηκε 2 Δεκ 2026.
const POSA_EPEISODIA = 5;
const POSA_VINTEO = 3;

// Το παράθυρο: ό,τι βγήκε τις τελευταίες επτά μέρες. Λίγο παραπάνω από
// εβδομάδα, ώστε ένα επεισόδιο που βγήκε Παρασκευή πρωί να μη χαθεί
// ανάμεσα σε δύο δελτία.
const MERES = 7.5;

// Το δωρεάν Brevo δίνει 300 μηνύματα την ημέρα. Σταματάμε λίγο πριν:
// τα email επιβεβαίωσης από το site φεύγουν από τον ίδιο λογαριασμό και
// δεν θέλουμε να τα φάει το δελτίο.
const ORIO_IMERAS = 280;

// Όσο κρατάμε ότι κάτι στάλθηκε. Μετά δεν έχει νόημα: δεν πρόκειται να
// ξαναμπεί σε δελτίο επεισόδιο τριών μηνών.
const ZOI_ISTORIKOU = 120 * 24 * 60 * 60 * 1000;

const DRY = process.argv.includes('--dry');
const DEIXE_HTML = process.argv.includes('--html');
const TORA = process.argv.includes('--tora');
const MONO_SE = (() => {
  const i = process.argv.indexOf('--se');
  return i >= 0 ? process.argv[i + 1] : '';
})();

// Τα δύο δελτία. Ίδιος μηχανισμός αποστολής, άλλο περιεχόμενο και άλλη
// μέρα — γι' αυτό ζουν στο ίδιο αρχείο: ό,τι αλλάξει στην αποστολή, στη
// διαγραφή ή στο όριο της ημέρας ισχύει αυτόματα και για τα δύο.
const EIDI = {
  podcast: { meres: ['Fri'], ora: 12 },
  eidiseis: { meres: ['Tue', 'Thu'], ora: 13 },
};

const EIDOS = (() => {
  const i = process.argv.indexOf('--eidos');
  const x = i >= 0 ? process.argv[i + 1] : 'podcast';
  if (!EIDI[x]) {
    console.error(`Άγνωστο είδος «${x}». Δέχομαι: ${Object.keys(EIDI).join(', ')}.`);
    process.exit(1);
  }
  return x;
})();

// ---------------------------------------------------------------------
// Μικρά εργαλεία
// ---------------------------------------------------------------------

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// Οι τίτλοι από το feed έρχονται με οντότητες HTML μέσα τους.
function decode(s) {
  return String(s == null ? '' : s)
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
}

const MINES = ['Ιανουαρίου', 'Φεβρουαρίου', 'Μαρτίου', 'Απριλίου', 'Μαΐου',
  'Ιουνίου', 'Ιουλίου', 'Αυγούστου', 'Σεπτεμβρίου', 'Οκτωβρίου',
  'Νοεμβρίου', 'Δεκεμβρίου'];

function imerominia(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const meros = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Athens', day: 'numeric', month: 'numeric',
  }).formatToParts(d);
  // Το en-GB δίνει «02». Το μηδέν μπροστά δεν λέγεται στα ελληνικά.
  const mera = String(Number(meros.find((p) => p.type === 'day').value));
  const minas = Number(meros.find((p) => p.type === 'month').value) - 1;
  return `${mera} ${MINES[minas]}`;
}

function diarkeia(seconds) {
  const s = Number(seconds);
  if (!Number.isFinite(s) || s <= 0) return '';
  const lepta = Math.round(s / 60);
  if (lepta < 60) return `${lepta}′`;
  return `${Math.floor(lepta / 60)}ω ${lepta % 60}′`;
}

function kopse(keimeno, orio) {
  const t = decode(keimeno).trim();
  if (t.length <= orio) return t;
  return `${t.slice(0, orio).replace(/\s+\S*$/, '')}…`;
}

// Το Cloudflare Pages σερβίρει τις σελίδες ΧΩΡΙΣ την κατάληξη και
// ανακατευθύνει όποιον τη γράψει. Αυτή χωρίς την κατάληξη είναι και η
// canonical του site, άρα βάζουμε κατευθείαν αυτήν: ένα άλμα λιγότερο
// και ο ίδιος σύνδεσμος με εκείνον που μοιράζονται οι αναγνώστες.
function apoluti(diadromi) {
  return `${SITE_URL}/${diadromi.replace(/\.html$/, '')}`;
}

// Η ώρα στην Αθήνα. Το cron των Actions μετράει σε UTC και η διαφορά
// αλλάζει δύο φορές τον χρόνο — χωρίς αυτό το δελτίο θα έφευγε 13:00
// το καλοκαίρι.
function oraAthinas() {
  const f = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Athens', weekday: 'short', hour: 'numeric', hour12: false,
  }).formatToParts(new Date());
  return {
    mera: f.find((p) => p.type === 'weekday').value,
    ora: Number(f.find((p) => p.type === 'hour').value),
  };
}

// Η ημερομηνία στην Αθήνα, ΥΥΥΥ-ΜΜ-ΗΗ. Με αυτήν κρίνουμε αν το δελτίο
// έφυγε ήδη σήμερα — όχι με την ημερομηνία UTC, που αλλάζει δύο ώρες
// νωρίτερα και θα άφηνε δεύτερο δελτίο να φύγει μετά τα μεσάνυχτα.
function imeraAthinas() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Athens' })
    .format(new Date());
}

// Έφυγε ήδη σήμερα αυτό το δελτίο; Το ιστορικό κρατά είδος και ώρα κάθε
// αποστολής — αυτό είναι το μόνο που εμποδίζει τα πολλά ξυπνήματα της
// ίδιας μέρας να στείλουν το δελτίο δεύτερη φορά.
function stalthikeSimera(istoriko, eidos, simera) {
  return (istoriko || []).some((x) => x && x.eidos === eidos
    && imeraApo(x.pote) === simera);
}

function imeraApo(iso) {
  const t = new Date(iso).getTime();
  if (isNaN(t)) return '';
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Athens' })
    .format(new Date(t));
}

// ---------------------------------------------------------------------
// Τα κουπόνια διαγραφής
//
// ΙΔΙΟΣ αλγόριθμος με το functions/newsletter/_koina.js. Δεν μπορούμε να
// μοιραστούμε τον κώδικα: εκείνο τρέχει σε Cloudflare Worker με
// WebCrypto, αυτό σε Node. Αν αλλάξει εκεί, αλλάζει και εδώ — αλλιώς
// κανένας σύνδεσμος διαγραφής δεν θα ανοίγει.
// ---------------------------------------------------------------------

function b64url(buf) {
  return Buffer.from(buf).toString('base64')
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function kouponiDiagrafis(kleidi, email) {
  const soma = b64url(Buffer.from(`d.${email}.0`, 'utf8'));
  const sig = crypto.createHmac('sha256', kleidi).update(soma).digest();
  return `${soma}.${b64url(sig)}`;
}

// ---------------------------------------------------------------------
// Η λίστα των συνδρομητών
// ---------------------------------------------------------------------

async function syndromites(kleidi) {
  const url = `${SITE_URL}/newsletter/lista?kleidi=${encodeURIComponent(kleidi)}`;
  const res = await fetch(url, { headers: { Accept: 'application/json' } });

  if (res.status === 403) {
    throw new Error('Η λίστα απάντησε 403. Το NEWSLETTER_KLEIDI εδώ δεν '
      + 'είναι το ίδιο με εκείνο στο Cloudflare Pages.');
  }
  if (!res.ok) {
    throw new Error(`Η λίστα απάντησε ${res.status}.`);
  }

  const data = await res.json();
  return (data.syndromites || []).map((s) => s.email).filter(Boolean);
}

// ---------------------------------------------------------------------
// Τι μπαίνει στο δελτίο
// ---------------------------------------------------------------------

function diavaseArxeio() {
  try {
    const x = JSON.parse(fs.readFileSync(ARXEIO, 'utf8'));
    return {
      stalmena: x.stalmena || {},
      imera: x.imera || '',
      posaSimera: Number(x.posaSimera) || 0,
      istoriko: Array.isArray(x.istoriko) ? x.istoriko : [],
    };
  } catch (err) {
    // Πρώτη φορά, ή χαλασμένο αρχείο. Ξεκινάμε καθαρά — το χειρότερο που
    // μπορεί να γίνει είναι να ξαναμπεί κάτι που είχε ήδη σταλεί.
    return { stalmena: {}, imera: '', posaSimera: 0, istoriko: [] };
  }
}

// Κρατάει την ΠΡΩΤΗ εγγραφή κάθε κωδικού και πετάει τις υπόλοιπες.
//
// ΓΙΑΤΙ (21 Δεκ 2026): το ίδιο βίντεο μπαίνει σε πολλές λίστες του
// YouTube, και το data/videos.json έχει μία εγγραφή ΑΝΑ ΛΙΣΤΑ — 3.972
// εγγραφές για 3.213 βίντεο, 759 διπλές. Ένα βίντεο βρέθηκε σε
// τέσσερις λίστες.
//
// Το φίλτρο «!stalmena[...]» δεν το έπιανε: κοιτάζει μόνο τι έχει
// σταλεί ΠΑΛΙΟΤΕΡΑ. Μέσα στο ίδιο δελτίο και οι τρεις εγγραφές ήταν
// καινούργιες, οπότε πέρασαν όλες. Το αφεντικό είδε το ίδιο podcast
// τρεις φορές, με διαφορετική λίστα από κάτω.
//
// Το site δεν είχε ποτέ αυτό το πρόβλημα — φτιάχνει μία σελίδα ανά
// κωδικό. Μόνο το δελτίο μετρούσε εγγραφές αντί για βίντεο.
function monadika(lista, kleidi) {
  const eida = new Set();
  return lista.filter((x) => {
    const k = kleidi(x);
    if (eida.has(k)) return false;
    eida.add(k);
    return true;
  });
}

function dialexe(stalmena) {
  const episodes = JSON.parse(fs.readFileSync(path.join(__dirname, 'data/episodes.json'), 'utf8'));
  const videos = JSON.parse(fs.readFileSync(path.join(__dirname, 'data/videos.json'), 'utf8'));

  const apo = Date.now() - MERES * 24 * 60 * 60 * 1000;
  const fresko = (d) => {
    const t = new Date(d).getTime();
    return Number.isFinite(t) && t >= apo && t <= Date.now() + 60 * 60 * 1000;
  };

  // Σειρά: φιλτράρω → ταξινομώ → κρατάω ένα ανά κωδικό → κόβω.
  // Το ξεδιπλωμα ΠΡΙΝ το κόψιμο, αλλιώς οι διπλές θα έπιαναν θέσεις
  // που ανήκουν σε άλλα επεισόδια. Και ΜΕΤΑ την ταξινόμηση, ώστε να
  // επιβιώνει η πιο πρόσφατη εγγραφή.
  const ep = monadika(
    episodes
      .filter((e) => fresko(e.date) && !stalmena[`ep:${e.id}`])
      .sort((a, b) => new Date(b.date) - new Date(a.date)),
    (e) => `ep:${e.id}`,
  )
    .slice(0, POSA_EPEISODIA)
    .map((e) => ({
      kleidi: `ep:${e.id}`,
      eidos: 'ep',
      titlos: decode(e.headline || e.title),
      ypo: [e.guest, diarkeia(e.seconds)].filter(Boolean).join(' · '),
      pote: imerominia(e.date),
      eikona: e.image,
      url: apoluti(episodeUrl(e)),
    }));

  const vid = monadika(
    videos
      .filter((v) => fresko(v.date) && !stalmena[`vid:${v.id}`])
      .sort((a, b) => new Date(b.date) - new Date(a.date)),
    (v) => `vid:${v.id}`,
  )
    .slice(0, POSA_VINTEO)
    .map((v) => ({
      kleidi: `vid:${v.id}`,
      eidos: 'vid',
      titlos: decode(v.title),
      ypo: v.show || '',
      pote: imerominia(v.date),
      eikona: v.image,
      url: apoluti(videoUrl(v)),
    }));

  return { ep, vid };
}

// Το δελτίο των ειδήσεων. Η επιλογή γίνεται στο build.js, με την ίδια
// συνάρτηση που γεμίζει τη λωρίδα της αρχικής: αλλιώς ο συνδρομητής θα
// έπαιρνε άλλα άρθρα από αυτά που βλέπει ο επισκέπτης.
function dialexeEidiseis(stalmena) {
  const { cheirokinita, ola } = mustReadGiaDeltio();

  // ΑΠΟΦΑΣΗ 2 Δεκ 2026: αν έστω ένα είναι φρέσκια χειροκίνητη επιλογή,
  // το δελτίο λέγεται «Must read». Αλλιώς λέει καθαρά ότι είναι οι
  // τελευταίες ειδήσεις. Δεν αποδίδουμε σε άνθρωπο επιλογή που έκανε
  // μόνος του ο κώδικας.
  const dikoTous = cheirokinita.length > 0;
  const arthra = ola
    .filter((a) => !stalmena[a.kleidi])
    .map((a) => ({ ...a, pote: imerominia(a.pote) }));

  return {
    arthra,
    titlos: dikoTous ? 'MUST READ' : 'ΟΙ ΕΙΔΗΣΕΙΣ ΤΩΝ ΤΕΛΕΥΤΑΙΩΝ ΗΜΕΡΩΝ',
    ypotitlos: dikoTous
      ? 'Τα άρθρα που ξεχώρισε η σύνταξη'
      : 'Οι πιο πρόσφατες ειδήσεις από το newshub.gr',
  };
}

// Το δελτίο, όποιο κι αν είναι: ενότητες με όνομα, και από κάτω η ίδια
// πλακέτα για το καθένα. Το «items» είναι όλα μαζί — το χρειάζονται το
// θέμα του μηνύματος και το αρχείο των σταλμένων.
function ftiaxeDeltio(stalmena) {
  if (EIDOS === 'eidiseis') {
    const { arthra, titlos, ypotitlos } = dialexeEidiseis(stalmena);
    return { ypotitlos, enotites: [{ titlos, items: arthra }], items: arthra };
  }

  const { ep, vid } = dialexe(stalmena);
  return {
    ypotitlos: 'Η εβδομάδα σε ήχο και εικόνα',
    enotites: [
      { titlos: 'ΤΑ ΕΠΕΙΣΟΔΙΑ', items: ep },
      { titlos: 'ΤΑ ΒΙΝΤΕΟ', items: vid },
    ],
    items: [...ep, ...vid],
  };
}

// ---------------------------------------------------------------------
// Το μήνυμα
// ---------------------------------------------------------------------

// Πίνακες και ενσωματωμένα στυλ: οι εφαρμογές email δεν υποστηρίζουν
// flexbox, grid, ούτε <style> στην κεφαλίδα με βεβαιότητα.
const FONDO = '#0A1322';
const KEIMENO = '#EDF1F6';
const SVISMENO = '#8A95A6';
const GRAMMI = '#1D2D44';
const KITRINO = '#D9A441';

const SIMATA = { ep: 'ΕΠΕΙΣΟΔΙΟ', vid: 'ΒΙΝΤΕΟ', arthro: '' };

function kommati(it) {
  // Στα άρθρα η κατηγορία («Κρήτη», «Υγεία») λέει ήδη τι είναι. Μια
  // ετικέτα «ΑΡΘΡΟ» από πάνω δεν προσθέτει τίποτα.
  const ypo = [SIMATA[it.eidos], it.ypo, it.pote].filter(Boolean).join(' · ');

  return `
      <tr><td style="padding:0 0 28px;">
        <a href="${esc(it.url)}" style="text-decoration:none;color:${KEIMENO};">
          ${it.eikona ? `<img src="${esc(it.eikona)}" alt="" width="480" height="270"
               style="display:block;border:0;width:100%;max-width:480px;height:auto;border-radius:4px;">` : ''}
          <div style="font:400 12px/1.4 Arial,sans-serif;color:${KITRINO};
                      letter-spacing:0.14em;padding:12px 0 6px;">${esc(ypo)}</div>
          <div style="font:400 18px/1.35 Georgia,serif;color:${KEIMENO};">${esc(it.titlos)}</div>
        </a>
      </td></tr>`;
}

function htmlDeltiou(deltio, diagrafiUrl) {
  const enotita = ({ titlos, items: lista }) => (lista.length ? `
      <tr><td style="font:400 13px/1.4 Arial,sans-serif;color:${SVISMENO};
                     letter-spacing:0.2em;border-top:1px solid ${GRAMMI};
                     padding:28px 0 20px;">${titlos}</td></tr>
      ${lista.map(kommati).join('')}` : '');

  return `<!doctype html>
<html lang="el"><body style="margin:0;padding:0;background:${FONDO};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"
       style="background:${FONDO};padding:32px 16px;">
  <tr><td align="center">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;">

      <tr><td style="padding-bottom:8px;">
        <a href="${SITE_URL}/"><img src="${SITE_URL}/shows/logo-full-dark.png"
             alt="Newshub Media" width="200" height="67"
             style="display:block;border:0;width:200px;height:auto;"></a>
      </td></tr>
      <tr><td style="font:400 13px/1.6 Arial,sans-serif;color:${SVISMENO};padding-bottom:24px;">
        ${esc(deltio.ypotitlos)}
      </td></tr>

      ${deltio.enotites.map(enotita).join('')}

      <tr><td style="border-top:1px solid ${GRAMMI};padding:24px 0 0;
                     font:400 12px/1.7 Arial,sans-serif;color:#6E7889;">
        Το λαμβάνεις επειδή γράφτηκες στο newsletter του Newshub Media.<br>
        <a href="${esc(diagrafiUrl)}" style="color:${SVISMENO};">Διαγραφή με ένα κλικ</a>
        &nbsp;·&nbsp;
        <a href="${SITE_URL}/" style="color:${SVISMENO};">newshubmedia.gr</a>
      </td></tr>

    </table>
  </td></tr>
</table>
</body></html>`;
}

// Η σκέτη εκδοχή. Δεν είναι διακοσμητική: χωρίς αυτήν τα φίλτρα
// ανεπιθύμητων βαθμολογούν χειρότερα ένα μήνυμα που είναι μόνο HTML.
function keimenoDeltiou(deltio, diagrafiUrl) {
  const enotites = deltio.enotites.filter((e) => e.items.length).map((e) => {
    const grammes = e.items.map((it) => (
      `${[SIMATA[it.eidos], it.ypo, it.pote].filter(Boolean).join(' · ')}\n`
      + `${it.titlos}\n${it.url}\n`
    ));
    return `${e.titlos}\n\n${grammes.join('\n')}`;
  });

  return `${deltio.ypotitlos}\n\n${enotites.join('\n')}\n`
    + `---\nΤο λαμβάνεις επειδή γράφτηκες στο newsletter του Newshub Media.\n`
    + `Διαγραφή: ${diagrafiUrl}\n`;
}

// Το θέμα βγαίνει από τον πρώτο τίτλο, όχι από σταθερό κείμενο: ένα
// «Newsletter #12» δεν λέει τίποτα στα εισερχόμενα και δεν ανοίγεται.
function thema(deltio) {
  const proto = deltio.items[0];
  if (!proto) return 'Newshub Media';
  return `Newshub Media: ${kopse(proto.titlos, 60)}`;
}

// ---------------------------------------------------------------------
// Η αποστολή
// ---------------------------------------------------------------------

async function steile(env, { pros, thema: th, html, keimeno, listUnsub }) {
  let res;
  try {
    res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': env.BREVO_KLEIDI,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        sender: { name: env.NEWSLETTER_ONOMA || 'Newshub Media', email: env.NEWSLETTER_FROM },
        to: [{ email: pros }],
        subject: th,
        htmlContent: html,
        textContent: keimeno,
        headers: {
          'List-Unsubscribe': `<${listUnsub}>`,
          'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
        },
      }),
    });
  } catch (err) {
    return { ok: false, error: `δεν απάντησε ο πάροχος — ${err.message}` };
  }

  if (res.ok) return { ok: true };

  const detail = (await res.text()).slice(0, 200);

  // Το κλειδί του Brevo λήγει 2 Δεκεμβρίου 2027. Όταν λήξει, η απάντηση
  // είναι 401 και το μήνυμα από μόνο του δεν το λέει καθαρά.
  if (res.status === 401) {
    return {
      ok: false,
      error: 'ο πάροχος απάντησε 401 — το BREVO_KLEIDI είναι λάθος ή ΕΛΗΞΕ. '
        + 'Φτιάξε καινούργιο στο Brevo (SMTP & API → API keys) και άλλαξέ το '
        + 'ΚΑΙ στα GitHub Secrets ΚΑΙ στο Cloudflare Pages.',
    };
  }
  if (res.status === 429) {
    return { ok: false, error: 'εξαντλήθηκε το ημερήσιο όριο του Brevo.', orio: true };
  }
  return { ok: false, error: `ο πάροχος απάντησε ${res.status}: ${detail}` };
}

// ---------------------------------------------------------------------

async function main() {
  const env = process.env;

  if (!env.NEWSLETTER_KLEIDI) {
    console.error('Λείπει το NEWSLETTER_KLEIDI.');
    process.exit(1);
  }
  if (!DRY && (!env.BREVO_KLEIDI || !env.NEWSLETTER_FROM)) {
    console.error('Λείπει το BREVO_KLEIDI ή το NEWSLETTER_FROM.');
    process.exit(1);
  }

  const programma = EIDI[EIDOS];
  const arxeio = diavaseArxeio();

  if (!TORA) {
    const { mera, ora } = oraAthinas();
    const simera = imeraAthinas();

    // Σωστή μέρα και από την ώρα του δελτίου και μετά. Πιο πάνω όριο δεν
    // βάζουμε: ένα δελτίο που φτάνει 9 το βράδυ είναι ασύγκριτα καλύτερο
    // από δελτίο που δεν έφυγε ποτέ.
    if (!programma.meres.includes(mera) || ora < programma.ora) {
      console.log(`Το «${EIDOS}» φεύγει ${programma.meres.join('/')} από τις `
        + `${programma.ora}:00 Αθήνας. Τώρα είναι ${mera} ${ora}:00. Τέλος.`);
      return;
    }

    if (stalthikeSimera(arxeio.istoriko, EIDOS, simera)) {
      console.log(`Το «${EIDOS}» έφυγε ήδη σήμερα (${simera}). Τέλος.`);
      return;
    }
  }
  const deltio = ftiaxeDeltio(arxeio.stalmena);

  if (!deltio.items.length) {
    console.log('Τίποτα καινούργιο. Δεν στέλνω άδειο δελτίο.');

    // Το σημειώνουμε. Ο φύλακας (check-newsletter.js) κοιτάζει αν ο
    // μηχανισμός ΕΤΡΕΞΕ τη μέρα του δελτίου — χωρίς αυτή την εγγραφή,
    // μια ήσυχη μέρα χωρίς must read θα φαινόταν ίδια με βλάβη και θα
    // άνοιγε issue για το τίποτα.
    if (!DRY && !MONO_SE) {
      arxeio.istoriko.unshift({
        pote: new Date().toISOString(), eidos: EIDOS,
        thema: '(τίποτα καινούργιο)', kommatia: 0, paralipes: 0,
      });
      arxeio.istoriko = arxeio.istoriko.slice(0, 60);
      fs.writeFileSync(ARXEIO, `${JSON.stringify(arxeio, null, 2)}\n`);
      console.log(`Γράφτηκε το ${path.relative(__dirname, ARXEIO)}.`);
    }
    return;
  }

  console.log(`Δελτίο «${EIDOS}» — ${deltio.ypotitlos}`);
  deltio.enotites.filter((e) => e.items.length).forEach((e) => {
    console.log(`  ${e.titlos}`);
    e.items.forEach((it) => console.log(`    · ${it.titlos}`));
  });

  const lista = MONO_SE
    ? [MONO_SE]
    : await syndromites(env.NEWSLETTER_KLEIDI);

  if (!lista.length) {
    console.log('Κανένας συνδρομητής ακόμα. Δεν σημειώνω τίποτα ως σταλμένο.');
    return;
  }

  // Το ημερήσιο όριο μετριέται ανά ημέρα Αθήνας, όπως και η αποστολή.
  const simera = imeraAthinas();
  const idiStalthikan = arxeio.imera === simera ? arxeio.posaSimera : 0;
  const perithorio = ORIO_IMERAS - idiStalthikan;

  if (lista.length > perithorio) {
    console.error(`Οι συνδρομητές είναι ${lista.length} και σήμερα μένουν `
      + `${perithorio} μηνύματα από το όριο του Brevo. Δεν στέλνω τίποτα — `
      + 'μισό δελτίο είναι χειρότερο από κανένα. Χρειάζεται πληρωμένο πλάνο.');
    process.exit(1);
  }

  if (DRY) {
    const dokimi = htmlDeltiou(deltio, `${SITE_URL}/newsletter/diagrafi?t=DOKIMI`);
    console.log(`\nΔΟΚΙΜΗ — δεν στάλθηκε τίποτα.`);
    console.log(`Θέμα: ${thema(deltio)}`);
    console.log(`Παραλήπτες: ${lista.length}`);
    if (DEIXE_HTML) console.log(`\n${dokimi}`);
    else console.log(`\n${keimenoDeltiou(deltio, `${SITE_URL}/newsletter/diagrafi?t=DOKIMI`)}`);
    return;
  }

  const th = thema(deltio);
  let estalisan = 0;
  const apotixies = [];

  for (const email of lista) {
    const kouponi = kouponiDiagrafis(env.NEWSLETTER_KLEIDI, email);
    const diagrafi = `${SITE_URL}/newsletter/diagrafi?t=${encodeURIComponent(kouponi)}`;

    const r = await steile(env, {
      pros: email,
      thema: th,
      html: htmlDeltiou(deltio, diagrafi),
      keimeno: keimenoDeltiou(deltio, diagrafi),
      listUnsub: diagrafi,
    });

    if (r.ok) {
      estalisan++;
    } else {
      apotixies.push(`${email}: ${r.error}`);
      // Στο ημερήσιο όριο δεν έχει νόημα να συνεχίσουμε.
      if (r.orio) break;
    }

    // Μικρή ανάσα. Το Brevo δεν ζητά ρυθμό, αλλά 300 αιτήματα στη σειρά
    // χωρίς παύση μοιάζουν με επίθεση.
    await new Promise((r2) => setTimeout(r2, 120));
  }

  console.log(`Στάλθηκαν ${estalisan} από ${lista.length}.`);
  apotixies.forEach((a) => console.error(`  ✗ ${a}`));

  if (!estalisan) {
    console.error('Δεν έφυγε κανένα μήνυμα — ΔΕΝ σημειώνω τίποτα ως σταλμένο.');
    process.exit(1);
  }

  // Σημειώνουμε ΜΟΝΟ αν έφυγε τουλάχιστον ένα. Αλλιώς μια αποτυχία θα
  // έκαιγε τα επεισόδια της εβδομάδας και δεν θα τα ξανάβλεπε κανείς.
  if (MONO_SE) {
    console.log('Δοκιμή σε μία διεύθυνση — δεν σημειώνω τίποτα ως σταλμένο.');
    return;
  }

  const tora = new Date().toISOString();
  deltio.items.forEach((it) => { arxeio.stalmena[it.kleidi] = tora; });

  // Καθάρισμα: ό,τι είναι παλιότερο από τη ζωή του ιστορικού φεύγει.
  const palaiotera = Date.now() - ZOI_ISTORIKOU;
  for (const [k, v] of Object.entries(arxeio.stalmena)) {
    if (new Date(v).getTime() < palaiotera) delete arxeio.stalmena[k];
  }

  arxeio.imera = simera;
  arxeio.posaSimera = idiStalthikan + estalisan;
  arxeio.istoriko.unshift({
    pote: tora, eidos: EIDOS, thema: th,
    kommatia: deltio.items.length, paralipes: estalisan,
  });
  arxeio.istoriko = arxeio.istoriko.slice(0, 60);

  fs.writeFileSync(ARXEIO, `${JSON.stringify(arxeio, null, 2)}\n`);
  console.log(`Γράφτηκε το ${path.relative(__dirname, ARXEIO)}.`);
}

// Μόνο όταν μας τρέχουν κατευθείαν. Ο φύλακας (check-newsletter.js)
// ζητάει το EIDI από εδώ, ώστε οι μέρες να ΜΗΝ ξαναγραφτούν αλλού —
// χωρίς αυτή τη γραμμή, σκέτο «require» θα έστελνε δελτίο.
if (require.main === module) {
  main().catch((err) => {
    console.error(`Το δελτίο δεν έφυγε: ${err.message}`);
    process.exit(1);
  });
}

module.exports = { EIDI, ARXEIO };
