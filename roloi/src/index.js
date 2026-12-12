
const SITEMAP = 'https://www.newshub.gr/sitemap_google_news.xml';
const WORKFLOW = 'fetch.yml';

const SIMEIOMA = 'simeiomatario';

// ---------------------------------------------------------------------
// Το ρολόι των δελτίων
// ---------------------------------------------------------------------
//
// ΓΙΑΤΙ ΕΔΩ: το cron του GitHub δεν είναι ρολόι. Από τις 2 ως τις 12
// Δεκ 2026 ΚΑΝΕΝΑ προγραμματισμένο τρέξιμο δεν έστειλε δελτίο — ξυπνούσε
// 14 ως 16 ώρες αργά, δηλαδή πάντα την επόμενη μέρα, και το script
// σωστά αρνιόταν. Ο Worker όμως ξυπνά κάθε λεπτό και ξέρει την ώρα.
// Αυτός πατάει πια το κουμπί, όπως κάνει ήδη για το «Φρέσκο υλικό».
//
// Οι μέρες και οι ώρες ΠΡΕΠΕΙ να συμφωνούν με το EIDI του
// send-newsletter.js. Το script τις ξαναελέγχει μόνο του — γι' αυτό το
// ρολόι ΔΕΝ περνάει «--tora»: αν διαφωνήσουν, δεν φεύγει τίποτα.
const NEWSLETTER_WORKFLOW = 'newsletter.yml';
const NEWSLETTER_SIMEIOMA = 'newsletter-patima';

// Η πρόβα. Δεν υπάρχει σχεδόν ποτέ — μπαίνει με το χέρι στο KV όταν
// θέλουμε να ΔΟΥΜΕ το ρολόι να χτυπά, χωρίς να περιμένουμε Παρασκευή
// και χωρίς να ενοχληθεί η λίστα. Σβήνεται μόνη της μόλις πατηθεί.
// Το «se» είναι υποχρεωτικό: πρόβα που φεύγει σε όλους δεν είναι πρόβα.
const PROVA = 'newsletter-prova';

export const DELTIA = [
  { eidos: 'podcast', meres: [5], ora: 12 },      // Παρασκευή από 12:00
  { eidos: 'eidiseis', meres: [2, 4], ora: 13 },  // Τρίτη & Πέμπτη από 13:00
];

const IMERES = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

const PALIA = {
  apotyposi: 'sitemap-apotypoma',
  patima: 'teleftaio-patima',
  varia: 'teleftaio-varia',
};

const VARIA_LEPTA = 60;

// The heartbeat: how often we press the button EVEN IF nothing changed
// in the sitemap. See the comment in koitaKaiPata for why.
const KARDIA_LEPTA = 5;

const PATOMA_LEPTA = 1;

function apotyposi(xml) {
  let h = 0x811c9dc5;
  const re = /<loc>([^<]+)<\/loc>/g;
  let m;
  let plithos = 0;

  while ((m = re.exec(xml)) !== null) {
    const loc = m[1];
    plithos++;
    for (let i = 0; i < loc.length; i++) {
      h ^= loc.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
  }

  // The count goes next to the sum: two different lists with the same
  // sum are unlikely, but if it happens the count separates them — and
  // it costs nothing.
  return `${plithos}:${(h >>> 0).toString(16)}`;
}

async function diavase(env) {
  const raw = await env.ROI.get(SIMEIOMA);

  if (raw) {
    try {
      const s = JSON.parse(raw);
      return {
        apotyposi: s.apotyposi || '',
        patima: Number(s.patima) || 0,
        varia: Number(s.varia) || 0,
      };
    } catch (err) {
      // A corrupt note. We do not stop over it — we carry on with the
      // old one, and the next press rewrites it correctly.
    }
  }

  const [apotyposi, patima, varia] = await Promise.all([
    env.ROI.get(PALIA.apotyposi),
    env.ROI.get(PALIA.patima),
    env.ROI.get(PALIA.varia),
  ]);

  return {
    apotyposi: apotyposi || '',
    patima: Number(patima) || 0,
    varia: Number(varia) || 0,
  };
}

async function pataToKoumpi(env, varia = false) {
  if (!env.GITHUB_TOKEN || !env.GITHUB_REPO) {
    throw new Error('Λείπουν ρυθμίσεις: GITHUB_TOKEN, GITHUB_REPO');
  }

  const url = `https://api.github.com/repos/${env.GITHUB_REPO}`
    + `/actions/workflows/${WORKFLOW}/dispatches`;

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.GITHUB_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'newshub-media-roloi',
      'X-GitHub-Api-Version': '2022-11-28',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(varia
      ? { ref: env.GITHUB_BRANCH || 'main', inputs: { varia: 'true' } }
      : { ref: env.GITHUB_BRANCH || 'main' }),
  });

  // Success = 204 with no body.
  if (res.status === 204) return;

  const detail = (await res.text()).slice(0, 300);
  throw new Error(`GitHub ${res.status}: ${detail}`);
}

async function koitaKaiPata(env, anagkastika = false) {
  const res = await fetch(SITEMAP, {
    headers: { 'User-Agent': 'newshub-media-roloi' },
    // Without this, Cloudflare may serve us its own cached copy — and we
    // would be looking at yesterday's sitemap thinking nothing was
    // published.
    cf: { cacheTtl: 0, cacheEverything: false },
  });

  if (!res.ok) throw new Error(`Το sitemap απάντησε ${res.status}`);

  const tora = apotyposi(await res.text());

  // One read for everything we remember.
  const simeioma = await diavase(env);
  const prin = simeioma.apotyposi;

  const perasanVaria = (Date.now() - simeioma.varia) / 60000;
  const thelouneVaria = perasanVaria >= VARIA_LEPTA;

  // How long since the last press. Read BEFORE the change check,
  // because the heartbeat below needs it too.
  const perasan = (Date.now() - simeioma.patima) / 60000;

  const kardia = perasan >= KARDIA_LEPTA;

  if (!anagkastika && tora === prin && !thelouneVaria && !kardia) {
    return 'Τίποτα καινούριο — δεν ξύπνησα κανέναν.';
  }

  // The floor, for news only. The heavy jobs and the heartbeat SKIP it:
  // they come round far less often than that anyway.
  if (!anagkastika && !thelouneVaria && !kardia && perasan < PATOMA_LEPTA) {
    const meno = (PATOMA_LEPTA - perasan).toFixed(1);
    return `Υπάρχει καινούριο, αλλά πάτησα πριν ${perasan.toFixed(1)}'`
      + ` — περιμένω άλλα ${meno}'.`;
  }

  await pataToKoumpi(env, thelouneVaria);

  // We save ONLY after a successful press. If GitHub refuses, the
  // fingerprint stays old and we try again next minute — otherwise one
  // momentary refusal would bury the articles forever.
  const stigmi = Date.now();
  await env.ROI.put(SIMEIOMA, JSON.stringify({
    apotyposi: tora,
    patima: stigmi,
    varia: thelouneVaria ? stigmi : simeioma.varia,
  }));

  if (thelouneVaria) {
    return `Το πάτησα ΜΕ βίντεο (πέρασαν ${perasanVaria.toFixed(0)}').`
      + ` Αποτύπωμα: ${tora}`;
  }
  if (tora === prin) return `Παλμός — πάτησα χωρίς αλλαγή στο sitemap.`;
  return `Το πάτησα. Αποτύπωμα: ${tora}`;
}

// Τι ώρα είναι στην Αθήνα. Ο Worker τρέχει σε UTC και η Ελλάδα αλλάζει
// ώρα δύο φορές τον χρόνο — δεν βγάζουμε τη διαφορά με το χέρι.
//
// Εξάγεται για να δοκιμάζεται χωρίς να ανέβει ο Worker.
export function athinaTora(stigmi = new Date()) {
  const meri = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Athens',
    weekday: 'short', year: 'numeric', month: '2-digit',
    day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(stigmi);

  const pare = (t) => meri.find((p) => p.type === t).value;

  return {
    mera: IMERES[pare('weekday')],
    // Τα 24 τα δίνει το en-GB για τα μεσάνυχτα· για εμάς είναι 0.
    ora: Number(pare('hour')) % 24,
    lepto: Number(pare('minute')),
    imerominia: `${pare('year')}-${pare('month')}-${pare('day')}`,
  };
}

async function pataToDeltio(env, eidos, extra = {}) {
  const url = `https://api.github.com/repos/${env.GITHUB_REPO}`
    + `/actions/workflows/${NEWSLETTER_WORKFLOW}/dispatches`;

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.GITHUB_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'newshub-media-roloi',
      'X-GitHub-Api-Version': '2022-11-28',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      ref: env.GITHUB_BRANCH || 'main',
      // Συμβολοσειρές, όχι booleans: έτσι τα διαβάζει το shell του
      // workflow. Το «apo» λέει στο workflow να ΜΗΝ περάσει --tora.
      inputs: { eidos, dokimi: 'false', apo: 'roloi', ...extra },
    }),
  });

  if (res.status === 204) return;

  const detail = (await res.text()).slice(0, 300);
  throw new Error(`GitHub ${res.status} στο δελτίο «${eidos}»: ${detail}`);
}

async function koitaTaDeltia(env) {
  if (!env.GITHUB_TOKEN || !env.GITHUB_REPO) {
    throw new Error('Λείπουν ρυθμίσεις: GITHUB_TOKEN, GITHUB_REPO');
  }

  const tora = athinaTora();

  // Η πρόβα προηγείται: είναι εκεί ακριβώς για να χτυπήσει ΤΩΡΑ, όποια
  // μέρα κι αν είναι, και να φύγει σε μία διεύθυνση.
  const provaRaw = await env.ROI.get(PROVA);
  if (provaRaw) {
    let p = null;
    try { p = JSON.parse(provaRaw); } catch (err) { p = null; }

    if (!p || !p.se || !p.eidos) {
      await env.ROI.delete(PROVA);
      return 'Πρόβα χωρίς «se» ή «eidos» — την έσβησα.';
    }

    // Λεπτά, όχι μόνο ώρες: η πρόβα την περιμένει άνθρωπος μπροστά στο
    // κινητό του. Χωρίς «lepto» σημαίνει «στρογγυλή ώρα».
    const stoxos = Number(p.ora) * 60 + (Number(p.lepto) || 0);
    const simeraLepta = tora.ora * 60 + tora.lepto;

    if (p.imerominia === tora.imerominia && simeraLepta >= stoxos) {
      // Σβήνουμε ΠΡΙΝ πατήσουμε. Αν το GitHub αργήσει να απαντήσει, το
      // επόμενο λεπτό δεν θα ξαναστείλει την ίδια πρόβα.
      await env.ROI.delete(PROVA);
      await pataToDeltio(env, p.eidos, { se: String(p.se), apo: 'prova' });
      return `ΠΡΟΒΑ «${p.eidos}»: το πάτησα στις `
        + `${tora.ora}:${String(tora.lepto).padStart(2, '0')} Αθήνας.`;
    }
  }

  const simera = DELTIA.find((d) => d.meres.includes(tora.mera) && tora.ora >= d.ora);
  if (!simera) return 'Δελτίο: δεν είναι ώρα.';

  let istoriko = {};
  try {
    istoriko = JSON.parse(await env.ROI.get(NEWSLETTER_SIMEIOMA) || '{}');
  } catch (err) {
    // Χαλασμένο σημείωμα. Προχωράμε σαν να μην πατήσαμε ποτέ: το
    // ιστορικό του ίδιου του script εμποδίζει το διπλό δελτίο.
  }

  if (istoriko[simera.eidos] === tora.imerominia) {
    return `Δελτίο «${simera.eidos}»: το πάτησα ήδη σήμερα.`;
  }

  await pataToDeltio(env, simera.eidos);

  // Μόνο μετά από επιτυχία. Αν το GitHub αρνηθεί, ξαναδοκιμάζουμε το
  // επόμενο λεπτό αντί να χάσουμε το δελτίο για μια στιγμιαία αστοχία.
  await env.ROI.put(NEWSLETTER_SIMEIOMA, JSON.stringify({
    ...istoriko,
    [simera.eidos]: tora.imerominia,
  }));

  return `Δελτίο «${simera.eidos}»: το πάτησα (${tora.imerominia}, ${tora.ora}:00 Αθήνας).`;
}

async function grapseRoi(request, env) {
  if (!env.ROI) {
    return new Response('Δεν υπάρχει σύνδεση με το KV.\n', { status: 500 });
  }

  let data;
  try {
    data = await request.json();
  } catch (err) {
    return new Response('Το σώμα δεν είναι JSON.\n', { status: 400 });
  }

  if (!data || !Array.isArray(data.items) || !data.items.length) {
    // Never an empty ticker: it would blank the box for everyone, and a
    // momentary fetch glitch would become a visible fault. The previous
    // ticker, however old, beats nothing.
    return new Response('Άδεια ροή — δεν γράφω.\n', { status: 400 });
  }

  for (const it of data.items) {
    if (!it || typeof it.t !== 'string' || typeof it.u !== 'string') {
      return new Response('Στοιχείο χωρίς τίτλο ή διεύθυνση.\n', { status: 400 });
    }
    // The URL goes into an href. newshub.gr only, and https only: a
    // "javascript:" in there would run in the reader's browser.
    if (!it.u.startsWith('https://www.newshub.gr/')) {
      return new Response(`Ξένη διεύθυνση: ${it.u.slice(0, 60)}\n`, { status: 400 });
    }
  }

  const perioxomeno = {
    proto: typeof data.proto === 'string' ? data.proto : '',
    items: data.items.map((it) => ({
      t: it.t,
      u: it.u,
      k: typeof it.k === 'string' ? it.k : '',
    })),
  };

  const palio = await env.ROI.get('roi');
  if (palio) {
    try {
      const p = JSON.parse(palio);
      if (JSON.stringify({ proto: p.proto, items: p.items }) === JSON.stringify(perioxomeno)) {
        return new Response('Ίδιοι τίτλοι — δεν ξαναέγραψα.\n');
      }
    } catch (err) {
      // Corrupt; we write it again from scratch.
    }
  }

  await env.ROI.put('roi', JSON.stringify({
    pote: new Date().toISOString(),
    ...perioxomeno,
  }));

  return new Response(`Γράφτηκαν ${data.items.length} τίτλοι.\n`);
}

export default {
  async scheduled(event, env, ctx) {
    // Δύο ξεχωριστές δουλειές στο ίδιο ξύπνημα. Το «catch» σε καθεμιά
    // χωριστά: μια αστοχία στο ένα δεν σταματά το άλλο.
    ctx.waitUntil(koitaKaiPata(env)
      .then((ti) => console.log(ti))
      .catch((err) => console.log(`Ροή — δεν έγινε: ${err.message}`)));

    ctx.waitUntil(koitaTaDeltia(env)
      .then((ti) => console.log(ti))
      .catch((err) => console.log(`Δελτίο — δεν έγινε: ${err.message}`)));
  },

  async fetch(request, env) {
    const q = new URL(request.url).searchParams;

    if (!env.KLEIDI || q.get('kleidi') !== env.KLEIDI) {
      return new Response('Λάθος ή απόν κλειδί.\n', { status: 403 });
    }

    if (request.method === 'POST') {
      return grapseRoi(request, env);
    }

    try {
      const ti = await koitaKaiPata(env, q.get('tora') === '1');
      return new Response(`${ti}\n`);
    } catch (err) {
      return new Response(`Δεν έγινε: ${err.message}\n`, { status: 502 });
    }
  },
};
