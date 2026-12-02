// Η φόρμα εγγραφής, χωρίς αλλαγή σελίδας.
//
// Η φόρμα δουλεύει και ΧΩΡΙΣ αυτό το αρχείο: είναι κανονικό <form
// method="post">, οπότε ο φυλλομετρητής τη στέλνει μόνος του και ο
// αναγνώστης βλέπει την απάντηση του endpoint. Εδώ απλώς του γλιτώνουμε
// τη φόρτωση — μένει εκεί που ήταν και παίρνει την απάντηση από κάτω.
//
// Ο player ΔΕΝ πρέπει να σταματά όταν αλλάζει σελίδα· η υποβολή με fetch
// είναι και γι' αυτό, όχι μόνο για την εμφάνιση.

(function () {
  'use strict';

  var forms = document.querySelectorAll('[data-newsletter] .nl-form');
  if (!forms.length) return;

  Array.prototype.forEach.call(forms, function (form) {
    var note = form.querySelector('[data-nl-note]');
    var button = form.querySelector('.nl-go');
    var input = form.querySelector('.nl-input');
    var busy = false;

    function pes(keimeno, eidos) {
      if (!note) return;
      note.textContent = keimeno;
      note.className = 'nl-note' + (eidos ? ' nl-note--' + eidos : '');
    }

    form.addEventListener('submit', function (e) {
      // Χωρίς fetch δεν κάνουμε τίποτα: αφήνουμε τη φόρμα να φύγει μόνη
      // της, όπως θα γινόταν αν αυτό το αρχείο δεν είχε φορτώσει.
      if (!window.fetch) return;

      e.preventDefault();
      if (busy) return;

      // Ο έλεγχος του ίδιου του φυλλομετρητή πρώτα — δωρεάν και άμεσος.
      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }

      busy = true;
      if (button) {
        button.disabled = true;
        button.dataset.prin = button.textContent;
        button.textContent = 'Στέλνω…';
      }
      pes('');

      fetch(form.action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          email: input ? input.value : '',
          website: (form.querySelector('[name="website"]') || {}).value || '',
        }),
      }).then(function (res) {
        // Μπορεί να γυρίσει HTML σε σφάλμα υποδομής — το JSON.parse θα
        // έσκαγε και ο αναγνώστης δεν θα έβλεπε τίποτα.
        return res.json().catch(function () { return {}; })
          .then(function (data) { return { ok: res.ok, data: data }; });
      }).then(function (r) {
        if (r.ok) {
          pes(r.data.minima || 'Έφυγε. Κοίτα το email σου.', 'ok');
          if (!r.data.idi && input) input.value = '';
          return;
        }
        pes(r.data.error || 'Κάτι πήγε στραβά. Ξαναδοκίμασε σε λίγο.', 'bad');
      }).catch(function () {
        pes('Δεν υπάρχει σύνδεση. Ξαναδοκίμασε σε λίγο.', 'bad');
      }).then(function () {
        busy = false;
        if (button) {
          button.disabled = false;
          button.textContent = button.dataset.prin || 'Εγγραφή';
        }
      });
    });
  });
})();
