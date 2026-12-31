/* 우리 가족 방: 방 이름과 암호로 만들고 들어와요. 이 기기에는 초대 글자만 적어 두고, 암호는 적어 두지 않아요 */
const RK='calendar-room',invited=new URLSearchParams(location.search).get('r'),roomLink=c=>`${location.origin}/calendar/?r=${c}`;
const leaveRoom=()=>{localStorage.removeItem(RK);localStorage.removeItem('room-me');location.href=location.pathname};
async function roomPost(path,body){let r;try{r=await fetch('/api/room/'+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)})}catch(e){throw new Error('인터넷 연결을 확인해 주세요.')}const j=await r.json().catch(()=>({message:'잠시 뒤에 다시 해 주세요.'}));if(!r.ok)throw new Error(j.message);return j}
/* kind: make 만들기, login 이름으로 들어가기, code 초대받아 들어가기 */
function roomForm(kind,code){const make=kind==='make',pw=(l,a)=>el('input',{type:'password',className:'t',ariaLabel:l,autocomplete:a,maxLength:100}),
  n=el('input',{className:'t',ariaLabel:'방 이름',maxLength:20,placeholder:'예) 하늘이네 별밤',autocomplete:'off'}),a=pw('방 암호',make?'new-password':'current-password'),b=pw('암호 한 번 더 적기','new-password'),ok=el('input',{type:'checkbox'}),err=el('p',{className:'err'});err.setAttribute('role','alert');
  const go=el('button',{className:'cta'},ic(make?'users':'lock'),make?'방 만들기':'들어가기');
  return el('form',{onsubmit:async e=>{e.preventDefault();err.textContent='';
    if(kind!=='code'&&n.value.replace(/\s/g,'').length<2)return err.textContent='방 이름을 두 글자 이상으로 적어 주세요.';
    if(make&&[...a.value.trim()].length<8)return err.textContent='암호는 여덟 글자 이상으로 정해 주세요.';
    if(make&&a.value!==b.value)return err.textContent='두 칸의 암호가 서로 달라요. 다시 적어 주세요.';
    if(make&&!ok.checked)return err.textContent='보호자가 확인하고 표시해 주세요.';
    go.disabled=true;try{const r=await roomPost(make?'make':'login',make?{name:n.value,password:a.value,adult:true}:kind==='code'?{code,password:a.value}:{name:n.value,password:a.value});
      if(localStorage.getItem(RK)!==r.code)localStorage.removeItem('room-me');localStorage.setItem(RK,r.code);location.href=location.pathname}catch(x){err.textContent=x.message;go.disabled=false}}},
   kind==='code'?null:el('label',{className:'f'},'방 이름'),kind==='code'?null:n,el('label',{className:'f'},make?'암호 (여덟 글자 이상)':'암호'),a,make?el('label',{className:'f'},'암호 한 번 더 적기'):null,make?b:null,
   make?el('label',{className:'agr'},ok,el('span',{},'보호자가 만들고 있어요. 진짜 이름 대신 별명을 적을게요. ',el('a',{href:'/privacy.html',target:'_blank',textContent:'저장하는 정보 보기'}))):null,err,go)}
const roomSheet=k=>sheet(k==='make'?'우리 가족 방 만들기':'우리 가족 방에 들어가기',()=>roomForm(k),{sub:k==='make'?'방 이름과 암호를 아는 가족만 들어올 수 있어요.':'가족이 정한 방 이름과 암호를 적어 주세요.'});
window.ROOM=invited||localStorage.getItem(RK)?(()=>{let now=null;const code=()=>now?now.code:localStorage.getItem(RK);
  const tools=()=>homeTools({title:'우리 가족 캘린더',text:'우리 가족 캘린더에 초대할게요. 암호는 얼굴을 보며 알려 줄게요!',label:'가족 초대하기',url:roomLink(code())});
  return{tools,seen(d){now=d;localStorage.setItem(RK,d.code);if(location.search)history.replaceState(null,'',location.pathname)},
   gate(){const c=invited||localStorage.getItem(RK),ln=(t,f)=>btn('ln',t,f);$('app').hidden=true;if(!$('gate').hidden)return;$('gate').hidden=false;
    $('gate').replaceChildren(el('div',{className:'crew'},['girl','mom','dad','boy'].map(k=>el('img',{src:UI+`face/${k}.webp`,alt:''}))),el('h1',{textContent:invited?'가족 방에 초대받았어요':'우리 가족 방'}),el('p',{className:'s',textContent:'가족이 정한 암호를 적고 들어와 주세요.'}),el('div',{className:'card',style:'padding:20px'},roomForm('code',c)),
     ln('방 이름으로 들어가기',()=>roomSheet('login')),ln('새 방 만들기',()=>roomSheet('make')),ln('구경하는 달력 보기',leaveRoom),foot())},
   card:()=>el('div',{className:'card'},el('div',{className:'row'},el('span',{className:'ib',style:'background:var(--tint);box-shadow:none;color:#d0321d'},ic('house')),el('div',{className:'sp'},el('div',{className:'mut small bold',textContent:'우리 가족 방'}),el('b',{style:'font-size:19px',textContent:now.room}))),el('div',{style:'height:14px'}),tools()),
   remove:()=>sheet('우리 방을 지울까요?',()=>{const a=el('input',{type:'password',autocomplete:'current-password',ariaLabel:'지금 쓰는 암호'}),err=el('p',{className:'err'});return el('form',{onsubmit:async e=>{e.preventDefault();try{await roomPost('remove',{password:a.value});leaveRoom()}catch(x){err.textContent=x.message}}},el('label',{className:'f'},'지금 쓰는 암호'),a,err,el('button',{className:'cta'},ic('trash-2'),'모두 지우기'))},{sub:'가족 이름과 약속이 모두 지워지고 되돌릴 수 없어요.'})}})():null;
