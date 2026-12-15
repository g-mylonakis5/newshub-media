'use strict';

// Το ευρετήριο αναζήτησης των ΠΑΛΙΩΝ άρθρων — ένα αρχείο αντί για 3.861.
//
// ΓΙΑΤΙ ΥΠΑΡΧΕΙ (15 Δεκ 2026)
// Το data/news.json κρατάει σκόπιμα 600 άρθρα (KEEP στο fetch-news.js).
// Όταν ένα άρθρο βγαίνει από εκείνο το παράθυρο, η σελίδα του ΔΕΝ
// σβήνεται: μπορεί να έχει ήδη μοιραστεί ή να την έχει δείκτες η Google,
// και η διαγραφή θα την έκανε 404. Αυτή είναι ρητή απόφαση και μένει.
//
// Το σχόλιο στο build.js όμως έλεγε «ο φάκελος μεγαλώνει με τα σώματα,
// και το fetch-news.js τα κρατάει φραγμένα». Αυτό ΔΕΝ ίσχυε ποτέ: το
// fetch-news.js δεν σβήνει σώματα. 4.946 σώματα για 639 ζωντανά άρθρα.
// Μαζί τους μεγάλωσε και το pagefind, που γράφει ένα αρχείο ανά σελίδα,
// μέχρι που στις 14 Δεκ περάσαμε τα 20.000 αρχεία της Cloudflare και
// πάγωσε όλο το site για 16 ώρες.
//
// Η λύση κρατάει και τα δύο: οι σελίδες μένουν ζωντανές, αλλά βγαίνουν
// από το pagefind και μπαίνουν εδώ. Καμία διεύθυνση δεν γίνεται 404.
//
// ΤΙ ΑΛΛΑΖΕΙ ΣΤΗΝ ΑΝΑΖΗΤΗΣΗ: τα 639 ΖΩΝΤΑΝΑ άρθρα μένουν στο pagefind με
// πλήρη αναζήτηση μέσα στο κείμενο. Τα παλιά βρίσκονται από τον τίτλο
// και την αρχή του κειμένου, όχι από οποιαδήποτε λέξη του σώματος. Για
// άρθρο που έχει ήδη φύγει από τη ροή, ο τίτλος είναι ό,τι θυμάται
// κανείς — και είναι ό,τι πληκτρολογεί.

const fs = require('fs');
const path = require('path');

// Πόσο κρατάμε από την αρχή του κειμένου. Η πρώτη παράγραφος μιας
// είδησης λέει το ποιος-τι-πού· παρακάτω αρχίζουν οι λεπτομέρειες.
const MIKOS = 160;

function aplo(keimeno) {
  return String(keimeno || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/ς/g, 'σ');
}

// Το «body» των σωμάτων είναι άλλοτε κείμενο, άλλοτε πίνακας
// παραγράφων, άλλοτε πίνακας αντικειμένων. Το ισιώνουμε.
function proto(body) {
  if (!body) return '';
  if (typeof body === 'string') return body;

  if (Array.isArray(body)) {
    for (const k of body) {
      const s = typeof k === 'string' ? k : (k && (k.text || k.keimeno || k.p || ''));
      if (s && String(s).trim().length > 40) return String(s);
    }
    return '';
  }

  return String(body.text || body.keimeno || '');
}

function kathari(keimeno) {
  const k = String(keimeno || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (k.length <= MIKOS) return k;
  const kommeno = k.slice(0, MIKOS);
  const keno = kommeno.lastIndexOf(' ');
  return `${keno > 80 ? kommeno.slice(0, keno) : kommeno}…`;
}

//   0  τίτλος
//   1  ημερομηνία  ΕΕΕΕ-ΜΜ-ΗΗ
//   2  διεύθυνση της σελίδας μας
//
// ΧΩΡΙΣ ΑΠΟΣΠΑΣΜΑ ΚΕΙΜΕΝΟΥ. Μετρημένο 15 Δεκ 2026, συμπιεσμένο:
//   μόνο τίτλος         364 KB   ← εδώ
//   + 80 χαρακτήρες     525 KB
//   + 160 χαρακτήρες    657 KB
// Τα 293 KB αγόραζαν την εύρεση λέξης που υπάρχει στην πρώτη παράγραφο
// αλλά όχι στον τίτλο. Δεν τα αξίζει εδώ: τα 639 ΖΩΝΤΑΝΑ άρθρα έχουν
// ούτως ή άλλως πλήρη αναζήτηση κειμένου μέσω pagefind, και για άρθρο
// που έφυγε από τη ροή ο τίτλος είναι ό,τι θυμάται κανείς. Αν χρειαστεί
// ποτέ βαθύτερη αναζήτηση στα παλιά, μπαίνει ΔΕΥΤΕΡΟ αρχείο που
// κατεβαίνει μόνο όταν ο τίτλος δεν βρει τίποτα.
const SEIRA = ['titlos', 'imerominia', 'dief'];

// «orfana» = τα ονόματα αρχείων (π.χ. «kati.html») που ΔΕΝ είναι πια στη
// ροή. Τα διαβάζουμε από τα σώματα, όχι από το HTML: τα σώματα έχουν
// έτοιμο τίτλο και κείμενο, το HTML θα ήθελε διάβασμα 3.861 αρχείων.
function evretirio(orfana, fakelosSomaton) {
  const v = [];

  for (const onoma of orfana) {
    const id = onoma.replace(/\.html$/, '');
    const soma = path.join(fakelosSomaton, `${id}.json`);

    let j = null;
    try {
      j = JSON.parse(fs.readFileSync(soma, 'utf8'));
    } catch {
      // Σελίδα χωρίς σώμα: υπάρχει στον δίσκο αλλά δεν ξέρουμε τι λέει.
      // Δεν τη βάζουμε στο ευρετήριο — μένει όμως ζωντανή στη
      // διεύθυνσή της, που είναι το ζητούμενο.
      continue;
    }

    const titlos = String(j.title || '').trim();
    if (!titlos) continue;

    v.push([
      titlos,
      String(j.fetched || '').slice(0, 10),
      `arthro/${id}.html`,
    ]);
  }

  v.sort((a, b) => String(b[1]).localeCompare(String(a[1])));
  return { seira: SEIRA, v };
}

function grapse(orfana, fakelos, fakelosSomaton) {
  const e = evretirio(orfana, fakelosSomaton);
  const arxeio = path.join(fakelos, 'anazitisi-arthra.json');
  fs.writeFileSync(arxeio, JSON.stringify(e));

  const kb = Math.round(fs.statSync(arxeio).size / 1024);
  console.log(`Ευρετήριο παλιών άρθρων: ${e.v.length} άρθρα σε 1 αρχείο, ${kb} KB`);

  return { plithos: e.v.length, kb };
}

module.exports = { grapse, evretirio, aplo, kathari, proto, MIKOS };
