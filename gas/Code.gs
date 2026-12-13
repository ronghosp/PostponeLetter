/**
 * ระบบล็อกอิน OTP สำหรับเว็บจดหมายเลื่อนนัด รพ.ร้องกวาง (v1.6 · ส่ง log OTP เข้า OTP Monitor)
 * ไม่รับ ไม่เก็บ ข้อมูลผู้ป่วย
 * ตั้งค่า: Project Settings > Script properties
 *   ALLOWED_EMAILS = a@gmail.com,b@gmail.com  (เป็น admin ถ้าไม่ได้ตั้ง ADMIN_EMAILS)
 *   ADMIN_EMAILS   = (ไม่บังคับ) ถ้าตั้ง เฉพาะรายชื่อนี้เป็น admin ส่วน ALLOWED_EMAILS ที่เหลือเป็น staff
 * staff เพิ่ม/ลบจากหน้าเว็บ (เก็บใน STAFF_EMAILS อัตโนมัติ)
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
      if (['listUsers', 'addStaff', 'removeStaff', 'saveForm'].indexOf(q.action) >= 0) return out_(admin_(q));
      return out_({ ok: false, error: 'คำสั่งไม่ถูกต้อง' });
    } finally { lock.releaseLock(); }
  } catch (err) {
    console.error(err);
    return out_({ ok: false, error: 'ระบบขัดข้อง ลองใหม่อีกครั้ง' });
  }
}

function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function list_(name) {
  return (PropertiesService.getScriptProperties().getProperty(name) || '')
    .toLowerCase().split(/[,;\s]+/).filter(String);
}

function admins_() {
  const a = list_('ADMIN_EMAILS');
  return a.length ? a : list_('ALLOWED_EMAILS');
}

function role_(email) {
  if (admins_().indexOf(email) >= 0) return 'admin';
  if (list_('ALLOWED_EMAILS').indexOf(email) >= 0 || list_('STAFF_EMAILS').indexOf(email) >= 0) return 'staff';
  return '';
}

function allowed_(email) { return !!role_(email); }

function session_(q) {
  const email = CacheService.getScriptCache().get('s_' + hash_(String(q.token || '')));
  return email && allowed_(email) ? email : '';
}

function users_() {
  const admins = admins_(), added = list_('STAFF_EMAILS'), staff = [];
  list_('ALLOWED_EMAILS').concat(added).forEach(function (e) {
    if (admins.indexOf(e) < 0 && !staff.some(function (s) { return s.email === e; }))
      staff.push({ email: e, removable: list_('ALLOWED_EMAILS').indexOf(e) < 0 });
  });
  return { ok: true, admins: admins, staff: staff };
}

/* ฟอร์มกลาง (ไม่มีข้อมูลผู้ป่วย) แบ่งเก็บเป็นชิ้น เพราะ property หนึ่งค่ารับได้ราว 9 KB */
function readForm_() {
  const p = PropertiesService.getScriptProperties();
  const n = Number(p.getProperty('FORM_N') || 0);
  let s = '';
  for (let i = 0; i < n; i++) s += p.getProperty('FORM_' + i) || '';
  return s ? JSON.parse(s) : null;
}

function writeForm_(form, by) {
  if (!form || !Array.isArray(form.layout) || !form.layout.length || form.layout.length > 40)
    return { ok: false, error: 'ฟอร์มไม่ถูกต้อง' };
  const at = Date.now();
  const s = JSON.stringify({ layout: form.layout, size: Number(form.size) || 100, lead: Number(form.lead) || 100, at: at });
  if (s.length > 30000) return { ok: false, error: 'ฟอร์มมีข้อความมากเกินไป' };
  const p = PropertiesService.getScriptProperties();
  const n = Math.ceil(s.length / 2500);
  for (let i = 0; i < n; i++) p.setProperty('FORM_' + i, s.slice(i * 2500, (i + 1) * 2500));
  p.setProperty('FORM_N', String(n));
  console.log('saveForm: ' + by);
  return { ok: true, at: at };
}

/* คำสั่งเฉพาะ admin — ตรวจสิทธิ์ที่ฝั่งเซิร์ฟเวอร์ทุกครั้ง */
function admin_(q) {
  const me = session_(q);
  if (!me || role_(me) !== 'admin') return { ok: false, error: 'ไม่มีสิทธิ์ หรือหมดเวลาการเข้าใช้' };
  if (q.action === 'saveForm') return writeForm_(q.form, me);
  if (q.action === 'listUsers') return users_();
  const email = String(q.email || '').trim().toLowerCase();
  if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email)) return { ok: false, error: 'อีเมลไม่ถูกต้อง' };
  const staff = list_('STAFF_EMAILS').filter(function (e) { return e !== email; });
  if (q.action === 'addStaff') {
    if (role_(email)) return { ok: false, error: 'อีเมลนี้มีสิทธิ์อยู่แล้ว' };
    staff.push(email);
    if (staff.join(',').length > 8000) return { ok: false, error: 'รายชื่อ staff เต็ม' };
  }
  PropertiesService.getScriptProperties().setProperty('STAFF_EMAILS', staff.join(','));
  console.log(q.action + ': ' + email + ' by ' + me);
  return users_();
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
  otpSendEmail_(email, 'รหัส OTP เว็บจดหมายเลื่อนนัด รพ.ร้องกวาง',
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
  return { ok: true, token: token, email: email, role: role_(email), form: readForm_() };
}

function check_(q) {
  const email = session_(q);
  return email ? { ok: true, email: email, role: role_(email), form: readForm_() } : { ok: false };
}

/** กด Run ฟังก์ชันนี้ครั้งแรกเพื่ออนุญาตให้ส่งอีเมล */
function authorize() { MailApp.getRemainingDailyQuota(); }

/* ===== OTP Monitor v1 — บันทึกการส่ง OTP ลงชีต "OTP Monitor" (ชีตเปิดได้เฉพาะเจ้าของ) =====
 * ใช้ otpSendEmail_(...) แทน MailApp.sendEmail(...) เฉพาะจุดที่ส่งรหัส OTP (อาร์กิวเมนต์เหมือนกันทุกอย่าง)
 * ถ้าบันทึก log ไม่สำเร็จ OTP ยังส่งตามปกติ · หลังวางโค้ดครั้งแรก ให้รัน otpMonitorTest 1 ครั้งเพื่อกดอนุญาตสิทธิ์ */
const OTP_MON = { sheetId: '1gNdu-DP1LwM6Kui4dQOPzCvQBOvHOSagKPGkVmsxLZw', app: 'PostponeLetter (จดหมายเลื่อนนัด)' };
function otpSendEmail_(a, b, c, d) {
  const to = (a && typeof a === 'object') ? a.to : a;
  try {
    if (d !== undefined) MailApp.sendEmail(a, b, c, d);
    else if (b !== undefined) MailApp.sendEmail(a, b, c);
    else MailApp.sendEmail(a);
  } catch (e) { otpLog_(to, false); throw e; }
  otpLog_(to, true);
}
function otpLog_(to, ok) {
  try {
    const s = String(to || ''), i = s.indexOf('@');
    const masked = i < 1 ? '***' : s.slice(0, 1) + '***' + s.slice(i);
    let remaining = '', sender = '';
    try { remaining = MailApp.getRemainingDailyQuota(); } catch (e) {}
    try { sender = Session.getEffectiveUser().getEmail(); } catch (e) {}
    SpreadsheetApp.openById(OTP_MON.sheetId).getSheetByName('Log')
      .appendRow([new Date(), OTP_MON.app, sender, masked, ok ? 'OK' : 'FAIL', remaining]);
  } catch (e) { console.warn('OTP Monitor: บันทึก log ไม่สำเร็จ ' + e); }
}
/** รันจาก editor 1 ครั้ง: ขอสิทธิ์และตรวจว่าเข้าชีต OTP Monitor ได้ (ไม่เขียนข้อมูล) */
function otpMonitorTest() {
  const name = SpreadsheetApp.openById(OTP_MON.sheetId).getName();
  Logger.log('เข้าชีต ' + name + ' ได้ · บัญชี ' + Session.getEffectiveUser().getEmail() + ' · โควตาเหลือ ' + MailApp.getRemainingDailyQuota());
}
