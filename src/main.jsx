import React, {useEffect, useMemo, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {createClient} from '@supabase/supabase-js';
import './style.css';
import * as XLSX from 'xlsx-js-style';
import CRM from './CRM.jsx';

const URL = import.meta.env.VITE_SUPABASE_URL;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase = URL && KEY ? createClient(URL, KEY) : null;
const STATUSES = ['Satışta','Görüşmede','Rezerve','Kapora Alındı','Satıldı'];
const formatPrice = value => value === null || value === undefined || value === '' || !Number.isFinite(Number(value)) ? '—' : new Intl.NumberFormat('tr-TR',{style:'currency',currency:'TRY',minimumFractionDigits:2,maximumFractionDigits:2}).format(Number(value));
const formatPercent = value => value === null || value === undefined || value === '' || !Number.isFinite(Number(value)) ? '—' : new Intl.NumberFormat('tr-TR',{style:'percent',minimumFractionDigits:0,maximumFractionDigits:2}).format(Number(value));

const PROJECT_IMAGE = '/pendik-cinardere-proje.webp';

function ProjectFeature(){
 return <section className="project-feature" aria-label="Pendik Çınardere projesi">
  <div className="project-visual">
   <img src={PROJECT_IMAGE} alt="Pendik Çınardere konut ve ticari alan projesinin mimari görseli"/>
   <span className="project-status">DEVAM EDİYOR</span>
  </div>
  <div className="project-copy">
   <div className="project-location">ÇINARDERE MAH., PENDİK / İSTANBUL</div>
   <h2>Pendik Çınardere</h2>
   <p>Pendik Çınardere'de kentsel dönüşüm kapsamında planlanan, 160 konut ve 20 ticari alandan oluşan proje. Proje aşamasında, ruhsat bekleniyor.</p>
   <div className="project-facts"><span><b>160</b> Konut</span><span><b>20</b> Ticari Alan</span></div>
  </div>
 </section>;
}

function App(){
 const [session,setSession]=useState(null), [profile,setProfile]=useState(null);
 const [items,setItems]=useState([]), [users,setUsers]=useState([]), [assignments,setAssignments]=useState([]);
 const [requests,setRequests]=useState([]), [history,setHistory]=useState([]);
 const [loading,setLoading]=useState(false), [error,setError]=useState('');
 const [email,setEmail]=useState(''), [password,setPassword]=useState('');
 const [query,setQuery]=useState(''), [filter,setFilter]=useState(''), [block,setBlock]=useState('');
 const [priceSort,setPriceSort]=useState('');
  const [premiumSearch,setPremiumSearch]=useState('');
 const [premiumOwnerMode,setPremiumOwnerMode]=useState(false);
 const [ownerMode,setOwnerMode]=useState(false);
 const [inventoryTab,setInventoryTab]=useState('homes');
 const [activePage,setActivePage]=useState('overview');
 const [planBlock,setPlanBlock]=useState('A Blok');
 const [planFloor,setPlanFloor]=useState('');
 const [mobileMenuOpen,setMobileMenuOpen]=useState(false);
 useEffect(()=>{
  let startX=0,startY=0,startedAtTop=false;
  const onStart=e=>{
   if(!e.touches||e.touches.length!==1)return;
   startX=e.touches[0].clientX;
   startY=e.touches[0].clientY;
   startedAtTop=(window.scrollY||document.documentElement.scrollTop||0)<=2;
  };
  const onEnd=e=>{
   if(!e.changedTouches||e.changedTouches.length!==1)return;
   const dx=e.changedTouches[0].clientX-startX;
   const dy=e.changedTouches[0].clientY-startY;
   if(startedAtTop&&!mobileMenuOpen&&dy>=95&&Math.abs(dx)<85){
    window.location.reload();
    return;
   }
   if(Math.abs(dy)>65)return;
   if(!mobileMenuOpen&&startX<=26&&dx>=65)setMobileMenuOpen(true);
   else if(mobileMenuOpen&&dx<=-75)setMobileMenuOpen(false);
  };
  window.addEventListener('touchstart',onStart,{passive:true});
  window.addEventListener('touchend',onEnd,{passive:true});
  return ()=>{
   window.removeEventListener('touchstart',onStart);
   window.removeEventListener('touchend',onEnd);
  };
 },[mobileMenuOpen]);
 const [statusDetail,setStatusDetail]=useState(null);
 const [statusCustomerApartment,setStatusCustomerApartment]=useState(null);
 const [customerFirstName,setCustomerFirstName]=useState(''), [customerLastName,setCustomerLastName]=useState(''), [customerEmail,setCustomerEmail]=useState(''), [customerNote,setCustomerNote]=useState('');
 const [apartmentDetail,setApartmentDetail]=useState(null), [a21PlanSrc,setA21PlanSrc]=useState('');
 const [a21PlanTab,setA21PlanTab]=useState('plan'), [a21PlanZoom,setA21PlanZoom]=useState(1);
 useEffect(()=>{
  if(!apartmentDetail){setA21PlanSrc('');setA21PlanTab('plan');setA21PlanZoom(1);return;}
  setA21PlanTab('plan');setA21PlanZoom(1);
  const target=String(apartmentDetail.block||'').toLocaleUpperCase('tr-TR').includes('A')&&[21,31,41,51,61,71,81,91].includes(Number(apartmentDetail.unit_no));
  if(!target){setA21PlanSrc('');return;}
  let cancelled=false;
  Promise.all(Array.from({length:20},(_,i)=>fetch('/a21-plan/part-'+String(i).padStart(2,'0')+'.txt').then(r=>{if(!r.ok)throw new Error('Plan parçası yüklenemedi');return r.text();})))
   .then(parts=>{if(!cancelled)setA21PlanSrc('data:image/jpeg;base64,'+parts.join(''));})
   .catch(()=>{if(!cancelled)setA21PlanSrc('');});
  return ()=>{cancelled=true;};
 },[apartmentDetail]);
 const [selected,setSelected]=useState(null), [newStatus,setNewStatus]=useState('Görüşmede');
 const [customerName,setCustomerName]=useState(''), [customerPhone,setCustomerPhone]=useState(''), [note,setNote]=useState('');
 const [depositAmount,setDepositAmount]=useState('');
 const admin=profile?.role==='admin';

 async function load(){
  if(!supabase||!session) return;
  setLoading(true);setError('');
  const p=await supabase.from('profiles').select('id,full_name,role,avatar_url').eq('id',session.user.id).single();
  if(p.error){setError('Kullanıcı profili okunamadı: '+p.error.message);setLoading(false);return;}
  setProfile(p.data);
  const a=await supabase.from('apartments').select('id,code,block,floor,unit_no,unit_type,gross_area,net_area,location_note,owner_name,sale_price,status,updated_at,customer_first_name,customer_last_name,customer_phone,customer_email,customer_note,customer_updated_at,deposit_amount,base_unit_price,frontage_selection,frontage_factor,view_type,view_factor,floor_group,floor_premium,elevation_m,extra_premium,terrace_area,terrace_factor,terrace_price,remaining_balance,workbook_note,sun_orientation,road_noise,privacy_level,balcony_terrace').order('code');
  if(a.error)setError(a.error.message);else setItems(a.data||[]);
  const r=await supabase.from('status_change_requests').select('*').order('created_at',{ascending:false}).limit(200);
  if(!r.error)setRequests(r.data||[]); else if(!String(r.error.message).includes('status_change_requests')) setError(r.error.message);
  if(p.data.role==='admin'){
   const as=await supabase.from('apartment_assignments').select('apartment_id,advisor_id');
   if(!as.error)setAssignments(as.data||[]);
   const u=await supabase.from('profiles').select('id,full_name,email,role,avatar_url').order('full_name');
   if(!u.error)setUsers(u.data||[]);
   const h=await supabase.from('status_history').select('id,apartment_code,old_status,new_status,changed_at,changed_by_name').order('changed_at',{ascending:false}).limit(50);
   if(!h.error)setHistory(h.data||[]);
  }
  setLoading(false);
 }
 useEffect(()=>{if(!supabase)return;supabase.auth.getSession().then(({data})=>setSession(data.session));const {data:{subscription}}=supabase.auth.onAuthStateChange((_e,s)=>setSession(s));return()=>subscription.unsubscribe()},[]);
 useEffect(()=>{if(session)load();else{setProfile(null);setItems([]);setRequests([]);setAssignments([])}},[session]);
 useEffect(()=>{if(activePage==='pricing'&&session)load()},[activePage,session]);
 useEffect(()=>{if(!supabase||!session)return;const ch=supabase.channel('live-panel-updates').on('postgres_changes',{event:'*',schema:'public',table:'apartments'},()=>load()).on('postgres_changes',{event:'*',schema:'public',table:'status_history'},()=>load()).on('postgres_changes',{event:'*',schema:'public',table:'status_change_requests'},()=>load()).subscribe();return()=>supabase.removeChannel(ch)},[session]);

 const shown=useMemo(()=>{const rows=items.filter(x=>ownerMode?x.status==='Toprak Sahibi':x.status!=='Toprak Sahibi').filter(x=>ownerMode||(inventoryTab==='shops'?x.unit_type==='Dükkan':x.unit_type!=='Dükkan')).filter(x=>!query||[x.code,x.block,x.unit_no,x.unit_type,x.floor,x.owner_name].join(' ').toLocaleLowerCase('tr').includes(query.toLocaleLowerCase('tr'))).filter(x=>ownerMode||!filter||x.status===filter).filter(x=>!block||x.block===block);if(priceSort)rows.sort((a,b)=>priceSort==='high'?Number(b.sale_price||0)-Number(a.sale_price||0):Number(a.sale_price||0)-Number(b.sale_price||0));return rows},[items,ownerMode,inventoryTab,query,filter,block,priceSort]);
 const pending=requests.filter(r=>r.request_status==='pending');
 async function login(e){e.preventDefault();setError('');const {error}=await supabase.auth.signInWithPassword({email,password});if(error)setError(error.message)}
 async function submitRequest(e){
  e.preventDefault();if(!selected)return;
  setError('');
  const {error}=await supabase.rpc('advisor_submit_status_request',{p_apartment_id:selected.id,p_new_status:newStatus,p_note:note,p_customer_name:customerName,p_customer_phone:customerPhone});
  if(error)setError(error.message);else{setSelected(null);setCustomerName('');setCustomerPhone('');setNote('');await load()}
 }
 async function reviewRequest(id,decision){
  const adminNote=window.prompt(decision==='approved'?'Onay notu (isteğe bağlı):':'Ret gerekçesi:','');
  if(adminNote===null)return;
  setError('');
  const {error}=await supabase.rpc('admin_review_status_request',{p_request_id:id,p_decision:decision,p_admin_note:adminNote});
  if(error)setError(error.message);else await load();
 }
 async function assign(id,userId){setError('');const {error}=await supabase.rpc('admin_assign_apartment',{p_apartment_id:id,p_user_id:userId||null});if(error)setError(error.message);else await load()}
 async function adminChange(id,status){setError('');const {error}=await supabase.rpc('change_apartment_status',{p_apartment_id:id,p_new_status:status});if(error)setError(error.message);else await load()}
 function startCustomerStatus(x,status){
  setStatusCustomerApartment({...x,pendingStatus:status});
  setCustomerFirstName(x.customer_first_name||'');
  setCustomerLastName(x.customer_last_name||'');
  setCustomerPhone(x.customer_phone||'');
  setCustomerEmail(x.customer_email||'');
  setCustomerNote(x.customer_note||'');
  setDepositAmount(x.deposit_amount??'');
 }
 async function saveCustomerStatus(e){
  e.preventDefault();if(!statusCustomerApartment)return;
  setError('');
  const {error}=await supabase.rpc('admin_update_apartment_status_with_customer',{
   p_apartment_id:statusCustomerApartment.id,p_new_status:statusCustomerApartment.pendingStatus,
   p_first_name:customerFirstName,p_last_name:customerLastName,p_phone:customerPhone,
   p_email:customerEmail||null,p_note:customerNote||null,p_deposit_amount:statusCustomerApartment.pendingStatus==='Kapora Alındı'?(depositAmount===''?null:Number(String(depositAmount).split('.').join('').replace(',','.'))):null
  });
  if(error){setError('Durum ve müşteri bilgileri kaydedilemedi: '+error.message);return}
  setStatusCustomerApartment(null);await load();
 }
 async function savePrice(id,value){
  const normalized=String(value).trim().replace(/\./g,'').replace(',','.');
  if(normalized!==''&&(!Number.isFinite(Number(normalized))||Number(normalized)<0)){setError('Fiyat geçerli ve sıfırdan büyük olmalı.');return}
  setError('');
  const {error}=await supabase.from('apartments').update({sale_price:normalized===''?null:Number(normalized)}).eq('id',id);
  if(error){setError('Fiyat güncellenemedi: '+error.message);return}
  await load();
 }
 function exportExcel(filename,headers,rows,summaryRows=[]){
  const title=filename.includes('fiyat')?'HYB GROUP  |  DAİRE FİYAT LİSTESİ':'HYB GROUP  |  SATIŞ RAPORU';
  const subtitle='PENDİK ÇINARDERE · 4091 ADA 3 PARSEL  |  Oluşturulma: '+new Date().toLocaleString('tr-TR');
  const headerRow=3+summaryRows.length;
  const worksheet=XLSX.utils.aoa_to_sheet([[title],[subtitle],[],...summaryRows,headers,...rows]);
  const lastRow=rows.length+headerRow+1;
  const lastCol=headers.length-1;
  worksheet['!merges']=[{s:{r:0,c:0},e:{r:0,c:lastCol}},{s:{r:1,c:0},e:{r:1,c:lastCol}}];
  worksheet['!cols']=headers.map((h,i)=>({wch:Math.min(34,Math.max(String(h).length+4,...rows.map(r=>String(r[i]??'').length+2),13))}));
  worksheet['!freeze']={xSplit:0,ySplit:4};
  worksheet['!autofilter']={ref:XLSX.utils.encode_range({s:{r:3,c:0},e:{r:lastRow-1,c:lastCol}})};
  const border={bottom:{style:'thin',color:{rgb:'DCE3EA'}}};
  for(let col=0;col<=lastCol;col++){
   const titleCell=worksheet[XLSX.utils.encode_cell({r:0,c:col})];
   if(titleCell)titleCell.s={fill:{fgColor:{rgb:'172B4D'}},font:{name:'Aptos Display',sz:16,bold:true,color:{rgb:'FFFFFF'}},alignment:{vertical:'center'}};
   const subCell=worksheet[XLSX.utils.encode_cell({r:1,c:col})];
   if(subCell)subCell.s={fill:{fgColor:{rgb:'243B5A'}},font:{name:'Aptos',sz:10,color:{rgb:'E7D6B0'}},alignment:{vertical:'center'}};
   const head=worksheet[XLSX.utils.encode_cell({r:headerRow,c:col})];
   if(head)head.s={fill:{fgColor:{rgb:'C6A96B'}},font:{name:'Aptos',sz:10,bold:true,color:{rgb:'172B4D'}},alignment:{horizontal:'center',vertical:'center',wrapText:true},border};
  }
  for(let r=headerRow+1;r<lastRow;r++)for(let col=0;col<=lastCol;col++){
   const ref=XLSX.utils.encode_cell({r,c:col}),cell=worksheet[ref];
   if(!cell)continue;
   cell.s={fill:{fgColor:{rgb:r%2===0?'F3F6FA':'FFFFFF'}},font:{name:'Aptos',sz:10,color:{rgb:'243247'}},alignment:{vertical:'center'},border};
   const header=String(headers[col]||'').toLocaleLowerCase('tr');
   if(header.includes('fiyat')||header.includes('toplami')){cell.s.numFmt='#,##0.00 [$₺-tr-TR]';cell.s.alignment={horizontal:'right',vertical:'center'};cell.s.font={name:'Aptos',sz:10,bold:true,color:{rgb:'172B4D'}}}
   if(header.includes('m2')||header.includes('m²')){cell.s.numFmt='#,##0.00';cell.s.alignment={horizontal:'right',vertical:'center'}}
   if(header==='durum'){cell.s.font={name:'Aptos',sz:10,bold:true,color:{rgb:'8A6A2F'}}}
  }
  worksheet['!rows']=[{hpt:32},{hpt:22},{hpt:9},...summaryRows.map(()=>({hpt:22})),{hpt:28},...rows.map(()=>({hpt:22}))];
  const workbook=XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook,worksheet,filename.includes('fiyat')?'Fiyat Listesi':'Satış Raporu');
  XLSX.writeFile(workbook,filename,{bookType:'xlsx',compression:true});
 }
 function priceRankedItems(){
  return items.filter(x=>x.status!=='Toprak Sahibi'&&Number(x.gross_area)>0&&Number(x.sale_price)>0)
   .map(x=>({...x,grossUnitPrice:Number(x.sale_price)/Number(x.gross_area)}))
   .sort((a,b)=>a.grossUnitPrice-b.grossUnitPrice);
 }
 function exportPrices(){
  const ranked=priceRankedItems();
  const rows=ranked.map((x,i)=>[i+1,x.code,x.block,x.floor,x.unit_type,x.net_area,x.gross_area,x.sale_price,x.grossUnitPrice,x.status]);
  const cheapest=ranked[0], expensive=ranked[ranked.length-1];
  const summary=[
   ['BRÜT m² BİRİM FİYAT SIRALAMASI'],
   ['En ucuz brüt m²',cheapest?cheapest.code+' · '+formatPrice(cheapest.grossUnitPrice)+' / m²':'—'],
   ['En pahalı brüt m²',expensive?expensive.code+' · '+formatPrice(expensive.grossUnitPrice)+' / m²':'—'],
   [],
   ['SIRALAMA','Daire','Blok','Kat','Tip','Net m²','Brüt m²','Satış Fiyatı','Brüt m² Birim Fiyat','Durum']
  ];
  exportExcel('HYB-fiyat-listesi.xlsx',summary[summary.length-1],rows,summary.slice(0,-1));
 }
 function exportReport(){
  const statuses=['Satışta','Görüşmede','Rezerve','Kapora Alındı','Satıldı','Toprak Sahibi'];
  exportExcel('HYB-satis-raporu.xlsx',['Durum','Daire Adedi','Liste Fiyati Toplami'],statuses.map(st=>[st,count(st),items.filter(x=>x.status===st).reduce((n,x)=>n+Number(x.sale_price||0),0)]));
 }
 if(!supabase)return <main className="setup"><section className="login"><h1>PENDİK 4091</h1><h2>Satış Takip Paneli</h2><p>Supabase bağlantı ayarları eksik.</p></section></main>;
 if(!session)return <main className="setup"><div className="auth-layout"><div className="auth-project"><ProjectFeature/></div><form className="login" onSubmit={login}><div className="eyebrow">HYB GROUP · PENDİK 4091 ADA 3 PARSEL</div><h1>Satış Paneli</h1><p className="muted">Yetkili kullanıcı girişi</p><label>E-posta<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required/></label><label>Şifre<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required/></label><button>Giriş yap</button>{error&&<p className="error">{error}</p>}</form></div></main>;
 const count=s=>items.filter(x=>x.status===s).length;
 return <><div className="app-shell">
 {mobileMenuOpen&&<button className="mobile-nav-backdrop" aria-label="Menüyü kapat" onClick={()=>setMobileMenuOpen(false)}/>}
 <aside className={"sidebar"+(mobileMenuOpen?" mobile-open":"")}>
  <div className="sidebar-brand"><div className="brand-mark">HYB</div><div><b>HYB GROUP</b><small>PROJE YÖNETİMİ</small></div></div>
  <div className="sidebar-caption">ÇALIŞMA ALANI</div>
  <nav className="side-nav">
   <button className={activePage==='overview'?'active':''} onClick={()=>{setActivePage('overview');setMobileMenuOpen(false)}}><span>⌂</span> Genel Bakış</button>
   <button className={activePage==='inventory'?'active':''} onClick={()=>{setActivePage('inventory');setMobileMenuOpen(false)}}><span>▦</span> Daire Envanteri</button>
   <button className={activePage==='floorplan'?'active':''} onClick={()=>{setActivePage('floorplan');setMobileMenuOpen(false)}}><span>⌗</span> Kat Planı</button>
   <button className={activePage==='3dmodel'?'active':''} onClick={()=>{setActivePage('3dmodel');setMobileMenuOpen(false)}}><span>◈</span> 3D Kat Modeli</button>
   <button className={activePage==='customers'?'active':''} onClick={()=>{setActivePage('customers');setMobileMenuOpen(false)}}><span>♙</span> Müşteriler <i>CRM</i></button>
   <button className={activePage==='requests'?'active':''} onClick={()=>{setActivePage('requests');setMobileMenuOpen(false)}}><span>⇄</span> Durum Talepleri {admin&&pending.length>0&&<i>{pending.length}</i>}</button>
   <div className="sidebar-caption">YÖNETİM</div>
   <button className={activePage==='pricing'?'active':''} onClick={()=>{setActivePage('pricing');setMobileMenuOpen(false)}}><span>₺</span> Fiyatlandırma</button>
   <button className={activePage==='performance'?'active':''} onClick={()=>{setActivePage('performance');setMobileMenuOpen(false)}}><span>▥</span> Satış Performansı</button>
   <button className={activePage==='premiumAudit'?'active':''} onClick={()=>{setActivePage('premiumAudit');setMobileMenuOpen(false)}}><span>⌗</span> Şerefiye Denetimi</button>
   <button className={activePage==='reports'?'active':''} onClick={()=>{setActivePage('reports');setMobileMenuOpen(false)}}><span>▤</span> Raporlar</button>
   {admin&&<button className={activePage==='history'?'active':''} onClick={()=>{setActivePage('history');setMobileMenuOpen(false)}}><span>◷</span> İşlem Geçmişi</button>}
  </nav>
  <div className="sidebar-bottom"><div className="sidebar-user">{profile?.avatar_url?<img className="avatar-image" src={profile.avatar_url} alt="Profil fotoğrafı"/>:<div className="avatar">{(profile?.full_name||'H').slice(0,1).toLocaleUpperCase('tr')}</div>}<div><b>{profile?.full_name||session.user.email}</b><small>{admin?'Yönetici':'Danışman'}</small></div></div><button className="sidebar-logout" onClick={()=>supabase.auth.signOut()}>Çıkış yap ↗</button></div>
 </aside>
 <div className="workspace">
  <header className="topbar"><button type="button" className="mobile-menu-toggle" onClick={()=>setMobileMenuOpen(v=>!v)} aria-label="Menüyü aç veya kapat">☰</button><div><div className="eyebrow">HYB GROUP · PENDİK 4091 ADA 3 PARSEL</div><b>{({overview:'Genel Bakış',inventory:'Daire Envanteri',customers:'Müşteri Yönetimi',requests:'Durum Talepleri',pricing:'Fiyatlandırma',performance:'Satış Performansı',premiumAudit:'Şerefiye Denetimi',reports:'Raporlar',history:'İşlem Geçmişi',floorplan:'Kat Planı','3dmodel':'3D Kat Modeli'})[activePage]}</b></div><div className="topbar-user">{profile?.full_name||session.user.email} <span>· {admin?'Yönetici':'Danışman'}</span></div></header>
  <main className="workspace-main">
   {error&&<div className="alert">{error}</div>}
   {activePage==='3dmodel'&&<section className="panel" style={{padding:0,overflow:'hidden',height:'calc(100vh - 150px)',minHeight:520}}><iframe title="199–202 kotu tam kat interaktif 3D modeli" src="/199-kot-tam-kat-3d.html" style={{display:'block',width:'100%',height:'100%',border:0,background:'#101719'}} allow="fullscreen"/></section>}
   {activePage==='overview'&&<>
    <section className="page-heading"><div><div className="eyebrow">PROJE YÖNETİMİ</div><h1>Satış operasyonları</h1><p>Projenin satış durumunu ve günlük operasyonları buradan takip et.</p></div><div className="page-tag"><span className="page-tag-dot"></span>Canlı portföy</div></section>
    <ProjectFeature/>
    <section className="stats">
     <button type="button" className="stat-card" onClick={()=>setStatusDetail({title:'Satışta olan daireler',statuses:['Satışta']})}><small>Satışta</small><strong>{count('Satışta')}</strong><span className="stat-hint">Daireleri görüntüle ↗</span></button>
     <button type="button" className="stat-card" onClick={()=>setStatusDetail({title:'Görüşmede olan daireler',statuses:['Görüşmede']})}><small>Görüşmede</small><strong>{count('Görüşmede')}</strong><span className="stat-hint">Daireleri görüntüle ↗</span></button>
     <button type="button" className="stat-card" onClick={()=>setStatusDetail({title:'Rezerve / Kapora',statuses:['Rezerve','Kapora Alındı']})}><small>Rezerve / Kapora</small><strong>{count('Rezerve')+count('Kapora Alındı')}</strong><span className="stat-hint">Durumları görüntüle ↗</span></button>
     <button type="button" className="stat-card" onClick={()=>setStatusDetail({title:'Satılan daireler',statuses:['Satıldı']})}><small>Satıldı</small><strong>{count('Satıldı')}</strong><span className="stat-hint">Daireleri görüntüle ↗</span></button>
    </section>
    <section className="stats secondary-stats"><div className="stat-card"><small>Toplam portföy</small><strong>{items.filter(x=>x.status!=='Toprak Sahibi').length}</strong></div><div className="stat-card"><small>Toprak sahibi</small><strong>{count('Toprak Sahibi')}</strong></div><div className="stat-card"><small>Bekleyen talep</small><strong>{pending.length}</strong></div><div className="stat-card"><small>Satış potansiyeli</small><strong>{formatPrice(items.filter(x=>x.status!=='Toprak Sahibi'&&x.status!=='Satıldı').reduce((n,x)=>n+Number(x.sale_price||0),0))}</strong></div></section>
    <section className="panel"><div className="section-title"><h2>Hızlı erişim</h2></div><div className="quick-links"><button onClick={()=>setActivePage('customers')}>+ Müşteri kaydı oluştur</button><button onClick={()=>setActivePage('inventory')}>Daire envanterini aç</button><button onClick={()=>setActivePage('reports')}>Satış raporlarını görüntüle</button></div></section>
   </>}
   {activePage==='inventory'&&<>
    <section className="page-heading"><div><div className="eyebrow">PORTFÖY YÖNETİMİ</div><h1>{inventoryTab==='shops'&&!ownerMode?'Dükkan envanteri':'Daire envanteri'}</h1><p>Konut ve ticari alan portföylerini ayrı sekmelerden yönet.</p></div></section>
    <div className="inventory-tabs" role="tablist" aria-label="Portföy türü"><button type="button" role="tab" aria-selected={inventoryTab==='homes'&&!ownerMode} className={inventoryTab==='homes'&&!ownerMode?'active':''} onClick={()=>{setInventoryTab('homes');setOwnerMode(false);setQuery('');setFilter('');setBlock('')}}>Konutlar <span>{items.filter(x=>x.unit_type!=='Dükkan'&&x.status!=='Toprak Sahibi').length}</span></button><button type="button" role="tab" aria-selected={inventoryTab==='shops'&&!ownerMode} className={inventoryTab==='shops'&&!ownerMode?'active':''} onClick={()=>{setInventoryTab('shops');setOwnerMode(false);setQuery('');setFilter('');setBlock('')}}>Dükkanlar <span>{items.filter(x=>x.unit_type==='Dükkan'&&x.status!=='Toprak Sahibi').length}</span></button></div>
    <section className="panel"><div className="toolbar inventory-toolbar"><input className="inventory-search" placeholder={ownerMode?'Malik adı soyadı, daire veya tip ara...':inventoryTab==='shops'?'Dükkan, blok veya kat ara...':'Daire, blok veya tip ara...'} value={query} onChange={e=>setQuery(e.target.value)}/><div className="inventory-filter-row"><select value={block} onChange={e=>setBlock(e.target.value)}><option value="">Tüm bloklar</option><option value="A Blok">A Blok</option><option value="B Blok">B Blok</option></select><select value={filter} disabled={ownerMode} onChange={e=>setFilter(e.target.value)}><option value="">Tüm durumlar</option>{STATUSES.map(v=><option key={v}>{v}</option>)}</select></div><select className="inventory-price-sort" value={priceSort} onChange={e=>setPriceSort(e.target.value)}><option value="">Fiyat sıralama</option><option value="high">En yüksek fiyat</option><option value="low">En düşük fiyat</option></select>{admin&&<button type="button" className={'owner-toggle'+(ownerMode?' active':'')} onClick={()=>setOwnerMode(v=>!v)}>{ownerMode?'Normal Envantere Dön':'Toprak Sahipleri'}</button>}</div>
     <div className="tablewrap inventory-tablewrap"><table className="inventory-table"><thead><tr><th>Daire</th>{admin&&ownerMode?<th>Malik</th>:null}<th>Kat</th><th>Tip</th><th>Net m²</th><th>Brüt m²</th><th>Satış Fiyatı</th><th>Durum</th>{admin&&!ownerMode?<th>Danışman ata</th>:!admin?<th>İşlem</th>:null}</tr></thead><tbody>{shown.map(x=><tr key={x.id}><td className="apartment-cell" onClick={()=>setApartmentDetail(x)} role="button" tabIndex={0} onKeyDown={e=>{if(e.key==='Enter'||e.key===' ')setApartmentDetail(x)}}><div className="unit-mobile-id"><small>DAİRE</small><b>{x.unit_type==='Dükkan'?(x.unit_no||x.code):x.unit_type==='Kapıcı Dairesi'?`${String(x.block||'').replace(/\s*Blok/i,'').trim()} - Kapıcı`:`${String(x.block||'').replace(/\s*Blok/i,'').trim()} - ${Number(x.unit_no)}`}</b></div><div className="unit-mobile-areas"><span><small>NET M²</small><b>{x.net_area??'—'}</b></span><span><small>BRÜT M²</small><b>{x.gross_area??'—'}</b></span></div></td>{admin&&ownerMode?<td className="owner-name-cell"><b>{x.owner_name||'—'}</b></td>:null}<td className="floor-cell" data-label="Kat">{x.floor||'—'}</td><td className="type-cell" data-label="Tip">{x.unit_type||'—'}{Number(x.terrace_area)>0&&<small className="terrace-label">{Number(x.terrace_area).toLocaleString('tr-TR')} m² teras</small>}</td><td className="net-cell" data-label="Net m²">{x.net_area??'—'}</td><td className="gross-cell" data-label="Brüt m²">{x.gross_area??'—'}</td><td className={x.status==='Kapora Alındı'?'price-cell has-deposit':'price-cell'} data-label="Satış fiyatı"><div className="price-main"><small>SATIŞ FİYATI</small><b>{formatPrice(x.sale_price)}</b></div>{x.status==='Kapora Alındı'&&<div className="deposit-inline"><small>KAPORA</small><b>{formatPrice(x.deposit_amount)}</b></div>}{(x.status==='Satıldı'||x.status==='Kapora Alındı')&&<div className="sold-customer-inline"><small>SATIN ALAN</small><b>{[x.customer_first_name,x.customer_last_name].filter(Boolean).join(' ')||'—'}</b><small>TELEFON</small><a href={x.customer_phone?'tel:'+x.customer_phone:undefined}>{x.customer_phone||'—'}</a></div>}</td><td className="status-cell" data-label="Durum">{admin&&!ownerMode?<select value={x.status} onChange={e=>e.target.value==='Satışta'?adminChange(x.id,e.target.value):startCustomerStatus(x,e.target.value)}>{['Toprak Sahibi',...STATUSES].map(v=><option key={v}>{v}</option>)}</select>:<span className="status-label">{x.status}</span>}</td>{admin&&!ownerMode?<td className="assign-cell" data-label="Danışman"><select value={assignments.find(a=>a.apartment_id===x.id)?.advisor_id||''} onChange={e=>assign(x.id,e.target.value)}><option value="">Atanmamış / kaldır</option>{users.filter(u=>u.role==='advisor').map(u=><option key={u.id} value={u.id}>{u.full_name||u.email}</option>)}</select></td>:!admin?<td className="action-cell" data-label="İşlem"><button className="small" disabled={requests.some(r=>r.apartment_id===x.id&&r.request_status==='pending')} onClick={()=>{setSelected(x);setNewStatus(x.status)}}>Durum talep et</button></td>:null}</tr>)}</tbody></table>{!shown.length&&<p className="empty">Bu filtreye uygun daire bulunamadı.</p>}</div><div className="foot">{loading?'Yükleniyor…':shown.length+' daire gösteriliyor'}</div></section>
   </>}
   {activePage==='floorplan'&&(()=>{
    const blockItems=items.filter(x=>String(x.block||'').trim()===planBlock&&x.unit_type!=='Dükkan');
    const floors=[...new Set(blockItems.map(x=>String(x.floor||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'tr',{numeric:true}));
    const currentFloor=planFloor&&floors.includes(planFloor)?planFloor:(floors[0]||'');
    const floorSheetPages={
      'A Blok':{'3. Bodrum':6,'2. Bodrum':7,'1. Bodrum':8,'Zemin':9,'1. Kat':10,'2. Kat':10,'3. Kat':11,'4. Kat':12,'5. Kat':12,'6. Kat':12,'7. Kat':12,'8. Kat':12,'9. Kat':13},
      'B Blok':{'2. Bodrum':1,'1. Bodrum':2,'Zemin':3,'1. Kat':4,'2. Kat':5,'3. Kat':6,'4. Kat':7,'5. Kat':8,'6. Kat':9,'7. Kat':10,'8. Kat':10,'9. Kat':11}
    };
    const floorLabel=currentFloor;
    const sheetPage=floorSheetPages[planBlock]?.[floorLabel.replace(' Kat',' Kat').replace(' Bodrum',' Bodrum')];
    const floorItems=blockItems.filter(x=>String(x.floor||'').trim()===currentFloor).sort((a,b)=>String(a.code||a.unit_no).localeCompare(String(b.code||b.unit_no),'tr',{numeric:true}));
    return <><section className="page-heading"><div><div className="eyebrow">MİMARİ PROJE · 4091 ADA 3 PARSEL</div><h1>Kat planı ve daire seçimi</h1><p>Blok ve kat seç; daireye dokunarak mevcut satış kartını aç.</p></div></section>
     <section className="panel floorplan-panel">
      <div className="floorplan-controls"><div className="floorplan-blocks"><button className={planBlock==='A Blok'?'selected':''} onClick={()=>{setPlanBlock('A Blok');setPlanFloor('')}}>A BLOK</button><button className={planBlock==='B Blok'?'selected':''} onClick={()=>{setPlanBlock('B Blok');setPlanFloor('')}}>B BLOK</button></div>
       <label>Kat<select value={currentFloor} onChange={e=>setPlanFloor(e.target.value)}>{floors.map(f=><option key={f} value={f}>{f}</option>)}</select></label>
      </div>
      <div className="floorplan-summary"><b>{planBlock} · {currentFloor||'Kat seçilmedi'}</b><span>{floorItems.length} bağımsız bölüm</span></div>
      <div className="floorplan-visual">
       <div className="floorplan-visual-head"><div><b>{planBlock} · {currentFloor} yerleşimi</b><span>{sheetPage?'Mimari uygulama projesi · Pafta sayfa '+sheetPage:'Bu kat için pafta eşleşmesi bulunamadı'}</span></div><small>ENVANTER</small></div>
       <div className="floorplan-tile-grid">{floorItems.map(x=><button type="button" key={x.id} onClick={()=>setApartmentDetail(x)} className={'floorplan-tile '+(x.status==='Satıldı'?'sold':x.status==='Toprak Sahibi'?'owner':x.status==='Rezerve'||x.status==='Kapora Alındı'?'reserved':'available')}><b>{x.code||x.unit_no}</b><span>{x.unit_type||'Konut'}</span><i>{x.status==='Toprak Sahibi'?'T.S. ('+(x.owner_name||'Malik bilgisi yok')+')':(x.status||'Durum yok')}</i></button>)}</div>
       <p className="floorplan-note">Seçilen kattaki tüm bağımsız bölümler canlı envanter kayıtlarıyla eşleştirilmiştir. Daireye dokunarak mevcut detay kartını aç. Bu görünüm şematiktir; mimari paftanın birebir çizimi değildir.</p>
      </div>
      <div className="floorplan-units">{floorItems.map(x=><button type="button" key={x.id} className="floorplan-unit" onClick={()=>setApartmentDetail(x)}><span className="floorplan-unit-code">{x.code||x.unit_no}</span><span>{x.unit_type||'Konut'} · {x.net_area??'—'} m² net</span><strong>{formatPrice(x.sale_price)}</strong><i className={'floorplan-status '+(x.status==='Satıldı'?'sold':x.status==='Toprak Sahibi'?'owner':x.status==='Rezerve'||x.status==='Kapora Alındı'?'reserved':'available')}>{x.status==='Toprak Sahibi'?'T.S. ('+(x.owner_name||'Malik bilgisi yok')+')':x.status}</i></button>)}</div>
      {!floorItems.length&&<p className="muted">Bu katta listelenecek daire bulunamadı. Blok veya kat bilgisini kontrol et.</p>}
      <p className="floorplan-note">Daire kartları canlı envanter kayıtlarından beslenir. Bir daire seçildiğinde fiyat, m², durum ve müşteri bilgileri mevcut daire kartında açılır.</p>
     </section></>;
   })()}
   {activePage==='customers'&&<CRM supabase={supabase} session={session} profile={profile} admin={admin} users={users} items={items}/>}
   {activePage==='requests'&&<>
    <section className="page-heading"><div><div className="eyebrow">OPERASYON</div><h1>Durum talepleri</h1><p>Daire durum değişikliklerini ve danışman bildirimlerini incele.</p></div></section>
    {admin?<section className="panel"><div className="section-title"><h2>Onay bekleyen talepler</h2><span className="count">{pending.length}</span></div>{pending.length?<div className="tablewrap"><table><thead><tr><th>Daire</th><th>Danışman</th><th>Mevcut</th><th>Talep</th><th>Müşteri</th><th>Telefon</th><th>Açıklama</th><th>İşlem</th></tr></thead><tbody>{pending.map(r=><tr key={r.id}><td>{r.apartment_code}</td><td>{r.requested_by_name||'—'}</td><td>{r.old_status}</td><td>{r.new_status}</td><td>{r.customer_name||'—'}</td><td>{r.customer_phone||'—'}</td><td>{r.note||'—'}</td><td><div className="actions"><button onClick={()=>reviewRequest(r.id,'approved')}>Onayla</button><button className="danger" onClick={()=>reviewRequest(r.id,'rejected')}>Reddet</button></div></td></tr>)}</tbody></table></div>:<p className="muted">Bekleyen talep yok.</p>}</section>:<section className="panel"><h2>Durum taleplerim</h2>{requests.length?<div className="tablewrap"><table><thead><tr><th>Daire</th><th>Talep</th><th>Müşteri</th><th>Telefon</th><th>Açıklama</th><th>Durum</th><th>Yönetici notu</th><th>Tarih</th></tr></thead><tbody>{requests.map(r=><tr key={r.id}><td>{r.apartment_code}</td><td>{r.old_status} → {r.new_status}</td><td>{r.customer_name||'—'}</td><td>{r.customer_phone||'—'}</td><td>{r.note||'—'}</td><td>{r.request_status==='pending'?'Bekliyor':r.request_status==='approved'?'Onaylandı':'Reddedildi'}</td><td>{r.admin_note||'—'}</td><td>{new Date(r.created_at).toLocaleString('tr-TR')}</td></tr>)}</tbody></table></div>:<p className="muted">Henüz durum talebiniz yok.</p>}</section>}
   </>}
   {activePage==='pricing'&&(()=>{const ranked=priceRankedItems();const cheapest=ranked[0],expensive=ranked[ranked.length-1];return <><section className="page-heading"><div><div className="eyebrow">GELİR YÖNETİMİ</div><h1>Fiyatlandırma</h1><p>125.000 TL/brüt m² ortak baz fiyatı üzerine cephe, manzara, kot ve ek şerefiyeler otomatik eklenir.</p></div></section><section className="stats"><div className="stat-card"><small>Baz brüt m² fiyatı</small><strong>{formatPrice(125000)}</strong><span>Şerefiye öncesi ortak başlangıç fiyatı</span></div><div className="stat-card"><small>En ucuz brüt m²</small><strong>{cheapest?formatPrice(cheapest.grossUnitPrice):'—'}</strong><span>{cheapest?cheapest.code+' · '+cheapest.gross_area+' m² brüt':'Fiyat girilmiş daire yok'}</span></div><div className="stat-card"><small>En pahalı brüt m²</small><strong>{expensive?formatPrice(expensive.grossUnitPrice):'—'}</strong><span>{expensive?expensive.code+' · '+expensive.gross_area+' m² brüt':'Fiyat girilmiş daire yok'}</span></div><div className="stat-card"><small>Satış potansiyeli</small><strong>{formatPrice(items.filter(x=>x.status!=='Toprak Sahibi'&&x.status!=='Satıldı').reduce((n,x)=>n+Number(x.sale_price||0),0))}</strong></div><div className="stat-card"><small>Satılan portföy değeri</small><strong>{formatPrice(items.filter(x=>x.status==='Satıldı').reduce((n,x)=>n+Number(x.sale_price||0),0))}</strong></div><div className="stat-card"><small>Ortalama liste fiyatı</small><strong>{formatPrice(items.filter(x=>x.status!=='Toprak Sahibi'&&Number(x.sale_price)>0).reduce((n,x)=>n+Number(x.sale_price),0)/Math.max(1,items.filter(x=>x.status!=='Toprak Sahibi'&&Number(x.sale_price)>0).length))}</strong></div></section><section className="panel"><div className="section-title"><h2>Brüt m² birim fiyat sıralaması</h2><div className="actions"><button type="button" className="ghost" onClick={load}>Fiyatları yenile ↻</button><button type="button" className="ghost" onClick={exportPrices}>Excel indir</button></div></div><div className="tablewrap"><table><thead><tr><th>Sıra</th><th>Daire</th><th>Kat</th><th>Net m²</th><th>Brüt m²</th><th>Satış fiyatı</th><th>Fiyat / brüt m²</th><th>Durum</th></tr></thead><tbody>{ranked.map((x,i)=><tr key={x.id}><td>{i+1}</td><td><b>{x.code}</b></td><td>{x.floor||'—'}</td><td>{x.net_area||'—'}</td><td>{x.gross_area||'—'}</td><td>{admin?<form className="inline-price-form" onSubmit={e=>{e.preventDefault();savePrice(x.id,e.currentTarget.elements.price.value)}}><input name="price" type="number" min="0" step="0.01" defaultValue={x.sale_price??''} placeholder="Fiyat gir"/><button type="submit" className="small">Kaydet</button></form>:formatPrice(x.sale_price)}</td><td>{formatPrice(x.grossUnitPrice)}</td><td>{x.status}</td></tr>)}</tbody></table></div><div className="foot">{admin?'Fiyatı değiştirmek için tutarı düzenleyip Kaydet’e bas.':'Fiyat listesi görüntüleme modu.'} · En ucuzdan en pahalıya brüt m² birim fiyatı.</div></section><section className="panel"><div className="section-title"><h2>Blok bazında fiyat karşılaştırması</h2></div><div className="tablewrap"><table><thead><tr><th>Blok</th><th>Satılabilir daire</th><th>Ortalama brüt m² fiyatı</th><th>En düşük brüt m²</th><th>En yüksek brüt m²</th><th>Toplam satış potansiyeli</th></tr></thead><tbody>{['A Blok','B Blok'].map(b=>{const group=ranked.filter(x=>x.block===b);const values=group.map(x=>x.grossUnitPrice);return <tr key={b}><td><b>{b}</b></td><td>{group.length}</td><td>{formatPrice(values.length?values.reduce((n,v)=>n+v,0)/values.length:0)}</td><td>{formatPrice(values.length?Math.min(...values):0)}</td><td>{formatPrice(values.length?Math.max(...values):0)}</td><td>{formatPrice(group.reduce((n,x)=>n+Number(x.sale_price||0),0))}</td></tr>})}</tbody></table></div><div className="foot">Karşılaştırma, Toprak Sahibi ve fiyatı bulunmayan daireler hariç tutularak güncel liste fiyatları üzerinden hesaplanır.</div></section></>;})()}
   {activePage==='premiumAudit'&&(()=>{const rows=items.filter(x=>x.unit_type!=='Dükkan'&&(premiumOwnerMode?x.status==='Toprak Sahibi':x.status!=='Toprak Sahibi')).map(x=>{const kot=Math.pow(1.003,Math.max((Number(x.elevation_m??172)-172)/3,0));const base=Number(x.base_unit_price||125000);const gross=Number(x.gross_area||0);const frontage=Number(x.frontage_factor||0);const view=Number(x.view_factor||0);const extra=Number(x.extra_premium||0);const terrace=Number(x.terrace_area||0)*base*Number(x.terrace_factor||0);const preKot=x.code==='A-104'?(gross*base*(1+frontage+view)*(1+extra)+terrace):(gross*base*(1+frontage+view+extra)+terrace);const note=String(x.workbook_note||x.location_note||'').trim();const reason=note.split('|').map(v=>v.trim()).filter(Boolean).filter(v=>/ek şerefiye|ek prim|bahçe şerefiyesi|panoramik|teras|özel fiyatlama|manzara primi|havalimanı/i.test(v)).join(' · ');return {...x,totalPremium:(1+frontage+view+extra)*kot-1,calculated:preKot*kot,extraReason:reason||(extra>0?'Ek prim yüzdesi kayıtlı; açıklama notu girilmemiş.':'Ek prim uygulanmamış.')}}).sort((a,b)=>a.code.localeCompare(b.code,'tr',{numeric:true}));const filtered=rows.filter(x=>!premiumSearch.trim()||x.code.toLocaleLowerCase('tr').includes(premiumSearch.trim().toLocaleLowerCase('tr'))||(premiumOwnerMode&&String(x.owner_name||'').toLocaleLowerCase('tr').includes(premiumSearch.trim().toLocaleLowerCase('tr'))));return <><section className="page-heading"><div><div className="eyebrow">FİYAT KONTROLÜ</div><h1>Şerefiye denetimi</h1><p>Her dairenin fiyatına etki eden kat, cephe, manzara ve ek primler ayrı ayrı kontrol edilir.</p></div><div className="actions"><button type="button" className={premiumOwnerMode?"primary":"ghost"} onClick={()=>{setPremiumOwnerMode(v=>!v);setPremiumSearch("");}}>{premiumOwnerMode?"Satış Portföyüne Dön":"Toprak Sahipleri"}</button><button className="ghost" onClick={load}>Verileri yenile ↻</button></div></section><section className="stats"><div className="stat-card"><small>Kontrol edilen konut</small><strong>{rows.length}</strong></div><div className="stat-card"><small>En yüksek toplam prim</small><strong>{formatPercent(Math.max(0,...rows.map(x=>x.totalPremium)))}</strong></div><div className="stat-card"><small>Prim toplamı olmayan</small><strong>{rows.filter(x=>x.totalPremium===0).length}</strong></div><div className="stat-card"><small>Fiyat farkı kontrolü</small><strong>{rows.filter(x=>Math.abs(Number(x.sale_price||0)-x.calculated)>1).length===0?'Temiz':'Kontrol gerekli'}</strong></div></section><section className="panel"><div className="section-title"><div><h2>{premiumOwnerMode?"Toprak Sahibi Daireleri – Şerefiye Denetimi":"Daire bazında katsayı tablosu"}</h2><span className="foot">Cephe, manzara ve ek şerefiyeler önce hesaplanır; kot katsayısı bu tutara bileşik olarak uygulanır. Teras bedeli de kot katsayısına dahildir.</span></div><input className="premium-search" type="search" value={premiumSearch} onChange={e=>setPremiumSearch(e.target.value)} placeholder={premiumOwnerMode?"Daire veya malik adı ara...":"Daire ara (örn. A-021, B-046)"} aria-label="Şerefiye denetiminde daire veya malik ara"/></div><div className="tablewrap"><table><thead><tr><th>Daire</th>{premiumOwnerMode&&<th>Malik adı soyadı</th>}<th>Durum</th><th>Kot</th><th>Cephe</th><th>Manzara</th><th>Ek prim / nedeni</th><th>Toplam prim</th><th>Brüt m²</th><th>Hesaplanan fiyat</th><th>Veritabanı fiyatı</th><th>Kontrol</th></tr></thead><tbody>{filtered.map(x=><tr key={x.id}><td><b>{x.code}</b></td>{premiumOwnerMode&&<td><b>{x.owner_name||'—'}</b></td>}<td>{x.status}</td><td>{formatPercent(x.floor_premium)}</td><td>{formatPercent(x.frontage_factor)}</td><td>{formatPercent(x.view_factor)}</td><td><b>{formatPercent(x.extra_premium)}</b><div className="premium-reason">{x.extraReason}</div></td><td><b>{formatPercent(x.totalPremium)}</b></td><td>{x.gross_area??'—'}</td><td>{formatPrice(x.calculated)}</td><td>{formatPrice(x.sale_price)}</td><td>{Math.abs(Number(x.sale_price||0)-x.calculated)<=1?'Uyumlu':'Fark var'}</td></tr>)}</tbody></table></div><div className="foot">{filtered.length} / {rows.length} daire gösteriliyor. Ek prim açıklaması daire kaydındaki not alanından alınır; açıklama yoksa ayrıca belirtilir. {premiumOwnerMode?'Yalnızca Toprak Sahibi statüsündeki daireler gösterilir.':'Toprak Sahibi daireleri ayrı sekmede görüntülenir; satış portföyü hesabına dahil edilmez.'}</div></section></>;})()}
   {activePage==='performance'&&<><section className="page-heading"><div><div className="eyebrow">EKİP YÖNETİMİ</div><h1>Danışman performansı</h1><p>Danışman atamaları ve portföy durumları.</p></div></section><section className="panel"><div className="tablewrap"><table><thead><tr><th>Danışman</th><th>Atanan daire</th><th>Görüşmede</th><th>Rezerve / Kapora</th><th>Satıldı</th><th>Portföy değeri</th></tr></thead><tbody>{users.filter(u=>u.role==='advisor').map(u=>{const ids=assignments.filter(a=>a.advisor_id===u.id).map(a=>a.apartment_id);const owned=items.filter(a=>ids.includes(a.id));return <tr key={u.id}><td><b>{u.full_name||u.email}</b></td><td>{owned.length}</td><td>{owned.filter(a=>a.status==='Görüşmede').length}</td><td>{owned.filter(a=>['Rezerve','Kapora Alındı'].includes(a.status)).length}</td><td>{owned.filter(a=>a.status==='Satıldı').length}</td><td>{formatPrice(owned.reduce((n,a)=>n+Number(a.sale_price||0),0))}</td></tr>})}</tbody></table></div></section></>}
   {activePage==='reports'&&<><section className="page-heading"><div><div className="eyebrow">YÖNETİM RAPORLARI</div><h1>Raporlar</h1><p>Güncel portföy özeti ve satış durumu dağılımı.</p></div></section><section className="stats"><div className="stat-card"><small>Toplam portföy</small><strong>{items.filter(x=>x.status!=='Toprak Sahibi').length}</strong></div><div className="stat-card"><small>Satılan daire</small><strong>{count('Satıldı')}</strong></div><div className="stat-card"><small>Satış oranı</small><strong>{(count('Satıldı')/Math.max(1,items.filter(x=>x.status!=='Toprak Sahibi').length)*100).toFixed(1)}%</strong></div><div className="stat-card"><small>Kalan satış potansiyeli</small><strong>{formatPrice(items.filter(x=>!['Toprak Sahibi','Satıldı'].includes(x.status)).reduce((n,x)=>n+Number(x.sale_price||0),0))}</strong></div></section><section className="panel"><div className="section-title"><h2>Durum dağılımı</h2><button type="button" className="ghost" onClick={exportReport}>Excel raporu indir</button></div><div className="report-bars">{['Satışta','Görüşmede','Rezerve','Kapora Alındı','Satıldı','Toprak Sahibi'].map(st=><div className="report-row" key={st}><span>{st}</span><div><i style={{width:(count(st)/Math.max(1,items.length)*100)+'%'}}/></div><b>{count(st)}</b></div>)}</div></section></>}
   {activePage==='history'&&admin&&<section className="panel"><h2>Son durum değişiklikleri</h2>{history.length?<div className="tablewrap"><table><thead><tr><th>Daire</th><th>Eski durum</th><th>Yeni durum</th><th>İşlemi yapan</th><th>Tarih</th></tr></thead><tbody>{history.map(h=><tr key={h.id}><td>{h.apartment_code}</td><td>{h.old_status||'—'}</td><td>{h.new_status}</td><td>{h.changed_by_name||'—'}</td><td>{new Date(h.changed_at).toLocaleString('tr-TR')}</td></tr>)}</tbody></table></div>:<p className="muted">Henüz işlem kaydı yok.</p>}</section>}
  </main>
 </div>
 </div>
 {statusDetail&&<div className="modal-backdrop status-detail-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setStatusDetail(null)}} role="presentation">
   <section className="request-modal status-detail-modal" role="dialog" aria-modal="true" aria-labelledby="status-detail-title">
    <div className="section-title">
     <div><div className="eyebrow">DAİRE DURUM DETAYI</div><h2 id="status-detail-title">{statusDetail.title}</h2><p className="muted">{items.filter(x=>statusDetail.statuses.includes(x.status)).length} daire listeleniyor</p></div>
     <button type="button" className="ghost close" aria-label="Kapat" onClick={()=>setStatusDetail(null)}>×</button>
    </div>
    {items.filter(x=>statusDetail.statuses.includes(x.status)).length?
     <div className="tablewrap status-detail-table"><table>
      <thead><tr><th>Daire</th><th>Kat</th><th>Tip</th><th>Brüt m²</th><th>Net m²</th><th>Satış fiyatı</th><th>Durum</th></tr></thead>
      <tbody>{items.filter(x=>statusDetail.statuses.includes(x.status)).sort((a,b)=>(a.code||'').localeCompare(b.code||'','tr')).map(x=><tr key={x.id}>
       <td><b>{x.code||`${x.block} · ${x.unit_no}`}</b></td>
       <td>{x.floor??'—'}</td><td>{x.unit_type??'—'}</td>
       <td>{x.gross_area??'—'}</td><td>{x.net_area??'—'}</td>
       <td className="price-cell">{formatPrice(x.sale_price)}</td>
       <td><span className="status-label">{x.status}</span></td>
      </tr>)}</tbody>
     </table></div>
     :<div className="empty status-empty">Bu durumda kayıtlı daire bulunmuyor.</div>}
    <div className="modal-actions"><button type="button" className="ghost" onClick={()=>setStatusDetail(null)}>Kapat</button></div>
   </section>
  </div>}
 {statusCustomerApartment&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setStatusCustomerApartment(null)}}><form className="request-modal customer-status-modal" onSubmit={saveCustomerStatus}><div className="section-title"><div><div className="eyebrow">DAİRE MÜŞTERİ KAYDI</div><h2>{statusCustomerApartment.code||statusCustomerApartment.unit_no}</h2><p className="muted">Yeni durum: {statusCustomerApartment.pendingStatus}</p></div><button type="button" className="ghost close" onClick={()=>setStatusCustomerApartment(null)}>×</button></div><p className="muted">Bu durum için müşteri bilgilerini gir. Kayıt doğrudan bu daireye bağlanacak.</p><label>Ad <b className="required">*</b><input required value={customerFirstName} onChange={e=>setCustomerFirstName(e.target.value)} autoComplete="given-name" placeholder="Müşteri adı"/></label><label>Soyad <b className="required">*</b><input required value={customerLastName} onChange={e=>setCustomerLastName(e.target.value)} autoComplete="family-name" placeholder="Müşteri soyadı"/></label><label>Telefon <b className="required">*</b><input required type="tel" value={customerPhone} onChange={e=>setCustomerPhone(e.target.value)} autoComplete="tel" placeholder="05xx xxx xx xx"/></label><label>E-posta<input type="email" value={customerEmail} onChange={e=>setCustomerEmail(e.target.value)} placeholder="İsteğe bağlı"/></label><label>Not<textarea value={customerNote} onChange={e=>setCustomerNote(e.target.value)} placeholder="Görüşme / kapora / satış notu..."/></label>{statusCustomerApartment.pendingStatus==='Kapora Alındı'&&<label>Kapora tutarı <b className="required">*</b><input required type="text" inputMode="decimal" value={depositAmount} onChange={e=>setDepositAmount(e.target.value)} placeholder="Örn. 500.000"/></label>}<div className="modal-actions"><button type="button" className="ghost" onClick={()=>setStatusCustomerApartment(null)}>Vazgeç</button><button type="submit">Durumu ve müşteriyi kaydet</button></div></form></div>}
 {apartmentDetail&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setApartmentDetail(null)}}><section className="request-modal apartment-customer-detail"><div className="section-title"><div><div className="eyebrow">DAİRE KAYDI</div><h2>{apartmentDetail.code||apartmentDetail.unit_no}</h2></div><button type="button" className="ghost close" onClick={()=>setApartmentDetail(null)}>×</button></div>{{String(apartmentDetail.block||'').toLocaleUpperCase('tr-TR').includes('A')&&[21,31,41,51,61,71,81,91].includes(Number(apartmentDetail.unit_no))?<><div style={{display:"flex",gap:8,margin:"12px 0 16px"}}><button type="button" className={a21PlanTab==="plan"?"":"ghost"} onClick={()=>setA21PlanTab("plan")} style={{flex:1}}>DAİRE PLANI</button><button type="button" className={a21PlanTab==="info"?"":"ghost"} onClick={()=>setA21PlanTab("info")} style={{flex:1}}>DAİRE BİLGİLERİ</button></div>{a21PlanTab==="plan"?<div style={{display:"flex",flexDirection:"column",gap:10}}><div onWheel={e=>{e.preventDefault();setA21PlanZoom(z=>Math.max(1,Math.min(3,Number((z+(e.deltaY<0?0.15:-0.15)).toFixed(2)))));}} style={{height:"min(68vh,720px)",minHeight:280,overflow:"auto",background:"#101412",borderRadius:14,border:"1px solid #3b4842",touchAction:"pan-x pan-y",overscrollBehavior:"contain"}}>{a21PlanSrc?<img src={a21PlanSrc} alt="A Blok 21–91 daire planı" draggable="false" style={{display:"block",width:(a21PlanZoom*100)+"%",maxWidth:"none",height:"auto",userSelect:"none"}}/>:<div style={{padding:12,color:"#c8c0ae",fontSize:12}}>Daire planı yükleniyor…</div>}</div><div style={{display:"flex",alignItems:"center",justifyContent:"center",gap:10}}><button type="button" className="ghost" onClick={()=>setA21PlanZoom(z=>Math.max(1,Number((z-0.25).toFixed(2))))}>−</button><span style={{fontSize:13,minWidth:54,textAlign:"center"}}>{Math.round(a21PlanZoom*100)}%</span><button type="button" className="ghost" onClick={()=>setA21PlanZoom(z=>Math.min(3,Number((z+0.25).toFixed(2))))}>+</button><button type="button" className="ghost" onClick={()=>setA21PlanZoom(1)}>Sığdır</button></div><p className="muted" style={{textAlign:"center",fontSize:12,margin:0}}>Yakınlaştırınca planı kaydırarak inceleyebilirsin.</p></div>:<div><div className="detail-grid"><div><small>DURUM</small><b>{apartmentDetail.status}</b></div><div><small>KAT</small><b>{apartmentDetail.floor||'—'}</b></div><div><small>TİP</small><b>{apartmentDetail.unit_type||'—'}</b></div><div><small>NET / BRÜT</small><b>{apartmentDetail.net_area??'—'} / {apartmentDetail.gross_area??'—'} m²</b></div></div>{(apartmentDetail.frontage_selection||apartmentDetail.view_type||apartmentDetail.location_note||apartmentDetail.elevation_m!==null&&apartmentDetail.elevation_m!==undefined)&&<><h3>Cephe ve şerefiye bilgileri</h3><div className="detail-grid"><div><small>CEPHE SINIFI</small><b>{apartmentDetail.frontage_selection||'—'}</b></div><div><small>CEPHE KATSAYISI</small><b>{formatPercent(apartmentDetail.frontage_factor)}</b></div><div><small>MANZARA</small><b>{apartmentDetail.view_type||'—'}</b></div><div><small>MANZARA KATSAYISI</small><b>{formatPercent(apartmentDetail.view_factor)}</b></div><div><small>DÖŞEME KOTU</small><b>{apartmentDetail.elevation_m??'—'} m</b></div><div><small>KOT ŞEREFİYESİ</small><b>{formatPercent(apartmentDetail.floor_premium)}</b></div><div><small>KAT GRUBU</small><b>{apartmentDetail.floor_group||'—'}</b></div></div>{apartmentDetail.location_note&&<p className="muted">{apartmentDetail.location_note}</p>}</>}<h3>Fiyat ve teras bilgileri</h3>{Number(apartmentDetail.terrace_area)>0&&<div className="detail-grid"><div><small>TERAS ALANI</small><b>{Number(apartmentDetail.terrace_area).toLocaleString('tr-TR')} m²</b></div><div><small>TERAS KATSAYISI</small><b>{formatPercent(apartmentDetail.terrace_factor)}</b></div><div><small>TERAS BEDELİ</small><b>{formatPrice(apartmentDetail.terrace_price)}</b></div></div>}<div className="detail-grid"><div><small>TOPLAM SATIŞ FİYATI</small><b>{formatPrice(apartmentDetail.sale_price)}</b></div></div><h3>Müşteri bilgileri</h3>{apartmentDetail.customer_first_name||apartmentDetail.customer_last_name||apartmentDetail.customer_phone?<div className="customer-detail-fields"><p><small>AD SOYAD</small><b>{[apartmentDetail.customer_first_name,apartmentDetail.customer_last_name].filter(Boolean).join(' ')||'—'}</b></p><p><small>TELEFON</small><b>{apartmentDetail.customer_phone||'—'}</b></p>{apartmentDetail.customer_email&&<p><small>E-POSTA</small><b>{apartmentDetail.customer_email}</b></p>}{apartmentDetail.status==='Kapora Alındı'&&<p><small>KAPORA TUTARI</small><b>{formatPrice(apartmentDetail.deposit_amount)}</b></p>}{apartmentDetail.customer_note&&<p><small>NOT</small>{apartmentDetail.customer_note}</p>}</div>:<p className="muted">Bu daireye henüz müşteri kaydedilmemiş.</p>}<div className="modal-actions"><button type="button" onClick={()=>setApartmentDetail(null)}>Kapat</button></div></div>}</>:<div><div className="detail-grid"><div><small>DURUM</small><b>{apartmentDetail.status}</b></div><div><small>KAT</small><b>{apartmentDetail.floor||'—'}</b></div><div><small>TİP</small><b>{apartmentDetail.unit_type||'—'}</b></div><div><small>NET / BRÜT</small><b>{apartmentDetail.net_area??'—'} / {apartmentDetail.gross_area??'—'} m²</b></div></div>{(apartmentDetail.frontage_selection||apartmentDetail.view_type||apartmentDetail.location_note||apartmentDetail.elevation_m!==null&&apartmentDetail.elevation_m!==undefined)&&<><h3>Cephe ve şerefiye bilgileri</h3><div className="detail-grid"><div><small>CEPHE SINIFI</small><b>{apartmentDetail.frontage_selection||'—'}</b></div><div><small>CEPHE KATSAYISI</small><b>{formatPercent(apartmentDetail.frontage_factor)}</b></div><div><small>MANZARA</small><b>{apartmentDetail.view_type||'—'}</b></div><div><small>MANZARA KATSAYISI</small><b>{formatPercent(apartmentDetail.view_factor)}</b></div><div><small>DÖŞEME KOTU</small><b>{apartmentDetail.elevation_m??'—'} m</b></div><div><small>KOT ŞEREFİYESİ</small><b>{formatPercent(apartmentDetail.floor_premium)}</b></div><div><small>KAT GRUBU</small><b>{apartmentDetail.floor_group||'—'}</b></div></div>{apartmentDetail.location_note&&<p className="muted">{apartmentDetail.location_note}</p>}</>}<h3>Fiyat ve teras bilgileri</h3>{Number(apartmentDetail.terrace_area)>0&&<div className="detail-grid"><div><small>TERAS ALANI</small><b>{Number(apartmentDetail.terrace_area).toLocaleString('tr-TR')} m²</b></div><div><small>TERAS KATSAYISI</small><b>{formatPercent(apartmentDetail.terrace_factor)}</b></div><div><small>TERAS BEDELİ</small><b>{formatPrice(apartmentDetail.terrace_price)}</b></div></div>}<div className="detail-grid"><div><small>TOPLAM SATIŞ FİYATI</small><b>{formatPrice(apartmentDetail.sale_price)}</b></div></div><h3>Müşteri bilgileri</h3>{apartmentDetail.customer_first_name||apartmentDetail.customer_last_name||apartmentDetail.customer_phone?<div className="customer-detail-fields"><p><small>AD SOYAD</small><b>{[apartmentDetail.customer_first_name,apartmentDetail.customer_last_name].filter(Boolean).join(' ')||'—'}</b></p><p><small>TELEFON</small><b>{apartmentDetail.customer_phone||'—'}</b></p>{apartmentDetail.customer_email&&<p><small>E-POSTA</small><b>{apartmentDetail.customer_email}</b></p>}{apartmentDetail.status==='Kapora Alındı'&&<p><small>KAPORA TUTARI</small><b>{formatPrice(apartmentDetail.deposit_amount)}</b></p>}{apartmentDetail.customer_note&&<p><small>NOT</small>{apartmentDetail.customer_note}</p>}</div>:<p className="muted">Bu daireye henüz müşteri kaydedilmemiş.</p>}<div className="modal-actions"><button type="button" onClick={()=>setApartmentDetail(null)}>Kapat</button></div></div>}</>:<div><div className="detail-grid"><div><small>DURUM</small><b>{apartmentDetail.status}</b></div><div><small>KAT</small><b>{apartmentDetail.floor||'—'}</b></div><div><small>TİP</small><b>{apartmentDetail.unit_type||'—'}</b></div><div><small>NET / BRÜT</small><b>{apartmentDetail.net_area??'—'} / {apartmentDetail.gross_area??'—'} m²</b></div></div>{(apartmentDetail.frontage_selection||apartmentDetail.view_type||apartmentDetail.location_note||apartmentDetail.elevation_m!==null&&apartmentDetail.elevation_m!==undefined)&&<><h3>Cephe ve şerefiye bilgileri</h3><div className="detail-grid"><div><small>CEPHE SINIFI</small><b>{apartmentDetail.frontage_selection||'—'}</b></div><div><small>CEPHE KATSAYISI</small><b>{formatPercent(apartmentDetail.frontage_factor)}</b></div><div><small>MANZARA</small><b>{apartmentDetail.view_type||'—'}</b></div><div><small>MANZARA KATSAYISI</small><b>{formatPercent(apartmentDetail.view_factor)}</b></div><div><small>DÖŞEME KOTU</small><b>{apartmentDetail.elevation_m??'—'} m</b></div><div><small>KOT ŞEREFİYESİ</small><b>{formatPercent(apartmentDetail.floor_premium)}</b></div><div><small>KAT GRUBU</small><b>{apartmentDetail.floor_group||'—'}</b></div></div>{apartmentDetail.location_note&&<p className="muted">{apartmentDetail.location_note}</p>}</>}<h3>Fiyat ve teras bilgileri</h3>{Number(apartmentDetail.terrace_area)>0&&<div className="detail-grid"><div><small>TERAS ALANI</small><b>{Number(apartmentDetail.terrace_area).toLocaleString('tr-TR')} m²</b></div><div><small>TERAS KATSAYISI</small><b>{formatPercent(apartmentDetail.terrace_factor)}</b></div><div><small>TERAS BEDELİ</small><b>{formatPrice(apartmentDetail.terrace_price)}</b></div></div>}<div className="detail-grid"><div><small>TOPLAM SATIŞ FİYATI</small><b>{formatPrice(apartmentDetail.sale_price)}</b></div></div><h3>Müşteri bilgileri</h3>{apartmentDetail.customer_first_name||apartmentDetail.customer_last_name||apartmentDetail.customer_phone?<div className="customer-detail-fields"><p><small>AD SOYAD</small><b>{[apartmentDetail.customer_first_name,apartmentDetail.customer_last_name].filter(Boolean).join(' ')||'—'}</b></p><p><small>TELEFON</small><b>{apartmentDetail.customer_phone||'—'}</b></p>{apartmentDetail.customer_email&&<p><small>E-POSTA</small><b>{apartmentDetail.customer_email}</b></p>}{apartmentDetail.status==='Kapora Alındı'&&<p><small>KAPORA TUTARI</small><b>{formatPrice(apartmentDetail.deposit_amount)}</b></p>}{apartmentDetail.customer_note&&<p><small>NOT</small>{apartmentDetail.customer_note}</p>}</div>:<p className="muted">Bu daireye henüz müşteri kaydedilmemiş.</p>}<div className="modal-actions"><button type="button" onClick={()=>setApartmentDetail(null)}>Kapat</button></div></div>}</>:<div><div className="detail-grid"><div><small>DURUM</small><b>{apartmentDetail.status}</b></div><div><small>KAT</small><b>{apartmentDetail.floor||'—'}</b></div><div><small>TİP</small><b>{apartmentDetail.unit_type||'—'}</b></div><div><small>NET / BRÜT</small><b>{apartmentDetail.net_area??'—'} / {apartmentDetail.gross_area??'—'} m²</b></div></div>{(apartmentDetail.frontage_selection||apartmentDetail.view_type||apartmentDetail.location_note||apartmentDetail.elevation_m!==null&&apartmentDetail.elevation_m!==undefined)&&<><h3>Cephe ve şerefiye bilgileri</h3><div className="detail-grid"><div><small>CEPHE SINIFI</small><b>{apartmentDetail.frontage_selection||'—'}</b></div><div><small>CEPHE KATSAYISI</small><b>{formatPercent(apartmentDetail.frontage_factor)}</b></div><div><small>MANZARA</small><b>{apartmentDetail.view_type||'—'}</b></div><div><small>MANZARA KATSAYISI</small><b>{formatPercent(apartmentDetail.view_factor)}</b></div><div><small>DÖŞEME KOTU</small><b>{apartmentDetail.elevation_m??'—'} m</b></div><div><small>KOT ŞEREFİYESİ</small><b>{formatPercent(apartmentDetail.floor_premium)}</b></div><div><small>KAT GRUBU</small><b>{apartmentDetail.floor_group||'—'}</b></div></div>{apartmentDetail.location_note&&<p className="muted">{apartmentDetail.location_note}</p>}</>}<h3>Fiyat ve teras bilgileri</h3>{Number(apartmentDetail.terrace_area)>0&&<div className="detail-grid"><div><small>TERAS ALANI</small><b>{Number(apartmentDetail.terrace_area).toLocaleString('tr-TR')} m²</b></div><div><small>TERAS KATSAYISI</small><b>{formatPercent(apartmentDetail.terrace_factor)}</b></div><div><small>TERAS BEDELİ</small><b>{formatPrice(apartmentDetail.terrace_price)}</b></div></div>}<div className="detail-grid"><div><small>TOPLAM SATIŞ FİYATI</small><b>{formatPrice(apartmentDetail.sale_price)}</b></div></div><h3>Müşteri bilgileri</h3>{apartmentDetail.customer_first_name||apartmentDetail.customer_last_name||apartmentDetail.customer_phone?<div className="customer-detail-fields"><p><small>AD SOYAD</small><b>{[apartmentDetail.customer_first_name,apartmentDetail.customer_last_name].filter(Boolean).join(' ')||'—'}</b></p><p><small>TELEFON</small><b>{apartmentDetail.customer_phone||'—'}</b></p>{apartmentDetail.customer_email&&<p><small>E-POSTA</small><b>{apartmentDetail.customer_email}</b></p>}{apartmentDetail.status==='Kapora Alındı'&&<p><small>KAPORA TUTARI</small><b>{formatPrice(apartmentDetail.deposit_amount)}</b></p>}{apartmentDetail.customer_note&&<p><small>NOT</small>{apartmentDetail.customer_note}</p>}</div>:<p className="muted">Bu daireye henüz müşteri kaydedilmemiş.</p>}<div className="modal-actions"><button type="button" onClick={()=>setApartmentDetail(null)}>Kapat</button></div></div>}</section></div>}
 {selected&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setSelected(null)}}><form className="request-modal" onSubmit={submitRequest}><div className="section-title"><div><div className="eyebrow">DAİRE DURUM TALEBİ</div><h2>{selected.block} · {selected.unit_no}</h2></div><button type="button" className="ghost close" onClick={()=>setSelected(null)}>×</button></div><p className="muted">Mevcut durum: {selected.status}. Talebiniz yönetici onayından sonra uygulanır.</p><label>Talep edilen durum<select value={newStatus} onChange={e=>setNewStatus(e.target.value)}>{STATUSES.map(s=><option key={s}>{s}</option>)}</select></label><label>Müşteri adı<input value={customerName} onChange={e=>setCustomerName(e.target.value)} placeholder="İsteğe bağlı"/></label><label>Müşteri telefonu<input value={customerPhone} onChange={e=>setCustomerPhone(e.target.value)} placeholder="İsteğe bağlı"/></label><label>Açıklama{(newStatus==='Kapora Alındı'||newStatus==='Satıldı')&&<b className="required"> (zorunlu)</b>}<textarea value={note} onChange={e=>setNote(e.target.value)} required={newStatus==='Kapora Alındı'||newStatus==='Satıldı'} placeholder="Görüşme, kapora veya satış bilgisi..."/></label><div className="modal-actions"><button type="button" className="ghost" onClick={()=>setSelected(null)}>Vazgeç</button><button type="submit">Talebi gönder</button></div></form></div>}
 </>;
}
createRoot(document.getElementById('root')).render(<App/>);