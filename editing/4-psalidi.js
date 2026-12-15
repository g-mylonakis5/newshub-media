'use strict';

// Βήμα 4 — το ψαλίδι: τα «εεε», τα «μμμ» και οι διπλές λέξεις.
//
// ΤΙ ΚΑΝΕΙ ΣΗΜΕΡΑ: βρίσκει τα γεμίσματα με κανόνες πάνω στις λέξεις του
// βήματος 3 και κόβει ακριβώς εκεί. Δουλεύει, είναι γρήγορο και δεν
// στέλνει τίποτα πουθενά.
//
// ΤΙ ΔΕΝ ΚΑΝΕΙ ΑΚΟΜΑ: το σημείωμα της 10 Δεκ θέλει εδώ κρίση — «αυτή η
// επανάληψη είναι μπέρδεμα, αυτή είναι έμφαση». Οι κανόνες δεν ξεχωρίζουν
// τα δύο. Η λίστα των κοπών γράφεται σε ξεχωριστό αρχείο ΑΚΡΙΒΩΣ γι'
// αυτό: όταν μπει η κρίση, αλλάζει μόνο ποιος γεμίζει τη λίστα, όχι το
// κόψιμο. Μέχρι τότε, το δίχτυ είναι ο άνθρωπος στο βήμα 6.
//
//   node editing/4-psalidi.js <wav> <lexeis.json> [φάκελος] [--tolmiro]

const fs = require('fs');
const path = require('path');

const E = require('./ergaleia.js');

// Τα σίγουρα: δύο ή περισσότεροι χαρακτήρες, καμία πραγματική λέξη δεν
// μοιάζει με αυτά.
const GEMISMATA = /^(ε{2,}|μ{2,}|α{2,}|εμ+|αμ+|χμ+|εχ)$/i;

// Το σκέτο «ε» το αφήνουμε ήσυχο: στα ελληνικά είναι και επιφώνημα
// («ε, τι λες;»). Μπαίνει μόνο με --tolmiro, και μόνο όταν το μοντέλο
// δεν ήταν καν σίγουρο για τη λέξη.
const SKETO_E = /^(ε|εε)$/i;
const AVEVAIO = 0.6;

// Λίγα χιλιοστά γύρω από την κοπή: το γέμισμα έχει ουρά που το μοντέλο
// δεν μετράει μέσα στη λέξη.
const PERITHORIO = 0.06;

// Κάτω από αυτό δεν αξίζει κοπή — ακούγεται σαν κλικ αντί για καθαρό
// κόψιμο.
const ELAXISTI_KOPI = 0.10;

function gymno(w) {
  return String(w || '').trim().replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '');
}

function katharo(w) {
  return gymno(w).toLowerCase();
}

// ΚΕΦΑΛΑΙΑ σημαίνει συντομογραφία, όχι γέμισμα. Χωρίς αυτό, το «ΕΕ»
// (Ευρωπαϊκή Ένωση) κοβόταν ως «εε» — σε επεισόδιο που μιλούσε για την
// ΕΕ. Το ίδιο θα πάθαιναν ΟΗΕ, ΗΠΑ, ΜΜΕ. Πιάστηκε στη δοκιμή της
// 15 Δεκ 2026.
function einaiSyntomografia(w) {
  const g = gymno(w);
  return g.length >= 2 && g === g.toUpperCase() && g !== g.toLowerCase();
}

function vresKopes(segments, { tolmiro = false, diples = false } = {}) {
  const kopes = [];
  const gia_anthropo = [];

  for (const seg of segments) {
    const lexeis = seg.words || [];

    for (let i = 0; i < lexeis.length; i++) {
      const w = lexeis[i];
      const k = katharo(w.w);
      if (!k) continue;

      // Συντομογραφία: ποτέ δεν είναι γέμισμα.
      if (einaiSyntomografia(w.w)) continue;

      let logos = '';

      if (GEMISMATA.test(k)) {
        logos = 'γέμισμα';
      } else if (tolmiro && SKETO_E.test(k) && w.p < AVEVAIO) {
        logos = 'γέμισμα (αβέβαιο)';
      } else if (i > 0 && katharo(lexeis[i - 1].w) === k && k.length > 2
                 && (w.s - lexeis[i - 1].e) < 0.4) {
        // Διπλή λέξη κολλητά. ΔΕΝ την κόβουμε από μόνη της: στα
        // ελληνικά «βέβαια, βέβαια» και «μπράβο, μπράβο» είναι έμφαση,
        // όχι μπέρδεμα — και η έμφαση είναι απόφαση ύφους, που το
        // σημείωμα της 10 Δεκ αφήνει ρητά στον άνθρωπο. Τη σημειώνουμε
        // για να τη δει, και κόβεται μόνο με --diples.
        if (diples) {
          logos = 'διπλή λέξη';
        } else {
          gia_anthropo.push({ pote: w.s, lexi: gymno(w.w) });
        }
      }

      if (!logos) continue;

      const apo = Math.max(0, w.s - PERITHORIO);
      const eos = w.e + PERITHORIO;
      if (eos - apo < ELAXISTI_KOPI) continue;

      kopes.push({ apo, eos, lexi: w.w.trim(), logos });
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

  return { kopes: enomenes, gia_anthropo };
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

function kopseMeFfmpeg(eisodos, exodos, kratame) {
  // «aselect» κρατάει τα δείγματα που πέφτουν στα διαστήματα, «asetpts»
  // ξαναγράφει τους χρόνους ώστε να μη μείνουν τρύπες.
  const ekfrasi = kratame
    .map(([a, b]) => `between(t,${a.toFixed(3)},${b.toFixed(3)})`)
    .join('+');

  E.trexe(E.ffmpeg(), [
    '-y', '-hide_banner', '-nostats', '-loglevel', 'error',
    '-i', eisodos,
    '-af', `aselect='${ekfrasi}',asetpts=N/SR/TB`,
    '-c:a', 'pcm_s16le',
    exodos,
  ]);
}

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

  E.vima(4, 'Το ψαλίδι');

  const j = JSON.parse(fs.readFileSync(lexeisJson, 'utf8'));
  const diarkeia = E.diarkeia(eisodos);
  const { kopes, gia_anthropo } = vresKopes(j.segments || [], { tolmiro, diples });

  if (gia_anthropo.length) {
    console.log(`\n${gia_anthropo.length} διπλές λέξεις ΔΕΝ κόπηκαν — έμφαση ή`
      + ' μπέρδεμα, το κρίνει ο μοντέρ:');
    gia_anthropo.slice(0, 8).forEach((g) => {
      console.log(`  ${E.lepta(g.pote)}  «${g.lexi} ${g.lexi}»`);
    });
    if (!diples) console.log('  (με --diples κόβονται όλες)\n');
  }

  if (!kopes.length) {
    console.log('Δεν βρέθηκε ούτε ένα γέμισμα. Αντιγράφω τον ήχο ως έχει.');
    fs.copyFileSync(eisodos, exodos);
    fs.writeFileSync(lista, `${JSON.stringify({ kopes: [] }, null, 1)}\n`);
    return { arxeio: exodos, plithos: 0, kerdos: 0 };
  }

  const kerdos = kopes.reduce((s, k) => s + (k.eos - k.apo), 0);

  const anaLogo = {};
  kopes.forEach((k) => { anaLogo[k.logos] = (anaLogo[k.logos] || 0) + 1; });

  console.log(`Βρέθηκαν ${kopes.length} σημεία, σύνολο ${E.lepta(kerdos)}:`);
  Object.entries(anaLogo).forEach(([l, n]) => console.log(`  ${l}: ${n}`));

  console.log('\nΤα πρώτα δέκα:');
  kopes.slice(0, 10).forEach((k) => {
    console.log(`  ${E.lepta(k.apo)}  «${k.lexi}»  (${k.logos})`);
  });

  fs.writeFileSync(lista, `${JSON.stringify({
    plithos: kopes.length, kerdos, kopes, gia_anthropo,
  }, null, 1)}\n`);

  kopseMeFfmpeg(eisodos, exodos, kratimena(kopes, diarkeia));

  console.log(`\nΒγήκε: ${exodos}`);
  console.log(`  πριν : ${E.lepta(diarkeia)}`);
  console.log(`  μετά : ${E.lepta(E.diarkeia(exodos))}`);
  console.log(`  λίστα κοπών: ${lista}`);

  return { arxeio: exodos, plithos: kopes.length, kerdos };
}

if (require.main === module) main();

module.exports = { vresKopes, kratimena, kopseMeFfmpeg, main };
