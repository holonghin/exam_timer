(function () {
  'use strict';
  const rows = /* JOB_DATA */ [];
  const key = 'exam-timer-c2-10-13-v1';
  let state = GM_getValue(key, { completed: [], skipped: [], current: '', pages: 0, collapsed: false, language: 'zh' });
  state.language ||= 'zh';
  function save() { GM_setValue(key, state); }
  const priority = r => !r.id.startsWith('pages-') || (r.pageCount ?? 0) === Number(state.pages);
  function ordered() {
    const languages = state.language === 'both' ? ['zh','en'] : [state.language];
    return [true,false].flatMap(first => languages.flatMap(lang => rows.filter(r => r.language === lang && priority(r) === first)));
  }
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;right:12px;bottom:12px;z-index:2147483647;width:min(365px,calc(100vw - 24px));font:14px system-ui;color:#172c36;';
  const root = host.attachShadow({mode:'open'});
  root.innerHTML = `<style>
  *{box-sizing:border-box}section{background:#fff;border:1px solid #9aafb7;border-radius:10px;box-shadow:0 4px 24px #0003;padding:12px}
  header{display:flex;justify-content:space-between;align-items:center;gap:8px}button,select{font:inherit;border:1px solid #aebec5;border-radius:5px;padding:6px 8px;background:#fff;color:inherit;cursor:pointer}button:disabled{opacity:.4;cursor:default}
  progress{width:100%;height:10px;accent-color:#187862}p{margin:7px 0}.meta{font-weight:600}.box{white-space:pre-wrap;background:#f2f5f6;padding:9px;max-height:130px;overflow:auto;border-radius:5px;line-height:1.45;user-select:text}.actions{display:flex;flex-wrap:wrap;gap:5px;margin:8px 0}.primary{background:#16664e;color:white;border-color:#16664e}.small{font-size:12px;color:#51636b}code{word-break:break-all} [hidden]{display:none!important}
  </style><section><header><strong>Exam Timer 錄音助手</strong><button id="collapse"></button></header><div id="body">
  <p><span id="count"></span> · <span id="minimum"></span></p><progress id="progress"></progress>
  <label class="small">語言 <select id="language"><option value="zh">中文</option><option value="en">English</option><option value="both">雙語</option></select> 優先頁數 <select id="pages"><option value="0">不指定</option>${Array.from({length:16},(_,i)=>'<option>'+ (i+1)+'</option>').join('')}</select></label>
  <p id="meta" class="meta"></p><div id="text" class="box"></div><div class="actions"><button id="copyText" class="primary">複製文字</button></div>
  <code id="filename"></code><div class="actions"><button id="copyName">複製檔名</button><button id="prev">上一段</button><button id="next">下一段</button></div>
  <div class="actions"><button id="done" class="primary">標記完成</button><button id="skip">跳過</button><button id="pending">回到未完成</button></div>
  <p class="small">自行貼上、選聲音、驗證、轉換及下載。下載後才標記；最終以本機匯入驗證為準。</p>
  <p id="notice" aria-live="polite" class="small"></p><button id="reset">重設進度</button></div></section>`;
  const $ = id => root.getElementById(id);
  let current;
  function show() {
    const list = ordered();
    current = list.find(r => r.id === state.current) || list[0];
    state.current = current.id;
    const i = list.indexOf(current);
    const completed = list.filter(r => state.completed.includes(r.id)).length;
    const minimum=list.filter(priority).length;
    $('count').textContent = (i+1)+' / '+list.length+' · 完成 '+completed+'（總 '+state.completed.length+'/'+rows.length+'）';
    $('minimum').textContent = '必需 '+list.slice(0,minimum).filter(r=>state.completed.includes(r.id)).length+'/'+minimum;
    $('progress').max=list.length; $('progress').value=completed;
    $('pages').value=state.pages; $('language').value=state.language;
    $('meta').textContent = (i<minimum?'優先 · ':'備用 · ')+(current.language==='zh'?'中文':'English')+' · '+current.voice+' ('+current.voiceId+')';
    $('text').textContent=current.text; $('filename').textContent=current.path;
    $('prev').disabled=i===0; $('next').disabled=i===list.length-1;
    $('done').textContent=state.completed.includes(current.id)?'取消完成':'標記完成';
    $('notice').textContent=state.completed.includes(current.id)?'已標記完成':state.skipped.includes(current.id)?'已跳過，尚未完成':'';
    $('body').hidden=state.collapsed; $('collapse').textContent=state.collapsed?'展開':'收合'; save();
  }
  function move(offset) {
    const list=ordered(); const i=list.findIndex(r=>r.id===current.id);
    state.current=list[Math.min(list.length-1,Math.max(0,i+offset))].id; show();
  }
  function advance() {
    const list=ordered(), i=list.findIndex(r=>r.id===current.id);
    const next=[...list.slice(i+1),...list.slice(0,i+1)].find(r=>!state.completed.includes(r.id)&&!state.skipped.includes(r.id));
    if(next) state.current=next.id;
    show();
  }
  $('copyText').onclick=()=>{GM_setClipboard(current.text,'text');$('notice').textContent='已複製文字';};
  $('copyName').onclick=()=>{GM_setClipboard(current.path,'text');$('notice').textContent='已複製檔名';};
  $('prev').onclick=()=>move(-1); $('next').onclick=()=>move(1);
  $('done').onclick=()=>{
    if(state.completed.includes(current.id)){state.completed=state.completed.filter(id=>id!==current.id);show();return;}
    state.completed.push(current.id);state.skipped=state.skipped.filter(id=>id!==current.id);advance();
  };
  $('skip').onclick=()=>{if(!state.skipped.includes(current.id))state.skipped.push(current.id);advance();};
  $('pending').onclick=()=>{state.skipped=[];const row=ordered().find(r=>!state.completed.includes(r.id));if(row)state.current=row.id;show();};
  $('pages').onchange=()=>{state.pages=Number($('pages').value);const row=ordered().find(r=>!state.completed.includes(r.id));if(row)state.current=row.id;show();};
  $('language').onchange=()=>{state.language=$('language').value;const row=ordered().find(r=>!state.completed.includes(r.id));state.current=row?.id||'';show();};
  $('reset').onclick=()=>{if(window.confirm('清除本助手的所有完成及跳過標記？本機音檔不會刪除。')){state={completed:[],skipped:[],current:'',pages:state.pages,collapsed:false,language:state.language};show();}};
  $('collapse').onclick=()=>{state.collapsed=!state.collapsed;show();};
  document.body.append(host); show();
})();
