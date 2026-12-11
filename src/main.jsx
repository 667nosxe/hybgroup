import React, {useEffect, useMemo, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {createClient} from '@supabase/supabase-js';
import './style.css';
import CRM from './CRM.jsx';

const URL = import.meta.env.VITE_SUPABASE_URL;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase = URL && KEY ? createClient(URL, KEY) : null;
const STATUSES = ['Satışta','Görüşmede','Rezerve','Kapora Alındı','Satıldı'];
const formatPrice = value => value === null || value === undefined || value === '' || !Number.isFinite(Number(value)) ? '—' : new Intl.NumberFormat('tr-TR',{style:'currency',currency:'TRY',minimumFractionDigits:2,maximumFractionDigits:2}).format(Number(value));

const PROJECT_IMAGE = '/pendik-cinardere-proje.webp';

const ALLOCATION_IMAGES = [
  "https://1drv.ms/i/c/b773f22a67c093e3/IQBX95NzQXHGSaXTsFBe8FmKASo5nYVx5hgi6qg8BVft00A?download=1",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQDdODcaYR-iQb9oNRCcSYgPAbk53M2ejhtnM4gP1OPmvCs?download=1",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQByOk5v5mrlT5JmH2b_riodAbTogf50P3eZY5w59DeJGbk?download=1",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQAte8rEM6SoQJupOdMTz8ACAeUVZ3eBKyQOqbUyjpnoWeQ?download=1",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQB0NGzkMak9R5_2BF7VMfoqAXuDWm0r_kfDLrb-o1EQIxg?download=1",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQCvT6LkgxbXSpaQo5DkediFAb6uOdFVRbSxq4bB0XcgZJc?download=1",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQD3IGn30Nq3RoH7B5p4CYOdAQ03Yl_afEfMQT1NpSrr2-Q?download=1",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQAaB6yoDyUXSIEHPzDx3DhiAQysN_ZVX8jZzYKAWqNXTrA?download=1",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQDCtJMSARgWQolqCOk-F-pVAbInp1zwi2HOKWSvnzH-jRQ?download=1",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQBZX945BlF0T4viaMCfPsRZAefuicbiEHWd-_2OZMh_-qU?download=1",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQDbP0AoLH7DTryyl2oDzyb4AQccqel2pzpKjjSWu_173ss?download=1",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQDbtvLsstxDR6n3MOo8emykAZ4iQYoh0G4WPdXagHdOGeo?download=1",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQAMp4E7O4y2QKRIFUdM22ycAfZ08J1CxfAQyY6kxmf_QzE?download=1",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQDuIujdg_L5RqlCq2L5EhzlAXAU1ctOGZDeIhwcP6nMZ7E?download=1",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQDL5ZeeFXrTTZJ3gvIF0SYnAcKehce4PLe1Htv58s2yp5A?download=1",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQBevXiSvg5nQ7RkPbCTHkdIATV8hpnD4lJaw33vqeRW-J0?download=1"
];
function oneDriveDirectImage(shareUrl){
 const token=btoa(unescape(encodeURIComponent(shareUrl.split('?')[0]))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
 return 'https://api.onedrive.com/v1.0/shares/u!'+token+'/root/content';
}
const ARCHITECTURE_IMAGES = [
  "https://1drv.ms/i/c/b773f22a67c093e3/IQAHMcsmRqw3T5aGb06WwBQWAd99TwNBspQ0LpmF9tsHxz0?download=1",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQBIBSVfd6ghTZU6l-zYus5vAQv3KerOqa3HlTE7xr-fUmA?download=1",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQDDIoQCBXZVTpoJ4ADPwzZdARGZCo_tZsa4iG94awcnex0?download=1",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQBPssnOi-GNTakxxYhUvFaFAcXkni7KSKpC8pEmI_e5hU4?download=1",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQCc0tqLEEzQSKEeHk_Y--rgAZUpuKy3TTOPeDYNz1_-SMU?download=1",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQCsNo6XjxHSQYSHFxQ6bRscAZpwWawgOtzNqLmiYf4bWuA?download=1",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQC-jLDO-SWyRade0DRYTiw_AU-zg8KrZiu3JzubkVcK_sI?download=1",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQBmuQY4KJNMTJYdq0IM_cGAAS-wC9IL2LAbT_8U7wtVV34?download=1",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQCPHgjBaA-VTK5QPM15Soq5AesHwfCIl1uNQ8XUS2-6gtU?download=1",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQBHuzDlQUydSYtjkM1vyJJ2ASkH0G6ojqKzK9Xm9erLrqc?download=1",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQBBLeYw8aB-S4yJ0yLewVwGAe8udsnlYIK-yoxsVZPckEk?download=1",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQA6aq2aBZ4IQqqbbMNw9WwkAcaJgUlNvwTrf9KByZ_XQmk?download=1",
  "https://1drv.ms/i/c/b773f22a67c093e3/IQBO1BFS1mEZRrRG6yYlYwPuAQ9ET-qe3-0fhDLmNQJo-1I?download=1"
];
function allocationPage(unit){const b=String(unit?.block||'').toLocaleLowerCase('tr-TR');const f=String(unit?.floor||'').toLocaleLowerCase('tr-TR');const n=Number(f.match(/\d+/)?.[0]);if(b.startsWith('a')){if(f.includes('bodrum'))return ({1:7,2:6,3:5})[n]||null;if(f.includes('zemin'))return 8;if(n===1)return 9;if(n===2)return 10;if(n===3)return 11;if(n===4)return 12;if(n===5)return 13;if(n===6)return 14;if(n===7||n===8)return 15;if(n===9)return 16;}if(b.startsWith('b')){if(f.includes('bodrum'))return n===1?1:null;if(f.includes('zemin'))return 2;if(n>=1&&n<=9)return n+2;}return null;}
function architecturePage(unit){const b=String(unit?.block||'').toLocaleLowerCase('tr-TR');const f=String(unit?.floor||'').toLocaleLowerCase('tr-TR');const n=Number(f.match(/\d+/)?.[0]);if(b.startsWith('a')){if(f.includes('bodrum'))return ({1:8,2:7,3:6})[n]||null;if(f.includes('zemin'))return 9;if(n===1||n===2)return 10;if(n===3)return 11;if(n>=4&&n<=8)return 12;if(n===9)return 13;}if(b.startsWith('b')){if(f.includes('bodrum'))return n===1?2:null;if(f.includes('zemin'))return 3;if(n===1)return 4;if(n===2)return 5;if(n===3)return 6;if(n===4)return 7;if(n===5)return 8;if(n===6)return 9;if(n===7||n===8)return 10;if(n===9)return 11;}return null;}


// Sayfalar, yüklenen mimari PDF paftalarının alt başlıklarından doğrulanmıştır.
function floorPlanPage(unit){
 const block=String(unit?.block||'').trim().toLocaleLowerCase('tr-TR');
 const floor=String(unit?.floor||'').trim().toLocaleLowerCase('tr-TR');
 const n=Number(floor.match(/\d+/)?.[0]);
 const basement=floor.includes('bodrum');
 if(block.startsWith('a')){
  if(basement)return ({1:8,2:7,3:6})[n]||null;
  if(floor.includes('zemin'))return 9;
  if(n===1||n===2)return 10;
  if(n===3)return 11;
  if(n>=4&&n<=8)return 12;
  if(n===9)return 13;
 }
 if(block.startsWith('b')){
  if(basement)return n===1?2:null;
  if(floor.includes('zemin'))return 3;
  if(n===1)return 4;
  if(n===2)return 5;
  if(n===3)return 6;
  if(n===4)return 7;
  if(n===5)return 8;
  if(n===6)return 9;
  if(n===7||n===8)return 10;
  if(n===9)return 11;
 }
 return null;
}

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
 const [ownerMode,setOwnerMode]=useState(false);
 const [statusDetail,setStatusDetail]=useState(null);
 const [planSelection,setPlanSelection]=useState(null), [planTab,setPlanTab]=useState('location');
 const [selected,setSelected]=useState(null), [newStatus,setNewStatus]=useState('Görüşmede');
 const [customerName,setCustomerName]=useState(''), [customerPhone,setCustomerPhone]=useState(''), [note,setNote]=useState('');
 const admin=profile?.role==='admin';

 async function load(){
  if(!supabase||!session) return;
  setLoading(true);setError('');
  const p=await supabase.from('profiles').select('id,full_name,role').eq('id',session.user.id).single();
  if(p.error){setError('Kullanıcı profili okunamadı: '+p.error.message);setLoading(false);return;}
  setProfile(p.data);
  const a=await supabase.from('apartments').select('id,code,block,floor,unit_no,unit_type,gross_area,net_area,location_note,owner_name,sale_price,status,updated_at').order('code');
  if(a.error)setError(a.error.message);else setItems(a.data||[]);
  const r=await supabase.from('status_change_requests').select('*').order('created_at',{ascending:false}).limit(200);
  if(!r.error)setRequests(r.data||[]); else if(!String(r.error.message).includes('status_change_requests')) setError(r.error.message);
  if(p.data.role==='admin'){
   const as=await supabase.from('apartment_assignments').select('apartment_id,advisor_id');
   if(!as.error)setAssignments(as.data||[]);
   const u=await supabase.from('profiles').select('id,full_name,email,role').order('full_name');
   if(!u.error)setUsers(u.data||[]);
   const h=await supabase.from('status_history').select('id,apartment_code,old_status,new_status,changed_at,changed_by_name').order('changed_at',{ascending:false}).limit(50);
   if(!h.error)setHistory(h.data||[]);
  }
  setLoading(false);
 }
 useEffect(()=>{if(!supabase)return;supabase.auth.getSession().then(({data})=>setSession(data.session));const {data:{subscription}}=supabase.auth.onAuthStateChange((_e,s)=>setSession(s));return()=>subscription.unsubscribe()},[]);
 useEffect(()=>{if(session)load();else{setProfile(null);setItems([]);setRequests([]);setAssignments([])}},[session]);
 useEffect(()=>{if(!supabase||!session)return;const ch=supabase.channel('live-panel-updates').on('postgres_changes',{event:'*',schema:'public',table:'apartments'},()=>load()).on('postgres_changes',{event:'*',schema:'public',table:'status_history'},()=>load()).on('postgres_changes',{event:'*',schema:'public',table:'status_change_requests'},()=>load()).subscribe();return()=>supabase.removeChannel(ch)},[session]);

 const shown=useMemo(()=>items.filter(x=>ownerMode?x.status==='Toprak Sahibi':x.status!=='Toprak Sahibi').filter(x=>!query||[x.code,x.block,x.unit_no,x.unit_type,x.floor,x.owner_name].join(' ').toLocaleLowerCase('tr').includes(query.toLocaleLowerCase('tr'))).filter(x=>ownerMode||!filter||x.status===filter).filter(x=>!block||x.block===block),[items,ownerMode,query,filter,block]);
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
 if(!supabase)return <main className="setup"><section className="login"><h1>PENDİK 4091</h1><h2>Satış Takip Paneli</h2><p>Supabase bağlantı ayarları eksik.</p></section></main>;
 if(!session)return <main className="setup"><div className="auth-layout"><div className="auth-project"><ProjectFeature/></div><form className="login" onSubmit={login}><div className="eyebrow">HYB GROUP · PENDİK 4091 ADA 3 PARSEL</div><h1>Satış Paneli</h1><p className="muted">Yetkili kullanıcı girişi</p><label>E-posta<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required/></label><label>Şifre<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required/></label><button>Giriş yap</button>{error&&<p className="error">{error}</p>}</form></div></main>;
 const count=s=>items.filter(x=>x.status===s).length;
 return <><header><div><div className="brand-row"><div className="brand-mark">HYB</div><div><div className="brand">HYB GROUP</div><div className="sub">PENDİK 4091 ADA 3 PARSEL · SATIŞ TAKİP</div></div></div></div><div className="user"><span>{profile?.full_name||session.user.email} · {admin?'Yönetici':'Danışman'}</span><button className="ghost" onClick={()=>supabase.auth.signOut()}>Çıkış</button></div></header>
 <main><section className="page-heading"><div><div className="eyebrow">HYB GROUP · PROJE YÖNETİMİ</div><h1>Satış operasyonları</h1><p>Daire envanteri, satış fiyatları, durumlar ve danışman talepleri tek ekranda.</p></div><div className="page-tag"><span className="page-tag-dot"></span>Portföy görünümü</div></section><ProjectFeature/><section className="stats" aria-label="Satış durumu özeti">
  <button type="button" className="stat-card" onClick={()=>setStatusDetail({title:'Satışta olan daireler',statuses:['Satışta']})} aria-label={`Satışta ${count('Satışta')} daireyi görüntüle`}>
   <small>Satışta</small><strong>{count('Satışta')}</strong><span className="stat-hint">Daireleri görüntüle <span aria-hidden="true">↗</span></span>
  </button>
  <button type="button" className="stat-card" onClick={()=>setStatusDetail({title:'Görüşmede olan daireler',statuses:['Görüşmede']})} aria-label={`Görüşmede ${count('Görüşmede')} daireyi görüntüle`}>
   <small>Görüşmede</small><strong>{count('Görüşmede')}</strong><span className="stat-hint">Daireleri görüntüle <span aria-hidden="true">↗</span></span>
  </button>
  <button type="button" className="stat-card" onClick={()=>setStatusDetail({title:'Rezerve ve kapora alınan daireler',statuses:['Rezerve','Kapora Alındı']})} aria-label={`Rezerve veya kapora alınan ${count('Rezerve')+count('Kapora Alındı')} daireyi görüntüle`}>
   <small>Rezerve / Kapora</small><strong>{count('Rezerve')+count('Kapora Alındı')}</strong><span className="stat-hint">Durumları görüntüle <span aria-hidden="true">↗</span></span>
  </button>
  <button type="button" className="stat-card" onClick={()=>setStatusDetail({title:'Satılan daireler',statuses:['Satıldı']})} aria-label={`Satıldı ${count('Satıldı')} daireyi görüntüle`}>
   <small>Satıldı</small><strong>{count('Satıldı')}</strong><span className="stat-hint">Daireleri görüntüle <span aria-hidden="true">↗</span></span>
  </button>
 </section>
 {error&&<div className="alert">{error}</div>}
 {admin&&<section className="panel"><div className="section-title"><h2>Onay bekleyen durum talepleri</h2><span className="count">{pending.length}</span></div>
 {pending.length?<div className="tablewrap"><table><thead><tr><th>Daire</th><th>Danışman</th><th>Mevcut</th><th>Talep</th><th>Müşteri</th><th>Telefon</th><th>Açıklama</th><th>İşlem</th></tr></thead><tbody>{pending.map(r=><tr key={r.id}><td><b>{r.apartment_code}</b></td><td>{r.requested_by_name||'—'}</td><td>{r.old_status}</td><td><b>{r.new_status}</b></td><td>{r.customer_name||'—'}</td><td>{r.customer_phone||'—'}</td><td className="note-cell">{r.note||'—'}</td><td><div className="actions"><button onClick={()=>reviewRequest(r.id,'approved')}>Onayla</button><button className="danger" onClick={()=>reviewRequest(r.id,'rejected')}>Reddet</button></div></td></tr>)}</tbody></table></div>:<p className="muted">Bekleyen talep yok.</p>}</section>}
 {!admin&&<p className="inventory-guidance">Satışta durumundaki daireler tüm danışmanlara açıktır. Talebiniz yönetici tarafından onaylanırsa daire size atanır; tekrar Satışta durumuna alınırsa ortak listeye döner.</p>}
 {admin&&<section className="panel"><div className="section-title"><h2>Danışman talep ve iletişim kayıtları</h2><span className="count">{requests.length}</span></div>
 {requests.length?<div className="tablewrap"><table><thead><tr><th>Daire</th><th>Danışman</th><th>Müşteri</th><th>Telefon</th><th>Talep</th><th>Açıklama</th><th>Talep tarihi</th><th>Sonuç</th><th>İnceleyen / tarih</th><th>Yönetici notu</th></tr></thead><tbody>{requests.map(r=><tr key={r.id}><td><b>{r.apartment_code}</b></td><td>{r.requested_by_name||'—'}</td><td>{r.customer_name||'—'}</td><td>{r.customer_phone||'—'}</td><td>{r.old_status} → <b>{r.new_status}</b></td><td className="note-cell">{r.note||'—'}</td><td>{new Date(r.created_at).toLocaleString('tr-TR')}</td><td><span className={'request-state '+r.request_status}>{r.request_status==='pending'?'Bekliyor':r.request_status==='approved'?'Onaylandı':'Reddedildi'}</span></td><td>{r.reviewed_by_name||'—'}{r.reviewed_at?<><br/><small>{new Date(r.reviewed_at).toLocaleString('tr-TR')}</small></>:null}</td><td className="note-cell">{r.admin_note||'—'}</td></tr>)}</tbody></table></div>:<p className="muted">Henüz danışman talebi yok.</p>}
 <div className="foot">Son 200 talep kaydı. Talep ve iletişim bilgileri yalnızca yönetici ile talebi açan danışmana görünür.</div></section>}


 <CRM supabase={supabase} session={session} profile={profile} admin={admin} users={users} items={items}/>
 <section className="panel"><div className="toolbar"><input placeholder={ownerMode?'Malik adı soyadı, daire veya tip ara...':'Daire, blok veya tip ara...'} value={query} onChange={e=>setQuery(e.target.value)}/><select value={block} onChange={e=>setBlock(e.target.value)}><option value="">Tüm bloklar</option><option>A Blok</option><option>B Blok</option></select><select value={filter} disabled={ownerMode} onChange={e=>setFilter(e.target.value)}><option value="">Tüm durumlar</option>{STATUSES.map(s=><option key={s}>{s}</option>)}</select>{admin&&<button type="button" className={'owner-toggle'+(ownerMode?' active':'')} aria-pressed={ownerMode} onClick={()=>setOwnerMode(v=>!v)}>{ownerMode?'Normal Envantere Dön':'Toprak Sahipleri'}</button>}</div>
 <div className="tablewrap inventory-tablewrap"><table className="inventory-table"><thead><tr><th>Daire</th>{admin&&ownerMode?<th>Malik</th>:null}<th>Kat</th><th>Tip</th><th>Net m²</th><th>Brüt m²</th><th>Satış Fiyatı</th><th>Durum</th>{admin&&!ownerMode?<th>Danışman ata</th>:!admin?<th>İşlem</th>:null}</tr></thead><tbody>{shown.map(x=><tr key={x.id}><td className="apartment-cell">{allocationPage(x)&&x.unit_type!=='Dükkan'?<button type="button" className="plan-link" onClick={()=>{setPlanSelection(x);setPlanTab('location')}} title="Daire kat ve mimari planını görüntüle"><b>{String(x.block||'').replace(/\s*Blok/i,'').trim()+Number(x.unit_no)}</b><span>Planı görüntüle ↗</span></button>:<b>{x.unit_type==='Dükkan'?(x.unit_no||x.code):String(x.block||'').replace(/\s*Blok/i,'').trim()+Number(x.unit_no)}</b>}</td>{admin&&ownerMode?<td className="owner-name-cell"><b>{x.owner_name||'—'}</b></td>:null}<td className="floor-cell" data-label="Kat">{x.floor}</td><td className="type-cell" data-label="Tip">{x.unit_type}</td><td className="net-cell" data-label="Net m²">{x.net_area??'—'}</td><td className="gross-cell" data-label="Brüt m²">{x.gross_area??'—'}</td><td className="price-cell" data-label="Satış fiyatı">{formatPrice(x.sale_price)}</td><td className="status-cell" data-label="Durum">{admin&&!ownerMode?<select value={x.status} onChange={e=>adminChange(x.id,e.target.value)}>{STATUSES.map(s=><option key={s}>{s}</option>)}</select>:<span className={ownerMode?'owner-status':'status-label'}>{x.status}</span>}</td>{admin&&!ownerMode?<td className="assign-cell" data-label="Danışman ata"><select value={assignments.find(a=>a.apartment_id===x.id)?.advisor_id||''} onChange={e=>assign(x.id,e.target.value)}><option value="">Atanmamış / kaldır</option>{users.filter(u=>u.role==='advisor').map(u=><option key={u.id} value={u.id}>{u.full_name||u.email}</option>)}</select></td>:!admin?<td className="action-cell" data-label="İşlem"><button className="small" disabled={requests.some(r=>r.apartment_id===x.id&&r.request_status==='pending')} onClick={()=>{setSelected(x);setNewStatus(x.status)}}>{requests.some(r=>r.apartment_id===x.id&&r.request_status==='pending')?'Talep bekliyor':'Durum talep et'}</button></td>:null}</tr>)}</tbody></table>{!shown.length&&<p className="empty">Bu filtreye uygun daire bulunamadı.</p>}</div><div className="foot">{loading?'Yükleniyor…':ownerMode?`${shown.length} / ${items.filter(x=>x.status==='Toprak Sahibi').length} toprak sahibi dairesi gösteriliyor`:`${shown.length} / ${items.filter(x=>x.status!=='Toprak Sahibi').length} daire gösteriliyor`}</div></section>
 {!admin&&<section className="panel"><h2>Durum taleplerim ve müşteri kayıtlarım</h2>{requests.length?<div className="tablewrap"><table><thead><tr><th>Daire</th><th>Talep</th><th>Müşteri</th><th>Telefon</th><th>Açıklama</th><th>Durum</th><th>Yönetici notu</th><th>Talep tarihi</th><th>Sonuç tarihi</th></tr></thead><tbody>{requests.map(r=><tr key={r.id}><td>{r.apartment_code}</td><td>{r.old_status} → {r.new_status}</td><td>{r.customer_name||'—'}</td><td>{r.customer_phone||'—'}</td><td className="note-cell">{r.note||'—'}</td><td><span className={'request-state '+r.request_status}>{r.request_status==='pending'?'Bekliyor':r.request_status==='approved'?'Onaylandı':'Reddedildi'}</span></td><td className="note-cell">{r.admin_note||'—'}</td><td>{new Date(r.created_at).toLocaleString('tr-TR')}</td><td>{r.reviewed_at?new Date(r.reviewed_at).toLocaleString('tr-TR'):'—'}</td></tr>)}</tbody></table></div>:<p className="muted">Henüz durum talebiniz yok.</p>}<div className="foot">Bu alanda yalnızca kendi açtığınız taleplere ait müşteri ve telefon bilgileri görünür.</div></section>}
 {admin&&<section className="panel history"><h2>Son durum değişiklikleri</h2>{history.length?<div className="tablewrap"><table><thead><tr><th>Daire</th><th>Eski durum</th><th>Yeni durum</th><th>İşlemi yapan</th><th>Tarih</th></tr></thead><tbody>{history.map(h=><tr key={h.id}><td>{h.apartment_code}</td><td>{h.old_status||'—'}</td><td>{h.new_status}</td><td>{h.changed_by_name||'—'}</td><td>{new Date(h.changed_at).toLocaleString('tr-TR')}</td></tr>)}</tbody></table></div>:<p className="muted">Henüz işlem kaydı yok.</p>}</section>}
 </main>
 
 {planSelection&&<div className="modal-backdrop plan-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setPlanSelection(null)}} role="presentation"><section className="request-modal plan-modal" role="dialog" aria-modal="true" aria-labelledby="plan-modal-title"><div className="section-title"><div><div className="eyebrow">DAİRE PLAN GÖRÜNTÜLEYİCİ</div><h2 id="plan-modal-title">{planSelection.block} · {planSelection.unit_no}</h2><p className="muted">{planSelection.floor} · {planSelection.unit_type} · {planSelection.net_area??'—'} m² net</p></div><button type="button" className="ghost close" onClick={()=>setPlanSelection(null)}>×</button></div><div className="plan-tabs"><button type="button" className={planTab==='location'?'active':''} onClick={()=>setPlanTab('location')}>Kat konumu</button><button type="button" className={planTab==='apartment'?'active':''} onClick={()=>setPlanTab('apartment')}>Mimari daire planı</button></div><div className="plan-image-wrap"><img src={`/api/plan-image?kind=${planTab==='location'?'allocation':'architecture'}&page=${planTab==='location'?allocationPage(planSelection):architecturePage(planSelection)}`} alt={planTab==='location'?'Daire numaralarının işaretlendiği kat dağılım şeması':'Oda ve balkon yerleşimlerini gösteren mimari kat planı'} onError={e=>{e.currentTarget.alt='Plan görseli yüklenemedi';e.currentTarget.style.display='none'}}/></div><p className="plan-caption">{planTab==='location'?'Numaralı dağılım şeması · dairenin kattaki konumu':'Mimari kat planı · oda, salon, mutfak ve balkon yerleşimleri'}</p><div className="modal-actions"><button type="button" className="ghost" onClick={()=>setPlanSelection(null)}>Kapat</button></div></section></div>}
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
 {selected&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setSelected(null)}}><form className="request-modal" onSubmit={submitRequest}><div className="section-title"><div><div className="eyebrow">DAİRE DURUM TALEBİ</div><h2>{selected.block} · {selected.unit_no}</h2></div><button type="button" className="ghost close" onClick={()=>setSelected(null)}>×</button></div><p className="muted">Mevcut durum: {selected.status}. Talebiniz yönetici onayından sonra uygulanır.</p><label>Talep edilen durum<select value={newStatus} onChange={e=>setNewStatus(e.target.value)}>{STATUSES.map(s=><option key={s}>{s}</option>)}</select></label><label>Müşteri adı<input value={customerName} onChange={e=>setCustomerName(e.target.value)} placeholder="İsteğe bağlı"/></label><label>Müşteri telefonu<input value={customerPhone} onChange={e=>setCustomerPhone(e.target.value)} placeholder="İsteğe bağlı"/></label><label>Açıklama{(newStatus==='Kapora Alındı'||newStatus==='Satıldı')&&<b className="required"> (zorunlu)</b>}<textarea value={note} onChange={e=>setNote(e.target.value)} required={newStatus==='Kapora Alındı'||newStatus==='Satıldı'} placeholder="Görüşme, kapora veya satış bilgisi..."/></label><div className="modal-actions"><button type="button" className="ghost" onClick={()=>setSelected(null)}>Vazgeç</button><button type="submit">Talebi gönder</button></div></form></div>}
 </>;
}
createRoot(document.getElementById('root')).render(<App/>);
