// Κοινά για τα endpoints του newsletter.
//
// Το όνομα αρχίζει με _ ώστε το Cloudflare Pages να ΜΗΝ το βγάλει σε
// διαδρομή: τα αρχεία με κάτω παύλα δεν γίνονται routes.
//
// ΓΙΑΤΙ ΟΧΙ ΚΑΤΩ ΑΠΟ /api/: εκείνο είναι πίσω από Cloudflare Access για
// τους δημοσιογράφους. Η εγγραφή πρέπει να είναι ανοιχτή σε όλους.

// Πόσο ζει ο σύνδεσμος επιβεβαίωσης. Δύο μέρες: αρκετά για να δει
// κάποιος το email το σαββατοκύριακο, λίγα για να μην κυκλοφορεί
// ζωντανός σύνδεσμος επ' άπειρον.
export const ZOI_EPIVEVEOSIS = 48 * 60 * 60 * 1000;

// Πόσες προσπάθειες εγγραφής ανά IP και σε πόση ώρα.
export const ORIO_ANA_IP = 5;
export const PARATHYRO_ORIOY = 60 * 60; // δευτερόλεπτα — το TTL του KV

export function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

// Οι σελίδες που βλέπει ο αναγνώστης όταν πατάει σύνδεσμο από το email.
// Αυτοτελείς: δεν περνούν από το build, άρα δεν έχουν το styles.css.
// Λίγα στοιχεία, τα χρώματα του site γραμμένα εδώ μία φορά.
export function selida(status, titlos, keimeno, extra = '') {
  const html = `<!doctype html>
<html lang="el">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${esc(titlos)} · Newshub Media</title>
<style>
  /* Τα χρώματα του site, γραμμένα εδώ μία φορά. Αυτή η σελίδα δεν περνά
     από το build, άρα δεν μπορεί να διαβάσει τις μεταβλητές του
     styles.css. Αν αλλάξει η παλέτα εκεί, αλλάζει και εδώ. */
  :root{ color-scheme: dark; }
  body{
    margin:0; min-height:100vh; display:grid; place-items:center;
    background:#0A1322; color:#EDF1F6; padding:2rem 1rem;
    font:400 1rem/1.6 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;
  }
  .box{ max-width:30rem; text-align:center; }
  /* Το πλάτος και το ύψος είναι γραμμένα και στην ετικέτα: έτσι ο
     φυλλομετρητής κρατά τη θέση πριν κατέβει η εικόνα και η σελίδα δεν
     πηδάει. Η εικόνα είναι διάφανη, φτιαγμένη για σκούρο φόντο. */
  .mark{ width:220px; max-width:65%; height:auto; margin:0 0 1.5rem; }
  h1{ font-weight:500; font-size:1.6rem; margin:0 0 0.75rem; }
  p{ color:#8A95A6; margin:0 0 1.5rem; }
  a{ color:#D9A441; }
  .back{
    display:inline-block; padding:0.6rem 1.2rem; border:1px solid #1D2D44;
    border-radius:4px; color:#EDF1F6; text-decoration:none;
  }
  .back:hover{ border-color:#D9A441; }
</style>
</head>
<body>
  <div class="box">
    <img class="mark" src="/shows/logo-full-dark.png" alt="Newshub Media"
         width="220" height="73">
    <h1>${esc(titlos)}</h1>
    <p>${esc(keimeno)}</p>
    ${extra}
    <a class="back" href="/">Στο Newshub Media</a>
  </div>
</body>
</html>`;

  return new Response(html, {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ---------------------------------------------------------------------
// Email
// ---------------------------------------------------------------------

// Σκόπιμα χαλαρός έλεγχος. Το αυστηρό RegExp για email είναι μύθος — ο
// μόνος αληθινός έλεγχος είναι αν φτάνει το μήνυμα, και αυτό το κάνει η
// διπλή επιβεβαίωση. Εδώ κόβουμε μόνο ό,τι σίγουρα δεν είναι διεύθυνση.
export function kathariseEmail(raw) {
  const email = String(raw || '').trim().toLowerCase();
  if (email.length < 6 || email.length > 254) return null;
  if (!/^[^\s@,;:<>()[\]\\"]+@[^\s@.]+(\.[^\s@.]+)+$/.test(email)) return null;
  return email;
}

// ---------------------------------------------------------------------
// Κουπόνια (tokens)
//
// Χωρίς αποθήκευση: το κουπόνι κουβαλάει μέσα του το email και τον χρόνο,
// και από δίπλα μια υπογραφή με μυστικό κλειδί. Έτσι μια εγγραφή που δεν
// επιβεβαιώθηκε ποτέ ΔΕΝ γράφει τίποτα στο KV — αλλιώς ένα bot θα
// ξόδευε το δωρεάν όριο εγγραφών μέσα σε λίγα λεπτά.
// ---------------------------------------------------------------------

function b64url(bytes) {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function apoB64url(s) {
  const pad = s.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(pad + '==='.slice((pad.length + 3) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function ypografi(kleidi, minima) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(kleidi),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(minima));
  return b64url(new Uint8Array(sig));
}

// Σύγκριση σταθερού χρόνου. Το === βγαίνει από τον πρώτο χαρακτήρα που
// διαφέρει και αυτό, σε πολλές χιλιάδες προσπάθειες, μαρτυρά την
// υπογραφή γράμμα-γράμμα.
function idies(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// skopos: 'e' = επιβεβαίωση (λήγει), 'd' = διαγραφή (δεν λήγει ποτέ,
// γιατί ο σύνδεσμος ζει μέσα σε κάθε email που στείλαμε ποτέ).
export async function fkouponi(kleidi, skopos, email, pote = Date.now()) {
  const soma = b64url(new TextEncoder().encode(`${skopos}.${email}.${pote}`));
  return `${soma}.${await ypografi(kleidi, soma)}`;
}

export async function lysekouponi(kleidi, skopos, kouponi) {
  const kommatia = String(kouponi || '').split('.');
  if (kommatia.length !== 2) return null;

  const [soma, sig] = kommatia;
  if (!idies(sig, await ypografi(kleidi, soma))) return null;

  let apokodiko;
  try {
    apokodiko = new TextDecoder().decode(apoB64url(soma));
  } catch (err) {
    return null;
  }

  // Το email μπορεί να έχει τελείες, άρα κόβουμε από τα άκρα και ό,τι
  // μένει στη μέση είναι η διεύθυνση.
  const simeia = apokodiko.split('.');
  if (simeia.length < 3) return null;

  const eidos = simeia.shift();
  const pote = Number(simeia.pop());
  const email = simeia.join('.');

  if (eidos !== skopos) return null;
  if (!email || !Number.isFinite(pote)) return null;

  return { email, pote };
}

// ---------------------------------------------------------------------
// Κλειδιά στο KV
// ---------------------------------------------------------------------

export const KLEIDI_SYNDROMITI = (email) => `sub:${email}`;

// Η IP δεν αποθηκεύεται ποτέ όπως είναι: κρατάμε μόνο μια σύνοψή της,
// για να μετράμε προσπάθειες χωρίς να κρατάμε προσωπικό δεδομένο.
export async function kleidiOrioy(kleidi, ip) {
  const sig = await ypografi(kleidi, `ip.${ip || 'agnosti'}`);
  return `rate:${sig.slice(0, 22)}`;
}

// Οι ρυθμίσεις που λείπουν, με ονόματα — ώστε το μήνυμα λάθους να λέει
// τι ακριβώς να φτιάξει κάποιος και να μη χρειάζεται να διαβάσει κώδικα.
export function tiLeipei(env) {
  const leipoun = [];
  if (!env.SYNDROMITES) leipoun.push('SYNDROMITES (KV binding)');
  if (!env.NEWSLETTER_KLEIDI) leipoun.push('NEWSLETTER_KLEIDI (μυστικό)');
  return leipoun;
}
