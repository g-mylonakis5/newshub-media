#!/bin/bash
#
#  Μοντάρισμα επεισοδίου σε Mac. Διπλό κλικ και σου ζητάει το αρχείο.
#
#  ΓΙΑΤΙ ΔΕΝ ΣΕΡΝΕΙΣ ΤΟ ΑΡΧΕΙΟ ΠΑΝΩ ΣΤΟ ΕΙΚΟΝΙΔΙΟ, όπως στα Windows:
#  το Finder δεν δέχεται σύρσιμο πάνω σε script. Σέρνεις όμως το αρχείο
#  ΜΕΣΑ ΣΤΟ ΠΑΡΑΘΥΡΟ που θα ανοίξει, κι αυτό γράφει μόνο του τη
#  διαδρομή. Το ίδιο αποτέλεσμα, ένα βήμα παραπάνω.

set -u

cd "$(dirname "$0")" || exit 1

export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"

echo
echo "  ══════════════════════════════════════════════════════"
echo "   ΜΟΝΤΑΡΙΣΜΑ — Newshub"
echo "  ══════════════════════════════════════════════════════"
echo
echo "   Σύρε το αρχείο του επεισοδίου ΜΕΣΑ σε αυτό το παράθυρο"
echo "   και πάτα Enter."
echo
read -r -p "   Αρχείο: " EISODOS

# Το σύρσιμο στο Terminal αφήνει εισαγωγικά ή ανάποδες καθέτους στα
# κενά, και συχνά ένα κενό στο τέλος. Τα καθαρίζουμε όλα.
EISODOS="${EISODOS%\"}"
EISODOS="${EISODOS#\"}"
EISODOS="${EISODOS%\'}"
EISODOS="${EISODOS#\'}"
EISODOS="$(printf '%s' "$EISODOS" | sed -e 's/\\ / /g' -e 's/[[:space:]]*$//')"

if [ -z "$EISODOS" ]; then
  echo
  echo "   Δεν έδωσες αρχείο. Κλείνω."
  echo
  read -r -p "   Enter για κλείσιμο: " _
  exit 1
fi

if [ ! -f "$EISODOS" ]; then
  echo
  echo "   Δεν βρίσκω το αρχείο:"
  echo "     $EISODOS"
  echo
  echo "   Σύρε το ξανά μέσα στο παράθυρο, μην το γράψεις στο χέρι."
  echo
  read -r -p "   Enter για κλείσιμο: " _
  exit 1
fi

if ! command -v node >/dev/null 2>&1; then
  echo
  echo "   Λείπουν τα εργαλεία. Τρέξε πρώτα το «1-ΕΓΚΑΤΑΣΤΑΣΗ»."
  echo
  read -r -p "   Enter για κλείσιμο: " _
  exit 1
fi

echo
echo "   Ξεκινάω. Για επεισόδιο 1,5 ώρας υπολόγισε 3 με 4 ώρες."
echo "   Μπορείς να κλειδώσεις την οθόνη, αλλά ΜΗΝ κλείσεις τον Mac"
echo "   και μην κλείσεις αυτό το παράθυρο."
echo

node editing/alysida-a.js "$EISODOS" || {
  echo
  echo "  ══════════════════════════════════════════════════════"
  echo "   ΚΑΤΙ ΠΗΓΕ ΣΤΡΑΒΑ"
  echo "  ══════════════════════════════════════════════════════"
  echo
  echo "   Διάβασε τις γραμμές πιο πάνω."
  echo
  echo "   Αν λέει «memory»: κλείσε τον browser και ξανατρέξε."
  echo "   Δεν χάθηκε τίποτα — συνεχίζει από εκεί που σταμάτησε."
  echo
  read -r -p "   Enter για κλείσιμο: " _
  exit 1
}

# Ο φάκελος εργασίας φτιάχνεται δίπλα στο αρχείο, με «-ergasia».
FAKELOS="$(dirname "$EISODOS")"
ONOMA="$(basename "$EISODOS")"
ERGASIA="$FAKELOS/${ONOMA%.*}-ergasia"

if [ ! -f "$ERGASIA/3-lexeis.json" ]; then
  echo "   Κάτι πήγε στραβά: δεν βρίσκω το κείμενο του επεισοδίου."
  read -r -p "   Enter για κλείσιμο: " _
  exit 1
fi

# Ο κωδικός 2 σημαίνει «δεν βρέθηκε απόσπασμα» — όχι βλάβη.
ADEIO=""
node editing/b1-apospasmata.js "$ERGASIA/3-lexeis.json"
KODIKOS=$?
if [ $KODIKOS -eq 2 ]; then
  ADEIO="1"
elif [ $KODIKOS -ne 0 ]; then
  read -r -p "   Enter για κλείσιμο: " _
  exit 1
fi

# Η διαδρομή μένει γραμμένη, ώστε το «3-REELS» να ξέρει πού να ψάξει.
printf '%s\n' "$ERGASIA" > editing/.teleftaio

echo
echo "  ══════════════════════════════════════════════════════"
echo "   ΕΤΟΙΜΟ"
echo "  ══════════════════════════════════════════════════════"
echo
echo "   Ο καθαρός ήχος, για το podcast:"
echo "     $ERGASIA/5-teliko.mp3"
echo

if [ -f "$ERGASIA/6-teliko.mp4" ]; then
  echo "   Το βίντεο, για το YouTube:"
  echo "     $ERGASIA/6-teliko.mp4"
  echo
fi

if [ -n "$ADEIO" ]; then
  echo "   ΔΕΝ ΒΡΕΘΗΚΕ ΑΠΟΣΠΑΣΜΑ ΓΙΑ REEL."
  echo
  echo "   Δεν είναι βλάβη. Αν το αρχείο ήταν μικρό δοκιμαστικό, είναι"
  echo "   αναμενόμενο: η μηχανή αφήνει έξω το πρώτο και το τελευταίο"
  echo "   λεπτό, όπου είναι πάντα η εισαγωγή και το κλείσιμο."
  echo
  echo "   Δοκίμασε με ολόκληρο επεισόδιο. Η σελίδα το εξηγεί κι αυτή."
else
  echo "   Ανοίγω τη σελίδα επιλογής. Εκεί:"
  echo "     1. Διάβασε τα αποσπάσματα"
  echo "     2. Πάτα «Άκου» σε όποιο αμφιβάλλεις"
  echo "     3. Τσέκαρε 2 με 3 που αξίζουν"
  echo "     4. Θυμήσου τους αριθμούς τους"
  echo
  echo "   Μετά κάνε διπλό κλικ στο «3-REELS»."
fi

echo
[ -f "$ERGASIA/b1-epilogi.html" ] && open "$ERGASIA/b1-epilogi.html"
open "$ERGASIA"

read -r -p "   Enter για κλείσιμο: " _
