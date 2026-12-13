import React, {useEffect, useState} from 'react';

const STAGES = ['Yeni','İlk Temas','Görüşme','Daire Gösterimi','Teklif','Pazarlık','Kapora','Satış','Olumsuz','Takipte'];
const SOURCES = ['WhatsApp','Telefon','Web','Tavsiye','Ofis','Diğer'];
const TYPES = [
  {value:'call',label:'Telefon görüşmesi'},
  {value:'whatsapp',label:'WhatsApp'},
  {value:'meeting',label:'Toplantı'},
  {value:'visit',label:'Daire ziyareti'},
  {value:'email',label:'E-posta'},
  {value:'offer',label:'Teklif'},
  {value:'note',label:'Not'}
];
const localDateTime = (value = new Date()) => {
  const d = new Date(value);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0,16);
};
const newDraft = (userId, isAdmin) => ({
  full_name:'', phone:'', email:'', budget_min:'', budget_max:'',
  source:'WhatsApp', stage:'Yeni', assigned_to:isAdmin?'':userId,
  first_contact_at:localDateTime(), next_follow_up_at:'', notes:'', loss_reason:''
});
const dateText = value => value ? new Date(value).toLocaleString('tr-TR',{dateStyle:'short',timeStyle:'short'}) : '—';
const money = value => value === null || value === undefined || value === '' ? '—' :
  new Intl.NumberFormat('tr-TR',{style:'currency',currency:'TRY',maximumFractionDigits:0}).format(Number(value));

export default function CRM({supabase, session, profile, admin, users, items}) {
  const [customers,setCustomers] = useState([]);
  const [query,setQuery] = useState('');
  const [stageFilter,setStageFilter] = useState('');
  const [followFilter,setFollowFilter] = useState('');
  const [formOpen,setFormOpen] = useState(false);
  const [editId,setEditId] = useState(null);
  const [draft,setDraft] = useState(newDraft(session.user.id,admin));
  const [active,setActive] = useState(null);
  const [activities,setActivities] = useState([]);
  const [interests,setInterests] = useState([]);
  const [activityType,setActivityType] = useState('call');
  const [activitySummary,setActivitySummary] = useState('');
  const [activityDetails,setActivityDetails] = useState('');
  const [activityDate,setActivityDate] = useState(localDateTime());
  const [activityApartment,setActivityApartment] = useState('');
  const [interestApartment,setInterestApartment] = useState('');
  const [error,setError] = useState('');
  const [saving,setSaving] = useState(false);

  async function loadCustomers() {
    const {data,error} = await supabase.from('customers')
      .select('id,full_name,phone,email,budget_min,budget_max,source,stage,assigned_to,created_by,first_contact_at,last_contact_at,next_follow_up_at,notes,loss_reason,created_at,updated_at')
      .order('updated_at',{ascending:false}).limit(500);
    if(error) setError('Müşteri kayıtları okunamadı: '+error.message);
    else setCustomers(data||[]);
  }
  useEffect(() => {
    loadCustomers();
    const channel = supabase.channel('crm-live-'+session.user.id)
      .on('postgres_changes',{event:'*',schema:'public',table:'customers'},loadCustomers)
      .subscribe();
    return () => supabase.removeChannel(channel);
  },[supabase,session.user.id]);

  async function loadDetail(customer) {
    setActive(customer);
    setInterestApartment('');
    const [activityResult,interestResult] = await Promise.all([
      supabase.from('customer_interactions')
        .select('id,interaction_type,summary,details,occurred_at,apartment_id,created_by')
        .eq('customer_id',customer.id).order('occurred_at',{ascending:false}).limit(100),
      supabase.from('customer_apartment_interests')
        .select('id,apartment_id,created_at')
        .eq('customer_id',customer.id).order('created_at',{ascending:false})
    ]);
    if(activityResult.error || interestResult.error) {
      setError('Müşteri detayları yüklenemedi: '+(activityResult.error?.message||interestResult.error?.message));
      return;
    }
    setActivities(activityResult.data||[]);
    setInterests(interestResult.data||[]);
  }

  function openForm(customer=null) {
    setEditId(customer?.id||null);
    setDraft(customer ? {
      full_name:customer.full_name||'',phone:customer.phone||'',email:customer.email||'',
      budget_min:customer.budget_min??'',budget_max:customer.budget_max??'',
      source:customer.source||'Diğer',stage:customer.stage||'Yeni',
      assigned_to:customer.assigned_to||session.user.id,
      first_contact_at:localDateTime(customer.first_contact_at||new Date()),
      next_follow_up_at:customer.next_follow_up_at?localDateTime(customer.next_follow_up_at):'',
      notes:customer.notes||'',loss_reason:customer.loss_reason||''
    } : newDraft(session.user.id,admin));
    setActive(null);
    setFormOpen(true);
  }

  async function saveCustomer(event) {
    event.preventDefault();
    if(saving) return;
    setSaving(true);setError('');
    const min = draft.budget_min===''?null:Number(draft.budget_min);
    const max = draft.budget_max===''?null:Number(draft.budget_max);
    if(min!==null && max!==null && min>max) {
      setError('Minimum bütçe maksimum bütçeden büyük olamaz.');
      setSaving(false);return;
    }
    const payload = {
      full_name:draft.full_name.trim(),phone:draft.phone.trim(),email:draft.email.trim()||null,
      budget_min:min,budget_max:max,source:draft.source,stage:draft.stage,
      ...(admin&&editId?{assigned_to:draft.assigned_to}:{}),
      first_contact_at:new Date(draft.first_contact_at).toISOString(),
      next_follow_up_at:draft.next_follow_up_at?new Date(draft.next_follow_up_at).toISOString():null,
      notes:draft.notes.trim()||null,loss_reason:draft.loss_reason.trim()||null
    };
    const result = editId
      ? await supabase.from('customers').update(payload).eq('id',editId).select().single()
      : await supabase.from('customers').insert({...payload,created_by:session.user.id,assigned_to:admin?draft.assigned_to:session.user.id}).select().single();
    if(result.error) {
      setError('Müşteri kaydedilemedi: '+result.error.message);
      setSaving(false);return;
    }
    setFormOpen(false);setSaving(false);
    await loadCustomers();
  }

  async function addActivity(event) {
    event.preventDefault();
    if(!active || !activitySummary.trim()) return;
    const {error} = await supabase.from('customer_interactions').insert({
      customer_id:active.id,interaction_type:activityType,summary:activitySummary.trim(),
      details:activityDetails.trim()||null,occurred_at:new Date(activityDate).toISOString(),
      apartment_id:activityApartment||null,created_by:session.user.id
    });
    if(error) {setError('Görüşme kaydedilemedi: '+error.message);return;}
    setActivitySummary('');setActivityDetails('');setActivityDate(localDateTime());setActivityApartment('');
    await loadDetail(active);await loadCustomers();
  }

  async function addInterest() {
    if(!active||!interestApartment) return;
    const {error} = await supabase.from('customer_apartment_interests').insert({
      customer_id:active.id,apartment_id:interestApartment,created_by:session.user.id
    });
    if(error) {setError(error.code==='23505'?'Bu daire zaten müşteriye eklenmiş.':'Daire eklenemedi: '+error.message);return;}
    await loadDetail(active);
  }

  async function updateStage(stage) {
    if(!active) return;
    const {error} = await supabase.from('customers').update({stage}).eq('id',active.id);
    if(error) {setError('Aşama güncellenemedi: '+error.message);return;}
    const updated = {...active,stage};setActive(updated);await loadCustomers();
  }

  const visible = customers.filter(c => {
    const term = query.toLocaleLowerCase('tr').trim();
    const textMatch = !term || [c.full_name,c.phone,c.email].join(' ').toLocaleLowerCase('tr').includes(term);
    const stageMatch = !stageFilter || c.stage===stageFilter;
    const due = c.next_follow_up_at ? new Date(c.next_follow_up_at) : null;
    const today = new Date().toDateString();
    const followMatch = !followFilter ||
      (followFilter==='today' && due && due.toDateString()===today) ||
      (followFilter==='overdue' && due && due<new Date() && due.toDateString()!==today) ||
      (followFilter==='none' && !due);
    return textMatch && stageMatch && followMatch;
  });
  const todayCount = customers.filter(c=>c.next_follow_up_at&&new Date(c.next_follow_up_at).toDateString()===new Date().toDateString()).length;
  const overdueCount = customers.filter(c=>c.next_follow_up_at&&new Date(c.next_follow_up_at)<new Date()&&new Date(c.next_follow_up_at).toDateString()!==new Date().toDateString()).length;
  const activeCount = customers.filter(c=>!['Satış','Olumsuz'].includes(c.stage)).length;
  const assignedName = id => users.find(u=>u.id===id)?.full_name || (id===session.user.id?profile?.full_name:'—');
  const apartmentName = id => {
    const a=items.find(x=>x.id===id);
    return a ? a.block+' · '+a.unit_no : 'Daire';
  };
  const whatsappNumber = active ? active.phone.replace(/\D/g,'').replace(/^0/,'90') : '';

  return <section className="panel crm-panel">
    <div className="crm-heading">
      <div><div className="eyebrow">MÜŞTERİ İLİŞKİLERİ</div><h2>Müşteri CRM</h2><p className="muted">Müşteriler, ilgilendikleri daireler ve görüşme geçmişi.</p></div>
      <button type="button" onClick={()=>openForm()}>+ Yeni müşteri</button>
    </div>
    <div className="crm-stats">
      <div><small>Toplam müşteri</small><b>{customers.length}</b></div>
      <div><small>Aktif takip</small><b>{activeCount}</b></div>
      <div><small>Bugün takip</small><b>{todayCount}</b></div>
      <div><small>Geciken takip</small><b>{overdueCount}</b></div>
    </div>
    <div className="toolbar crm-toolbar">
      <input placeholder="Müşteri adı, telefon veya e-posta ara..." value={query} onChange={e=>setQuery(e.target.value)}/>
      <select value={stageFilter} onChange={e=>setStageFilter(e.target.value)}><option value="">Tüm aşamalar</option>{STAGES.map(s=><option key={s}>{s}</option>)}</select>
      <select value={followFilter} onChange={e=>setFollowFilter(e.target.value)}><option value="">Tüm takipler</option><option value="today">Bugün takip</option><option value="overdue">Geciken takip</option><option value="none">Takip tarihi yok</option></select>
    </div>
    <div className="tablewrap"><table><thead><tr><th>Müşteri</th><th>Telefon</th><th>Danışman</th><th>Aşama</th><th>İlk temas</th><th>Son temas</th><th>Sonraki takip</th><th></th></tr></thead><tbody>
      {visible.map(c=><tr key={c.id}>
        <td><b>{c.full_name}</b><br/><small className="muted">{c.email||'E-posta yok'}</small></td>
        <td>{c.phone}</td><td>{assignedName(c.assigned_to)}</td>
        <td><span className="crm-stage">{c.stage}</span></td>
        <td>{dateText(c.first_contact_at)}</td><td>{dateText(c.last_contact_at)}</td>
        <td className={c.next_follow_up_at&&new Date(c.next_follow_up_at)<new Date()?'overdue-text':''}>{dateText(c.next_follow_up_at)}</td>
        <td><button type="button" className="small" onClick={()=>loadDetail(c)}>Detay</button></td>
      </tr>)}
    </tbody></table>{visible.length===0&&<p className="empty">Arama veya filtreye uygun müşteri bulunamadı.</p>}</div>
    <div className="crm-mobile-cards">{visible.map(c=><article className="crm-mobile-card" key={c.id}>
      <div className="crm-mobile-card-head"><div><b>{c.full_name}</b><small>{c.email||'E-posta yok'}</small></div><span className="crm-stage">{c.stage}</span></div>
      <div className="crm-mobile-fields">
        <div><small>Telefon</small><b>{c.phone||'—'}</b></div>
        <div><small>Danışman</small><b>{assignedName(c.assigned_to)}</b></div>
        <div><small>İlk temas</small><b>{dateText(c.first_contact_at)}</b></div>
        <div><small>Son temas</small><b>{dateText(c.last_contact_at)}</b></div>
        <div className={c.next_follow_up_at&&new Date(c.next_follow_up_at)<new Date()?'overdue-text':''}><small>Sonraki takip</small><b>{dateText(c.next_follow_up_at)}</b></div>
      </div>
      <div className="crm-mobile-actions">
        <a className="whatsapp-link" href={'https://wa.me/'+String(c.phone||'').replace(/\\D/g,'').replace(/^0/,'90')} target="_blank" rel="noreferrer">WhatsApp'ta aç</a>
        <button type="button" className="small crm-mobile-detail" onClick={()=>loadDetail(c)}>Müşteri detayını aç</button>
      </div>
    </article>)}{visible.length===0&&<p className="empty">Arama veya filtreye uygun müşteri bulunamadı.</p>}</div>
    <div className="foot">{visible.length} müşteri gösteriliyor · Danışmanlar yalnızca kendi müşteri kayıtlarını görür.</div>
    {error&&<div className="alert crm-alert">{error}<button type="button" className="ghost small" onClick={()=>setError('')}>Kapat</button></div>}

    {formOpen&&<div className="modal-backdrop crm-modal-layer" onMouseDown={e=>{if(e.target===e.currentTarget)setFormOpen(false)}}>
      <form className="request-modal crm-form" onSubmit={saveCustomer}>
        <div className="section-title"><div><div className="eyebrow">MÜŞTERİ KAYDI</div><h2>{editId?'Müşteriyi düzenle':'Yeni müşteri'}</h2></div><button type="button" className="ghost close" onClick={()=>setFormOpen(false)}>×</button></div>
        <label>Müşteri adı soyadı<input required value={draft.full_name} onChange={e=>setDraft({...draft,full_name:e.target.value})}/></label>
        <div className="form-grid"><label>Telefon<input required type="tel" value={draft.phone} onChange={e=>setDraft({...draft,phone:e.target.value})} placeholder="05xx xxx xx xx"/></label><label>E-posta<input type="email" value={draft.email} onChange={e=>setDraft({...draft,email:e.target.value})}/></label></div>
        <div className="form-grid"><label>Minimum bütçe (TL)<input type="number" min="0" value={draft.budget_min} onChange={e=>setDraft({...draft,budget_min:e.target.value})}/></label><label>Maksimum bütçe (TL)<input type="number" min="0" value={draft.budget_max} onChange={e=>setDraft({...draft,budget_max:e.target.value})}/></label></div>
        <div className="form-grid"><label>Müşteri kaynağı<select value={draft.source} onChange={e=>setDraft({...draft,source:e.target.value})}>{SOURCES.map(s=><option key={s}>{s}</option>)}</select></label><label>Satış aşaması<select value={draft.stage} onChange={e=>setDraft({...draft,stage:e.target.value})}>{STAGES.map(s=><option key={s}>{s}</option>)}</select></label></div>
        {admin&&<label>Sorumlu danışman<select required value={draft.assigned_to} onChange={e=>setDraft({...draft,assigned_to:e.target.value})}><option value="">Danışman seçin</option>{users.filter(u=>u.role==='advisor').map(u=><option key={u.id} value={u.id}>{u.full_name||u.email}</option>)}</select></label>}
        <div className="form-grid"><label>İlk temas tarihi<input type="datetime-local" required value={draft.first_contact_at} onChange={e=>setDraft({...draft,first_contact_at:e.target.value})}/></label><label>Sonraki takip<input type="datetime-local" value={draft.next_follow_up_at} onChange={e=>setDraft({...draft,next_follow_up_at:e.target.value})}/></label></div>
        <label>Notlar<textarea value={draft.notes} onChange={e=>setDraft({...draft,notes:e.target.value})} placeholder="Müşterinin beklentileri ve önemli bilgiler..."/></label>
        {draft.stage==='Olumsuz'&&<label>Olumsuz sonuç nedeni<input value={draft.loss_reason} onChange={e=>setDraft({...draft,loss_reason:e.target.value})}/></label>}
        <div className="modal-actions"><button type="button" className="ghost" onClick={()=>setFormOpen(false)}>Vazgeç</button><button type="submit" disabled={saving}>{saving?'Kaydediliyor…':'Kaydet'}</button></div>
      </form>
    </div>}

    {active&&<div className="modal-backdrop crm-modal-layer" onMouseDown={e=>{if(e.target===e.currentTarget)setActive(null)}}>
      <section className="request-modal customer-detail">
        <div className="section-title"><div><div className="eyebrow">MÜŞTERİ DOSYASI</div><h2>{active.full_name}</h2><p className="muted">{active.phone} · {active.email||'E-posta yok'}</p></div><button type="button" className="ghost close" onClick={()=>setActive(null)}>×</button></div>
        {error&&<div className="alert crm-alert">{error}<button type="button" className="ghost small" onClick={()=>setError('')}>Kapat</button></div>}
        <div className="customer-actions"><a className="whatsapp-link" href={'https://wa.me/'+whatsappNumber} target="_blank" rel="noreferrer">WhatsApp'ta aç</a><button type="button" className="ghost" onClick={()=>openForm(active)}>Düzenle</button></div>
        <div className="form-grid"><div className="detail-box"><small>Bütçe</small><b>{active.budget_min||active.budget_max?money(active.budget_min)+' – '+money(active.budget_max):'Belirtilmedi'}</b></div><div className="detail-box"><small>Kaynak</small><b>{active.source}</b></div></div>
        <div className="form-grid"><div className="detail-box"><small>İlk temas</small><b>{dateText(active.first_contact_at)}</b></div><div className="detail-box"><small>Sonraki takip</small><b>{dateText(active.next_follow_up_at)}</b></div></div>
        <label>Satış aşaması<select value={active.stage} onChange={e=>updateStage(e.target.value)}>{STAGES.map(s=><option key={s}>{s}</option>)}</select></label>
        {active.notes&&<div className="detail-note"><small>Müşteri notları</small><p>{active.notes}</p></div>}
        {active.loss_reason&&<div className="detail-note"><small>Olumsuz sonuç nedeni</small><p>{active.loss_reason}</p></div>}

        <div className="crm-subsection"><h3>İlgilendiği daireler</h3>
          <div className="inline-add"><select value={interestApartment} onChange={e=>setInterestApartment(e.target.value)}><option value="">Daire seçin</option>{items.map(a=><option key={a.id} value={a.id}>{a.block} · {a.unit_no} — {a.unit_type||''} — {money(a.sale_price)}</option>)}</select><button type="button" disabled={!interestApartment} onClick={addInterest}>Daire ekle</button></div>
          {interests.length?<div className="interest-list">{interests.map(it=>{const a=items.find(x=>x.id===it.apartment_id);return <div key={it.id}><b>{a?a.block+' · '+a.unit_no:'Daire kaydı'}</b><span>{a?money(a.sale_price):'Daire listesinde görünmüyor'}</span></div>})}</div>:<p className="muted">Henüz daire eklenmedi.</p>}
        </div>

        <div className="crm-subsection"><h3>Görüşme geçmişi</h3>
          <form className="interaction-form" onSubmit={addActivity}>
            <div className="form-grid"><label>Görüşme türü<select value={activityType} onChange={e=>setActivityType(e.target.value)}>{TYPES.map(t=><option key={t.value} value={t.value}>{t.label}</option>)}</select></label><label>Tarih<input type="datetime-local" required value={activityDate} onChange={e=>setActivityDate(e.target.value)}/></label></div>
            <label>Kısa özet<input required value={activitySummary} onChange={e=>setActivitySummary(e.target.value)} placeholder="Örn. 3+1 daire için tekrar aranacak"/></label>
            <label>Detay<textarea value={activityDetails} onChange={e=>setActivityDetails(e.target.value)} placeholder="Görüşme notu..."/></label>
            <label>İlgili daire (isteğe bağlı)<select value={activityApartment} onChange={e=>setActivityApartment(e.target.value)}><option value="">Daire seçilmedi</option>{items.map(a=><option key={a.id} value={a.id}>{a.block} · {a.unit_no}</option>)}</select></label>
            <button type="submit">Görüşmeyi kaydet</button>
          </form>
          {activities.length?<div className="timeline">{activities.map(i=><article key={i.id}><div className="timeline-head"><b>{TYPES.find(t=>t.value===i.interaction_type)?.label||i.interaction_type}</b><time>{dateText(i.occurred_at)}</time></div><strong>{i.summary}</strong>{i.details&&<p>{i.details}</p>}{i.apartment_id&&<small>{apartmentName(i.apartment_id)}</small>}</article>)}</div>:<p className="muted">Henüz görüşme kaydı yok.</p>}
        </div>
      </section>
    </div>}
  </section>;
}
