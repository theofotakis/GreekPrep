# GreekPrep — διαδικασία feature, team review και regression

Αυτή είναι η de facto διαδικασία για κάθε feature ή αλλαγή συμπεριφοράς.
Ο ιδιοκτήτης είναι product owner, όχι tester: μπαίνει μόνο για τελικό
έλεγχο όταν η ομάδα έχει ήδη βρει και διορθώσει τα bugs.

## Ροή

1. **Στήσιμο στο test.** Η αλλαγή υλοποιείται τοπικά και ανεβαίνει μόνο στο
   branch `test` → https://test.greekprep.pages.dev . Καμία αλλαγή
   κατευθείαν στο `main`/production.
2. **Αυτόματο QA gate.** `python3 qa_check.py` τοπικά πριν το push και ως
   Cloudflare Pages build command στο deploy. Αποτυχία = δεν προχωράει.
3. **Team review αμέσως μετά το στήσιμο, πριν ειπωθεί «έτοιμο».**
   - **Ember** (Critic + Code Reviewer): review του diff/λογικής, edge
     cases, ασφάλεια, metrics isolation, τι μπορεί να έσπασε.
   - **Flint** (Tester/QA): failure analysis και regression, με verdict
     PASS / FAIL / BLOCKED.
   - **Vesper** μόνο όταν το feature αγγίζει product promise, Gate
     κριτήρια ή στρατηγική. **Echo** μόνο όταν χρειάζεται έρευνα αγοράς.
   - Κάθε reviewer παίρνει review packet: απαίτηση, τι άλλαξε, link
     commit/diff, link test deployment, αποτέλεσμα QA, τι ελέγχθηκε ήδη
     και τι όχι. Όχι ευαίσθητα δεδομένα.
   - **Fast-track μόνο για μικρές αλλαγές** χωρίς λογική/data/metrics
     (typo, copy, μικρό CSS): αρκούν QA gate, ένας reviewer (Ember ή
     Flint), στοχευμένος regression έλεγχος και live check στο test.
     Αν υπάρχει αμφιβολία αν είναι μικρή, πάει full review. Fast-track
     δεν παρακάμπτει test, τελικό έλεγχο ιδιοκτήτη ή έγκριση merge.
4. **Regression έλεγχος.** Εκτός από το νέο feature, ελέγχεται ότι ό,τι
   δούλευε πριν συνεχίζει να δουλεύει, με τη λίστα παρακάτω. Όπου γίνεται,
   ο έλεγχος είναι αυτοματοποιημένος/functional· αλλιώς live click-through
   στο test deployment, σε desktop και mobile πλάτος, dark/light αν η
   αλλαγή είναι οπτική, και EL/EN αν αγγίζει κείμενα ή ροή.
5. **Bug loop.** Κάθε bug που βρίσκεται αναπαράγεται, διορθώνεται στο
   `test`, προστίθεται regression guard στο `qa_check.py` ή functional
   test όταν είναι εφικτό, ξαναγίνεται deploy και ξαναελέγχεται το σημείο
   που έσπασε μαζί με τα γειτονικά flows. Αν η διόρθωση είναι ουσιαστική,
   ξαναπερνάει από Ember/Flint. Μετά από 3 αποτυχημένους γύρους διόρθωσης
   για το ίδιο feature, σταματάμε: revert στο `test` και επανασχεδιασμός,
   αντί να κυνηγάμε patches. Rollback στο test γίνεται με revert commit ή
   προηγούμενο Cloudflare deployment· αν merge σπάσει production,
   rollback στο προηγούμενο production deployment/commit και ενημέρωση
   ιδιοκτήτη αμέσως.
6. **Verdict gate.** «Έτοιμο για τελικό έλεγχο» λέγεται μόνο με PASS, ή
   PASS-WITH-CHANGES όπου οι αλλαγές έγιναν ή μπήκαν ρητά backlog με λόγο.
   REJECT/FAIL σημαίνει διόρθωση και νέο γύρο. BLOCKED (π.χ. 429/503
   reviewer) σημαίνει ότι δεν έχουμε καθαρό team approve· δηλώνεται ως
   έχει, δεν βαφτίζεται PASS και δεν γίνεται merge.
7. **Ενημέρωση ιδιοκτήτη.** Μόνο μετά τα παραπάνω: τι φτιάχτηκε, link
   test και commit, τι έλεγξε η ομάδα, ποια bugs βρέθηκαν και
   διορθώθηκαν, τι δεν ελέγχθηκε **και γιατί**, και τα 2–3 συγκεκριμένα
   βήματα του τελικού ελέγχου.
8. **Production.** Merge `test` → `main` μόνο μετά τον τελικό έλεγχο και
   ρητή έγκριση του ιδιοκτήτη. Μετά το merge επαληθεύεται το production
   deployment και ότι τα metrics δουλεύουν κανονικά εκεί.

## Regression checklist (core flows)

- Onboarding: φύλο/ηλικία/ύψος/βάρος/δραστηριότητα, πρωτεΐνη g/kg,
  στόχος, snack, batch μαγείρεμα, household 1–4· στόχοι θερμίδων/macros
  λογικοί και συνεπείς.
- Συνταγές: like/dislike/skip σε grid και deck, «Προηγούμενη», «Από την
  αρχή», πρόοδος, αποθήκευση επιλογών μετά reload.
- Πλάνο: δημιουργία, μέσος όρος εβδομάδας κοντά στον στόχο, ποικιλία
  (όχι ίδια συνταγή ίδια μέρα/συνεχόμενες ημέρες, caps ανά γεύμα),
  swap/shuffle χωρίς παραβιάσεις, batch τάπερ, αποθηκευμένο πλάνο και
  version invalidation μετά deploy.
- Λίστα αγορών: υλικά/γραμμάρια, συσκευασίες και περισσεύματα, κόστος
  και σύγκριση αλυσίδων με πραγματική κάλυψη, email (πλήρης λίστα ορατή χωρίς κλείδωμα,
  fake/disposable απορρίπτονται, έγκυρο email μπαίνει στη λίστα),
  αντιγραφή λίστας.
- Αντιγραφή/κοινοποίηση: copy plan EL και EN χωρίς διαρροή γλώσσας,
  share link πλάνου χωρίς δεδομένα σώματος, άνοιγμα link σε καθαρή
  κατάσταση.
- Γλώσσα: EL/EN switch σε όλες τις οθόνες, δυναμικά κείμενα, toasts,
  άδειες/ολοκληρωμένες καταστάσεις, αντιγραμμένο κείμενο.
- Feedback/metrics: στο test τίποτα δεν στέλνεται/αποθηκεύεται
  (banner, simulated unlock/feedback, server guard)· στο production
  PLAN_COMPLETED/EMAIL_SIGNUP/feedback μετράνε μία φορά όπως πρέπει.
- Εμφάνιση: mobile πλάτος χωρίς επικάλυψη controls, dark/light,
  εικονίδια/κουμπιά ευανάγνωστα, banner test δεν κρύβει τελικά κουμπιά
  μετά scroll.
- Απορρίψεις: άκυρες τιμές onboarding, κανένα/λίγα likes, κενό feedback,
  άκυρο email, αποτυχία τιμών API με σαφή σήμανση fallback, όχι ψεύτικη
  σύγκριση.

## Reviewer checklist

Για κάθε feature σημειώνεται `checked` ή `N/A` με λόγο, ώστε να μη
χάνεται flow από παραδρομή:

```text
[ ] Onboarding/macros/household/batch
[ ] Συνταγές like/dislike/skip/back/restart/persistence
[ ] Πλάνο ποικιλία/swap/shuffle/version
[ ] Λίστα αγορών συσκευασίες/τιμές/email gate/copy
[ ] Copy/share EL-EN, share link καθαρή κατάσταση
[ ] Γλώσσα EL/EN όλες οι οθόνες και δυναμικά κείμενα
[ ] Feedback/metrics test vs production
[ ] Mobile/dark-light/banner, controls μετά scroll
[ ] Απορρίψεις άκυρων τιμών/email/feedback, API fallback
```

## Μορφή ενημέρωσης «έτοιμο για τελικό έλεγχο»

```text
Έτοιμο για τελικό έλεγχο στο test: <link>
Τι άλλαξε: …
Team review: Ember …, Flint …
Bugs που βρέθηκαν/διορθώθηκαν: …
Regression: …
Δεν ελέγχθηκε: … (γιατί: …)
Τελικός έλεγχός σου: 1) … 2) … 3) …
Αν είναι οκ, πες μου να κάνω merge στο main.
```
