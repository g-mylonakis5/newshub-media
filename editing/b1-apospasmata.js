'use strict';

// Αλυσίδα Β, βήμα 1 — ποιο απόσπασμα αξίζει για reel.
//
//   node editing/b1-apospasmata.js <3-lexeis.json> [--posa 15]
//
// Η μηχανή ΔΕΝ καταλαβαίνει τι είναι είδηση. Δεν προσπαθεί κιόλας.
// Αυτό που κάνει είναι να πετάξει τα εννιά δέκατα που σίγουρα ΔΕΝ
// κάνουν — μισές προτάσεις, μασημένα λόγια, «και μετά είπαμε ότι» —
// και να αφήσει στον άνθρωπο μια λίστα δεκαπέντε γραμμών να διαβάσει
// σε δύο λεπτά. Ο άνθρωπος διαλέγει.
//
// Βγάζει b1-ypopsifia.json δίπλα στο κείμενο, και τυπώνει τη λίστα.

const fs = require('fs');
const path = require('path');

const { oleOiLexeis, gymno, katharo } = require('./4-psalidi.js');
const epilogi = require('./b1-epilogi.js');

// ---------------------------------------------------------------------
// Τα όρια
// ---------------------------------------------------------------------

// Κάτω από 20 δευτερόλεπτα δεν προλαβαίνει να ειπωθεί τίποτα· πάνω από
// 60 το χάνει ο θεατής. Τα Shorts κόβουν ούτως ή άλλως στα 60.
const ELAXISTO = 20;
const MEGISTO = 60;

// Η εισαγωγή και το κλείσιμο είναι πάντα τα ίδια λόγια. Κανένα reel.
const AKRA = 60;

// Πόσα να προτείνει.
const POSA = 15;

// Πόσο μακριά πρέπει να απέχουν δύο προτάσεις μεταξύ τους, ώστε να μην
// προτείνουμε τρεις παραλλαγές του ίδιου σημείου.
const APOSTASI = 15;

// Τέλος πρότασης. Το ελληνικό ερωτηματικό είναι το «;» — και το «·».
const TELOS = /[.!;?·]["»)]?$/;

// Λέξεις που κοιτάνε ΠΙΣΩ. Αν η πρώτη λέξη είναι μία από αυτές, το
// απόσπασμα δεν στέκει μόνο του: ο θεατής δεν έχει ακούσει το «αυτό».
const PISO = new Set([
  'αυτο', 'αυτη', 'αυτος', 'αυτα', 'αυτοι', 'αυτες', 'αυτον', 'αυτην',
  'επισης', 'ομως', 'αλλα', 'και', 'δηλαδη', 'ετσι', 'τοτε', 'εκει',
  'λοιπον', 'αρα', 'επομενως', 'συνεπως', 'παντως', 'ωστοσο', 'ενω',
  'γιατι', 'επειδη', 'οποτε', 'μετα', 'εκεινο', 'εκεινη', 'εκεινος',
  'ναι', 'οχι', 'βεβαια', 'μαλιστα', 'σωστα', 'ακριβως',
]);

// Κουβέντα, όχι περιεχόμενο: χαιρετισμοί, ευχαριστίες, «θα κλείσω με
// αυτό», αναφορές στην ίδια την εκπομπή. Σε κάθε επεισόδιο υπάρχουν
// δεκάδες τέτοιες προτάσεις, είναι καλοδιατυπωμένες και καθαρά
// ηχογραφημένες — δηλαδή βαθμολογούνται ΨΗΛΑ με κάθε άλλο κριτήριο.
// Στην πρώτη δοκιμή (22 Δεκ 2026) το «Ευχαριστώ πολύ για την
// πρόσκληση» βγήκε πέμπτο.
const KOUVENTA = [
  'ευχαριστ', 'καλησπερα', 'καλημερα', 'καλως', 'προσκληση', 'στο στουντιο',
  'θα κλεισω', 'να κλεισουμε', 'η ερωτηση με την οποια', 'αν μου επιτρεψεις',
  'γνωριζομαστε', 'οπως ειπα και νωριτερα', 'να σε καλωσορισω',
  'η εκπομπη', 'οι φιλοι', 'τον νηκο', 'θα μας το επιτρεψουν',
  'ειναι μια πολυ καλη ευκαιρια', 'χαιρομαι',
];

// Σημάδια ότι λέγεται κάτι, όχι ότι απλώς μιλάει. Μικρή λίστα επίτηδες:
// μεγάλη λίστα σημαίνει ότι μαντεύουμε.
const VAROS = [
  'πρεπει', 'δεν πρεπει', 'ποτε', 'παντα', 'πρωτη φορα', 'κινδυν',
  'λαθος', 'προβλημα', 'αληθεια', 'ψεμα', 'κανεις δεν', 'το θεμα ειναι',
  'η ουσια', 'σημασια', 'αποτελεσμα', 'συμφωνα με', 'στοιχεια',
];

// ---------------------------------------------------------------------
// Από λέξεις σε προτάσεις
// ---------------------------------------------------------------------

// Κάθε πρόταση κρατάει τις λέξεις της, ώστε μετά να μετρηθεί βεβαιότητα
// και βάρος χωρίς να ξαναδιαβαστεί το αρχείο.
function protaseis(lexeis) {
  const out = [];
  let trexousa = [];

  for (const l of lexeis) {
    trexousa.push(l);
    if (TELOS.test(String(l.w).trim())) {
      out.push(ftiaxeProtasi(trexousa));
      trexousa = [];
    }
  }

  // Ό,τι έμεινε χωρίς τελεία στο τέλος του αρχείου: το κρατάμε, αλλά
  // θα κοπεί αργότερα γιατί δεν τελειώνει σωστά.
  if (trexousa.length) out.push(ftiaxeProtasi(trexousa, true));

  return out;
}

function ftiaxeProtasi(lexeis, atelis = false) {
  return {
    apo: lexeis[0].s,
    eos: lexeis[lexeis.length - 1].e,
    lexeis,
    keimeno: lexeis.map((l) => String(l.w).trim()).join(' ').replace(/\s+/g, ' '),
    atelis,
  };
}

// ---------------------------------------------------------------------
// Βαθμολογία
// ---------------------------------------------------------------------

function mesosOros(arithmoi) {
  if (!arithmoi.length) return 0;
  return arithmoi.reduce((s, x) => s + x, 0) / arithmoi.length;
}

// Χωρίς τόνους και με πεζά, για να ταιριάζουν οι λίστες.
function atono(s) {
  return String(s)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

// Στέκει μόνο του; Κρίνεται ΜΟΝΟ από την πρώτη λέξη — ό,τι άλλο θα
// ήταν μάντεμα.
function aytoteles(kom) {
  const proti = atono(katharo(kom.lexeis[0].w));
  return !PISO.has(proti);
}

// Έχει κάτι μέσα; Αριθμοί, ονόματα, ερώτηση, ή λέξη-σημάδι.
function varos(kom) {
  const k = atono(kom.keimeno);
  let v = 0;

  if (/\d/.test(kom.keimeno)) v += 1;
  if (/[;?]/.test(kom.keimeno)) v += 1;

  for (const sima of VAROS) {
    if (k.includes(sima)) { v += 1; break; }
  }

  // Κεφαλαίο αρχικό ΜΕΣΑ στην πρόταση σημαίνει όνομα — τόπος, πρόσωπο,
  // φορέας. Η πρώτη λέξη δεν μετράει: κεφαλαίο είναι ούτως ή άλλως.
  let onomata = 0;
  for (let i = 1; i < kom.lexeis.length; i++) {
    const g = gymno(kom.lexeis[i].w);
    if (g.length > 2 && g[0] === g[0].toUpperCase() && g[0] !== g[0].toLowerCase()) onomata++;
  }
  if (onomata >= 2) v += 1;

  return Math.min(v, 4);
}

// Λέξεις ανά δευτερόλεπτο. Πολύ αργά = νεκρός χρόνος· πολύ γρήγορα =
// δεν προλαβαίνει να διαβαστεί ο υπότιτλος.
function pyknotita(kom) {
  const d = kom.eos - kom.apo;
  return d > 0 ? kom.lexeis.length / d : 0;
}

// Πόσες προτάσεις του αποσπάσματος είναι κουβέντα. Όχι ναι/όχι: μία
// ευχαριστία μέσα σε πέντε καλές προτάσεις δεν το ακυρώνει, πέντε στις
// πέντε ναι.
function kouventa(kom) {
  const k = atono(kom.keimeno);
  let posa = 0;
  for (const sima of KOUVENTA) if (k.includes(sima)) posa++;
  return posa;
}

function vathmos(kom, diarkeiaOli) {
  const vevaiotita = mesosOros(kom.lexeis.map((l) => (Number.isFinite(l.p) ? l.p : 0.9)));
  const pyk = pyknotita(kom);

  // 2,0-3,5 λέξεις/δευτ. είναι ο φυσικός ρυθμός. Έξω από αυτό, ποινή
  // ανάλογη της απόστασης.
  const rythmos = pyk < 2 ? Math.max(0, pyk / 2)
    : pyk > 3.5 ? Math.max(0, 1 - (pyk - 3.5) / 2)
      : 1;

  // Η διάρκεια: 30-45 δευτ. είναι ο καλός τόπος.
  const d = kom.eos - kom.apo;
  const mikos = d < 30 ? 0.7 + 0.3 * ((d - ELAXISTO) / 10)
    : d > 45 ? Math.max(0.6, 1 - (d - 45) / 30)
      : 1;

  // Η βεβαιότητα απλώνεται. Όλα τα αποσπάσματα είναι 0,88-0,97, άρα
  // σκέτο «40 × 0,95» έδινε σχεδόν ίδιο βαθμό παντού και η κατάταξη
  // γινόταν τυχαία. Χαρτογραφούμε το 0,85-0,98 σε 0-1.
  const kathara = Math.max(0, Math.min(1, (vevaiotita - 0.85) / 0.13));

  const vathmoi = {
    vevaiotita: 30 * kathara,
    aytoteleia: aytoteles(kom) ? 20 : 0,
    varos: 10 * varos(kom),
    rythmos: 15 * rythmos,
    mikos: 15 * mikos,
    kouventa: -25 * kouventa(kom),
  };

  let synolo = Object.values(vathmoi).reduce((s, x) => s + x, 0);

  // Τα άκρα: εισαγωγή και κλείσιμο δεν γίνονται reel.
  if (kom.apo < AKRA || kom.eos > diarkeiaOli - AKRA) synolo = 0;

  return { synolo: Math.round(synolo), vathmoi };
}

// ---------------------------------------------------------------------
// Τα υποψήφια
// ---------------------------------------------------------------------

// Κάθε παράθυρο διαδοχικών ΟΛΟΚΛΗΡΩΝ προτάσεων που χωράει στα όρια.
// Ολόκληρων: ένα reel που αρχίζει στη μέση πρότασης είναι άχρηστο,
// όσο καλό κι αν είναι αυτό που λέει.
function paratyra(prot) {
  const out = [];

  for (let i = 0; i < prot.length; i++) {
    if (prot[i].atelis) continue;

    for (let j = i; j < prot.length; j++) {
      if (prot[j].atelis) break;

      const d = prot[j].eos - prot[i].apo;
      if (d < ELAXISTO) continue;
      if (d > MEGISTO) break;

      const lexeis = [];
      for (let k = i; k <= j; k++) lexeis.push(...prot[k].lexeis);

      out.push({
        apo: prot[i].apo,
        eos: prot[j].eos,
        lexeis,
        keimeno: prot.slice(i, j + 1).map((p) => p.keimeno).join(' '),
        protaseis: j - i + 1,
      });
    }
  }

  return out;
}

// Από τα επικαλυπτόμενα κρατάμε το καλύτερο. Αλλιώς οι δεκαπέντε
// προτάσεις θα ήταν δεκαπέντε παραλλαγές του ίδιου λεπτού.
function xeChoriseta(vathmologimena, posa) {
  const out = [];

  for (const k of vathmologimena) {
    if (k.vathmos <= 0) continue;

    const piano = out.some((p) => k.apo < p.eos + APOSTASI && p.apo < k.eos + APOSTASI);
    if (piano) continue;

    out.push(k);
    if (out.length >= posa) break;
  }

  return out;
}

function vresApospasmata(segments, { posa = POSA } = {}) {
  const lexeis = oleOiLexeis(segments);
  if (!lexeis.length) return { ypopsifia: [], metrisi: null };

  const diarkeiaOli = lexeis[lexeis.length - 1].e;
  const prot = protaseis(lexeis);

  const ola = paratyra(prot)
    .map((k) => {
      const { synolo, vathmoi } = vathmos(k, diarkeiaOli);
      return {
        apo: Math.round(k.apo * 100) / 100,
        eos: Math.round(k.eos * 100) / 100,
        diarkeia: Math.round((k.eos - k.apo) * 10) / 10,
        protaseis: k.protaseis,
        vathmos: synolo,
        analysi: vathmoi,
        keimeno: k.keimeno,
      };
    })
    .sort((a, b) => b.vathmos - a.vathmos);

  return {
    ypopsifia: xeChoriseta(ola, posa),
    metrisi: {
      protaseis: prot.length,
      paratyra: ola.length,
      diarkeia: Math.round(diarkeiaOli),
    },
  };
}

// ---------------------------------------------------------------------

function ora(d) {
  const m = Math.floor(d / 60);
  const s = Math.round(d % 60);
  return `${m}′${String(s).padStart(2, '0')}″`;
}

function parametros(onoma, prokathorismeno) {
  const i = process.argv.indexOf(`--${onoma}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : prokathorismeno;
}

function main() {
  const eisodos = process.argv[2];

  if (!eisodos || !fs.existsSync(eisodos)) {
    console.error('node editing/b1-apospasmata.js <3-lexeis.json> [--posa 15]');
    process.exit(1);
  }

  const posa = Number(parametros('posa', String(POSA)));
  const j = JSON.parse(fs.readFileSync(eisodos, 'utf8'));
  const { ypopsifia, metrisi } = vresApospasmata(j.segments || [], { posa });

  const exodos = path.join(path.dirname(eisodos), 'b1-ypopsifia.json');
  fs.writeFileSync(exodos, `${JSON.stringify({ metrisi, ypopsifia }, null, 1)}\n`);

  console.log(`${metrisi.protaseis} προτάσεις, ${metrisi.paratyra} πιθανά αποσπάσματα`);
  console.log(`${ypopsifia.length} προτείνονται:\n`);

  ypopsifia.forEach((y, i) => {
    console.log(`${String(i + 1).padStart(2)}. ${ora(y.apo)}–${ora(y.eos)}`
      + `  ${y.diarkeia}s  βαθμός ${y.vathmos}`);
    console.log(`    ${y.keimeno}\n`);
  });

  console.log(`Γράφτηκε: ${exodos}`);

  // Και η σελίδα για τον άνθρωπο. Η λίστα στην οθόνη είναι για εμάς
  // όσο φτιάχνουμε· ο υπάλληλος δεν ανοίγει κονσόλα.
  const fakelos = path.dirname(eisodos);
  const selida = epilogi.grapse(fakelos, { ypopsifia, metrisi }, path.basename(fakelos));
  console.log(`Σελίδα επιλογής: ${selida}`);

  // Κωδικός 2 όταν δεν βρέθηκε τίποτα: δεν είναι σφάλμα — η σελίδα
  // γράφτηκε κανονικά και εξηγεί γιατί είναι άδεια. Το «2-ΜΟΝΤΑΡΙΣΜΑ»
  // το διαβάζει για να μην πει στον άνθρωπο «τσέκαρε 2-3» όταν δεν
  // υπάρχει τίποτα να τσεκάρει.
  if (!ypopsifia.length) process.exitCode = 2;
}

if (require.main === module) main();

module.exports = { vresApospasmata, protaseis, vathmos, main };
