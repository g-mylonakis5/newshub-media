// GET /newsletter/lista?kleidi=… — η λίστα συνδρομητών, για την αποστολή.
//
// Το GitHub Actions δεν βλέπει το KV: το binding SYNDROMITES υπάρχει μόνο
// μέσα στο Cloudflare. Οπότε ζητάει τη λίστα από εδώ, με το μυστικό
// κλειδί — το ίδιο μοτίβο με τη ζωντανή ροή (roi-se-kv.js).
//
// ΤΟ ΜΟΝΟ endpoint που επιστρέφει διευθύνσεις. Ό,τι κι αν αλλάξει
// παρακάτω, αυτό δεν πρέπει ΠΟΤΕ να απαντήσει χωρίς σωστό κλειδί.

import { json, tiLeipei } from './_koina.js';

// Πόσα κλειδιά ανά σελίδα. Το KV δίνει το πολύ 1.000 τη φορά.
const ANA_SELIDA = 1000;

export async function onRequestGet(context) {
  const { request, env } = context;

  const leipoun = tiLeipei(env);
  if (leipoun.length) {
    return json(503, { error: `Λείπουν: ${leipoun.join(', ')}` });
  }

  const dothike = new URL(request.url).searchParams.get('kleidi') || '';

  // Σύγκριση σταθερού χρόνου, όπως και στα κουπόνια: εδώ προστατεύουμε
  // ολόκληρη τη λίστα διευθύνσεων.
  if (!idies(dothike, env.NEWSLETTER_KLEIDI)) {
    return json(403, { error: 'Λάθος κλειδί' });
  }

  const syndromites = [];
  let cursor;

  do {
    const page = await env.SYNDROMITES.list({ prefix: 'sub:', limit: ANA_SELIDA, cursor });

    for (const key of page.keys) {
      const raw = await env.SYNDROMITES.get(key.name);
      if (!raw) continue;
      try {
        syndromites.push(JSON.parse(raw));
      } catch (err) {
        // Μια χαλασμένη εγγραφή δεν σταματά την αποστολή σε όλους τους
        // άλλους. Την αναφέρουμε και προχωράμε.
        console.error(`Newsletter: δεν διαβάστηκε το ${key.name}`);
      }
    }

    cursor = page.list_complete ? null : page.cursor;
  } while (cursor);

  return json(200, { posoi: syndromites.length, syndromites });
}

function idies(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
