'use strict';

// Αλυσίδα Β, βήμα 2 — το απόσπασμα γίνεται κάθετο βίντεο.
//
//   node editing/b2-reels.js <φάκελος εργασίας> --dialexe 1,4,7
//
// Παίρνει ΜΟΝΟ όσα αποσπάσματα ενέκρινε άνθρωπος στη σελίδα επιλογής.
// Η μηχανή πρότεινε δεκαπέντε, ο υπάλληλος τσέκαρε τρία· εδώ γίνονται
// βίντεο. Κανένα δεν ανεβαίνει μόνο του — βγαίνει αρχείο, το βλέπει
// άνθρωπος, το ανεβάζει άνθρωπος.
//
// ΓΙΑΤΙ ΞΑΝΑ ΑΠΟΜΑΓΝΗΤΟΦΩΝΗΣΗ: το 3-lexeis.json βγήκε με «medium», που
// είναι αρκετό για το ψαλίδι — εκεί μετράνε μόνο οι χρόνοι. Για
// υπότιτλους όμως τα λάθη του φαίνονται καρέ-καρέ: στην πρώτη δοκιμή
// έγραψε «δροές» αντί «ροές» και «καταστραπικά» αντί «καταστροφικά».
// Το «large-v3» σε ΟΛΟ το επεισόδιο θέλει ώρες. Σε σαράντα δευτερόλεπτα
// θέλει δύο λεπτά. Γι' αυτό τρέχει μόνο πάνω στα επιλεγμένα.
//
// ΠΡΟΣΟΧΗ ΣΤΟΝ ΧΡΟΝΟΔΙΑΔΡΟΜΟ: οι χρόνοι του b1 ανήκουν στο
// 2-choris-siopes.wav, γιατί εκεί έγινε η απομαγνητοφώνηση. ΔΕΝ
// ταιριάζουν στο 5-teliko.mp3, που έχει και τις κοπές του ψαλιδιού.
// Κόβουμε πάντα από το 2-choris-siopes.wav.

const fs = require('fs');
const os = require('os');
const path = require('path');

const E = require('./ergaleia.js');

// Πόση ελεύθερη μνήμη θέλει το «large-v3» σε int8. Μετρημένο: με 1,68 GB
// ελεύθερα έσκασε με «mkl_malloc: failed to allocate memory» πριν καν
// αρχίσει (28 Δεκ 2026). Το λέμε ΠΡΙΝ κόψουμε ήχο και ανοίξουμε αρχεία,
// με οδηγία τι να κλείσει ο άνθρωπος — όχι με στοίβα της Python.
const MNIMI_GB = 2.6;

function elegxseMnimi() {
  const eleftheri = os.freemem() / (1024 ** 3);
  if (eleftheri >= MNIMI_GB) return;

  console.error(`\nΔΕΝ ΦΤΑΝΕΙ Η ΜΝΗΜΗ: ${eleftheri.toFixed(1)} GB ελεύθερα,`
    + ` χρειάζονται ${MNIMI_GB}.`);
  console.error('Κλείσε τον browser και ό,τι άλλο βαρύ, και ξανατρέξε.');
  console.error('Το μοντέλο είναι ήδη κατεβασμένο — δεν ξανακατεβαίνει.');
  process.exit(1);
}

// ---------------------------------------------------------------------
// Οι σταθερές της εικόνας
// ---------------------------------------------------------------------

const PLATOS = 1080;
const YPSOS = 1920;
const KARE = 30;

// Η παλέτα του site. Αν αλλάξει το styles.css, αλλάζει κι εδώ — είναι
// τα ίδια χρώματα, γραμμένα όπως τα θέλει το ffmpeg.
const KITRINO = '0xD9A441';

// Το φόντο δεν είναι πια σκέτο χρώμα: είναι το ΙΔΙΟ εξώφυλλο, μεγεθυσμένο
// να γεμίσει την οθόνη και θολωμένο. Έτσι το reel παίρνει τα χρώματα του
// κάθε επεισοδίου μόνο του, χωρίς να τα ορίσει κανείς.
// Στην πρώτη δοκιμή (30 Δεκ 2026) το φόντο βγήκε σχεδόν μαύρο: το
// θόλωμα 45 μαζί με σκοτείνιασμα −0,18 έσβησε εντελώς το μπλε της
// κάρτας. Το αφεντικό είχε ζητήσει ακριβώς το αντίθετο — «να παίρνει το
// χρώμα του podcast». Τώρα θολώνει λιγότερο, σκουραίνει ελάχιστα και
// ΚΟΡΕΝΝΥΕΤΑΙ: το χρώμα δυναμώνει αντί να σβήνει. Οι υπότιτλοι
// προστατεύονται από το χοντρό μαύρο περίγραμμα, όχι από το σκοτάδι.
// Δεύτερη δοκιμή: με −0,06 το φόντο έμενε σχεδόν μαύρο, γιατί η ίδια η
// κάρτα είναι σκούρα στο κέντρο — κι ακριβώς το κέντρο μεγεθύνει το
// θόλωμα. Το ΦΩΤΙΖΟΥΜΕ, δεν το σκουραίνουμε.
const THOLO = 28;
const SKOTEINIA = 0.08;
const KORESMOS = 1.7;

// Τα ανώτατα όρια του κουτιού της εικόνας. Η εικόνα μπαίνει ΜΕΣΑ του
// ολόκληρη, όποια κι αν είναι η αναλογία της: τετράγωνο εξώφυλλο του
// feed ή καρέ 16:9 από το βίντεο.
const EIK_PLATOS = 1040;
const EIK_YPSOS = 1040;

// Η κυματομορφή, ακριβώς από κάτω από την εικόνα.
const KYMA_PLATOS = 900;
const KYMA_YPSOS = 150;

// Πόσο κενό ανάμεσα στην εικόνα και την κυματομορφή.
const KENO = 40;

// Τα κάτω pixel ανήκουν στους υπότιτλους και μένουν ελεύθερα. Η εικόνα
// με την κυματομορφή κεντράρονται σε ό,τι περισσεύει από πάνω.
//
// ΓΙΑΤΙ: με σταθερές θέσεις, μια κάρτα 16:9 σε πλάτος 1040 βγάζει ύψος
// μόλις 585 pixel σε οθόνη 1920 — κρεμόταν ψηλά και από κάτω της έμεναν
// 400 pixel μαύρο τίποτα μέχρι τον υπότιτλο. Τώρα η θέση υπολογίζεται
// από το ΠΡΑΓΜΑΤΙΚΟ ύψος της εικόνας, άρα το κενό μοιράζεται πάνω-κάτω.
const ZONI_YPOTITLON = 470;

// Τα χρώματα του ASS είναι &HAABBGGRR — ανάποδα από το HTML. Γραμμένα
// εδώ μία φορά, για να μη χρειαστεί να τα ξαναϋπολογίσει κανείς.
//
// Κόκκινοι υπότιτλοι, το κόκκινο των ειδήσεων του site (#CF2233). Πάνω
// σε θολό φόντο που αλλάζει σε κάθε επεισόδιο, το κόκκινο χάνεται
// εύκολα: γι' αυτό το περίγραμμα είναι μαύρο και χοντρό, όχι στο χρώμα
// του φόντου όπως πριν.
const ASS_KEIMENO = '&H003322CF';    // #CF2233
const ASS_PERIGRAMMA = '&H00000000'; // μαύρο

// Το Commissioner υπάρχει μόνο σε .woff2, που το libass δεν διαβάζει.
// Το Arial είναι σε κάθε μηχάνημα Windows και έχει ελληνικά.
const GRAMMATOSEIRA = 'Arial';
const MEGETHOS = 62;

// Πόσες λέξεις μαζί σε μία πινακίδα υποτίτλου. Τρεις-τέσσερις αλλάζουν
// αρκετά γρήγορα ώστε το μάτι να μένει, χωρίς να γίνονται στροβοσκόπιο.
const LEXEIS_ANA_PINAKIDA = 4;
const CHARAKTIRES_ANA_PINAKIDA = 26;

// ---------------------------------------------------------------------
// Κόψιμο του αποσπάσματος
// ---------------------------------------------------------------------

// Το -ss ΠΡΙΝ το -i ψάχνει γρήγορα αλλά σε καρέ-κλειδί· σε wav δεν
// υπάρχουν καρέ-κλειδιά, άρα είναι και ακριβές και γρήγορο.
function kopseApospasma(pigi, apo, diarkeia, exodos) {
  E.ffmpegSiopi([
    '-hide_banner', '-nostats', '-y',
    '-ss', String(apo), '-t', String(diarkeia), '-i', pigi,
    '-ar', '48000', '-ac', '2', '-c:a', 'pcm_s16le',
    exodos,
  ]);
  return exodos;
}

// ---------------------------------------------------------------------
// Οι υπότιτλοι
// ---------------------------------------------------------------------

function oresAss(d) {
  const w = Math.floor(d / 3600);
  const l = Math.floor((d % 3600) / 60);
  const s = d % 60;
  return `${w}:${String(l).padStart(2, '0')}:${s.toFixed(2).padStart(5, '0')}`;
}

// Σπάει τις λέξεις σε πινακίδες. Κόβει σε σημείο στίξης όταν βρεθεί,
// αλλιώς στο όριο λέξεων ή χαρακτήρων — έτσι η πινακίδα τελειώνει εκεί
// που τελειώνει και η ανάσα.
function pinakides(lexeis) {
  const out = [];
  let trexon = [];

  const kleise = () => {
    if (!trexon.length) return;
    out.push({
      apo: trexon[0].s,
      eos: trexon[trexon.length - 1].e,
      keimeno: trexon.map((w) => w.w.trim()).join(' ').trim(),
    });
    trexon = [];
  };

  for (const w of lexeis) {
    const lexi = w.w.trim();

    // Ο έλεγχος γίνεται ΠΡΙΝ μπει η λέξη. Αν γινόταν μετά, η πινακίδα
    // ξεπερνούσε πάντα το όριο κατά μία λέξη και ξεχείλιζε σε δεύτερη
    // γραμμή — στη δοκιμή της 28 Δεκ 2026 η πρώτη βγήκε 31 χαρακτήρες
    // με όριο 26.
    const tora = trexon.map((x) => x.w.trim()).join(' ');
    const meti = tora ? `${tora} ${lexi}` : lexi;
    if (trexon.length && meti.length > CHARAKTIRES_ANA_PINAKIDA) kleise();

    trexon.push(w);

    if (/[.,!;?·:]$/.test(lexi) || trexon.length >= LEXEIS_ANA_PINAKIDA) {
      kleise();
    }
  }
  kleise();

  // Μια πινακίδα που σβήνει πριν προλάβεις να τη διαβάσεις είναι χειρότερη
  // από καθόλου. Κάτω από μισό δευτερόλεπτο, την κρατάμε παραπάνω —
  // ως τη στιγμή που αρχίζει η επόμενη, ώστε να μην πέσουν μαζί.
  for (let i = 0; i < out.length; i++) {
    const elaxisto = out[i].apo + 0.5;
    if (out[i].eos < elaxisto) {
      out[i].eos = (i + 1 < out.length)
        ? Math.min(elaxisto, out[i + 1].apo)
        : elaxisto;
    }
  }

  return out;
}

function grapseAss(pin, exodos) {
  const kefali = [
    '[Script Info]',
    'ScriptType: v4.00+',
    `PlayResX: ${PLATOS}`,
    `PlayResY: ${YPSOS}`,
    'WrapStyle: 0',
    'ScaledBorderAndShadow: yes',
    '',
    '[V4+ Styles]',
    'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour,'
      + ' OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut,'
      + ' ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow,'
      + ' Alignment, MarginL, MarginR, MarginV, Encoding',
    // Alignment 2 = κάτω στο κέντρο. MarginV 360 το σηκώνει πάνω από το
    // σημείο που το Instagram και το TikTok βάζουν τα δικά τους κουμπιά.
    `Style: Kyrio,${GRAMMATOSEIRA},${MEGETHOS},${ASS_KEIMENO},&H000000FF,`
      + `${ASS_PERIGRAMMA},&H78000000,-1,0,0,0,100,100,0,0,1,7,3,2,90,90,360,1`,
    '',
    '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
  ];

  const grammes = pin.map((p) => {
    // Το ASS θέλει \N για αλλαγή γραμμής και δεν ανέχεται σκέτα κόμματα
    // στο τέλος· το κείμενο μπαίνει τελευταίο, άρα τα κόμματα μέσα του
    // είναι ακίνδυνα.
    const keimeno = p.keimeno.replace(/\r?\n/g, ' ').replace(/\{|\}/g, '');
    return `Dialogue: 0,${oresAss(p.apo)},${oresAss(p.eos)},Kyrio,,0,0,0,,${keimeno}`;
  });

  fs.writeFileSync(exodos, `${kefali.concat(grammes).join('\n')}\n`, 'utf8');
  return exodos;
}

// ---------------------------------------------------------------------
// Το εξώφυλλο
// ---------------------------------------------------------------------

// Το «βίντεο» των επεισοδίων είναι στατική κάρτα με κυματομορφή από
// πάνω — το επιβεβαιώσαμε καρέ-καρέ στις 23 Δεκ 2026. Άρα ένα καρέ
// αρκεί, και για τα 1.092 επεισόδια η ίδια εικόνα υπάρχει ήδη στο feed.
function exofylloApoVinteo(vinteo, exodos) {
  E.ffmpegSiopi([
    '-hide_banner', '-nostats', '-y',
    '-ss', '60', '-i', vinteo, '-frames:v', '1', '-q:v', '2',
    exodos,
  ]);
  return exodos;
}

// ---------------------------------------------------------------------
// Η σύνθεση
// ---------------------------------------------------------------------

// Το φίλτρο «subtitles» περνάει τη διαδρομή μέσα σε αλυσίδα φίλτρων,
// όπου η άνω τελεία του δίσκου («C:») διαβάζεται ως διαχωριστικό. Γι'
// αυτό το ffmpeg τρέχει ΜΕΣΑ στον φάκελο και δέχεται σκέτο όνομα.
// Πού κάθεται η εικόνα και πού η κυματομορφή, με βάση το πόσο ψηλή
// βγαίνει όντως η εικόνα αφού χωρέσει στο κουτί της.
function thesis(eikona) {
  const r = E.trexe(E.ffprobe(), [
    '-v', 'error', '-select_streams', 'v:0',
    '-show_entries', 'stream=width,height', '-of', 'csv=p=0:s=x', eikona,
  ], { siopi: true });

  const [w, h] = String(r.stdout).trim().split('x').map(Number);
  if (!w || !h) throw new Error(`Δεν μετριέται η εικόνα ${eikona}.`);

  const ypsos = Math.round(Math.min(EIK_YPSOS, (EIK_PLATOS * h) / w));
  const synolo = ypsos + KENO + KYMA_YPSOS;
  const pano = Math.max(0, Math.round((YPSOS - ZONI_YPOTITLON - synolo) / 2));

  return { eikPano: pano, kymaPano: pano + ypsos + KENO };
}

function ftiaxeVinteo({ eikona, ichos, ypotitloi, exodos }) {
  const { eikPano, kymaPano } = thesis(eikona);

  const filtro = [
    // Η ίδια εικόνα δύο φορές: μία θολή από πίσω, μία καθαρή μπροστά.
    '[0:v]split=2[gia_fonto][gia_karta]',

    // ΤΟ ΦΟΝΤΟ: γεμίζει όλη την οθόνη, θολώνει, δυναμώνει το χρώμα.
    // Παίρνει έτσι τα χρώματα του κάθε επεισοδίου χωρίς να τα ορίσει
    // άνθρωπος — αυτό ακριβώς ζήτησε το αφεντικό.
    `[gia_fonto]scale=${PLATOS}:${YPSOS}:force_original_aspect_ratio=increase,`
      + `crop=${PLATOS}:${YPSOS},gblur=sigma=${THOLO},`
      + `eq=brightness=${SKOTEINIA}:saturation=${KORESMOS},setsar=1[fonto]`,

    // Η ΚΑΡΤΑ: ΧΩΡΑΕΙ ολόκληρη, δεν γεμίζει. Η πρώτη έκδοση έκοβε σε
    // τετράγωνο και στη δοκιμή της 28 Δεκ 2026 το καρέ 16:9 έχασε τα
    // πλάγια: ο τίτλος «ΑΝΑΛΥΣΕΙΣ» έγινε «ΥΣΕΙΣ», το όνομα του
    // δημοσιογράφου και η ετικέτα του καλεσμένου κόπηκαν στη μέση. Σε
    // κάρτα που ΟΛΗ της είναι κείμενο, το κόψιμο πετάει ακριβώς την
    // πληροφορία.
    `[gia_karta]scale=${EIK_PLATOS}:${EIK_YPSOS}:force_original_aspect_ratio=decrease,`
      + 'setsar=1[kol]',
    `[fonto][kol]overlay=(W-w)/2:${eikPano}[v1]`,

    // Η κυματομορφή δεν είναι διακόσμηση: στο σιωπηλό autoplay δείχνει
    // ότι το βίντεο όντως παίζει και αξίζει να ανοίξει ο ήχος.
    // Το showwaves ζωγραφίζει πάνω σε ΜΑΥΡΟ φόντο, και το overlay το
    // κουβαλάει μαζί: στη δοκιμή της 30 Δεκ 2026 γύρω από την
    // κυματομορφή φαινόταν σκούρο ορθογώνιο 900×150 και το κίτρινο
    // έβγαινε μουντό. Το «colorkey» κάνει το μαύρο διαφανές, ώστε να
    // περάσει μόνο η γραμμή.
    `[1:a]showwaves=s=${KYMA_PLATOS}x${KYMA_YPSOS}:mode=cline:`
      + `colors=${KITRINO}:rate=${KARE},format=rgba,`
      + 'colorkey=0x000000:0.30:0.10[kyma]',
    `[v1][kyma]overlay=(W-w)/2:${kymaPano}[v2]`,

    `[v2]subtitles=${ypotitloi}[vout]`,
  ].join(';');

  E.ffmpegSiopi([
    '-hide_banner', '-nostats', '-y',
    '-loop', '1', '-i', eikona,
    '-i', ichos,
    '-filter_complex', filtro,
    '-map', '[vout]', '-map', '1:a',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '20',
    '-pix_fmt', 'yuv420p', '-r', String(KARE),
    '-c:a', 'aac', '-b:a', '160k',
    '-movflags', '+faststart',
    '-shortest',
    exodos,
  ]);
  return exodos;
}

// ---------------------------------------------------------------------

function parametros(onoma, prokathorismeno = null) {
  const i = process.argv.indexOf(`--${onoma}`);
  return (i >= 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--'))
    ? process.argv[i + 1] : prokathorismeno;
}

function main() {
  const ergasia = (process.argv[2] && !process.argv[2].startsWith('--'))
    ? path.resolve(process.argv[2]) : process.cwd();

  const ypopsifiaArxeio = path.join(ergasia, 'b1-ypopsifia.json');
  if (!fs.existsSync(ypopsifiaArxeio)) {
    console.error(`Δεν βρήκα το b1-ypopsifia.json στο ${ergasia}.`);
    console.error('Τρέξε πρώτα το b1-apospasmata.js.');
    process.exit(1);
  }

  const dialexe = parametros('dialexe');
  if (!dialexe) {
    console.error('Πες μου ποια αποσπάσματα: --dialexe 1,4,7');
    console.error('Οι αριθμοί είναι αυτοί της σελίδας b1-epilogi.html.');
    process.exit(1);
  }

  const { ypopsifia } = JSON.parse(fs.readFileSync(ypopsifiaArxeio, 'utf8'));

  const arithmoi = dialexe.split(',')
    .map((x) => Number(x.trim()))
    .filter((n) => Number.isInteger(n));

  const lathos = arithmoi.filter((n) => n < 1 || n > ypopsifia.length);
  if (!arithmoi.length || lathos.length) {
    console.error(`Οι αριθμοί πάνε από 1 ως ${ypopsifia.length}.`
      + (lathos.length ? ` Δεν στέκουν: ${lathos.join(', ')}.` : ''));
    process.exit(1);
  }

  // Ο έλεγχος μνήμης ΔΕΝ γίνεται εδώ αλλά λίγο πριν τρέξει το μοντέλο:
  // όταν τα κείμενα υπάρχουν ήδη και αλλάζει μόνο η εμφάνιση, δεν
  // χρειάζεται καθόλου μνήμη και δεν έχει νόημα να μπλοκάρουμε.
  const pigi = path.join(ergasia, '2-choris-siopes.wav');
  if (!fs.existsSync(pigi)) {
    console.error('Λείπει το 2-choris-siopes.wav — εκεί ανήκουν οι χρόνοι.');
    process.exit(1);
  }

  // Τα δικά μας αρχεία σε δικό τους φάκελο: το whisper.py σβήνει ό,τι wav
  // βρει στο «kommatia» δίπλα στην έξοδό του, και δεν θέλουμε να πειράξει
  // τα κομμάτια της αλυσίδας Α.
  const fakelos = path.join(ergasia, 'reels');
  fs.mkdirSync(fakelos, { recursive: true });

  // Το εξώφυλλο: δοσμένο, ή έτοιμο από προηγούμενο τρέξιμο, ή ένα καρέ
  // από το πρωτότυπο βίντεο.
  let eikona = parametros('eikona');
  if (eikona) eikona = path.resolve(eikona);
  else {
    const etoimo = path.join(fakelos, 'exofyllo.jpg');
    const vinteo = parametros('vinteo');
    if (fs.existsSync(etoimo)) eikona = etoimo;
    else if (vinteo && fs.existsSync(vinteo)) {
      E.vima('—', 'Εξώφυλλο από το βίντεο');
      eikona = exofylloApoVinteo(path.resolve(vinteo), etoimo);
      console.log(`Βγήκε: ${eikona}`);
    } else {
      console.error('Λείπει το εξώφυλλο. Δώσε --eikona <jpg>'
        + ' ή --vinteo <mp4> για να βγάλω ένα καρέ.');
      process.exit(1);
    }
  }

  // Από εδώ και κάτω τρέχουμε ΜΕΣΑ στον φάκελο: το φίλτρο subtitles δεν
  // δέχεται διαδρομή με «C:».
  process.chdir(fakelos);
  const eikonaSchetiki = path.relative(fakelos, eikona).split(path.sep).join('/');

  const vgika = [];

  for (const n of arithmoi) {
    const a = ypopsifia[n - 1];
    const vasi = `reel-${String(n).padStart(2, '0')}`;

    E.vima(n, `Απόσπασμα ${E.lepta(a.apo)} → ${E.lepta(a.eos)}`);
    console.log(`«${a.keimeno.trim().slice(0, 90)}…»\n`);

    const wav = `${vasi}-ichos.wav`;
    kopseApospasma(pigi, a.apo, a.diarkeia, wav);
    console.log(`  ήχος        : ${E.lepta(E.diarkeia(wav))}`);

    // Το μοντέλο τρέχει πάνω σε σαράντα δευτερόλεπτα, όχι σε σαράντα
    // λεπτά — γι' αυτό αντέχουμε το ακριβό «large-v3».
    //
    // Αν όμως το κείμενο υπάρχει από προηγούμενο τρέξιμο, δεν το
    // ξαναβγάζουμε: όταν αλλάζει μόνο η εμφάνιση (χρώματα, μέγεθος
    // εξωφύλλου), δύο λεπτά ανά απόσπασμα είναι καθαρή σπατάλη.
    // Σβήσε το αρχείο αν θες να ξαναγίνει.
    const lexeisArxeio = `${vasi}-lexeis.json`;
    if (fs.existsSync(lexeisArxeio)) {
      console.log('  υπότιτλοι   : έτοιμοι από πριν');
    } else {
      console.log('  υπότιτλοι   : large-v3, γύρω στα 2 λεπτά…');
      elegxseMnimi();
      E.trexe(E.python(), [
        path.join(__dirname, 'whisper.py'), wav, lexeisArxeio, 'large-v3',
      ], { siopi: true });
    }

    const j = JSON.parse(fs.readFileSync(lexeisArxeio, 'utf8'));
    const lexeis = j.segments.flatMap((s) => s.words);
    if (!lexeis.length) {
      console.log('  ΠΡΟΣΟΧΗ: το μοντέλο δεν έβγαλε λέξεις. Προσπερνάω.');
      continue;
    }

    const pin = pinakides(lexeis);
    const assArxeio = `${vasi}-ypotitloi.ass`;
    grapseAss(pin, assArxeio);
    console.log(`  πινακίδες   : ${pin.length} σε ${lexeis.length} λέξεις`);

    const mp4 = `${vasi}.mp4`;
    console.log('  βίντεο      : σύνθεση…');
    ftiaxeVinteo({
      eikona: eikonaSchetiki, ichos: wav, ypotitloi: assArxeio, exodos: mp4,
    });

    const megethos = fs.statSync(mp4).size / (1024 * 1024);
    console.log(`  ΕΤΟΙΜΟ      : ${mp4} — ${megethos.toFixed(1)} MB`);

    vgika.push({
      arithmos: n,
      arxeio: path.join(fakelos, mp4),
      diarkeia: a.diarkeia,
      keimeno: pin.map((p) => p.keimeno).join(' '),
    });
  }

  console.log(`\n${'─'.repeat(52)}`);
  console.log(`Βγήκαν ${vgika.length} βίντεο στο ${fakelos}`);
  console.log('Δες τα, και ανέβασε ΜΟΝΟ όσα στέκουν. Η μηχανή δεν ανεβάζει.');

  return vgika;
}

if (require.main === module) main();

module.exports = {
  kopseApospasma, pinakides, grapseAss, oresAss,
  exofylloApoVinteo, ftiaxeVinteo, main,
};
