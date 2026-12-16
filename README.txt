AL SHAM MANAGEMENT V6.6 — Student Stopped Dashboard
1. Install Al_Sham_Management_V66_Stopped_Dashboard.sql in the same production Supabase project as Management. This adds a read-only, admin-authenticated RPC.
2. Extract and upload all files in this ZIP to the existing Management GitHub repository root (replace existing files). No new repository.
3. Refresh/reopen the existing PWA. Select Student Stopped and choose month/year.
Last active November = stopped December. Historical stop events remain visible even after rejoin; Rejoin Month shows the next recorded enrollment.
Existing SQL V6.3, V6.4 and V6.5 are retained; this package does not install or replace them. No Apps Script change.
Opening Balance remains available inside Student Management. Existing payment, receipt, login, and role controls preserved. Network needed; service worker does not cache records.
