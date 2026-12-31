const $=s=>document.querySelector(s), main=$('main'), modal=$('dialog')
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const paths={
 logo:'M3 11L12 3l9 8v10H3z',
 eye:'M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 5v2',
 calendar:'M3 6h18v15H3zM7 3v6m10-6v6M3 11h18m-13 5h2',
 family:'M2 21q0-11 14-6 3 2 3 6M13 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M17 5q6 4 0 7m2 3q3 1 3 5',
 sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
 arrow:'M4 12h16m-6-6 6 6-6 6'
}
const icon=k=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[k]}"/></svg>`
const brand=`<div class="brand"><span>${icon('logo')}<i>♥</i></span>우리하루</div>`
const today=()=>new Date(Date.now()+32400000).toISOString().slice(0,10)
let day=today(),tab=0,members=[],events=[],active=false,serial=0,timer
function warn(e){
 const box=modal.open?modal.querySelector('output'):$('#toast')
 box.hidden=false;box.textContent=e.message
 clearTimeout(timer);timer=setTimeout(()=>box.hidden=true,4500)
}
async function api(path,data){
 const r=await fetch('/api/'+path,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})
 const json=await r.json()
 if(r.status===401) gate(false)
 if(!r.ok)throw Error(json.error)
 return json
}
function password(label,name,hint,login=false){
 return `<label>${label}</label><div class="pass">${icon('lock')}<input aria-label="${label}" name="${name}" autocomplete="${login?'current':'new'}-password" type="password" placeholder="${hint}" required minlength="8" maxlength="256"><button type="button" data-act="eye" aria-label="암호 표시">${icon('eye')}</button></div>`
}
const confirmPass=()=>password('암호 확인','confirm','한 번 더 입력해 주세요')
function gate(setup){
 active=false;serial++;modal.close();modal.innerHTML='';members=[];events=[]
 main.className='gate'
 main.innerHTML=`${brand}<img src="/family.svg" alt=""><section><form data-path="${setup?'setup':'login'}">
 <h1>${setup?'우리 가족 암호를 정해 주세요.':'가족 암호를 입력해 주세요.'}</h1>
 <p>${setup?'가족 모두가 함께 사용할 암호예요.':'우리 가족의 일정을 함께 확인해요.'}</p>
 ${password('가족 암호','password',setup?'8자 이상 입력해 주세요':'암호를 입력해 주세요',!setup)}
 ${setup?confirmPass():''}
 <button class="primary">${setup?'시작하기':'로그인'} ${icon('arrow')}</button></form></section>`
}
async function refresh(){
 if(!active)return
 if(tab===0)day=today()
 const n=++serial
 const result=await api('data?month='+day.slice(0,7))
 if(n!==serial)return
 ;({members,events}=result)
 render()
}
const pad=n=>String(n).padStart(2,'0')
const badge=m=>`<span class="badge" style="--c:${m.color}">${esc(m.name)}</span>`
const btn=(act,text,id='')=>`<button type="button" data-act="${act}" data-id="${id}">${text}</button>`
function calendar(){
 const month=day.slice(0,7),first=new Date(month+'-01')
 let cells='일월화수목금토'.split('').map(s=>`<small>${s}</small>`).join('')+'<b></b>'.repeat(first.getUTCDay())
 for(let i=1;i<=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate();i++){
  const date=month+'-'+pad(i)
  const dots=members.filter(m=>events.some(e=>e.day===date&&e.member===m.id)).map(m=>`<i title="${esc(m.name)}" style="background:${m.color}"></i>`).join('')
  cells+=`<button class="${date===day?'selected':date===today()?'now':''}" data-act="date" data-id="${date}">${i}<div>${dots}</div></button>`
 }
 return `<section class="month"><header>${btn('month','‹',-1)}${month.slice(0,4)}년 ${+month.slice(5)}월${btn('month','›',1)}</header><div class="grid">${cells}</div>${members.map(badge).join('')}</section>`
}
const pictures=[
 [/생일|생신|birthday/i,'🎂'],[/여행|휴가|출장|trip/i,'🧳'],[/병원|진료|치과|검진|접종/,'🩺'],
 [/축구/,'⚽'],[/야구/,'⚾'],[/수영/,'🏊'],[/운동|헬스|러닝/,'👟'],[/영화/,'🍿'],
 [/학교|수업|학원|공부|시험/,'📚'],[/커피|카페/,'☕'],[/식사|저녁|아침|점심|외식|회식/,'🍽️'],
 [/캠핑/,'⛺'],[/산책|공원/,'🌳'],[/쇼핑|장보기/,'🛒'],[/회의|미팅/,'💼'],[/기념일|결혼/,'💐'],[/파티|잔치/,'🎉']
]
function eventCard(e){
 const owner=members.find(m=>m.id===e.member)
 const picture=pictures.find(([pattern])=>pattern.test(e.title))?.[1]||'📅'
 const checked=new Set(e.confirmed)
 const complete=members.length>0 && members.every(m=>checked.has(m.id))
 const labels=members.map(m=>checked.has(m.id)?
   `<span>${badge(m)}✓</span>`:`<span class="pending" title="미확인">${badge(m)}</span>`).join('')
 return `<section class="appointment" style="--owner:${owner.color}">
 <button class="event" data-act="event" data-id="${e.id}"><span class="details"><time>${e.time}</time>${badge(owner)}</span>${e.timeChanged&&!complete?'<span class="time-change">시간이 바뀌었어요.</span>':''}<strong><span aria-hidden="true">${picture}</span> ${complete?'<span class="star" role="img" aria-label="가족 모두 확인">★</span> ':''}${esc(e.title)}</strong>${esc(e.memo)}</button>
 <div class="checks"><div>${labels}</div>
 <button data-act="confirm" data-id="${e.id}" ${complete?'disabled':''}>${complete?'모두 확인했어요':'확인했어요'}</button></div></section>`
}
function chooseMember(id){
 const event=events.find(e=>e.id===id)
 modal.innerHTML=`<form data-path="confirm" data-id="${id}">
 <header>본인 이름을 골라 주세요${btn('close','✕')}</header>
 <p>${esc(event.title)}</p>
 ${members.map(m=>`<button name="member" value="${m.id}" ${event.confirmed.includes(m.id)?'disabled':''}>${badge(m)}${event.confirmed.includes(m.id)?'확인 완료':'확인하기'}</button>`).join('')}
 <output></output></form>`
 modal.showModal()
}
function render(){
 main.className='app'
 const date=new Date(day)
 const list=events.filter(e=>e.day===day)
 main.innerHTML=`<header>${brand}<small>한국 시간</small></header>${tab===2?
 `<h1>우리 가족</h1>${members.map(m=>btn('member',badge(m)+'수정',m.id)).join('')}<button class="primary" data-act="member">＋ 가족 추가</button><hr>${btn('change','암호 변경')}${btn('logout','로그아웃')}`:
 `${tab?calendar():''}<h1>${tab?'':'오늘 · '}${date.getUTCMonth()+1}월 ${date.getUTCDate()}일 ${'일월화수목금토'[date.getUTCDay()]}요일</h1>
 ${list.map(eventCard).join('')||'<section class="empty"><img src="/home.svg" alt="">'+(members.length?'예정된 약속이 없어요.':'먼저 가족의 이름과 색을 정해 주세요.')+'</section>'}
 ${members.length?'':'<button class="primary" data-act="member">＋ 가족 추가</button>'}`}
 <nav>${['오늘','달력','가족'].map((v,i)=>`<button class="${tab===i?'on':''}" data-act="tab" data-id="${i}">${icon(['sun','calendar','family'][i])}${v}</button>`).join('')}
 <button class="add" data-act="${members.length?'event':'member'}" aria-label="${members.length?'일정 추가':'가족 추가'}"><svg viewBox="0 0 24 24"><path d="M12 4v16M4 12h16"/></svg></button>
 <button data-act="change">${icon('lock')}암호 변경</button></nav>`
}
function edit(type,id){
 const member=type==='member', change=type==='change'
 const item=(member?members:events).find(x=>x.id===id)||{}
 const color=['#ee7346','#439871','#6284dc','#a56ccc','#e3a527','#de5682'].find(c=>!members.some(m=>m.color===c))
 modal.innerHTML=`<form data-path="${type}" data-id="${id}"><header>${change?'암호 변경':(member?'가족':'일정')+(id?' 수정':' 추가')}${btn('close','✕')}</header>
 ${change?password('새 암호','password','8자 이상 입력해 주세요')+confirmPass():member?
 `<label>이름<input name="name" required maxlength="16" value="${esc(item.name)}"></label><label>이름표 색<input type="color" name="color" value="${item.color||color||'#579898'}"></label>`:
 `<label>일정 이름<input required name="title" maxlength="100" value="${esc(item.title)}"></label><label>가족<select name="member">${members.map(m=>`<option value="${m.id}" ${item.member===m.id?'selected':''}>${esc(m.name)}</option>`).join('')}</select></label>
 <label>날짜<input type="date" required name="day" value="${item.day||day}"></label><label>시간 (한국 기준)<input type="time" required name="time" value="${item.time||'09:00'}"></label><label>메모<input name="memo" maxlength="500" value="${esc(item.memo)}"></label>`}
 <output></output><button class="primary">저장</button>${id?btn(member?'remove':'delete','삭제',id):''}</form>`
 modal.showModal()
}
document.onclick=async ev=>{
 const button=ev.target.closest('[data-act]')
 if(!button)return
 const {act,id}=button.dataset
 try{
 if(act==='eye'){
 const input=button.previousElementSibling
 input.type=input.type==='password'?'text':'password'
 button.setAttribute('aria-label',input.type==='text'?'암호 숨기기':'암호 표시')
 return
 }
 if(act==='confirm')return chooseMember(+id)
 if(act==='close')return modal.close()
 if(act==='logout'){await api('logout',{});return gate(false)}
 if(act==='tab'){tab=+id;if(!tab)day=today()}
 else if(act==='month'){
 const d=new Date(day);d.setUTCMonth(d.getUTCMonth()+Number(id),1);day=d.toISOString().slice(0,10)
 }else if(act==='date')day=id
 else if(['delete','remove'].includes(act)){
 if(!confirm('삭제할까요?'))return
 await api(act,{id:+id});modal.close()
 }else return edit(act,+id)
 await refresh()
 }catch(e){warn(e)}
}
document.onsubmit=async ev=>{
 ev.preventDefault()
 const form=ev.target, data=Object.fromEntries(new FormData(form)),{path,id}=form.dataset
 if(path==='confirm')data.member=ev.submitter.value
 const button=ev.submitter || form.querySelector('.primary')
 button.disabled=true
 try{
 if(data.confirm!==undefined&&data.confirm!==data.password)throw Error('암호가 서로 달라요.')
 delete data.confirm
 if(+id)data.id=+id
 if(data.member)data.member=+data.member
 await api(path,data)
 modal.close();modal.innerHTML=''
 if(!active){active=true;tab=0;day=today()}
 if(data.day&&data.day!==today()){tab=1;day=data.day}
 else if(data.day)day=data.day
 await refresh()
 if(path==='change')warn(Error('암호를 변경하고 다른 기기에서 로그아웃했어요.'))
 }catch(e){warn(e)}finally{button.disabled=false}
}
async function start(){
 try{
 const state=await api('status')
 if(!state.logged)return gate(state.setup)
 active=true;await refresh()
 }catch(e){warn(e);main.innerHTML='<button data-act="retry">다시 시도</button>';main.firstChild.onclick=e=>{e.stopPropagation();start()}}
}
const sync=()=>{if(!document.hidden&&active)refresh().catch(warn)}
setInterval(sync,30000)
document.addEventListener('visibilitychange',sync)
start()
