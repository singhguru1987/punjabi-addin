(function(){
  const box=document.getElementById('sourceText'); if(!box)return;
  const load=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))||d;}catch(e){return d;}};
  const save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}};
  let mine=load('myWords',[]), fixes=load('myFixes',{}), words=[];
  fetch('words.txt').then(r=>r.ok?r.text():'').then(t=>{words=t.split('\n').filter(Boolean);}).catch(()=>{});

  const css=document.createElement('style');
  css.textContent=`#sugMenu{position:fixed;z-index:10000;background:#fff;color:#14233b;border:1px solid #c5d2ea;border-radius:8px;box-shadow:0 6px 24px #0003;min-width:220px;padding:6px 0}
#sugMenu button{display:block;width:100%;text-align:left;border:0;background:none;color:inherit;padding:8px 16px;font-size:16px;cursor:pointer}
#sugMenu button:hover{background:#e8f0ff}#sugMenu p{margin:4px 16px;font-size:12px;color:#667}
.fold{float:right;border:1px solid currentColor;background:none;color:inherit;border-radius:6px;cursor:pointer;padding:2px 10px;margin-left:8px}
.card{border-radius:14px;box-shadow:0 2px 10px #14336b14}.card.folded>:not(.card-header){display:none!important}`;
  document.head.appendChild(css);

  // show or hide each box; the choice is remembered
  const folded=load('folded2',{});
  document.querySelectorAll('.card').forEach((card,n)=>{
    const head=card.querySelector('.card-header'); if(!head)return;
    const b=document.createElement('button'); b.type='button'; b.className='fold';
    const set=h=>{card.classList.toggle('folded',h);b.textContent=h?'▸ Show':'▾ Hide';};
    set(folded[n]===undefined?n>0:folded[n]);
    b.onclick=e=>{e.stopPropagation();folded[n]=!card.classList.contains('folded');set(folded[n]);save('folded2',folded);};
    head.appendChild(b);
  });

  // words that differ only in vowel signs or similar letters count as closer
  const skeleton=w=>w.normalize('NFD').replace(/[\u0a3c\u0a3e-\u0a4d\u0a70\u0a71\u0a02]/g,'');
  function distance(a,b){
    let row=[...Array(b.length+1).keys()];
    for(let i=1;i<=a.length;i++){let prev=row[0];row[0]=i;
      for(let j=1;j<=b.length;j++){const t=row[j];row[j]=Math.min(row[j]+1,row[j-1]+1,prev+(a[i-1]===b[j-1]?0:1));prev=t;}}
    return row[b.length];
  }
  function suggest(w){
    const k=skeleton(w);
    return [...new Set(mine.concat(words))].filter(c=>c!==w&&Math.abs(c.length-w.length)<=2)
      .map(c=>[c,distance(w,c)+2*distance(k,skeleton(c))]).filter(x=>x[1]<=3)
      .sort((a,b)=>a[1]-b[1]).slice(0,6).map(x=>x[0]);
  }

  let menu=null;
  const close=()=>{if(menu){menu.remove();menu=null;}};
  document.addEventListener('click',close);
  document.addEventListener('keydown',e=>{if(e.key==='Escape')close();});
  function put(start,end,text){
    box.setRangeText(text,start,end,'end');
    box.dispatchEvent(new Event('input',{bubbles:true}));
  }
  box.addEventListener('contextmenu',e=>{
    close();
    const v=box.value, gap=/[\s।॥,.!?]/;
    const legacy=!/[\u0a00-\u0a7f]/.test(v);
    let a=box.selectionStart,b=box.selectionEnd;
    if(legacy)while(a>0&&!/\s/.test(v[a-1]))a--; else while(a>0&&!gap.test(v[a-1]))a--;
    if(legacy)while(b<v.length&&!/\s/.test(v[b]))b++; else while(b<v.length&&!gap.test(v[b]))b++;
    const raw=v.slice(a,b).trim(); if(!raw)return;   // normal browser menu
    e.preventDefault();
    const word=legacy?window.toUnicode(raw):raw, back=t=>legacy?window.toAscii(t):t;
    menu=document.createElement('div'); menu.id='sugMenu';
    const item=(label,fn)=>{const x=document.createElement('button');x.type='button';x.textContent=label;x.onclick=fn;menu.appendChild(x);};
    const note=t=>{const p=document.createElement('p');p.textContent=t;menu.appendChild(p);};
    note('Suggestions for '+word);
    const list=suggest(word); if(fixes[word])list.unshift(fixes[word]);
    list.forEach(s=>item(s,()=>put(a,b,back(s))));
    if(!list.length)note('No suggestion found');
    item('✏ Type the correct word…',()=>{
      const c=(prompt('Correct spelling (Unicode):',word)||'').trim(); if(!c||c===word)return;
      fixes[word]=c; save('myFixes',fixes); if(!mine.includes(c)){mine.push(c);save('myWords',mine);} put(a,b,back(c));
    });
    item('➕ Add to my dictionary',()=>{if(!mine.includes(word)){mine.push(word);save('myWords',mine);}});
    item('✔ Apply my corrections to all text',()=>{
      const out=box.value.split(/(\s+|[।॥,.!?])/).map(t=>{const u=legacy?window.toUnicode(t):t;return fixes[u]?back(fixes[u]):t;}).join('');
      put(0,box.value.length,out);
    });
    document.body.appendChild(menu);
    menu.style.left=Math.min(e.clientX,innerWidth-menu.offsetWidth-8)+'px';
    menu.style.top=Math.max(8,Math.min(e.clientY,innerHeight-menu.offsetHeight-8))+'px';
  });
})();

// voice commands: the spoken words become line breaks or punctuation; users can change the words
(function(){
  if(typeof window.cleanDictation!=='function')return;
  const list=[ // words to say (separate with |), what gets typed, its name
    ['ਐਂਟਰ|ਇੰਟਰ|ਨਵੀਂ ਲਾਈਨ|ਨਿਊ ਲਾਈਨ','\n','↵ New line'],
    ['ਡੰਡੀ','।','। ਡੰਡੀ'],
    ['ਦੋ ਡੰਡੀ|ਦੋ ਡੰਡੀਆਂ','॥','॥ ਦੋ ਡੰਡੀ'],
    ['ਇਨਵਰਟਡ ਕੌਮਾ|ਇਨਵਰਟਡ ਕਾਮਾ|ਇਨਵਰਟ ਕੌਮਾ|ਇਨਵਰਟ ਕਾਮਾ|ਪੁੱਠਾ ਕਾਮਾ|ਪੁੱਠਾ ਕੌਮਾ|ਪੁਠਾ ਕਾਮਾ|ਪੁਠਾ ਕੌਮਾ|ਪੁੱਟਾ ਕਾਮਾ|ਪੁਟਾ ਕਾਮਾ|ਪੁੱਠੇ ਕਾਮੇ|ਪੁੱਠਾ ਕੰਮਾ|ਪੁਠਾ ਕਮਾ|ਉਲਟਾ ਕਾਮਾ|inverted comma|invert cama|putha cama|putha comma|puta cama','"','" Inverted comma'],
    ['ਟੈਬ ਸਪੇਸ|ਟੈਬ ਬਟਨ','\t','⇥ Tab space'],
    ['ਸਵਾਲੀਆ ਨਿਸ਼ਾਨ|ਸਵਾਲੀਆ ਨਿਸਾਨ|swaliya nishan|swaliya nisan','?','? Question mark'],
    ['ਹੈਰਾਨੀ ਨਿਸ਼ਾਨ|ਹੈਰਾਨੀ ਨਿਸਾਨ|ਹੈਰਾਨੀ ਨਿਸਾਰ|hairani nishan|hairani nisar','!','! Hairani nishan'],
    ['ਫੁੱਲ ਸਟਾਪ|ਫੁਲ ਸਟਾਪ|ਫੁੱਲ ਸਟੌਪ|ਫੁਲ ਸਟੌਪ|full stop|ful stop|ful stap','.','. Full stop']
  ];
  let saved={};
  try{saved=JSON.parse(localStorage.getItem('myCommands6'))||{};}catch(e){}
  const words=i=>saved[i]!==undefined?saved[i]:list[i][0];
  const keep=()=>{try{localStorage.setItem('myCommands6',JSON.stringify(saved));}catch(e){}};
  const escape=w=>w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const original=window.cleanDictation;
  window.cleanDictation=heard=>{
    let t=original(heard)||'';
    const all=[];
    list.forEach((c,i)=>words(i).split('|').map(w=>w.trim()).filter(Boolean).forEach(w=>all.push([w,c[1]])));
    all.sort((a,b)=>b[0].length-a[0].length);   // longest first, so ਦੋ ਡੰਡੀ wins over ਡੰਡੀ
    for(const [w,mark] of all)
      t=t.replace(new RegExp('(^|\\s)'+escape(w)+'(?=$|\\s)','gi'),(m,before)=>(mark==='॥'?before:'')+mark);
    return t.replace(/ *([\n\t]) */g,'$1');
  };

  if(typeof document==='undefined')return;
  const main=document.getElementById('historyCard'); if(!main)return;
  const card=document.createElement('div'); card.className='card';
  card.innerHTML='<div class="card-header"><b>ਬੋਲ ਕੇ ਹੁਕਮ / Voice commands</b></div><div class="card-body"><p>Say the words on the left. You can change them; separate choices with |. Lists: say ਅਗਲਾ ਨੰਬਰ (1. 2. 3.) or ਬੁਲੇਟ (•).</p><table style="width:100%;border-collapse:collapse"><tr><th style="text-align:left">Say</th><th style="text-align:left">You get</th></tr></table><button type="button" class="btn small">Restore defaults</button></div>';
  const table=card.querySelector('table');
  list.forEach((c,i)=>{
    const row=table.insertRow(), input=document.createElement('input');
    input.value=words(i); input.style.cssText='width:95%;padding:6px;font-size:15px';
    input.oninput=()=>{saved[i]=input.value;keep();};
    row.insertCell().appendChild(input); row.insertCell().textContent=c[2];
  });
  card.querySelector('button').onclick=()=>{saved={};keep();table.querySelectorAll('input').forEach((x,i)=>x.value=list[i][0]);};
  main.parentNode.insertBefore(card,main);
  card.classList.add('folded');
  const head=card.querySelector('.card-header'), b=document.createElement('button');
  b.type='button'; b.className='fold'; b.textContent='▸ Show';
  b.onclick=()=>{b.textContent=card.classList.toggle('folded')?'▸ Show':'▾ Hide';};
  head.appendChild(b);
})();

// page styling
(function(){
  const css=document.createElement('style');
  css.textContent=`
body{background:linear-gradient(180deg,#e9eefb 0,#f6f7fb 260px) fixed;color:#17233a;font-family:"Segoe UI",Raavi,sans-serif;padding-bottom:110px}
#pageTitle{background:linear-gradient(120deg,#0f2557,#2a4fa8);color:#fff!important;border-left:8px solid #f59e0b;border-radius:14px;padding:16px 26px;box-shadow:0 8px 22px #0f255733;width:100%;box-sizing:border-box}
.card{background:#fff;border:0;border-radius:16px;box-shadow:0 6px 24px #0f255718;overflow:hidden;margin-bottom:14px}
.card-header{background:linear-gradient(120deg,#0f2557,#24468f)!important;color:#fff!important;border-bottom:3px solid #f59e0b;padding:12px 20px;margin:0}
.card.folded>.card-header{background:#fff!important;color:#0f2557!important;border-bottom:0;border-left:6px solid #f59e0b}
.card.folded .card-header *:not(button):not(input){color:#0f2557!important;margin-top:0;margin-bottom:0}
.card-body{padding:18px}
textarea{border:1px solid #cbd5ea!important;border-radius:12px!important;background:#fbfcff;line-height:1.8;padding:14px!important}
textarea:focus{outline:3px solid #f59e0b55;border-color:#24468f!important}
button{border-radius:999px;transition:transform .12s,filter .12s}
button:hover{filter:brightness(1.06);transform:translateY(-1px)}
button:focus-visible,input:focus-visible{outline:3px solid #f59e0b}
.card table th{border-bottom:2px solid #24468f;padding:8px}
.card table td{border-bottom:1px solid #e6eaf2;padding:6px 8px;font-weight:600}
.card table input{border:1px solid #cbd5ea;border-radius:8px}
#vol,.dock{border:0!important;border-radius:14px;box-shadow:0 6px 24px #0f255733;font-size:14px}
.dock a{color:#24468f;margin-left:10px;font-weight:600}`;
  document.head.appendChild(css);
  const tick=document.getElementById('toWord');
  if(tick)tick.closest('div').classList.add('dock');
})();

// numbered and bulleted lists, like Word
(function(){
  const box=document.getElementById('sourceText'); if(!box)return;
  const item=/^([0-9੦-੯]+\. |• )/;
  const digit=c=>c>='੦'&&c<='੯'?c.charCodeAt(0)-0x0A66:+c;
  const value=s=>[...s].reduce((n,c)=>n*10+digit(c),0);
  const write=(n,like)=>/[੦-੯]/.test(like)?String(n).replace(/\d/g,d=>String.fromCharCode(0x0A66+ +d)):String(n);
  const changed=()=>box.dispatchEvent(new Event('input',{bubbles:true}));

  function toggle(kind){
    const v=box.value, a=v.lastIndexOf('\n',box.selectionStart-1)+1;
    let b=v.indexOf('\n',box.selectionEnd); if(b<0)b=v.length;
    const lines=v.slice(a,b).split('\n');
    const has=l=>kind==='bullet'?l.startsWith('• '):/^[0-9੦-੯]+\. /.test(l);
    const off=lines.every(has); let n=0;
    box.setRangeText(lines.map(l=>{const bare=l.replace(item,'');return off?bare:(kind==='bullet'?'• ':(++n)+'. ')+bare;}).join('\n'),a,b,'end');
    box.focus(); changed();
  }
  const mic=document.getElementById('micButton');   // small buttons in the row beside Mic
  for(const [label,title,kind] of [['1.2.3','Numbering','number'],['• ≡','Bullets','bullet']]){
    const b=document.createElement('button'); b.type='button'; b.className=mic.className; b.textContent=label; b.title=title;
    b.onclick=()=>toggle(kind); mic.parentNode.insertBefore(b,mic);
  }

  box.addEventListener('keydown',e=>{   // Enter continues the list; Enter on an empty item ends it
    if(e.key!=='Enter'||e.shiftKey||box.selectionStart!==box.selectionEnd)return;
    const p=box.selectionStart, a=box.value.lastIndexOf('\n',p-1)+1, line=box.value.slice(a,p), m=line.match(item);
    if(!m)return;
    e.preventDefault();
    if(line===m[0])box.setRangeText('',a,p,'end');
    else box.setRangeText('\n'+(m[0]==='• '?'• ':write(value(m[0].slice(0,-2))+1,m[0])+'. '),p,p,'end');
    changed();
  });

  const original=window.cleanDictation;
  if(typeof original!=='function')return;
  window.cleanDictation=heard=>{
    let t=original(heard)||'';
    const at=typeof live!=='undefined'&&live?live.start:box.value.length;   // text before this phrase
    const before=box.value.slice(0,at);
    const found=[...before.matchAll(/(?:^|\n)([0-9੦-੯]+)\. /g)].pop();
    let n=found?value(found[1]):0;
    const start=(mark,pos)=>(pos===0&&(!before||before.endsWith('\n'))?'':'\n')+mark;
    const begin=(words,mark)=>{t=t.replace(new RegExp('(^|\\s)(?:'+words+')(?=$|\\s)[ \\t]*','gi'),mark);};
    begin('ਲਿਸਟ ਬੰਦ|ਲਿਸਟ ਖਤਮ|ਸੂਚੀ ਬੰਦ|list band|end list|stop list','\u0002');
    begin('ਅਗਲਾ ਨੰਬਰ|ਨੰਬਰ ਲਗਾਓ|ਨੰਬਰ ਲਾਓ|ਨੰਬਰ ਲਾਈਨ|ਨੰਬਰਿੰਗ|numbering|number lagao|next number','\u0003');
    begin('ਬੁਲੇਟ ਲਗਾਓ|ਬੁਲੇਟ ਲਾਓ|ਬੁਲੇਟ|ਬੁਲਟ|bullet lagao|bullets|bullet','\u0004');
    // build line by line so Enter carries the list on until it is ended
    let out='';
    const line=()=>(before+out).split('\n').pop();
    const newLine=()=>{if(line()!=='')out=out.replace(/ +$/,'')+'\n';};
    for(const part of t.split(/([\n\u0002\u0003\u0004])/)){
      if(part==='\n'){
        const m=line().match(item);
        if(m&&line()===m[0])continue;   // already on an empty item
        out+='\n'+(m?(m[0]==='• '?'• ':(++n)+'. '):'');
      }else if(part==='\u0002'){
        const m=line().match(item);
        if(m&&line()===m[0]&&out.endsWith(m[0]))out=out.slice(0,-m[0].length); else newLine();
        n=0;
      }else if(part==='\u0003'||part==='\u0004'){
        const m=line().match(item);
        if(m&&line()===m[0])continue;
        newLine(); out+=part==='\u0004'?'• ':(++n)+'. ';
      }else out+=part;
    }
    return out;
  };
})();

// show AnmolLipi on PCs that don't have it: uses AnmolLipi.ttf uploaded beside this page
(function(){
  const css=document.createElement('style');
  css.textContent="@font-face{font-family:'AnmolLipi';src:local('AnmolLipi'),url('AnmolLipi.ttf') format('truetype')}";
  document.head.appendChild(css);
})();

// phones, tablets and Macs
(function(){
  if(!document.querySelector('meta[name="viewport"]')){
    const m=document.createElement('meta'); m.name='viewport'; m.content='width=device-width, initial-scale=1'; document.head.appendChild(m);
  }
  const css=document.createElement('style');
  css.textContent=`
@media (max-width:800px){
  body{padding:8px 8px 90px!important}
  #pageTitle{font-size:19px;padding:12px 14px}
  .card-header{flex-wrap:wrap;gap:8px;padding:10px 12px}
  .card-body{padding:10px;grid-template-columns:1fr!important;flex-direction:column}
  .card-body>*{min-width:0;max-width:100%}
  .card-body *{min-width:0}
  .toolRow,.toolRow>div{flex-wrap:wrap!important;gap:6px}
  .toolRow>:first-child:not(button){flex-basis:100%}
  .toolRow{max-width:100%;justify-content:flex-start!important}
  .toolRow button{flex:0 0 auto}
  #micButton{min-width:96px}
  .card button{min-height:40px}
  textarea{width:100%!important;box-sizing:border-box;font-size:18px!important}
  #fontSelect{max-width:100%}
}`;
  document.head.appendChild(css);

  // Windows desktop only: the Word helper
  const touch=/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)||(/Mac/.test(navigator.platform)&&navigator.maxTouchPoints>1);
  const dock=document.querySelector('.dock');
  if(dock&&(touch||!/Win/.test(navigator.platform)))dock.hidden=true;

  // touch screens have no right-click: a button opens the same suggestions
  const box=document.getElementById('sourceText'), mic=document.getElementById('micButton');
  if(!box||!mic)return;
  mic.parentNode.classList.add('toolRow');
  const head=mic.parentNode.parentNode; if(!head.contains(box))head.classList.add('toolRow');
  const b=document.createElement('button'); b.type='button'; b.className=mic.className; b.textContent='✓ ਸੁਝਾਅ'; b.title='Spelling suggestions for the word at the cursor';
  b.onclick=e=>{
    e.stopPropagation();
    const r=b.getBoundingClientRect();
    box.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:r.left,clientY:r.bottom}));
  };
  mic.parentNode.insertBefore(b,mic);
})();
