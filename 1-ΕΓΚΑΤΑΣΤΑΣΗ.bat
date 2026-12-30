@echo off
chcp 65001 >nul
setlocal

rem  Εγκατάσταση, μία φορά. Διπλό κλικ και περίμενε.
rem
rem  Γράφτηκε για ανθρώπους που δεν ανοίγουν ποτέ γραμμή εντολών: κάθε
rem  βήμα λέει τι κάνει, και στο τέλος λέει καθαρά αν όλα μπήκαν ή τι
rem  λείπει. Καμία ερώτηση στη μέση.

title Newshub — Εγκατάσταση

rem Το winget θέλει δικαιώματα διαχειριστή. Αν δεν τα έχουμε, ζητάμε
rem να ξανανοίξει το ίδιο αρχείο ανεβασμένο, και φεύγουμε.
net session >nul 2>&1
if errorlevel 1 (
  echo.
  echo  Χρειάζομαι δικαιώματα διαχειριστή. Θα σου βγάλει παράθυρο — πάτα Ναι.
  echo.
  powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
  exit /b
)

cd /d "%~dp0"

echo.
echo  ══════════════════════════════════════════════════════
echo   ΕΓΚΑΤΑΣΤΑΣΗ — γίνεται μία φορά
echo  ══════════════════════════════════════════════════════
echo.
echo   Θα κατέβουν τα εργαλεία. Θέλει 10 με 20 λεπτά, ανάλογα
echo   με τη γραμμή σου. Μην κλείσεις το παράθυρο.
echo.

echo  [1/5] Node.js
winget install --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements --silent >nul 2>&1

echo  [2/5] Python
winget install --id Python.Python.3.11 --accept-source-agreements --accept-package-agreements --silent >nul 2>&1

echo  [3/5] ffmpeg
winget install --id Gyan.FFmpeg --accept-source-agreements --accept-package-agreements --silent >nul 2>&1

rem Τα winget βάζουν τα εκτελέσιμα σε φακέλους που ΔΕΝ είναι στο PATH
rem αυτού του παραθύρου. Το ξαναδιαβάζουμε από το μητρώο, αλλιώς τα
rem επόμενα βήματα δεν βρίσκουν ό,τι μόλις μπήκε.
for /f "tokens=2,*" %%a in ('reg query "HKLM\SYSTEM\CurrentControlSet\Control\Session Manager\Environment" /v Path 2^>nul ^| find "REG_"') do set "SYSPATH=%%b"
for /f "tokens=2,*" %%a in ('reg query "HKCU\Environment" /v Path 2^>nul ^| find "REG_"') do set "USRPATH=%%b"
set "PATH=%SYSPATH%;%USRPATH%"

echo  [4/5] Τα εργαλεία της Python
python -m pip install --quiet --upgrade pip >nul 2>&1
python -m pip install --quiet auto-editor faster-whisper >nul 2>&1

echo  [5/5] Οι βιβλιοθήκες του έργου
call npm install --silent >nul 2>&1

echo.
echo  ══════════════════════════════════════════════════════
echo   ΕΛΕΓΧΟΣ
echo  ══════════════════════════════════════════════════════
echo.

rem Το Node πρώτα και χωριστά: χωρίς αυτό δεν τρέχει ο έλεγχος.
node --version >nul 2>&1
if errorlevel 1 (
  echo    ΛΕΙΠΕΙ   Node.js
  echo.
  echo  Χωρίς το Node δεν μπορώ να ελέγξω τα υπόλοιπα.
  echo  Δοκίμασε ξανά διπλό κλικ.
  echo.
  pause
  exit /b 1
)
echo    εντάξει  Node.js

rem Τα υπόλοιπα τα βρίσκει το ergaleia.js, που ξέρει και τους φακέλους
rem όπου κρύβουν τα εκτελέσιμα το pip και το winget. Ένα σκέτο
rem «auto-editor --version» από εδώ λέει ψέματα ότι λείπει.
node editing\elegxos.js
if errorlevel 1 (
  echo.
  echo  Δοκίμασε ξανά διπλό κλικ. Αν επιμένει, στείλε αυτή την
  echo  οθόνη σε όποιον στήνει το μηχάνημα.
) else (
  echo.
  echo  Από δω και πέρα: σύρε ένα επεισόδιο πάνω στο
  echo  «2-ΜΟΝΤΑΡΙΣΜΑ».
  echo.
  echo  ΠΡΟΣΟΧΗ: την πρώτη φορά που θα το τρέξεις, θα κατέβουν
  echo  άλλα 4,4 GB — τα μοντέλα που γράφουν τον λόγο σε κείμενο.
  echo  Μία φορά, και μένουν.
)

echo.
pause
exit /b