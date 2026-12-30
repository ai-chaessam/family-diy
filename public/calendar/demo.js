/* 체험판: 가짜 일정이 이 기기 안에서만 움직여요. 다른 사람에게 보이지 않아요 */
(()=>{const k0=new Date(Date.now()+9*36e5).toISOString().slice(0,10),on=n=>dayAdd(k0,n);
const S=store('calendar-demo-v1',()=>({day:k0,n:9,members:['엄마','아빠','하늘','바다'].map((name,i)=>({id:i+1,name,color:COLORS[i]})),events:[
 {id:1,date:k0,time:'16:30',title:'달나라 소풍 준비물 사기',member:3,note:'별사탕과 우주복을 챙겨요.',changed:0,checks:[1,3]},{id:2,date:k0,time:'19:00',title:'다 함께 별 보기',member:0,note:'구름이 많아 한 시간 늦췄어요.',changed:1,checks:[2]},
 {id:3,date:on(2),time:'15:00',title:'공룡 치과 가기',member:4,note:'',changed:0,checks:[1,2,3,4]},{id:4,date:on(-3),time:'',title:'아무 약속도 없는 날',member:0,note:'푹 쉬어요.',changed:0,checks:[1,2,3,4]},{id:5,date:on(5),time:'10:00',title:'구름 운동회',member:3,note:'',changed:0,checks:[]},{id:6,date:on(-6),time:'18:00',title:'할머니께 전화하기',member:1,note:'',changed:0,checks:[1,2]}]}));
if(S.d.day!==k0){localStorage.removeItem('calendar-demo-v1');location.reload()}
window.demoApi=async(path,method='GET',b)=>{const d=S.d,m=/^events\/(\d+)(\/check)?$/.exec(path),e=m&&d.events.find(x=>x.id===+m[1]);let r={ok:true};
 if(path.startsWith('calendar'))r={members:d.members,events:d.events.slice().sort((a,c)=>(a.date+(a.time||'99')).localeCompare(c.date+(c.time||'99')))};
 else if(path==='members'){if(d.members.length>=8)throw new Error('가족은 여덟 명까지 적을 수 있어요.');d.members.push({id:++d.n,name:b.name.slice(0,6),color:COLORS[d.members.length]})}
 else if(path==='events')d.events.push({id:++d.n,...b,changed:0,checks:[]});
 else if(m&&m[2])e.checks=b.on?[...e.checks,b.member]:e.checks.filter(x=>x!==b.member);
 else if(m&&method==='DELETE')d.events.splice(d.events.indexOf(e),1);
 else if(m){if(e.date!==b.date||e.time!==b.time){e.changed=1;e.checks=[]}Object.assign(e,b)}
 S.save();return JSON.parse(JSON.stringify(r))};
document.addEventListener('DOMContentLoaded',()=>{document.getElementById('out').hidden=document.getElementById('chg').hidden=true;document.querySelector('.top').after(el('div',{className:'note',textContent:'가짜 일정이 담긴 체험판이에요. 적은 내용은 이 기기에만 남아요.'}))})})();
