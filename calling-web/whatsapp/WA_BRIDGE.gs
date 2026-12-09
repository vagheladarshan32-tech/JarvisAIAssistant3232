/**
 * JARVIS CALLING — WhatsApp ingestion (standalone Google Apps Script project).
 * NEVER publish this project's script properties or access token.
 * This project is separate from the existing CRM Apps Script.
 * Deploy execute-as: Me, access: Anyone; only authenticated Worker requests
 * with WA_FORWARD_SECRET are accepted by doPost.
 */
const WA_SHEET_ID='1gQWIh4q-sysvhcOKzuvFQ2SpHRz-wJFSJ7QvoYRGXFE';
const WA_TZ='Asia/Kolkata';
const WA_HEADERS={
  inbox:['Received At','Message ID','Sender','Type','Text','Customer Mobile','Customer Name','Drive File ID','Result','Error'],
  audio:['Received At','Customer Mobile','Customer Name','Sender','Message ID','Media ID','Drive File ID','File Name']
};
function wa_props_(){return PropertiesService.getScriptProperties();}
function wa_config_(name){return (wa_props_().getProperty(name)||'').trim();}
function wa_norm_(v){return String(v==null?'':v).replace(/\D/g,'').replace(/^91(?=\d{10}$)/,'');}
function wa_book_(){return SpreadsheetApp.openById(WA_SHEET_ID);}
function wa_sheet_(book,name,headers){let sh=book.getSheetByName(name);if(!sh){sh=book.insertSheet(name);sh.getRange(1,1,1,headers.length).setValues([headers]);sh.setFrozenRows(1);}return sh;}
function wa_setup(){
  const book=wa_book_();wa_sheet_(book,'WHATSAPP INBOX',WA_HEADERS.inbox);
  wa_sheet_(book,'WHATSAPP AUDIO',WA_HEADERS.audio);
  return 'WhatsApp support tabs ready. Configure Script Properties; do not add keys to code.';
}
function wa_rows_(sh,cols){let n=sh.getLastRow();return n<2?[]:sh.getRange(2,1,n-1,cols).getValues();}
function wa_append_(sh,a){let r=sh.getLastRow()+1;if(r>sh.getMaxRows())sh.insertRowsAfter(sh.getMaxRows(),100);sh.getRange(r,1,1,a.length).setValues([a]);return r;}
function wa_safe_(v,n){return String(v==null?'':v).trim().slice(0,n||500);}
function wa_date_(v){const s=String(v||'').trim();if(/^\d{4}-\d{2}-\d{2}$/.test(s)){const d=new Date(s+'T12:00:00+05:30');if(Utilities.formatDate(d,WA_TZ,'yyyy-MM-dd')===s)return d;}return '';}
function wa_now_(){return Utilities.formatDate(new Date(),WA_TZ,'dd/MM/yyyy HH:mm:ss');}
function wa_timeDisplay_(input){const m=String(input||'').trim().match(/^(\d{1,2}):(\d{2})$/);if(!m)return '';const h=Number(m[1]),minutes=Number(m[2]);if(h>23||minutes>59)return '';return String(h%12||12).padStart(2,'0')+':'+String(minutes).padStart(2,'0')+' '+(h>=12?'PM':'AM');}
function wa_allowed_(sender){
  const raw=wa_config_('WA_ALLOWED_SENDERS');
  if(!raw)return false;const numbers=raw.split(',').map(wa_norm_);
  return numbers.includes(wa_norm_(sender));
}
function wa_contextKey_(sender){return 'wa_context_'+wa_norm_(sender);}
function wa_context_(sender){
  const raw=wa_props_().getProperty(wa_contextKey_(sender));
  if(!raw)return '';try{const x=JSON.parse(raw);return Date.now()-Number(x.at)<12*3600*1000?wa_norm_(x.mobile):'';}catch(e){return '';}
}
function wa_select_(sender,mobile){wa_props_().setProperty(wa_contextKey_(sender),JSON.stringify({mobile:wa_norm_(mobile),at:Date.now()}));}
function wa_customer_(book,mobile){
  const sh=book.getSheetByName('CUSTOMER LIST');if(!sh)throw Error('Missing CUSTOMER LIST');
  const values=wa_rows_(sh,9);const i=values.findIndex(x=>wa_norm_(x[2])===wa_norm_(mobile));
  return i<0?null:{row:i+2,name:String(values[i][1]||'').trim(),mobile:wa_norm_(values[i][2]),bike:String(values[i][3]||'').trim()};
}
function wa_addCustomer_(book,name,mobile,bike){
  mobile=wa_norm_(mobile);if(!/^\d{10}$/.test(mobile)||!name||!bike)throw Error('Name, 10-digit mobile and bike required');
  let old=wa_customer_(book,mobile);if(old)return {customer:old,result:'EXISTING CUSTOMER'};
  const sh=book.getSheetByName('CUSTOMER LIST'),calls=book.getSheetByName('DAILY CALLING');
  if(!calls)throw Error('Missing DAILY CALLING');
  const date=new Date(),time=Utilities.formatDate(date,WA_TZ,'hh:mm a');
  const row=wa_append_(sh,['',wa_safe_(name,120),mobile,wa_safe_(bike,150),date,time,'',0,'PENDING']);
  sh.getRange(row,1).setValue(row-1);
  const cr=wa_append_(calls,['',date,time,wa_safe_(name,120),mobile,wa_safe_(bike,150),'','', '', '', '',Utilities.getUuid()]);
  calls.getRange(cr,1).setValue(cr-1);
  return {customer:{row,name,mobile,bike},result:'CUSTOMER ADDED'};
}
function wa_logCall_(book,mobile,status,conversation,followDate,followTime,recoveryDate){
  const c=wa_customer_(book,mobile);if(!c)throw Error('Customer not found');
  const sh=book.getSheetByName('DAILY CALLING'),f=book.getSheetByName('FOLLOW UP');
  if(!sh||!f)throw Error('Missing calling tabs');
  const rows=wa_rows_(sh,12),queued=rows.findIndex(a=>wa_norm_(a[4])===c.mobile&&['','PENDING','NOT CALLED'].includes(String(a[7]||'').trim().toUpperCase()));
  const id=queued>=0?String(rows[queued][11]||Utilities.getUuid()):Utilities.getUuid();
  const now=new Date(),time=Utilities.formatDate(now,WA_TZ,'hh:mm a');
  const when=wa_timeDisplay_(followTime)||'';
  const values=['',now,time,c.name,c.mobile,c.bike,wa_safe_(conversation,3000),status,recoveryDate||'',followDate||'',when,id];
  const row=queued>=0?queued+2:wa_append_(sh,values);
  if(queued>=0)sh.getRange(row,1,1,12).setValues([values]);
  sh.getRange(row,1).setValue(row-1);
  if(followDate){
    const existing=wa_rows_(f,12).findIndex(a=>String(a[11]||'')===id);
    const fr=existing>=0?existing+2:wa_append_(f,['',c.name,c.mobile,c.bike,now,wa_safe_(conversation,3000),recoveryDate||'',followDate,when,'PENDING','',id]);
    if(existing>=0)f.getRange(fr,1,1,12).setValues([[fr-1,c.name,c.mobile,c.bike,now,wa_safe_(conversation,3000),recoveryDate||'',followDate,when,'PENDING','',id]]);
    else f.getRange(fr,1).setValue(fr-1);
  }
  const cust=book.getSheetByName('CUSTOMER LIST');
  const all=wa_rows_(sh,12).filter(a=>wa_norm_(a[4])===c.mobile && String(a[7]||'').trim());
  cust.getRange(c.row,7).setValue(now);
  cust.getRange(c.row,8).setValue(all.length);
  return 'CALL SAVED';
}
function wa_parse_(text){
  const t=String(text||'').trim();
  const pick=(key)=>{const r=new RegExp('^'+key+'\\s*[:：=-]\\s*(.+)$','im');const m=t.match(r);return m?m[1].trim():'';};
  if(/^ADD CUSTOMER\b/i.test(t)||(/(?:^|\n)Name\s*[:：]/i.test(t)&&/(?:^|\n)Mobile\s*[:：]/i.test(t))){
    return {type:'add',name:pick('Name'),mobile:wa_norm_(pick('Mobile')),bike:pick('Bike')||pick('Model')};
  }
  let m=t.match(/^(?:SELECT|CUSTOMER|ગ્રાહક)\s+([+\d\s-]{10,18})$/i);
  if(m)return {type:'select',mobile:wa_norm_(m[1])};
  m=t.match(/^(CALL DONE|CALL BACK|NO ANSWER|BUSY|CONNECTED|PENDING|SWITCHED OFF)\s+(\+?[\d\s-]{10,18})(?:\s*[:|-]\s*([\s\S]+))?$/i);
  if(m)return {type:'call',status:m[1].toUpperCase()==='CALL DONE'?'DONE':m[1].toUpperCase()==='PENDING'?'PENDING':m[1].toUpperCase(),mobile:wa_norm_(m[2]),notes:m[3]||''};
  m=t.match(/^FOLLOWUP\s+([+\d\s-]{10,18})\s+(\d{4}-\d{2}-\d{2})(?:\s+(\d{1,2}:\d{2}))?(?:\s*[:|-]\s*([\s\S]+))?$/i);
  if(m)return {type:'follow',mobile:wa_norm_(m[1]),date:m[2],time:m[3]||'10:00',notes:m[4]||''};
  m=t.match(/^RECOVERY\s+([+\d\s-]{10,18})\s+(\d{4}-\d{2}-\d{2})$/i);
  if(m)return {type:'recovery',mobile:wa_norm_(m[1]),date:m[2]};
  return {type:'text'};
}
function wa_storeAudio_(mediaId,messageId){
  const token=wa_config_('WA_META_ACCESS_TOKEN');
  if(!token)throw Error('WA_META_ACCESS_TOKEN not configured');
  const version=wa_config_('WA_GRAPH_VERSION')||'v23.0';
  const head={Authorization:'Bearer '+token};
  const meta=UrlFetchApp.fetch('https://graph.facebook.com/'+version+'/'+encodeURIComponent(mediaId),{headers:head,muteHttpExceptions:true});
  if(meta.getResponseCode()!==200)throw Error('Cannot read WhatsApp media metadata');
  const detail=JSON.parse(meta.getContentText()),size=Number(detail.file_size||0);
  if(size>12*1024*1024)throw Error('Audio exceeds 12MB free-mode safety limit');
  const file=UrlFetchApp.fetch(detail.url,{headers:head,muteHttpExceptions:true});
  if(file.getResponseCode()!==200)throw Error('Cannot download WhatsApp audio');
  const blob=file.getBlob();if(blob.getBytes().length>12*1024*1024)throw Error('Audio exceeds 12MB limit');
  const folderId=wa_config_('WA_AUDIO_FOLDER_ID');
  const folder=folderId?DriveApp.getFolderById(folderId):DriveApp.createFolder('JARVIS CALLING WHATSAPP AUDIO');
  if(!folderId)wa_props_().setProperty('WA_AUDIO_FOLDER_ID',folder.getId());
  const filename='wa_'+messageId.replace(/[^a-zA-Z0-9_-]/g,'_')+'.'+(detail.mime_type||'audio/ogg').split('/')[1].split(';')[0].replace(/[^a-z0-9]/gi,'');
  return folder.createFile(blob.setName(filename));
}
function wa_process_(book,msg,sender){
  const text=String(msg.text&&msg.text.body||'');
  const command=wa_parse_(text);
  if(msg.type==='audio'||msg.type==='voice'){
    const mobile=wa_context_(sender);const c=mobile?wa_customer_(book,mobile):null;
    if(!c)return {result:'AUDIO NEEDS SELECT',mobile:'',name:'',fileId:''};
    const mediaId=String(msg.audio&&msg.audio.id||'');if(!mediaId)throw Error('Audio ID missing');
    const file=wa_storeAudio_(mediaId,msg.id);
    const audio=wa_sheet_(book,'WHATSAPP AUDIO',WA_HEADERS.audio);
    wa_append_(audio,[wa_now_(),c.mobile,c.name,sender,msg.id,mediaId,file.getId(),file.getName()]);
    return {result:'AUDIO SAVED',mobile:c.mobile,name:c.name,fileId:file.getId()};
  }
  if(msg.type!=='text')return {result:'UNSUPPORTED TYPE',mobile:'',name:'',fileId:''};
  if(command.type==='add'){
    const x=wa_addCustomer_(book,command.name,command.mobile,command.bike);
    wa_select_(sender,x.customer.mobile);
    return {result:x.result,mobile:x.customer.mobile,name:x.customer.name,fileId:''};
  }
  if(command.type==='select'){
    const c=wa_customer_(book,command.mobile);
    if(!c)throw Error('Customer mobile not found');
    wa_select_(sender,c.mobile);return {result:'CUSTOMER SELECTED',mobile:c.mobile,name:c.name,fileId:''};
  }
  if(command.type==='call'){
    if(command.status==='PENDING')return {result:'PENDING UNCHANGED',mobile:command.mobile,name:'',fileId:''};
    const c=wa_customer_(book,command.mobile);if(!c)throw Error('Customer not found');
    wa_logCall_(book,c.mobile,command.status,command.notes,'','','');
    wa_select_(sender,c.mobile);return {result:'CALL SAVED',mobile:c.mobile,name:c.name,fileId:''};
  }
  if(command.type==='follow'){
    const c=wa_customer_(book,command.mobile);if(!c)throw Error('Customer not found');
    const date=wa_date_(command.date);if(!date)throw Error('Use follow-up date YYYY-MM-DD');
    const time=/^([01]?\d|2[0-3]):[0-5]\d$/.test(command.time)?command.time:'10:00';
    wa_logCall_(book,c.mobile,'CALL BACK',command.notes,date,time,'');
    wa_select_(sender,c.mobile);return {result:'FOLLOW-UP SAVED',mobile:c.mobile,name:c.name,fileId:''};
  }
  if(command.type==='recovery'){
    const c=wa_customer_(book,command.mobile);if(!c)throw Error('Customer not found');
    const date=wa_date_(command.date);if(!date)throw Error('Use recovery date YYYY-MM-DD');
    wa_logCall_(book,c.mobile,'CONNECTED','Recovery date from WhatsApp', '', '',date);
    return {result:'RECOVERY DATE SAVED',mobile:c.mobile,name:c.name,fileId:''};
  }
  return {result:'TEXT RECEIVED - NO COMMAND',mobile:'',name:'',fileId:''};
}
function doPost(e){
  const fail=(message)=>ContentService.createTextOutput(JSON.stringify({ok:false,error:message})).setMimeType(ContentService.MimeType.JSON);
  try{
    const body=e&&e.postData&&e.postData.contents||'';
    if(body.length>150000) return fail('Payload too large');
    const data=JSON.parse(body);
    const secret=wa_config_('WA_FORWARD_SECRET');
    if(!secret||secret.length<24||String(data.secret||'')!==secret)return fail('Forbidden');
    const events=Array.isArray(data.messages)?data.messages:[];
    const lock=LockService.getScriptLock();lock.waitLock(25000);
    try{
      const book=wa_book_(),inbox=wa_sheet_(book,'WHATSAPP INBOX',WA_HEADERS.inbox);
      const seen=new Set(wa_rows_(inbox,2).map(x=>String(x[1]||'')));
      let saved=0;
      events.slice(0,20).forEach(item=>{
        const msg=item.message||{},sender=String(item.sender||'');
        if(!msg.id||seen.has(msg.id)||!wa_allowed_(sender))return;
        let out={result:'',mobile:'',name:'',fileId:''},error='';
        try{out=wa_process_(book,msg,sender);}catch(ex){error=String(ex.message||ex).slice(0,250);}
        wa_append_(inbox,[wa_now_(),msg.id,sender,msg.type||'',wa_safe_(msg.text&&msg.text.body,2000),out.mobile,out.name,out.fileId,out.result,error]);
        seen.add(msg.id);saved++;
      });
      return ContentService.createTextOutput(JSON.stringify({ok:true,saved:saved})).setMimeType(ContentService.MimeType.JSON);
    }finally{lock.releaseLock();}
  }catch(err){return fail(String(err.message||err).slice(0,200));}
}
function wa_selfTest(){
  const tests=[
    wa_parse_('ADD CUSTOMER\nName: RAVI BHAI\nMobile: 9876543210\nBike: GLAMOUR'),
    wa_parse_('SELECT 9876543210'),
    wa_parse_('CALL DONE 9876543210: Call completed'),
    wa_parse_('FOLLOWUP 9876543210 2026-12-10 11:30: Call again')
  ];
  if(tests.map(x=>x.type).join(',')!=='add,select,call,follow')throw Error('Parser self-test failed');
  return 'WA PARSER TEST PASSED';
}
