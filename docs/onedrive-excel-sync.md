# HYB GROUP – OneDrive Excel sync

The production Supabase Edge Function is:

- URL: `https://odbgkadrfxwixghhhbgp.supabase.co/functions/v1/excel-sync`
- Method: `POST`
- Content-Type: `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`
- Authentication header: `x-excel-sync-secret: <secret>`

The endpoint expects the raw bytes of the `HYBGROUP.xlsx` workbook, not JSON or base64 text.

## Power Automate flow

Create an **Automated cloud flow** in Power Automate:

1. Trigger: **OneDrive** → **When a file is modified (properties only)**. Use the personal OneDrive connection that owns the workbook and select the `/HYB GROUP` folder.
2. Add a **Condition**: file name equals `HYBGROUP.xlsx`. This prevents other files in the folder from being synchronized.
3. In the Yes branch, add **OneDrive** → **Get file content**, using the file `Id` from the trigger.
4. Add the **HTTP** action:
   - Method: `POST`
   - URI: `https://odbgkadrfxwixghhhbgp.supabase.co/functions/v1/excel-sync`
   - Header `Content-Type`: `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`
   - Header `x-excel-sync-secret`: use the sync secret supplied to the administrator; do not put it in this repository or workbook.
   - Body: select **File Content** from the preceding **Get file content** action (raw binary; not the file ID).
5. Save and test the flow by editing and saving the workbook in OneDrive.

The OneDrive connector is a standard connector; Power Automate's HTTP action may require a Premium license. Verify licensing in the account before relying on the flow.

## What is synchronized

Source range: `Daireler!A4:H158` (155 apartment rows).

Allowed database fields:
- `code`, `block`, `floor`, `unit_no`, `unit_type`
- `gross_area`, `net_area`, `location_note`

Never synchronized from Excel:
- `status` (sales status)
- owner/customer names
- price, deposit, valuation and coefficient fields

The endpoint validates the workbook sheet, row count, apartment-code format and duplicate codes before writing. It upserts by apartment code, does not delete missing units, and records each successful/failed sync in `public.excel_sync_runs`.

The OneDrive change trigger can fire more than once for a logical edit. Repeated sync runs are safe because the operation is an upsert by the stable apartment code.
