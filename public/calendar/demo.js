/* 체험판: 가짜 일정이 이 기기 안에서만 움직여요. 다른 사람에게 보이지 않아요 */
window.ROOM||(()=>{const k0=new Date(Date.now()+9*36e5).toISOString().slice(0,10),on=n=>dayAdd(k0,n);
const ev=(id,date,time,title,member,note='',checks=[],changed=0)=>({id,date,time,title,member,note,changed,checks});
const S=store('calendar-demo-v2',()=>({day:k0,n:40,members:[['엄마','mom'],['아빠','dad'],['하늘','girl'],['바다','boy']].map(([name,face],i)=>({id:i+1,name,face,color:FACES[face]})),events:[
 ev(1,k0,'16:30','달나라 소풍 준비물 사기',3,'별사탕과 우주복을 챙겨요.',[1,3]),ev(2,k0,'19:00','다 함께 별 보기',0,'구름이 많아 한 시간 늦췄어요.',[2],1),
 ev(3,on(1),'15:00','공룡 치과',4,'',[1,4]),ev(4,on(2),'10:00','구름 운동회',3,'도시락을 싸요.',[1,2,3]),ev(5,on(2),'18:30','할머니 생일',0,'케이크는 아빠가 찾아와요.',[1,2,3,4]),ev(6,on(4),'17:00','피아노 발표',4,'',[4]),ev(7,on(5),'','온 가족 쉬는 날',0,'아무 약속도 적지 않아요.',[1,2,3,4]),ev(8,on(7),'19:30','영화 보기',2,'',[2]),ev(9,on(9),'11:00','장보기',1),ev(10,on(11),'09:00','학교 상담',1,'',[1]),ev(11,on(13),'14:00','축구 시합',4),
 ev(12,on(-1),'18:00','저녁 외식',0,'',[1,2,3,4]),ev(13,on(-3),'16:00','피아노',3,'',[1,3]),ev(14,on(-4),'','늦잠 자는 날',0,'',[1,2,3,4]),ev(15,on(-6),'10:00','건강 검진',2,'',[1,2]),ev(16,on(-8),'15:00','축구',4,'',[2,4]),ev(17,on(-9),'13:00','캠핑',0,'',[1,2,3,4]),ev(18,on(-12),'17:00','장보기',1,'',[1]),ev(19,on(16),'10:00','기차 여행',0),ev(20,on(18),'16:00','치과',3),ev(21,on(-15),'18:00','생일 파티',3,'',[1,2,3,4]),ev(22,on(21),'15:00','피아노',4),ev(23,on(-18),'10:00','학교',4,'',[4])]}));
if(S.d.day!==k0){localStorage.removeItem('calendar-demo-v2');location.reload()}
window.demoApi=async(path,method='GET',b)=>{const d=S.d,m=/^events\/(\d+)(\/check)?$/.exec(path),e=m&&d.events.find(x=>x.id===+m[1]),mm=/^members\/(\d+)$/.exec(path);let r={ok:true};
 if(path.startsWith('calendar'))r={members:d.members,events:d.events.slice().sort((a,c)=>(a.date+(a.time||'99')).localeCompare(c.date+(c.time||'99')))};
 else if(mm)Object.assign(d.members.find(x=>x.id===+mm[1]),{name:b.name.slice(0,6),face:b.face});
 else if(path==='members'){if(d.members.length>=8)throw new Error('가족은 여덟 명까지 적을 수 있어요.');r={id:++d.n,name:b.name.slice(0,6),face:b.face,color:Object.values(FACES)[d.members.length]};d.members.push(r)}
 else if(path==='events')d.events.push({id:++d.n,...b,changed:0,checks:[]});
 else if(m&&m[2])e.checks=b.on?[...e.checks,b.member]:e.checks.filter(x=>x!==b.member);
 else if(m&&method==='DELETE')d.events.splice(d.events.indexOf(e),1);
 else if(m){if(e.date!==b.date||e.time!==b.time){e.changed=1;e.checks=[]}Object.assign(e,b)}
 S.save();return JSON.parse(JSON.stringify(r))};if(!localStorage.getItem('family-me'))localStorage.setItem('family-me','1')})();
