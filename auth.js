/* ล็อกอิน Gmail + OTP — ส่งไป Apps Script เฉพาะอีเมล รหัส และ token เท่านั้น ไม่มีข้อมูลผู้ป่วย */
(()=>{
  const API=(window.APP_CONFIG||{}).API_URL||'', IDLE=15*60*1000, KEY='pl_token';
  const msg=(t,c='err')=>{$('#lmsg').innerHTML=t?`<div class="msg ${c}">${esc(t)}</div>`:''};
  let token='', last=Date.now();
  const store=t=>{try{t?sessionStorage.setItem(KEY,t):sessionStorage.removeItem(KEY)}catch(e){}};
  async function api(body){
    const r=await fetch(API,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(body),credentials:'omit'});
    if(!r.ok) throw new Error('HTTP '+r.status);
    return r.json();
  }
  const step=n=>{$('#s1').hidden=n!==1;$('#s2').hidden=n!==2};
  function open_(t,email){token=t;store(t);last=Date.now();$('#who').textContent=email;document.body.classList.remove('locked');$('#otp').value='';msg('');renderAll()}
  function lock(why){
    const t=token; token=''; store('');
    $('#clear').click(); $('#verified').checked=false; $('#sheets').innerHTML=''; $('#pv').innerHTML=''; $('#tb').innerHTML='';
    document.body.classList.add('locked'); step(1); msg(why||'','warn');
    if(t) api({action:'logout',token:t}).catch(()=>{});
  }
  async function busy(btn,fn){btn.disabled=true;msg('กำลังดำเนินการ…','warn');try{await fn()}catch(e){msg('เชื่อมต่อระบบล็อกอินไม่ได้ ลองใหม่อีกครั้ง')}btn.disabled=false}
  $('#send').onclick=()=>busy($('#send'),async()=>{
    const email=$('#email').value.trim().toLowerCase();
    if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return msg('กรอกอีเมลให้ถูกต้อง');
    const r=await api({action:'requestOtp',email});
    if(!r.ok) return msg(r.error);
    step(2); msg('ถ้าอีเมลนี้มีสิทธิ์ใช้งาน จะได้รับรหัสภายใน 1 นาที (อายุ 5 นาที) ถ้าไม่ได้รับ รอ 1 นาทีแล้วขอใหม่ (สูงสุด 5 ครั้งต่อชั่วโมง)','ok'); $('#otp').focus();
  });
  $('#verify').onclick=()=>busy($('#verify'),async()=>{
    const email=$('#email').value.trim().toLowerCase(), r=await api({action:'verifyOtp',email,code:$('#otp').value.trim()});
    r.ok?open_(r.token,r.email):msg(r.error);
  });
  $('#email').onkeydown=e=>{if(e.key==='Enter')$('#send').click()};
  $('#otp').onkeydown=e=>{if(e.key==='Enter')$('#verify').click()};
  $('#back').onclick=()=>{step(1);msg('')};
  $('#logout').onclick=()=>lock('ออกจากระบบแล้ว ข้อมูลผู้ป่วยถูกล้างจากหน้าจอ');
  ['pointerdown','keydown','wheel','touchstart'].forEach(ev=>addEventListener(ev,()=>{if(token&&Date.now()-last<IDLE)last=Date.now()},{passive:true,capture:true}));
  const tick=()=>{if(token&&Date.now()-last>=IDLE) lock('ไม่มีการใช้งานเกิน 15 นาที ระบบล็อกและล้างข้อมูลผู้ป่วยแล้ว')};
  setInterval(tick,15000); document.addEventListener('visibilitychange',tick);
  /* ตรวจสิทธิ์ซ้ำทุก 5 นาที */
  setInterval(()=>{if(token) api({action:'check',token}).then(r=>{if(!r.ok) lock('หมดเวลาการเข้าใช้ กรุณาล็อกอินใหม่')}).catch(()=>{})},5*60*1000);
  if(!API){$('#send').disabled=true;return msg('ยังไม่ได้ตั้งค่า API_URL ในไฟล์ config.js (ดู README)','warn')}
  let saved=''; try{saved=sessionStorage.getItem(KEY)||''}catch(e){}
  if(saved) api({action:'check',token:saved}).then(r=>r.ok?open_(saved,r.email):store('')).catch(()=>{});
})();
