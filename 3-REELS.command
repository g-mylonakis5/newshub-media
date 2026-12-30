#!/bin/bash
#
#  Reels σε Mac. Διπλό κλικ, αφού έχεις διαλέξει στη σελίδα επιλογής.
#
#  Ρωτάει μόνο τους αριθμούς. Τον φάκελο τον θυμάται από το
#  «2-ΜΟΝΤΑΡΙΣΜΑ» — ο άνθρωπος δεν γράφει διαδρομές ποτέ.

set -u

cd "$(dirname "$0")" || exit 1

export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"

ERGASIA=""
[ -f editing/.teleftaio ] && ERGASIA="$(cat editing/.teleftaio)"

if [ -z "$ERGASIA" ]; then
  echo
  echo "   Δεν ξέρω σε ποιο επεισόδιο. Τρέξε πρώτα το «2-ΜΟΝΤΑΡΙΣΜΑ»."
  echo
  read -r -p "   Enter για κλείσιμο: " _
  exit 1
fi

if [ ! -f "$ERGASIA/b1-ypopsifia.json" ]; then
  echo
  echo "   Δεν βρίσκω τα υποψήφια αποσπάσματα σε:"
  echo "     $ERGASIA"
  echo
  echo "   Τρέξε πρώτα το «2-ΜΟΝΤΑΡΙΣΜΑ»."
  echo
  read -r -p "   Enter για κλείσιμο: " _
  exit 1
fi

# Το όνομα του επεισοδίου, ΚΕΦΑΛΑΙΑ, για να μην προσπεραστεί.
#
# ΓΙΑΤΙ node ΚΑΙ ΟΧΙ tr: το «tr '[:lower:]' '[:upper:]'» δουλεύει ανά
# byte, οπότε στα ελληνικά βγάζει σκουπίδια. Ο node έχει πραγματικό
# Unicode, και είναι ήδη εγκατεστημένος — τον τρέχουμε έτσι κι αλλιώς
# δύο γραμμές πιο κάτω.
ONOMA="$(basename "$ERGASIA")"
ONOMA="${ONOMA%-ergasia}"
KEFALAIA="$(node -e 'process.stdout.write(process.argv[1].toLocaleUpperCase("el-GR"))' "$ONOMA" 2>/dev/null)"
[ -z "$KEFALAIA" ] && KEFALAIA="$ONOMA"

echo
echo "  ══════════════════════════════════════════════════════"
echo "   REELS"
echo "  ══════════════════════════════════════════════════════"
echo
echo "   ΕΠΕΙΣΟΔΙΟ:  $KEFALAIA"
echo
echo "   Αν δεν είναι αυτό, κλείσε το παράθυρο και ξανατρέξε"
echo "   πρώτα το «2-ΜΟΝΤΑΡΙΣΜΑ» στο σωστό επεισόδιο."
echo
echo "   φάκελος: $ERGASIA"
echo
echo "   Γράψε τους αριθμούς που τσέκαρες στη σελίδα επιλογής,"
echo "   χωρισμένους με κόμμα. Παράδειγμα:  1,4,7"
echo

read -r -p "   Αριθμοί: " ARITHMOI

if [ -z "$ARITHMOI" ]; then
  echo
  echo "   Δεν έγραψες τίποτα. Κλείνω."
  echo
  read -r -p "   Enter για κλείσιμο: " _
  exit 1
fi

echo
echo "   Υπολόγισε 2 με 3 λεπτά για κάθε απόσπασμα."
echo

node editing/b2-reels.js "$ERGASIA" --dialexe "$ARITHMOI" || {
  echo
  echo "  ══════════════════════════════════════════════════════"
  echo "   ΚΑΤΙ ΠΗΓΕ ΣΤΡΑΒΑ"
  echo "  ══════════════════════════════════════════════════════"
  echo
  echo "   Αν λέει «ΔΕΝ ΦΤΑΝΕΙ Η ΜΝΗΜΗ»: κλείσε τον browser και"
  echo "   ξαναπάτα διπλό κλικ εδώ."
  echo
  echo "   Αν λέει ότι οι αριθμοί δεν στέκουν: κοίτα ξανά τη σελίδα"
  echo "   επιλογής και γράψε αυτούς που υπάρχουν."
  echo
  read -r -p "   Enter για κλείσιμο: " _
  exit 1
}

echo
echo "  ══════════════════════════════════════════════════════"
echo "   ΕΤΟΙΜΑ"
echo "  ══════════════════════════════════════════════════════"
echo
echo "   ΔΕΣ ΚΑΘΕ ΒΙΝΤΕΟ ΠΡΙΝ ΤΟ ΑΝΕΒΑΣΕΙΣ."
echo
echo "   Οι υπότιτλοι γράφονται από μηχανή και έχουν λάθη — γύρω"
echo "   στα 5 στις 72 λέξεις. Διάβασέ τους ως το τέλος. Αν δεις"
echo "   λάθος, ΜΗΝ το ανεβάσεις."
echo

open "$ERGASIA/reels"

read -r -p "   Enter για κλείσιμο: " _
