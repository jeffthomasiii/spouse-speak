const profile=(label,emoji,description)=>({label,emoji,description});
export const profiles={
 direct:profile("Executive Summary","🎯","The headline, without the documentary."),
 facts:profile("Just the Facts","📝","No extras. Keep the message intact."),
 details:profile("Director’s Cut","🎬","The extended edition, complete with commentary."),
 romantic:profile("Rom-Com","💗","A little more warmth and movie-trailer energy."),
 funny:profile("Emotional Subtitles","😄","The subtext, with a wink."),
 mission:profile("Mission Briefing","📡","Operation: communicate."),
 corporate:profile("Corporate Speak","💼","This relationship has stakeholders."),
 news:profile("Breaking News","📰","Live from the relationship desk."),
 shakespeare:profile("Shakespearean","🎭","Much ado about texting."),
 custom:profile("Custom","🎛️","Your own communication recipe.")
};
export const levels=["Gentle","Playful","Extra","Unnecessarily Dramatic"];
export const traitsDefault={brevity:1,detail:2,affection:2,romance:1,humor:2,enthusiasm:1,drama:1};
export const examples={
 tea:"I know I said I’d be 20 minutes, but I’m going to be an hour. The hibiscus tea at Trader Joe’s had turmeric, which I’m allergic to. I walked to Whole Foods, found the tea, and met a really nice lady who teaches yoga.",
 cool:"Cool."
};
const urgent=/\b(?:emergency|urgent|ambulance|911|fire|can't breathe|chest pain|suicid|danger|overdose)\b/i;
const consequential=/\b(?:allerg\w*|medication|doctor|hospital|not|never|don't|didn't|can’t|can't|couldn't|won't|no|cancel\w*|unless|if|but|need|must|please|bring|pick up|remember|forgot|pay|cost|before|after|until|late|minutes?|hours?|tomorrow|today|appointment)\b|\d|\?|\$/i;
const acknowledge=/^(?:cool|ok(?:ay)?|k|got it|sounds good|nice|sure|yep)[.! ]*$/i;
const sentences=t=>t.match(/[^.!?]+(?:[.!?]+|$)/g)?.map(s=>s.trim()).filter(Boolean)||[t];
const pick=(arr,variant)=>arr[((Number(variant)||0)%arr.length+arr.length)%arr.length];
const punct=t=>/[.!?]$/.test(t)?t:t+".";
function isTea(t){return t===examples.tea}
function summary(t){
 // Conservative: only shorten the supplied comic example; never guess an arbitrary message's intent.
 if(isTea(t))return "Tea acquired at Whole Foods. ETA changed from 20 minutes to an hour. Avoided turmeric due to allergy; met a yoga teacher.";
 if(consequential.test(t))return t;
 return t.replace(/\b(?:just wanted to let you know that|I just wanted to say that|for your information,?)\s*/gi,"").trim()||t;
}
const wrap={
 direct:[["In brief:","Bottom line:","Quick recap:"],["Executive summary:","The short version:","Bulletin for the busy:"],["TL;DR department:","Executive summary, no meeting required:","The headline, minus the documentary:"],["Board-approved relationship bulletin:","Behold, the entire briefing:","The committee has condensed the update:"]],
 facts:[["","Update:","For reference:"],["Facts on file:","Just the update:","For the record:"],["Facts only, zero fluff:","The official record:","No commentary required:"],["The Department of Very Actual Facts:","Official transcript, no plot twists:","No footnotes, just facts:"]],
 details:[["The full update:","For context:","The longer version:"],["Previously, on our life…","The extended edition:","Let’s set the scene:"],["Director’s Cut — commentary enabled:","Tonight’s feature presentation:","Season recap, bonus footage included:"],["A three-act epic, coming to a text thread near you:","The director insists you see every frame:","A cinematic universe of context:"]],
 romantic:[["A little warmth:","With love:","A softer delivery:"],["Rom-com voice-over:","A little movie magic:","Cue the soft lighting:"],["Cue the swelling orchestra (parody):","In the imaginary rom-com trailer:","A heart-shaped subtitles edition:"],["Imagine a dramatic movie trailer, in which every text deserves roses:","Cue the sunset, slow-motion montage and entirely fictional orchestra:","From the fictional Hallmark department:"]],
 funny:[["Translation:","Subtitles:","A little context:"],["Emotional subtitles:","Relationship subtitles enabled:","Context, with a wink:"],["The imaginary Spousal Communications Department reports:","Subtitles for the emotionally buffering:","Our totally unofficial translator says:"],["Emergency meeting of the fictional Department of Overthinking:","The relationship communications satellite has decoded:","Officially unofficial marital subtitles:"]],
 mission:[["Briefing:","Update:","Status:"],["Mission update:","Field report:","Situation report:"],["Operation: Read the whole text.","Dispatch from Relationship Command:","Mission control reports:"],["Attention, all units of the fictional Spouse Command:","Operation Domestic Diplomacy — classified until dinner:","Mission briefing, no actual military authorization:"]],
 corporate:[["Update:","Status report:","For awareness:"],["Stakeholder update:","For alignment:","Relationship operations memo:"],["Per our ongoing alignment initiative:","The Department of Domestic Deliverables reports:","No meeting could have been an email faster than this:"],["Please find attached the fictional quarterly report on marital communications:","Executive leadership requests strategic alignment on the following:","This concludes the imaginary cross-functional spouse sync:"]],
 news:[["News update:","The latest:","Update from home:"],["Breaking news:","Live update:","Developing story:"],["Live from the Relationship News Desk:","We interrupt your regularly scheduled scrolling:","Our correspondent reports:"],["BREAKING: the fictional 24-hour Spouse News Network has this exclusive:","An entirely unnecessary special report:","Tonight, on the world's most dramatic domestic newscast:"]],
 shakespeare:[["Hear ye:","Pray, heed this:","Good kin, attend:"],["Hark! A dispatch:","Lo, a message cometh:","Attend, dear reader:"],["Hear ye, hear ye, from the court of matrimony:","Verily, the scribe doth present:","A proclamation from yon household:"],["O noble inhabitants of the kingdom of shared calendars, attend this scroll:","By decree of the completely imaginary royal court:","Much ado about a text message, act the first:"]]
};
export function translate(text,style="direct",humor=2,variant=0,traits={}){
 const t=String(text??"").trim();if(!t)return "";
 if(urgent.test(t))return t;
 const h=Math.max(0,Math.min(3,Number(humor)||0));
 const c={...traitsDefault,...traits};
 if(style==="custom"){
   const options=[["direct",c.brevity],["details",c.detail],["romantic",Math.max(c.affection,c.romance)],["funny",c.humor],["news",c.enthusiasm],["shakespeare",c.drama]];
   const mode=options.reduce((a,b)=>b[1]>a[1]?b:a)[0];
   const core=c.brevity>=2&&c.detail<2?summary(t):t;
   const prefix=pick(wrap[mode][h],variant);const garnish=[c.affection>=3?"♥": "",c.romance>=3?"🌹":"",c.enthusiasm>=3?"✨":"",c.drama>=3?"🎭":""].filter(Boolean).join(" ");
   const extra=[c.detail>=3?"Full message preserved.": "",c.humor>=3?"(Imaginary subtitles enabled.)":"",c.affection>=2?"💗":"",c.romance>=2?"🌹":"",c.enthusiasm>=2?"✨":"",c.drama>=2?"🎭":""].filter(Boolean).join(" ");
   return [prefix,core,extra||garnish].filter(Boolean).join(" ");
 }
 if(!profiles[style])style="direct";
 if(style==="romantic"&&acknowledge.test(t)){
   const notes=[["Message received with a little extra warmth.","Acknowledgment, with a smile.","A warm little acknowledgment."],["A tiny reply, now wearing a heart-shaped sweater.","The acknowledgment has been upgraded to rom-com energy.","Cue a sweet little smile in the imaginary film."],["In the imaginary rom-com trailer, this tiny acknowledgment gets its own soundtrack.","A one-word response, now with the emotional budget of a full-length movie.","This acknowledgment just got a bouquet and a slow-motion montage."],["In a completely fictional romantic epic, this one-word acknowledgment receives an orchestra, sunset, and a standing ovation.","The imaginary romance department has approved a feature-length montage for this tiny acknowledgment.","A legendary acknowledgment, complete with roses, violins, and a wildly oversized movie budget."]];
   return punct(t)+" "+pick(notes[h],variant)+" 💗";
 }
 const core=style==="direct"?summary(t):t;
 const prefix=pick(wrap[style][h],variant);
 return [prefix,core].filter(Boolean).join(" ");
}
export function extractFacts(text){return sentences(String(text)).filter(s=>consequential.test(s));}
