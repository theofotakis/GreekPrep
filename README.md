# GreekPrep

Prototype meal-prep planner: ελληνικές πρωτεϊνικές συνταγές, εβδομαδιαίο
πλάνο με γραμμάρια, λίστα αγορών με συσκευασίες και εκτιμώμενο κόστος.

## Περιβάλλοντα — test πρώτα, production μετά

| Περιβάλλον | Branch | URL | Metrics |
| --- | --- | --- | --- |
| Test / staging | `test` | https://test.greekprep.pages.dev | Κλειστά — τίποτα δεν στέλνεται/αποθηκεύεται |
| Production | `main` | https://greekprep.pages.dev | Κανονικά |

Κανόνες:

1. **Καμία αλλαγή κατευθείαν στο `main`.** Κάθε αλλαγή μπαίνει πρώτα στο
   branch `test`, γίνεται deploy αυτόματα ως Cloudflare Pages preview στο
   `test.greekprep.pages.dev`, και ελέγχεται εκεί (QA + click-through).
2. **Production μόνο με έγκριση.** Μετά τον έλεγχο στο test και ρητή
   έγκριση του ιδιοκτήτη, το `test` γίνεται merge στο `main` και μόνο τότε
   αλλάζει το `greekprep.pages.dev`.
3. **Metrics απομονωμένα σε τρία επίπεδα:**
   - Ο κώδικας στο preview host μπαίνει πάντα σε test mode (κόκκινο banner
     «TEST ΠΕΡΙΒΑΛΛΟΝ»), οπότε πλάνα/emails/feedback προσομοιώνονται τοπικά.
   - Το `functions/api/feedback.js` αρνείται εγγραφή/ανάγνωση στο
     production KV όταν το branch δεν είναι `main`, ακόμη κι αν κάποιος
     παρακάμψει τον client.
   - Το test origin έχει ξεχωριστό localStorage από το production.
4. Το `?test=1` στο production είναι μόνο διακόπτης για δοκιμές του
   ιδιοκτήτη χωρίς metrics. **Δεν** είναι staging: ο κώδικας εκεί είναι
   ήδη production.
5. Πριν από κάθε push τρέχει το QA gate:

   ```sh
   python3 qa_check.py
   ```

   Αποτυχία QA = δεν γίνεται push. Το ίδιο gate είναι και Cloudflare Pages
   build command (`python3 qa_check.py`), οπότε αποτυχημένο QA μπλοκάρει
   το deploy σε test και production.

Στο Cloudflare Pages, preview deployments επιτρέπονται μόνο από το branch
`test` στο project `greekprep`. Το παλιό `greek-meal-planner.pages.dev`
δείχνει το ίδιο production (`main`) για συμβατότητα με παλιά links, με
τα preview deployments απενεργοποιημένα ώστε να μην μετράει δοκιμές στα
analytics του. Για δοκιμές χρησιμοποιείται μόνο το
`test.greekprep.pages.dev`.

## De facto διαδικασία feature

Μόλις στηθεί ένα feature στο `test`, περνάει αμέσως από team review
(Ember code review + Flint QA/regression) και έλεγχο ότι δεν έσπασε κάτι
που δούλευε πριν. Τα bugs που βρίσκονται διορθώνονται στο `test`,
προστίθεται regression guard όπου γίνεται, και ξαναελέγχονται. Μόνο με
καθαρό verdict ενημερώνεται ο ιδιοκτήτης ότι είναι έτοιμο για τελικό
έλεγχο, με link, τι ελέγχθηκε, ποια bugs διορθώθηκαν και τι δεν
ελέγχθηκε και γιατί. Μικρές αλλαγές χωρίς λογική/data/metrics έχουν
fast-track με έναν reviewer, χωρίς να παρακάμπτεται test ή έγκριση.
Merge στο `main` γίνεται μόνο μετά τον τελικό έλεγχο και ρητή έγκρισή του.

Πλήρης διαδικασία και regression checklist: [TESTING.md](TESTING.md)
