'use strict';

// Τα κοινά εργαλεία της αλυσίδας: πού βρίσκονται τα προγράμματα, πώς
// τα τρέχουμε, πώς μετράμε ένα αρχείο ήχου.
//
// ΤΙΠΟΤΑ εδώ δεν ανεβαίνει στο δίκτυο και τίποτα δεν χρεώνεται. Όλα
// τρέχουν στο μηχάνημα, όπως λέει το σημείωμα της 10 Δεκ 2026.

const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

// ---------------------------------------------------------------------
// Πού είναι τα προγράμματα
// ---------------------------------------------------------------------
//
// Πρώτα το PATH, μετά οι γνωστές θέσεις των Windows. Το winget και το
// pip βάζουν τα εκτελέσιμα σε φακέλους που ΔΕΝ είναι πάντα στο PATH του
// τρέχοντος παραθύρου — χωρίς αυτό, η αλυσίδα σκάει με «command not
// found» σε μηχάνημα όπου τα εργαλεία υπάρχουν κανονικά.

function yparxei(cmd, args = ['-version']) {
  try {
    const r = spawnSync(cmd, args, { stdio: 'ignore' });
    return !r.error;
  } catch (err) {
    return false;
  }
}

function vresProgramma(onoma, ypopsifia, metavliti, dokimi) {
  if (process.env[metavliti]) return process.env[metavliti];

  for (const p of ypopsifia) {
    if (p.includes(path.sep) && !fs.existsSync(p)) continue;
    if (yparxei(p, dokimi)) return p;
  }

  throw new Error(
    `Δεν βρήκα το ${onoma}. Βάλ' το στο PATH ή όρισε ${metavliti}.`,
  );
}

const WINGET_FFMPEG = path.join(
  process.env.LOCALAPPDATA || '',
  'Microsoft', 'WinGet', 'Packages',
  'Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe',
  'ffmpeg-9.1-full_build', 'bin',
);

// ---------------------------------------------------------------------
// macOS
// ---------------------------------------------------------------------
//
// Το αφεντικό δουλεύει σε Mac (30 Δεκ 2026). Το Homebrew βάζει τα
// εκτελέσιμα σε /opt/homebrew/bin στα Apple Silicon και /usr/local/bin
// στα παλιά Intel — και το Finder ξεκινά τα .command με PATH που συχνά
// δεν περιέχει ούτε το ένα ούτε το άλλο. Ίδιο πρόβλημα με το winget
// στα Windows, άλλοι φάκελοι.

const MAC_BIN = ['/opt/homebrew/bin', '/usr/local/bin'];

function macUpopsifia(onoma) {
  if (process.platform !== 'darwin') return [];

  const vasika = MAC_BIN.map((d) => path.join(d, onoma));

  // Το pip --user του macOS βάζει τα εκτελέσιμα εδώ, και αυτός ο
  // φάκελος δεν είναι ΠΟΤΕ στο PATH χωρίς χειροκίνητη ρύθμιση.
  const spiti = process.env.HOME || '';
  const pyBin = path.join(spiti, 'Library', 'Python');
  let tonPip = [];
  try {
    if (fs.existsSync(pyBin)) {
      tonPip = fs.readdirSync(pyBin)
        .map((v) => path.join(pyBin, v, 'bin', onoma))
        .filter((p) => fs.existsSync(p));
    }
  } catch (err) { /* δεν πειράζει, μένουν τα βασικά */ }

  return [...vasika, ...tonPip];
}

// Ο φάκελος όπου το pip των Windows βάζει τα εκτελέσιμα του χρήστη.
function pipScripts() {
  const vasi = path.join(process.env.LOCALAPPDATA || '', 'Packages');
  if (!fs.existsSync(vasi)) return [];

  try {
    return fs.readdirSync(vasi)
      .filter((d) => d.startsWith('PythonSoftwareFoundation.Python.'))
      .map((d) => path.join(vasi, d, 'LocalCache', 'local-packages'))
      .filter((d) => fs.existsSync(d))
      .flatMap((d) => fs.readdirSync(d).map((v) => path.join(d, v, 'Scripts')))
      .filter((d) => fs.existsSync(d));
  } catch (err) {
    return [];
  }
}

let _cache = {};

function ffmpeg() {
  if (!_cache.ffmpeg) {
    _cache.ffmpeg = vresProgramma('ffmpeg',
      ['ffmpeg', path.join(WINGET_FFMPEG, 'ffmpeg.exe'), ...macUpopsifia('ffmpeg')],
      'FFMPEG', ['-version']);
  }
  return _cache.ffmpeg;
}

function ffprobe() {
  if (!_cache.ffprobe) {
    _cache.ffprobe = vresProgramma('ffprobe',
      ['ffprobe', path.join(WINGET_FFMPEG, 'ffprobe.exe'), ...macUpopsifia('ffprobe')],
      'FFPROBE', ['-version']);
  }
  return _cache.ffprobe;
}

function autoEditor() {
  if (!_cache.autoEditor) {
    _cache.autoEditor = vresProgramma('auto-editor',
      ['auto-editor',
        ...pipScripts().map((d) => path.join(d, 'auto-editor.exe')),
        ...macUpopsifia('auto-editor')],
      'AUTO_EDITOR', ['--version']);
  }
  return _cache.autoEditor;
}

function python() {
  if (!_cache.python) {
    // Στα macOS το σκέτο «python» είτε λείπει είτε είναι το παμπάλαιο
    // 2.7 του συστήματος· το python3 προηγείται.
    _cache.python = vresProgramma('python',
      process.platform === 'darwin'
        ? ['python3', ...macUpopsifia('python3'), 'python']
        : ['python', 'python3', 'py'],
      'PYTHON', ['--version']);
  }
  return _cache.python;
}

// ---------------------------------------------------------------------
// Τρέξιμο
// ---------------------------------------------------------------------

function trexe(cmd, args, { siopi = false } = {}) {
  const r = spawnSync(cmd, args, {
    stdio: siopi ? ['ignore', 'pipe', 'pipe'] : 'inherit',
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    // Το Python στα Windows διαλέγει κωδικοποίηση από την κονσόλα. Όταν
    // η έξοδος πάει σε αρχείο ή σε άλλη εντολή, διαλέγει cp1252 — και
    // το πρώτο ελληνικό print πετάει UnicodeEncodeError, πριν καν
    // αρχίσει η δουλειά. Δύο λεπτά απομαγνητοφώνησης χάθηκαν έτσι
    // στις 22 Δεκ 2026. Μία γραμμή το λύνει για όλα τα εργαλεία.
    env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
  });

  if (r.error) throw new Error(`${path.basename(cmd)}: ${r.error.message}`);
  if (r.status !== 0) {
    const leptomeria = siopi ? `\n${(r.stderr || '').slice(-2000)}` : '';
    throw new Error(`${path.basename(cmd)} γύρισε ${r.status}.${leptomeria}`);
  }

  return r;
}

// Το ffmpeg γράφει ΤΑ ΠΑΝΤΑ στο stderr, και τα μετρητικά φίλτρα επίσης.
// Γι' αυτό το πιάνουμε αντί να το αφήσουμε να τυπωθεί.
function ffmpegSiopi(args) {
  const r = spawnSync(ffmpeg(), args, {
    encoding: 'utf8', maxBuffer: 64 * 1024 * 1024,
  });
  if (r.error) throw new Error(`ffmpeg: ${r.error.message}`);
  if (r.status !== 0) {
    throw new Error(`ffmpeg γύρισε ${r.status}:\n${(r.stderr || '').slice(-2000)}`);
  }
  return r.stderr || '';
}

// ---------------------------------------------------------------------
// Μετρήσεις
// ---------------------------------------------------------------------

function diarkeia(arxeio) {
  const r = trexe(ffprobe(), [
    '-v', 'error', '-show_entries', 'format=duration',
    '-of', 'csv=p=0', arxeio,
  ], { siopi: true });

  const d = Number(String(r.stdout).trim());
  if (!Number.isFinite(d)) throw new Error(`Δεν μετριέται η διάρκεια του ${arxeio}.`);
  return d;
}

// Η ένταση κατά EBU R128. Το «loudnorm» με print_format=json ΜΕΤΡΑΕΙ
// χωρίς να πειράζει τίποτα όταν γράφουμε σε null.
function entasi(arxeio) {
  const stderr = ffmpegSiopi([
    '-hide_banner', '-nostats', '-i', arxeio,
    '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json',
    '-f', 'null', process.platform === 'win32' ? 'NUL' : '/dev/null',
  ]);

  // Το json είναι το τελευταίο μπλοκ του stderr.
  const anoigma = stderr.lastIndexOf('{');
  const kleisimo = stderr.lastIndexOf('}');
  if (anoigma < 0 || kleisimo < anoigma) {
    throw new Error('Το ffmpeg δεν τύπωσε μέτρηση έντασης.');
  }

  const j = JSON.parse(stderr.slice(anoigma, kleisimo + 1));
  return {
    lufs: Number(j.input_i),       // πόσο δυνατά ακούγεται συνολικά
    korifi: Number(j.input_tp),    // η πιο ψηλή στιγμή· πάνω από 0 = παραμόρφωση
    evros: Number(j.input_lra),    // διαφορά σιγανού-δυνατού
  };
}

function lepta(deyterolepta) {
  const d = Math.max(0, Math.round(deyterolepta));
  return `${Math.floor(d / 60)}′${String(d % 60).padStart(2, '0')}″`;
}

// ---------------------------------------------------------------------

function fakelosErgasias(eisodos) {
  const vasi = path.join(
    path.dirname(eisodos),
    `${path.basename(eisodos, path.extname(eisodos))}-ergasia`,
  );
  fs.mkdirSync(vasi, { recursive: true });
  return vasi;
}

function vima(arithmos, titlos) {
  console.log(`\n── ${arithmos}. ${titlos} ${'─'.repeat(Math.max(0, 46 - titlos.length))}`);
}

module.exports = {
  ffmpeg, ffprobe, autoEditor, python,
  trexe, ffmpegSiopi,
  diarkeia, entasi, lepta,
  fakelosErgasias, vima,
};
