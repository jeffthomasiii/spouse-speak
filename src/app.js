import {translate,profiles,levels,traitsDefault,examples} from "./translator.js?v=0.6.0";
import {backend} from "./backend.js?v=0.6.0";
import {normalizeCode,formatCode,normalizeProfile,pairMembers,makePreview,mapMessage,mergeMessages} from "./live.js?v=0.6.0";
const VERSION="0.6.0",KEY="spouse-speak-state-v5",root=document.querySelector("#app");
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const read=k=>{try{return JSON.parse(localStorage.getItem(k)||"null")||{}}catch{return {}}};
const fresh=()=>({tab:"home",terms:false,tourSeen:false,theme:"system",style:"direct",intensity:2,variant:0,draft:"",expanded:false,traits:{...traitsDefault},me:{name:"Me",style:"direct",traits:{...traitsDefault}},spouse:{name:"My Spouse",style:"romantic",traits:{...traitsDefault}},messages:[],sender:"me",preferConnected:false});
const old=read("spouse-speak-state"),stored=read(KEY);
const validStyle=(v,f)=>profiles[v]?v:f;
const cleanProfile=(p,f)=>({...f,name:typeof p?.name==="string"?p.name.slice(0,60):f.name,style:validStyle(p?.style,f.style),traits:{...f.traits,...p?.traits}});
const initial=fresh(),state={...initial,...stored,tab:"home"};
delete state.live; // Legacy client-trusted pairing IDs are never reused.
state.me=cleanProfile(stored.me||old.me,initial.me);state.spouse=cleanProfile(stored.spouse||old.spouse,initial.spouse);
state.style=validStyle(state.style,"direct");state.intensity=Math.max(0,Math.min(3,Number(stored.intensity??old.humor??2)||0));state.traits={...traitsDefault,...stored.traits};
// A legacy paired conversation may contain remote data. Never copy it into the local demo.
state.messages=Array.isArray(stored.messages)?stored.messages:(!old.pair&&Array.isArray(old.messages)?old.messages:[]);
let notice="",tour=-1,installPrompt=null,liveMode=false,liveStatus="unchecked",liveSession=null,liveRows=[],livePair=null,unsub=null,authUnsub=null,busy=false;
let generation=0,sessionEpoch=0,refreshing=false,refreshAgain=false,syncStatus="offline",liveError="",liveDraft="",pending=null,profileEdit=null,subPair=null,loginEmail="";
const currentUser=()=>liveSession?.user?.id;
const members=()=>pairMembers(livePair,currentUser());
const visibleLive=()=>state.tab==="chat"&&liveMode;
const renderLive=()=>{
 if(!visibleLive())return;
 const active=document.activeElement,id=active?.id,selection=id?{start:active.selectionStart,end:active.selectionEnd}:null;
 const scroll=document.querySelector("#live-messages"),atBottom=scroll&&scroll.scrollHeight-scroll.scrollTop-scroll.clientHeight<40,scrollTop=scroll?.scrollTop;
 render();
 const next=id&&document.getElementById(id);if(next&&!next.disabled){next.focus({preventScroll:true});if(selection?.start!=null&&next.setSelectionRange)try{next.setSelectionRange(selection.start,selection.end)}catch{}}
 const list=document.querySelector("#live-messages");if(list)list.scrollTop=atBottom||scrollTop==null?list.scrollHeight:scrollTop;
};
const authReturn=()=>location.hash.includes("access_token")||location.search.includes("code=");
const cleanError=e=>String(e?.message||"Unable to connect. Try again.");
const tabs=[["home","Home","home"],["translate","Translate","translate"],["chat","Chat","chat"],["profiles","Profiles","users"],["more","More","more"]];
const paths={home:'<path d="m3 10 9-7 9 7v10h-6v-6H9v6H3z"/>',translate:'<path d="M3 4h13v10H9l-5 4v-4H3z"/><path d="M17 8h4v12l-4-3h-5v-2"/>',chat:'<path d="M4 4h16v13h-8l-7 4v-4H4z"/><path d="M8 9h8m-8 4h5"/>',users:'<circle cx="9" cy="7" r="3"/><path d="M2 21v-4c0-3 3-5 7-5s7 2 7 5v4m1-17a3 3 0 0 1 0 6m1 3c3 1 4 3 4 6"/>',more:'<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',copy:'<rect x="7" y="7" width="13" height="14" rx="2"/><path d="M16 7V3H3v14h4"/>',shuffle:'<path d="M3 6h3c5 0 7 12 12 12h3m-4-4 4 4-4 4M3 18h3c2 0 4-3 5-5m3-4c2-3 3-3 7-3m-4-4 4 4-4 4"/>',share:'<path d="M12 16V3m-5 5 5-5 5 5M5 12v9h14v-9"/>',arrow:'<path d="m9 5 7 7-7 7"/>',sliders:'<path d="M3 6h18M3 12h18M3 18h18"/><circle cx="8" cy="6" r="2" fill="currentColor"/><circle cx="16" cy="12" r="2" fill="currentColor"/><circle cx="10" cy="18" r="2" fill="currentColor"/>'};
const icon=n=>'<svg aria-hidden="true" class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+(paths[n]||paths.chat)+'</svg>';
function save(){try{localStorage.setItem(KEY,JSON.stringify(state))}catch{notice="Storage unavailable. Changes may not survive a reload."}}
function theme(){document.documentElement.dataset.theme=state.theme}
const logo=()=>'<header class="brand"><img src="./icons/icon.svg" alt=""><div><h1>Spouse <em>Speak</em></h1><p>Same words. Happier marriages.</p></div></header>';
const card=(title,body,id="")=>'<section class="card" '+(id?'id="'+id+'"':"")+'><h2>'+title+'</h2>'+body+'</section>';
const button=(label,action,cls="secondary",disabled=false)=>'<button type="button" class="'+cls+'" data-action="'+action+'" '+(disabled?"disabled":"")+'>'+label+'</button>';
const actionCard=(action,title,ic,color)=>'<button class="launch '+color+'" data-action="'+action+'"><span class="launch-icon">'+icon(ic)+'</span><strong>'+title+'</strong><span class="chevron">'+icon("arrow")+'</span></button>';
function home(){return '<div class="home"><div class="hero"><img src="./assets/couple.webp" alt="Illustration of a smiling couple laughing together at a phone"><h2>Love needs<br> subtitles sometimes.</h2><div class="underline"></div></div><div id="home-actions">'+actionCard("go:translate","Translate a message","translate","blue")+actionCard("go:chat","Couples chat","chat","pink")+'</div><p class="home-note">A little less misunderstanding. A lot more laughter.</p></div>'}
const output=()=>translate(state.draft,state.style,state.intensity,state.variant,state.traits);
const sliders=(obj,prefix)=>Object.keys(traitsDefault).map(k=>'<label class="trait">'+k.charAt(0).toUpperCase()+k.slice(1)+' <output>'+esc(obj[k])+'</output><input type="range" min="0" max="3" step="1" data-trait="'+prefix+':'+k+'" value="'+esc(obj[k])+'"></label>').join("");
function studio(){
 const keys=state.expanded?Object.keys(profiles):["direct","details","romantic","funny",...(!["direct","details","romantic","funny"].includes(state.style)?[state.style]:[])];
 return '<div class="section-title">Translation Studio</div>'+
 card(icon("chat")+" What was actually said?",'<textarea id="draft" maxlength="4000" rows="4" placeholder="Type or paste a message…">'+esc(state.draft)+'</textarea><div class="row samples">'+button("Tea incident","sample:tea","small")+button("“Cool.”","sample:cool","small")+button("Clear","clear-draft","small")+'</div>',"studio-input")+
 card(icon("sliders")+" Translate into",'<div class="style-grid">'+keys.map(k=>'<button class="style '+(state.style===k?"selected":"")+'" data-action="style:'+k+'" aria-pressed="'+(state.style===k)+'"><span>'+profiles[k].emoji+'</span><strong>'+profiles[k].label+'</strong>'+(state.style===k?'<span class="check">✓</span>':"")+'</button>').join("")+'</div><p class="hint">'+profiles[state.style].description+'</p>'+button(state.expanded?"Show fewer styles":"More translation styles","toggle-styles","text-button")+(state.style==="custom"?'<div class="traits">'+sliders(state.traits,"studio")+'</div>':""),"style-selector")+
 card("🎚️ Parody intensity",'<label class="intensity"><span id="level">'+levels[state.intensity]+'</span><input id="intensity" aria-label="Parody intensity" type="range" min="0" max="3" value="'+state.intensity+'"><span class="ticks">'+levels.map(l=>'<span>'+l+'</span>').join("")+'</span></label>',"intensity-card")+
 card("✨ Preview",'<div class="preview" id="preview" aria-live="polite">'+(output()?esc(output()):'<span class="muted">Your translated message appears here.</span>')+'</div><p class="hint">Parody preview. Check the original before sharing.</p><div class="row preview-actions">'+button(icon("copy")+" Copy","copy","secondary",!output())+button(icon("shuffle")+" Another version","another","yellow",!output())+button(icon("share")+" Share","share","secondary",!output())+'</div>',"preview-card");
}
function message(m,live=false){const who=live?members():null;return '<article class="message '+(m.sender==="me"?"mine":"theirs")+'"><small>'+esc(m.sender==="me"?(live?who.me?.name||"You":state.me.name):(live?who.spouse?.name||"Spouse":state.spouse.name))+' · '+esc(m.sender==="me"?"translated for spouse":"translated for you")+'</small><div class="bubble">'+esc(m.translated)+'</div><details><summary>See original</summary><p>'+esc(m.original)+'</p></details></article>'}
function chat(){
 if(liveMode)return connected();
 return '<div class="section-title pink-title">Couples Chat</div>'+card("💬 Local conversation demo",'<p class="hint">Both sides are simulated on this device. Nothing is sent to another phone.</p><div class="row">'+button("Connect with spouse","live","secondary")+button("Tea incident demo","chat-demo","yellow")+'</div>',"chat-mode")+
 '<section class="card chat-card"><div class="messages">'+(state.messages.length?state.messages.map(message).join(""):'<p class="empty">Your conversation starts here. Switch between both spouses to try it out.</p>')+'</div><label class="field">Send as<select id="sender"><option value="me" '+(state.sender==="me"?"selected":"")+'>'+esc(state.me.name)+'</option><option value="spouse" '+(state.sender==="spouse"?"selected":"")+'>'+esc(state.spouse.name)+'</option></select></label><form id="composer"><textarea id="chat-input" maxlength="4000" rows="2" placeholder="What was actually said?" required></textarea><button class="primary" type="submit">Translate & send (demo)</button></form>'+button("Clear demo conversation","clear-chat","text-button")+'</section>';
}
function connected(){
 const back=button("Use local demo","local","text-button");
 const heading='<div class="section-title pink-title">Couples Chat</div>';
 const error=liveError?'<p class="live-error" role="alert">'+esc(liveError)+'</p>':"";
 const auth=button("Sign out","sign-out","text-button",busy);
 if(liveStatus==="checking")return heading+card("Connecting",'<p>Checking your account and connection…</p>'+back);
 if(liveStatus==="unconfigured")return heading+card("Connect two phones",'<p>Live chat needs a configured Supabase project. The standalone translator and local demo remain free and work without an account.</p><p class="hint">Project owner: follow the Phase 6 setup instructions in the repository.</p>'+button("Retry setup check","live","secondary")+back);
 if(liveStatus==="unavailable")return heading+card("Could not connect",error+button("Try again","live","primary")+back);
 if(!liveSession)return heading+card("Sign in",'<p>Each spouse needs a separate account. Your messages are stored in the configured hosted database and are not end-to-end encrypted.</p>'+error+'<form id="login"><label class="field">Email<input type="email" id="email" value="'+esc(loginEmail)+'" required autocomplete="email"></label><label class="field">Password<input id="password" type="password" required autocomplete="current-password"></label><button class="primary" type="submit" '+(busy?"disabled":"")+'>Sign in</button></form>'+button("Email me a magic link","magic-link","secondary",busy)+'<p class="hint">Magic links require working email delivery. Contact the project owner for an account.</p>'+back);
 const who=members(),p=profileEdit||normalizeProfile(who.me||{...state.me,intensity:state.intensity});
 const edit=card("Your receiving preferences",'<form id="live-profile"><label class="field">Display name<input id="live-name" maxlength="60" required value="'+esc(p.name)+'"></label><label class="field">Style<select id="live-style">'+Object.entries(profiles).map(([k,v])=>'<option value="'+k+'" '+(k===p.style?"selected":"")+'>'+v.emoji+' '+v.label+'</option>').join("")+'</select></label><label class="field">Parody intensity<select id="live-intensity">'+levels.map((v,i)=>'<option value="'+i+'" '+(i===p.intensity?"selected":"")+'>'+v+'</option>').join("")+'</select></label>'+(p.style==="custom"?sliders(p.traits,"live"):"")+(livePair?'<button class="primary" type="submit" '+(busy?"disabled":"")+'>Save my preferences</button>':"<p class='hint'>These preferences will be saved when you create or join a couple.</p>")+'</form>');
 const account='<p class="hint">Signed in as '+esc(liveSession.user.email||"your account")+'</p>'+auth+back;
 if(!livePair)return heading+card("Pair with your spouse",error+account+button("Create secure invitation","create-pair","primary",busy)+'<form id="join"><label class="field">Their invitation code<input id="join-code" autocomplete="off" autocapitalize="characters" maxlength="24" placeholder="XXXX-XXXX-XXXX-XXXX" required></label><button class="secondary" type="submit" '+(busy?"disabled":"")+'>Join spouse</button></form>')+edit;
 if(!who.spouse)return heading+card("Waiting for your spouse",error+'<p>Your spouse must sign in with their own account, then enter your invitation. The code works once and expires after 24 hours.</p>'+(livePair.invite?'<div class="invite-code">'+esc(formatCode(livePair.invite))+'</div>'+button("Copy invitation","copy-invite","secondary"):'<p>Your invitation expired or needs renewal.</p>')+button("Generate new invitation","renew-invite","secondary",busy)+button("Cancel unused invitation","cancel-invite","text-button",busy)+button("Refresh connection","refresh-live","text-button")+account)+edit;
 const ready=syncStatus==="live"||syncStatus==="polling";
 const status=syncStatus==="live"?"Live updates connected":syncStatus==="polling"?"Connected · checking periodically":syncStatus==="offline"?"Offline or connection unavailable":"Syncing…";
 const review=pending?'<div class="live-review"><p class="hint">For '+esc(pending.recipient)+' · '+esc(profiles[pending.style].label)+'</p><div class="preview">'+esc(pending.translated)+'</div><p class="hint">Your original will travel with the translation.</p>'+button(busy?"Sending…":"Send reviewed message","send-live","primary",busy||!ready)+button("Edit message","edit-live","text-button",busy)+'</div>':"";
 return heading+card("💬 "+esc(who.spouse.name),'<p class="connection-state" role="status"><span class="'+(ready?"dot online":"dot")+'"></span>'+status+'</p>'+error+'<p class="hint">Receiving style: '+esc(profiles[who.spouse.style]?.label||who.spouse.style)+' · '+esc(levels[who.spouse.intensity]||"Playful")+'</p><div class="messages" id="live-messages">'+(liveRows.length?liveRows.map(m=>message(m,true)).join(""):'<p class="empty">You’re paired! Say something worth translating.</p>')+'</div><p class="hint">Latest 100 messages. Originals are always available.</p><form id="live-composer"><textarea id="live-input" maxlength="4000" rows="3" required placeholder="What was actually said?" '+(pending?"readonly":"")+'>'+esc(liveDraft)+'</textarea>'+(!pending?'<button class="primary" type="submit" '+(!ready||busy?"disabled":"")+'>Preview translation</button>':"")+'</form>'+review+button("Refresh messages","refresh-live","text-button")+account)+edit;
}
function profile(who,title){const p=state[who];return card(title,'<label class="field">Name<input maxlength="60" data-name="'+who+'" value="'+esc(p.name)+'"></label><label class="field">Preferred communication style<select data-profile="'+who+'">'+Object.entries(profiles).map(([k,v])=>'<option value="'+k+'" '+(p.style===k?"selected":"")+'>'+v.emoji+' '+v.label+'</option>').join("")+'</select></label><p class="hint">'+profiles[p.style].description+'</p>'+(p.style==="custom"?sliders(p.traits,who):""),who+"-profile")}
function profilePage(){return '<div class="section-title">Communication Profiles</div><p class="intro">Personality, not gender, decides how each message is translated. These profiles are for the local demo. Connected spouses edit their own receiving preferences in Chat.</p>'+profile("me","🔵 Your profile")+profile("spouse","💗 Spouse profile")}
function more(){return '<div class="section-title">More</div>'+card("Appearance",'<label class="field">Theme<select id="theme"><option value="system" '+(state.theme==="system"?"selected":"")+'>System</option><option value="light" '+(state.theme==="light"?"selected":"")+'>Light</option><option value="dark" '+(state.theme==="dark"?"selected":"")+'>Dark</option></select></label>')+card("Help & information",'<div class="settings">'+button("Take the guided tour","tour")+button("Terms of use","terms")+button("Install app","install")+button("Check for an update","update")+'</div>')+card("About Spouse Speak",'<p>Same words. Happier marriages. A playful, rule-based translator, not AI, counseling, or a reliable interpreter of someone’s intent. No paid translation API or account required for the Studio.</p><p>Originals are retained in local chat. Studio text and settings are saved on this device. Connected mode (if configured) stores original and translated text with its hosted service. It is not end-to-end encrypted.</p><p class="version">Version '+VERSION+' • Phase 6</p>')+card("Local data",'<p class="hint">Reset removes local preferences, drafts, and local demo history on this device. It does not delete hosted messages or sign out of your account; use Chat → Sign out first if needed.</p>'+button("Reset local data","reset","danger"))}
const termsText='<p>Spouse Speak is a parody communication tool for entertainment. Its rule-based translations can miss context or produce exaggerated language. Always review before sharing. The original message is authoritative.</p><p>Do not use it for emergencies, medical or legal instructions, or important decisions. It is not marriage counseling. Local drafts and demo history are saved in this browser; using connected chat sends messages to its configured hosted service. It is not end-to-end encrypted; do not send sensitive information.</p>';
const tourSteps=[["home","home-actions","Start here","Translate a message without an account, or simulate a couple’s conversation."],["translate","studio-input","Enter a message","Type, paste, or load a sample to see the result."],["translate","style-selector","Choose a style","Pick the recipient’s preferred style. More styles and Custom are available."],["translate","intensity-card","Adjust the comedy","From Gentle to Unnecessarily Dramatic."],["translate","preview-card","Review and share","Review the parody, try another version, or copy/share it."],["profiles","me-profile","Make it personal","Choose how each person prefers to receive messages."]];
function render(){
 theme();save();
 root.innerHTML='<div class="shell">'+logo()+'<main class="content" id="content">'+({home,translate:studio,chat,profiles:profilePage,more}[state.tab]||home)()+'</main><nav class="nav" aria-label="Primary">'+tabs.map(([k,l,i])=>'<button data-action="go:'+k+'" class="'+(k===state.tab?"active":"")+'" '+(k===state.tab?'aria-current="page"':"")+'>'+icon(i)+'<span>'+l+'</span></button>').join("")+'</nav></div><div id="toast" role="status" '+(!notice?'hidden':"")+'>'+esc(notice)+'</div><div id="overlay"></div>';
 if(!state.terms)showTerms(true);else if(tour>=0)drawTour();
}
function showTerms(first=false){document.querySelector("#overlay").innerHTML='<div class="modal-backdrop"><section class="modal" role="dialog" aria-modal="true" aria-labelledby="terms-title"><h2 id="terms-title">Terms of use</h2>'+termsText+(first?button("I agree — let’s have fun","accept","primary"):button("Close","close-modal","primary"))+'</section></div>';document.querySelector(".shell").inert=true;document.querySelector(".modal button").focus();}
function drawTour(){
 const [tab,id,title,desc]=tourSteps[tour],target=document.getElementById(id);
 if(state.tab!==tab){state.tab=tab;render();return}
 target?.classList.add("tour-target");target?.scrollIntoView({block:"center",behavior:"instant"});
 document.querySelector("#overlay").innerHTML='<div class="tour-shade"></div><section class="tour-pop" role="dialog" aria-label="Guided tour"><small>'+ (tour+1)+' of '+tourSteps.length+'</small><h2>'+title+'</h2><p>'+desc+'</p><div class="row">'+button("Skip","tour-end","secondary")+(tour>0?button("Back","tour-back","secondary"):"")+button(tour===tourSteps.length-1?"Done":"Next","tour-next","primary")+'</div></section>';
}
function announce(s){notice=s;const el=document.querySelector("#toast");if(el){el.textContent=s;el.hidden=false;setTimeout(()=>{if(el.textContent===s){el.hidden=true;if(notice===s)notice=""}},3500)}}
function navigate(tab){state.tab=tab;render();window.scrollTo(0,0);if(tab==="chat"&&state.preferConnected&&!liveMode)openLive()}
function refreshPreview(){const p=document.querySelector("#preview");if(p)p.textContent=output()||"Your translated message appears here.";document.querySelectorAll(".preview-actions button").forEach(b=>b.disabled=!output());save()}
function addDemo(sender,original){const recipient=sender==="me"?state.spouse:state.me;state.messages.push({id:crypto.randomUUID(),sender,original,translated:translate(original,recipient.style,state.intensity,0,recipient.traits)});save()}
async function copy(){try{await navigator.clipboard.writeText(output());announce("Copied to clipboard.")}catch{announce("Clipboard unavailable — select and copy the preview manually.")}}
async function stopLive(clear=true){
 generation++;sessionEpoch++;refreshing=false;refreshAgain=false;
 const off=unsub,authOff=authUnsub;unsub=null;authUnsub=null;subPair=null;
 if(clear){liveSession=null;livePair=null;liveRows=[];pending=null;liveDraft="";profileEdit=null;loginEmail=""}
 syncStatus="offline";if(authOff)authOff();if(off)try{await off()}catch{}
}
async function openLive(){
 if(liveStatus==="checking"&&liveMode)return;
 await stopLive();const g=generation;liveMode=true;state.preferConnected=true;liveStatus="checking";liveError="";renderLive();
 try{
  const mode=await backend.mode();if(g!==generation)return;liveStatus=mode;
  if(liveStatus==="realtime"){
   const authCleanup=await backend.onAuthChange((event,session)=>{if(g!==generation)return;handleSession(session,event).catch(e=>{if(g===generation){liveError=cleanError(e);renderLive()}})});if(g!==generation){authCleanup();return}authUnsub=authCleanup;
   const session=await backend.session();if(g!==generation)return;
   await handleSession(session,"INITIAL_SESSION");
  }
 }catch(e){if(g===generation){liveStatus="unavailable";liveError=cleanError(e)}}
 if(g===generation)renderLive();
}
async function handleSession(session,event){
 const oldId=currentUser(),newId=session?.user?.id;
 if(oldId===newId&&event!=="INITIAL_SESSION"){liveSession=session;return}
 if(oldId!==newId){
  sessionEpoch++;refreshing=false;refreshAgain=false;
  const off=unsub;unsub=null;subPair=null;liveRows=[];livePair=null;liveDraft="";pending=null;profileEdit=null;liveSession=session;
  liveError="";syncStatus="offline";renderLive();if(off)try{await off()}catch{}
 }else liveSession=session;
 if(newId&&currentUser()===newId)await refreshLive();else renderLive();
}
async function refreshLive(){
 if(!liveMode||!currentUser())return;
 if(refreshing){refreshAgain=true;return}
 const g=generation,epoch=sessionEpoch,uid=currentUser();refreshing=true;const valid=()=>generation===g&&sessionEpoch===epoch&&currentUser()===uid;
 const oldSnapshot=JSON.stringify([livePair,liveRows,syncStatus,liveError]);
 try{
  const pair=await backend.pair();if(!valid())return;
  if(pair&&!pairMembers(pair,uid).me)throw Error("Could not verify your membership.");
  if(pair?.id!==livePair?.id){liveRows=[];pending=null;profileEdit=null}
  livePair=pair;
  if(!pair){const off=unsub;unsub=null;subPair=null;if(off)await off();if(!valid())return;syncStatus="polling";liveError="";return}
  if(subPair!==pair.id){
    const off=unsub;unsub=null;subPair=pair.id;if(off)await off();
    if(!valid())return;
    const id=pair.id;
    try{
      const cleanup=await backend.subscribe(id,()=>{if(valid())refreshLive()},status=>{
       if(!valid())return;const next=status==="SUBSCRIBED"?"live":"polling";
       if(syncStatus!==next){syncStatus=next;renderLive()}
       if(status==="SUBSCRIBED")refreshLive();
      });
      if(!valid()){await cleanup();return}unsub=cleanup;
    }catch{if(valid()){subPair=null;syncStatus="polling"}}
  }
  if(!valid())return;
  const rows=await backend.messages(pair.id);if(!valid())return;
  liveRows=mergeMessages(liveRows,rows.map(r=>mapMessage(r,uid)));
  if(syncStatus!=="live")syncStatus="polling";
  liveError="";
 }catch(e){if(valid()){syncStatus="offline";liveError=cleanError(e)}}
 finally{
  if(valid()){
   refreshing=false;
   if(oldSnapshot!==JSON.stringify([livePair,liveRows,syncStatus,liveError]))renderLive();
   if(refreshAgain){refreshAgain=false;setTimeout(refreshLive,0)}
  }
 }
}
function receivingProfile(){return normalizeProfile(profileEdit||members().me||{...state.me,intensity:state.intensity})}
function captureProfile(){const p=receivingProfile();const name=document.querySelector("#live-name"),style=document.querySelector("#live-style"),intensity=document.querySelector("#live-intensity");if(name)p.name=name.value;if(style)p.style=style.value;if(intensity)p.intensity=+intensity.value;profileEdit=p;return normalizeProfile(p)}
async function performLive(fn){
 if(busy)return;busy=true;liveError="";const g=generation,uid=currentUser();
 document.querySelectorAll('#app [data-action="send-live"],#app [data-action="create-pair"],#app #login button,#app #join button,#app #live-profile button').forEach(b=>b.disabled=true);
 try{await fn(g,uid)}catch(e){if(g===generation){liveError=cleanError(e);announce(liveError);if(liveError.includes("Recipient preferences changed")){await refreshLive();liveError="Recipient preferences changed. Edit message and preview again.";}}}
 finally{busy=false;if(g===generation)renderLive()}
}
async function submitReviewed(){
 if(!pending||!livePair||!currentUser())return;
 const m=pending,pair=livePair.id,epoch=sessionEpoch;
 await performLive(async(g,uid)=>{
   const row=await backend.send(pair,m);
   if(g!==generation||sessionEpoch!==epoch||currentUser()!==uid)return;
   liveRows=mergeMessages(liveRows,[mapMessage(row,uid)]);pending=null;liveDraft="";announce("Sent to the hosted conversation.");await refreshLive();
 });
}
root.addEventListener("click",async e=>{
 const b=e.target.closest("[data-action]");if(!b)return;const [a,v]=b.dataset.action.split(":");
 if(!state.terms&&a!=="accept")return;
 try{
 if(a==="go")navigate(v);
 else if(a==="sample"){state.draft=examples[v];state.style=v==="tea"?"direct":"romantic";state.variant=0;render()}
 else if(a==="clear-draft"){state.draft="";state.variant=0;render()}
 else if(a==="style"){state.style=v;state.variant=0;render()}
 else if(a==="toggle-styles"){state.expanded=!state.expanded;render()}
 else if(a==="another"){state.variant++;refreshPreview();announce("Another version, same original.")}
 else if(a==="copy")await copy();
 else if(a==="share"){if(navigator.share){try{await navigator.share({text:output()})}catch(err){if(err.name!=="AbortError")await copy()}}else await copy()}
 else if(a==="chat-demo"){addDemo("spouse",examples.tea);addDemo("me",examples.cool);render()}
 else if(a==="clear-chat"){if(confirm("Clear the local demo conversation?")){state.messages=[];render()}}
 else if(a==="live")await openLive();
 else if(a==="local"){liveMode=false;state.preferConnected=false;await stopLive();liveStatus="unchecked";render()}
 else if(a==="create-pair"){const p=captureProfile();await performLive(async(g,uid)=>{await backend.createPair(p);if(g===generation&&uid===currentUser()){profileEdit=null;await refreshLive()}})}
 else if(a==="cancel-invite"){if(confirm("Cancel this unused invitation?"))await performLive(async(g,uid)=>{await backend.cancelInvite();if(g===generation&&uid===currentUser())await refreshLive()})}
 else if(a==="renew-invite"){await performLive(async(g,uid)=>{await backend.renewInvite();if(g===generation&&uid===currentUser())await refreshLive()})}
 else if(a==="copy-invite"){try{await navigator.clipboard.writeText(formatCode(livePair.invite));announce("Invitation copied.")}catch{announce("Select and copy the invitation manually.")}}
 else if(a==="refresh-live")await refreshLive();
 else if(a==="send-live")await submitReviewed();
 else if(a==="edit-live"){pending=null;liveError="";renderLive()}
 else if(a==="magic-link"){const email=document.querySelector("#email");if(!email?.checkValidity()){email?.reportValidity();return}loginEmail=email.value;await performLive(async()=>{await backend.magicLink(loginEmail);announce("Check your email for the sign-in link.")})}
 else if(a==="sign-out"){await performLive(async(g)=>{await backend.signOut();if(g===generation){await handleSession(null,"SIGNED_OUT");announce("Signed out.")}})}
 else if(a==="accept"){state.terms=true;state.tourSeen=true;if(authReturn()){state.tab="chat";render();openLive()}else{tour=0;render()}}
 else if(a==="terms")showTerms();
 else if(a==="close-modal"){document.querySelector("#overlay").innerHTML="";document.querySelector(".shell").inert=false;document.querySelector('[data-action="terms"]')?.focus();}
 else if(a==="tour"){tour=0;render()}
 else if(a==="tour-next"){tour++;if(tour>=tourSteps.length){tour=-1;state.tourSeen=true}render()}
 else if(a==="tour-back"){tour=Math.max(0,tour-1);render()}
 else if(a==="tour-end"){tour=-1;state.tourSeen=true;render()}
 else if(a==="install"){if(installPrompt){await installPrompt.prompt();installPrompt=null}else announce("Use your browser menu → Install app or Add to Home Screen.")}
 else if(a==="update"){const reg=await navigator.serviceWorker?.getRegistration();if(reg){await reg.update();announce("Update checked. Current version "+VERSION)}else announce("No service worker available.")}
 else if(a==="reset"){if(confirm("Reset local data?")){await stopLive();liveStatus="unchecked";Object.assign(state,fresh());state.terms=true;state.tourSeen=true;liveMode=false;render()}}
 }catch(err){announce(err.message||"Something went wrong. Please try again.")}
});
root.addEventListener("input",e=>{const t=e.target;if(t.id==="live-input"){liveDraft=t.value}else if(t.id==="email"){loginEmail=t.value}else if(t.id==="live-name"){profileEdit={...receivingProfile(),name:t.value}}else if(t.id==="draft"){state.draft=t.value;state.variant=0;refreshPreview()}else if(t.id==="intensity"){state.intensity=+t.value;document.querySelector("#level").textContent=levels[state.intensity];refreshPreview()}else if(t.dataset.trait){const [who,k]=t.dataset.trait.split(":");if(who==="live"){profileEdit=receivingProfile();profileEdit.traits[k]=+t.value}else (who==="studio"?state.traits:state[who].traits)[k]=+t.value;t.previousElementSibling.textContent=t.value;refreshPreview()}else if(t.dataset.name){state[t.dataset.name].name=t.value;save()}});
root.addEventListener("change",e=>{const t=e.target;if(t.id==="live-style"||t.id==="live-intensity"){captureProfile();if(t.id==="live-style")renderLive()}else if(t.dataset.profile){state[t.dataset.profile].style=t.value;render()}else if(t.id==="sender"){state.sender=t.value;save()}else if(t.id==="theme"){state.theme=t.value;theme();save()}});
root.addEventListener("submit",async e=>{e.preventDefault();const f=e.target;if(busy)return;try{
 if(f.id==="composer"){const t=document.querySelector("#chat-input").value.trim();if(t){addDemo(state.sender,t);render()}}
 else if(f.id==="login"){loginEmail=document.querySelector("#email").value.trim();const password=document.querySelector("#password").value;await performLive(async(g)=>{const result=await backend.signIn(loginEmail,password);if(g===generation)await handleSession(result.session,"SIGNED_IN")})}
 else if(f.id==="join"){const code=normalizeCode(document.querySelector("#join-code").value),p=captureProfile();if(!/^[A-F0-9]{16}$/.test(code))throw Error("Enter the 16-character invitation code.");await performLive(async(g,uid)=>{await backend.joinPair(code,p);if(g===generation&&uid===currentUser()){profileEdit=null;await refreshLive()}})}
 else if(f.id==="live-profile"){if(!livePair)return;const p=captureProfile();await performLive(async(g,uid)=>{await backend.updateProfile(p);if(g===generation&&uid===currentUser()){profileEdit=null;await refreshLive();announce("Receiving preferences saved.")}})}
 else if(f.id==="live-composer"){liveDraft=document.querySelector("#live-input").value;pending=makePreview(livePair,currentUser(),liveDraft,crypto.randomUUID());renderLive()}
 }catch(err){announce(err.message||"Unable to complete request.")}});
window.addEventListener("online",()=>{if(liveMode)refreshLive()});
window.addEventListener("offline",()=>{if(liveMode){syncStatus="offline";renderLive()}});
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&liveMode)refreshLive()});
setInterval(()=>{if(liveMode&&!document.hidden&&currentUser())refreshLive()},30000);

window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();installPrompt=e});
render();
if(state.terms&&authReturn()){state.tab="chat";openLive()}
if("serviceWorker" in navigator){let reloading=false;const hadController=!!navigator.serviceWorker.controller;navigator.serviceWorker.addEventListener("controllerchange",()=>{if(hadController&&!reloading){reloading=true;location.reload()}});navigator.serviceWorker.register("./sw.js",{updateViaCache:"none"}).then(r=>r.update()).catch(()=>{});}
