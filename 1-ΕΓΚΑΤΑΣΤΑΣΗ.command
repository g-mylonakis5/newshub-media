#!/bin/bash
#
#  Εγκατάσταση σε Mac. Διπλό κλικ, μία φορά, στο καινούργιο μηχάνημα.
#
#  ΠΡΟΣΟΧΗ ΣΤΗΝ ΠΡΩΤΗ ΦΟΡΑ: το macOS δεν ανοίγει αρχεία που κατέβηκαν
#  από το internet με απλό διπλό κλικ. Κάνε ΔΕΞΙ ΚΛΙΚ πάνω στο εικονίδιο
#  και διάλεξε «Άνοιγμα» (Open). Θα ρωτήσει μία φορά· πάτα πάλι
#  «Άνοιγμα». Από εκεί και πέρα το διπλό κλικ δουλεύει κανονικά.

set -u

cd "$(dirname "$0")" || exit 1

# Το Finder ξεκινά τα .command με PATH σκελετό. Το Homebrew ζει σε
# /opt/homebrew (Apple Silicon) ή /usr/local (Intel).
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"

echo
echo "  ══════════════════════════════════════════════════════"
echo "   ΕΓΚΑΤΑΣΤΑΣΗ — Newshub"
echo "  ══════════════════════════════════════════════════════"
echo
echo "   Θα κατεβάσω τα εργαλεία του μονταρίσματος."
echo "   Θέλει καλή σύνδεση και γύρω στα 15 λεπτά."
echo
echo "   Θα σου ζητήσει τον κωδικό του Mac σου. Είναι φυσιολογικό —"
echo "   τον ζητάει το ίδιο το σύστημα, όχι εμείς. Γράφοντας δεν"
echo "   φαίνεται τίποτα στην οθόνη· γράψε και πάτα Enter."
echo
read -r -p "   Enter για να ξεκινήσω, ή Ctrl+C για ακύρωση: " _

# ---------------------------------------------------------------------
# Homebrew
# ---------------------------------------------------------------------

if ! command -v brew >/dev/null 2>&1; then
  echo
  echo "── Homebrew ──────────────────────────────────────────"
  echo "   Δεν υπάρχει. Το κατεβάζω."
  echo

  /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)" || {
    echo
    echo "   Το Homebrew δεν εγκαταστάθηκε. Χωρίς αυτό δεν προχωράμε."
    echo "   Δοκίμασε ξανά με καλύτερη σύνδεση."
    echo
    read -r -p "   Enter για κλείσιμο: " _
    exit 1
  }

  # Στα Apple Silicon το brew ΔΕΝ μπαίνει μόνο του στο PATH.
  if [ -x /opt/homebrew/bin/brew ]; then
    eval "$(/opt/homebrew/bin/brew shellenv)"
  fi
else
  echo
  echo "── Homebrew ──────────────────────────────────────────"
  echo "   Υπάρχει ήδη."
fi

# ---------------------------------------------------------------------
# Τα εργαλεία
# ---------------------------------------------------------------------

echo
echo "── ffmpeg, node, python ──────────────────────────────"
echo

brew install ffmpeg node python

echo
echo "── auto-editor, faster-whisper ───────────────────────"
echo

# Τα νεότερα macOS αρνούνται pip έξω από εικονικό περιβάλλον. Το
# --break-system-packages είναι η επίσημη διέξοδος για εργαλεία χρήστη.
PIP="$(command -v pip3 || command -v pip)"
if [ -z "$PIP" ]; then
  echo "   Δεν βρίσκω το pip. Κάτι πήγε στραβά με την Python."
  read -r -p "   Enter για κλείσιμο: " _
  exit 1
fi

"$PIP" install --user --break-system-packages auto-editor faster-whisper \
  || "$PIP" install --user auto-editor faster-whisper

# ---------------------------------------------------------------------
# Ο έλεγχος
# ---------------------------------------------------------------------

echo
echo "  ══════════════════════════════════════════════════════"
echo "   ΕΛΕΓΧΟΣ"
echo "  ══════════════════════════════════════════════════════"
echo

if ! command -v node >/dev/null 2>&1; then
  echo "   Το node δεν βρέθηκε. Η εγκατάσταση δεν ολοκληρώθηκε."
  echo "   Κλείσε αυτό το παράθυρο και ξανατρέξε το εικονίδιο."
  echo
  read -r -p "   Enter για κλείσιμο: " _
  exit 1
fi

node editing/elegxos.js
KODIKOS=$?

echo
if [ $KODIKOS -eq 0 ]; then
  echo "   ΕΤΟΙΜΟ. Τώρα μπορείς να χρησιμοποιήσεις το «2-ΜΟΝΤΑΡΙΣΜΑ»."
else
  echo "   Κάτι λείπει ακόμα. Διάβασε τις γραμμές πιο πάνω."
  echo "   Αν λέει ότι λείπει ένα μόνο εργαλείο, ξανατρέξε το εικονίδιο:"
  echo "   συχνά φταίει μια σύνδεση που κόπηκε στη μέση."
fi

echo
read -r -p "   Enter για κλείσιμο: " _
