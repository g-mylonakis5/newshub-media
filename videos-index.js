'use strict';

// Το ευρετήριο αναζήτησης των βίντεο — ΕΝΑ αρχείο αντί για 3.206.
//
// ΓΙΑΤΙ ΥΠΑΡΧΕΙ (15 Δεκ 2026)
// Το pagefind γράφει ένα μικρό αρχείο ανά σελίδα. Με 3.206 σελίδες
// βίντεο περάσαμε το όριο των 20.000 αρχείων της Cloudflare Pages και
// ΚΑΘΕ ανέβασμα άρχισε να αποτυγχάνει. Ο ζωντανός ιστότοπος πάγωσε για
// 16 ώρες και το κατάλαβε το αφεντικό πριν από εμάς.
//
// Τα βίντεο δεν χρειάζονται μηχανή πλήρους κειμένου: δεν έχουν σώμα
// άρθρου ούτε απομαγνητοφώνηση. Έχουν τίτλο, ημερομηνία, εκπομπή και
// περιγραφή — όλα ήδη στο data/videos.json. Αυτά χωράνε σε ένα αρχείο
// που κατεβαίνει μία φορά, μόνο όταν κάποιος αρχίσει να ψάχνει.
//
// ΔΕΝ είναι «χειρότερη» αναζήτηση: για τίτλο και όνομα καλεσμένου
// βρίσκει ό,τι έβρισκε και το pagefind. Αυτό που χάνεται είναι η
// αναζήτηση μέσα σε μεγάλα κείμενα — που τα βίντεο δεν έχουν.
//
// Τα άρθρα, τα επεισόδια και οι καλεσμένοι ΜΕΝΟΥΝ στο pagefind. Εκεί
// υπάρχουν απομαγνητοφωνήσεις χιλιάδων λέξεων και το χρειάζονται.

const fs = require('fs');
const path = require('path');

// Πόσο κρατάμε από την περιγραφή. Οι περιγραφές του YouTube έχουν ουρά
// με συνδέσμους και hashtags που δεν βοηθάει κανέναν να ψάξει, και
// φουσκώνουν το αρχείο.
//
// Μετρημένο στις 15 Δεκ 2026, συμπιεσμένο όπως το στέλνει η Cloudflare:
//   χωρίς περιγραφή   285 KB
//   120 χαρακτήρες    375 KB   ← εδώ
//   160 χαρακτήρες    402 KB
//   240 χαρακτήρες    460 KB
// Τα 120 είναι αρκετά και για να βρεθεί το βίντεο και για να φανεί μια
// αράδα κάτω από τον τίτλο στα αποτελέσματα.
const MIKOS_PERIGRAFIS = 120;

// Ελληνικά χωρίς τόνους και χωρίς κεφαλαία, ώστε «Κρήτη», «κρητη» και
// «ΚΡΗΤΗ» να είναι το ίδιο πράγμα. Το τελικό σίγμα γίνεται σίγμα: οι
// απομαγνητοφωνήσεις του Buzzsprout δεν έχουν καθόλου τελικά σίγμα
// (δες transcript-quality), άρα δεν εμπιστευόμαστε τη διαφορά.
function aplo(keimeno) {
  return String(keimeno || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/ς/g, 'σ');
}

// Κόβει την ουρά του YouTube: συνδέσμους, hashtags, «Ακολουθήστε μας».
function kathariPerigrafi(keimeno) {
  const katharo = String(keimeno || '')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/#\S+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (katharo.length <= MIKOS_PERIGRAFIS) return katharo;

  // Κόβουμε σε κενό, όχι στη μέση λέξης.
  const kommeno = katharo.slice(0, MIKOS_PERIGRAFIS);
  const teleftaioKeno = kommeno.lastIndexOf(' ');
  return `${teleftaioKeno > 60 ? kommeno.slice(0, teleftaioKeno) : kommeno}…`;
}

// Το αρχείο είναι συμπαγές επίτηδες: κάθε βίντεο είναι ΠΙΝΑΚΑΣ, όχι
// αντικείμενο με ονόματα πεδίων. Με 3.965 βίντεο τα ονόματα των κλειδιών
// θα ήταν μόνα τους πάνω από 200 KB. Η σειρά:
//
//   0  τίτλος
//   1  εκπομπή   αριθμός, δείκτης στον πίνακα «ekpompes»
//   2  ημερομηνία  ΕΕΕΕ-ΜΜ-ΗΗ
//   3  περιγραφή
//   4  διεύθυνση της σελίδας μας — «video/<id>-<τίτλος>.html»
//
// Ο κωδικός του YouTube ΔΕΝ είναι ξεχωριστό πεδίο: βρίσκεται ήδη μέσα
// στη διεύθυνση και ο browser τον βγάζει από εκεί για τη μικρογραφία.
// Δεν είναι μικρολογία — είναι 11 τυχαίοι χαρακτήρες που δεν
// συμπιέζονται, και η επανάληψή τους κόστιζε 211 KB στο κατέβασμα
// (561 → 350 KB). Μετρημένο 15 Δεκ 2026.
//
// Το κείμενο της αναζήτησης (τίτλος + εκπομπή + περιγραφή, χωρίς τόνους)
// ΔΕΝ στέλνεται. Το φτιάχνει ο browser μόλις κατέβει το αρχείο: είναι
// δουλειά μισού δευτερολέπτου και γλιτώνει 1,1 MB κατέβασμα — το μισό
// αρχείο ήταν αντίγραφο του εαυτού του χωρίς τόνους.
const SEIRA = ['titlos', 'ekpompi', 'imerominia', 'perigrafi', 'dief'];

function evretirio(videos, videoUrl) {
  const ekpompes = [];
  const deiktis = new Map();

  const v = [];
  for (const vid of videos || []) {
    if (!vid || !vid.id || !vid.title) continue;

    const onoma = String(vid.show || '').trim();
    if (!deiktis.has(onoma)) {
      deiktis.set(onoma, ekpompes.length);
      ekpompes.push(onoma);
    }

    const titlos = String(vid.title).trim();
    const perigrafi = kathariPerigrafi(vid.summary);

    v.push([
      titlos,
      deiktis.get(onoma),
      String(vid.date || '').slice(0, 10),
      perigrafi,
      videoUrl(vid),
    ]);
  }

  // Νεότερα πρώτα: χωρίς όρο αναζήτησης δείχνουμε τα πρόσφατα, και με
  // όρο σπάμε τις ισοπαλίες με την ημερομηνία.
  v.sort((a, b) => String(b[2]).localeCompare(String(a[2])));

  return { seira: SEIRA, ekpompes, v };
}

function grapse(videos, fakelos, videoUrl) {
  const e = evretirio(videos, videoUrl);
  const arxeio = path.join(fakelos, 'anazitisi-video.json');
  fs.writeFileSync(arxeio, JSON.stringify(e));

  const kb = Math.round(fs.statSync(arxeio).size / 1024);
  console.log(`Ευρετήριο βίντεο: ${e.v.length} βίντεο σε 1 αρχείο, ${kb} KB`
    + ` (αντί για ${e.v.length} αρχεία pagefind)`);

  return { plithos: e.v.length, kb };
}

module.exports = { grapse, evretirio, aplo, kathariPerigrafi, MIKOS_PERIGRAFIS };
