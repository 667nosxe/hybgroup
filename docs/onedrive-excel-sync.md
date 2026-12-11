# HYB GROUP – OneDrive Excel sync

The Windows sync helper watches the locally synced OneDrive workbook and sends its raw XLSX bytes to the Supabase Edge Function:

- Endpoint: https://odbgkadrfxwixghhhbgp.supabase.co/functions/v1/excel-sync
- Method: POST
- Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet
- Authentication header: x-excel-sync-secret: <secret>

The function requires the raw workbook bytes, not JSON or base64 text. Keep the sync secret out of Git and the workbook.

## Workbook fields synchronized

Source range: Daireler!A4:W158 (155 apartment rows).

Synchronized:
- Inventory: code, block, floor, unit_no, unit_type, gross_area, net_area, location_note
- Sale price: sale_price from Daireler column W, Şerefiyeli Toplam Fiyat (TL)

Not synchronized:
- status (sales status; remains controlled in the HYB GROUP panel)
- Owner/customer names
- Deposit, remaining balance, notes
- Valuation inputs and other private transaction fields

The app shows sale_price to authenticated advisors for the apartments assigned to them and to administrators for all apartments. Existing row-level security on apartments remains in force.

The function validates the sheet, row count, apartment-code format and duplicate codes before writing. It upserts by apartment code and does not delete missing units. Successful and failed runs are recorded in public.excel_sync_runs.

OneDrive may report the same file change more than once. Repeated syncs are safe because the operation is an upsert by stable apartment code.
