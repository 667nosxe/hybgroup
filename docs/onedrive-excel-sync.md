# HYB GROUP – OneDrive Excel sync

The locally synced OneDrive workbook is the master source. The sync helper sends its raw XLSX bytes to the Supabase Edge Function:

- Endpoint: https://odbgkadrfxwixghhhbgp.supabase.co/functions/v1/excel-sync
- Method: POST
- Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet
- Authentication header: x-excel-sync-secret: <secret>

Keep the sync secret out of Git and the workbook.

## Workbook fields synchronized

Source range: Daireler!A4:AC158 (155 apartment rows).

The function imports the apartment inventory and all mapped Daireler fields:
- Identity and inventory: code, block, floor, unit number/type, gross/net area, location note
- Sales: status, owner/name field, deposit, remaining balance, workbook note
- Pricing: base unit price, calculated sale price
- Valuation: floor group/premium, frontage selection/factor, view type/factor, elevation, extra premium
- Feature details: sun/orientation, road/noise, privacy, balcony/terrace

The function reads the base price and feature-premium lookup tables from Şerefiye Ayarları. Formula-derived values are recalculated from the workbook inputs rather than relying on cached Excel formula results.

Customer CRM contact fields (first/last name, phone, email and CRM interaction history) remain managed by the CRM workflow; they are not overwritten by the general inventory sync. This avoids turning the free-text Müşteri / Malik cell into unreliable structured contact data.

The function validates all 155 apartment rows, allowed statuses, apartment-code format and duplicate codes before writing. It upserts by stable apartment code and does not delete missing units. Successful and failed runs are recorded in public.excel_sync_runs.

Repeated syncs are safe because the operation is an upsert. The website reads the resulting Supabase records; it does not read the workbook directly.
