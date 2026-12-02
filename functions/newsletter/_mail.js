// Η αποστολή ενός μηνύματος, μέσω Brevo.
//
// Μόνο για τα υπηρεσιακά email — επιβεβαίωση και καλωσόρισμα. Το ίδιο το
// newsletter ΔΕΝ φεύγει από εδώ: φεύγει από το GitHub Actions, που έχει
// χρόνο και δεν μετράει στα 30 δευτερόλεπτα μιας Function.
//
// Ρυθμίσεις (Cloudflare Pages → Settings → Variables and Secrets):
//   BREVO_KLEIDI    — το API key του Brevo (μυστικό)
//   NEWSLETTER_FROM — η διεύθυνση αποστολής, π.χ. newsletter@newshubmedia.gr
//
// Όσο λείπουν, στέλνουμε τίποτα και το λέμε καθαρά. Δεν προσποιούμαστε
// επιτυχία: ο αναγνώστης θα περίμενε email που δεν θα ερχόταν ποτέ.

const BREVO = 'https://api.brevo.com/v3/smtp/email';

export function mailEtoimo(env) {
  return Boolean(env.BREVO_KLEIDI && env.NEWSLETTER_FROM);
}

export async function steile(env, { pros, thema, html, keimeno, listUnsub }) {
  if (!mailEtoimo(env)) {
    return { ok: false, error: 'Η αποστολή δεν είναι στημένη (BREVO_KLEIDI, NEWSLETTER_FROM).' };
  }

  const headers = {};

  // Το Gmail και το Yahoo απαιτούν διαγραφή με ένα κλικ από το 2024.
  // Χωρίς αυτές τις δύο κεφαλίδες τα μηνύματα κινδυνεύουν να μπλοκαριστούν.
  if (listUnsub) {
    headers['List-Unsubscribe'] = `<${listUnsub}>`;
    headers['List-Unsubscribe-Post'] = 'List-Unsubscribe=One-Click';
  }

  let res;
  try {
    res = await fetch(BREVO, {
      method: 'POST',
      headers: {
        'api-key': env.BREVO_KLEIDI,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        sender: { name: env.NEWSLETTER_ONOMA || 'Newshub Media', email: env.NEWSLETTER_FROM },
        to: [{ email: pros }],
        subject: thema,
        htmlContent: html,
        textContent: keimeno,
        ...(Object.keys(headers).length ? { headers } : {}),
      }),
    });
  } catch (err) {
    return { ok: false, error: `Δεν απάντησε ο πάροχος: ${err.message}` };
  }

  if (res.ok) return { ok: true };

  // Το 429 είναι το όριο των 300 την ημέρα. Αξίζει δικό του μήνυμα:
  // είναι το πρώτο που θα χτυπήσει όταν μεγαλώσει η λίστα.
  if (res.status === 429) {
    return { ok: false, error: 'Το ημερήσιο όριο αποστολής εξαντλήθηκε.', orio: true };
  }

  const detail = (await res.text()).slice(0, 200);
  return { ok: false, error: `Ο πάροχος απάντησε ${res.status}: ${detail}` };
}
