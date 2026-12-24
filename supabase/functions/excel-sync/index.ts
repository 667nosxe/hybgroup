import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import * as XLSX from "npm:xlsx@0.18.5";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-excel-sync-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const allowedStatuses = new Set(["Toprak Sahibi", "Satışta", "Görüşmede", "Rezerve", "Kapora Alındı", "Satıldı"]);
function txt(v: unknown, max=500): string | null {
  if (v === null || v === undefined || v === "") return null;
  const s = String(v).trim();
  return s ? s.slice(0,max) : null;
}
function num(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(String(v).replace(/\./g,"").replace(",","."));
  return Number.isFinite(n) ? n : null;
}
function lookup(sheet: XLSX.WorkSheet, keyCol: number, valueCol: number, start: number, end: number) {
  const map = new Map<string,number>();
  for (let r=start;r<=end;r++) {
    const k=txt(sheet[XLSX.utils.encode_cell({r:r-1,c:keyCol-1})]?.v);
    const v=num(sheet[XLSX.utils.encode_cell({r:r-1,c:valueCol-1})]?.v);
    if(k && v!==null) map.set(k,v);
  }
  return map;
}
function floorGroup(floor: string | null): string | null {
  if(!floor) return null;
  if(floor.includes("Bodrum")) return "Bodrum";
  if(floor==="Zemin") return "Zemin";
  const n=Number.parseInt(floor,10);
  if(!Number.isFinite(n)) return null;
  return n<=3 ? "1–3. Kat" : n<=6 ? "4–6. Kat" : "7–9. Kat";
}
Deno.serve(async (req: Request) => {
  if(req.method==="OPTIONS") return new Response("ok",{headers:corsHeaders});
  const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...corsHeaders,"Content-Type":"application/json"}});
  if(req.method!=="POST") return json({error:"Only POST is supported."},405);
  const url=Deno.env.get("SUPABASE_URL"), serviceKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if(!url||!serviceKey) return json({error:"Server configuration is incomplete."},500);
  const supabase=createClient(url,serviceKey,{auth:{autoRefreshToken:false,persistSession:false}});
  try {
    const secret=req.headers.get("x-excel-sync-secret")??"";
    if(!secret) return json({error:"Missing sync secret."},401);
    const {data:valid,error:secretError}=await supabase.rpc("verify_excel_sync_secret",{p_secret:secret});
    if(secretError) throw secretError;
    if(valid!==true) return json({error:"Invalid sync secret."},401);
    const bytes=new Uint8Array(await req.arrayBuffer());
    if(bytes.length<500||bytes.length>10_000_000) return json({error:"Workbook size is invalid."},422);
    if(bytes[0]!==0x50||bytes[1]!==0x4b) return json({error:"Body must be raw XLSX bytes."},415);
    const wb=XLSX.read(bytes,{type:"array"});
    const sheet=wb.Sheets["Daireler"], settings=wb.Sheets["Şerefiye Ayarları"];
    if(!sheet||!settings) return json({error:"Daireler or Şerefiye Ayarları sheet missing."},422);
    const basePrice=num(settings["B3"]?.v);
    if(basePrice===null||basePrice<=0) return json({error:"Şerefiye Ayarları!B3 base price is invalid."},422);
    const sunMap=lookup(settings,11,12,5,12), roadMap=lookup(settings,14,15,5,9);
    const privacyMap=lookup(settings,17,18,5,7), balconyMap=lookup(settings,20,21,5,8);
    const matrix=XLSX.utils.sheet_to_json<unknown[]>(sheet,{header:1,range:"A3:AD158",defval:null,raw:true});
    const dataRows=matrix.slice(1).filter(r=>r&&txt(r[0],20));
    if(dataRows.length!==155) return json({error:`Expected 155 apartment rows; found ${dataRows.length}. No rows changed.`},422);
    const rows=dataRows.map(r=>{
      const code=String(r[0]??"").trim().toUpperCase();
      const floor=txt(r[2],80), status=txt(r[8],40);
      const sun=txt(r[24],100), road=txt(r[25],100), privacy=txt(r[26],100), balcony=txt(r[27],100);
      const floorPremium=num(r[16])??0, frontageFactor=num(r[18])??0, viewFactor=num(r[20])??0;
      const gardenPremium=num(r[29])??0;
      const featurePremium=(sunMap.get(sun??"")??0)+(roadMap.get(road??"")??0)+(privacyMap.get(privacy??"")??0)+(balconyMap.get(balcony??"")??0);
      const extraPremium=num(r[28]) ?? (featurePremium+gardenPremium);
      const deposit=num(r[11])??0;
      const gross=num(r[5]);
      const calculatedSale=gross===null?null:Math.round(gross*basePrice*(1+floorPremium+frontageFactor+viewFactor+extraPremium)*100)/100;
      return {
        code, block:txt(r[1],40), floor, unit_no:String(r[3]??"").trim().padStart(3,"0"),
        unit_type:txt(r[4],40), gross_area:gross, net_area:num(r[6]), location_note:txt(r[7],600),
        status, owner_name:txt(r[13],200), workbook_note:txt(r[14],1000),
        base_unit_price:basePrice, sale_price:calculatedSale, deposit_amount:deposit,
        remaining_balance:calculatedSale===null?null:Math.round((calculatedSale-deposit)*100)/100,
        floor_group:floorGroup(floor), floor_premium:floorPremium,
        frontage_selection:txt(r[17],120), frontage_factor:frontageFactor,
        view_type:txt(r[19],120), view_factor:viewFactor, elevation_m:num(r[23]),
        sun_orientation:sun, road_noise:road, privacy_level:privacy, balcony_terrace:balcony,
        extra_premium:extraPremium,
      };
    });
    const caretakerSheet=wb.Sheets["Kapıcı Daireleri"];
    const caretakerMatrix=caretakerSheet?XLSX.utils.sheet_to_json<unknown[]>(caretakerSheet,{header:1,range:"A2:G4",defval:null,raw:true}):[];
    const caretakerRows=caretakerMatrix.slice(1).filter(r=>txt(r[0],40)==="A Blok"&&txt(r[2],80)==="Kapıcı Dairesi").map(r=>{
      const garden=num(r[6])??0;
      const caretakerFloor=txt(r[1],80);
      return {
        code:"A-KAPICI", block:"A Blok", floor:caretakerFloor, unit_no:"Kapıcı",
        unit_type:"Kapıcı Dairesi", gross_area:num(r[3]), net_area:num(r[4]),
        status:"Toprak Sahibi", owner_name:null, workbook_note:txt(r[5],1000),
        base_unit_price:basePrice, sale_price:null, deposit_amount:0, remaining_balance:null,
        floor_group:floorGroup(caretakerFloor), floor_premium:0, frontage_selection:null,
        frontage_factor:0, view_type:null, view_factor:0, elevation_m:null,
        sun_orientation:null, road_noise:null, privacy_level:null, balcony_terrace:null,
        extra_premium:garden,
      };
    });
    const invalid=rows.find(r=>!/^([AB])-\d{3}$/.test(r.code)||!["A Blok","B Blok"].includes(r.block??"")||!r.unit_no||!allowedStatuses.has(r.status??""));
    if(invalid) return json({error:`Invalid code, block, unit number or status at ${invalid.code||"unknown"}. No rows changed.`},422);
    if(new Set(rows.map(r=>r.code)).size!==rows.length) return json({error:"Duplicate apartment codes. No rows changed."},422);
    const {data,error}=await supabase.from("apartments").upsert([...rows,...caretakerRows],{onConflict:"code"}).select("code");
    if(error) throw error;
    const count=data?.length??0;
    await supabase.from("excel_sync_runs").insert({
      rows_received:rows.length,rows_upserted:count,status:"success",
      message:"Full Daireler A:AD sync with garden premiums and A Block caretaker unit from Kapıcı Daireleri sheet."
    });
    return json({success:true,rows_received:rows.length,rows_upserted:count,synced_fields:Object.keys(rows[0]??{}).filter(k=>k!=="code")});
  } catch(e) {
    const message=e instanceof Error?e.message:"Unexpected synchronization error.";
    try { await supabase.from("excel_sync_runs").insert({rows_received:0,rows_upserted:0,status:"failed",message:message.slice(0,1000)}); } catch {}
    return json({error:message},500);
  }
});