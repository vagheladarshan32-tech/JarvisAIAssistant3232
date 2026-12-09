/**
 * JARVIS CALLING WEB — Google Apps Script backend.
 * Add as a NEW Apps Script file called JARVIS_WEB.gs.
 * Keep existing Code.gs and customer data unchanged.
 * Deploy: Execute as "User accessing the web app"; access: Google accounts.
 */
const JC_WEB = Object.freeze({
  spreadsheetId: '1gQWIh4q-sysvhcOKzuvFQ2SpHRz-wJFSJ7QvoYRGXFE',
  timezone: 'Asia/Kolkata',
  customerTab: 'CUSTOMER LIST',
  callingTab: 'DAILY CALLING',
  followTab: 'FOLLOW UP',
  allowedEmails: ['vagheladarshan316@gmail.com']
});

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('JARVIS CALLING • Customer CRM')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function jcAuth_() {
  const email = String(Session.getActiveUser().getEmail() || '').toLowerCase().trim();
  if (!email || !JC_WEB.allowedEmails.map(x => x.toLowerCase()).includes(email)) {
    throw new Error('Access denied. Sign in using an authorized Google account. Add permitted staff emails to JC_WEB.allowedEmails and deploy as User accessing the web app.');
  }
  return email;
}

function jcBook_() {
  jcAuth_();
  const book = SpreadsheetApp.openById(JC_WEB.spreadsheetId);
  const sheets = {
    customers: book.getSheetByName(JC_WEB.customerTab),
    calls: book.getSheetByName(JC_WEB.callingTab),
    followups: book.getSheetByName(JC_WEB.followTab)
  };
  if (!sheets.customers || !sheets.calls || !sheets.followups) {
    throw new Error('JARVIS CALLING requires CUSTOMER LIST, DAILY CALLING and FOLLOW UP tabs.');
  }
  return sheets;
}

function jcRows_(sheet, count) {
  const n = sheet.getLastRow();
  return n < 2 ? [] : sheet.getRange(2, 1, n - 1, count).getValues();
}
function jcMobile_(v) {
  return String(v == null ? '' : v).replace(/\D/g,'').replace(/^91(?=\d{10}$)/,'');
}
function jcDate_(v) {
  if (v instanceof Date && !isNaN(v.getTime())) return Utilities.formatDate(v, JC_WEB.timezone, 'yyyy-MM-dd');
  if (typeof v === 'string') {
    const x = v.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(x)) return x;
    const m = x.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (m) return m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0');
  }
  return '';
}
function jcDateValue_(s) {
  if (!s) return '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new Error('Choose a valid date.');
  const dt = new Date(s+'T12:00:00+05:30');
  if (!isFinite(dt.getTime()) || Utilities.formatDate(dt, JC_WEB.timezone, 'yyyy-MM-dd') !== s) throw new Error('Invalid date.');
  return dt;
}
function jcTime_(v) {
  if (v instanceof Date && !isNaN(v.getTime())) return Utilities.formatDate(v, JC_WEB.timezone, 'HH:mm');
  if (typeof v === 'number') {
    const minutes = Math.round(((v % 1) + 1) % 1 * 1440) % 1440;
    return ('0'+Math.floor(minutes/60)).slice(-2)+':'+('0'+(minutes%60)).slice(-2);
  }
  const m = String(v || '').trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
  if (!m) return '';
  let h = +m[1]; const mins = +m[2]; const ampm = String(m[3] || '').toUpperCase();
  if (mins > 59 || h > (ampm ? 12 : 23) || (ampm && h < 1)) return '';
  if (ampm) { h %= 12; if (ampm === 'PM') h += 12; }
  return ('0'+h).slice(-2)+':'+('0'+mins).slice(-2);
}
function jcTimeDisplay_(v) {
  const m = jcTime_(v);
  if (!m) return '';
  const h = +m.slice(0,2);
  return ('0'+(h%12||12)).slice(-2)+':'+m.slice(3)+' '+(h>=12?'PM':'AM');
}
function jcText_(v, max) { return String(v == null ? '' : v).trim().slice(0, max || 500); }
function jcCustomer_(a, row) { return {row, name: jcText_(a[1],120), mobile: jcMobile_(a[2]), bike: jcText_(a[3],150), firstDate: jcDate_(a[4]), firstTime: jcTime_(a[5]), lastDate: jcDate_(a[6]), totalCalls: (typeof a[7] === 'number' && a[7] >= 0 && Number.isInteger(a[7])) ? a[7] : 0, status: jcText_(a[8],30) || 'ACTIVE'}; }
function jcCall_(a, row) { return {row, id: jcText_(a[11],100), date: jcDate_(a[1]), time: jcTime_(a[2]), name: jcText_(a[3],120), mobile: jcMobile_(a[4]), bike: jcText_(a[5],150), conversation: jcText_(a[6],5000), status: jcText_(a[7],50), recoveryDate: jcDate_(a[8]), followDate: jcDate_(a[9]), followTime: jcTime_(a[10])}; }
function jcFollow_(a, row) { return {row, id: jcText_(a[11],100), name: jcText_(a[1],120), mobile: jcMobile_(a[2]), bike: jcText_(a[3],150), lastDate: jcDate_(a[4]), conversation: jcText_(a[5],5000), recoveryDate: jcDate_(a[6]), followDate: jcDate_(a[7]), followTime: jcTime_(a[8]), status: jcText_(a[9],50), notes: jcText_(a[10],5000)}; }

function jc_getData() {
  const s = jcBook_();
  const customers = jcRows_(s.customers,9).map((a,i)=>jcCustomer_(a,i+2)).filter(x=>x.name && x.mobile);
  const calls = jcRows_(s.calls,12).map((a,i)=>jcCall_(a,i+2)).filter(x=>x.mobile && x.name);
  const followups = jcRows_(s.followups,12).map((a,i)=>jcFollow_(a,i+2)).filter(x=>x.mobile && x.followDate);
  const audioTab=s.customers.getParent().getSheetByName('WHATSAPP AUDIO');
  const audios=audioTab?jcRows_(audioTab,8).map((a,i)=>({row:i+2,received:jcText_(a[0],40),mobile:jcMobile_(a[1]),name:jcText_(a[2],120),sender:jcMobile_(a[3]),messageId:jcText_(a[4],150),mediaId:jcText_(a[5],150),fileId:jcText_(a[6],150),fileName:jcText_(a[7],200)})).filter(x=>x.mobile && /^[A-Za-z0-9_-]{10,}$/.test(x.fileId)):[];
  return {
    email: Session.getActiveUser().getEmail(),
    today: Utilities.formatDate(new Date(),JC_WEB.timezone,'yyyy-MM-dd'),
    customers, calls, followups, audios,
    stats: {
      customers: customers.length,
      calls: calls.filter(x=>!jcPending_(x.status)).length,
      today: followups.filter(x=>x.status !== 'DONE' && x.followDate === Utilities.formatDate(new Date(),JC_WEB.timezone,'yyyy-MM-dd')).length,
      overdue: followups.filter(x=>x.status !== 'DONE' && x.followDate < Utilities.formatDate(new Date(),JC_WEB.timezone,'yyyy-MM-dd')).length
    }
  };
}
function jcWithLock_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try { return fn(); } finally { lock.releaseLock(); }
}
function jcEnsureColumns_(s) {
  [s.calls, s.followups].forEach(sh=>{
    if (sh.getMaxColumns() < 12) sh.insertColumnsAfter(sh.getMaxColumns(),12-sh.getMaxColumns());
    const header = String(sh.getRange(1,12).getValue() || '');
    if (header && header !== 'CALL ID') throw new Error(sh.getName()+': Column L already contains data; reserve L for CALL ID.');
    if (!header) sh.getRange(1,12).setValue('CALL ID');
  });
}
function jcAppend_(sh, values) {
  if (sh.getLastRow() >= sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(),100);
  const row = Math.max(2,sh.getLastRow()+1);
  sh.getRange(row,1,1,values.length).setValues([values]);
  return row;
}
function jcCheckMobile_(value) {
  const m = jcMobile_(value);
  if (!/^\d{10}$/.test(m)) throw new Error('Enter a valid 10-digit mobile number.');
  return m;
}
function jc_addCustomer(payload) {
  return jcWithLock_(()=>{
    const s=jcBook_(); jcEnsureColumns_(s);
    const name=jcText_(payload.name,120);
    const mobile=jcCheckMobile_(payload.mobile);
    const bike=jcText_(payload.bike,150);
    if (!name || !bike) throw new Error('Customer name and bike name are required.');
    const list=jcRows_(s.customers,9);
    if (list.some(a=>jcMobile_(a[2])===mobile)) throw new Error('Mobile number already exists in Customer List.');
    const fd=jcDateValue_(String(payload.firstDate||''));
    const ft=jcTimeDisplay_(payload.firstTime||'');
    const status = ['ACTIVE','PENDING','DONE'].includes(payload.status) ? payload.status : 'ACTIVE';
    const row=jcAppend_(s.customers,['',name,mobile,bike,fd,ft,'',0,status]);
    s.customers.getRange(row,1).setValue(row-1);
    // New customer is automatically queued in Daily Calling without fake completed-call history.
    const cr=jcAppend_(s.calls,['',fd,ft,name,mobile,bike,'','', '', '', '',Utilities.getUuid()]);
    s.calls.getRange(cr,1).setValue(cr-1);
    return jc_getData();
  });
}
function jcUpdateFollowFromCall_(s, callRow, call) {
  if (!call.followDate) return;
  let all=jcRows_(s.followups,12);
  let index=all.findIndex(a=>String(a[11]||'')===call.id);
  if (index<0) {
    const legacy=all.map((a,i)=>({a,i})).filter(x=>!x.a[11] && jcMobile_(x.a[2])===call.mobile && jcDate_(x.a[7])===call.followDate && jcDate_(x.a[4])===call.date);
    if (legacy.length===1) index=legacy[0].i;
  }
  const old=index>=0?all[index]:[];
  const row=index>=0?index+2:Math.max(2,s.followups.getLastRow()+1);
  if (row>s.followups.getMaxRows()) s.followups.insertRowsAfter(s.followups.getMaxRows(),100);
  const same = jcDate_(old[7])===call.followDate && jcTime_(old[8])===call.followTime;
  const state=old[9]==='DONE' && same?'DONE':'PENDING';
  const values=[row-1,call.name,call.mobile,call.bike,jcDateValue_(call.date),call.conversation,jcDateValue_(call.recoveryDate),jcDateValue_(call.followDate),jcTimeDisplay_(call.followTime),state,jcText_(old[10],5000),call.id];
  s.followups.getRange(row,1,1,12).setValues([values]);
}
function jcRecount_(s) {
  const customers=jcRows_(s.customers,9), calls=jcRows_(s.calls,12);
  const map=new Map();
  calls.forEach(a=>{
    const m=jcMobile_(a[4]), d=jcDate_(a[1]);
    if (!m || !d || jcPending_(a[7])) return;
    if (!map.has(m)) map.set(m,[]);
    map.get(m).push(a);
  });
  if (!customers.length) return;
  const out=customers.map(a=>{
    const m=jcMobile_(a[2]); const list=map.get(m)||[];
    if (!list.length) return [a[4]||'',a[5]||'','',m?0:''];
    list.sort((x,y)=>(jcDate_(x[1])+jcTime_(x[2])).localeCompare(jcDate_(y[1])+jcTime_(y[2])));
    return [a[4]||list[0][1],a[5]||jcTimeDisplay_(list[0][2]),list[list.length-1][1],list.length];
  });
  // Only update the two count-derived columns. Preserve customer date/formulas/validations.
  out.forEach((a,i)=>{
    const row=i+2;
    if (customers[i][6] !== a[2]) s.customers.getRange(row,7).setValue(a[2]);
    if (customers[i][7] !== a[3]) s.customers.getRange(row,8).setValue(a[3]);
  });
}
function jc_logCall(payload) {
  return jcWithLock_(()=>{
    const s=jcBook_(); jcEnsureColumns_(s);
    const mobile=jcCheckMobile_(payload.mobile);
    const customers=jcRows_(s.customers,9);
    const a=customers.find(x=>jcMobile_(x[2])===mobile);
    if (!a) throw new Error('Customer not found. Add the customer first.');
    const date=jcDate_(payload.date) || Utilities.formatDate(new Date(),JC_WEB.timezone,'yyyy-MM-dd');
    const time=jcTime_(payload.time) || Utilities.formatDate(new Date(),JC_WEB.timezone,'HH:mm');
    const status=jcText_(payload.status,50);
    if (!['CONNECTED','NO ANSWER','CALL BACK','DONE','BUSY','SWITCHED OFF','WRONG NUMBER'].includes(status)) throw new Error('Select a valid call status.');
    const followDate=jcDate_(payload.followDate);
    const queued=jcRows_(s.calls,12).findIndex(x=>jcMobile_(x[4])===mobile && jcPending_(x[7]));
    const id=queued>=0?(String(s.calls.getRange(queued+2,12).getValue()||'')||Utilities.getUuid()):Utilities.getUuid();
    const values=['',jcDateValue_(date),jcTimeDisplay_(time),jcText_(a[1],120),mobile,jcText_(a[3],150),jcText_(payload.conversation,5000),status,jcDateValue_(jcDate_(payload.recoveryDate)),jcDateValue_(followDate),jcTimeDisplay_(payload.followTime),id];
    const row=queued>=0?queued+2:jcAppend_(s.calls,values);
    if(queued>=0)s.calls.getRange(row,1,1,12).setValues([values]);
    s.calls.getRange(row,1).setValue(row-1);
    const taskId=jcText_(payload.taskId,100);
    if(taskId){
      const previous=jcRows_(s.followups,12).findIndex(x=>String(x[11]||'')===taskId && jcMobile_(x[2])===mobile);
      if(previous>=0)s.followups.getRange(previous+2,10).setValue('DONE');
    }
    if (followDate) jcUpdateFollowFromCall_(s,row,jcCall_(s.calls.getRange(row,1,1,12).getValues()[0],row));
    jcRecount_(s);
    return jc_getData();
  });
}
function jc_updateFollowUp(payload) {
  return jcWithLock_(()=>{
    const s=jcBook_(); jcEnsureColumns_(s);
    const id=jcText_(payload.id,100);
    let row=Number(payload.row);
    if (!Number.isInteger(row)||row<2) throw new Error('Invalid follow-up row.');
    const a=s.followups.getRange(row,1,1,12).getValues()[0];
    if (id && String(a[11]||'')!==id) throw new Error('Follow-up changed. Reload before editing.');
    if (!jcMobile_(a[2])) throw new Error('Follow-up not found.');
    const status=jcText_(payload.status,30);
    if (!['PENDING','TODAY','OVERDUE','DONE'].includes(status)) throw new Error('Invalid status.');
    const date=jcDate_(payload.followDate);
    if (!date) throw new Error('Select follow-up date.');
    s.followups.getRange(row,8).setValue(jcDateValue_(date));
    s.followups.getRange(row,9).setValue(jcTimeDisplay_(payload.followTime));
    s.followups.getRange(row,10).setValue(status);
    s.followups.getRange(row,11).setValue(jcText_(payload.notes,5000));
    const callId=String(a[11]||'');
    if (callId) {
      const calls=jcRows_(s.calls,12);
      const ci=calls.findIndex(x=>String(x[11]||'')===callId);
      if (ci>=0) {
        s.calls.getRange(ci+2,10).setValue(jcDateValue_(date));
        s.calls.getRange(ci+2,11).setValue(jcTimeDisplay_(payload.followTime));
      }
    }
    return jc_getData();
  });
}
function jc_sync() {
  return jcWithLock_(()=>{
    const s=jcBook_(); jcEnsureColumns_(s);
    const customers=jcRows_(s.customers,9);
    let calls=jcRows_(s.calls,12);
    // Bring old customers into Daily Calling. Existing call history is never deleted.
    customers.forEach(a=>{
      const mobile=jcMobile_(a[2]);
      if (!mobile||!a[1]||!a[3]) return;
      if (!calls.some(x=>jcMobile_(x[4])===mobile)) {
        const r=jcAppend_(s.calls,['',a[4]||'',a[5]||'',a[1],mobile,a[3],'','', '', '', '',Utilities.getUuid()]);
        s.calls.getRange(r,1).setValue(r-1);
        calls.push(s.calls.getRange(r,1,1,12).getValues()[0]);
      }
    });
    calls.forEach((a,i)=>{
      const mobile=jcMobile_(a[4]);
      if (!mobile||!a[7]||!jcDate_(a[9])) return;
      let id=String(a[11]||'');
      if (!id) {
        id=Utilities.getUuid();
        s.calls.getRange(i+2,12).setValue(id);
        a[11]=id;
      }
      jcUpdateFollowFromCall_(s,i+2,jcCall_(a,i+2));
    });
    jcRecount_(s);
    return jc_getData();
  });
}

/**
 * One-time optional setup: makes native Google Sheets time dropdowns accept
 * every minute, including 01:50 PM, rather than only 15-minute steps.
 * Does not delete or replace customer/calling/follow-up records.
 * Run jc_setupWeb once in the Apps Script editor.
 */
function jc_setupWeb() {
  const s=jcBook_(); jcEnsureColumns_(s);
  const book=s.customers.getParent();
  book.setSpreadsheetTimeZone(JC_WEB.timezone);
  let timeSheet=book.getSheetByName('JARVIS TIME OPTIONS');
  if (!timeSheet) timeSheet=book.insertSheet('JARVIS TIME OPTIONS');
  const opts=[['Time']];
  for(let h=0;h<24;h++) {
    for(let m=0;m<60;m++) {
      opts.push([('0'+(h%12||12)).slice(-2)+':'+('0'+m).slice(-2)+(h<12?' AM':' PM')]);
    }
  }
  if(timeSheet.getMaxRows()<opts.length) timeSheet.insertRowsAfter(timeSheet.getMaxRows(),opts.length-timeSheet.getMaxRows());
  timeSheet.getRange(1,1,opts.length,1).setNumberFormat('@').setValues(opts);
  const source=timeSheet.getRange(2,1,1440,1);
  const rule=SpreadsheetApp.newDataValidation().requireValueInRange(source,true).setAllowInvalid(false).build();
  [[s.customers,'F2:F',6],[s.calls,'C2:C',3],[s.calls,'K2:K',11],[s.followups,'I2:I',9]].forEach(pair=>{
    const sh=pair[0], col=pair[2];
    const n=sh.getLastRow();
    let existing=[];
    if(n>=2) existing=sh.getRange(2,col,n-1,1).getValues().map(r=>[r[0] === '' ? '' : (jcTimeDisplay_(r[0]) || r[0])]);
    sh.getRange(pair[1]).setNumberFormat('@');
    if(existing.length) sh.getRange(2,col,existing.length,1).setValues(existing);
    sh.getRange(pair[1]).setDataValidation(rule);
  });
  for(const sh of [s.customers,s.calls,s.followups]) {
    const dates=sh===s.customers?['E2:E','G2:G']:sh===s.calls?['B2:B','I2:I','J2:J']:['E2:E','G2:G','H2:H'];
    const dateRule=SpreadsheetApp.newDataValidation().requireDate().setAllowInvalid(false).build();
    dates.forEach(range=>sh.getRange(range).setNumberFormat('dd/MM/yyyy').setDataValidation(dateRule));
  }
  if(!timeSheet.isSheetHidden()) timeSheet.hideSheet();
  book.toast('JARVIS WEB SETUP READY — 1-minute time options enabled.');
  return 'JARVIS WEB SETUP READY';
}
function jcPending_(status) { return ['', 'PENDING', 'NOT CALLED'].includes(String(status||'').trim().toUpperCase()); }


/**
 * No-cost manual fallback while Meta WhatsApp Business Cloud API onboarding
 * is pending. Paste a received WhatsApp command into the authenticated CRM.
 * This never reads WhatsApp or the customer's phone automatically.
 */
function jc_importWhatsAppText(payload){
  jcAuth_();
  const raw=jcText_(payload&&payload.text,5000);
  if(!raw)throw new Error('Paste a WhatsApp customer or calling command.');
  const pick=(k)=>{const m=raw.match(new RegExp('^'+k+'\\s*[:：=-]\\s*(.+)$','im'));return m?m[1].trim():'';};
  if(/^ADD CUSTOMER\b/i.test(raw)){
    const name=pick('Name'),mobile=jcMobile_(pick('Mobile')),bike=pick('Bike')||pick('Model');
    return jc_addCustomer({name,mobile,bike,firstDate:Utilities.formatDate(new Date(),JC_WEB.timezone,'yyyy-MM-dd'),firstTime:'10:00',status:'PENDING'});
  }
  let m=raw.match(/^(CALL DONE|CALL BACK|CONNECTED|NO ANSWER|BUSY|SWITCHED OFF|WRONG NUMBER)\s+(\+?[\d\s-]{10,18})(?:\s*[:|-]\s*([\s\S]+))?$/i);
  if(m)return jc_logCall({mobile:jcMobile_(m[2]),status:m[1].toUpperCase()==='CALL DONE'?'DONE':m[1].toUpperCase(),conversation:m[3]||'',date:Utilities.formatDate(new Date(),JC_WEB.timezone,'yyyy-MM-dd'),time:Utilities.formatDate(new Date(),JC_WEB.timezone,'HH:mm')});
  m=raw.match(/^FOLLOWUP\s+([+\d\s-]{10,18})\s+(\d{4}-\d{2}-\d{2})(?:\s+(\d{1,2}:\d{2}))?(?:\s*[:|-]\s*([\s\S]+))?$/i);
  if(m)return jc_logCall({mobile:jcMobile_(m[1]),status:'CALL BACK',conversation:m[4]||'',date:Utilities.formatDate(new Date(),JC_WEB.timezone,'yyyy-MM-dd'),time:Utilities.formatDate(new Date(),JC_WEB.timezone,'HH:mm'),followDate:m[2],followTime:m[3]||'10:00'});
  m=raw.match(/^RECOVERY\s+([+\d\s-]{10,18})\s+(\d{4}-\d{2}-\d{2})$/i);
  if(m)return jc_logCall({mobile:jcMobile_(m[1]),status:'CONNECTED',conversation:'Recovery date from WhatsApp paste',date:Utilities.formatDate(new Date(),JC_WEB.timezone,'yyyy-MM-dd'),time:Utilities.formatDate(new Date(),JC_WEB.timezone,'HH:mm'),recoveryDate:m[2]});
  throw new Error('Unsupported message. Use ADD CUSTOMER, CALL DONE, CALL BACK, FOLLOWUP or RECOVERY format.');
}
