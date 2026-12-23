'use strict';

// Βήμα 4 — το ψαλίδι.
//
// ΓΙΑΤΙ ΞΑΝΑΓΡΑΦΤΗΚΕ (15 Δεκ 2026)
// Το σημείωμα της 10 Δεκ έλεγε: «επειδή έχουμε κάθε λέξη με τον χρόνο
// της, η μηχανή βρίσκει τα εεε». Δεν ισχύει. Ο Whisper είναι εκπαιδευμένος
// να βγάζει ΚΑΘΑΡΟ κείμενο και εξαφανίζει τους δισταγμούς — σε 5.566
// λέξεις αληθινού επεισοδίου δεν γράφτηκε ούτε ένα «εεε». Το παλιό
// ψαλίδι έψαχνε λέξη που δεν γράφεται ποτέ, και γι' αυτό έκοβε μηδέν.
//
// Η ΝΕΑ ΛΟΓΙΚΗ: δεν ψάχνουμε τη λέξη, ψάχνουμε τον ΧΡΟΝΟ.
// Από το βήμα 3 ξέρουμε πότε αρχίζει και πότε τελειώνει κάθε λέξη. Άρα
// ξέρουμε και τα ΚΕΝΑ ανάμεσά τους. Ένα κενό είναι ένα από τα δύο:
//   - σιωπή  → ανάσα ή παύση, το βήμα 2 έχει ήδη πάρει τις μεγάλες
//   - ήχος   → κάτι ακούστηκε που ΔΕΝ έγινε λέξη: «εεε», «μμμ», μισή
//              λέξη που κόπηκε στη μέση, ρούφηγμα αέρα
// Το δεύτερο είναι ακριβώς το γέμισμα. Το μετράμε με την ενέργεια του
// ήχου μέσα στο κενό, όχι με το κείμενο.
//
// Στο ίδιο επεισόδιο βρέθηκαν έτσι 227 κενά, σύνολο 3,6 λεπτά — σε ήχο
// από τον οποίο το auto-editor είχε ΗΔΗ βγάλει τις σιωπές.
//
// ΤΙ ΜΕΝΕΙ ΣΤΟΝ ΑΝΘΡΩΠΟ: η έμφαση. Το «βέβαια, βέβαια» και το «μπράβο,
// μπράβο» είναι ύφος, όχι μπέρδεμα — το σημείωμα αφήνει ρητά το ύφος
// στον μοντέρ. Σημειώνονται, δεν κόβονται.
//
//   node editing/4-psalidi.js <wav> <3-lexeis.json> [φάκελος] [σημαίες]
//
// Σημαίες:
//   --tolmiro     κόβει και τα κενά που μόλις ξεπερνούν το όριο
//   --diples      κόβει και τις διπλές λέξεις (κανονικά μόνο σημειώνονται)
//   --choris-kena αγνοεί τα κενά, μόνο οι παλιοί κανόνες λέξεων

const fs = require('fs');
const path = require('path');

const E = require('./ergaleia.js');

// --- κανόνες πάνω στις λέξεις (δίχτυ για τις σπάνιες φορές που ο
//     Whisper ΟΝΤΩΣ γράφει το γέμισμα) ------------------------------

const GEMISMATA = /^(ε{2,}|μ{2,}|α{2,}|εμ+|αμ+|χμ+|εχ)$/i;
const SKETO_E = /^(ε|εε)$/i;
const AVEVAIO = 0.6;
const PERITHORIO = 0.06;

// --- κανόνες πάνω στα κενά ----------------------------------------

// Το καρέ της μέτρησης. 10 χιλιοστά: αρκετά μικρό για να πιάσει ένα
// σύντομο «εμ», αρκετά μεγάλο για να μη μετράμε θόρυβο.
const KARE = 0.010;

// Συχνότητα δειγματοληψίας της μέτρησης. Για ενέργεια φωνής τα 8 kHz
// φτάνουν και κρατάνε το αρχείο στα 44 MB αντί για 500 — το μηχάνημα
// έχει λίγη ελεύθερη μνήμη.
const SYXNOTITA = 8000;

// Κάτω από αυτό το κενό δεν ασχολούμαστε: είναι ο κανονικός αέρας
// ανάμεσα σε δύο λέξεις.
const ELAXISTO_KENO = 0.25;

// Πόσο πάνω από τον πάτο του θορύβου πρέπει να είναι ένα καρέ για να
// μετρήσει ως «ήχος» και όχι ως σιωπή.
const PANO_APO_PATO = 8;      // dB
const PANO_APO_PATO_TOLMIRO = 5;

// Πόση συνεχόμενη ώρα ήχου θέλει ένα κενό για να πούμε ότι κάτι
// ακούστηκε. Κάτω από αυτό είναι κλικ ή ανάσα.
const ELAXISTOS_ICHOS = 0.08;

// ΔΕΝ κλείνουμε το κενό τελείως. Αφήνουμε τόση παύση, αλλιώς ο λόγος
// βγαίνει πολυβόλο. Μετά από τελεία αφήνουμε περισσότερη: εκεί η παύση
// είναι νόημα, όχι δισταγμός.
const KRATA = 0.12;
const KRATA_META_TELEIA = 0.35;
const TELOS_PROTASIS = /[.!?;·:]["»)]?$/;

// Κάτω από αυτό δεν αξίζει κοπή — ακούγεται σαν κλικ.
const ELAXISTI_KOPI = 0.10;

// ΤΟ ΦΡΕΝΟ. «Ήχος χωρίς λέξη» είναι και η ΜΟΥΣΙΚΗ: το σήμα της εκπομπής,
// η υπόκρουση, το outro. Στη δοκιμή της 15 Δεκ το ψαλίδι πήγε να κόψει
// 5,65 δευτερόλεπτα στο 46′02″ ενός αρχείου 46′11″ — δηλαδή το τέλος,
// δηλαδή τη μουσική. Κανένα «εεε» δεν κρατάει τόσο. Ό,τι ξεπερνάει αυτό
// το όριο δεν κόβεται: πάει στον άνθρωπο.
const MEGISTI_KOPI = 1.2;

// ---------------------------------------------------------------------
// Λέξεις
// ---------------------------------------------------------------------

function gymno(w) {
  return String(w || '').trim().replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '');
}

function katharo(w) {
  return gymno(w).toLowerCase();
}

// ΚΕΦΑΛΑΙΑ σημαίνει συντομογραφία, όχι γέμισμα. Χωρίς αυτό το «ΕΕ»
// (Ευρωπαϊκή Ένωση) κοβόταν ως «εε» — σε επεισόδιο που μιλούσε για την
// ΕΕ. Το ίδιο θα πάθαιναν ΟΗΕ, ΗΠΑ, ΜΜΕ. Πιάστηκε στη δοκιμή 15 Δεκ 2026.
function einaiSyntomografia(w) {
  const g = gymno(w);
  return g.length >= 2 && g === g.toUpperCase() && g !== g.toLowerCase();
}

// Όλες οι λέξεις όλων των κομματιών, στη σειρά, με τα κενά τους.
function oleOiLexeis(segments) {
  const out = [];
  for (const seg of segments || []) {
    for (const w of seg.words || []) {
      const s = Number(w.s);
      const e = Number(w.e);
      if (!Number.isFinite(s) || !Number.isFinite(e) || e <= s) continue;
      out.push({ s, e, w: String(w.w || ''), p: Number(w.p) });
    }
  }
  out.sort((a, b) => a.s - b.s);
  return out;
}

// ---------------------------------------------------------------------
// Ο φάκελος της έντασης: μία τιμή κάθε 10 χιλιοστά
// ---------------------------------------------------------------------

// Βγάζουμε τον ήχο σε ωμά δείγματα και μετράμε μόνοι μας. Είναι πιο
// γρήγορο και πιο ακριβές από το να ρωτάμε το ffmpeg καρέ-καρέ.
function fakelosEntasis(eisodos, ergasia) {
  const oma = path.join(ergasia, '4-entasi.raw');

  E.trexe(E.ffmpeg(), [
    '-y', '-hide_banner', '-nostats', '-loglevel', 'error',
    '-i', eisodos,
    '-ac', '1', '-ar', String(SYXNOTITA),
    '-f', 's16le', oma,
  ], { siopi: true });

  const vytes = fs.readFileSync(oma);
  const deigmata = Math.floor(vytes.length / 2);
  const anaKare = Math.round(SYXNOTITA * KARE);
  const plithos = Math.floor(deigmata / anaKare);

  // dBFS ανά καρέ. Το -120 είναι η απόλυτη σιωπή.
  const db = new Float32Array(plithos);
  for (let k = 0; k < plithos; k++) {
    let athroisma = 0;
    const archi = k * anaKare;
    for (let i = 0; i < anaKare; i++) {
      const d = vytes.readInt16LE((archi + i) * 2) / 32768;
      athroisma += d * d;
    }
    const rms = Math.sqrt(athroisma / anaKare);
    db[k] = rms > 0 ? 20 * Math.log10(rms) : -120;
  }

  fs.unlinkSync(oma);
  return db;
}

function pososto(timesTaksinomimenes, p) {
  if (!timesTaksinomimenes.length) return -120;
  const i = Math.min(
    timesTaksinomimenes.length - 1,
    Math.max(0, Math.round(p * (timesTaksinomimenes.length - 1))),
  );
  return timesTaksinomimenes[i];
}

// Ο πάτος του θορύβου ΔΕΝ είναι σταθερός αριθμός — αλλάζει με το
// μικρόφωνο, το δωμάτιο και το επεισόδιο. Τον βρίσκουμε από το ίδιο το
// αρχείο: επειδή ξέρουμε πού είναι οι λέξεις, ξέρουμε και πού ΔΕΝ είναι.
function orio(db, lexeis, tolmiro) {
  const mesaSeLexi = new Uint8Array(db.length);
  for (const l of lexeis) {
    const apo = Math.max(0, Math.floor(l.s / KARE));
    const eos = Math.min(db.length - 1, Math.ceil(l.e / KARE));
    for (let k = apo; k <= eos; k++) mesaSeLexi[k] = 1;
  }

  const foni = [];
  const ypoloipo = [];
  for (let k = 0; k < db.length; k++) {
    (mesaSeLexi[k] ? foni : ypoloipo).push(db[k]);
  }
  foni.sort((a, b) => a - b);
  ypoloipo.sort((a, b) => a - b);

  // Πάτος: το 20ό εκατοστημόριο εκτός λέξεων. Στάθμη φωνής: η μεσαία
  // τιμή μέσα στις λέξεις — μόνο για να τυπωθεί και να κριθεί.
  const pato = pososto(ypoloipo, 0.20);
  const stathmiFonis = pososto(foni, 0.50);
  const margin = tolmiro ? PANO_APO_PATO_TOLMIRO : PANO_APO_PATO;

  return { pato, stathmiFonis, orio: pato + margin };
}

// Μέσα σε ένα κενό: υπάρχει συνεχόμενος ήχος πάνω από το όριο;
function ichosMesaStoKeno(db, apo, eos, oriodB) {
  const a = Math.max(0, Math.ceil(apo / KARE));
  const b = Math.min(db.length - 1, Math.floor(eos / KARE));
  const anagkaia = Math.max(1, Math.round(ELAXISTOS_ICHOS / KARE));

  let trexon = 0;
  let kalytero = 0;
  let archiKalyterou = -1;
  let archiTrexontos = -1;

  for (let k = a; k <= b; k++) {
    if (db[k] > oriodB) {
      if (trexon === 0) archiTrexontos = k;
      trexon++;
      if (trexon > kalytero) {
        kalytero = trexon;
        archiKalyterou = archiTrexontos;
      }
    } else {
      trexon = 0;
    }
  }

  if (kalytero < anagkaia) return null;
  return {
    apo: archiKalyterou * KARE,
    eos: (archiKalyterou + kalytero) * KARE,
    diarkeia: kalytero * KARE,
  };
}

// ---------------------------------------------------------------------
// Η εύρεση
// ---------------------------------------------------------------------

function vresKopes(segments, options = {}) {
  const {
    tolmiro = false,
    diples = false,
    ichos = null,          // το wav· χωρίς αυτό δεν εξετάζονται κενά
    ergasia = null,
    kena = true,
  } = options;

  const lexeis = oleOiLexeis(segments);
  const kopes = [];
  const gia_anthropo = [];

  // --- 1) οι παλιοί κανόνες πάνω στις λέξεις ------------------------
  for (let i = 0; i < lexeis.length; i++) {
    const w = lexeis[i];
    const k = katharo(w.w);
    if (!k) continue;
    if (einaiSyntomografia(w.w)) continue;

    let logos = '';

    if (GEMISMATA.test(k)) {
      logos = 'γέμισμα (γραμμένο)';
    } else if (tolmiro && SKETO_E.test(k) && w.p < AVEVAIO) {
      logos = 'γέμισμα (αβέβαιο)';
    } else if (i > 0 && katharo(lexeis[i - 1].w) === k && k.length > 2
               && (w.s - lexeis[i - 1].e) < 0.4) {
      if (diples) {
        logos = 'διπλή λέξη';
      } else {
        gia_anthropo.push({ pote: w.s, lexi: gymno(w.w), ti: 'διπλή λέξη' });
      }
    }

    if (!logos) continue;

    const apo = Math.max(0, w.s - PERITHORIO);
    const eos = w.e + PERITHORIO;
    if (eos - apo < ELAXISTI_KOPI) continue;

    kopes.push({ apo, eos, lexi: w.w.trim(), logos });
  }

  // --- 2) τα κενά με ήχο αλλά χωρίς λέξη ----------------------------
  let metrisi = null;

  if (kena && ichos && lexeis.length > 1) {
    const db = fakelosEntasis(ichos, ergasia || path.dirname(ichos));
    const o = orio(db, lexeis, tolmiro);
    metrisi = o;

    for (let i = 1; i < lexeis.length; i++) {
      const prin = lexeis[i - 1];
      const meta = lexeis[i];
      const kenoApo = prin.e;
      const kenoEos = meta.s;
      const mikos = kenoEos - kenoApo;

      if (mikos < ELAXISTO_KENO) continue;

      const vrethike = ichosMesaStoKeno(db, kenoApo, kenoEos, o.orio);
      if (!vrethike) continue;   // σκέτη σιωπή — την αφήνουμε ήσυχη

      // Πόση παύση αφήνουμε. Μετά από τελεία, περισσότερη.
      const krata = TELOS_PROTASIS.test(prin.w.trim())
        ? KRATA_META_TELEIA : KRATA;

      // Κόβουμε από την αρχή του ήχου ως το τέλος του κενού, μείον την
      // παύση που κρατάμε. Έτσι ο δισταγμός φεύγει και η ανάσα μένει.
      const apo = Math.max(kenoApo, vrethike.apo);
      const eos = Math.max(apo, kenoEos - krata);

      if (eos - apo < ELAXISTI_KOPI) continue;

      if (eos - apo > MEGISTI_KOPI) {
        // Πολύ μεγάλο για δισταγμό. Μουσική, γέλιο, δεύτερη φωνή ή
        // κάτι που ο Whisper δεν έπιασε. Δεν το αγγίζουμε.
        gia_anthropo.push({
          pote: apo,
          lexi: `${gymno(prin.w)} ▸ ${gymno(meta.w)}`,
          ti: `${(eos - apo).toFixed(1)}s ήχος χωρίς λέξη — πολύ μεγάλο`
            + ' για δισταγμό (μουσική, γέλιο, μακριά παύση;)',
        });
        continue;
      }

      kopes.push({
        apo,
        eos,
        lexi: `${gymno(prin.w)} ▸ ${gymno(meta.w)}`,
        logos: 'ήχος χωρίς λέξη',
        keno: Number(mikos.toFixed(3)),
        ichos: Number(vrethike.diarkeia.toFixed(3)),
      });
    }
  }

  // Ενώνουμε όσες ακουμπάνε, αλλιώς το φίλτρο βγάζει αντιφατικά όρια.
  kopes.sort((a, b) => a.apo - b.apo);

  const enomenes = [];
  for (const k of kopes) {
    const teleftaia = enomenes[enomenes.length - 1];
    if (teleftaia && k.apo <= teleftaia.eos) {
      teleftaia.eos = Math.max(teleftaia.eos, k.eos);
      teleftaia.lexi += ` + ${k.lexi}`;
    } else {
      enomenes.push({ ...k });
    }
  }

  return { kopes: enomenes, gia_anthropo, metrisi };
}

// Ό,τι ΔΕΝ κόβεται. Το ffmpeg κρατάει, δεν πετάει.
function kratimena(kopes, diarkeia) {
  const kratame = [];
  let thesi = 0;

  for (const k of kopes) {
    if (k.apo > thesi) kratame.push([thesi, k.apo]);
    thesi = Math.max(thesi, k.eos);
  }
  if (thesi < diarkeia) kratame.push([thesi, diarkeia]);

  return kratame;
}

// Πόσα δείγματα τον χρόνο και σε πόσα κανάλια. Το χρειαζόμαστε για να
// μετατρέψουμε δευτερόλεπτα σε θέση μέσα στο αρχείο.
function morfi(arxeio) {
  const r = E.trexe(E.ffprobe(), [
    '-v', 'error', '-select_streams', 'a:0',
    '-show_entries', 'stream=sample_rate,channels',
    '-of', 'csv=p=0', arxeio,
  ], { siopi: true });

  const [sr, ch] = String(r.stdout).trim().split(',').map(Number);
  if (!sr || !ch) throw new Error(`Δεν διαβάζεται η μορφή του ${arxeio}.`);
  return { syxnotita: sr, kanalia: ch };
}

// ΓΙΑΤΙ ΟΧΙ ΜΕ ΦΙΛΤΡΟ (15 Δεκ 2026)
// Η πρώτη γραφή έκοβε με «aselect=between(t,a,b)+between(t,a,b)+...».
// Με 180 κοπές το ffmpeg έσκασε: «Error while parsing expression» και
// «Cannot allocate memory». Η έκφραση δεν είναι απλώς μεγάλη — το
// ffmpeg τη χτίζει ως δέντρο και 180 προσθέσεις το γονατίζουν. Και με
// 500 κοπές θα γινόταν χειρότερο.
//
// Αντί γι' αυτό κόβουμε στα ΔΕΙΓΜΑΤΑ. Ο ήχος βγαίνει σε ωμή μορφή, εμείς
// αντιγράφουμε μόνο τα κομμάτια που κρατάμε, και τον ξανακλείνουμε σε
// wav. Δεν υπάρχει όριο στο πλήθος των κοπών, η μνήμη μένει σταθερή
// (διαβάζουμε 4 MB τη φορά) και το κόψιμο είναι ακριβές στο δείγμα.
function kopseMeFfmpeg(eisodos, exodos, kratame) {
  const { syxnotita, kanalia } = morfi(eisodos);
  const vytesAnaDeigma = kanalia * 2;            // s16 = 2 bytes
  const fakelos = path.dirname(exodos);
  const omaMesa = path.join(fakelos, '4-oma-mesa.raw');
  const omaExo = path.join(fakelos, '4-oma-exo.raw');

  E.trexe(E.ffmpeg(), [
    '-y', '-hide_banner', '-nostats', '-loglevel', 'error',
    '-i', eisodos,
    '-f', 's16le', '-acodec', 'pcm_s16le', omaMesa,
  ], { siopi: true });

  const thesi = (deyterolepta) => Math.max(0, Math.round(deyterolepta * syxnotita)) * vytesAnaDeigma;

  const mesa = fs.openSync(omaMesa, 'r');
  const exo = fs.openSync(omaExo, 'w');
  const synolo = fs.fstatSync(mesa).size;
  const buf = Buffer.allocUnsafe(4 * 1024 * 1024);

  try {
    for (const [a, b] of kratame) {
      let apo = Math.min(thesi(a), synolo);
      const eos = Math.min(thesi(b), synolo);
      while (apo < eos) {
        const zito = Math.min(buf.length, eos - apo);
        const diavase = fs.readSync(mesa, buf, 0, zito, apo);
        if (diavase <= 0) break;
        fs.writeSync(exo, buf, 0, diavase);
        apo += diavase;
      }
    }
  } finally {
    fs.closeSync(mesa);
    fs.closeSync(exo);
  }

  E.trexe(E.ffmpeg(), [
    '-y', '-hide_banner', '-nostats', '-loglevel', 'error',
    '-f', 's16le', '-ar', String(syxnotita), '-ac', String(kanalia),
    '-i', omaExo,
    '-c:a', 'pcm_s16le', exodos,
  ], { siopi: true });

  fs.unlinkSync(omaMesa);
  fs.unlinkSync(omaExo);
}

// ---------------------------------------------------------------------

function main() {
  const eisodos = process.argv[2];
  const lexeisJson = process.argv[3];

  if (!eisodos || !fs.existsSync(eisodos) || !lexeisJson || !fs.existsSync(lexeisJson)) {
    console.error('node editing/4-psalidi.js <wav> <3-lexeis.json>');
    process.exit(1);
  }

  const ergasia = (process.argv[4] && !process.argv[4].startsWith('--'))
    ? process.argv[4] : path.dirname(eisodos);
  const exodos = path.join(ergasia, '4-choris-gemismata.wav');
  const lista = path.join(ergasia, '4-kopes.json');

  const tolmiro = process.argv.includes('--tolmiro');
  const diples = process.argv.includes('--diples');
  const kena = !process.argv.includes('--choris-kena');

  E.vima(4, 'Το ψαλίδι');

  const j = JSON.parse(fs.readFileSync(lexeisJson, 'utf8'));
  const diarkeia = E.diarkeia(eisodos);
  const { kopes, gia_anthropo, metrisi } = vresKopes(j.segments || [], {
    tolmiro, diples, kena, ichos: eisodos, ergasia,
  });

  if (metrisi) {
    console.log(`Στάθμη φωνής ${metrisi.stathmiFonis.toFixed(1)} dB,`
      + ` πάτος θορύβου ${metrisi.pato.toFixed(1)} dB.`);
    console.log(`Ό,τι ξεπερνάει τα ${metrisi.orio.toFixed(1)} dB μέσα σε κενό`
      + ' μετράει ως ήχος.');
    if (metrisi.stathmiFonis - metrisi.pato < 12) {
      console.log('ΠΡΟΣΟΧΗ: η φωνή είναι μόλις πάνω από τον θόρυβο — το'
        + ' ψαλίδι θα είναι διστακτικό. Θέλει καλύτερη ηχογράφηση.');
    }
    console.log('');
  }

  if (gia_anthropo.length) {
    console.log(`${gia_anthropo.length} σημεία ΔΕΝ κόπηκαν — τα κρίνει ο`
      + ' μοντέρ:');
    gia_anthropo.slice(0, 12).forEach((g) => {
      console.log(`  ${E.lepta(g.pote)}  «${g.lexi}»  — ${g.ti}`);
    });
    if (gia_anthropo.length > 12) {
      console.log(`  ...και άλλα ${gia_anthropo.length - 12} (δες 4-kopes.json)`);
    }
    console.log('');
  }

  if (!kopes.length) {
    console.log('Δεν βρέθηκε τίποτα να κοπεί. Αντιγράφω τον ήχο ως έχει.');
    fs.copyFileSync(eisodos, exodos);
    fs.writeFileSync(lista, `${JSON.stringify({ kopes: [] }, null, 1)}\n`);
    return { arxeio: exodos, plithos: 0, kerdos: 0 };
  }

  const kerdos = kopes.reduce((s, k) => s + (k.eos - k.apo), 0);

  const anaLogo = {};
  kopes.forEach((k) => { anaLogo[k.logos] = (anaLogo[k.logos] || 0) + 1; });

  console.log(`Βρέθηκαν ${kopes.length} σημεία, σύνολο ${E.lepta(kerdos)}`
    + ` (${(100 * kerdos / diarkeia).toFixed(1)}%):`);
  Object.entries(anaLogo).forEach(([l, n]) => console.log(`  ${l}: ${n}`));

  console.log('\nΤα δέκα μεγαλύτερα:');
  [...kopes].sort((a, b) => (b.eos - b.apo) - (a.eos - a.apo)).slice(0, 10)
    .forEach((k) => {
      console.log(`  ${E.lepta(k.apo)}  ${(k.eos - k.apo).toFixed(2)}s`
        + `  «${k.lexi}»  (${k.logos})`);
    });

  fs.writeFileSync(lista, `${JSON.stringify({
    plithos: kopes.length, kerdos, metrisi, kopes, gia_anthropo,
  }, null, 1)}\n`);

  kopseMeFfmpeg(eisodos, exodos, kratimena(kopes, diarkeia));

  console.log(`\nΒγήκε: ${exodos}`);
  console.log(`  πριν : ${E.lepta(diarkeia)}`);
  console.log(`  μετά : ${E.lepta(E.diarkeia(exodos))}`);
  console.log(`  λίστα κοπών: ${lista}`);

  return { arxeio: exodos, plithos: kopes.length, kerdos };
}

if (require.main === module) main();

module.exports = {
  vresKopes, kratimena, kopseMeFfmpeg, fakelosEntasis, orio, main,
  // Τις θέλει και η αλυσίδα Β (αποσπάσματα για reels). Ένα αντίγραφο
  // θα χώριζε δρόμους με το πρωτότυπο χωρίς να το πάρει κανείς είδηση.
  oleOiLexeis, gymno, katharo,
};
