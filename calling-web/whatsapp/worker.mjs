/**
 * JARVIS CALLING WhatsApp Webhook — Cloudflare Worker Free plan.
 * All env values are SECRETS in Cloudflare, never source code.
 * Needed secrets:
 * WA_VERIFY_TOKEN       random phrase configured in Meta dashboard
 * WA_META_APP_SECRET    Meta App Secret for HMAC verification
 * WA_FORWARD_SECRET     random 24+ character secret, same as GAS property
 * WA_APPS_SCRIPT_URL    deployed WA_BRIDGE.gs /exec URL
 */
function constantTimeEqual(a,b){
  const x=new TextEncoder().encode(String(a||'')),y=new TextEncoder().encode(String(b||''));
  let diff=x.length^y.length;
  for(let i=0;i<Math.max(x.length,y.length);i++)diff|=(x[i]||0)^(y[i]||0);
  return diff===0;
}
async function verifySignature(raw,header,appSecret){
  if(!appSecret||!header||!header.startsWith('sha256='))return false;
  const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(appSecret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  const signed=new Uint8Array(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(raw)));
  const hex=[...signed].map(n=>n.toString(16).padStart(2,'0')).join('');
  return constantTimeEqual(header.slice(7),hex);
}
export default {
 async fetch(request,env){
   const url=new URL(request.url);
   if(request.method==='GET'){
     const mode=url.searchParams.get('hub.mode'),token=url.searchParams.get('hub.verify_token'),challenge=url.searchParams.get('hub.challenge');
     if(mode==='subscribe'&&challenge&&env.WA_VERIFY_TOKEN&&constantTimeEqual(token,env.WA_VERIFY_TOKEN))
       return new Response(challenge,{status:200,headers:{'Content-Type':'text/plain; charset=utf-8'}});
     return new Response('Forbidden',{status:403});
   }
   if(request.method!=='POST')return new Response('Method not allowed',{status:405});
   if(!env.WA_META_APP_SECRET||!env.WA_FORWARD_SECRET||!env.WA_APPS_SCRIPT_URL)return new Response('Worker not configured',{status:503});
   const raw=await request.text();
   if(raw.length>150000)return new Response('Too large',{status:413});
   if(!await verifySignature(raw,request.headers.get('x-hub-signature-256'),env.WA_META_APP_SECRET))return new Response('Unauthorized',{status:401});
   let data;
   try{data=JSON.parse(raw)}catch(e){return new Response('Invalid JSON',{status:400})}
   if(data.object!=='whatsapp_business_account')return new Response('Ignored',{status:200});
   const messages=[];
   for(const entry of data.entry||[])for(const change of entry.changes||[]){
     if(change.field!=='messages')continue;
     const val=change.value||{};
     for(const message of val.messages||[])if(message.id&&message.from)messages.push({sender:String(message.from),message});
   }
   if(!messages.length)return new Response('No incoming messages',{status:200});
   const remote=await fetch(env.WA_APPS_SCRIPT_URL,{
     method:'POST',redirect:'follow',
     headers:{'Content-Type':'text/plain;charset=utf-8'},
     body:JSON.stringify({secret:env.WA_FORWARD_SECRET,messages:messages.slice(0,20)})
   });
   if(!remote.ok)return new Response('Backend unavailable',{status:502});
   let result;try{result=await remote.json()}catch(e){return new Response('Backend response invalid',{status:502})}
   if(!result.ok)return new Response('Backend declined request',{status:502});
   return new Response('EVENT_RECEIVED',{status:200});
 }
};