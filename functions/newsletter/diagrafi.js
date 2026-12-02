// /newsletter/diagrafi?t=… — διαγραφή με ένα κλικ.
//
// Δέχεται και GET και POST, και αυτό δεν είναι προαιρετικό:
//   GET  — ο άνθρωπος πατάει τον σύνδεσμο μέσα στο email
//   POST — το κάνει μόνο του το Gmail/Yahoo, από το κουμπί «Unsubscribe»
//          δίπλα στον αποστολέα (κεφαλίδα List-Unsubscribe-Post).
//
// Από το 2024 Gmail και Yahoo απαιτούν τη διαγραφή ενός κλικ για όποιον
// στέλνει μαζικά. Χωρίς αυτήν, τα μηνύματα καταλήγουν στα ανεπιθύμητα.
//
// ΔΕΝ ρωτάμε «είσαι σίγουρος;». Το ζητούμενο είναι να φύγει αμέσως όποιος
// θέλει να φύγει — μια δύσκολη διαγραφή γίνεται καταγγελία για spam, και
// οι καταγγελίες κόβουν τον αποστολέα για όλους.

import { selida, json, lysekouponi, KLEIDI_SYNDROMITI, tiLeipei } from './_koina.js';

async function svise(env, t) {
  if (tiLeipei(env).length) return { status: 503, error: 'Δεν είναι στημένο' };

  const anoigma = await lysekouponi(env.NEWSLETTER_KLEIDI, 'd', t);
  if (!anoigma) return { status: 400, error: 'Ο σύνδεσμος δεν ισχύει' };

  // Χωρίς έλεγχο ημερομηνίας — ο σύνδεσμος διαγραφής δεν λήγει ποτέ.
  await env.SYNDROMITES.delete(KLEIDI_SYNDROMITI(anoigma.email));
  return { status: 200, email: anoigma.email };
}

export async function onRequestGet(context) {
  const t = new URL(context.request.url).searchParams.get('t');
  const r = await svise(context.env, t);

  if (r.error) {
    return selida(r.status, 'Δεν έγινε η διαγραφή',
      r.status === 400
        ? 'Ο σύνδεσμος δεν ισχύει ή κόπηκε στη μέση. Απάντησε σε κάποιο '
          + 'από τα email μας και θα σε βγάλουμε με το χέρι.'
        : 'Κάτι δεν δουλεύει αυτή τη στιγμή. Δοκίμασε αργότερα.');
  }

  return selida(200, 'Διαγράφηκες',
    'Δεν θα λάβεις άλλο newsletter. Καμία σκληρή αίσθηση — αν αλλάξεις '
    + 'γνώμη, η φόρμα είναι πάντα στο site.');
}

// Το αυτόματο κουμπί του Gmail. Περιμένει απλώς 200, δεν διαβάζει σελίδα.
export async function onRequestPost(context) {
  const url = new URL(context.request.url);
  let t = url.searchParams.get('t');

  // Κάποιοι πελάτες στέλνουν το κουπόνι στο σώμα αντί στη διαδρομή.
  if (!t) {
    try {
      const form = await context.request.formData();
      t = form.get('t');
    } catch (err) { /* δεν ήταν φόρμα — μένει κενό */ }
  }

  const r = await svise(context.env, t);
  return r.error ? json(r.status, { error: r.error }) : json(200, { ok: true });
}
