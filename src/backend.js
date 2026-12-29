// The studio and demo never initialize this optional hosted connection.
let clientPromise;
async function config(){
 try {
   const {CONFIG}=await import("../config.js");
   return CONFIG;
 } catch {return null}
}
export function validateConfig(c){
 if(!c?.supabaseUrl||!c?.supabaseKey)return null;
 const url=new URL(c.supabaseUrl);
 if(url.protocol!=="https:"||!(/^[a-z0-9-]+\.supabase\.co$/.test(url.hostname))||url.pathname!=="/"||url.search||url.hash||url.username||url.password)throw Error("Use your HTTPS Supabase project URL.");
 const key=c.supabaseKey.trim();
 if(!key.startsWith("sb_publishable_")){
   try{const payload=JSON.parse(atob(key.split(".")[1].replace(/-/g,"+").replace(/_/g,"/")));if(payload.role!=="anon")throw Error()}catch{throw Error("Only a browser-safe publishable or legacy anon key is allowed. Never use a secret or service-role key.")}
 }
 return {url:url.origin,key};
}
async function client(){
 if(!clientPromise) clientPromise=(async()=>{
   const c=validateConfig(await config());if(!c)return null;
   const {createClient}=await import("https://esm.sh/@supabase/supabase-js@2.49.4");
   return createClient(c.url,c.key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
 })().catch(e=>{clientPromise=null;throw e});
 return clientPromise;
}
const unwrap=({data,error})=>{if(error)throw Error(error.message);return data};
const profileArgs=p=>({p_name:p.name,p_style:p.style,p_traits:p.traits,p_intensity:p.intensity});
export function makeBackend(getClient=client){
 const required=async()=>{const s=await getClient();if(!s)throw Error("Connected messaging is not configured.");return s};
 const rpc=async(name,args={})=>unwrap(await (await required()).rpc(name,args));
 return {
  async mode(){return await getClient()?"realtime":"unconfigured"},
  async session(){return unwrap(await (await required()).auth.getSession()).session},
  async signIn(email,password){const s=await required();return unwrap(await s.auth.signInWithPassword({email,password}))},
  async magicLink(email){const s=await required();return unwrap(await s.auth.signInWithOtp({email,options:{shouldCreateUser:false,emailRedirectTo:location.origin+location.pathname}}))},
  async signOut(){return unwrap(await (await required()).auth.signOut({scope:"local"}))},
  async onAuthChange(callback){const s=await required();const {data}=s.auth.onAuthStateChange((event,session)=>setTimeout(()=>callback(event,session),0));return ()=>data.subscription.unsubscribe()},
  pair:()=>rpc("spouse_pair_v6"),
  createPair:p=>rpc("spouse_create_v6",profileArgs(p)),
  joinPair:(code,p)=>rpc("spouse_join_v6",{p_code:code,...profileArgs(p)}),
  renewInvite:()=>rpc("spouse_invite_v6"),
  cancelInvite:()=>rpc("spouse_cancel_v6"),
  updateProfile:p=>rpc("spouse_profile_v6",profileArgs(p)),
  async messages(coupleId){
   return unwrap(await (await required()).from("messages").select("id,couple_id,sender_id,original_text,translated_text,created_at").eq("couple_id",coupleId).order("created_at",{ascending:false}).order("id",{ascending:false}).limit(100)).reverse();
  },
  send:(pairId,m)=>rpc("spouse_send_v6",{p_id:m.id,p_couple:pairId,p_original:m.original,p_translated:m.translated,p_version:m.version}),
  async subscribe(pairId,onChange,onStatus){
   const s=await required();
   const channel=s.channel("spouse-"+pairId+"-"+crypto.randomUUID())
     .on("postgres_changes",{event:"INSERT",schema:"public",table:"messages",filter:"couple_id=eq."+pairId},onChange)
     .on("postgres_changes",{event:"*",schema:"public",table:"couple_members",filter:"couple_id=eq."+pairId},onChange)
     .on("postgres_changes",{event:"UPDATE",schema:"public",table:"couples",filter:"id=eq."+pairId},onChange)
     .subscribe(onStatus);
   return ()=>s.removeChannel(channel);
  }
 };
}
export const backend=makeBackend();
