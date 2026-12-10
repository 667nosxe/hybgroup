import React, {useEffect, useMemo, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {createClient} from '@supabase/supabase-js';
import './style.css';

const URL = import.meta.env.VITE_SUPABASE_URL;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase = URL && KEY ? createClient(URL, KEY) : null;
const STATUSES = ['Satışta','Görüşmede','Rezerve','Kapora Alındı','Satıldı'];
function App(){
 const [session,setSession]=useState(null), [profile,setProfile]=useState(null);
 const [items,setItems]=useState([]), [users,setUsers]=useState([]);
 const [loading,setLoading]=useState(false), [error,setError]=useState('');
 const [email,setEmail]=useState(''), [password,setPassword]=useState('');
 const [query,setQuery]=useState(''), [filter,setFilter]=useState(''), [block,setBlock]=useState('');
 const [history,setHistory]=useState([]);
 const admin=profile?.role==='admin';
 async function load(){
  if(!supabase||!session) return;
  setLoading(true);setError('');
  const p=await supabase.from('profiles').select('id,full_name,role').eq('id',session.user.id).single();
  if(p.error){setError('Kullanıcı profili okunamadı: '+p.error.message);setLoading(false);return;}
  setProfile(p.data);
  const a=await supabase.from('apartments').select('id,code,block,floor,unit_no,unit_type,gross_area,net_area,location_note,status,updated_at').order('code');
  if(a.error)setError(a.error.message);else setItems(a.data||[]);
  if(p.data.role==='admin'){
   const u=await supabase.from('profiles').select('id,full_name,email,role').order('full_name');
   if(!u.error)setUsers(u.data||[]);
   const h=await supabase.from('status_history').select('id,apartment_code,old_status,new_status,changed_at,changed_by_name').order('changed_at',{ascending:false}).limit(50);
   if(!h.error)setHistory(h.data||[]);
  }
  setLoading(false);
 }
 useEffect(()=>{if(!supabase)return;supabase.auth.getSession().then(({data})=>setSession(data.session));const {data:{subscription}}=supabase.auth.onAuthStateChange((_e,s)=>setSession(s));return()=>subscription.unsubscribe()},[]);
 useEffect(()=>{if(session)load();else{setProfile(null);setItems([])}},[session]);
 useEffect(()=>{if(!supabase||!session)return;const ch=supabase.channel('live-apartment-updates').on('postgres_changes',{event:'*',schema:'public',table:'apartments'},()=>load()).on('postgres_changes',{event:'INSERT',schema:'public',table:'status_history'},()=>load()).subscribe();return()=>supabase.removeChannel(ch)},[session]);
 const shown=useMemo(()=>items.filter(x=>(!query||[x.code,x.block,x.unit_no,x.unit_type,x.floor].join(' ').toLocaleLowerCase('tr').includes(query.toLocaleLowerCase('tr')))&&(!filter||x.status===filter)&&(!block||x.block===block)),[items,query,filter,block]);
 async function login(e){e.preventDefault();setError('');const {error}=await supabase.auth.signInWithPassword({email,password});if(error)setError(error.message)}
 async function changeStatus(id,status){setError('');const {error}=await supabase.rpc('change_apartment_status',{p_apartment_id:id,p_new_status:status});if(error)setError(error.message);else await load()}
 async function assign(id,userId){setError('');const {error}=await supabase.rpc('admin_assign_apartment',{p_apartment_id:id,p_user_id:userId||null});if(error)setError(error.message);else await load()}
 if(!supabase)return <main className="setup"><section className="login"><h1>PENDİK 4091</h1><h2>Satış Takip Paneli</h2><p>Uygulama arayüzü hazır. Canlı sisteme bağlamak için Supabase projesi oluşturup <code>.env</code> dosyasına proje URL ve anon key eklenmesi gerekiyor.</p><pre>VITE_SUPABASE_URL=...{"\\n"}VITE_SUPABASE_ANON_KEY=...</pre><p className="muted">Kurulum adımları README dosyasında.</p></section></main>;
 if(!session)return <main className="setup"><form className="login" onSubmit={login}><div className="eyebrow">PENDİK 4091 ADA 3 PARSEL</div><h1>Satış Paneli</h1><p className="muted">Yetkili kullanıcı girişi</p><label>E-posta<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required/></label><label>Şifre<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required/></label><button>Giriş yap</button>{error&&<p className="error">{error}</p>}</form></main>;
 const count=s=>items.filter(x=>x.status===s).length;
 return <><header><div><div className="brand">PENDİK 4091 ADA 3 PARSEL</div><div className="sub">Gayrimenkul satış takip paneli</div></div><div className="user"><span>{profile?.full_name||session.user.email} · {admin?'Yönetici':'Danışman'}</span><button className="ghost" onClick={()=>supabase.auth.signOut()}>Çıkış</button></div></header>
 <main><section className="stats"><div><small>Satışta</small><strong>{count('Satışta')}</strong></div><div><small>Görüşmede</small><strong>{count('Görüşmede')}</strong></div><div><small>Rezerve / Kapora</small><strong>{count('Rezerve')+count('Kapora Alındı')}</strong></div><div><small>Satıldı</small><strong>{count('Satıldı')}</strong></div></section>
 {error&&<div className="alert">{error}</div>}
 <section className="panel"><div className="toolbar"><input placeholder="Daire, blok veya tip ara..." value={query} onChange={e=>setQuery(e.target.value)}/><select value={block} onChange={e=>setBlock(e.target.value)}><option value="">Tüm bloklar</option><option>A Blok</option><option>B Blok</option></select><select value={filter} onChange={e=>setFilter(e.target.value)}><option value="">Tüm durumlar</option>{STATUSES.map(s=><option key={s}>{s}</option>)}</select></div>
 <div className="tablewrap"><table><thead><tr><th>Daire</th><th>Kat</th><th>Tip</th><th>Brüt m²</th><th>Net m²</th><th>Durum</th>{admin&&<th>Danışman ata</th>}</tr></thead><tbody>{shown.map(x=><tr key={x.id}><td><b>{x.block} · {x.unit_no}</b></td><td>{x.floor}</td><td>{x.unit_type}</td><td>{x.gross_area??'—'}</td><td>{x.net_area??'—'}</td><td><select value={x.status} disabled={!admin&&!STATUSES.includes(x.status)} onChange={e=>changeStatus(x.id,e.target.value)}>{(admin?['Toprak Sahibi',...STATUSES]:STATUSES).map(s=><option key={s}>{s}</option>)}</select></td>{admin&&<td><select defaultValue="" onChange={e=>assign(x.id,e.target.value)}><option value="">Atanmamış / kaldır</option>{users.filter(u=>u.role==='advisor').map(u=><option key={u.id} value={u.id}>{u.full_name||u.email}</option>)}</select></td>}</tr>)}</tbody></table>{!shown.length&&<p className="empty">Bu filtreye uygun daire bulunamadı.</p>}</div><div className="foot">{loading?'Yükleniyor…':`${shown.length} / ${items.length} daire gösteriliyor`}</div></section>
 {admin&&<section className="panel history"><h2>Son durum değişiklikleri</h2>{history.length?<div className="tablewrap"><table><thead><tr><th>Daire</th><th>Eski durum</th><th>Yeni durum</th><th>İşlemi yapan</th><th>Tarih</th></tr></thead><tbody>{history.map(h=><tr key={h.id}><td>{h.apartment_code}</td><td>{h.old_status||'—'}</td><td>{h.new_status}</td><td>{h.changed_by_name||'—'}</td><td>{new Date(h.changed_at).toLocaleString('tr-TR')}</td></tr>)}</tbody></table></div>:<p className="muted">Henüz işlem kaydı yok.</p>}</section>}
 </main></>;
}
createRoot(document.getElementById('root')).render(<App/>);
