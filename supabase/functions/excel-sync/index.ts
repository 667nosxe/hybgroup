import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import * as XLSX from "npm:xlsx@0.18.5";

type ApartmentRow = {
  code: string;
  block: string;
  floor: string | null;
  unit_no: string;
  unit_type: string | null;
  gross_area: number | null;
  net_area: number | null;
  location_note: string | null;
};

function textValue(value: unknown, max = 500): string | null {
  if (value === null || value === undefined || value === "") return null;
  const valueText = String(value).trim();
  return valueText ? valueText.slice(0, max) : null;
}

function numberValue(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = typeof value === "number" ? value : Number(String(value).replace(",", "."));
  return Number.isFinite(parsed) ? parsed : null;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok");
  if (req.method !== "POST") {
    return Response.json({ error: "Only POST is supported." }, { status: 405 });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) {
    return Response.json({ error: "Server configuration is incomplete." }, { status: 500 });
  }

  const supabase = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  try {
    const secret = req.headers.get("x-excel-sync-secret") ?? "";
    if (!secret) return Response.json({ error: "Missing sync secret." }, { status: 401 });

    const { data: validSecret, error: secretError } = await supabase.rpc(
      "verify_excel_sync_secret", { p_secret: secret },
    );
    if (secretError) throw secretError;
    if (validSecret !== true) return Response.json({ error: "Invalid sync secret." }, { status: 401 });

    const bytes = new Uint8Array(await req.arrayBuffer());
    if (bytes.length < 500 || bytes.length > 10_000_000) {
      return Response.json({ error: "Workbook size is invalid." }, { status: 422 });
    }
    if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
      return Response.json({ error: "Body must be the raw .xlsx file content." }, { status: 415 });
    }

    const workbook = XLSX.read(bytes, { type: "array" });
    const sheet = workbook.Sheets["Daireler"];
    if (!sheet) return Response.json({ error: "Daireler sheet was not found." }, { status: 422 });

    const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1, range: "A3:H158", defval: null, raw: true,
    });
    const dataRows = matrix.slice(1).filter((row) => row && textValue(row[0], 20));
    if (dataRows.length < 100 || dataRows.length > 200) {
      return Response.json({ error: "Unexpected apartment row count; sync cancelled." }, { status: 422 });
    }

    const rows: ApartmentRow[] = dataRows.map((row) => {
      const unitRaw = row[3];
      const unitString = unitRaw === null || unitRaw === undefined ? "" : String(unitRaw).trim();
      const unitNo = /^\d+$/.test(unitString) ? unitString.padStart(3, "0") : unitString;
      return {
        code: String(row[0] ?? "").trim().toUpperCase(),
        block: String(row[1] ?? "").trim(),
        floor: textValue(row[2], 80),
        unit_no: unitNo,
        unit_type: textValue(row[4], 40),
        gross_area: numberValue(row[5]),
        net_area: numberValue(row[6]),
        location_note: textValue(row[7], 600),
      };
    });

    const codes = rows.map((row) => row.code);
    const invalid = rows.find((row) =>
      !/^[AB]-\d{3}$/.test(row.code) ||
      !["A Blok", "B Blok"].includes(row.block) ||
      !row.unit_no
    );
    if (invalid) {
      return Response.json({ error: "Invalid apartment code, block, or unit number. No rows were changed." }, { status: 422 });
    }
    if (new Set(codes).size !== codes.length) {
      return Response.json({ error: "Duplicate apartment codes found. No rows were changed." }, { status: 422 });
    }

    // Whitelist only safe inventory fields. Status, owner and commercial values are never updated from Excel.
    const { data, error } = await supabase
      .from("apartments")
      .upsert(rows, { onConflict: "code" })
      .select("code");
    if (error) throw error;

    const count = data?.length ?? 0;
    await supabase.from("excel_sync_runs").insert({
      rows_received: rows.length,
      rows_upserted: count,
      status: "success",
      message: "Daireler sheet synced; status and commercial fields were not changed.",
    });

    return Response.json({
      success: true,
      rows_received: rows.length,
      rows_upserted: count,
      protected_fields: ["status", "owner", "customer", "price", "deposit", "valuation"],
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected synchronization error.";
    try {
      await supabase.from("excel_sync_runs").insert({
        rows_received: 0,
        rows_upserted: 0,
        status: "failed",
        message: message.slice(0, 1000),
      });
    } catch (_) {}
    return Response.json({ error: message }, { status: 500 });
  }
});
