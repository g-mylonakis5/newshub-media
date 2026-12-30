'use strict';

// Η αλυσίδα Α, από άκρη σε άκρη: αρχείο μέσα, καθαρός ήχος έξω.
//
//   node editing/alysida-a.js "C:\newshub-video\rokas.mp4"
//   node editing/alysida-a.js <αρχείο> --fones --montelo large-v3 --tolmiro
//
// Κάθε βήμα γράφει το δικό του αρχείο στον φάκελο εργασίας, ώστε να
// μπορείς να ξανατρέξεις ΜΟΝΟ ένα βήμα χωρίς να ξαναπεράσεις τα 90 λεπτά
// της απομαγνητοφώνησης:
//
//   1-ichos.wav              ο ήχος όπως βγήκε
//   2-choris-siopes.wav      χωρίς τα νεκρά κενά
//   3-lexeis.json            κάθε λέξη με τον χρόνο της
//   4-choris-gemismata.wav   χωρίς τα «εεε»
//   4-kopes.json             τι κόπηκε και γιατί
//   5-teliko.mp3             έτοιμο για ακρόαση
//   anafora.txt              τα νούμερα, για το αφεντικό
//
// Ο φάκελος εργασίας μπαίνει ΔΙΠΛΑ στο αρχείο, όχι μέσα στο repo: τα
// βίντεο είναι gigabytes και δεν έχουν δουλειά στο git.

const fs = require('fs');
const path = require('path');

const E = require('./ergaleia.js');

const vima1 = require('./1-ichos.js');
const vima2 = require('./2-siopes.js');
const vima3 = require('./3-keimeno.js');
const vima4 = require('./4-psalidi.js');
const vima5 = require('./5-stathmi.js');
const vima6 = require('./6-vinteo.js');

function parametros(onoma, prokathorismeno) {
  const i = process.argv.indexOf(`--${onoma}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : prokathorismeno;
}

function main() {
  const eisodos = process.argv[2];

  if (!eisodos) {
    console.error('node editing/alysida-a.js <βίντεο ή ήχος>');
    process.exit(1);
  }
  if (!fs.existsSync(eisodos)) {
    console.error(`Δεν υπάρχει: ${eisodos}`);
    process.exit(1);
  }

  const fones = process.argv.includes('--fones');
  const tolmiro = process.argv.includes('--tolmiro');
  const montelo = parametros('montelo', 'medium');
  const mp3 = Number(parametros('mp3', '128'));

  const ergasia = E.fakelosErgasias(eisodos);
  const arxi = Date.now();

  console.log(`Αλυσίδα Α — ${path.basename(eisodos)}`);
  console.log(`Φάκελος εργασίας: ${ergasia}`);

  // 1 ----------------------------------------------------------------
  const ichos = path.join(ergasia, '1-ichos.wav');
  vima1.exagogi(eisodos, ichos);

  const protoypo = E.entasi(ichos);
  const protiDiarkeia = E.diarkeia(ichos);

  E.vima(1, 'Ο ήχος όπως βγήκε');
  console.log(`  ${E.lepta(protiDiarkeia)}, ${protoypo.lufs.toFixed(2)} LUFS,`
    + ` κορυφή ${protoypo.korifi.toFixed(2)} dBTP, εύρος ${protoypo.evros.toFixed(2)} LU`);

  // 2 ----------------------------------------------------------------
  const choris = path.join(ergasia, '2-choris-siopes.wav');
  E.vima(2, 'Οι σιωπές');
  vima2.kopseSiopes(ichos, choris);

  const metaSiopes = E.diarkeia(choris);
  const kerdosSiopes = protiDiarkeia - metaSiopes;
  console.log(`  έφυγαν ${E.lepta(kerdosSiopes)}`
    + ` (${(100 * kerdosSiopes / protiDiarkeia).toFixed(1)}%)`);

  // 3 ----------------------------------------------------------------
  const lexeis = path.join(ergasia, '3-lexeis.json');
  E.vima(3, 'Λόγος σε κείμενο');
  console.log(`  μοντέλο «${montelo}» — υπολόγισε ${Math.round(metaSiopes * 2 / 60)}′\n`);
  vima3.apomagnitofonise(choris, lexeis, montelo);

  // 4 ----------------------------------------------------------------
  const kathara = path.join(ergasia, '4-choris-gemismata.wav');
  const listaKopon = path.join(ergasia, '4-kopes.json');

  E.vima(4, 'Το ψαλίδι');
  const j = JSON.parse(fs.readFileSync(lexeis, 'utf8'));
  const { kopes, gia_anthropo, metrisi } = vima4.vresKopes(j.segments || [], {
    tolmiro,
    diples: process.argv.includes('--diples'),
    kena: !process.argv.includes('--choris-kena'),
    ichos: choris,
    ergasia,
  });
  const kerdosKopon = kopes.reduce((s, k) => s + (k.eos - k.apo), 0);

  fs.writeFileSync(listaKopon, `${JSON.stringify({
    plithos: kopes.length, kerdos: kerdosKopon, metrisi, kopes, gia_anthropo,
  }, null, 1)}\n`);

  if (metrisi) {
    console.log(`  φωνή ${metrisi.stathmiFonis.toFixed(1)} dB,`
      + ` θόρυβος ${metrisi.pato.toFixed(1)} dB`);
  }

  if (kopes.length) {
    vima4.kopseMeFfmpeg(choris, kathara, vima4.kratimena(kopes, metaSiopes));
    console.log(`  ${kopes.length} κοπές, ${E.lepta(kerdosKopon)}`
      + ` (${(100 * kerdosKopon / metaSiopes).toFixed(1)}%)`);
  } else {
    fs.copyFileSync(choris, kathara);
    console.log('  τίποτα δεν βρέθηκε να κοπεί');
  }
  if (gia_anthropo.length) {
    console.log(`  ${gia_anthropo.length} διπλές λέξεις αφέθηκαν στον μοντέρ`
      + ' (δες 4-kopes.json)');
  }

  // 5 ----------------------------------------------------------------
  const teliko = path.join(ergasia, `5-teliko.${mp3 ? 'mp3' : 'wav'}`);
  E.vima(5, 'Η στάθμη');
  vima5.isostathmise(kathara, teliko, { fones, mp3 });

  const telikoMetro = E.entasi(teliko);
  const telikiDiarkeia = E.diarkeia(teliko);

  // 6 ----------------------------------------------------------------
  // Το YouTube θέλει βίντεο. Χωρίς αυτό ανέβαινε εκεί το αμοντάριστο
  // αρχείο, ενώ στο podcast πήγαινε το καθαρό — δύο εκδόσεις του ίδιου
  // επεισοδίου. Παραλείπεται όταν η είσοδος ήταν σκέτος ήχος.
  let vinteo = null;
  E.vima(6, 'Το βίντεο');
  if (vima6.echeiVinteo(eisodos)) {
    vinteo = vima6.vgaleVinteo({ eisodos, ergasia, ichos: teliko });
    console.log(`  ${path.basename(vinteo)}`
      + ` (${(fs.statSync(vinteo).size / 1024 / 1024).toFixed(0)} MB)`);
  } else {
    console.log('  η είσοδος δεν έχει εικόνα — παραλείπεται');
  }

  // Αναφορά ---------------------------------------------------------
  const lepta = ((Date.now() - arxi) / 60000).toFixed(0);

  const anafora = [
    `Αλυσίδα Α — ${path.basename(eisodos)}`,
    `${new Date().toISOString()}`,
    '',
    `Διάρκεια   πριν ${E.lepta(protiDiarkeia)}   μετά ${E.lepta(telikiDiarkeia)}`,
    `  σιωπές       −${E.lepta(kerdosSiopes)}`,
    `  γεμίσματα    −${E.lepta(kerdosKopon)} (${kopes.length} σημεία)`,
    '',
    `Ένταση     πριν ${protoypo.lufs.toFixed(2)} LUFS   μετά ${telikoMetro.lufs.toFixed(2)} LUFS`,
    `Κορυφή     πριν ${protoypo.korifi.toFixed(2)} dBTP   μετά ${telikoMetro.korifi.toFixed(2)} dBTP`,
    `Εύρος      πριν ${protoypo.evros.toFixed(2)} LU     μετά ${telikoMetro.evros.toFixed(2)} LU`,
    '',
    `Ισοστάθμιση φωνών: ${fones ? 'ναι (speechnorm)' : 'όχι'}`,
    `Μοντέλο: ${montelo}`,
    `Χρόνος μηχανής: ${lepta}′ για ${E.lepta(protiDiarkeia)} ήχου`,
    '',
    'Άκου με αυτή τη σειρά:',
    `  πριν : ${ichos}`,
    `  μετά : ${teliko}`,
    ...(vinteo ? ['', 'Για το YouTube:', `  ${vinteo}`] : []),
  ].join('\n');

  fs.writeFileSync(path.join(ergasia, 'anafora.txt'), `${anafora}\n`);

  console.log(`\n${'═'.repeat(56)}`);
  console.log(anafora);
  console.log(`${'═'.repeat(56)}`);
}

if (require.main === module) main();
