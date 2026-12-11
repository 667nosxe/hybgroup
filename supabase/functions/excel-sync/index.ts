import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import * as XLSX from "npm:xlsx@0.18.5";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-excel-sync-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type ApartmentRow = {
  code: string;
  block: string;
  floor: string | null;
  unit_no: string;
  unit_type: string | null;
  gross_area: number | null;
  net_area: number | null;
  location_note: string | null;
  owner_name: string | null;
  sale_price: number | null;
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
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Only POST is supported." }), {
      status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) {
    return new Response(JSON.stringify({ error: "Server configuration is incomplete." }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const supabase = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  try {
    const secret = req.headers.get("x-excel-sync-secret") ?? "";
    if (!secret) {
      return new Response(JSON.stringify({ error: "Missing sync secret." }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: validSecret, error: secretError } = await supabase.rpc(
      "verify_excel_sync_secret", { p_secret: secret },
    );
    if (secretError) throw secretError;
    if (validSecret !== true) {
      return new Response(JSON.stringify({ error: "Invalid sync secret." }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const bytes = new Uint8Array(await req.arrayBuffer());
    if (bytes.length < 500 || bytes.length > 10_000_000) {
      return new Response(JSON.stringify({ error: "Workbook size is invalid." }), {
        status: 422, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
      return new Response(JSON.stringify({ error: "Body must be the raw .xlsx file content." }), {
        status: 415, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const workbook = XLSX.read(bytes, { type: "array" });
    const sheet = workbook.Sheets["Daireler"];
    if (!sheet) {
      return new Response(JSON.stringify({ error: "Daireler sheet was not found." }), {
        status: 422, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1, range: "A3:W158", defval: null, raw: true,
    });
    const dataRows = matrix.slice(1).filter((row) => row && textValue(row[0], 20));
    if (dataRows.length < 100 || dataRows.length > 200) {
      return new Response(JSON.stringify({ error: "Unexpected apartment row count; sync cancelled." }), {
        status: 422, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const rows: ApartmentRow[] = dataRows.map((row) => {
      const unitRaw = row[3];
      const unitString = unitRaw === null || unitRaw === undefined
        ? "" : String(unitRaw).trim();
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
        // Column N: Müşteri / Malik.
        owner_name: textValue(row[13], 200),
        // Column W: Şerefiyeli Toplam Fiyat (TL); K currently matches this value for all 155 units.
        sale_price: numberValue(row[22]),
      };
    });

    const codes = rows.map((row) => row.code);
    const invalid = rows.find((row) =>
      !/^[AB]-\d{3}$/.test(row.code) ||
      !["A Blok", "B Blok"].includes(row.block) ||
      !row.unit_no
    );
    if (invalid) {
      return new Response(JSON.stringify({ error: "Invalid apartment code, block, or unit number. No rows were changed." }), {
        status: 422, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (new Set(codes).size !== codes.length) {
      return new Response(JSON.stringify({ error: "Duplicate apartment codes found. No rows were changed." }), {
        status: 422, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Whitelist safe inventory fields plus the approved sale price. Status and personal/commercial transaction fields remain untouched.
    const { data, error } = await supabase
      .from("apartments")
      .upsert(rows, { onConflict: "code" })
      .select("code");
    if (error) throw error;

    const count = data?.length ?? 0;
    await supabase.from("excel_sync_runs").insert({
      rows_received: rows.length, rows_upserted: count, status: "success",
      message: "Daireler sheet synced, including owner_name and sale_price; apartment status, transaction customer details, deposits, notes, and valuation inputs were not changed.",
    });

    return new Response(JSON.stringify({
      success: true, rows_received: rows.length, rows_upserted: count,
      synced_fields: ["inventory", "owner_name", "sale_price"],
      protected_fields: ["status", "transaction_customer", "deposit", "remaining_balance", "notes", "valuation_inputs"],
    }), {
      status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected synchronization error.";
    try {
      await supabase.from("excel_sync_runs").insert({
        rows_received: 0, rows_upserted: 0, status: "failed", message: message.slice(0, 1000),
      });
    } catch (_) {}
    return new Response(JSON.stringify({ error: message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
