// POST /newsletter/engrafi — ο αναγνώστης δίνει το email του.
//
// ΔΕΝ γίνεται συνδρομητής εδώ. Παίρνει έναν σύνδεσμο στο email του και
// γίνεται συνδρομητής μόνο όταν τον πατήσει (διπλή επιβεβαίωση). Το
// απαιτεί ο GDPR, και χωρίς αυτό ο καθένας θα μπορούσε να γράψει τον
// διπλανό του. Το ίδιο το ζητούν Gmail και Yahoo για να μας εμπιστευτούν.
//
// Μέχρι την επιβεβαίωση ΔΕΝ γράφουμε τίποτα στο KV — το κουπόνι κουβαλά
// μόνο του το email και την ώρα. Αλλιώς ένα bot θα έκαιγε το δωρεάν όριο
// των 1.000 εγγραφών την ημέρα μέσα σε λίγα λεπτά.

import {
  json, kathariseEmail, fkouponi, kleidiOrioy,
  KLEIDI_SYNDROMITI, ORIO_ANA_IP, PARATHYRO_ORIOY, tiLeipei, esc,
} from './_koina.js';
import { steile, mailEtoimo } from './_mail.js';

export async function onRequest(context) {
  const { request, env } = context;

  if (request.method !== 'POST') {
    return json(405, { error: 'Μόνο POST' });
  }

  const leipoun = tiLeipei(env);
  if (leipoun.length) {
    return json(503, { error: `Το newsletter δεν είναι στημένο — λείπουν: ${leipoun.join(', ')}` });
  }
  if (!mailEtoimo(env)) {
    return json(503, { error: 'Η αποστολή δεν είναι στημένη ακόμα. Δοκίμασε σε λίγες μέρες.' });
  }

  let soma;
  try {
    const typos = request.headers.get('content-type') || '';
    soma = typos.includes('application/json')
      ? await request.json()
      : Object.fromEntries(await request.formData());
  } catch (err) {
    return json(400, { error: 'Δεν διαβάστηκε η φόρμα.' });
  }

  // Η παγίδα: κρυφό πεδίο που ο άνθρωπος δεν βλέπει και δεν συμπληρώνει.
  // Τα bots γεμίζουν ό,τι βρουν. Απαντάμε «εντάξει» χωρίς να κάνουμε
  // τίποτα — αν πούμε «σε έπιασα», θα ξαναγράψουν το bot.
  if (String(soma.website || '').trim()) {
    return json(200, { ok: true });
  }

  const email = kathariseEmail(soma.email);
  if (!email) {
    return json(400, { error: 'Αυτό δεν μοιάζει με διεύθυνση email.' });
  }

  // Όριο ανά IP. Μετράμε ΜΟΝΟ όταν η διεύθυνση είναι σωστή, ώστε μια
  // τυπογραφική διόρθωση να μην καίει προσπάθειες.
  const ip = request.headers.get('CF-Connecting-IP') || '';
  const kleidiIp = await kleidiOrioy(env.NEWSLETTER_KLEIDI, ip);
  const poses = Number(await env.SYNDROMITES.get(kleidiIp)) || 0;

  if (poses >= ORIO_ANA_IP) {
    return json(429, { error: 'Πολλές προσπάθειες. Ξαναδοκίμασε σε λίγη ώρα.' });
  }

  // Ήδη γραμμένος; Το λέμε — δεν ξαναστέλνουμε email επιβεβαίωσης, θα
  // ήταν τρόπος να ενοχλεί κανείς τον διπλανό του πατώντας συνέχεια.
  const yparxei = await env.SYNDROMITES.get(KLEIDI_SYNDROMITI(email));
  if (yparxei) {
    return json(200, { ok: true, idi: true, minima: 'Είσαι ήδη γραμμένος. Καλή ανάγνωση.' });
  }

  await env.SYNDROMITES.put(kleidiIp, String(poses + 1), { expirationTtl: PARATHYRO_ORIOY });

  const kouponi = await fkouponi(env.NEWSLETTER_KLEIDI, 'e', email);
  const vasi = new URL(request.url).origin;
  const syndesmos = `${vasi}/newsletter/epiveveosi?t=${encodeURIComponent(kouponi)}`;

  const apotelesma = await steile(env, {
    pros: email,
    thema: 'Επιβεβαίωσε την εγγραφή σου στο Newshub Media',
    keimeno: 'Πάτησε τον σύνδεσμο για να ολοκληρωθεί η εγγραφή σου:\n\n'
      + syndesmos
      + '\n\nΟ σύνδεσμος ισχύει για δύο μέρες.\n'
      + 'Αν δεν ζήτησες εσύ την εγγραφή, αγνόησε αυτό το μήνυμα — δεν θα γραφτείς.',
    html: emailEpiveveosis(syndesmos, vasi),
  });

  if (!apotelesma.ok) {
    // Δεν λέμε «εντάξει» όταν δεν έφυγε τίποτα: ο αναγνώστης θα περίμενε
    // email που δεν θα ερχόταν.
    console.error(`Newsletter: δεν στάλθηκε επιβεβαίωση — ${apotelesma.error}`);
    return json(502, {
      error: apotelesma.orio
        ? 'Δεν μπορούμε να στείλουμε άλλα email σήμερα. Ξαναδοκίμασε αύριο.'
        : 'Κάτι πήγε στραβά με την αποστολή. Ξαναδοκίμασε σε λίγο.',
    });
  }

  return json(200, {
    ok: true,
    minima: 'Έφυγε. Άνοιξε το email σου και πάτησε τον σύνδεσμο επιβεβαίωσης.',
  });
}

function emailEpiveveosis(syndesmos, vasi) {
  // Πίνακες και ενσωματωμένα στυλ: οι εφαρμογές email δεν υποστηρίζουν
  // flexbox ούτε <style> στην κεφαλίδα με βεβαιότητα.
  return `<!doctype html>
<html lang="el"><body style="margin:0;padding:0;background:#0A1322;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0A1322;padding:32px 16px;">
  <tr><td align="center">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;">
      <tr><td style="padding-bottom:24px;">
        <img src="${esc(vasi)}/shows/logo-full-dark.png"
             alt="Newshub Media" width="200" height="67"
             style="display:block;border:0;width:200px;height:auto;">
      </td></tr>
      <tr><td style="font:400 20px/1.4 Georgia,serif;color:#EDF1F6;padding-bottom:16px;">
        Ένα κλικ ακόμα
      </td></tr>
      <tr><td style="font:400 15px/1.6 Arial,sans-serif;color:#8A95A6;padding-bottom:24px;">
        Πάτησε το κουμπί για να ολοκληρωθεί η εγγραφή σου στο newsletter
        του Newshub Media. Ο σύνδεσμος ισχύει για δύο μέρες.
      </td></tr>
      <tr><td style="padding-bottom:24px;">
        <a href="${esc(syndesmos)}"
           style="display:inline-block;background:#D9A441;color:#0A1322;
                  font:700 15px/1 Arial,sans-serif;text-decoration:none;
                  padding:14px 24px;border-radius:4px;">Επιβεβαιώνω</a>
      </td></tr>
      <tr><td style="font:400 13px/1.6 Arial,sans-serif;color:#6E7889;border-top:1px solid #1D2D44;padding-top:16px;">
        Αν δεν ζήτησες εσύ την εγγραφή, αγνόησε αυτό το μήνυμα — δεν θα
        γραφτείς και δεν θα ξαναλάβεις τίποτα.
      </td></tr>
    </table>
  </td></tr>
</table>
</body></html>`;
}
