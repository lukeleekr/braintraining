import {cards,objects} from './deck.js';

const key='mind-arcade-v1';
const intervals=[1,3,7,14,30];
const main=document.querySelector('main');
const defaults=()=>({custom:[],schedule:{},memory:null,creative:null,history:[]});
function read(){
  try {return {...defaults(),...JSON.parse(localStorage.getItem(key)||'{}')};}
  catch {document.querySelector('#storage-warning').hidden=false;return defaults();}
}
let state=read();
function save(){
  try {localStorage.setItem(key,JSON.stringify(state));}
  catch {document.querySelector('#storage-warning').hidden=false;}
}
window.addEventListener('storage',e=>{if(e.key===key){state=read();draw();}});
const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=s=>s.normalize('NFKC').toLocaleLowerCase().replace(/\s+/g,'').trim();
function day(offset=0){
  const d=new Date();d.setDate(d.getDate()+offset);
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}
function shuffle(items){
  const arr=[...items];
  for(let i=arr.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[arr[i],arr[j]]=[arr[j],arr[i]];}
  return arr;
}
const all=()=>[...state.custom,...cards];
const card=id=>all().find(c=>c.id===id);
const reviewCards=()=>all().filter(c=>state.schedule[c.id]?.due<=day()).sort((a,b)=>state.schedule[a.id].due.localeCompare(state.schedule[b.id].due));
const newCards=()=>all().filter(c=>!state.schedule[c.id]);
const nextDue=()=>Object.values(state.schedule).map(s=>s.due).sort()[0];
const at=()=>location.hash.slice(1)||'home';
function go(where){if(at()===where)draw();else location.hash=where;}
const button=(action,label,secondary=false)=>'<button class="'+(secondary?'secondary':'btn')+'" type="button" data-action="'+action+'">'+label+'</button>';
const back='<a class="back" href="#home">← 게임 목록</a>';
function page(title,subtitle,body){return '<div class="page">'+back+'<h1>'+title+'</h1>'+(subtitle?'<p class="lead">'+subtitle+'</p>':'')+body+'</div>';}
function gameTile(id,art,kicker,title,description,cta){
  return '<a class="gamecard '+id+'" href="#'+id+'"><img class="art" src="./assets/'+art+'.webp" alt="" width="800" height="340"><div class="gamecopy"><span class="eyebrow">'+kicker+'</span><h2>'+title+'</h2><p>'+description+'</p><div class="cardfoot"><span>'+cta+'</span><span class="arrow" aria-hidden="true">↗</span></div></div></a>';
}
function home(){
 const due=reviewCards().length, total=state.history.filter(h=>h.day===day()).length;
 return '<div class="heading"><div><h1>기억과 발상</h1><p>단어를 기억하고, 익숙한 물건에서 새로운 쓰임을 찾아보세요.</p></div><span class="stamp"><time datetime="'+day()+'">'+new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'long',year:'numeric'}).format(new Date())+'</time></span></div><div class="grid">'+
 gameTile('memory','drawer','MEMORY · 인출 연습','기억의 서랍','단어의 뜻을 떠올려 보세요. 오늘 익힌 단어는 다음 복습 때 다시 만나요.',state.memory?'이어서 풀기':due?('복습할 단어 '+due+'개'):'단어 기억하기')+
 gameTile('creative','paperclip','CREATIVITY · 확산적 사고','쓸모의 재발견','한 가지 물건으로 어디까지 할 수 있을까요? 색다른 쓰임을 적어 보세요.',state.creative?'이어서 생각하기':'아이디어 떠올리기')+
 '</div><p class="homefoot small">오늘 마친 게임 <b>'+total+'회</b>　·　<a class="source" href="#history">내 기록 보기</a></p>';
}
function memory(){
 const m=state.memory;
 if(!m){
  const due=reviewCards().length, fresh=newCards().length, n=Math.min(5,due+fresh);
  return page('기억의 서랍','단어를 익힌 뒤, 뜻을 가리고 기억에서 꺼내 보세요.',
  '<section class="panel focuspanel"><span class="eyebrow">MEMORY</span><h2>이번에 풀 단어 '+n+'개</h2><p>'+ (due?'복습할 단어 '+due+'개 중 복습 예정일이 이른 단어부터 나와요.':'새 단어는 먼저 뜻을 보여 드려요. 복습할 단어는 곧바로 문제로 나와요.')+'</p><p class="small">기본 카드에는 스페인어 생활 단어 50개가 들어 있어요. 아래에 직접 넣은 단어는 새 기본 카드보다 먼저 나와요.</p>'+
  (n?button('startMemory','이번 연습 시작 →'):'<p>다음 복습일은 '+escapeHtml(nextDue())+'이에요. 새 단어를 추가하면 바로 연습할 수 있어요.</p>')+'</section>'+
  '<details class="note"><summary>내 단어쌍 추가'+(state.custom.length?' · '+state.custom.length+'개':'')+'</summary><form id="custom"><label for="pairs">한 줄에 단서 = 정답 한 쌍</label><textarea id="pairs" required maxlength="6000" placeholder="예) duration = 듀레이션"></textarea><p class="small">여러 답을 허용하려면 정답 사이에 / 를 넣으세요.</p><button class="secondary">단어 저장</button><p class="notice small" id="custommsg" role="status"></p></form></details>');
 }
 if(m.phase==='study')return page('새 단어 익히기','각 단서와 뜻을 한 번씩 읽어 보세요. 준비되면 카드를 덮으세요.',
 '<div class="panel focuspanel"><ul class="pairs">'+m.fresh.map(id=>{const c=card(id);return '<li><b>'+escapeHtml(c.cue)+'</b><span>'+escapeHtml(c.answers[0])+'</span></li>';}).join('')+'</ul><div class="actions">'+button('cover','카드 덮고 풀기 →')+'</div></div>');
 const id=m.queue[m.i], c=card(id), retry=m.i>=m.ids.length;
 const label=retry?'틀린 단어 다시 풀기':m.fresh.includes(id)?'새 단어':'간격 복습';
 const step=retry?(m.i-m.ids.length+1)+' / '+(m.queue.length-m.ids.length):(m.i+1)+' / '+m.ids.length;
 const input='<form id="recall"><label for="answer">기억나는 뜻</label><input type="text" id="answer" autocomplete="off" autocorrect="off" spellcheck="false" maxlength="120" required value="'+escapeHtml(m.draft)+'"><div class="actions"><button class="btn">정답 확인</button>'+button('skip','모르겠어요',true)+'</div></form>';
 const feedback=m.feedback?'<div class="answer" role="status"><b>'+(m.feedback.ok?'맞았어요':'정답을 확인하세요')+'</b><p>'+escapeHtml(c.cue)+' → <strong>'+escapeHtml(c.answers[0])+'</strong></p>'+(m.feedback.text&&!m.feedback.ok?'<p class="small">내 답 · '+escapeHtml(m.feedback.text)+'</p>':'')+'</div><div class="actions">'+button('nextMemory',m.i+1===m.queue.length?'결과 보기 →':'다음 단어 →')+'</div>':input;
 return page('기억의 서랍','', '<section class="panel focuspanel"><div class="eyeline"><b>'+label+'</b><span>'+step+'</span></div><div class="meter"><i style="width:'+Math.round((m.i+1)/m.queue.length*100)+'%"></i></div><div class="word">'+escapeHtml(c.cue)+'</div>'+feedback+'</section>');
}
function startMemory(){
 if(state.memory)return;
 const due=reviewCards().slice(0,5);
 const fresh=newCards(); const pick=[...fresh.filter(c=>c.id.startsWith('my:')),...shuffle(fresh.filter(c=>!c.id.startsWith('my:')))].slice(0,5-due.length);
 const ids=shuffle([...due,...pick].map(c=>c.id));if(!ids.length)return;
 state.memory={ids,queue:[...ids],fresh:pick.map(c=>c.id),phase:pick.length?'study':'recall',i:0,first:{},feedback:null,draft:''};
}
function answerMemory(value){
 const m=state.memory;if(!m||m.phase!=='recall'||m.feedback)return;
 const id=m.queue[m.i],ok=card(id).answers.some(a=>norm(a)===norm(value));
 m.feedback={ok,text:value};m.draft='';
 if(m.i<m.ids.length){m.first[id]=ok;if(!ok)m.queue.push(id);}
}
function finishMemory(){
 const m=state.memory, results=m.ids.map(id=>{
  const c=card(id),old=state.schedule[id],ok=m.first[id],level=ok?Math.min((old?.level??-1)+1,intervals.length-1):0;
  const due=day(intervals[level]);state.schedule[id]={level,due};
  return {cue:c.cue,answer:c.answers[0],ok,review:!m.fresh.includes(id),due};
 });
 const r={type:'memory',id:crypto.randomUUID(),day:day(),results};
 state.history.unshift(r);state.memory=null;return r;
}
function addPairs(){
 const field=document.querySelector('#pairs'),lines=field.value.trim().split(/\r?\n/).filter(s=>s.trim()),pending=[];
 const known=new Set(all().map(c=>norm(c.cue)));
 for(const [i,line] of lines.entries()){
  const parts=line.split('=');const cue=parts[0]?.trim(),answers=parts[1]?.split('/').map(s=>s.trim()).filter(Boolean);
  if(parts.length!==2||!cue||!answers?.length||cue.length>100||answers.some(a=>a.length>120)){message('custommsg',(i+1)+'번째 줄을 확인해 주세요. 단서 = 정답 형식으로 적어 주세요.');return;}
  if(known.has(norm(cue)))continue;
  pending.push({id:'my:'+crypto.randomUUID(),cue,answers});known.add(norm(cue));
 }
 if(!pending.length){message('custommsg','추가할 새 단어가 없어요.');return;}
 state.custom.push(...pending);save();draw();const d=main.querySelector('details');d.open=true;message('custommsg',pending.length+'개를 저장했어요.');
}
function creative(){
 const s=state.creative;
 if(!s)return page('쓸모의 재발견','한 가지 물건이 주어져요. 평소와 다른 쓰임을 생각나는 대로 적어 보세요.',
 '<section class="panel warm"><span class="eyebrow">CREATIVITY</span><h2>사물 하나로 여러 생각 꺼내기</h2><p>아이디어마다 한 줄씩 적으세요. 마지막에는 마음에 드는 하나를 골라 실제로 어떻게 쓸지 다듬어요.</p>'+button('startCreative','물건 뽑기 →')+'</section>');
 const list=s.ideas.map((v,i)=>'<li class="idea"><span>'+escapeHtml(v)+'</span><button class="iconbtn" data-remove="'+i+'" aria-label="'+(i+1)+'번째 아이디어 삭제">삭제</button></li>').join('');
 if(s.phase==='write')return page('쓸모의 재발견','', '<div class="panel warm"><span class="eyebrow">이번 물건</span><div class="word">'+escapeHtml(s.object)+'</div><form id="idea"><label for="ideaText">어디에 또 쓸 수 있을까요?</label><input type="text" id="ideaText" required maxlength="240" autocomplete="off" value="'+escapeHtml(s.draft)+'"><div class="actions"><button class="btn">아이디어 추가 ＋</button></div><p class="notice small" id="ideamsg" role="status"></p></form><ul class="ideas">'+list+'</ul>'+(s.ideas.length?'<div class="actions">'+button('choose','마음에 드는 생각 고르기 →',true)+'</div>':'')+'</div><details class="note"><summary>다른 관점이 필요할 때</summary><p>이 물건을 아주 작은 사람에게 건네면 어떨까요? 모양이나 재질을 살려 쓰거나, 전혀 다른 장소로 옮겨 보세요.</p></details>');
 const choices=s.ideas.map((v,i)=>'<button class="choice" data-pick="'+i+'" aria-pressed="'+(s.pick===i)+'">'+escapeHtml(v)+'</button>').join('');
 return page('한 가지 생각 다듬기','직접 써 보고 싶은 아이디어를 고르세요.', '<div class="panel warm"><h2>'+escapeHtml(s.object)+'</h2>'+choices+'<label for="detail">누가, 어디에서, 어떻게 쓸까요? (선택)</label><textarea id="detail" maxlength="700" placeholder="실제로 쓰는 장면을 한두 문장으로 적어 보세요.">'+escapeHtml(s.detail)+'</textarea><div class="actions"><button class="btn" data-action="finishCreative" '+(s.pick===null?'disabled':'')+'>기록에 저장</button>'+button('write','더 떠올리기',true)+'</div></div>');
}
function record(r){
 if(r.type==='creative')return '<span class="eyebrow">CREATIVITY</span><h2>'+escapeHtml(r.object)+' · 아이디어 '+r.ideas.length+'개</h2><p><b>내가 고른 생각</b>　'+escapeHtml(r.ideas[r.pick])+'</p>'+(r.detail?'<p>'+escapeHtml(r.detail)+'</p>':'')+'<details><summary>아이디어 전체 보기</summary><ul>'+r.ideas.map(i=>'<li>'+escapeHtml(i)+'</li>').join('')+'</ul></details>';
 const split=(set,label)=>set.length?'<p>'+label+' <b>'+set.filter(i=>i.ok).length+' / '+set.length+'개</b></p>':'';
 return '<span class="eyebrow">MEMORY</span><h2>첫 시도에서 '+r.results.filter(i=>i.ok).length+' / '+r.results.length+'개 기억했어요</h2>'+split(r.results.filter(i=>i.review),'지난 연습에서 기억한 단어')+split(r.results.filter(i=>!i.review),'방금 익히고 기억한 단어')+'<details><summary>정답과 다음 복습일</summary><ul class="list">'+r.results.map(c=>'<li><span><b>'+escapeHtml(c.cue)+'</b> · '+escapeHtml(c.answer)+'<br><small>'+ (c.ok?'첫 시도 정답':'한 번 더 연습')+'</small></span><small>'+escapeHtml(c.due)+'</small></li>').join('')+'</ul></details>';
}
function history(){
 const n=state.history.length;
 return page('내 기록','이 기기에 저장한 연습을 최근 순서로 볼 수 있어요.',n?state.history.map(r=>'<details class="session"><summary>'+escapeHtml(r.day)+'　'+(r.type==='memory'?'기억의 서랍':'쓸모의 재발견 · '+escapeHtml(r.object))+'</summary>'+record(r)+'</details>').join(''):'<div class="note"><h2>첫 기록을 남겨 보세요</h2><p>게임을 한 판 마치면 여기에 결과가 쌓여요.</p><a class="btn" href="#home">게임 고르기 →</a></div>');
}
function result(id){
 const r=state.history.find(v=>v.id===id);if(!r)return history();
 return page('이번 게임 기록','', '<section class="panel '+(r.type==='creative'?'warm':'focuspanel')+'">'+record(r)+'</section><div class="actions"><a class="btn" href="#home">게임 목록으로</a><a class="secondary" href="#'+r.type+'">한 판 더</a></div>');
}
function research(){
 return page('연구 노트','두 게임의 출발점이 된 실험과, 이 앱에서 해석할 수 있는 기록을 모았어요.',
 '<article class="note"><h2>기억은 답을 꺼낼 때 연습해요</h2><p>외국어 단어를 학습한 실험에서 이미 맞힌 단어도 다시 시험한 참가자들이 일주일 뒤에 더 많이 기억했어요. 이 게임에서는 답을 보기 전에 직접 입력하고, 틀린 단어를 한 번 더 풀어요.</p><a class="source" href="https://doi.org/10.1126/science.1152408" target="_blank" rel="noopener">Karpicke &amp; Roediger (2008) · Science ↗</a></article>'+
 '<article class="note"><h2>시간을 두고 같은 단어를 만나요</h2><p>언어 학습 실험을 종합한 연구에서는 얼마나 오래 기억해야 하는지에 따라 유리한 복습 간격이 달랐어요. 여기서는 복습 일정을 1·3·7·14·30일로 정했어요. 첫 시도에서 틀린 단어는 다음 날 다시 나와요. 방금 외운 단어와 며칠 뒤 기억해 낸 단어는 결과에서 따로 볼 수 있어요.</p><a class="source" href="https://doi.org/10.1037/0033-2909.132.3.354" target="_blank" rel="noopener">Cepeda 외 (2006) · Psychological Bulletin ↗</a></article>'+
 '<article class="note"><h2>한 물건에서 여러 쓰임을 찾아요</h2><p>심리학자들은 일상 사물의 새로운 쓰임을 떠올리는 과제로 확산적 사고를 연구해요. Silvia 연구팀의 실험에서는 참가자가 자신의 답 두 개를 골랐고, 별도 평가자가 창의성을 평정했어요. 이 앱에서는 하나를 골라 다듬고, 작성한 개수와 내용을 기록해요. 독창성에는 자동 점수를 매기지 않아요.</p><a class="source" href="https://doi.org/10.1037/1931-3896.2.2.68" target="_blank" rel="noopener">Silvia 외 (2008) · Psychology of Aesthetics, Creativity, and the Arts ↗</a></article>'+
 '<article class="note"><h2>게임 기록은 어디까지 읽을 수 있을까요?</h2><p>창의성 훈련 연구 169편을 종합한 분석에서는 출판 편향을 고려하자 평균 효과가 작아졌어요. 이 앱 자체가 일상 창의력이나 전반적인 기억력을 높이는지는 검증되지 않았어요. 기록을 볼 때는 어떤 단어가 며칠 뒤에도 떠올랐는지, 한 물건에서 얼마나 다양한 생각을 냈는지 살펴보세요.</p><a class="source" href="https://doi.org/10.1037/bul0000432" target="_blank" rel="noopener">Sio &amp; Lortie-Forgues (2024) · Psychological Bulletin ↗</a></article>');
}
function draw(){
 const route=at();main.innerHTML=route==='memory'?memory():route==='creative'?creative():route==='history'?history():route==='research'?research():route.startsWith('result/')?result(route.slice(7)):home();
 const tab=route==='research'?'research':(route==='history'||route.startsWith('result/'))?'history':'home';
 document.querySelectorAll('nav a').forEach(a=>{if(a.hash==='#'+tab)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
 document.title=(main.querySelector('h1')?.textContent||'기억과 발상')+' · Mind Arcade';
}
function message(id,text){document.getElementById(id).textContent=text;}
function update(){save();draw();}
function end(r){save();go('result/'+r.id);}
function storeIdea(){
 const s=state.creative, value=s.draft.trim();
 if(!value){message('ideamsg','아이디어를 한 줄 적어 주세요.');return false;}
 if(s.ideas.some(v=>norm(v)===norm(value))){message('ideamsg','이미 적은 생각이에요. 다른 쓰임을 적어 보세요.');return false;}
 s.ideas.push(value);s.draft='';return true;
}
main.addEventListener('input',e=>{
 const el=e.target;
 if(el.id==='answer')state.memory.draft=el.value;
 else if(el.id==='ideaText')state.creative.draft=el.value;
 else if(el.id==='detail')state.creative.detail=el.value;
 else return;
 save();
});
main.addEventListener('submit',e=>{
 e.preventDefault();
 if(e.target.id==='custom'){addPairs();return;}
 if(e.target.id==='recall'){const v=document.querySelector('#answer').value.trim();if(!v)return;answerMemory(v);}
 if(e.target.id==='idea'){if(!storeIdea())return;update();document.querySelector('#ideaText').focus();return;}
 update();
});
main.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 const s=state.creative,m=state.memory;
 if(b.dataset.remove!==undefined){const i=Number(b.dataset.remove);s.ideas.splice(i,1);s.pick=null;update();return;}
 if(b.dataset.pick!==undefined){s.pick=Number(b.dataset.pick);update();main.querySelector('[data-pick="'+s.pick+'"]').focus();return;}
 switch(b.dataset.action){
 case 'startMemory':startMemory();break;
 case 'cover':m.phase='recall';break;
 case 'skip':answerMemory('');break;
 case 'nextMemory':if(!m?.feedback)return;if(m.i+1>=m.queue.length){end(finishMemory());return;}m.i++;m.feedback=null;break;
 case 'startCreative':{
  const recent=state.history.filter(h=>h.type==='creative').slice(0,objects.length-1).map(h=>h.object);
  state.creative={phase:'write',object:shuffle(objects.filter(o=>!recent.includes(o)))[0],ideas:[],draft:'',pick:null,detail:''};break;}
 case 'choose':if(s.draft.trim()&&!storeIdea())return;s.phase='choose';break;
 case 'write':s.phase='write';break;
 case 'finishCreative':{
  if(s.pick===null||!s.ideas[s.pick])return;
  const r={type:'creative',id:crypto.randomUUID(),day:day(),object:s.object,ideas:s.ideas,pick:s.pick,detail:s.detail.trim()};
  state.history.unshift(r);state.creative=null;end(r);return;}
 default:return;}
 update();
});
window.addEventListener('hashchange',()=>{draw();window.scrollTo(0,0);main.focus({preventScroll:true});});
draw();
if('serviceWorker' in navigator){
 navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(()=>{
  document.querySelector('#offline').textContent='오프라인 실행 준비됨';
 }).catch(()=>{document.querySelector('#offline').textContent='온라인으로 실행 중';});
}
