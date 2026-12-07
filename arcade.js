export const games={
 cards:{title:'카드 행렬',group:'기억',code:'CARDS',mark:'A♠',color:'sage',intro:'카드의 무늬와 숫자를 눈에 담고, 덮은 뒤 같은 순서로 놓으세요.',levels:['4장','6장','8장']},
 scene:{title:'사라진 진열대',group:'기억',code:'SCENE',mark:'▦',color:'apricot',intro:'진열대의 물건과 위치, 표시색을 살펴보세요. 가림막을 내리면 세 가지 질문이 나와요.',levels:['물건 4개','물건 6개','물건 8개']},
 digits:{title:'숫자 거꾸로',group:'기억',code:'DIGITS',mark:'3·2·1',color:'blue',intro:'숫자를 한 자리씩 넘겨 보세요. 마지막 숫자부터 거꾸로 입력하면 돼요.',levels:['4자리','6자리','8자리']},
 vault:{title:'숫자 금고',group:'추론·공간',code:'VAULT',mark:'0·?',color:'lilac',intro:'비밀번호를 추측하면 자리가 맞은 숫자와 자리만 다른 숫자의 개수를 알려 드려요. 앞선 단서를 조합해 금고를 열어 보세요.',levels:['3자리','4자리','5자리']},
 rotate:{title:'도형 회전실',group:'추론·공간',code:'ROTATION',mark:'◩',color:'sage',intro:'기준 도형을 머릿속에서 돌려 보세요. 네 그림 중 지시한 방향과 각도에 맞는 그림을 고르세요.',levels:['3×3칸','4×4칸','5×5칸']},
 fusion:{title:'사물 발명소',group:'발상',code:'INVENTION',mark:'＋',color:'rose',intro:'두 물건의 특징을 하나씩 빌려 새로운 도구를 만들어 보세요. 누가 어디서 쓸지도 정해 보세요.'}
};
const levels=['가볍게','보통','어렵게'];
const range=n=>Array.from({length:n},(_,i)=>i);
const rand=n=>Math.floor(Math.random()*n);
function mix(values){
 const a=[...values];
 for(let i=a.length-1;i>0;i--){const j=rand(i+1);[a[i],a[j]]=[a[j],a[i]];}
 return a;
}
const take=(v,n)=>mix(v).slice(0,n);
const digits=range(10).map(String);
const ranks=['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
const suits=['♠','♥','♦','♣'];
const suitNames=['스페이드','하트','다이아','클로버'];
const deck=range(52);
const items=[['열쇠','🔑'],['망치','🔨'],['책','📕'],['나침반','🧭'],['우산','☂️'],['연필','✏️'],['종','🔔'],['가위','✂️'],['자물쇠','🔒'],['시계','⏰'],['안경','👓'],['주사위','🎲'],['전구','💡'],['돋보기','🔍'],['붓','🖌️'],['자','📏']];
const colors=[['파랑','#dbe9fc'],['초록','#d8e9cd'],['보라','#e5d9ef'],['분홍','#f4d9e2'],['노랑','#f8e9b1']];
const materials=['우산','주방 타이머','거울','수건','손전등','집게','물병','지도','책갈피','자석','모래시계','연필','줄자','도장','체','실타래','확대경','고무줄','비누','깔때기'];
const settings=['비 오는 날의 버스 정류장','조용해야 하는 도서관','어두운 캠핑장','한 손만 쓸 수 있는 주방','처음 방문한 기차역','바람이 센 운동장','짐이 꽉 찬 여행 가방','전기가 끊긴 작업실'];
const cellName=i=>(Math.floor(i/3)+1)+'행 '+(i%3+1)+'열';
const playingName=id=>suitNames[Math.floor(id/13)]+' '+ranks[id%13];
const cardHtml=id=>'<span class="playing '+([1,2].includes(Math.floor(id/13))?'red':'')+'" role="img" aria-label="'+playingName(id)+'"><b>'+ranks[id%13]+'</b><i aria-hidden="true">'+suits[Math.floor(id/13)]+'&#xfe0e;</i></span>';
const action=(id,text,secondary=false,disabled=false)=>'<button type="button" class="'+(secondary?'secondary':'btn')+'" data-game-action="'+id+'" '+(disabled?'disabled':'')+'>'+text+'</button>';
const choice=(id,text,index,sel=false)=>'<button type="button" class="choice" data-game-action="'+id+'" data-index="'+index+'" aria-pressed="'+sel+'">'+text+'</button>';
const panel=body=>'<section class="panel focuspanel">'+body+'</section>';
const list=rows=>'<ul>'+rows.map(row=>'<li>'+row+'</li>').join('')+'</ul>';
function options(answer,others){return mix([answer,...take([...new Set(others)].filter(x=>x!==answer),3)]);}
function sceneRound(l){
 const count=4+l*2, positions=take(range(9),count);
 const board=take(range(items.length),count).map((item,i)=>({item,pos:positions[i],color:rand(colors.length)}));
 const [a,b,c]=take(board,3);
 const qs=[
  ['진열대 '+cellName(a.pos)+'에 있던 물건은?',items[a.item][0],items.map(v=>v[0])],
  [items[b.item][0]+'의 칸에 붙은 표시색은?',colors[b.color][0],colors.map(v=>v[0])],
  [items[c.item][0]+'의 자리는 어디였나요?',cellName(c.pos),range(9).map(cellName)]
 ].map(([q,answer,other])=>({q,answer,opts:options(answer,other)}));
 return {board,qs:mix(qs),i:0,hits:[],phase:'study'};
}
function turn(bits,n){return range(n*n).map(i=>bits[(n-1-i%n)*n+Math.floor(i/n)]).join('');}
function flip(bits,n){return range(n*n).map(i=>bits[Math.floor(i/n)*n+n-1-i%n]).join('');}
function rotation(n){
 // Grow a single connected figure. Eight distinct symmetries prevent ambiguous options.
 for(;;){
  const filled=new Set([rand(n*n)]);const size=n+1+rand(n);
  while(filled.size<size){
   const boundary=[];
   for(const id of filled){
    const y=Math.floor(id/n),x=id%n;
    for(const [dy,dx] of [[1,0],[-1,0],[0,1],[0,-1]]){
     const yy=y+dy,xx=x+dx,k=yy*n+xx;
     if(yy>=0&&yy<n&&xx>=0&&xx<n&&!filled.has(k))boundary.push(k);
    }
   }
   filled.add(boundary[rand(boundary.length)]);
  }
  const ref=range(n*n).map(i=>filled.has(i)?'1':'0').join('');
  const variants=(s)=>{const r=[s];for(let i=1;i<4;i++)r.push(turn(r[i-1],n));return r;};
  const rot=variants(ref),all=[...rot,...variants(flip(ref,n))];
  if(new Set(all).size!==8)continue;
  const turns=rand(3)+1,answer=rot[turns];
  return {ref,answer,turns,opts:options(answer,all.filter(v=>v!==ref))};
 }
}
export function startGame(id,level){
 const base={id,level,phase:'play',draft:''};
 switch(id){
 case 'cards':{const picked=take(deck,4+level*2+4);return {...base,phase:'study',target:picked.slice(0,-4),pool:mix(picked),picked:[]};}
 case 'scene':return {...base,...sceneRound(level)};
 case 'digits':return {...base,phase:'study',target:range(4+level*2).map(()=>digits[rand(10)]),i:0};
 case 'vault':return {...base,secret:take(digits,3+level).join(''),guesses:[]};
 case 'rotate':return {...base,n:3+level,qs:range(4).map(()=>rotation(3+level)),i:0,hits:[]};
 case 'fusion':return {...base,pair:take(materials,2),place:settings[rand(settings.length)],traits:['',''],concept:'',use:''};
 }
}
const inRange=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const strings=values=>Array.isArray(values)&&values.every(v=>typeof v==='string');
const cardIds=values=>Array.isArray(values)&&values.every(v=>inRange(v,0,51))&&new Set(values).size===values.length;

function validQuiz(s,completed){
 const rotate=s.id==='rotate', count=rotate?4:3;
 if(!Array.isArray(s.qs)||s.qs.length!==count||!inRange(s.i,0,count-1))return false;
 const answered=s.chosen!==undefined, seen=s.i+(answered?1:0);
 if(completed&&seen!==count)return false;
 if(answered&&!inRange(s.chosen,0,3))return false;
 if(!Array.isArray(s.hits)||s.hits.length!==seen||!s.hits.every(hit=>typeof hit==='boolean'))return false;
 const responses=s.responses===undefined?[]:s.responses;
 if(!Array.isArray(responses)||responses.length!==seen||!responses.every(i=>inRange(i,0,3)))return false;
 if(answered&&s.chosen!==responses[s.i])return false;
 if(rotate){
  if(s.n!==3+s.level||s.phase!=='play')return false;
 }else{
  if(!Array.isArray(s.board)||s.board.length!==4+2*s.level)return false;
  if(!s.board.every(c=>c&&inRange(c.pos,0,8)&&inRange(c.item,0,items.length-1)&&inRange(c.color,0,colors.length-1)))return false;
 }
 return s.qs.every((q,i)=>{
  if(!q||!strings(q.opts)||q.opts.length!==4||!q.opts.includes(q.answer))return false;
  if(i<seen&&s.hits[i]!==(q.opts[responses[i]]===q.answer))return false;
  if(!rotate)return typeof q.q==='string';
  return inRange(q.turns,1,3)&&[q.ref,...q.opts].every(bits=>typeof bits==='string'&&bits.length===s.n*s.n&&/^[01]+$/.test(bits));
 });
}

// Saved rounds are used both for resuming play and for rendering a finished result.
export function isValidRound(id,s,completed=false){
 if(!s||s.id!==id||!inRange(s.level,0,2)||typeof s.draft!=='string')return false;
 if(!['study','play'].includes(s.phase)||(completed&&s.phase!=='play'))return false;
 const count=4+s.level*2;
 switch(id){
 case 'cards':
  return cardIds(s.pool)&&s.pool.length===count+4&&cardIds(s.target)&&s.target.length===count
   &&cardIds(s.picked)&&s.picked.length<=count&&(!completed||s.picked.length===count)
   &&[...s.target,...s.picked].every(v=>s.pool.includes(v));
 case 'digits':
  return strings(s.target)&&s.target.length===count&&s.target.every(v=>/^\d$/.test(v))
   &&inRange(s.i,0,count-1)&&(!completed||(s.draft.length===count&&/^\d+$/.test(s.draft)));
 case 'rotate':
 case 'scene':return validQuiz(s,completed);
 case 'vault':{
  const width=3+s.level;
  const code=v=>typeof v==='string'&&v.length===width&&/^\d+$/.test(v)&&new Set(v).size===width;
  if(s.phase!=='play'||!code(s.secret)||!Array.isArray(s.guesses)||s.guesses.length>8+s.level)return false;
  if(!s.guesses.every(g=>g&&code(g.value)&&inRange(g.exact,0,width)&&inRange(g.misplaced,0,width-g.exact)))return false;
  return completed===(s.guesses.length===8+s.level||s.guesses.at(-1)?.value===s.secret);
 }
 case 'fusion':
  return s.phase==='play'&&strings(s.pair)&&s.pair.length===2&&typeof s.place==='string'
   &&strings(s.traits)&&s.traits.length===2&&typeof s.concept==='string'&&typeof s.use==='string'
   &&(!completed||[...s.traits,s.concept,s.use].every(v=>v.trim()));
 default:return false;
 }
}
export function lobby(id){
 const g=games[id];
 return panel('<span class="eyebrow">'+g.code+'</span><h2>'+(g.levels?'난이도 선택':'이번 발명 과제')+'</h2>'+(g.levels?'<div class="difficulty">'+g.levels.map((val,i)=>'<button class="choice" data-game-action="start" data-index="'+i+'"><b>'+levels[i]+'</b><small>'+val+'</small></button>').join('')+'</div>':action('start','재료 두 가지 뽑기 →'))+(id==='vault'?'<p class="small">0으로 시작할 수 있고 같은 숫자는 두 번 쓰이지 않아요. 예를 들어 정답이 042이고 024를 넣었다면, 제자리 1개와 다른 자리 2개예요.</p>':'')+(id==='scene'?'<p class="small">《데블스 플랜》의 그림 기억 미션에서 착안해 매번 다른 진열대를 만들었어요.</p>':''));
}
function boardHtml(board){
 return '<div class="shelf" aria-label="3행 3열 진열대">'+range(9).map(i=>{
  const cell=board.find(c=>c.pos===i);
  return '<div class="shelf-cell" style="background:'+(cell?colors[cell.color][1]:'#f2f1ea')+'"><small>'+cellName(i)+'</small>'+(cell?'<span aria-hidden="true">'+items[cell.item][1]+'</span><b>'+items[cell.item][0]+'</b><small>'+colors[cell.color][0]+'</small>':'<b>빈칸</b>')+'</div>';
 }).join('')+'</div>';
}
function shape(bits,n){
 const rows=range(n).map(i=>bits.slice(i*n,(i+1)*n).replace(/0/g,'빈').replace(/1/g,'찬'));
 return '<span class="pixelshape" style="--n:'+n+'" role="img" aria-label="도형, 위에서부터 '+rows.join(', ')+'">'+[...bits].map(v=>'<i class="'+(v==='1'?'filled':'')+'"></i>').join('')+'</span>';
}
const turnLabel=q=>q.turns===3?'반시계 방향 90°':q.turns===2?'180°':'시계 방향 90°';
function quizBody(s,rot,esc){
 const q=s.qs[s.i],answered=s.chosen!==undefined;
 const title=rot?turnLabel(q)+' 돌린 그림은?':esc(q.q);
 const opts=q.opts.map((v,i)=>'<button class="choice qoption" data-game-action="answer" data-index="'+i+'" '+(answered?'disabled':'')+' '+(answered&&v===q.answer?'data-correct="yes"':'')+'>'+ (rot?shape(v,s.n)+'<span>보기 '+(i+1)+'</span>':esc(v))+'</button>').join('');
 const answer=rot?'보기 '+(q.opts.indexOf(q.answer)+1):esc(q.answer);
 return '<p class="eyebrow">'+(s.i+1)+' / '+s.qs.length+'</p><h2>'+title+'</h2>'+(rot?'<div class="reference">'+shape(q.ref,s.n)+'<span>기준 도형</span></div>':'')+'<div class="'+(rot?'rotate-options':'quiz-options')+'">'+opts+'</div>'+(answered?'<p class="answer" role="status">'+(s.hits[s.i]?'맞았어요.':'정답 · '+answer)+'</p>'+action('advance',s.i+1===s.qs.length?'결과 보기':'다음 문제 →'):'');
}
function guessLog(s){
 return s.guesses.length?'<ol class="guesses">'+s.guesses.map(g=>'<li><b>'+g.value+'</b>　제자리 '+g.exact+' · 다른 자리 '+g.misplaced+'</li>').join('')+'</ol>':'';
}
const entry=(s,max,label,esc)=>'<form id="arcade-form"><label for="gameEntry">'+label+'</label><input type="text" id="gameEntry" data-game-field="draft" inputmode="numeric" autocomplete="off" maxlength="'+max+'" required value="'+esc(s.draft)+'"><p id="gameError" class="error" role="status"></p><button class="btn">제출</button></form>';
export function roundView(s,esc){
 let body='';
 switch(s.id){
 case 'cards':{
  const n=s.target.length;
  if(s.phase==='study')body='<h2>왼쪽부터 '+n+'장을 기억하세요</h2><div class="cardrack">'+s.target.map(cardHtml).join('')+'</div>'+action('cover','카드 덮기');
  else body='<h2>기억한 순서대로 고르세요</h2><p>선택 '+s.picked.length+' / '+n+'장</p><div class="cardrack recalled">'+(s.picked.map(cardHtml).join('')||'<span>첫 카드를 고르세요.</span>')+'</div><div class="cardrack pool">'+s.pool.map((v,i)=>'<button aria-label="'+playingName(v)+' 선택" data-game-action="pick" data-index="'+i+'" '+(s.picked.includes(v)||s.picked.length===n?'disabled':'')+'>'+cardHtml(v)+'</button>').join('')+'</div><div class="actions">'+action('undo','한 장 되돌리기',true,!s.picked.length)+action('finish','순서 확인',false,s.picked.length!==n)+'</div>';
  break;}
 case 'digits':body=s.phase==='study'?'<p class="eyebrow">숫자 '+(s.i+1)+' / '+s.target.length+'</p><div class="digit-now">'+s.target[s.i]+'</div>'+action('step',s.i+1===s.target.length?'숫자 가리기':'다음 숫자 →'):entry(s,s.target.length,'마지막부터 거꾸로 '+s.target.length+'자리',esc);break;
 case 'scene':body=s.phase==='study'?'<h2>물건 · 위치 · 표시색</h2>'+boardHtml(s.board)+action('cover','진열대 가리기'):quizBody(s,false,esc);break;
 case 'rotate':body=quizBody(s,true,esc);break;
 case 'vault':body='<h2>남은 추측 '+(8+s.level-s.guesses.length)+'번</h2><p class="small">제자리 = 숫자와 위치가 일치　·　다른 자리 = 숫자만 일치</p>'+guessLog(s)+entry(s,s.secret.length,'서로 다른 숫자 '+s.secret.length+'자리',esc);break;
 case 'fusion':{
  const field=(id,label,val,max)=>'<label for="'+id+'">'+label+'</label><textarea rows="2" id="'+id+'" data-game-field="'+id+'" maxlength="'+max+'" required>'+esc(val)+'</textarea>';
  body='<span class="eyebrow">두 재료</span><h2>'+s.pair.map(esc).join(' ＋ ')+'</h2><p>사용할 곳 · '+esc(s.place)+'</p><form id="arcade-form">'+field('trait0',esc(s.pair[0])+'에서 빌릴 특징',s.traits[0],160)+field('trait1',esc(s.pair[1])+'에서 빌릴 특징',s.traits[1],160)+field('concept','두 특징을 합친 발명품',s.concept,300)+field('use','이 장소에서 누가 어떻게 쓰나요?',s.use,500)+'<p id="gameError" class="error" role="status"></p><button class="btn">발명 기록 저장</button></form>';break;}
 }
 return panel(body);
}
export function writeField(s,field,value){
 if(field==='trait0'||field==='trait1')s.traits[Number(field.at(-1))]=value;
 else if(['draft','concept','use'].includes(field))s[field]=value;
}
export function vaultClue(secret,value){
 const exact=[...value].filter((v,i)=>secret[i]===v).length;
 return {value,exact,misplaced:[...value].filter(v=>secret.includes(v)).length-exact};
}
// The caller persists both the result and the removal of the in-progress round in one write.
export function play(s,act,index){
 if(act==='cover'&&s.phase==='study'){s.phase='play';return;}
 if(s.id==='cards'){
  if(act==='pick'&&s.phase==='play'&&s.picked.length<s.target.length&&!s.picked.includes(s.pool[index]))s.picked.push(s.pool[index]);
  if(act==='undo')s.picked.pop();
  if(act==='finish'&&s.picked.length===s.target.length)return {done:true};
 }
 if(s.id==='digits'){
  if(act==='step'&&s.phase==='study'){if(s.i+1===s.target.length)s.phase='play';else s.i++;}
  if(act==='submit'&&s.phase==='play'){
   if(!/^\d+$/.test(s.draft)||s.draft.length!==s.target.length)return {message:s.target.length+'자리 숫자를 입력해 주세요.'};
   return {done:true};
  }
 }
 if((s.id==='scene'||s.id==='rotate')&&s.phase==='play'){
  if(act==='answer'&&s.chosen===undefined){const q=s.qs[s.i];s.chosen=index;s.hits.push(q.opts[index]===q.answer);s.responses??=[];s.responses.push(index);}
  if(act==='advance'&&s.chosen!==undefined){if(s.i+1===s.qs.length)return {done:true};s.i++;delete s.chosen;}
 }
 if(s.id==='vault'&&act==='submit'){
  const value=s.draft.trim(),n=s.secret.length;
  if(!/^\d+$/.test(value)||value.length!==n||new Set(value).size!==n)return {message:'서로 다른 숫자 '+n+'자리를 입력해 주세요.'};
  if(s.guesses.some(v=>v.value===value))return {message:'이미 시도한 숫자예요.'};
  const clue=vaultClue(s.secret,value);s.guesses.push(clue);s.draft='';
  if(clue.exact===n||s.guesses.length===8+s.level)return {done:true};
 }
 if(s.id==='fusion'&&act==='submit'){
  if(![...s.traits,s.concept,s.use].every(v=>v.trim()))return {message:'두 재료의 특징, 발명품, 쓰는 장면을 모두 적어 주세요.'};
  return {done:true};
 }
}
export function gameRecord(r,esc){
 const s=r.round,g=games[r.type];
 let content='';
 if(s.id==='cards'){
  const matches=s.target.filter((v,i)=>v===s.picked[i]).length;
  content='<h2>'+s.target.length+'장 중 '+matches+'장 제자리</h2><b>원래 순서</b><div class="cardrack">'+s.target.map(cardHtml).join('')+'</div><b>내 순서</b><div class="cardrack">'+s.picked.map(cardHtml).join('')+'</div>';
 }else if(s.id==='digits'){
  const answer=[...s.target].reverse().join('');
  content='<h2>'+(answer===s.draft?'거꾸로 기억했어요':'순서를 비교해 보세요')+'</h2><p>제시 순서　'+s.target.join(' ')+'<br>역순 정답　'+answer+'<br>내 답　'+esc(s.draft)+'</p>';
 }else if(s.id==='vault'){
  content='<h2>'+(s.guesses.at(-1).value===s.secret?s.guesses.length+'번 만에 금고를 열었어요':'이번 금고의 번호는 '+s.secret)+'</h2><p>비밀번호　<b>'+s.secret+'</b></p>'+guessLog(s);
 }else if(s.id==='fusion'){
  content='<h2>'+esc(s.concept)+'</h2><p>'+s.pair.map(esc).join(' ＋ ')+' · '+esc(s.place)+'</p>'+list(s.traits.map((v,i)=>esc(s.pair[i])+' · '+esc(v)))+'<p>'+esc(s.use)+'</p>';
 }else{
  const rot=s.id==='rotate';
  const review=s.qs.map((q,i)=>rot?'<li><b>'+(i+1)+'번 · '+turnLabel(q)+'</b><div class="figure-review">'+[q.ref,q.opts[s.responses[i]],q.answer].map((v,j)=>'<span>'+shape(v,s.n)+'<small>'+['기준','내 답','정답'][j]+'</small></span>').join('')+'</div></li>':'<li>'+esc(q.q)+'<br><b>정답 '+esc(q.answer)+'</b> · 내 답 '+esc(q.opts[s.responses[i]])+'</li>').join('');
  content='<h2>'+s.qs.length+'문제 중 '+s.hits.filter(Boolean).length+'문제 정답</h2><details><summary>문제 다시 보기</summary>'+(rot?'':boardHtml(s.board))+'<ol>'+review+'</ol></details>';
 }
 return '<span class="eyebrow">'+g.code+(g.levels?' · '+levels[s.level]:'')+'</span>'+content;
}
