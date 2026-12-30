/* 여섯 앱이 함께 쓰는 도구: 그리기, 저장, 가족 얼굴, 올라오는 창, 소리, 색종이 */
const $=id=>document.getElementById(id);
const el=(t,o={},...k)=>{const e=document.createElement(t);const{attrs,style,...r}=o||{};Object.assign(e,r);if(style)e.style.cssText=style;for(const a in attrs||{})e.setAttribute(a,attrs[a]);e.append(...k.flat().filter(x=>x!=null&&x!==false));return e};
const ic=(n,s)=>{const e=document.createElementNS('http://www.w3.org/2000/svg','svg');e.setAttribute('viewBox','0 0 24 24');e.setAttribute('class','i');e.setAttribute('aria-hidden','true');if(s)e.style.cssText=`width:${s}px;height:${s}px`;e.innerHTML=ICONS[n]||'';return e};
const btn=(cls,kids,fn,o={})=>el('button',{type:'button',className:cls,onclick:fn,...o},[].concat(kids));
const josa=(w,x,y)=>{const c=w.charCodeAt(w.length-1)-0xac00;return w+(c>=0&&c<11172?(c%28?x:y):y)};
const store=(key,first)=>{let d=first();try{const v=JSON.parse(localStorage.getItem(key));if(v&&typeof v==='object')d=Object.assign(first(),v)}catch(e){}
  const had=(()=>{try{return localStorage.getItem(key)!==null}catch(e){return false}})();
  return{d,first,has:()=>had,save(){try{localStorage.setItem(key,JSON.stringify(d))}catch(e){toast('이 기기에는 저장할 수 없어요. 저장 공간을 확인해 주세요.')}}}};
const peek=key=>{try{return JSON.parse(localStorage.getItem(key))}catch(e){return null}};
const pad=n=>String(n).padStart(2,'0');
const dayKey=(t=new Date())=>`${t.getFullYear()}-${pad(t.getMonth()+1)}-${pad(t.getDate())}`;
const asDay=k=>{const[y,m,d]=k.split('-').map(Number);return new Date(y,m-1,d)};
const dayAdd=(k,n)=>{const t=asDay(k);t.setDate(t.getDate()+n);return dayKey(t)};
const monday=k=>dayAdd(k,-((asDay(k).getDay()+6)%7));
const WD='일월화수목금토',nice=k=>`${+k.slice(5,7)}월 ${+k.slice(8)}일 ${WD[asDay(k).getDay()]}요일`;
const won=n=>Number(n).toLocaleString('ko-KR')+'원';
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches,wait=ms=>new Promise(r=>setTimeout(r,ms));

/* 우리 가족: 여섯 앱이 같은 얼굴과 이름을 써요. 이 기기에만 남아요 */
const FACES={mom:'#ff6b5e',dad:'#3b7bff',girl:'#8b5cf6',boy:'#1fae6b',gma:'#14a89a',gpa:'#c98a1b',baby:'#f0a500',cat:'#f2762e'};
const FNAME={mom:'엄마',dad:'아빠',girl:'첫째',boy:'둘째',gma:'할머니',gpa:'할아버지',baby:'막내',cat:'고양이'};
const FAM=store('family-v1',()=>({n:5,list:[{id:1,name:'엄마',face:'mom'},{id:2,name:'아빠',face:'dad'},{id:3,name:'하늘',face:'girl'},{id:4,name:'바다',face:'boy'}]}));
const fam=()=>FAM.d.list,who=id=>fam().find(p=>p.id===id);
const UI=(document.currentScript.src.replace(/ui\.js.*$/,''));
const face=(p,s=44)=>el('span',{className:'face',style:`--s:${s}px;--c:${p.color||FACES[p.face]||'#8b92a1'}`},FACES[p.face]?el('img',{src:`${UI}face/${p.face}.webp`,alt:''}):null);
const colorOf=p=>p&&(p.color||FACES[p.face])||'#5c6372';
const famRow=(cur,pick,s=54)=>fam().map(p=>btn('fp press',[face(p,s),p.name],()=>pick(p),{style:`--c:${colorOf(p)}`,ariaPressed:String([].concat(cur).includes(p.id))}));

function sheet(title,body,{sub,keep,onclose}={}){const d=el('dialog',{className:'sheet'}),box=el('div',{className:'in'},el('div',{className:'bar'}),btn('x',ic('x'),()=>close(),{ariaLabel:'닫기'}),title?el('h2',{textContent:title,style:'padding-right:48px'}):null,sub?el('p',{className:'mut',textContent:sub}):null);
  const close=()=>{if(!d.open||d.classList.contains('out'))return;d.classList.add('out');setTimeout(()=>{d.close();d.remove();onclose&&onclose()},calm?0:190)};
  d.setAttribute('aria-label',title||'창');d.append(box);const b=typeof body==='function'?body(close,box):body;if(b)box.append(...[].concat(b).filter(Boolean));d.addEventListener('cancel',e=>{e.preventDefault();close()});d.addEventListener('click',e=>{if(e.target===d&&!keep)close()});
  document.body.append(d);d.showModal();if(document.activeElement?.classList.contains('x'))document.activeElement.blur();return{close,box,d}}
function toast(t){document.querySelectorAll('.toast').forEach(x=>x.remove());const e=el('div',{className:'toast',textContent:t});e.setAttribute('role','status');([...document.querySelectorAll('dialog[open]')].pop()||document.body).append(e);setTimeout(()=>e.remove(),2600)}
const ask=(title,sub,yes,fn,no='그만두기')=>sheet(title,close=>el('div',{className:'two',style:'margin-top:22px'},btn('cta gray',no,close),btn('cta',yes,()=>{close();fn()})),{sub});
function familySheet(done){sheet('우리 가족',(close,box)=>{const list=el('div',{style:'margin-top:14px'});const draw=()=>list.replaceChildren(...fam().map(p=>el('div',{className:'row',style:'margin-bottom:10px'},btn('press',face(p,54),()=>{const k=Object.keys(FACES),i=(k.indexOf(p.face)+1)%k.length;p.face=k[i];FAM.save();draw()},{ariaLabel:`${p.name} 얼굴 바꾸기`}),el('input',{className:'sp',value:p.name,maxLength:8,ariaLabel:'이름이나 별명',onchange:e=>{p.name=e.target.value.trim()||p.name;e.target.value=p.name;FAM.save()}}),btn('ib',ic('trash-2'),()=>{if(fam().length<2)return toast('한 명은 남겨 주세요.');FAM.d.list=fam().filter(x=>x!==p);FAM.save();draw()},{ariaLabel:`${p.name} 빼기`}))));draw();
  return[list,btn('cta soft',[ic('user-plus'),'가족 더하기'],()=>{if(fam().length>=8)return toast('여덟 명까지 함께할 수 있어요.');const f=Object.keys(FACES).find(k=>!fam().some(p=>p.face===k))||'cat';fam().push({id:FAM.d.n++,name:FNAME[f],face:f});FAM.save();draw()}),el('div',{style:'height:10px'}),btn('cta','저장하기',close)]},{sub:'얼굴을 누르면 다른 얼굴로 바뀌어요.',onclose:done})}

/* 소리: 나무 실로폰 같은 소리를 그 자리에서 만들어요 */
const Snd={ac:null,on:peek('snd')!==false,wake(){if(!this.ac){const A=window.AudioContext||window.webkitAudioContext;if(!A)return;this.ac=new A();const c=this.ac.createDynamicsCompressor();this.out=this.ac.createGain();this.out.gain.value=.55;this.out.connect(c).connect(this.ac.destination)}if(this.ac.state!=='running')this.ac.resume()},
  note(f,at=0,v=.5,len=.5){if(!this.ac||!this.on)return;const t=this.ac.currentTime+at;[[1,1,len],[3.93,.22,len*.35],[9.2,.06,len*.15]].forEach(([k,a,l])=>{const o=this.ac.createOscillator(),g=this.ac.createGain();o.frequency.value=f*k;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v*a,t+.004);g.gain.exponentialRampToValueAtTime(.0001,t+l);o.connect(g).connect(this.out);o.start(t);o.stop(t+l+.02)})},
  hiss(at=0,len=.16,f=2400,v=.25){if(!this.ac||!this.on)return;const t=this.ac.currentTime+at,n=this.ac.sampleRate*len|0,b=this.ac.createBuffer(1,n,this.ac.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*(1-i/n);const s=this.ac.createBufferSource(),q=this.ac.createBiquadFilter(),g=this.ac.createGain();q.type='bandpass';q.frequency.setValueAtTime(f*.6,t);q.frequency.linearRampToValueAtTime(f*1.6,t+len);g.gain.value=v;s.buffer=b;s.connect(q).connect(g).connect(this.out);s.start(t)},
  tap(){this.note(740,0,.22,.12)},pop(){this.note(523,0,.4,.16);this.note(784,.05,.35,.2)},coin(){this.note(1318,0,.28,.14);this.note(1760,.07,.32,.5)},swish(){this.hiss()},good(){[523,659,784,1047].forEach((f,i)=>this.note(f,i*.08,.42,.6))},win(){[392,523,659,784,1047,1319].forEach((f,i)=>this.note(f,i*.09,.42,.8));[523,659,784].forEach(f=>this.note(f,.62,.3,1.4))},soft(){this.note(392,0,.3,.6);this.note(494,.16,.26,.8)},bell(){this.note(880,0,.4,1);this.note(1109,.18,.36,1.2)}};
addEventListener('pointerdown',()=>Snd.wake(),{passive:true});
const buzz=(n=12)=>{try{navigator.vibrate&&navigator.vibrate(n)}catch(e){}};
const setSound=v=>{Snd.on=v;try{localStorage.setItem('snd',JSON.stringify(v))}catch(e){}};

function confetti(n=130,colors=['#ff6b5e','#ffc53d','#36c98f','#3b7bff','#a06bff','#fff']){if(calm)return;const c=el('canvas',{className:'fx'}),k=Math.min(2,devicePixelRatio||1),w=c.width=innerWidth*k,h=c.height=innerHeight*k,g=c.getContext('2d');([...document.querySelectorAll('dialog[open]')].pop()||document.body).append(c);
  const P=Array.from({length:n},(_,i)=>({x:w*(i%2?1.02:-.02),y:h*(.5+Math.random()*.25),vx:(i%2?-1:1)*(6+Math.random()*13)*k,vy:-(9+Math.random()*15)*k,r:Math.random()*7,s:(5+Math.random()*7)*k,c:colors[i%colors.length],q:Math.random()<.3,w:.1+Math.random()*.2}));let t=0;
  const f=()=>{g.clearRect(0,0,w,h);t++;for(const p of P){p.x+=p.vx;p.y+=p.vy;p.vy+=.42*k;p.vx*=.975;p.vy*=.985;p.r+=p.w;g.save();g.translate(p.x,p.y);g.rotate(p.r);g.globalAlpha=Math.max(0,1-t/170);g.fillStyle=p.c;g.scale(1,Math.cos(p.r*1.7));p.q?(g.beginPath(),g.arc(0,0,p.s*.55,0,7),g.fill()):g.fillRect(-p.s/2,-p.s*.35,p.s,p.s*.7);g.restore()}t<170?requestAnimationFrame(f):c.remove()};f()}
function roll(e,to,fmt=String,ms=700){const from=e._v??to;e._v=to;if(calm||from===to){e.textContent=fmt(to);return}const s=performance.now(),f=n=>{const t=Math.min(1,(n-s)/ms),k=1-(1-t)**4;if(e._v!==to)return;e.textContent=fmt(Math.round(from+(to-from)*k));t<1&&requestAnimationFrame(f)};requestAnimationFrame(f)}
const ring=(v,s,w,c,track='#eceef3',kid)=>{const r=(s-w)/2,L=2*Math.PI*r,d=el('div',{style:`position:relative;width:${s}px;height:${s}px;flex:none;display:grid;place-items:center`});d.innerHTML=`<svg width="${s}" height="${s}" style="position:absolute;inset:0;transform:rotate(-90deg)" aria-hidden="true"><circle cx="${s/2}" cy="${s/2}" r="${r}" fill="none" stroke="${track}" stroke-width="${w}"/>${v>0?`<circle cx="${s/2}" cy="${s/2}" r="${r}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-dasharray="${L}" stroke-dashoffset="${L*(1-Math.min(1,v))}" style="transition:stroke-dashoffset .8s var(--ease)"/>`:''}</svg>`;if(kid)d.append(kid);return d};
const tabs=(list,cur,go)=>el('nav',{className:'tabs',ariaLabel:'화면 고르기'},list.map(([k,i,t])=>k==='+'?btn('plus press',ic(i),t,{ariaLabel:'기록하기'}):btn('press',[ic(i),t],()=>{Snd.tap();go(k)},{attrs:{'aria-current':String(k===cur)}})));
const homeBtn=(cls='ib')=>el('a',{className:cls,href:'../',ariaLabel:'우리 집 첫 화면으로 가기'},ic('house'));
if('serviceWorker'in navigator&&location.protocol==='https:')navigator.serviceWorker.register(UI+'../sw.js',{scope:UI+'../'}).catch(()=>{});

/* 처음 오면 예시 기록으로 둘러볼지, 바로 우리 가족 것으로 시작할지 골라요 */
function starter(st,demo,draw,{title,sub,img,points}){const S=st.d,put=v=>{for(const k in S)delete S[k];Object.assign(S,st.first(),v);st.save()};
  const begin=()=>{put({});familySheet(draw)};
  const bar=()=>S.demo?el('div',{className:'demo'},el('span',{className:'sp',textContent:'예시 기록이에요.'}),btn('',['우리 가족으로 시작하기'],()=>ask('우리 가족 기록으로 시작할까요?','예시 기록은 지워지고 빈 화면에서 시작해요.','시작하기',begin))):null;
  if(!st.has()){put({...demo(),demo:true});setTimeout(()=>sheet('',close=>[el('img',{src:img,alt:'',className:'pop',style:'width:168px;height:168px;object-fit:contain;margin:4px auto 10px'}),el('h2',{textContent:title,style:'text-align:center;font-size:27px'}),el('p',{className:'mut',textContent:sub,style:'text-align:center;margin:4px 0 18px'}),...points.map(([i,t])=>el('div',{className:'row',style:'margin:0 4px 13px;font-weight:650'},el('span',{style:'width:42px;height:42px;border-radius:14px;background:var(--tint);color:var(--main);display:grid;place-items:center;flex:none'},ic(i)),t)),el('div',{style:'height:8px'}),btn('cta','예시로 둘러보기',close),el('div',{style:'height:10px'}),btn('cta soft','우리 가족으로 시작하기',()=>{close();setTimeout(begin,220)})]),350)}
  return bar}
