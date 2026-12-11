import React, {useEffect, useMemo, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {createClient} from '@supabase/supabase-js';
import './style.css';

const URL = import.meta.env.VITE_SUPABASE_URL;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase = URL && KEY ? createClient(URL, KEY) : null;
const STATUSES = ['Satışta','Görüşmede','Rezerve','Kapora Alındı','Satıldı'];
const formatPrice = value => value === null || value === undefined || value === '' || !Number.isFinite(Number(value)) ? '—' : new Intl.NumberFormat('tr-TR',{style:'currency',currency:'TRY',minimumFractionDigits:2,maximumFractionDigits:2}).format(Number(value));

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
 const [items,setItems]=useState([]), [users,setUsers]=useState([]);
 const [requests,setRequests]=useState([]), [history,setHistory]=useState([]);
 const [loading,setLoading]=useState(false), [error,setError]=useState('');
 const [email,setEmail]=useState(''), [password,setPassword]=useState('');
 const [query,setQuery]=useState(''), [filter,setFilter]=useState(''), [block,setBlock]=useState('');
 const [ownerQuery,setOwnerQuery]=useState(''), [ownerBlock,setOwnerBlock]=useState('');
 const [selected,setSelected]=useState(null), [newStatus,setNewStatus]=useState('Görüşmede');
 const [customerName,setCustomerName]=useState(''), [customerPhone,setCustomerPhone]=useState(''), [note,setNote]=useState('');
 const admin=profile?.role==='admin';

 async function load(){
  if(!supabase||!session) return;
  setLoading(true);setError('');
  const p=await supabase.from('profiles').select('id,full_name,role').eq('id',session.user.id).single();
  if(p.error){setError('Kullanıcı profili okunamadı: '+p.error.message);setLoading(false);return;}
  setProfile(p.data);
  const a=await supabase.from('apartments').select('id,code,block,floor,unit_no,unit_type,gross_area,net_area,location_note,sale_price,status,updated_at').order('code');
  if(a.error)setError(a.error.message);else setItems(a.data||[]);
  const r=await supabase.from('status_change_requests').select('*').order('created_at',{ascending:false}).limit(200);
  if(!r.error)setRequests(r.data||[]); else if(!String(r.error.message).includes('status_change_requests')) setError(r.error.message);
  if(p.data.role==='admin'){
   const u=await supabase.from('profiles').select('id,full_name,email,role').order('full_name');
   if(!u.error)setUsers(u.data||[]);
   const h=await supabase.from('status_history').select('id,apartment_code,old_status,new_status,changed_at,changed_by_name').order('changed_at',{ascending:false}).limit(50);
   if(!h.error)setHistory(h.data||[]);
  }
  setLoading(false);
 }
 useEffect(()=>{if(!supabase)return;supabase.auth.getSession().then(({data})=>setSession(data.session));const {data:{subscription}}=supabase.auth.onAuthStateChange((_e,s)=>setSession(s));return()=>subscription.unsubscribe()},[]);
 useEffect(()=>{if(session)load();else{setProfile(null);setItems([]);setRequests([])}},[session]);
 useEffect(()=>{if(!supabase||!session)return;const ch=supabase.channel('live-panel-updates').on('postgres_changes',{event:'*',schema:'public',table:'apartments'},()=>load()).on('postgres_changes',{event:'*',schema:'public',table:'status_history'},()=>load()).on('postgres_changes',{event:'*',schema:'public',table:'status_change_requests'},()=>load()).subscribe();return()=>supabase.removeChannel(ch)},[session]);

 const operationalItems=useMemo(()=>items.filter(x=>x.status!=='Toprak Sahibi'),[items]);
 const shown=useMemo(()=>operationalItems.filter(x=>(!query||[x.code,x.block,x.unit_no,x.unit_type,x.floor].join(' ').toLocaleLowerCase('tr').includes(query.toLocaleLowerCase('tr')))&&(!filter||x.status===filter)&&(!block||x.block===block)),[operationalItems,query,filter,block]);
 const ownerUnits=useMemo(()=>admin?items.filter(x=>x.status==='Toprak Sahibi'):[],[items,admin]);
 const ownerShown=useMemo(()=>ownerUnits.filter(x=>(!ownerQuery||[x.code,x.block,x.unit_no,x.unit_type,x.floor].join(' ').toLocaleLowerCase('tr').includes(ownerQuery.toLocaleLowerCase('tr')))&&(!ownerBlock||x.block===ownerBlock)),[ownerUnits,ownerQuery,ownerBlock]);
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
 <main><section className="page-heading"><div><div className="eyebrow">HYB GROUP · PROJE YÖNETİMİ</div><h1>Satış operasyonları</h1><p>Daire envanteri, satış fiyatları, durumlar ve danışman talepleri tek ekranda.</p></div><div className="page-tag"><span className="page-tag-dot"></span>Portföy görünümü</div></section><ProjectFeature/><section className="stats"><div><small>Satışta</small><strong>{count('Satışta')}</strong></div><div><small>Görüşmede</small><strong>{count('Görüşmede')}</strong></div><div><small>Rezerve / Kapora</small><strong>{count('Rezerve')+count('Kapora Alındı')}</strong></div><div><small>Satıldı</small><strong>{count('Satıldı')}</strong></div></section>
 {error&&<div className="alert">{error}</div>}
 {admin&&<section className="panel"><div className="section-title"><h2>Onay bekleyen durum talepleri</h2><span className="count">{pending.length}</span></div>
 {pending.length?<div className="tablewrap"><table><thead><tr><th>Daire</th><th>Danışman</th><th>Mevcut</th><th>Talep</th><th>Müşteri</th><th>Telefon</th><th>Açıklama</th><th>İşlem</th></tr></thead><tbody>{pending.map(r=><tr key={r.id}><td><b>{r.apartment_code}</b></td><td>{r.requested_by_name||'—'}</td><td>{r.old_status}</td><td><b>{r.new_status}</b></td><td>{r.customer_name||'—'}</td><td>{r.customer_phone||'—'}</td><td className="note-cell">{r.note||'—'}</td><td><div className="actions"><button onClick={()=>reviewRequest(r.id,'approved')}>Onayla</button><button className="danger" onClick={()=>reviewRequest(r.id,'rejected')}>Reddet</button></div></td></tr>)}</tbody></table></div>:<p className="muted">Bekleyen talep yok.</p>}</section>}
 {!admin&&<p className="inventory-guidance">Satışta durumundaki daireler tüm danışmanlara açıktır. Talebiniz yönetici tarafından onaylanırsa daire size atanır; tekrar Satışta durumuna alınırsa ortak listeye döner.</p>}
 {admin&&<section className="panel"><div className="section-title"><h2>Danışman talep ve iletişim kayıtları</h2><span className="count">{requests.length}</span></div>
 {requests.length?<div className="tablewrap"><table><thead><tr><th>Daire</th><th>Danışman</th><th>Müşteri</th><th>Telefon</th><th>Talep</th><th>Açıklama</th><th>Talep tarihi</th><th>Sonuç</th><th>İnceleyen / tarih</th><th>Yönetici notu</th></tr></thead><tbody>{requests.map(r=><tr key={r.id}><td><b>{r.apartment_code}</b></td><td>{r.requested_by_name||'—'}</td><td>{r.customer_name||'—'}</td><td>{r.customer_phone||'—'}</td><td>{r.old_status} → <b>{r.new_status}</b></td><td className="note-cell">{r.note||'—'}</td><td>{new Date(r.created_at).toLocaleString('tr-TR')}</td><td><span className={'request-state '+r.request_status}>{r.request_status==='pending'?'Bekliyor':r.request_status==='approved'?'Onaylandı':'Reddedildi'}</span></td><td>{r.reviewed_by_name||'—'}{r.reviewed_at?<><br/><small>{new Date(r.reviewed_at).toLocaleString('tr-TR')}</small></>:null}</td><td className="note-cell">{r.admin_note||'—'}</td></tr>)}</tbody></table></div>:<p className="muted">Henüz danışman talebi yok.</p>}
 <div className="foot">Son 200 talep kaydı. Talep ve iletişim bilgileri yalnızca yönetici ile talebi açan danışmana görünür.</div></section>}

 {admin&&<section className="panel owner-panel">
  <div className="section-title"><div><div className="eyebrow">AYRI ENVANTER · SATIŞ DIŞI</div><h2>Toprak Sahibi Daireleri</h2></div><span className="count">{ownerUnits.length} daire</span></div>
  <p className="owner-panel-note">Bu daireler satış portföyüne dahil değildir. Yalnızca yönetici hesabında görüntülenir ve danışmanlara atanamaz.</p>
  <div className="toolbar"><input placeholder="Malik dairesi, blok veya tip ara..." value={ownerQuery} onChange={e=>setOwnerQuery(e.target.value)}/><select value={ownerBlock} onChange={e=>setOwnerBlock(e.target.value)}><option value="">A + B Blok</option><option>A Blok</option><option>B Blok</option></select></div>
  <div className="tablewrap"><table><thead><tr><th>Daire</th><th>Kat</th><th>Tip</th><th>Brüt m²</th><th>Net m²</th><th>Fiyat bilgisi</th><th>Durum</th></tr></thead><tbody>{ownerShown.map(x=><tr key={x.id}><td><b>{x.block} · {x.unit_no}</b></td><td>{x.floor||'—'}</td><td>{x.unit_type||'—'}</td><td>{x.gross_area??'—'}</td><td>{x.net_area??'—'}</td><td className="price-cell">{formatPrice(x.sale_price)}</td><td><span className="owner-status">Toprak Sahibi</span></td></tr>)}</tbody></table>{!ownerShown.length&&<p className="empty">Bu filtreye uygun malik dairesi bulunamadı.</p>}</div>
  <div className="foot">{loading?'Yükleniyor…':ownerShown.length+' / '+ownerUnits.length+' malik dairesi gösteriliyor'}</div>
 </section>}
 <section className="panel"><div className="toolbar"><input placeholder="Daire, blok veya tip ara..." value={query} onChange={e=>setQuery(e.target.value)}/><select value={block} onChange={e=>setBlock(e.target.value)}><option value="">Tüm bloklar</option><option>A Blok</option><option>B Blok</option></select><select value={filter} onChange={e=>setFilter(e.target.value)}><option value="">Tüm durumlar</option>{STATUSES.map(s=><option key={s}>{s}</option>)}</select></div>
 <div className="tablewrap"><table><thead><tr><th>Daire</th><th>Kat</th><th>Tip</th><th>Brüt m²</th><th>Net m²</th><th>Satış Fiyatı</th><th>Durum</th>{admin?<th>Danışman ata</th>:<th>İşlem</th>}</tr></thead><tbody>{shown.map(x=><tr key={x.id}><td><b>{x.block} · {x.unit_no}</b></td><td>{x.floor}</td><td>{x.unit_type}</td><td>{x.gross_area??'—'}</td><td>{x.net_area??'—'}</td><td className="price-cell">{formatPrice(x.sale_price)}</td><td>{admin?<select value={x.status} onChange={e=>adminChange(x.id,e.target.value)}>{(x.status==='Toprak Sahibi'?['Toprak Sahibi',...STATUSES]:STATUSES).map(s=><option key={s}>{s}</option>)}</select>:<span className="status-label">{x.status}</span>}</td>{admin?<td><select defaultValue="" onChange={e=>assign(x.id,e.target.value)}><option value="">Atanmamış / kaldır</option>{users.filter(u=>u.role==='advisor').map(u=><option key={u.id} value={u.id}>{u.full_name||u.email}</option>)}</select></td>:<td><button className="small" disabled={x.status==='Toprak Sahibi'||requests.some(r=>r.apartment_id===x.id&&r.request_status==='pending')} onClick={()=>{setSelected(x);setNewStatus(x.status)}}>{requests.some(r=>r.apartment_id===x.id&&r.request_status==='pending')?'Talep bekliyor':'Durum talep et'}</button></td>}</tr>)}</tbody></table>{!shown.length&&<p className="empty">Bu filtreye uygun daire bulunamadı.</p>}</div><div className="foot">{loading?'Yükleniyor…':`${shown.length} / ${operationalItems.length} daire gösteriliyor`}</div></section>
 {!admin&&<section className="panel"><h2>Durum taleplerim ve müşteri kayıtlarım</h2>{requests.length?<div className="tablewrap"><table><thead><tr><th>Daire</th><th>Talep</th><th>Müşteri</th><th>Telefon</th><th>Açıklama</th><th>Durum</th><th>Yönetici notu</th><th>Talep tarihi</th><th>Sonuç tarihi</th></tr></thead><tbody>{requests.map(r=><tr key={r.id}><td>{r.apartment_code}</td><td>{r.old_status} → {r.new_status}</td><td>{r.customer_name||'—'}</td><td>{r.customer_phone||'—'}</td><td className="note-cell">{r.note||'—'}</td><td><span className={'request-state '+r.request_status}>{r.request_status==='pending'?'Bekliyor':r.request_status==='approved'?'Onaylandı':'Reddedildi'}</span></td><td className="note-cell">{r.admin_note||'—'}</td><td>{new Date(r.created_at).toLocaleString('tr-TR')}</td><td>{r.reviewed_at?new Date(r.reviewed_at).toLocaleString('tr-TR'):'—'}</td></tr>)}</tbody></table></div>:<p className="muted">Henüz durum talebiniz yok.</p>}<div className="foot">Bu alanda yalnızca kendi açtığınız taleplere ait müşteri ve telefon bilgileri görünür.</div></section>}
 {admin&&<section className="panel history"><h2>Son durum değişiklikleri</h2>{history.length?<div className="tablewrap"><table><thead><tr><th>Daire</th><th>Eski durum</th><th>Yeni durum</th><th>İşlemi yapan</th><th>Tarih</th></tr></thead><tbody>{history.map(h=><tr key={h.id}><td>{h.apartment_code}</td><td>{h.old_status||'—'}</td><td>{h.new_status}</td><td>{h.changed_by_name||'—'}</td><td>{new Date(h.changed_at).toLocaleString('tr-TR')}</td></tr>)}</tbody></table></div>:<p className="muted">Henüz işlem kaydı yok.</p>}</section>}
 </main>
 {selected&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setSelected(null)}}><form className="request-modal" onSubmit={submitRequest}><div className="section-title"><div><div className="eyebrow">DAİRE DURUM TALEBİ</div><h2>{selected.block} · {selected.unit_no}</h2></div><button type="button" className="ghost close" onClick={()=>setSelected(null)}>×</button></div><p className="muted">Mevcut durum: {selected.status}. Talebiniz yönetici onayından sonra uygulanır.</p><label>Talep edilen durum<select value={newStatus} onChange={e=>setNewStatus(e.target.value)}>{STATUSES.map(s=><option key={s}>{s}</option>)}</select></label><label>Müşteri adı<input value={customerName} onChange={e=>setCustomerName(e.target.value)} placeholder="İsteğe bağlı"/></label><label>Müşteri telefonu<input value={customerPhone} onChange={e=>setCustomerPhone(e.target.value)} placeholder="İsteğe bağlı"/></label><label>Açıklama{(newStatus==='Kapora Alındı'||newStatus==='Satıldı')&&<b className="required"> (zorunlu)</b>}<textarea value={note} onChange={e=>setNote(e.target.value)} required={newStatus==='Kapora Alındı'||newStatus==='Satıldı'} placeholder="Görüşme, kapora veya satış bilgisi..."/></label><div className="modal-actions"><button type="button" className="ghost" onClick={()=>setSelected(null)}>Vazgeç</button><button type="submit">Talebi gönder</button></div></form></div>}
 </>;
}
createRoot(document.getElementById('root')).render(<App/>);
