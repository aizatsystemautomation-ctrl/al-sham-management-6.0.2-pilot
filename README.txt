AL SHAM MANAGEMENT V6.8 — Registration Fee Adjustment
1. Run Al_Sham_Management_V68_Registration_Fee.sql in the existing production Management project. This adds one admin-authenticated RPC.
2. Extract ZIP and replace all files in the existing Management GitHub repository root. Refresh or reopen PWA.
3. Student Management > search student > Manage > Change Registration Fee. Enter new amount and reason, Save, confirm.
Both Admin and Super Admin may adjust registration fee. Existing registration invoice is updated in place, or generated if positive and due. Zero fee is allowed when no registration amount is allocated. Do not reduce below recorded allocation; review discrepancies separately. Monthly fee, payment allocations, payments, receipts and receipt numbering are unchanged. Audit log stores before/after and reason.
V6.3–V6.7 SQL must remain installed. Student Joined, Stopped, Opening Balance and Flexible Stop Month preserved. No Apps Script change. Network required; no student records cached.
