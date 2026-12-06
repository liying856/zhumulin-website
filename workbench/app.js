/* ============== 基础工具 ============== */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const STORE_PREFIX = 'anlan_';
function store(key, val){
  const k = STORE_PREFIX + key;
  if(val === undefined) { try { return JSON.parse(localStorage.getItem(k)); } catch(e){ return null; } }
  localStorage.setItem(k, JSON.stringify(val));
  return val;
}
function today(){ const d=new Date(); return d.toISOString().slice(0,10); }
function uid(){ return Date.now().toString(36)+Math.random().toString(36).slice(2,6); }
function toast(msg){ const t=$('#toast'); t.textContent=msg; t.classList.add('show'); clearTimeout(t._t); t._t=setTimeout(()=>t.classList.remove('show'),1800); }
function esc(s){ return String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }

/* 周一日期（用作周键） */
function mondayOf(d){ const x=new Date(d); const day=(x.getDay()+6)%7; x.setDate(x.getDate()-day); x.setHours(0,0,0,0); return x; }
function addDays(d,n){ const x=new Date(d); x.setDate(x.getDate()+n); return x; }
function fmt(d){ return d.toISOString().slice(0,10); }
function weekRange(mon){ const s=fmt(mon), e=fmt(addDays(mon,6)); return s+' ~ '+e; }

/* ============== 导航 ============== */
$$('#navList li').forEach(li=>{
  li.addEventListener('click',()=>{
    $$('#navList li').forEach(x=>x.classList.remove('active'));
    li.classList.add('active');
    const tab=li.dataset.tab;
    $$('.panel').forEach(p=>p.classList.remove('active'));
    $('#panel-'+tab).classList.add('active');
    if(tab==='news') loadNews();
    if(tab==='review') renderReview();
  });
});
$('#navDate').textContent = today().slice(5);

/* ============== 1. 习惯养成 ============== */
// 喝水
let water = store('water') || {last:'',streak:0};
function renderWater(){
  $('#waterCheck').checked = (water.last===today());
  $('#waterStreak').textContent = water.streak;
  $('#waterHint').textContent = water.last===today() ? '今天已完成 ✓' : '勾选完成今天的打卡';
}
$('#waterCheck').addEventListener('change',e=>{
  if(e.target.checked){
    const y = addDays(new Date(),-1).toISOString().slice(0,10);
    water.streak = (water.last===y) ? water.streak+1 : 1;
    water.last = today();
  } else {
    water.streak = Math.max(0, water.streak-1);
    water.last = '';
  }
  store('water',water); renderWater();
});

// 英语 TVB（按周）
function curWeekKey(){ return fmt(mondayOf(new Date())); }
let tvb = store('tvb') || {};
function renderTvb(){
  const wk=curWeekKey();
  $('#tvbCheck').checked = !!tvb[wk];
  $('#tvbWeekLabel').textContent = '本周 '+weekRange(mondayOf(new Date())).split(' ')[0];
}
$('#tvbCheck').addEventListener('change',e=>{
  const wk=curWeekKey();
  if(e.target.checked) tvb[wk]=true; else delete tvb[wk];
  store('tvb',tvb); renderTvb();
});

// 英语音频计时
let audio = store('audio') || {};
let timer=null, secs=0;
function renderAudio(){
  const d=today(); const arr=audio[d]||[];
  $('#audioCount').textContent = arr.length;
  const total=Math.round(arr.reduce((a,b)=>a+b,0)/60);
  $('#audioTotal').textContent = total;
  const ok = arr.some(s=>s>=180);
  $('#audioDone').innerHTML = (arr.length>=1 && ok) ? '✅ <b>今日达标</b>（≥1次且单次≥3分钟）' : (arr.length? '⚠️ 还差：需至少一次满 3 分钟' : '');
}
$('#audioStart').addEventListener('click',()=>{
  if(timer) return;
  secs=0; $('#audioTimer').textContent='00:00';
  $('#audioStart').disabled=true; $('#audioStop').disabled=false;
  timer=setInterval(()=>{ secs++; const m=String(Math.floor(secs/60)).padStart(2,'0'); const s=String(secs%60).padStart(2,'0'); $('#audioTimer').textContent=m+':'+s; },1000);
});
$('#audioStop').addEventListener('click',()=>{
  if(!timer) return; clearInterval(timer); timer=null;
  const d=today(); audio[d]=audio[d]||[]; audio[d].push(secs);
  store('audio',audio); $('#audioStart').disabled=false; $('#audioStop').disabled=true;
  renderAudio(); toast('已记录本次 '+Math.round(secs/60)+' 分钟');
});

// 博客学习
let blogs = store('blogs') || [];
function renderBlogs(){
  $('#blogList').innerHTML = blogs.map(b=>`<li class="${b.done?'done':''}"><label class="checkbox" style="flex:1"><input type="checkbox" data-id="${b.id}" ${b.done?'checked':''}><span class="txt">${esc(b.title)}</span></label><span class="del" data-del="${b.id}">✕</span></li>`).join('');
  $$('#blogList input').forEach(c=>c.addEventListener('change',e=>{ const b=blogs.find(x=>x.id==e.target.dataset.id); b.done=e.target.checked; store('blogs',blogs); renderBlogs(); }));
  $$('#blogList .del').forEach(x=>x.addEventListener('click',e=>{ blogs=blogs.filter(b=>b.id!=e.target.dataset.del); store('blogs',blogs); renderBlogs(); }));
}
$('#blogAdd').addEventListener('click',()=>{ const v=$('#blogInput').value.trim(); if(!v) return; blogs.unshift({id:uid(),title:v,done:false}); store('blogs',blogs); $('#blogInput').value=''; renderBlogs(); });

/* ============== 2. 学习 ============== */
const DAYS=['一','二','三','四','五','六','日'];
const SLOTS=['第1-2节','第3-4节','第5-6节','第7-8节'];
let tt = store('timetable') || {};
/* 学期周次：默认手动模式；设置了“第1周周一”日期后自动推算 */
let semStart = store('semStart') || '';
let weekNo = store('weekNo') || 14;
function calcWeekNo(){
  if(!semStart) return weekNo;
  const s=new Date(semStart+'T00:00:00'), t=new Date(today()+'T00:00:00');
  return Math.max(1, Math.floor((t-s)/6048e5)+1);
}
function renderWeekBar(){
  const n=calcWeekNo();
  $('#weekBar').innerHTML =
    `<span class="week-no">第 ${n} 周</span>`+
    (semStart?`<span class="hint">自动推算（第1周周一：${semStart}）</span>`:'')+
    `<a href="#" id="weekEdit">${semStart?'改起始日':'改周数'}</a>`+
    (semStart?`<a href="#" id="weekManual">改用手动</a>`:`<a href="#" id="weekAuto">自动推算</a>`);
  $('#weekEdit').addEventListener('click',e=>{
    e.preventDefault();
    if(semStart){ const v=prompt('第 1 周的周一日期（YYYY-MM-DD）：',semStart); if(v&&v.trim()){ semStart=v.trim(); store('semStart',semStart); } }
    else { const v=prompt('当前是第几周？',weekNo); if(v&&+v>0){ weekNo=Math.floor(+v); store('weekNo',weekNo); } }
    renderWeekBar();
  });
  const t2=document.getElementById('weekAuto')||document.getElementById('weekManual');
  if(t2) t2.addEventListener('click',e=>{
    e.preventDefault();
    if(semStart){ semStart=''; store('semStart',''); }
    else { const v=prompt('第 1 周的周一日期（YYYY-MM-DD）：'); if(v&&v.trim()){ semStart=v.trim(); store('semStart',semStart); } }
    renderWeekBar();
  });
}
function renderTT(){
  let h='<div class="tt-cell head">节</div>'+DAYS.map(d=>`<div class="tt-cell head">${d}</div>`).join('');
  SLOTS.forEach((sl,i)=>{
    h+=`<div class="tt-cell time">${sl}</div>`;
    DAYS.forEach((d,di)=>{
      const key=di+'-'+i; const v=tt[key]||'';
      h+=`<div class="tt-cell ${v?'filled':''}" data-k="${key}">${esc(v)}</div>`;
    });
  });
  $('#timetable').innerHTML=h;
  $$('#timetable .tt-cell[data-k]').forEach(c=>c.addEventListener('click',()=>{
    const k=c.dataset.k; const v=prompt('输入该时段课程（留空清空）：', tt[k]||''); if(v===null) return;
    if(v.trim()==='') delete tt[k]; else tt[k]=v.trim(); store('timetable',tt); renderTT();
  }));
}
// 每日预习复习（按天独立）
let reviews = store('reviews') || {};
function renderReviews(){
  const d=today(); const list=reviews[d]||[];
  const wd=['日','一','二','三','四','五','六'][new Date().getDay()];
  $('#studyRemind').textContent = `今天是周${wd}，记得根据下方课表做预习 / 复习。`;
  $('#revList').innerHTML = list.map(r=>`<li class="${r.done?'done':''}"><label class="checkbox" style="flex:1"><input type="checkbox" data-id="${r.id}" ${r.done?'checked':''}><span class="txt">${esc(r.text)}</span></label><span class="del" data-del="${r.id}">✕</span></li>`).join('') || '<p class="hint">还没有安排，添加今天的预习/复习项。</p>';
  $$('#revList input').forEach(c=>c.addEventListener('change',e=>{ const r=reviews[d].find(x=>x.id==e.target.dataset.id); r.done=e.target.checked; store('reviews',reviews); renderReviews(); }));
  $$('#revList .del').forEach(x=>x.addEventListener('click',e=>{ reviews[d]=reviews[d].filter(r=>r.id!=e.target.dataset.del); store('reviews',reviews); renderReviews(); }));
}
$('#revAdd').addEventListener('click',()=>{ const v=$('#revInput').value.trim(); if(!v) return; const d=today(); reviews[d]=reviews[d]||[]; reviews[d].unshift({id:uid(),text:v,done:false}); store('reviews',reviews); $('#revInput').value=''; renderReviews(); });
// 物理公式
let formulas = store('formulas') || [];
function renderFormulas(){
  $('#formulaList').innerHTML = formulas.map(f=>`<li><span class="txt"><b>${esc(f.title)}</b>：${esc(f.expr)}</span><span class="del" data-del="${f.id}">✕</span></li>`).join('');
  $$('#formulaList .del').forEach(x=>x.addEventListener('click',e=>{ formulas=formulas.filter(f=>f.id!=e.target.dataset.del); store('formulas',formulas); renderFormulas(); }));
}
$('#formulaAdd').addEventListener('click',()=>{ const t=$('#formulaTitle').value.trim(), e=$('#formulaExpr').value.trim(); if(!t||!e) return; formulas.unshift({id:uid(),title:t,expr:e}); store('formulas',formulas); $('#formulaTitle').value=''; $('#formulaExpr').value=''; renderFormulas(); });

/* ============== 3. 健身 ============== */
let fit = store('fit') || {};
function renderFit(){
  const wk=curWeekKey(); const d=fit[wk]||{run:0,rope:0};
  $('#runCount').textContent=d.run; $('#ropeCount').textContent=d.rope;
  const pct=Math.min(100, Math.round((d.run+d.rope)/6*100));
  $('#fitBar').style.width=pct+'%';
  $('#fitWeekLabel').textContent='本周（'+weekRange(mondayOf(new Date())).split(' ')[0]+'）目标：跑步≥3、跳绳≥3';
  $('#fitHint').textContent = (d.run>=3&&d.rope>=3)?'🎉 本周目标已达成！':((d.run+d.rope)+'/6 次，继续加油');
}
$('#runAdd').addEventListener('click',()=>{ const wk=curWeekKey(); fit[wk]=fit[wk]||{run:0,rope:0}; fit[wk].run++; store('fit',fit); renderFit(); });
$('#ropeAdd').addEventListener('click',()=>{ const wk=curWeekKey(); fit[wk]=fit[wk]||{run:0,rope:0}; fit[wk].rope++; store('fit',fit); renderFit(); });

/* ============== 4. 工作 ============== */
let todos = store('todos') || [];
let todoFilter='today';
const PRI_ORDER={高:0,中:1,低:2};
function renderTodos(){
  const d=today();
  let list=todos.slice();
  if(todoFilter==='today') list=list.filter(t=>(t.due===d || (t.due && t.due<d && !t.done)));
  else if(todoFilter==='active') list=list.filter(t=>!t.done);
  else if(todoFilter==='done') list=list.filter(t=>t.done);
  list.sort((a,b)=>PRI_ORDER[a.pri]-PRI_ORDER[b.pri] || (a.due||'').localeCompare(b.due||''));
  $('#todoList').innerHTML = list.map(t=>`<li class="${t.done?'done':''}">
    <label class="checkbox" style="flex:1"><input type="checkbox" data-id="${t.id}" ${t.done?'checked':''}><span class="txt">${esc(t.text)}</span></label>
    <span class="pri ${t.pri}">${t.pri}</span>
    <span class="hint">${t.due?('📅'+t.due):''}</span>
    <span class="del" data-del="${t.id}">✕</span></li>`).join('') || '<p class="hint">暂无任务。</p>';
  $$('#todoList input').forEach(c=>c.addEventListener('change',e=>{ const t=todos.find(x=>x.id==e.target.dataset.id); t.done=e.target.checked; store('todos',todos); renderTodos(); }));
  $$('#todoList .del').forEach(x=>x.addEventListener('click',e=>{ todos=todos.filter(t=>t.id!=e.target.dataset.del); store('todos',todos); renderTodos(); }));
}
$$('#todoTabs .tab').forEach(b=>b.addEventListener('click',()=>{ $$('#todoTabs .tab').forEach(x=>x.classList.remove('active')); b.classList.add('active'); todoFilter=b.dataset.f; renderTodos(); }));
$('#todoAdd').addEventListener('click',()=>{ const v=$('#todoText').value.trim(); if(!v) return; todos.unshift({id:uid(),text:v,pri:$('#todoPri').value,due:$('#todoDue').value||'',done:false}); store('todos',todos); $('#todoText').value=''; renderTodos(); });

/* ============== 5. 新闻热点 ============== */
const NEWS_SRC=[
  {name:'中新网·滚动', url:'https://www.chinanews.com.cn/rss/scroll-news.xml'},
  {name:'中新网·财经', url:'https://www.chinanews.com.cn/rss/finance.xml'},
  {name:'中新网·社会', url:'https://www.chinanews.com.cn/rss/society.xml'},
  {name:'中新网·国际', url:'https://www.chinanews.com.cn/rss/world.xml'},
  {name:'中新网·体育', url:'https://www.chinanews.com.cn/rss/sports.xml'}
];
const NEWS_FALLBACK=[
  {title:'（离线示例）今日要闻请联网刷新', src:'示例', link:'#'},
  {title:'（离线示例）央视/人民网/新华网 RSS', src:'示例', link:'#'}
];
let newsCache = store('news') || null;
function rotate(items){
  const seed=new Date().getDate();
  const a=items.slice();
  for(let i=0;i<a.length;i++){ const j=(i+seed)%a.length; [a[i],a[j]]=[a[j],a[i]]; }
  return a.slice(0,15);
}
function renderNews(items, fromCache){
  $('#newsList').innerHTML = items.map(n=>`<div class="news-item"><a href="${esc(n.link)}" target="_blank" rel="noopener">${esc(n.title)}</a><div class="news-src">来源：${esc(n.src)}</div></div>`).join('');
  $('#newsDate').textContent='更新于 '+today()+(fromCache?'（缓存）':'');
}
function loadNews(manual){
  // 先显示已有新闻，避免抓取时空白；然后后台自动抓最新替换
  if(newsCache && newsCache.items) renderNews(newsCache.items, true);
  $('#newsNote').textContent='正在自动更新最新新闻…';
  // 主通道：rss2json 公共转换服务，打开页面即抓最新新闻，不依赖电脑或定时任务
  const proxies = NEWS_SRC.map(s=>'https://api.rss2json.com/v1/api.json?rss_url='+encodeURIComponent(s.url));
  Promise.all(proxies.map(u=>fetch(u).then(r=>r.json()).catch(()=>({items:[]})))).then(results=>{
    const collected=[];
    results.forEach((data,i)=>{
      ((data&&data.items)||[]).slice(0,8).forEach(it=>{
        const title=(it.title||'').trim(), link=(it.link||'').trim();
        if(title&&link) collected.push({title, src:NEWS_SRC[i].name, link});
      });
    });
    if(collected.length){ const rotated=rotate(collected); newsCache={date:today(),items:rotated}; store('news',newsCache); renderNews(rotated,false); $('#newsNote').textContent='已自动更新 '+collected.length+' 条 · '+new Date().toTimeString().slice(0,5)+'，每天打开自动换。'; if(manual) toast('已更新 '+collected.length+' 条新闻'); }
    else throw new Error('empty');
  }).catch(()=>{
    // 兜底：读随页面发布的 news.json
    fetch('news.json?t='+Date.now()).then(r=>r.ok?r.json():Promise.reject()).then(data=>{
      const items=(data&&data.items)||[];
      if(items.length){ const rotated=rotate(items); newsCache={date:today(),items:rotated}; store('news',newsCache); renderNews(rotated,false); $('#newsNote').textContent='更新于 '+(data.updated||today())+'（离线备份）。'; if(manual) toast('已更新 '+items.length+' 条（备份）'); }
      else throw new Error('empty');
    }).catch(()=>{ renderNews(newsCache?newsCache.items:NEWS_FALLBACK, !newsCache); $('#newsNote').textContent='当前网络无法读取新闻，显示缓存或示例。'; if(manual) toast('网络不通，显示缓存新闻'); });
  });
}
$('#newsRefresh').addEventListener('click',()=>{ toast('正在刷新新闻…'); loadNews(true); });

/* ============== 公众号收藏 ============== */
let wxFavs = store('wxFavs') || [];
function renderWxFavs(){
  const box=$('#wxList'); if(!box) return;
  box.innerHTML = wxFavs.length ? wxFavs.map((w,i)=>`<div class="news-item"><a href="${esc(w.link)}" target="_blank" rel="noopener">${esc(w.title)}</a>${w.note?`<div class="news-src">${esc(w.note)}</div>`:''}<div style="margin-top:6px"><button class="btn ghost sm wx-del" data-i="${i}">删除</button></div></div>`).join('') : '<p class="hint">还没有收藏的推文</p>';
  $$('#wxList .wx-del').forEach(b=>b.addEventListener('click',e=>{ wxFavs.splice(+e.target.dataset.i,1); store('wxFavs',wxFavs); renderWxFavs(); }));
}
$('#wxAdd').addEventListener('click',()=>{
  const title=$('#wxTitle').value.trim(), link=$('#wxLink').value.trim(), note=$('#wxNote').value.trim();
  if(!title||!link){ toast('标题和链接都要填'); return; }
  if(!/^https?:\/\//.test(link)){ toast('链接要以 https:// 开头'); return; }
  wxFavs.unshift({title,link,note}); store('wxFavs',wxFavs);
  $('#wxTitle').value=''; $('#wxLink').value=''; $('#wxNote').value='';
  renderWxFavs(); toast('已收藏');
});
renderWxFavs();

/* ============== 6. 自媒体（小红书） ============== */
let xhs = store('xhs');
if(!xhs){
  xhs=[
    {id:uid(),title:'小红书 WAIC2026：RED Skill 与 Vibe Coding 火了', cat:'AI', summary:'站内超 7300 个原创 Skill，每月 4-5 万 Vibe Coding 作品，科技内容同比增长 100%+。年轻人用 AI 做能用的小工具成新潮流。', link:''},
    {id:uid(),title:'AI 副业 3 个爆款方向：干货教程 / 经验分享 / 产品测评', cat:'AI', summary:'干货教程收藏高吸粉快；经验分享真实易共鸣；产品测评变现强。内容要有个人风格，AI 只是助手。', link:''},
    {id:uid(),title:'电工考点：欧姆定律 I=U/R 与串并联核心', cat:'电工', summary:'串联 I 等 U 相加，并联 U 等 I 相加；电功率 P=UI；额定/实际功率先算电阻。易错点：导电≠带电。', link:''},
    {id:uid(),title:'电学易错速记：滑变“一上一下”、电表“正进负出”', cat:'电工', summary:'电流表当导线、电压表当开路；滑动变阻器近小远大；多次测量测电阻求平均、测功率不能平均。', link:''},
    {id:uid(),title:'物理学习模板：基础概念→公式→错题分析', cat:'物理', summary:'先吃透概念与公式，再规范解题步骤，最后做错题归因。物理不在于刷题，在于吃透规律。', link:''},
    {id:uid(),title:'计算机小白入门：先搞懂“什么是程序”', cat:'计算机', summary:'程序=一步步指令；用 Python 写第一行 print(\'hello\') 建立直觉，再学变量与循环。', link:''}
  ];
  store('xhs',xhs);
}
/* 给预填热点补小红书站内搜索链接：点开=该话题在小红书的搜索结果页 */
const XHS_SEARCH = k => 'https://www.xiaohongshu.com/search_result?keyword=' + encodeURIComponent(k);
const XHS_KW = [
  ['WAIC2026', 'Vibe Coding RED Skill'],
  ['AI 副业', 'AI副业 干货教程'],
  ['欧姆定律', '欧姆定律 串并联'],
  ['电学易错', '物理 电学 易错点'],
  ['物理学习模板', '物理学习方法 错题'],
  ['计算机小白', '编程入门 Python']
];
// 统一规则：凡是链接为空或不是真小红书链接，都改跳小红书站内搜索（覆盖旧数据/手动乱填的链接）
function goodXhsLink(x){
  const raw=(x.link||'').trim();
  if(/xiaohongshu\.com|xhslink\.com/i.test(raw)) return raw; // 用户填的真实小红书链接照用
  const kw=(XHS_KW.find(k=>x.title.includes(k[0]))||[])[1] || x.title;
  return XHS_SEARCH(kw);
}
xhs = xhs.map(x => Object.assign({}, x, { link: goodXhsLink(x) }));
store('xhs',xhs);
function xhsBreak(x){
  // 模板化拆解（非真实 AI，基于规则给出结构建议）
  const t=x.title||''; const len=t.length;
  const titleScore = (len>=12&&len<=20)?'优':(len>6?'中':'偏弱');
  const hasNum = /\d/.test(t);
  const hasEmoji = /\p{Extended_Pictographic}/u.test(t);
  const dim=[
    ['标题吸引力', titleScore+'（长度'+(len)+'字'+(hasNum?'，含数字✔':'')+(hasEmoji?'，含表情✔':'')+'）'],
    ['封面/首图', '建议：高清、有对比或结果图，前 3 秒抓眼球'],
    ['痛点切入', '建议：开头抛“你是不是也…”，制造共鸣'],
    ['结构清晰度', '建议：分点+小标题，手机阅读友好'],
    ['互动钩子', '建议：结尾抛问题/留作业，引导评论收藏'],
    ['标签布局', '建议：1 个大类+2-3 个长尾，如 #'+x.cat+'学习']
  ];
  const tip = titleScore==='优'?'标题不错，保持。':(hasNum?'可加入具体数字提升点击。':'标题偏短，补充具体收益/数字更易爆。');
  return `<div class="card" style="margin-top:10px"><div class="sub-title2">🔍 爆款拆解（模板分析）</div>
    <ul class="list">${dim.map(d=>`<li><span class="txt"><b>${d[0]}</b>：${d[1]}</span></li>`).join('')}</ul>
    <p class="hint">💡 ${tip}</p>
    <p class="hint">说明：此为模板化结构拆解，并非真实 AI 模型。要更精准请人工精读原文。</p></div>`;
}
function renderXhs(){
  $('#xhsList').innerHTML = xhs.map(x=>`<li><span class="txt"><span class="pri ${x.cat==='AI'?'高':(x.cat==='物理'?'中':'低')}">${x.cat}</span> <b>${esc(x.title)}</b><br><span style="font-size:12px;color:var(--text-soft)">${esc(x.summary)}</span><br><a href="${esc(goodXhsLink(x))}" target="_blank" rel="noopener" style="color:var(--green-deep);font-size:12px">🔗 打开小红书</a></span><span style="display:flex;flex-direction:column;gap:6px"><button class="btn sm" data-break="${x.id}">拆解</button><span class="del" data-del="${x.id}">✕</span></span></li>`).join('');
  $$('#xhsList [data-break]').forEach(b=>b.addEventListener('click',e=>{ const x=xhs.find(y=>y.id==e.target.dataset.break); const box=xhsBreak(x); const old=$('#xhsBreakBox'); if(old) old.remove(); const div=document.createElement('div'); div.id='xhsBreakBox'; div.innerHTML=box; $('#panel-media').appendChild(div); div.scrollIntoView({behavior:'smooth'}); }));
  $$('#xhsList .del').forEach(s=>s.addEventListener('click',e=>{ xhs=xhs.filter(y=>y.id!=e.target.dataset.del); store('xhs',xhs); renderXhs(); }));
}
$('#xhsAdd').addEventListener('click',()=>{ const t=$('#xhsTitle').value.trim(); if(!t) return; xhs.unshift({id:uid(),title:t,cat:$('#xhsCat').value,summary:'（手动添加）',link:$('#xhsLink').value.trim()}); store('xhs',xhs); $('#xhsTitle').value=''; $('#xhsLink').value=''; renderXhs(); });

/* ============== 7. 心情日记 ============== */
let moods = store('moods') || {};
let curMood='🙂';
$$('#moodPick button').forEach(b=>b.addEventListener('click',()=>{ $$('#moodPick button').forEach(x=>x.classList.remove('sel')); b.classList.add('sel'); curMood=b.dataset.m; }));
$('#moodPick button[data-m="🙂"]').classList.add('sel');
$('#moodSave').addEventListener('click',()=>{ const d=today(); moods[d]={mood:curMood,text:$('#moodText').value.trim()}; store('moods',moods); renderMoods(); toast('已保存 '+d+' 的心情'); });
function renderMoods(){
  const list=Object.keys(moods).sort().reverse();
  $('#moodList').innerHTML = list.map(d=>`<li><span class="txt">${moods[d].mood} <b>${d}</b><br><span style="font-size:13px">${esc(moods[d].text)||'<i>无文字</i>'}</span></span></li>`).join('') || '<p class="hint">还没有记录。</p>';
  if(moods[today()]){ curMood=moods[today()].mood; $('#moodText').value=moods[today()].text; $$('#moodPick button').forEach(x=>x.classList.toggle('sel',x.dataset.m===curMood)); }
}

/* ============== 8. 记账 ============== */
let ledger = store('ledger') || [];
$('#lgDate').value=today();
function renderLedger(){
  ledger.sort((a,b)=>b.date.localeCompare(a.date));
  const cur=ledger.filter(r=>r.date.startsWith(today().slice(0,7)));
  const inc=cur.filter(r=>r.type==='收入').reduce((a,b)=>a+b.amt,0);
  const out=cur.filter(r=>r.type==='支出').reduce((a,b)=>a+b.amt,0);
  $('#ledgerSummary').innerHTML=`<div class="box"><div class="n n-in">¥${inc.toFixed(2)}</div><div class="l">${today().slice(0,7)} 收入</div></div><div class="box"><div class="n n-out">¥${out.toFixed(2)}</div><div class="l">${today().slice(0,7)} 支出</div></div><div class="box"><div class="n">${ledger.length}</div><div class="l">总笔数</div></div>`;
  $('#ledgerList').innerHTML = ledger.slice(0,200).map(r=>`<li><span class="txt">${r.date} · <b>${r.type}</b> · ${esc(r.cat)} · ¥${r.amt.toFixed(2)}${r.note?'（'+esc(r.note)+'）':''}</span><span class="del" data-del="${r.id||r.date+r.cat+r.amt}">✕</span></li>`).join('');
  $$('#ledgerList .del').forEach(s=>s.addEventListener('click',e=>{ const k=e.target.dataset.del; ledger=ledger.filter(r=>(r.id||r.date+r.cat+r.amt)!==k); store('ledger',ledger); renderLedger(); }));
}
$('#lgAdd').addEventListener('click',()=>{ const date=$('#lgDate').value||today(); const type=$('#lgType').value; const cat=$('#lgCat').value.trim(); const amt=parseFloat($('#lgAmt').value); const note=$('#lgNote').value.trim(); if(!cat||isNaN(amt)){ toast('请填分类和金额'); return; } ledger.unshift({id:uid(),date,type,cat,amt,note}); store('ledger',ledger); $('#lgCat').value=''; $('#lgAmt').value=''; $('#lgNote').value=''; renderLedger(); toast('已记一笔'); });

/* ============== 9. 每周复盘（树木成长） ============== */
let review = store('review') || {};
let reviewWeek = fmt(mondayOf(new Date()));
function treeSVG(pct){
  pct=Math.max(0,Math.min(100,pct));
  const leaves=Math.round(pct/10);
  const pos=[[110,70],[80,92],[140,92],[96,58],[124,58],[70,116],[150,116],[110,98],[90,122],[130,122]];
  let s=`<svg width="220" height="240" viewBox="0 0 220 240">`;
  s+=`<ellipse cx="110" cy="226" rx="72" ry="12" fill="#cfe6d4"/>`;
  s+=`<rect x="102" y="150" width="16" height="72" rx="6" fill="#9c6b3f"/>`;
  s+=`<circle cx="110" cy="118" r="${50+pct*0.18}" fill="#bfe6c6"/>`;
  for(let i=0;i<leaves;i++){ const[x,y]=pos[i]; s+=`<circle cx="${x}" cy="${y}" r="13" fill="#5bb56f"/>`; }
  s+=`<text x="110" y="245" text-anchor="middle" font-size="13" fill="#4a9d63">完成度 ${pct}%</text>`;
  s+=`</svg>`;
  return s;
}
function renderReview(){
  if(!review[reviewWeek]) review[reviewWeek]={plan:'',actual:'',items:[]};
  // 周选择器
  const cur=fmt(mondayOf(new Date()));
  $('#weekPick').innerHTML=`<button data-w="${fmt(addDays(mondayOf(new Date()),-7))}">← 上周</button><button data-w="${cur}" class="${reviewWeek===cur?'active':''}">本周</button><button data-w="${fmt(addDays(mondayOf(new Date()),7))}">下周 →</button><span class="hint" style="align-self:center">${weekRange(mondayOf(reviewWeek))}</span>`;
  $$('#weekPick button').forEach(b=>b.addEventListener('click',()=>{ reviewWeek=b.dataset.w; renderReview(); }));
  const d=review[reviewWeek]||{plan:'',actual:'',items:[]};
  $('#reviewPlan').value=d.plan||''; $('#reviewActual').value=d.actual||'';
  const items=d.items||[];
  const done=items.filter(i=>i.actual).length;
  const pct= items.length? Math.round(done/items.length*100) : (d.actual&&d.actual.trim()?50:0);
  $('#treeWrap').innerHTML=treeSVG(pct);
  $('#reviewBar').style.width=pct+'%';
  $('#reviewPct').textContent='🌱 计划 '+items.length+' 项，实际完成 '+done+' 项 → '+pct+'%'+(pct>=100?'（小树长成啦！）':pct>=60?'（茁壮成长中）':'（还需努力）');
  $('#revItemList').innerHTML=items.map(i=>`<li><span class="txt">${esc(i.name)}</span><span style="display:flex;gap:8px;align-items:center"><label class="checkbox"><input type="checkbox" data-k="plan" data-id="${i.id}" ${i.plan?'checked':''}><span style="font-size:12px">计划</span></label><label class="checkbox"><input type="checkbox" data-k="actual" data-id="${i.id}" ${i.actual?'checked':''}><span style="font-size:12px">实际</span></label><span class="del" data-del="${i.id}">✕</span></span></li>`).join('') || '<p class="hint">还没有关键事项，添加后小树会随完成度成长。</p>';
  $$('#revItemList input').forEach(c=>c.addEventListener('change',e=>{ const it=review[reviewWeek].items.find(x=>x.id==e.target.dataset.id); it[e.target.dataset.k]=e.target.checked; store('review',review); renderReview(); }));
  $$('#revItemList .del').forEach(s=>s.addEventListener('click',e=>{ review[reviewWeek].items=review[reviewWeek].items.filter(x=>x.id!=e.target.dataset.del); store('review',review); renderReview(); }));
}
$('#revItemAdd').addEventListener('click',()=>{ const v=$('#revItemName').value.trim(); if(!v) return; review[reviewWeek]=review[reviewWeek]||{plan:'',actual:'',items:[]}; review[reviewWeek].items.push({id:uid(),name:v,plan:false,actual:false}); store('review',review); $('#revItemName').value=''; renderReview(); });
$('#reviewSave').addEventListener('click',()=>{ review[reviewWeek]=review[reviewWeek]||{items:[]}; review[reviewWeek].plan=$('#reviewPlan').value; review[reviewWeek].actual=$('#reviewActual').value; store('review',review); toast('已保存本周复盘'); renderReview(); });

/* ============== 初始化 ============== */
renderWater(); renderTvb(); renderAudio(); renderBlogs();
renderTT(); renderWeekBar(); renderReviews(); renderFormulas();
renderFit(); renderTodos(); renderXhs(); renderMoods(); renderLedger();
loadNews();
// 跨天自动更新：页面开着过夜、或隔天再切回来，日期变了就自动抓最新
document.addEventListener('visibilitychange',()=>{ if(!document.hidden && newsCache && newsCache.date!==today()) loadNews(); });

/* 注册 Service Worker（仅 http/https 下生效，用于离线 & 添加到主屏幕） */
if('serviceWorker' in navigator && location.protocol.startsWith('http')){
  navigator.serviceWorker.register('sw.js').then(reg=>{
    reg.addEventListener('updatefound',()=>{
      const nw=reg.installing;
      nw.addEventListener('statechange',()=>{
        if(nw.state==='installed' && navigator.serviceWorker.controller && !sessionStorage.getItem('anlan_reloaded')){
          sessionStorage.setItem('anlan_reloaded','1');
          location.reload();
        }
      });
    });
  }).catch(()=>{});
}
