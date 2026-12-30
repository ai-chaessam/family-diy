/* 여섯 앱이 함께 쓰는 작은 도구 */
const $=id=>document.getElementById(id);
const el=(t,o={},...k)=>{const e=document.createElement(t);const{attrs,style,...r}=o;Object.assign(e,r);if(style)e.style.cssText=style;for(const a in attrs||{})e.setAttribute(a,attrs[a]);e.append(...k.filter(x=>x!=null));return e};
const josa=(w,x,y)=>{const c=w.charCodeAt(w.length-1)-0xac00;return w+(c>=0&&c<11172?(c%28?x:y):y)};
const COLORS=['#c2491d','#2563a8','#7b3fa0','#2f7d4f','#a8650a','#b0305f','#0f7480','#5b5b5b'];
const store=(key,first)=>{let d=first();try{const v=JSON.parse(localStorage.getItem(key));if(v&&typeof v==='object')d=Object.assign(first(),v)}catch(e){}
  return{d,save(){try{localStorage.setItem(key,JSON.stringify(d))}catch(e){alert('이 기기에는 저장할 수 없어요. 인터넷 창의 저장 공간을 확인해 주세요.')}},replace(v){for(const k in d)delete d[k];Object.assign(d,first(),v);this.save()}}};
const dayKey=(t=new Date())=>`${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,'0')}-${String(t.getDate()).padStart(2,'0')}`;
const dayAdd=(k,n)=>{const[y,m,d]=k.split('-').map(Number);return dayKey(new Date(y,m-1,d+n))};
const won=n=>Number(n).toLocaleString('ko-KR')+'원';
