/**
 * ระบบล็อกอิน OTP สำหรับเว็บจดหมายเลื่อนนัด รพ.ร้องกวาง (v1.0)
 * ไม่รับ ไม่เก็บ ข้อมูลผู้ป่วย
 * ตั้งค่า: Project Settings > Script properties > ALLOWED_EMAILS = a@gmail.com,b@gmail.com
 */
const OTP_TTL = 5 * 60;        // อายุรหัส (วินาที)
const SESSION_TTL = 6 * 3600;  // อายุการเข้าใช้ (สูงสุดที่ CacheService เก็บได้)
const MAX_TRY = 5;             // กรอกผิดได้
const MAX_SEND = 5;            // ขอรหัสได้ต่อชั่วโมง

function doPost(e) {
  try {
    const q = JSON.parse(e.postData.contents);
    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      if (q.action === 'requestOtp') return out_(requestOtp_(q));
      if (q.action === 'verifyOtp') return out_(verifyOtp_(q));
      if (q.action === 'check') return out_(check_(q));
      if (q.action === 'logout') { CacheService.getScriptCache().remove('s_' + hash_(String(q.token))); return out_({ ok: true }); }
      return out_({ ok: false, error: 'คำสั่งไม่ถูกต้อง' });
    } finally { lock.releaseLock(); }
  } catch (err) {
    console.error(err);
    return out_({ ok: false, error: 'ระบบขัดข้อง ลองใหม่อีกครั้ง' });
  }
}

function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function allowed_(email) {
  const list = (PropertiesService.getScriptProperties().getProperty('ALLOWED_EMAILS') || '')
    .toLowerCase().split(/[,;\s]+/).filter(String);
  return list.indexOf(email) >= 0;
}

function hash_(s) {
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s));
}

function requestOtp_(q) {
  const email = String(q.email || '').trim().toLowerCase();
  if (!allowed_(email)) return { ok: true };   // ตอบเหมือนกัน ไม่เปิดเผยว่าใครมีสิทธิ์
  const c = CacheService.getScriptCache();
  const sent = Number(c.get('n_' + email) || 0);
  if (c.get('w_' + email) || sent >= MAX_SEND) return { ok: true };   // จำกัดการส่งแบบเงียบ ๆ
  const hex = Utilities.getUuid().replace(/-/g, '').slice(0, 12);
  const code = ('000000' + (parseInt(hex, 16) % 1000000)).slice(-6);
  c.put('o_' + email, JSON.stringify({ h: hash_(email + code), n: 0, exp: Date.now() + OTP_TTL * 1000 }), OTP_TTL);
  c.put('w_' + email, '1', 60);
  c.put('n_' + email, String(sent + 1), 3600);
  MailApp.sendEmail(email, 'รหัส OTP เว็บจดหมายเลื่อนนัด รพ.ร้องกวาง',
    'รหัสของท่านคือ ' + code + '\nใช้ได้ภายใน 5 นาที\n\nหากท่านไม่ได้ขอรหัสนี้ ไม่ต้องดำเนินการใด ๆ');
  return { ok: true };
}

function verifyOtp_(q) {
  const email = String(q.email || '').trim().toLowerCase();
  const c = CacheService.getScriptCache();
  const raw = c.get('o_' + email);
  const bad = { ok: false, error: 'รหัสไม่ถูกต้องหรือหมดอายุ' };
  if (!raw || !allowed_(email)) return bad;
  const o = JSON.parse(raw);
  if (Date.now() > o.exp) return bad;
  if (o.h !== hash_(email + String(q.code || ''))) {
    o.n++;
    if (o.n >= MAX_TRY) c.remove('o_' + email);
    else c.put('o_' + email, JSON.stringify(o), Math.max(1, Math.ceil((o.exp - Date.now()) / 1000)));
    return bad;
  }
  c.remove('o_' + email);
  const token = Utilities.getUuid() + Utilities.getUuid();
  c.put('s_' + hash_(token), email, SESSION_TTL);
  console.log('login: ' + email);
  return { ok: true, token: token, email: email };
}

function check_(q) {
  const email = CacheService.getScriptCache().get('s_' + hash_(String(q.token || '')));
  return email && allowed_(email) ? { ok: true, email: email } : { ok: false };
}

/** กด Run ฟังก์ชันนี้ครั้งแรกเพื่ออนุญาตให้ส่งอีเมล */
function authorize() { MailApp.getRemainingDailyQuota(); }
