'use strict';

// Αλυσίδα Β — η σελίδα επιλογής για τον άνθρωπο.
//
// Η μηχανή πρότεινε (b1-apospasmata.js). Εδώ ο υπάλληλος διαβάζει,
// ακούει αν θέλει, και τσεκάρει 2-3. Τίποτα δεν προχωράει χωρίς αυτό
// το βήμα — είναι ο κανόνας του σχήματος, όχι ευγένεια.
//
// Η σελίδα είναι ΕΝΑ αρχείο που ανοίγει με διπλό κλικ. Χωρίς
// διακομιστή, χωρίς εγκατάσταση, χωρίς σύνδεση. Ο υπάλληλος δεν
// μαθαίνει κανένα νέο εργαλείο: ανοίγει, διαβάζει, τσεκάρει,
// αντιγράφει μία γραμμή.
//
// ΠΡΟΣΟΧΗ ΣΤΟ ΧΡΟΝΟΛΟΓΙΟ: οι χρόνοι των αποσπασμάτων είναι πάνω στο
// 2-choris-siopes.wav — εκεί έγινε η απομαγνητοφώνηση. ΔΕΝ ταιριάζουν
// με το 5-teliko.mp3, που έχει και τις κοπές του ψαλιδιού από μέσα.
// Γι' αυτό η ακρόαση παίζει δικό της αρχείο, το b1-akroasi.mp3.

const fs = require('fs');
const path = require('path');

const E = require('./ergaleia.js');

const AKROASI = 'b1-akroasi.mp3';

// Το wav είναι μισό gigabyte και ο φυλλομετρητής το κατεβάζει ολόκληρο
// πριν παίξει τίποτα. Μία φορά σε mp3, και η σελίδα ανοίγει αμέσως.
function ftiaxeAkroasi(fakelos) {
  const pigi = path.join(fakelos, '2-choris-siopes.wav');
  const exodos = path.join(fakelos, AKROASI);

  if (!fs.existsSync(pigi)) return null;
  if (fs.existsSync(exodos)) return AKROASI;

  E.ffmpegSiopi(['-y', '-v', 'error', '-i', pigi, '-b:a', '96k', exodos]);
  return AKROASI;
}

function esc(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function ora(d) {
  const m = Math.floor(d / 60);
  const s = Math.round(d % 60);
  return `${m}′${String(s).padStart(2, '0')}″`;
}

function seira(y, i) {
  return `    <label class="k" data-apo="${y.apo}" data-eos="${y.eos}">
      <input type="checkbox" value="${i + 1}">
      <div class="k-soma">
        <div class="k-pano">
          <span class="k-ar">${i + 1}</span>
          <button type="button" class="k-play">▶ Άκου</button>
          <span class="k-xronos">${ora(y.apo)} – ${ora(y.eos)}</span>
          <span class="k-mikos">${y.diarkeia}″</span>
          <span class="k-vathmos">βαθμός ${y.vathmos}</span>
        </div>
        <p class="k-keimeno">${esc(y.keimeno)}</p>
      </div>
    </label>`;
}

function selida({ ypopsifia, metrisi, onoma, akroasi }) {
  return `<!doctype html>
<html lang="el">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Αποσπάσματα για reels — ${esc(onoma)}</title>
<style>
  :root{
    --fonto:#121010; --keimeno:#F0EDE8; --svismeno:#9A938A;
    --grammes:#26231F; --epifaneia:#1A1917; --kitrino:#D9A441;
  }
  *{box-sizing:border-box}
  body{
    margin:0; padding:2rem 1.5rem 6rem; background:var(--fonto);
    color:var(--keimeno); font:16px/1.6 system-ui,sans-serif;
  }
  .tylix{max-width:52rem;margin:0 auto}
  h1{font-size:1.5rem;font-weight:600;margin:0 0 .3rem}
  .ypo{color:var(--svismeno);margin:0 0 2rem;font-size:.9rem}
  .odigia{
    background:var(--epifaneia); border:1px solid var(--grammes);
    border-radius:8px; padding:1rem 1.2rem; margin-bottom:2rem;
    color:var(--svismeno); font-size:.9rem;
  }
  .odigia b{color:var(--keimeno)}
  /* Άδεια λίστα: ξεχωρίζει, ώστε να μη φανεί σαν σελίδα που δεν φόρτωσε. */
  .odigia--adeio{ border-left:3px solid var(--kitrino); line-height:1.6 }

  .k{
    display:flex; gap:1rem; align-items:flex-start;
    background:var(--epifaneia); border:1px solid var(--grammes);
    border-radius:8px; padding:1rem 1.2rem; margin-bottom:.8rem;
    cursor:pointer;
  }
  .k:has(input:checked){border-color:var(--kitrino)}
  .k input{margin-top:.45rem;width:1.1rem;height:1.1rem;accent-color:var(--kitrino);flex:0 0 auto}
  .k-soma{flex:1;min-width:0}
  .k-pano{display:flex;flex-wrap:wrap;gap:.8rem;align-items:center;margin-bottom:.5rem}
  .k-ar{
    background:var(--grammes); border-radius:4px; padding:.1rem .5rem;
    font-size:.8rem; color:var(--svismeno);
  }
  .k-play{
    background:none;border:1px solid var(--grammes);color:var(--keimeno);
    border-radius:4px;padding:.2rem .6rem;cursor:pointer;font-size:.85rem;
  }
  .k-play:hover{border-color:var(--kitrino);color:var(--kitrino)}
  .k-play.paizei{border-color:var(--kitrino);color:var(--kitrino)}
  .k-xronos,.k-mikos,.k-vathmos{color:var(--svismeno);font-size:.85rem}
  .k-keimeno{margin:0;color:var(--keimeno)}

  .kato{
    position:fixed;left:0;right:0;bottom:0;
    background:var(--epifaneia); border-top:1px solid var(--grammes);
    padding:1rem 1.5rem;
  }
  .kato-mesa{max-width:52rem;margin:0 auto;display:flex;gap:1rem;align-items:center}
  .entoli{
    flex:1; background:var(--fonto); border:1px solid var(--grammes);
    border-radius:6px; padding:.6rem .8rem; color:var(--kitrino);
    font-family:ui-monospace,monospace; font-size:.82rem;
    overflow-x:auto; white-space:nowrap;
  }
  .antigrafo{
    background:var(--kitrino);border:0;border-radius:6px;
    padding:.6rem 1.1rem;cursor:pointer;font-weight:600;color:#121010;
    flex:0 0 auto;
  }
  .tipota{color:var(--svismeno);font-family:inherit}
</style>
</head>
<body>
<div class="tylix">

  <h1>Αποσπάσματα για reels</h1>
  <p class="ypo">${esc(onoma)} · ${metrisi.protaseis} προτάσεις ·
    ${ypopsifia.length} προτάσεις της μηχανής από ${metrisi.paratyra} πιθανά</p>

  ${ypopsifia.length ? `<div class="odigia">
    <b>Διάβασε, τσέκαρε 2-3, αντίγραψε τη γραμμή από κάτω.</b><br>
    Η μηχανή δεν ξέρει τι είναι είδηση — ξέρει μόνο ποια κομμάτια στέκουν
    μόνα τους. Εσύ διαλέγεις ποια αξίζουν.
    ${akroasi ? 'Το «Άκου» παίζει μόνο το απόσπασμα.' : ''}
  </div>` : `<div class="odigia odigia--adeio">
    <b>Δεν βρέθηκε κανένα απόσπασμα.</b><br>
    ${/* Χωρίς εξήγηση, ο υπάλληλος βλέπει άδεια σελίδα και νομίζει ότι
         χάλασε κάτι. Στη δοκιμή της 30 Δεκ 2026 έγινε ακριβώς αυτό με
         ένα δοκιμαστικό τριών λεπτών. */ ''}
    ${metrisi?.diarkeia && metrisi.diarkeia < 240
      ? 'Το επεισόδιο είναι πολύ μικρό. Η μηχανή αφήνει έξω το πρώτο και'
        + ' το τελευταίο λεπτό — εκεί είναι πάντα η εισαγωγή και το'
        + ' κλείσιμο — και σε τόσο σύντομο αρχείο δεν μένει τίποτα στη'
        + ' μέση. Δοκίμασε με ολόκληρο επεισόδιο.'
      : 'Δεν είναι βλάβη: η μηχανή δεν βρήκε κομμάτι που να στέκει μόνο'
        + ' του. Δοκίμασε άλλο επεισόδιο, ή διάλεξε απόσπασμα με το χέρι'
        + ' ακούγοντας τον καθαρό ήχο.'}
  </div>` }

${ypopsifia.map(seira).join('\n')}

</div>

<div class="kato">
  <div class="kato-mesa">
    <code class="entoli" id="entoli"><span class="tipota">Δεν διάλεξες τίποτα ακόμα.</span></code>
    <button type="button" class="antigrafo" id="antigrafo">Αντιγραφή</button>
  </div>
</div>

${akroasi ? `<audio id="ichos" src="${esc(akroasi)}" preload="none"></audio>` : ''}

<script>
(function(){
  var VASI = 'node editing/b2-reels.js . --dialexe ';
  var entoli = document.getElementById('entoli');

  function grapse(){
    var dialegmena = [].slice.call(document.querySelectorAll('input:checked'))
      .map(function(x){ return x.value; });

    if (!dialegmena.length) {
      entoli.innerHTML = '<span class="tipota">Δεν διάλεξες τίποτα ακόμα.</span>';
      return;
    }
    entoli.textContent = VASI + dialegmena.join(',');
  }

  document.addEventListener('change', function(e){
    if (e.target.type === 'checkbox') grapse();
  });

  document.getElementById('antigrafo').addEventListener('click', function(){
    var t = entoli.textContent;
    if (t.indexOf('node') !== 0) return;
    navigator.clipboard.writeText(t).then(function(){
      var b = document.getElementById('antigrafo');
      b.textContent = 'Αντιγράφηκε';
      setTimeout(function(){ b.textContent = 'Αντιγραφή'; }, 1500);
    });
  });

  // Ακρόαση. Σταματάει μόνο του στο τέλος του αποσπάσματος — αλλιώς
  // ο υπάλληλος θα άκουγε τα επόμενα πέντε λεπτά της εκπομπής.
  var ichos = document.getElementById('ichos');
  if (!ichos) return;

  var telos = 0;
  var trexon = null;

  ichos.addEventListener('timeupdate', function(){
    if (telos && ichos.currentTime >= telos) stamata();
  });

  function stamata(){
    ichos.pause();
    telos = 0;
    if (trexon) { trexon.classList.remove('paizei'); trexon.textContent = '▶ Άκου'; }
    trexon = null;
  }

  document.addEventListener('click', function(e){
    var b = e.target.closest('.k-play');
    if (!b) return;

    // Το κουμπί είναι μέσα σε <label>: χωρίς αυτό, το κλικ θα τσέκαρε
    // και το κουτάκι.
    e.preventDefault();

    if (trexon === b) { stamata(); return; }
    stamata();

    var k = b.closest('.k');
    ichos.currentTime = Number(k.dataset.apo);
    telos = Number(k.dataset.eos);
    trexon = b;
    b.classList.add('paizei');
    b.textContent = '■ Σταμάτα';
    ichos.play();
  });
})();
</script>
</body>
</html>
`;
}

function grapse(fakelos, { ypopsifia, metrisi }, onoma) {
  const akroasi = ftiaxeAkroasi(fakelos);
  const exodos = path.join(fakelos, 'b1-epilogi.html');

  fs.writeFileSync(exodos, selida({ ypopsifia, metrisi, onoma, akroasi }));
  return exodos;
}

module.exports = { grapse, ftiaxeAkroasi };
