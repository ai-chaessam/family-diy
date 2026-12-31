const schema = [
  'CREATE TABLE IF NOT EXISTS family(id INTEGER PRIMARY KEY CHECK(id=1), salt TEXT, secret TEXT, failures INTEGER DEFAULT 0, locked INTEGER DEFAULT 0)',
  'CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, expires INTEGER)',
  'CREATE TABLE IF NOT EXISTS members(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE, color TEXT UNIQUE)',
  'CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT, day TEXT, time TEXT, member INTEGER REFERENCES members(id), memo TEXT)',
  `CREATE TABLE IF NOT EXISTS confirmations(
    event_id INTEGER REFERENCES events(id) ON DELETE CASCADE,
    member_id INTEGER REFERENCES members(id) ON DELETE CASCADE,
    PRIMARY KEY(event_id,member_id))`,
  'CREATE TABLE IF NOT EXISTS rescheduled(event_id INTEGER PRIMARY KEY REFERENCES events(id) ON DELETE CASCADE)',
  `CREATE TRIGGER IF NOT EXISTS reset_confirmations AFTER UPDATE OF day,time ON events
    WHEN OLD.day IS NOT NEW.day OR OLD.time IS NOT NEW.time
    BEGIN
      DELETE FROM confirmations WHERE event_id=NEW.id;
      INSERT OR IGNORE INTO rescheduled(event_id) VALUES(NEW.id);
    END`,
  'CREATE INDEX IF NOT EXISTS by_day ON events(day,time)'
]
let ready
const random = () => crypto.randomUUID().replaceAll('-','')
const encode = s => new TextEncoder().encode(s)
const hex = buf => Array.from(new Uint8Array(buf), x=>x.toString(16).padStart(2,'0')).join('')
const digest = async s => hex(await crypto.subtle.digest('SHA-256',encode(s)))
function check(ok,message='입력 내용을 확인해 주세요.',status=400){
  if(!ok) throw Object.assign(new Error(message),{status})
}
async function verifier(password,salt){
  check(typeof password==='string' && [...password].length>=8 && password.length<=256,'암호는 8자 이상 입력해 주세요.')
  const key=await crypto.subtle.importKey('raw',encode(password),'PBKDF2',false,['deriveBits'])
  return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:encode(salt),iterations:30000,hash:'SHA-256'},key,256))
}
async function handle(req,db){
  const url=new URL(req.url), path=url.pathname.slice(5), post=req.method==='POST'
  check(url.pathname.startsWith('/api/') && (post||req.method==='GET'),'잘못된 요청입니다.',404)
  if(post) check(req.headers.get('Origin')===url.origin && req.headers.get('Content-Type')==='application/json','잘못된 요청입니다.',403)
  const b=post?await req.json():{}
  const sql=(s,...args)=>args.length?db.prepare(s).bind(...args):db.prepare(s)
  await (ready??=db.batch(schema.map(s=>sql(s))).catch(e=>{ready=null;throw e}))
  const now=Date.now(), token=await digest(req.headers.get('Cookie')?.match(/(?:^|; *)family=([a-f0-9]{64})(?:;|$)/)?.[1]||'')
  const valid='EXISTS(SELECT 1 FROM sessions WHERE token=? AND expires>?)'
  const cookie=(value,age)=>({'Set-Cookie':`family=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${url.protocol==='https:'?'; Secure':''}`})
  const ok=(data={},headers={})=>Response.json(data,{headers:{...headers,'Cache-Control':'no-store'}})
  if(path==='logout'&&post){
    await sql('DELETE FROM sessions WHERE token=?',token).run()
    return ok({},cookie('',0))
  }
  const family=await sql(`SELECT *, ${valid} AS logged FROM family`,token,now).first()
  if(path==='status') return ok({setup:!family,logged:!!family?.logged})
  const auth=()=>check(family?.logged,'다시 로그인해 주세요.',401)
  if(post&&['setup','login','change'].includes(path)){
    const raw=random()+random(), hash=await digest(raw), age=2592000
    const issue=sql('INSERT INTO sessions SELECT ?,? WHERE changes()=1',hash,now+age*1000)
    const cleanup=sql('DELETE FROM sessions WHERE expires<=?',now)
    if(path==='login'){
      check(family,'먼저 암호를 정해 주세요.')
      const lock='암호를 5번 틀려 10분간 로그인이 잠겼어요.'
      check(family.locked<=now,lock,429)
      const found=await verifier(b.password,family.salt)
      if(!crypto.subtle.timingSafeEqual(encode(found),encode(family.secret))){
        const row=await sql(`UPDATE family SET failures=(failures+1)%5,
          locked=CASE WHEN failures=4 THEN ? ELSE 0 END WHERE secret=? AND locked<=? RETURNING locked`,now+600000,family.secret,now).first()
        check(row && !row.locked,lock,429)
        check(false,'암호가 맞지 않아요.',403)
      }
      const [result]=await db.batch([sql('UPDATE family SET failures=0,locked=0 WHERE secret=? AND locked<=?',family.secret,now),issue,cleanup])
      check(result.meta.changes,'잠시 후 다시 시도해 주세요.',409)
    }else{
      if(path==='change') auth()
      else check(!family,'이미 암호가 설정됐어요. 새로고침해 주세요.',409)
      const salt=random(), secret=await verifier(b.password,salt)
      const update=path==='setup'?sql('INSERT OR IGNORE INTO family(id,salt,secret) VALUES(1,?,?)',salt,secret):
        sql(`UPDATE family SET salt=?,secret=?,failures=0,locked=0 WHERE ${valid}`,salt,secret,token,now)
      const [result]=await db.batch([update,issue,sql('DELETE FROM sessions WHERE token<>? AND EXISTS(SELECT 1 FROM sessions WHERE token=?)',hash,hash)])
      check(result.meta.changes,'상태가 바뀌었어요. 새로고침해 주세요.',409)
    }
    return ok({},cookie(raw,age))
  }
  auth()
  if(!post&&path==='data'){
    const month=url.searchParams.get('month')
    check(/^\d{4}-(0[1-9]|1[012])$/.test(month))
    const [members,events]=await db.batch([
      sql(`SELECT * FROM members WHERE ${valid} ORDER BY id`,token,now),
      sql(`SELECT events.*, EXISTS(SELECT 1 FROM rescheduled WHERE event_id=events.id) AS timeChanged,
        (SELECT json_group_array(member_id) FROM confirmations
        WHERE event_id=events.id) AS confirmed FROM events WHERE day BETWEEN ? AND ? AND ${valid} ORDER BY day,time,id`,month+'-01',month+'-31',token,now)])
    return ok({members:members.results,events:events.results.map(e=>({...e,confirmed:JSON.parse(e.confirmed)}))})
  }
  check(post,'잘못된 요청입니다.',404)
  const field=(v,n,min=1)=>{check(typeof v==='string'&&v.trim().length>=min&&v.length<=n);return v.trim()}
  const id=b.id
  check(id===undefined||Number.isSafeInteger(id))
  let query
  if(path==='confirm'){
    check(id>0 && Number.isSafeInteger(b.member) && b.member>0)
    query=sql(`INSERT INTO confirmations(event_id,member_id)
      SELECT ?,? WHERE ${valid}
      ON CONFLICT(event_id,member_id) DO UPDATE SET member_id=excluded.member_id`,id,b.member,token,now)
  }else if(path==='member'){
    const name=field(b.name,16),color=field(b.color,7)
    check(/^#[0-9a-f]{6}$/.test(color))
    query=id?sql(`UPDATE members SET name=?,color=? WHERE id=? AND ${valid}`,name,color,id,token,now):
      sql(`INSERT INTO members(name,color) SELECT ?,? WHERE ${valid}`,name,color,token,now)
  }else if(path==='event'){
    check(/^\d{4}-\d\d-\d\d$/.test(b.day)&&Number.isFinite(Date.parse(b.day))&&new Date(b.day).toISOString().startsWith(b.day))
    check(typeof b.time==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(b.time)&&Number.isSafeInteger(b.member))
    const values=[field(b.title,100),b.day,b.time,b.member,field(b.memo,500,0)]
    query=id?sql(`UPDATE events SET title=?,day=?,time=?,member=?,memo=? WHERE id=? AND ${valid}`,...values,id,token,now):
      sql(`INSERT INTO events(title,day,time,member,memo) SELECT ?,?,?,?,? WHERE ${valid}`,...values,token,now)
  }else if(path==='delete'||path==='remove'){
    check(!!id)
    query=sql(`DELETE FROM ${path==='delete'?'events':'members'} WHERE id=? AND ${valid}`,id,token,now)
  }else check(false,'지원하지 않는 요청입니다.',404)
  try{
    const result=await query.run()
    check(result.meta.changes,'변경된 내용이 있어요. 새로고침해 주세요.',409)
  }catch(e){
    if(/UNIQUE/.test(e.message))check(false,'이미 사용 중인 이름 또는 색이에요.')
    if(/FOREIGN KEY/.test(e.message))check(false,'가족과 연결된 일정을 확인해 주세요.')
    throw e
  }
  return ok()
}
export default {async fetch(req,env){
  try{return await handle(req,env.DB)}
  catch(e){return Response.json({error:e.status?e.message:'요청을 처리하지 못했어요.'},{status:e.status||500,headers:{'Cache-Control':'no-store'}})}
}}
