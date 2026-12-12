const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
if(window.pdfjsLib) pdfjsLib.GlobalWorkerOptions.workerSrc='vendor/pdf.worker.min.js';
const MONTHS=['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'];
const DAYS=['อาทิตย์','จันทร์','อังคาร','พุธ','พฤหัสบดี','ศุกร์','เสาร์'];
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const dt=s=>{const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const thDate=(s,day)=>{if(!s)return'……………';const d=dt(s);return (day?'วัน'+DAYS[d.getDay()]+'ที่ ':'')+d.getDate()+' '+MONTHS[d.getMonth()]+' '+(d.getFullYear()+543)};
const num=s=>String(s).replace(/[๐-๙]/g,c=>'๐๑๒๓๔๕๖๗๘๙'.indexOf(c)); /* เลขอารบิกทั้งหมด */
const key=h=>String(h??'').replace(/\D/g,'').replace(/^0+/,'');

/* การตั้งค่า (ไม่มีข้อมูลผู้ป่วย) เก็บในเบราว์เซอร์ */
const DEF={oldDate:'',newDate:'',newTime:'13.00 – 16.30',docDate:iso(new Date()),clinic:'คลินิกกระดูกและข้อ',doctor:'',reason:'ติดราชการ',place:'ตึกผู้ป่วยนอก 1',docNo:'พร 0027.310/พิเศษ',tel:'0 5459 7115 ต่อ 111',unit:'ตึกผู้ป่วยนอก',size:100,lead:100,
showAddr:true};
const B=(id,label,x,y,w,text,o)=>Object.assign({id,label,x,y,w,text,size:100,align:'left',indent:0,bold:false,hide:false},o);
const BODY='เนื่องจากวันนัดของท่าน {วันนัดเดิม} {แพทย์} {เหตุผล} โรงพยาบาลร้องกวาง จึงขอเลื่อนวันนัดของท่านเป็น{วันนัดใหม่} {เวลา} น. โดยขอให้ท่านนำใบนัดเดิมมาด้วย หากมีข้อสงสัย โปรดติดต่อ โทร. {โทร} ในวันและเวลาราชการ\nโรงพยาบาลร้องกวางขออภัยในความไม่สะดวกมา ณ โอกาสนี้';
const FORM_V=2; /* เปลี่ยนเลขเมื่อเปลี่ยนฟอร์มเริ่มต้น */
const LAYOUT=()=>[
  B('head','หัวกระดาษ: ตึกผู้ป่วยนอก',129,18,70,'{จุดบริการ} โรงพยาบาลร้องกวาง',{bold:true}),
  B('addr','หัวกระดาษ: ที่อยู่ / โทร',129.5,25,60.5,'323 หมู่ที่ 6 ตำบลร้องเข็ม อำเภอร้องกวาง จังหวัดแพร่ 54140\nโทร. {โทร}'),
  B('no','เลขที่หนังสือ',25,40,70,'ที่ {เลขที่}'),
  B('date','วันที่',70,49,75,'{วันที่}',{align:'center'}),
  B('subject','เรื่อง',25,58,165,'เรื่อง    ขอเลื่อนวันนัดตรวจ{คลินิก}'),
  B('to','เรียน',25,66,165,'เรียน    {ชื่อ} (HN {HN})',{hide:true}),
  B('body','เนื้อความ',25,75,165,BODY,{indent:25}),
  B('close','คำลงท้าย',56.5,111.5,105,'จึงเรียนมาเพื่อทราบ',{align:'center'}),
  B('unit','ท้ายจดหมาย: ตึกผู้ป่วยนอก',56.5,119.5,105,'{หน่วยงาน} โรงพยาบาลร้องกวาง',{align:'center'}),
  B('rule','เส้นแบ่งส่วนที่อยู่',23,215.5,170,'',{rule:true,env:true}),
  B('from','ที่อยู่ผู้ส่ง',23,223,65,'โรงพยาบาลร้องกวาง\n323 หมู่ที่ 6 ตำบลร้องเข็ม\nอำเภอร้องกวาง จังหวัดแพร่ 54140',{size:105,env:true}),
  B('rcpt','ที่อยู่ผู้รับ',112.5,223.5,80,'{ที่อยู่ผู้รับ}',{size:130,bold:true,env:true}),
];
let S={...DEF}; try{Object.assign(S,JSON.parse(localStorage.getItem('pl_set')||'{}'),{docDate:DEF.docDate})}catch(e){}
if(S.formV!==FORM_V||!Array.isArray(S.layout)||!S.layout.length){S.layout=LAYOUT();S.size=S.lead=100;S.formV=FORM_V}
const save=()=>{try{localStorage.setItem('pl_set',JSON.stringify(S))}catch(e){}};
let P=[], parseInfo={}, addrMap=new Map(), doctorText='';

/* ---------- อ่าน PDF ---------- */
function thaiFix(s){
  const pua={0xF700:'ฐ',0xF701:'ิ',0xF702:'ี',0xF703:'ึ',0xF704:'ื',0xF705:'่',0xF706:'้',0xF707:'๊',0xF708:'๋',0xF709:'์',0xF70A:'่',0xF70B:'้',0xF70C:'๊',0xF70D:'๋',0xF70E:'์',0xF70F:'ญ',0xF710:'ั',0xF711:'ํ',0xF712:'็',0xF713:'่',0xF714:'้',0xF715:'๊',0xF716:'๋',0xF717:'์',0xF718:'ุ',0xF719:'ู',0xF71A:'ฺ'};
  return s.replace(/[-]/g,c=>pua[c.charCodeAt(0)]||c).replace(/ํ([่-๋]?)า/g,'$1ำ').replace(/\u0000/g,'');
}
function toISO(s){let [d,m,y]=s.split('/').map(Number); if(y<100)y+=y>=60?2500:2000; if(y>2400)y-=543; return iso(new Date(y,m-1,d));}
function parseLine(items){
  items=items.filter(i=>i.s.trim()).sort((a,b)=>a.x-b.x);
  const all=items.map(i=>i.s).join(' ');
  const dates=all.match(/\d{1,2}\/\d{1,2}\/\d{2,4}/g)||[];
  if(!dates.length) return null;
  const hi=items.findIndex(i=>/(^|\s)\d{9}(\s|$|\D)/.test(i.s));
  if(hi<0) return {bad:all};
  const hn=items[hi].s.match(/\d{9}/)[0];
  const seqM=items.slice(0,hi+1).map(i=>i.s).join(' ').match(/(?:^|\s)(\d{1,4})\s+\d{9}/);
  let name=items[hi].s.split(hn)[1]||'', end=items[hi].x+items[hi].w, j=hi+1;
  for(;j<items.length;j++){
    const it=items[j], gap=it.x-end;
    if(/^(ศัลยกรรม|อายุรกรรม|คลินิก|กุมาร|สูติ|จักษุ|ทันต)/.test(it.s.trim())||(name.trim()&&gap>30)) break;
    name+=(gap>1.5?' ':'')+it.s; end=it.x+it.w;
  }
  name=thaiFix(name).split(/ศัลยกรรม|คลินิก/)[0].replace(/\s+/g,' ').trim();
  const times=all.match(/\b\d{1,2}:\d{2}\b/g)||[];
  return {seq:seqM?+seqM[1]:null,hn,name,appt:toISO(dates[dates.length-1]),time:times.pop()||'',rest:items.slice(j).map(i=>i.s).join(' ')};
}
async function readPdf(buf){
  const pdf=await pdfjsLib.getDocument({data:buf,isEvalSupported:false}).promise;
  const rows=[],bad=[];let chars=0,text='';
  for(let n=1;n<=pdf.numPages;n++){
    const tc=await (await pdf.getPage(n)).getTextContent();
    const lines=[];
    for(const t of tc.items){
      const s=thaiFix(t.str); chars+=s.trim().length; text+=s;
      if(!s.trim()) continue;
      const y=t.transform[5];
      let L=lines.find(l=>Math.abs(l.y-y)<4); if(!L){L={y,items:[]};lines.push(L)}
      L.items.push({s,x:t.transform[4],w:t.width});
    }
    lines.sort((a,b)=>b.y-a.y).forEach(l=>{const r=parseLine(l.items); if(!r)return; r.bad?bad.push(r.bad):rows.push(r)});
  }
  return {rows,bad,chars,pages:pdf.numPages,text};
}
function loadRows(res){
  doctorText=res.text||'';
  P=res.rows.map(r=>({...r,send:true,own:'',addr:''}));
  parseInfo=res;
  const c={};P.forEach(p=>{if(p.appt)c[p.appt]=(c[p.appt]||0)+1});
  const main=Object.keys(c).sort((a,b)=>c[b]-c[a])[0];
  if(main){S.oldDate=main; P.forEach(p=>p.send=!p.appt||p.appt===main); save(); fillForm();}
  applyAddr(); renderAll();
}
$('#fPdf').onchange=async e=>{
  const f=e.target.files[0]; if(!f)return;
  const m=$('#mPdf'); m.innerHTML='<div class="msg warn">กำลังอ่าน…</div>';
  try{
    const res=await readPdf(await f.arrayBuffer()); loadRows(res);
    m.innerHTML=res.rows.length?`<div class="msg ok">อ่านได้ ${res.rows.length} รายการ จาก ${res.pages} หน้า — ไปตรวจสอบในเมนู 3</div>`
      :`<div class="msg err">${res.chars<50?'ไฟล์นี้เป็นภาพสแกน อ่านตัวอักษรไม่ได้ — ให้ Export PDF จาก HOSxP โดยตรง':'ไม่พบรายการในรูปแบบ HN + วันที่นัด'}</div>`;
  }catch(err){m.innerHTML=`<div class="msg err">อ่านไฟล์ไม่ได้: ${esc(err.message)}</div>`}
};

async function sheetRows(f){
  let wb;
  if(f.name.toLowerCase().endsWith('.csv')){
    const buf=await f.arrayBuffer(); let t=new TextDecoder().decode(buf);
    if(t.includes('\uFFFD')) t=new TextDecoder('windows-874').decode(buf);
    wb=XLSX.read(t,{type:'string',raw:true});
  } else wb=XLSX.read(await f.arrayBuffer());
  return XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{defval:'',raw:true});
}
const NAMERE=/ชื่อ|name/i; /* ชื่อ, ptname, patient_name, ชื่อ-สกุล */
const pick=(r,re)=>{const k=Object.keys(r).find(k=>re.test(k.trim()));return k===undefined?'':r[k]};
const txt=(r,re)=>String(pick(r,re)).trim();
function cellDate(v){
  if(typeof v==='number'){const d=XLSX.SSF.parse_date_code(v);if(!d)return'';return iso(new Date(d.y>2400?d.y-543:d.y,d.m-1,d.d))}
  let t=String(v).trim().replace(/[๐-๙]/g,c=>'๐๑๒๓๔๕๖๗๘๙'.indexOf(c)), m=t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if(m) t=`${m[3]}/${m[2]}/${m[1]}`;
  m=t.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{2}|\d{4})(\s|$)/);
  return m&&+m[2]>=1&&+m[2]<=12&&+m[1]>=1&&+m[1]<=31?toISO(`${m[1]}/${m[2]}/${m[3]}`):'';
}
const readAddr=r=>({addr:txt(r,/^ที่อยู่|^addr/i).replace(/\s+/g,' ')});
$('#fXls').onchange=async e=>{
  const f=e.target.files[0]; if(!f)return;
  const m=$('#mXls');
  try{
    const data=await sheetRows(f);
    if(!data.length) throw new Error('ไฟล์ยังไม่มีข้อมูลผู้ป่วย');
    if(!Object.keys(data[0]).some(k=>/^hn$/i.test(k.trim()))) throw new Error('ไม่พบคอลัมน์ HN ในแถวแรก');
    const miss=[['ชื่อผู้ป่วย',NAMERE],['วันที่นัด',/^วัน.*นัด|นัดวันที่|nextdate/i]].filter(([,re])=>!Object.keys(data[0]).some(k=>re.test(k.trim()))).map(x=>x[0]);
    if(miss.length) throw new Error('ไม่พบคอลัมน์ '+miss.join(', ')+' (หัวคอลัมน์ในไฟล์: '+Object.keys(data[0]).join(' | ')+')');
    const bad=[], rows=[];
    data.forEach((r,i)=>{
      const hn=txt(r,/^hn$/i), name=txt(r,NAMERE).replace(/\s+/g,' ');
      if(!hn){if(name) bad.push(i+2); return}
      if(!rows.length&&!Object.keys(r).some(k=>/^ที่อยู่|^addr/i.test(k.trim()))) throw new Error('ไม่พบคอลัมน์ ที่อยู่ผู้ป่วย');
      rows.push({hn,name,clinic:txt(r,/^คลินิก|clinic/i),appt:cellDate(pick(r,/^วัน.*นัด|นัดวันที่|nextdate/i)),time:'',...readAddr(r)});
    });
    addrMap=new Map(); loadRows({rows,bad,text:''});
    P.forEach((p,i)=>p.addr=rows[i].addr);
    renderAll();
    m.innerHTML=`<div class="msg ok">อ่านได้ ${rows.length} ราย — ไปตรวจสอบในเมนู 3</div>`+(bad.length?`<div class="msg err">แถวที่ไม่มี HN: ${bad.join(', ')}</div>`:'');
  }catch(err){m.innerHTML=`<div class="msg err">อ่านไฟล์ไม่ได้: ${esc(err.message)}</div>`}
  e.target.value='';
};

/* ---------- ที่อยู่ ---------- */
function applyAddr(){
  P.forEach(p=>{const a=addrMap.get(key(p.hn)); if(!a)return;
    if(a.addr) p.addr=a.addr;
    p.addrName=a.name;});
}
$('#fAddr').onchange=async e=>{
  const f=e.target.files[0]; if(!f)return;
  try{
    const rows=await sheetRows(f);
    addrMap=new Map();
    rows.forEach(r=>{const hn=key(txt(r,/^hn$/i)); if(hn) addrMap.set(hn,{name:txt(r,NAMERE),...readAddr(r)})});
    applyAddr(); renderAll();
    const n=P.filter(p=>addrMap.has(key(p.hn))).length;
    $('#mAddr').innerHTML=addrMap.size?`<div class="msg ${n<P.length?'warn':'ok'}">ไฟล์ที่อยู่ ${addrMap.size} ราย จับคู่ได้ ${n}/${P.length}</div>`:'<div class="msg err">ไม่พบคอลัมน์ HN</div>';
  }catch(err){$('#mAddr').innerHTML=`<div class="msg err">อ่านไฟล์ไม่ได้: ${esc(err.message)}</div>`}
};
const AOA=()=>[['HN','ชื่อผู้ป่วย','ที่อยู่ผู้ป่วย','คลินิก','วันที่นัด'],...P.map(p=>[p.hn,p.name,p.addr,p.clinic||'',p.appt?p.appt.split('-').reverse().join('/'):''])];
function writeX(aoa,name){const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(aoa),'รายชื่อ');XLSX.writeFile(wb,name)}
$('#tpl').onclick=()=>writeX(AOA(),'แบบฟอร์มเลื่อนนัด.xlsx');
$('#xls').onclick=()=>{const a=AOA();a[0].push('รหัสไปรษณีย์','นัดใหม่','ส่งจดหมาย','ผลการติดตาม');P.forEach((p,i)=>a[i+1].push(zipOf(p),p.send?thDate(p.own||S.newDate):'',p.send?'ส่ง':'ไม่ส่ง',''));writeX(a,'ติดตามเลื่อนนัด.xlsx')};

/* ---------- ตรวจสอบ ---------- */
const addrOK=p=>!!p.addr.trim();
/* รหัสไปรษณีย์จังหวัดแพร่ตามอำเภอ (HOSxP ไม่มีรหัสให้) */
const ZIPS={'เมืองแพร่':'54000','เมือง':'54000','ร้องกวาง':'54140','ลอง':'54150','สูงเม่น':'54130','เด่นชัย':'54110','สอง':'54120','วังชิ้น':'54160','หนองม่วงไข่':'54170'};
function autoZip(a){
  const own=a.match(/(?:^|\D)(\d{5})\s*$/); if(own) return own[1];
  const prov=a.match(/(?:จังหวัด|จ\.)\s*([ก-๙]+)/)?.[1];
  const am=a.match(/(?:อำเภอ|อ\.)\s*(เมืองแพร่|เมือง|ร้องกวาง|หนองม่วงไข่|สูงเม่น|เด่นชัย|วังชิ้น|ลอง|สอง(?!แคว|พี่น้อง|ดาว))/)?.[1];
  if(!am||(prov&&prov!=='แพร่')||(am==='เมือง'&&prov!=='แพร่')) return '';
  return ZIPS[am];
}
const zipOf=p=>p.zip||autoZip(p.addr.trim());
function issues(p){
  const e=[],w=[];
  if(!p.name||!/^(นาย|นาง|น\.ส\.|นส\.|นางสาว|ด\.ช\.|ด\.ญ\.|พระ|ส\.|จ\.|ร\.|พ\.|ว่าที่|Mr|Mrs|Miss)/.test(p.name)||/[-�]|(^|\s)[ัิ-ฺ็-๎]/.test(p.name)) e.push('ตรวจชื่อ');
  if(S.showAddr&&!addrOK(p)) e.push('ไม่มีที่อยู่');
  else if(S.showAddr&&!/^\d{5}$/.test(zipOf(p))) w.push('ไม่มีรหัสไปรษณีย์');
  if(!p.appt) e.push('อ่านวันนัดไม่ได้'); else if(p.appt!==S.oldDate) w.push('วันนัดไม่ตรง');
  if(P.filter(q=>q.hn===p.hn).length>1) w.push('HN ซ้ำ');
  if(p.addrName&&p.addrName.replace(/\s/g,'')!==p.name.replace(/\s/g,'')) w.push('ชื่อไม่ตรงไฟล์ที่อยู่');
  if(p.time&&p.time<'12:00') w.push('เดิมนัดเช้า');
  return {e,w};
}
function globalChecks(){
  const e=[],w=[],sel=P.filter(p=>p.send);
  if(!S.newDate) e.push('ยังไม่ได้ระบุวันนัดใหม่');
  const today=iso(new Date());
  for(const d of new Set(sel.map(p=>p.own||S.newDate).filter(Boolean))){
    if(d<=S.oldDate||d<=today) e.push('วันนัดใหม่ '+thDate(d)+' ต้องอยู่หลังวันนัดเดิมและวันนี้');
    if([0,6].includes(dt(d).getDay())) w.push(thDate(d,1)+' เป็นวันหยุดสุดสัปดาห์');
  }
  if(S.newDate&&S.oldDate){const n=Math.round((dt(S.newDate)-dt(S.oldDate))/864e5); if(n>28) w.push(`เลื่อนออกไป ${n} วัน — ให้แพทย์คัดกรองรายที่รอไม่ได้ (หลังผ่าตัด ใส่เฝือก ยาจะหมด)`)}
  if(S.oldDate){const n=Math.round((dt(S.oldDate)-dt(S.docDate))/864e5); if(n<10) w.push(`เหลือ ${n} วันก่อนนัดเดิม จดหมายอาจถึงไม่ทัน ควรโทรแจ้งด้วย`)}
  const cl=[...new Set(sel.map(p=>p.clinic).filter(Boolean))]; if(cl.length>1) w.push('มีหลายคลินิกในรายชื่อที่เลือก: '+cl.join(', ')+' — ใบแจ้งใช้ชื่อคลินิกจากเมนู 2 เหมือนกันทุกฉบับ (เลือกส่งเฉพาะคลินิกได้ที่เมนู 3)');
  if(!S.doctor.trim()) w.push('ยังไม่ได้ใส่ชื่อแพทย์ (เมนู 2)');
  const sur=S.doctor.trim().split(/\s+/).pop(), flat=doctorText.replace(/\s/g,''), nn=s=>s.replace(/ณ/g,'น');
  if(sur&&flat&&!flat.includes(sur)&&nn(flat).includes(nn(sur))) w.push(`นามสกุลแพทย์ "${sur}" สะกด ณ/น ไม่ตรงกับใบรายชื่อ HOSxP — ยืนยันตัวสะกดก่อน`);
  const seq=P.map(p=>p.seq).filter(Boolean);
  if(seq.length){const have=new Set(seq),miss=[];for(let i=1;i<=Math.max(...seq);i++) if(!have.has(i)) miss.push(i); if(miss.length) e.push('ลำดับในใบรายชื่อหายไป: '+miss.slice(0,20).join(', '))}
  if(parseInfo.bad?.length) e.push(`มี ${parseInfo.bad.length} บรรทัด/แถวที่อ่าน HN ไม่ได้ — ตรวจไฟล์ต้นทาง`);
  const txt=S.layout.filter(b=>!off(b)).map(b=>b.text).join(' ');
  for(const k of ['ชื่อ','วันนัดใหม่']) if(!txt.includes('{'+k+'}')&&!(k==='ชื่อ'&&txt.includes('{ที่อยู่ผู้รับ}'))) e.push(`รูปแบบใบแจ้งไม่มี {${k}} (แจ้ง admin ให้แก้ที่หน้าจัดฟอร์ม)`);
  return {e,w};
}
const msgs=(a,c)=>a.map(t=>`<div class="msg ${c}">${esc(t)}</div>`).join('');
function renderSummary(){
  if(!P.length){$('#summary').innerHTML='<div class="msg warn">ยังไม่มีรายชื่อ</div>';return}
  const g=globalChecks(), bad=P.filter(p=>p.send&&issues(p).e.length).length;
  $('#summary').innerHTML=`<div class="msg ok">ทั้งหมด ${P.length} ราย · เลือกส่ง ${P.filter(p=>p.send).length} · พร้อมพิมพ์ ${ready().length} · ต้องแก้ ${bad}</div>`+msgs(g.e,'err')+msgs(g.w,'warn');
}
const ready=()=>P.filter(p=>p.send&&!issues(p).e.length);
const tags=p=>{const i=issues(p);return i.e.map(t=>`<span class="tag err">${t}</span>`).join('')+i.w.map(t=>`<span class="tag warn">${t}</span>`).join('')||'<span class="tag ok">ผ่าน</span>'};
const COLS=[['name','ชื่อ-สกุล'],['addr','ที่อยู่'],['zip','รหัสไปรษณีย์']];
function renderClinicSel(){
  const el=$('#clinicSel'),c={};P.forEach(p=>{const k=p.clinic||'(ไม่ระบุ)';c[k]=(c[k]||0)+1});
  const cur=el.value; el.innerHTML='<option value="">ทุกคลินิก ('+P.length+' ราย)</option>'+Object.entries(c).sort((a,b)=>b[1]-a[1]).map(([k,n])=>`<option value="${esc(k)}">${esc(k)} (${n} ราย)</option>`).join('');
  el.value=[...el.options].some(o=>o.value===cur)?cur:''; el.closest('label').hidden=Object.keys(c).length<2;
}
$('#clinicSel').onchange=e=>{const v=e.target.value;if(v)P.forEach(p=>p.send=(p.clinic||'(ไม่ระบุ)')===v);else P.forEach(p=>p.send=true);$('#verified').checked=false;renderTable();renderSheets()};
function renderTable(){
  renderClinicSel(); renderSummary();
  $('#tb').innerHTML='<tr><th>ส่ง</th><th>ผลตรวจสอบ</th><th>ลำดับ</th><th>HN</th>'+COLS.map(c=>`<th>${c[1]}</th>`).join('')+'<th>คลินิก</th><th>นัดเดิม</th><th>นัดใหม่เฉพาะราย</th></tr>'+
  P.map((p,i)=>`<tr data-i="${i}" class="${p.send?'':'off'}"><td><input type="checkbox" data-k="send" ${p.send?'checked':''}></td><td class="st">${tags(p)}</td><td>${p.seq??''}</td><td>${p.hn}</td>`+
    COLS.map(([k])=>`<td><input type="text" data-k="${k}" value="${esc(k==='zip'?zipOf(p):p[k])}"></td>`).join('')+
    `<td>${esc(p.clinic||'')}</td><td>${thDate(p.appt)}<br>${p.time}</td><td><input type="date" data-k="own" value="${p.own}"></td></tr>`).join('');
}
$('#tb').addEventListener('change',e=>{
  const tr=e.target.closest('tr[data-i]'), k=e.target.dataset.k; if(!tr||!k)return;
  const p=P[+tr.dataset.i]; p[k]=k==='send'?e.target.checked:e.target.value.trim();
  tr.className=p.send?'':'off'; tr.querySelector('[data-k=zip]').value=zipOf(p); $$('#tb tr[data-i]').forEach(r=>r.querySelector('.st').innerHTML=tags(P[+r.dataset.i]));
  renderSummary(); renderSheets();
});

/* ---------- จดหมาย ---------- */
const nb=s=>`<span class="nb">${s}</span>`;
const sender=()=>`โรงพยาบาลร้องกวาง<br>${num('323')} หมู่ที่ ${num(6)} ตำบลร้องเข็ม<br>อำเภอร้องกวาง จังหวัดแพร่ ${num(54140)}`;
const full=n=>n.replace(/^(น\.ส\.|นส\.)\s*/,'นางสาว');
function recip(p){
  const a=p.addr.trim().replace(/\s*(รหัสไปรษณีย์)?\s*(?<!\d)\d{5}$/,'').replace(/\s+(?=อำเภอ|อ\.)/,'\n');
  return [esc(full(p.name)),...(a?esc(a).split('\n'):[]),esc(zipOf(p))].filter(Boolean).join('<br>');
}
const KEYS=['ชื่อ','HN','คลินิก','วันนัดเดิม','วันนัดใหม่','เวลา','แพทย์','เหตุผล','จุดบริการ','โทร','หน่วยงาน','เลขที่','วันที่','ที่อยู่ผู้รับ'];
function fill(t,p){
  const v=s=>esc(num(s));
  const m={'ชื่อ':esc(full(p.name)),HN:p.hn,'คลินิก':esc(S.clinic),'วันนัดเดิม':nb(thDate(p.appt,1)),'วันนัดใหม่':nb(thDate(p.own||S.newDate,1)),'เวลา':nb(v(S.newTime)),'แพทย์':esc(S.doctor),'เหตุผล':esc(S.reason),'จุดบริการ':v(S.place),'โทร':nb(v(S.tel)),'หน่วยงาน':v(S.unit),'เลขที่':v(S.docNo),'วันที่':thDate(S.docDate),'ที่อยู่ผู้รับ':recip(p)};
  return v(t).replace(/\{([^{}]+)\}/g,(x,k)=>k in m?m[k]:x);
}
const off=b=>b.hide||(b.env&&!S.showAddr)||(b.id==='no'&&!S.docNo);
function blockHTML(b,p,edit){
  if(off(b)&&!edit)return'';
  const inner=b.rule?'<div class="rule"></div>':(b.indent?b.text.split('\n').filter(l=>l.trim()):[b.text]).map(l=>`<div style="text-indent:${+b.indent}mm">${fill(l,p)}</div>`).join('');
  return `<div class="blk${off(b)?' hid':''}" data-id="${b.id}" style="left:${+b.x}mm;top:${+b.y}mm;width:${+b.w}mm;font-size:${b.size/100}em;text-align:${b.align};font-weight:${b.bold?700:400}">${inner}</div>`;
}
const letter=(p,edit)=>`<div class="sheet">${S.layout.map(b=>blockHTML(b,p,edit)).join('')}</div>`;
/* ตรวจข้อความทับกัน / หลุดขอบกระดาษ จากตำแหน่งตัวอักษรจริง */
function clashes(sheet){
  const sr=sheet.getBoundingClientRect(), out=new Set(), list=[];
  sheet.querySelectorAll('.blk:not(.hid)').forEach(el=>{
    const rg=document.createRange();rg.selectNodeContents(el);
    let rs=[...rg.getClientRects()].filter(r=>r.width>1&&r.height>1);
    const rule=el.querySelector('.rule'); if(rule){const r=rule.getBoundingClientRect();rs=[{left:r.left,right:r.right,top:r.top,bottom:r.top+1}]}
    else rs=[...el.querySelectorAll(':scope>div')].flatMap(d=>{const x=document.createRange();x.selectNodeContents(d);return [...x.getClientRects()]}).filter(r=>r.width>1);
    list.push({id:el.dataset.id,rs});
  });
  const name=id=>S.layout.find(b=>b.id===id).label, k=sr.width/794;
  list.forEach((a,i)=>{
    if(a.rs.some(r=>r.left<sr.left-1||r.right>sr.right+1||r.bottom>sr.bottom+1||r.top<sr.top-1)) out.add(name(a.id)+' หลุดขอบกระดาษ');
    list.slice(i+1).forEach(c=>{if(a.rs.some(r=>c.rs.some(q=>Math.min(r.right,q.right)-Math.max(r.left,q.left)>2*k&&Math.min(r.bottom,q.bottom)-Math.max(r.top,q.top)>5*k)))out.add(name(a.id)+' ทับกับ '+name(c.id))});
  });
  return [...out];
}
function setLayout(){const d=document.documentElement.style;d.setProperty('--sz',S.size/100);d.setProperty('--ld',S.lead/100)}
const sample=()=>ready()[0]||P[0]||{name:'นางตัวอย่าง ทดสอบ',hn:'990000001',appt:S.oldDate||'2026-12-17',own:'',addr:'1 หมู่ 1 ต.ร้องเข็ม อ.ร้องกวาง จ.แพร่ 54140'};
let sel='head';
const cur=()=>S.layout.find(b=>b.id===sel)||S.layout[0];
function panel(){
  const b=cur(); sel=b.id;
  $('#pick').innerHTML=S.layout.map(x=>`<option value="${x.id}">${esc(x.label)}${x.hide?' (ซ่อน)':''}</option>`).join('');
  $('#pick').value=sel;
  if(document.activeElement!==$('#bt')) $('#bt').value=b.text;
  $('#bt').disabled=!!b.rule;
  $$('[data-b]').forEach(el=>{if(el===document.activeElement&&el.type==='number')return; el.type==='checkbox'?el.checked=b[el.dataset.b]:el.value=b[el.dataset.b]});
  $('#del').disabled=!b.custom;
}
function renderPreview(){
  if(!$('#p-tpl').classList.contains('on'))return;
  setLayout();
  const pv=$('#pv'); pv.innerHTML=letter(sample(),true);
  const sh=pv.firstElementChild, k=Math.min(($('#pvcol').clientWidth||500)/sh.offsetWidth,Math.max(.6,(innerHeight-140)/sh.offsetHeight),1);
  sh.style.transform=`scale(${k})`; pv.style.height=sh.offsetHeight*k+'px'; pv.style.width=sh.offsetWidth*k+'px';
  sh.querySelector(`[data-id="${cur().id}"]`)?.classList.add('sel');
  const unknown=[...S.layout.map(b=>b.text).join(' ').matchAll(/\{([^{}]+)\}/g)].map(m=>m[1]).filter(x=>!KEYS.includes(x));
  $('#pvmsg').innerHTML=msgs(clashes(sh),'warn')+msgs(unknown.map(x=>`ไม่รู้จักคำแทน {${x}}`),'err');
  panel();
}
const changed=()=>{$('#verified').checked=false;save();renderPreview()};
const round=n=>Math.round(n*2)/2;
$('#pv').addEventListener('pointerdown',e=>{
  const el=e.target.closest('.blk'); if(!el)return; e.preventDefault(); $('#pv').focus({preventScroll:true});
  sel=el.dataset.id; const b=cur(), sh=$('#pv .sheet'), mm=sh.getBoundingClientRect().width/210;
  const resize=e.clientX>el.getBoundingClientRect().right-8, x0=e.clientX, y0=e.clientY, o={x:+b.x,y:+b.y,w:+b.w};
  let moved=false;
  $$('#pv .blk').forEach(n=>n.classList.toggle('sel',n===el)); panel();
  const move=ev=>{
    const dx=(ev.clientX-x0)/mm, dy=(ev.clientY-y0)/mm; if(!moved&&Math.abs(dx)<.7&&Math.abs(dy)<.7)return; moved=true;
    if(resize) b.w=Math.max(15,Math.min(210-o.x,round(o.w+dx)));
    else {b.x=Math.max(0,Math.min(200,round(o.x+dx)));b.y=Math.max(0,Math.min(290,round(o.y+dy)))}
    el.style.left=b.x+'mm';el.style.top=b.y+'mm';el.style.width=b.w+'mm';panel();
  };
  const up=()=>{removeEventListener('pointermove',move);removeEventListener('pointerup',up);removeEventListener('pointercancel',up);if(moved)changed()};
  addEventListener('pointermove',move);addEventListener('pointerup',up);addEventListener('pointercancel',up);
});
$('#pv').addEventListener('keydown',e=>{
  const d={ArrowLeft:['x',-1],ArrowRight:['x',1],ArrowUp:['y',-1],ArrowDown:['y',1]}[e.key]; if(!d)return; e.preventDefault();
  cur()[d[0]]=+cur()[d[0]]+d[1]*(e.shiftKey?5:1); changed();
});
$('#pick').onchange=e=>{sel=e.target.value;renderPreview()};
$('#bt').oninput=e=>{cur().text=e.target.value;changed()};
$$('[data-b]').forEach(el=>el.addEventListener('input',()=>{if(el.type==='number'&&el.value==='')return;cur()[el.dataset.b]=el.type==='checkbox'?el.checked:el.type==='number'?+el.value:el.value;changed()}));
$('#chips').innerHTML=KEYS.map(k=>`<button type="button" class="chip">{${k}}</button>`).join('');
$('#chips').onclick=e=>{const t=e.target.closest('.chip'),a=$('#bt');if(!t||a.disabled)return;a.setRangeText(t.textContent,a.selectionStart,a.selectionEnd,'end');cur().text=a.value;a.focus();changed()};
$('#center').onclick=()=>{cur().x=round((210-cur().w)/2);changed()};
$('#add').onclick=()=>{const id='c'+Date.now();S.layout.push(B(id,'กล่องที่เพิ่ม',60,200,90,'ข้อความใหม่',{custom:true}));sel=id;changed()};
$('#del').onclick=()=>{if(!cur().custom)return;S.layout=S.layout.filter(b=>b.id!==sel);sel='head';changed()};
$$('#p-tpl [data-s]').forEach(el=>el.addEventListener('input',()=>{if(!el.value)return;S[el.dataset.s]=+el.value;changed()}));
$('#reset').onclick=()=>{if(!confirm('คืนตำแหน่งและข้อความทั้งหมดเป็นค่าเดิม?'))return;S.layout=LAYOUT();S.size=S.lead=100;sel='head';save();fillForm();renderAll()};
$('#expo').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({layout:S.layout,size:S.size,lead:S.lead},null,1)],{type:'application/json'}));a.download='ฟอร์มเลื่อนนัด.json';a.click()};
function applyForm(j){
    if(!Array.isArray(j.layout)||!j.layout.length||!j.layout.every(b=>/^\w+$/.test(b.id)&&typeof b.text==='string')) throw 0;
    S.layout=j.layout.map(b=>Object.assign(B(b.id,'กล่อง',0,0,50,''),b,{x:+b.x||0,y:+b.y||0,w:+b.w||50,size:+b.size||100,indent:+b.indent||0,align:['left','center','right'].includes(b.align)?b.align:'left'}));
    S.size=+j.size||100;S.lead=+j.lead||100;save();fillForm();renderAll();
}
$('#impo').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  try{applyForm(JSON.parse(await f.text()))}catch(err){alert('ไฟล์ฟอร์มไม่ถูกต้อง')}
  e.target.value='';
};
/* ฟอร์มกลางจากเซิร์ฟเวอร์: staff ใช้ตามนี้เสมอ ส่วน admin รับเมื่อมีการเผยแพร่ใหม่ (ไม่ทับร่างที่กำลังแก้) */
function syncForm(role,form){
  try{
    if(form&&(role==='staff'||S.formAt!==form.at)){S.formAt=form.at;applyForm(form)}
    else if(!form&&role==='staff'){S.layout=LAYOUT();S.size=S.lead=100;save();fillForm();renderAll()}
  }catch(e){}
}
function setFont(){ /* ถ้าเครื่องไม่มี TH Sarabun ให้ใช้ Sarabun ขนาดที่ดูเท่ากัน */
  const c=document.createElement('canvas').getContext('2d'), w=f=>{c.font='72px '+f;return c.measureText('โรงพยาบาลร้องกวาง abcdefg').width};
  const has=['TH Sarabun New','TH SarabunPSK','TH SarabunIT9'].find(f=>w(`"${f}",monospace`)!==w('monospace'));
  const r=document.documentElement.style;
  r.setProperty('--lf',has?`"${has}"`:'Sarabun'); r.setProperty('--fs',has?'16pt':'12.5pt'); r.setProperty('--lh',has?'1.12':'1.42');
}
let overflow=[];
function fit(){
  overflow=[];
  if(!$('#p-print').classList.contains('on'))return;
  $$('#sheets .sheet').forEach((s,i)=>{if(clashes(s).length) overflow.push(i+1)});
}
function renderSheets(){
  setLayout();
  const list=ready(), g=globalChecks();
  $('#sheets').innerHTML=g.e.length&&!S.newDate?'':list.map(letter).join('');
  fit();
  const skip=P.filter(p=>p.send).length-list.length;
  $('#pmsg').innerHTML=msgs(g.e,'err')+msgs(g.w,'warn')+(skip?`<div class="msg err">${skip} รายยังไม่ผ่านการตรวจสอบ จึงไม่อยู่ในชุดพิมพ์ (ดูเมนู 3)</div>`:'')+(overflow.length?`<div class="msg err">ข้อความทับกันหรือหลุดขอบ (ปรับที่หน้าจัดฟอร์ม โดย admin) ฉบับที่: ${overflow.join(', ')}</div>`:'')+`<div class="msg ok">จดหมาย ${$$('#sheets .sheet').length} ฉบับ</div>`;
}
function renderAll(){renderTable();renderSheets();renderPreview()}
const canPrint=()=>{
  if(globalChecks().e.length){alert('ยังมีข้อผิดพลาดสีแดง ต้องแก้ก่อนพิมพ์');return false}
  if(!$('#verified').checked){alert('โปรดติ๊กยืนยันว่าตรวจสอบแล้ว');return false}
  if(!ready().length){alert('ไม่มีรายการพร้อมพิมพ์');return false}
  return true;
};
$('#print').onclick=()=>{if(!canPrint())return;renderSheets();if(overflow.length&&!confirm('ข้อความทับกันหรือหลุดขอบในฉบับที่ '+overflow.join(', ')+' ต้องการพิมพ์ต่อหรือไม่'))return;window.print()};
$('#envBtn').onclick=()=>{
  if(!canPrint())return;
  const bad=ready().filter(p=>!addrOK(p)).length; if(bad){alert('ไม่มีที่อยู่ '+bad+' ราย');return}
  const st=document.createElement('style');st.textContent='@page{size:220mm 110mm;margin:0}';document.head.appendChild(st);
  $('#sheets').innerHTML=ready().map(p=>`<div class="sheet env"><div class="from">${sender()}</div><div class="to">${recip(p)}</div></div>`).join('');
  window.addEventListener('afterprint',()=>{st.remove();renderSheets()},{once:true});
  window.print();
};

/* ---------- ฟอร์ม / เมนู ---------- */
function fillForm(){
  $$('[data-s]').forEach(el=>{el.type==='checkbox'?el.checked=S[el.dataset.s]:el.value=S[el.dataset.s];
    if(el.type==='date') el.nextElementSibling.textContent=el.value?thDate(el.value,1):''});
}
$$('[data-s]').forEach(el=>el.addEventListener('change',()=>{S[el.dataset.s]=el.type==='checkbox'?el.checked:el.value;$('#verified').checked=false;save();fillForm();renderAll()}));
$$('nav button').forEach(b=>b.onclick=()=>{
  $$('nav button').forEach(x=>x.classList.toggle('on',x===b));
  $$('.page').forEach(s=>s.classList.toggle('on',s.id==='p-'+b.dataset.p));
  $('#side').classList.remove('open'); if(b.dataset.p==='check')renderTable(); if(b.dataset.p==='print')renderSheets(); if(b.dataset.p==='tpl')renderPreview();
});
$('#menu').onclick=()=>$('#side').classList.toggle('open');
$('#demo').onclick=()=>{
  addrMap=new Map();
  const d=iso(new Date(2026,11,17));
  const names=['นางตัวอย่าง ทดสอบหนึ่ง','นายสมมติ ทดสอบสอง','น.ส.จำลอง ทดสอบสาม','นายสาธิต ทดสอบสี่'];
  S.newDate='2027-02-18';
  loadRows({rows:names.map((n,i)=>({seq:i+1,hn:'99000000'+(i+1),name:n,appt:d,time:i%2?'13:30':'08:30'})),bad:[],text:''});
  P.slice(0,3).forEach((p,i)=>p.addr=`${10+i} หมู่ ${i+1} ต.ร้องเข็ม อ.ร้องกวาง จ.แพร่ 54140`);
  fillForm(); renderAll(); $('#mXls').innerHTML='<div class="msg ok">โหลดข้อมูลสมมติ 4 ราย (รายที่ 4 ไม่มีที่อยู่ เพื่อทดสอบการตรวจ)</div>';
};
$('#clear').onclick=()=>{P=[];parseInfo={};addrMap=new Map();doctorText='';$$('#fXls,#fPdf,#fAddr').forEach(i=>i.value='');$('#mXls').innerHTML=$('#mPdf').innerHTML=$('#mAddr').innerHTML='';renderAll()};
fillForm(); setFont(); document.fonts.ready.then(()=>{setFont();renderAll()});
