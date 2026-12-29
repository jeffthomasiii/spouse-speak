import {translate,profiles,levels,traitsDefault,examples} from "./translator.js?v=0.5.0";
import {backend} from "./backend.js";
const VERSION="0.5.0",KEY="spouse-speak-state-v5",root=document.querySelector("#app");
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const read=k=>{try{return JSON.parse(localStorage.getItem(k)||"null")||{}}catch{return {}}};
const fresh=()=>({tab:"home",terms:false,tourSeen:false,theme:"system",style:"direct",intensity:2,variant:0,draft:"",expanded:false,traits:{...traitsDefault},me:{name:"Me",style:"direct",traits:{...traitsDefault}},spouse:{name:"My Spouse",style:"romantic",traits:{...traitsDefault}},messages:[],sender:"me",live:null});
const old=read("spouse-speak-state"),stored=read(KEY);
const validStyle=(v,f)=>profiles[v]?v:f;
const cleanProfile=(p,f)=>({...f,name:typeof p?.name==="string"?p.name.slice(0,60):f.name,style:validStyle(p?.style,f.style),traits:{...f.traits,...p?.traits}});
const initial=fresh(),state={...initial,...stored,tab:"home"};
state.me=cleanProfile(stored.me||old.me,initial.me);state.spouse=cleanProfile(stored.spouse||old.spouse,initial.spouse);
state.style=validStyle(state.style,"direct");state.intensity=Math.max(0,Math.min(3,Number(stored.intensity??old.humor??2)||0));state.traits={...traitsDefault,...stored.traits};
// A legacy paired conversation may contain remote data. Never copy it into the local demo.
state.messages=Array.isArray(stored.messages)?stored.messages:(!old.pair&&Array.isArray(old.messages)?old.messages:[]);
let notice="",tour=-1,installPrompt=null,liveMode=false,liveStatus="unchecked",liveSession=null,liveRows=[],livePair=null,unsub=null,busy=false;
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
function message(m){return '<article class="message '+(m.sender==="me"?"mine":"theirs")+'"><small>'+esc(m.sender==="me"?state.me.name:state.spouse.name)+' · '+esc(m.sender==="me"?"translated for spouse":"translated for you")+'</small><div class="bubble">'+esc(m.translated)+'</div><details><summary>See original</summary><p>'+esc(m.original)+'</p></details></article>'}
function chat(){
 if(liveMode)return connected();
 return '<div class="section-title pink-title">Couples Chat</div>'+card("💬 Local conversation demo",'<p class="hint">Both sides are simulated on this device. Nothing is sent to another phone.</p><div class="row">'+button("Connected pairing preview","live","secondary")+button("Tea incident demo","chat-demo","yellow")+'</div>',"chat-mode")+
 '<section class="card chat-card"><div class="messages">'+(state.messages.length?state.messages.map(message).join(""):'<p class="empty">Your conversation starts here. Switch between both spouses to try it out.</p>')+'</div><label class="field">Send as<select id="sender"><option value="me" '+(state.sender==="me"?"selected":"")+'>'+esc(state.me.name)+'</option><option value="spouse" '+(state.sender==="spouse"?"selected":"")+'>'+esc(state.spouse.name)+'</option></select></label><form id="composer"><textarea id="chat-input" maxlength="4000" rows="2" placeholder="What was actually said?" required></textarea><button class="primary" type="submit">Translate & send (demo)</button></form>'+button("Clear demo conversation","clear-chat","text-button")+'</section>';
}
function connected(){
 const back=button("Back to local demo","local","text-button");
 if(liveStatus==="checking")return card("Connected pairing preview",'<p>Checking backend configuration…</p>'+back);
 if(liveStatus!=="realtime")return card("Connected pairing preview",'<p>No working hosted backend is configured. Local translation remains free and available. Cross-device pairing is not active.</p>'+back);
 if(!liveSession)return card("Sign in to pair two phones",'<p>Use a separate email for each spouse. Connected messages use the optional hosted database.</p><form id="login"><label class="field">Email<input type="email" required id="email" autocomplete="email"></label><button class="primary" type="submit">Email sign-in link</button></form>'+back);
 if(!livePair)return card("Pair with your spouse",'<p>Signed in as '+esc(liveSession.user.email)+'</p>'+button("Create pairing code","create-pair","primary",busy)+'<form id="join"><label class="field">Their six-digit code<input id="join-code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required></label><button class="secondary" type="submit">Join spouse</button></form>'+button("Sign out","sign-out","text-button")+back);
 return card("Connected chat preview",'<p>Pairing code: <strong>'+esc(livePair.invite)+'</strong>. Both phones must join and sign in. Delivery is not yet device-tested.</p><div class="messages">'+liveRows.map(message).join("")+'</div><form id="live-composer"><textarea id="live-input" maxlength="4000" rows="2" required placeholder="Message to your spouse"></textarea><button class="primary" type="submit" '+(busy?"disabled":"")+'>Translate & send</button></form>'+button("Sign out","sign-out","text-button")+back);
}
function profile(who,title){const p=state[who];return card(title,'<label class="field">Name<input maxlength="60" data-name="'+who+'" value="'+esc(p.name)+'"></label><label class="field">Preferred communication style<select data-profile="'+who+'">'+Object.entries(profiles).map(([k,v])=>'<option value="'+k+'" '+(p.style===k?"selected":"")+'>'+v.emoji+' '+v.label+'</option>').join("")+'</select></label><p class="hint">'+profiles[p.style].description+'</p>'+(p.style==="custom"?sliders(p.traits,who):""),who+"-profile")}
function profilePage(){return '<div class="section-title">Communication Profiles</div><p class="intro">Personality, not gender, decides how each message is translated.</p>'+profile("me","🔵 Your profile")+profile("spouse","💗 Spouse profile")}
function more(){return '<div class="section-title">More</div>'+card("Appearance",'<label class="field">Theme<select id="theme"><option value="system" '+(state.theme==="system"?"selected":"")+'>System</option><option value="light" '+(state.theme==="light"?"selected":"")+'>Light</option><option value="dark" '+(state.theme==="dark"?"selected":"")+'>Dark</option></select></label>')+card("Help & information",'<div class="settings">'+button("Take the guided tour","tour")+button("Terms of use","terms")+button("Install app","install")+button("Check for an update","update")+'</div>')+card("About Spouse Speak",'<p>Same words. Happier marriages. A playful, rule-based translator, not AI, counseling, or a reliable interpreter of someone’s intent. No paid translation API or account required for the Studio.</p><p>Originals are retained in local chat. Studio text and settings are saved on this device. Connected mode (if configured) stores messages with its hosted service.</p><p class="version">Version '+VERSION+' • Phase 5</p>')+card("Local data",'<p class="hint">Reset removes Phase 5 preferences, drafts, and local demo history on this device. It does not delete any hosted messages.</p>'+button("Reset Phase 5 data","reset","danger"))}
const termsText='<p>Spouse Speak is a parody communication tool for entertainment. Its rule-based translations can miss context or produce exaggerated language. Always review before sharing. The original message is authoritative.</p><p>Do not use it for emergencies, medical or legal instructions, or important decisions. It is not marriage counseling. Local drafts and demo history are saved in this browser; using connected chat sends messages to its configured hosted service.</p>';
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
function navigate(tab){state.tab=tab;render();window.scrollTo(0,0)}
function refreshPreview(){const p=document.querySelector("#preview");if(p)p.textContent=output()||"Your translated message appears here.";document.querySelectorAll(".preview-actions button").forEach(b=>b.disabled=!output());save()}
function addDemo(sender,original){const recipient=sender==="me"?state.spouse:state.me;state.messages.push({id:crypto.randomUUID(),sender,original,translated:translate(original,recipient.style,state.intensity,0,recipient.traits)});save()}
async function copy(){try{await navigator.clipboard.writeText(output());announce("Copied to clipboard.")}catch{announce("Clipboard unavailable — select and copy the preview manually.")}}
async function openLive(){liveMode=true;liveStatus="checking";if(unsub)await unsub();unsub=null;livePair=null;liveRows=[];liveSession=null;render();try{liveStatus=await backend.mode();if(liveStatus==="realtime"){liveSession=await backend.session();if(liveSession&&state.live?.user===liveSession.user.id){livePair=state.live.pair;await loadLive()}}}catch{liveStatus="unavailable"}render()}
async function loadLive(){if(!livePair||!liveSession)return;const pair=livePair.id,user=liveSession.user.id;const map=r=>({id:r.id,sender:r.sender_id===user?"me":"spouse",original:r.original_text,translated:r.translated_text});liveRows=(await backend.messages(pair)).map(map);if(unsub)await unsub();unsub=await backend.subscribe(pair,r=>{if(liveSession?.user.id!==user||livePair?.id!==pair)return;if(!liveRows.some(m=>m.id===r.id))liveRows.push(map(r));if(state.tab==="chat"&&liveMode)render()})}
async function setPair(p){livePair=p;state.live={user:liveSession.user.id,pair:p};save();await loadLive()}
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
 else if(a==="local"){liveMode=false;render()}
 else if(a==="create-pair"){if(busy)return;busy=true;b.disabled=true;try{await setPair(await backend.createPair(state.me))}finally{busy=false;render()}}
 else if(a==="sign-out"){if(unsub)await unsub();unsub=null;await backend.signOut();liveSession=null;livePair=null;liveRows=[];state.live=null;render()}
 else if(a==="accept"){state.terms=true;state.tourSeen=true;tour=0;render()}
 else if(a==="terms")showTerms();
 else if(a==="close-modal"){document.querySelector("#overlay").innerHTML="";document.querySelector(".shell").inert=false;document.querySelector('[data-action="terms"]')?.focus();}
 else if(a==="tour"){tour=0;render()}
 else if(a==="tour-next"){tour++;if(tour>=tourSteps.length){tour=-1;state.tourSeen=true}render()}
 else if(a==="tour-back"){tour=Math.max(0,tour-1);render()}
 else if(a==="tour-end"){tour=-1;state.tourSeen=true;render()}
 else if(a==="install"){if(installPrompt){await installPrompt.prompt();installPrompt=null}else announce("Use your browser menu → Install app or Add to Home Screen.")}
 else if(a==="update"){const reg=await navigator.serviceWorker?.getRegistration();if(reg){await reg.update();announce("Update checked. Current version "+VERSION)}else announce("No service worker available.")}
 else if(a==="reset"){if(confirm("Reset local Phase 5 data?")){Object.assign(state,fresh());state.terms=true;state.tourSeen=true;liveMode=false;render()}}
 }catch(err){announce(err.message||"Something went wrong. Please try again.")}
});
root.addEventListener("input",e=>{const t=e.target;if(t.id==="draft"){state.draft=t.value;state.variant=0;refreshPreview()}else if(t.id==="intensity"){state.intensity=+t.value;document.querySelector("#level").textContent=levels[state.intensity];refreshPreview()}else if(t.dataset.trait){const [who,k]=t.dataset.trait.split(":");(who==="studio"?state.traits:state[who].traits)[k]=+t.value;t.previousElementSibling.textContent=t.value;refreshPreview()}else if(t.dataset.name){state[t.dataset.name].name=t.value;save()}});
root.addEventListener("change",e=>{const t=e.target;if(t.dataset.profile){state[t.dataset.profile].style=t.value;render()}else if(t.id==="sender"){state.sender=t.value;save()}else if(t.id==="theme"){state.theme=t.value;theme();save()}});
root.addEventListener("submit",async e=>{e.preventDefault();const f=e.target;if(busy)return;try{
 if(f.id==="composer"){const t=document.querySelector("#chat-input").value.trim();if(t){addDemo(state.sender,t);render()}}
 else if(f.id==="login"){busy=true;await backend.signIn(document.querySelector("#email").value.trim());announce("Check your email for the sign-in link.")}
 else if(f.id==="join"){busy=true;await setPair(await backend.joinPair(document.querySelector("#join-code").value.trim(),state.me));render()}
 else if(f.id==="live-composer"){const t=document.querySelector("#live-input").value.trim();if(!t)return;busy=true;const m={id:crypto.randomUUID(),sender:"me",original:t,translated:translate(t,state.spouse.style,state.intensity,0,state.spouse.traits),at:Date.now()};await backend.send(livePair.id,m);if(!liveRows.some(x=>x.id===m.id))liveRows.push(m);render();announce("Message accepted by the hosted database.")}
 }catch(err){announce(err.message||"Unable to complete request.")}finally{busy=false;if(f.id==="live-composer"&&document.querySelector("#live-composer button"))document.querySelector("#live-composer button").disabled=false}});
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();installPrompt=e});
render();
if("serviceWorker" in navigator){let reloading=false;const hadController=!!navigator.serviceWorker.controller;navigator.serviceWorker.addEventListener("controllerchange",()=>{if(hadController&&!reloading){reloading=true;location.reload()}});navigator.serviceWorker.register("./sw.js",{updateViaCache:"none"}).then(r=>r.update()).catch(()=>{});}
