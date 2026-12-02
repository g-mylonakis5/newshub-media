// GET /newsletter/epiveveosi?t=… — εδώ γεννιέται ο συνδρομητής.
//
// Είναι το ΜΟΝΟ σημείο που γράφει συνδρομητή στο KV. Μέχρι να πατηθεί
// αυτός ο σύνδεσμος, η εγγραφή δεν υπάρχει πουθενά.

import {
  selida, lysekouponi, fkouponi, KLEIDI_SYNDROMITI, ZOI_EPIVEVEOSIS, tiLeipei, esc,
} from './_koina.js';

export async function onRequestGet(context) {
  const { request, env } = context;

  if (tiLeipei(env).length) {
    return selida(503, 'Κάτι δεν δουλεύει',
      'Το newsletter δεν είναι στημένο αυτή τη στιγμή. Δοκίμασε αργότερα.');
  }

  const t = new URL(request.url).searchParams.get('t');
  const anoigma = await lysekouponi(env.NEWSLETTER_KLEIDI, 'e', t);

  if (!anoigma) {
    return selida(400, 'Ο σύνδεσμος δεν ισχύει',
      'Μπορεί να κόπηκε στη μέση από την εφαρμογή email. Δοκίμασε να τον '
      + 'αντιγράψεις ολόκληρο, ή γράψου ξανά από το site.');
  }

  if (Date.now() - anoigma.pote > ZOI_EPIVEVEOSIS) {
    return selida(410, 'Ο σύνδεσμος έληξε',
      'Ίσχυε για δύο μέρες. Γράψου ξανά και θα σου στείλουμε καινούργιο.');
  }

  const kleidi = KLEIDI_SYNDROMITI(anoigma.email);

  // Ήδη επιβεβαιωμένος; Δεύτερο κλικ στον ίδιο σύνδεσμο — κάτι απόλυτα
  // φυσιολογικό. Δεν ξαναγράφουμε, για να μη χαθεί η αρχική ημερομηνία
  // συγκατάθεσης, που είναι και η απόδειξη ότι μας την έδωσε.
  const yparxei = await env.SYNDROMITES.get(kleidi);
  if (yparxei) {
    return selida(200, 'Είσαι ήδη μέσα',
      'Η εγγραφή σου ίσχυε ήδη. Δεν χρειάζεται να κάνεις τίποτα άλλο.');
  }

  await env.SYNDROMITES.put(kleidi, JSON.stringify({
    email: anoigma.email,
    // Η ώρα που ζητήθηκε και η ώρα που επιβεβαιώθηκε. Μαζί είναι η
    // απόδειξη συγκατάθεσης που ζητά ο GDPR αν μας ρωτήσουν ποτέ.
    zitithike: new Date(anoigma.pote).toISOString(),
    epivevaiothike: new Date().toISOString(),
  }));

  // Ο σύνδεσμος διαγραφής δεν λήγει ποτέ: ζει μέσα σε κάθε email που θα
  // του στείλουμε από δω και πέρα.
  const diagrafi = await fkouponi(env.NEWSLETTER_KLEIDI, 'd', anoigma.email, 0);
  const url = `${new URL(request.url).origin}/newsletter/diagrafi?t=${encodeURIComponent(diagrafi)}`;

  return selida(200, 'Γράφτηκες',
    'Δύο με τρεις φορές την εβδομάδα θα έχεις στο email σου τα καλύτερα '
    + 'από το Newshub Media: τις ειδήσεις της Κρήτης Τρίτη και Πέμπτη, τα '
    + 'επεισόδια και τα βίντεο κάθε Παρασκευή.',
    `<p style="font-size:0.85rem;color:#6E7889;margin:-0.75rem 0 1.5rem;">`
    + `Αν αλλάξεις γνώμη, <a href="${esc(url)}">διαγράψου εδώ</a>.</p>`);
}
