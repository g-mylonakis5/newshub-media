@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion

rem  Διπλό κλικ, αφού έχεις διαλέξει στη σελίδα επιλογής.
rem
rem  Ρωτάει μόνο τους αριθμούς. Τον φάκελο τον θυμάται από το
rem  «2-ΜΟΝΤΑΡΙΣΜΑ» — ο άνθρωπος δεν γράφει διαδρομές ποτέ.

title Newshub — Reels

cd /d "%~dp0"

set "ERGASIA="
if exist "editing\.teleftaio" set /p ERGASIA=<"editing\.teleftaio"

rem Αν σου έσυραν φάκελο πάνω στο εικονίδιο, αυτός προηγείται.
if not "%~1"=="" set "ERGASIA=%~1"

if "%ERGASIA%"=="" (
  echo.
  echo  Δεν ξέρω σε ποιο επεισόδιο. Τρέξε πρώτα το «2-ΜΟΝΤΑΡΙΣΜΑ»,
  echo  ή σύρε τον φάκελο εργασίας πάνω σε αυτό το εικονίδιο.
  echo.
  pause
  exit /b 1
)

if not exist "%ERGASIA%\b1-ypopsifia.json" (
  echo.
  echo  Δεν βρίσκω τα υποψήφια αποσπάσματα σε:
  echo    %ERGASIA%
  echo.
  echo  Τρέξε πρώτα το «2-ΜΟΝΤΑΡΙΣΜΑ».
  echo.
  pause
  exit /b 1
)

echo.
echo  ══════════════════════════════════════════════════════
echo   REELS
echo  ══════════════════════════════════════════════════════
echo.
rem  Το όνομα του επεισοδίου, ΚΕΦΑΛΑΙΑ, για να μην προσπεραστεί.
rem  Τα κεφαλαία τα βγάζει ο node — το cmd δεν ξέρει ελληνικά.
for %%I in ("%ERGASIA%") do set "ONOMA=%%~nxI"
set "ONOMA=!ONOMA:-ergasia=!"
set "KEFALAIA="
for /f "delims=" %%K in ('node -e "process.stdout.write(process.argv[1].toLocaleUpperCase('el-GR'))" "!ONOMA!" 2^>nul') do set "KEFALAIA=%%K"
if not defined KEFALAIA set "KEFALAIA=!ONOMA!"
echo   ΕΠΕΙΣΟΔΙΟ:  !KEFALAIA!
echo.
echo   Αν δεν είναι αυτό, κλείσε το παράθυρο και ξανατρέξε
echo   πρώτα το «2-ΜΟΝΤΑΡΙΣΜΑ» στο σωστό επεισόδιο.
echo.
echo   φάκελος: %ERGASIA%
echo.
echo   Γράψε τους αριθμούς που τσέκαρες στη σελίδα επιλογής,
echo   χωρισμένους με κόμμα. Παράδειγμα:  1,4,7
echo.

set "ARITHMOI="
set /p "ARITHMOI=  Αριθμοί: "

if "!ARITHMOI!"=="" (
  echo.
  echo  Δεν έγραψες τίποτα. Κλείνω.
  echo.
  pause
  exit /b 1
)

echo.
echo   Υπολόγισε 2 με 3 λεπτά για κάθε απόσπασμα.
echo.

node editing/b2-reels.js "%ERGASIA%" --dialexe !ARITHMOI!
if errorlevel 1 goto :lathos

echo.
echo  ══════════════════════════════════════════════════════
echo   ΕΤΟΙΜΑ
echo  ══════════════════════════════════════════════════════
echo.
echo   ΔΕΣ ΚΑΘΕ ΒΙΝΤΕΟ ΠΡΙΝ ΤΟ ΑΝΕΒΑΣΕΙΣ.
echo.
echo   Οι υπότιτλοι γράφονται από μηχανή και έχουν λάθη — γύρω
echo   στα 5 στις 72 λέξεις. Διάβασέ τους ως το τέλος. Αν δεις
echo   λάθος, ΜΗΝ το ανεβάσεις.
echo.

start "" "%ERGASIA%\reels"

pause
exit /b 0

:lathos
echo.
echo  ══════════════════════════════════════════════════════
echo   ΚΑΤΙ ΠΗΓΕ ΣΤΡΑΒΑ
echo  ══════════════════════════════════════════════════════
echo.
echo   Αν λέει «ΔΕΝ ΦΤΑΝΕΙ Η ΜΝΗΜΗ»: κλείσε τον browser και
echo   ξαναπάτα διπλό κλικ εδώ.
echo.
echo   Αν λέει ότι οι αριθμοί δεν στέκουν: κοίτα ξανά τη σελίδα
echo   επιλογής και γράψε αυτούς που υπάρχουν.
echo.
pause
exit /b 1
