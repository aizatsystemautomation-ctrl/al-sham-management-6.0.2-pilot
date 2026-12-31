Al Sham Management V6.15 — Correct Intake
Install Al_Sham_Management_V615_Correct_Intake.sql in the V6.14 Management project first. Upload these PWA files only to the existing Management repo.
Student Management > Manage > Correct Intake. Select month and initial monthly fee, enter a reason and preview. Check paid amounts and all affected months before confirming. A change applies to the initial rate until the next scheduled rate. Future intake invoices can be created. Receipt content and actual receipt dates stay unchanged.
For active first enrollments since December 2026. Rejoins, opening balance conflicts, earlier attendance, conflicting fee or subject histories, advances and paid months to remove require review. Do not delete payment history to bypass a warning. Preview alone does not save. A failed network response after confirmation requires reopening the record before retrying.
The following notes describe features already included. Do not reinstall older SQL updates.

AL SHAM MANAGEMENT V6.14 — Future Intake Payment
Run V6.14 SQL, replace PWA files, then open Individual Dashboard for a future intake student. Future fees are previewed separately, and payments only allocate the amount received to the intake month. No old payments or enrollments are changed.

AL SHAM MANAGEMENT V6.13 — B.Melayu subject dropdown
1. Requires the previous V6.12 backend. This update changes the frontend only. B.Melayu displays for the canonical name BAHASA MELAYU in Add Student and Change Subjects. If the production subject catalog does not contain BAHASA MELAYU, verify it before saving; do not create duplicate subject aliases.
2. Replace all PWA files in the existing Management GitHub repository; refresh.
3. Main Dashboard: select a month and Refresh Data. Overview is read-only and applies to all students, irrespective of table search/filter.
Financial overview: active eligible Full Time monthly fees (existing invoices preferred, historical fee schedule otherwise), active Full Time count (Online/Physical), selected billing month's one-time registration fees (actual invoice or projection at billing floor, any student type), active eligible Ala Carte monthly fees. Grand total = Full Time fee + registration + Ala Carte fee. Asrama monthly fees excluded.
Payment Overview: selected month's active eligible Full Time monthly fee allocations only. Paid RM includes partial payments, paid headcount = fully paid positive-fee students; unpaid RM = remaining balance, unpaid headcount includes partial/unpaid. No fee and unverified records excluded from paid/unpaid counts. No prior-month arrears, registration, unallocated advance, or cash receipt dates included. Type/mode use existing student profile fields, not historical type snapshots.
No student/payment/invoice/receipt rows changed. No Apps Script/receipt changes. Existing table, search, billing and payment workflows maintained. Past, current and next month supported.
