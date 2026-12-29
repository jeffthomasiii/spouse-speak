import {translate,profiles,traitsDefault} from "./translator.js?v=0.6.0";
export const normalizeCode=t=>String(t??"").replace(/[\s-]/g,"").toUpperCase();
export const formatCode=t=>String(t??"").match(/.{1,4}/g)?.join("-")||"";
export function normalizeProfile(p={}){
 const clamp=n=>Number.isInteger(Number(n))?Math.min(3,Math.max(0,Number(n))):2;
 return {name:String(p.name||"Me").trim().slice(0,60)||"Me",style:Object.hasOwn(profiles,p.style)?p.style:"direct",
 traits:Object.fromEntries(Object.entries(traitsDefault).map(([k,v])=>[k,clamp(p.traits?.[k]??v)])),intensity:clamp(p.intensity??2)};
}
export function pairMembers(pair,userId){
 if(!pair)return {me:null,spouse:null};
 const me=pair.members?.find(m=>m.user_id===userId)||null;
 if(!me)return {me:null,spouse:null};
 return {me,spouse:pair.members.find(m=>m.user_id!==userId)||null};
}
export function makePreview(pair,userId,original,id){
 const {spouse}=pairMembers(pair,userId),text=String(original??"").trim();
 if(!spouse)throw Error("Your spouse has not joined yet.");
 if(!text||text.length>4000)throw Error("Enter a message of 1–4000 characters.");
 const p=normalizeProfile(spouse);
 return {id,original:text,translated:translate(text,p.style,p.intensity,0,p.traits),version:spouse.version,recipient:p.name,style:p.style};
}
export function mapMessage(row,userId){
 return {id:row.id,sender:row.sender_id===userId?"me":"spouse",original:row.original_text,translated:row.translated_text,at:row.created_at};
}
export function mergeMessages(oldRows,newRows){
 const rows=new Map(oldRows.map(m=>[m.id,m]));
 for(const m of newRows)rows.set(m.id,m);
 return [...rows.values()].sort((a,b)=>String(a.at).localeCompare(String(b.at))||a.id.localeCompare(b.id)).slice(-100);
}
