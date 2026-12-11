'use strict';

/* ---------- data ---------- */
const AGENTS = [
  {id:'amir',    name:'أمير',   role:'مدير المكتب',    desc:'يقسّم الشغل ويجمّع الناتج',            color:'#0E7C6B', model:'groq'},
  {id:'rana',    name:'رنا',    role:'باحثة سوق',      desc:'بتجيب أرقام وأفكار من السوق',          color:'#B0720C', model:'gemini'},
  {id:'karim',   name:'كريم',   role:'كاتب سكريبت',    desc:'بيحوّل الفكرة لكلام وشغل جاهز',        color:'#6B4EA8', model:'groq'},
  {id:'salma',   name:'سلمى',   role:'مسوّقة ومحتوى',  desc:'الهوك والكابشن والهاشتاجات',           color:'#B23A5E', model:'openrouter'},
  {id:'tarek',   name:'طارق',   role:'مراجع لغوي',     desc:'بيصحّح العربي والتشكيل قبل التسليم',   color:'#2A6BB0', model:'gemini'},
  {id:'mona',    name:'منى',    role:'مبرمجة',         desc:'بتكتب الكود وتجرّبه',                  color:'#1F8A70', model:'groq'},
  {id:'youssef', name:'يوسف',   role:'وكيل تطبيقات',   desc:'بيرتّب الخطوات ويربط الأدوات',         color:'#8A6D3B', model:'qwen'},
  {id:'hala',    name:'هالة',   role:'محاسبة وتسعير',  desc:'بتحسب التكلفة والسعر والهامش',         color:'#7A4E9C', model:'gemini'},
  {id:'nour',    name:'نور',    role:'حسابات وفواتير', desc:'بتجهّز الفواتير والمتابعة',             color:'#A64B2A', model:'groq'},
  {id:'reem',    name:'ريم',    role:'مختبر جودة',     desc:'بتختبر الناتج قبل ما يتسلّم',          color:'#3B6E8F', model:'openrouter'}
];
const DEPTS = [
  {id:'mgmt',    name:'الإدارة',           short:'الإدارة',  ids:['amir']},
  {id:'content', name:'المحتوى والتسويق',  short:'المحتوى',  ids:['rana','karim','salma']},
  {id:'tech',    name:'التقنية والحسابات', short:'التقنية',  ids:['mona','youssef','hala','nour']},
  {id:'quality', name:'الجودة والمراجعة',  short:'الجودة',   ids:['tarek','reem']}
];
const GRID = {amir:[1,1], rana:[0,0], karim:[1,0], salma:[2,0], mona:[3,0], youssef:[0,1], hala:[2,1], nour:[3,1], tarek:[0,2], reem:[1,2]};
const ROOMGRID = [2.5, 2.15];

const PROXY = 'https://ghorfa-proxy.insa14021.workers.dev';   // سيرفر المفاتيح
const MODELS = {
  gemini:     {label:'Gemini',      full:'Gemini 3.5 Flash',            limit:250,  color:'#245C9B', keyUrl:'https://aistudio.google.com/apikey', model:'gemini-3.5-flash'},
  groq:       {label:'Groq',        full:'Groq · GPT-OSS 120B',         limit:1000, color:'#9A5A08', keyUrl:'https://console.groq.com/keys',      model:'openai/gpt-oss-120b'},
  qwen:       {label:'Qwen',        full:'Qwen 3.8 27B · Groq',          limit:1000, color:'#7A3E9A', keyUrl:'https://console.groq.com/keys',      model:'qwen/qwen3.8-27b'},
  openai:     {label:'OpenAI',      full:'OpenAI · ChatGPT (مدفوع)',     limit:1000, color:'#0F8A6A', keyUrl:'https://platform.openai.com/api-keys',      model:'gpt-5-mini'},
  anthropic:  {label:'Anthropic',   full:'Anthropic · Claude (مدفوع)',   limit:1000, color:'#B0563A', keyUrl:'https://console.anthropic.com/settings/keys', model:'claude-sonnet-5-5'},
  openrouter: {label:'OpenRouter',  full:'OpenRouter · Nemotron 3 Ultra',limit:50,   color:'#5A3E9A', keyUrl:'https://openrouter.ai/keys',         model:'nvidia/nemotron-3-ultra-550b-a55b:free'},
  free:       {label:'مجاني',       full:'بدون مفتاح · رد واحد كل 45 ثانية', limit:20, color:'#2A7F62', keyUrl:'',                                   model:'openai-fast'}
};
const LS = {keys:'ghorfa_keys_v1', models:'ghorfa_models_v1', usage:'ghorfa_usage_v1', msgs:'ghorfa_msgs_v1', result:'ghorfa_result_v1', mode:'ghorfa_mode_v1', speed:'ghorfa_speed_v1', stat:'ghorfa_stat_v1', view:'ghorfa_view_v1'};
const DEFAULT_TASK = 'سكريبت فيديو عروض المنظفات — 30 ثانية';

const state = {mode:'demo', msgs:[], result:null, running:false};

/* ---------- storage ---------- */
const load = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch(e){ return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch(e){} };
const keys = () => load(LS.keys, {gemini:'', groq:'', openrouter:''});
const models = () => Object.assign({}, Object.fromEntries(Object.entries(MODELS).map(([k,v])=>[k,v.model])), load(LS.models, {}));
const today = () => new Date().toISOString().slice(0,10);
function usage(){
  let u = load(LS.usage, null);
  if(!u || u.d !== today()){ u = {d:today(), gemini:0, groq:0, openrouter:0}; save(LS.usage, u); }
  return u;
}
function bumpUsage(p){ const u = usage(); u[p] = (u[p]||0)+1; save(LS.usage, u); }
function atLimit(p){ return (usage()[p]||0) >= MODELS[p].limit; }

/* ---------- helpers ---------- */
const $ = s => document.querySelector(s);
const el = (tag, cls, txt) => { const n = document.createElement(tag); if(cls) n.className = cls; if(txt!=null) n.textContent = txt; return n; };
const agentOf = id => AGENTS.find(a => a.id === id);
let toastTimer;
function hideToast(){ const t = $('#toast'); if(t) t.classList.remove('on'); clearTimeout(toastTimer); toastTimer = null; }
function toast(msg){ const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(hideToast, 1900); }
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ---------- errors ---------- */
function allMsg(fails){
  const provs = [];
  (fails || []).forEach(f => { if(provs.indexOf(f.provider) < 0) provs.push(f.provider); });
  if(!provs.length) return 'مفيش موديل متاح دلوقتي. حط مفتاح من الإعدادات أو جرّب بعد شوية.';
  const parts = provs.map(p => MODELS[p].label + ' (' + (RESET[p] || 'حد غير معروف') + ')');
  return 'كل الموديلات اللي في السلسلة وقفت: ' + parts.join(' — ') + '. جرّب تاني بعد شوية، أو حوّل على الوضع السريع.';
}
function AppError(kind, provider, extra){
  const p = provider ? MODELS[provider] : null;
  const label = p ? p.label : 'الموديل';
  const msgs = {
    nokey:  'محتاج مفتاح ' + label + '. افتح الإعدادات ⚙ وحطه، وبعدها ابعت تاني.',
    auth:   'المفتاح مش مقبول من ' + label + '. راجع إنك نسخت المفتاح كامل من صفحة المفاتيح.',
    rate:   label + ' وصل حده النهارده. استنى شوية أو جرّب وكيل على موديل تاني.',
    net:    'النت قطع قبل ما الرد يوصل. اتأكد من الاتصال وجرّب تاني.',
    model:  'الموديل «' + (extra || '') + '» مش موجود على ' + label + '. غيّر اسم الموديل في الإعدادات.',
    server: label + ' رد بخطأ ' + (extra || '') + '. جرّب تاني بعد شوية.',
    empty:  label + ' رد بكلام فاضي. جرّب تاني.',
    all:    allMsg(extra)
  };
  this.kind = kind; this.message = msgs[kind] || msgs.server;
}
AppError.prototype = Object.create(Error.prototype);

/* ---------- providers ---------- */
const PROXY_PROVIDERS = ['gemini','groq','qwen','openai','anthropic','openrouter'];   // مفاتيحها على السيرفر

/* سلسلة البدائل: بنجرّب بالترتيب لحد ما واحد يرد */
const CHAIN = [
  {p:'gemini',     m:'gemini-3.5-flash',                       label:'Gemini 3.5 Flash'},
  {p:'gemini',     m:'gemini-3.8-flash',                       label:'Gemini 3.8 Flash'},
  {p:'groq',       m:'openai/gpt-oss-120b',                    label:'Groq · GPT-OSS 120B'},
  {p:'groq',       m:'qwen/qwen3.8-27b',                       label:'Groq · Qwen 3.8 27B'},
  {p:'openrouter', m:'nvidia/nemotron-3-ultra-550b-a55b:free', label:'OpenRouter · Nemotron 3 Ultra'},
  {p:'openrouter', m:'google/gemma-4-31b-it:free',             label:'OpenRouter · Gemma 4 31B'},
  {p:'free',       m:'openai-fast',                            label:'بدون مفتاح'}
];
const RESET = {
  gemini:     'حد يومي، بيتصفّر منتصف الليل بتوقيت المحيط الهادي',
  groq:       'حد يومي، بيتصفّر منتصف الليل بتوقيت المحيط الهادي',
  qwen:       'حد يومي، بيتصفّر منتصف الليل بتوقيت المحيط الهادي',
  openrouter: '٥٠ طلب مجاني في اليوم، بيتصفّر منتصف الليل UTC',
  free:       'رد واحد كل ٤٥ ثانية'
};
function hasAny(){
  return true;   // الوضع المجاني (بدون مفتاح) شغال دايمًا، فالموديلات متصلة
}
function canUse(p){
  if(p === 'free') return true;
  if(keys()[p]) return true;
  return !!PROXY && PROXY_PROVIDERS.indexOf(p) >= 0;
}
function chainFor(pref, mdl){
  const out = [], seen = {};
  const push = (p, m, label) => {
    if(!MODELS[p] || !canUse(p)) return;
    const id = p + '|' + m;
    if(seen[id]) return;
    seen[id] = 1; out.push({p:p, m:m, label:label});
  };
  if(MODELS[pref]) push(pref, mdl || models()[pref] || MODELS[pref].model, MODELS[pref].full);
  CHAIN.forEach(c => push(c.p, c.m, c.label));
  return out;
}
const dead = {providers:{}, entries:{}};
function resetDead(){ dead.providers = {}; dead.entries = {}; }

/* نداء واحد لموديل واحد، من غير أي بدائل */
async function callRaw(provider, mdl, system, user){
  if(!navigator.onLine) throw new AppError('net', provider);
  if(atLimit(provider)) throw new AppError('rate', provider);
  const k = keys()[provider];
  const msgs = [{role:'system', content:system}, {role:'user', content:user}];
  let url = '', body = null, headers = {'content-type':'application/json'}, via = '';

  if(k){
    via = 'key';
    if(provider === 'gemini'){
      url = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(mdl) + ':generateContent?key=' + encodeURIComponent(k);
      body = {systemInstruction:{parts:[{text:system}]}, contents:[{role:'user', parts:[{text:user}]}], generationConfig:{temperature:0.8, maxOutputTokens:1200, thinkingConfig:{thinkingBudget:0}}};
    } else if(provider === 'groq' || provider === 'qwen'){
      url = 'https://api.groq.com/openai/v1/chat/completions';
      headers['authorization'] = 'Bearer ' + k;
      body = {model:mdl, messages:msgs, temperature:0.8, max_tokens:900};
    } else if(provider === 'openrouter'){
      url = 'https://openrouter.ai/api/v1/chat/completions';
      headers['authorization'] = 'Bearer ' + k;
      headers['HTTP-Referer'] = location.origin;
      headers['X-Title'] = 'Ghorfat Al-Wokala';
      body = {model:mdl, messages:msgs, temperature:0.8, max_tokens:900};
    }
  }
  if(!url){
    if(provider === 'openai' || provider === 'anthropic'){
      if(!PROXY) throw new AppError('nokey', provider);
      via = 'proxy';
      url = PROXY + '/chat';
      body = {provider:provider, model:mdl, messages:msgs, max_tokens:900, key:k || ''};
    } else if(PROXY && provider !== 'free'){
      via = 'proxy';
      url = PROXY + '/chat';
      body = {provider:provider, model:mdl, messages:msgs, max_tokens:900};
    } else if(provider === 'free'){
      via = 'free';
      url = 'https://text.pollinations.ai/openai';
      body = {model:'openai-fast', messages:msgs, max_tokens:900};
    } else {
      throw new AppError('nokey', provider);
    }
  }
  let res;
  try {
    res = await fetch(url, {method:'POST', headers, body:JSON.stringify(body)});
  } catch(e){
    throw new AppError('net', provider);
  }
  let data = null;
  try { data = await res.json(); } catch(e){}
  if(!res.ok){
    const err = data && data.error;
    const reason = err ? String(err.status || err.code || err.type || '') : '';
    const detail = err ? String(err.message || '') : (data && data.raw_error ? JSON.stringify(data.raw_error).slice(0, 300) : '');
    if(res.status === 401 || res.status === 403 || reason === 'INVALID_ARGUMENT' || reason === 'API_KEY_INVALID' || /api key|unauthor|invalid_api_key/i.test(detail)) throw new AppError('auth', provider);
    if(res.status === 429) throw new AppError('rate', provider);
    if(res.status === 404 || /model/i.test(detail) && /not found|not exist|decommission|no longer available/i.test(detail)) throw new AppError('model', provider, mdl);
    if(res.status === 503) throw new AppError('nokey', provider);
    throw new AppError('server', provider, res.status);
  }
  let text = '';
  if(via === 'proxy'){
    text = String(data && data.text || '');
  } else if(via === 'free'){
    text = data && data.choices && data.choices[0] && data.choices[0].message ? String(data.choices[0].message.content || '') : '';
  } else if(provider === 'gemini'){
    const c = data && data.candidates && data.candidates[0];
    text = c && c.content && c.content.parts ? c.content.parts.map(p => p.text || '').join('') : '';
  } else {
    text = data && data.choices && data.choices[0] && data.choices[0].message ? String(data.choices[0].message.content || '') : '';
  }
  text = text.trim();
  if(!text) throw new AppError('empty', provider);
  bumpUsage(provider);
  renderUsage();
  return text;
}
function callModel(provider, system, user){
  return callRaw(provider, models()[provider] || MODELS[provider].model, system, user);
}

/* بيلف على السلسلة كلها لحد ما موديل يرد */
async function ask(pref, system, user){
  const mdl = MODELS[pref] ? (models()[pref] || MODELS[pref].model) : '';
  const chain = chainFor(pref, mdl);
  const fails = [];
  for(let i = 0; i < chain.length; i++){
    const c = chain[i];
    const id = c.p + '|' + c.m;
    if(dead.providers[c.p] || dead.entries[id]) continue;
    try {
      const text = await callRaw(c.p, c.m, system, user);
      return {text:text, provider:c.p, model:c.m, label:c.label, fell:(c.p !== pref || c.m !== mdl)};
    } catch(e){
      const kind = (e && e.kind) || 'server';
      fails.push({provider:c.p, label:c.label, kind:kind});
      if(kind === 'net') throw e;
      if(kind === 'auth' || kind === 'nokey') dead.providers[c.p] = 1;
      else dead.entries[id] = 1;
    }
  }
  throw new AppError('all', null, fails);
}

/* ---------- prompts ---------- */
function transcript(){
  return state.msgs.filter(m => m.kind === 'agent').map(m => '[' + m.name + ' — ' + m.role + ']: ' + m.text).join('\n\n');
}
function systemFor(a){
  return 'انت ' + a.name + '، ' + a.role + ' في «غرفة الوكلاء»: فريق وكلاء بيشتغل مع بعض على مهمة واحدة. ' + a.desc + '. بتتكلم بالعامية المصرية. ردّك قصير ومباشر (٢ لـ٤ جمل)، وبيبني على كلام اللي قبلك. مفيش مقدمات ولا اعتذار ولا كلام عن نفسك كموديل.';
}
async function managerPlan(task){
  const list = AGENTS.filter(a => a.id !== 'amir').map(a => a.id + ': ' + a.role + ' — ' + a.desc).join('\n');
  const sys = 'انت أمير، مدير المكتب في «غرفة الوكلاء». مهمتك تقسّم شغل المستخدم على وكلاء متخصصين.';
  const usr = 'المهمة: ' + task + '\n\nالوكلاء المتاحين:\n' + list + '\n\nاختار من 3 لـ4 وكلاء يناسبوا المهمة، واكتب لكل واحد مهمة قصيرة في سطر. رجّع JSON بس من غير أي كلام تاني بالشكل ده:\n{"steps":[{"agent":"rana","task":"..."}]}';
  const r = await ask(agentOf('amir').model, sys, usr);
  const raw = r.text;
  let steps = [];
  try {
    const m = raw.match(/\{[\s\S]*\}/);
    const parsed = JSON.parse(m ? m[0] : raw);
    steps = (parsed.steps || []).filter(s => s && agentOf(s.agent) && s.agent !== 'amir').slice(0, 4).map(s => ({agent:s.agent, task:String(s.task || '').slice(0, 300)}));
  } catch(e){ steps = []; }
  if(!steps.length) steps = [{agent:'rana',task:'شوف السوق وأقوى زاوية'},{agent:'karim',task:'اكتب النسخة الأولى'},{agent:'salma',task:'ظبط الهوك والكابشن'},{agent:'tarek',task:'راجع العربي'}];
  return {steps:steps, res:r};
}


/* ---------- أفكار ---------- */
const IDEA_GROUPS = [
  {name:'تعلّم وكورسات', items:[
    {t:'خبرتك رأس مالك', s:'تحوّل خبرتك لكورسات وفيديوهات'},
    {t:'مدرب AI في مجالك', s:'بتعلّم الناس الأدوات على شغلك'},
    {t:'AI Consultant في مجالك', s:'محتوى يعرّفك، وبعده ورشة يوم للشركات'}
  ]},
  {name:'محتوى وفيديو', items:[
    {t:'وكالة تسويق لوحدك', s:'شغل 10 أفراد بشخص واحد', near:true},
    {t:'استوديو فيديو متخصص', s:'إعلان عيادة، فيلم صغير، فيديو وحدة عقارية', near:true},
    {t:'بودكاست يتحوّل محتوى', s:'حلقة كاملة تتحوّل ريلز وأنيميشن'}
  ]},
  {name:'خدمات بـ AI', items:[
    {t:'وكالة توظيف بـ Agents', s:'فرز المتقدمين ومتابعة المقابلات'},
    {t:'نفس الخدمة بسعر أقل', s:'بدون مكتب ومرتبات فريق'},
    {t:'Onboarding للموظفين الجدد', s:'تدريب أول أسبوع من غير حد يفضل معاهم'},
    {t:'Agent بسيط للعيادات على واتساب', s:'حجز وتذكير ومتابعة'},
    {t:'أتمتة: توظيف، محاسبة، خدمة عملاء', s:'شغل متكرر بيشتغل لوحده'}
  ]},
  {name:'منتجات رقمية وملموسة', items:[
    {t:'استوديو منتجات رقمية', s:'فيديو Influencer يتحوّل كورس كامل'},
    {t:'هدايا وكتب مخصصة على Etsy', s:'قصة الطفل تتحوّل كتاب مطبوع'},
    {t:'محتوى للأطفال', s:'قصص، كتب تلوين، فيديو'}
  ]},
  {name:'Micro SaaS', items:[
    {t:'برنامج صغير لاحتياج محدد', s:'زي المناقصات والعروض'},
    {t:'Lead Generation', s:'يدوّر على العملاء ويرتّب المهتمين، تبدأ خدمة وبعدين برنامج'}
  ]}
];
const LEVELS = [
  {t:'مساحة شغل بالـ AI على الكمبيوتر', s:'اشتراك حوالي 20 دولار في الشهر.'},
  {t:'مساعد على موبايلك بيشغّل الكمبيوتر', s:'تطلب من الموبايل وهو ينفّذ على الجهاز.'},
  {t:'وكيل لكل وظيفة، وفوقهم مدير يتابعهم', s:'ده اللي انت فيه دلوقتي في الغرفة دي.'},
  {t:'أتمتة مرئية زي n8n و Zapier', s:'تربط الخطوات من غير كود.'},
  {t:'موديل على جهازك', s:'محتاج كارت شاشة قوي، وبيشتغل من غير نت.'},
  {t:'أدوات المطورين (SDK)', s:'لما تحب تبني حاجة على المقاس.'}
];
function renderIdeas(){
  const w = $('#ideaList'); if(!w) return; w.innerHTML = '';
  IDEA_GROUPS.forEach(g => {
    const lab = el('div','seclabel', g.name);
    lab.style.marginTop = '10px';
    w.appendChild(lab);
    g.items.forEach(i => {
      const c = el('div','ideac');
      const t = el('div','t');
      t.appendChild(el('b', null, i.t));
      t.appendChild(el('span', null, i.s + (i.near ? ' · أقرب لشغلك' : '')));
      if(i.near) t.querySelector('span').style.color = 'var(--brand)';
      c.appendChild(t);
      c.appendChild(el('span','go','ابدأ'));
      c.addEventListener('click', () => startIdea(i.t + ' — ' + i.s));
      w.appendChild(c);
    });
  });
  const lv = $('#levels'); lv.innerHTML = '';
  LEVELS.forEach((l, idx) => {
    const d = el('div','lvl' + (idx === 2 ? ' cur' : ''));
    d.appendChild(el('div','n', String(idx + 1)));
    const s = el('div','s');
    s.appendChild(el('b', null, l.t));
    s.appendChild(el('span', null, l.s));
    d.appendChild(s); lv.appendChild(d);
  });
}
function startIdea(text){
  if(state.running){ toast('استنى الشغل اللي شغال يخلص'); return; }
  state.msgs = []; state.result = null;
  save(LS.msgs, []); save(LS.result, null);
  $('#resDot').classList.remove('on');
  renderResult();
  $('#inp').value = text;
  setTab('room'); paint();
  send();
}

/* ---------- speed ---------- */
function speed(){ return load(LS.speed, 'fast'); }
function roomSub(){ return (speed() === 'fast' ? 'سريع · ٣ وكلاء' : 'كامل · ١٠ وكلاء') + ' · ' + (state.mode === 'live' ? 'لايف' : 'وضع تجريبي'); }
function renderSpeed(){
  const s = speed(), f = $('#spdFast'), u = $('#spdFull');
  if(f && u){
    f.classList.toggle('on', s === 'fast');
    u.classList.toggle('on', s === 'full');
  }
  const n = $('#spdNote');
  if(n) n.textContent = s === 'fast' ? 'سريع = ٣ نداءات' : 'كامل = ١١ نداء';
}
function setSpeed(v){
  save(LS.speed, v); renderSpeed();
  if($('#scr-room').classList.contains('on')) $('#sub').textContent = roomSub();
  toast(v === 'fast' ? 'سريع: المدير + الكاتب + المراجع' : 'كامل: كل الوكلاء العشرة');
}

/* ---------- المكتب ---------- */
function stat(){ return load(LS.stat, {tasks:0, done:0}); }
function bumpStat(k){ const s = stat(); s[k] = (s[k]||0) + 1; save(LS.stat, s); renderCnts(); }
function renderCnts(){
  const w = $('#cnts'); if(!w) return;
  const s = stat();
  const items = [{n:s.tasks||0, t:'مهام'}, {n:s.done||0, t:'خلصت'}, {n:state.running?1:0, t:'شغال'}, {n:AGENTS.length, t:'وكلاء'}];
  w.innerHTML = '';
  items.forEach(i => {
    const d = el('div','cnt');
    d.appendChild(el('b', null, String(i.n)));
    d.appendChild(el('span', null, i.t));
    w.appendChild(d);
  });
}
const BILL = 'rotateZ(45deg) rotateX(-56deg)';
const LAYOUT = {
  content:{x:-104,y:-88,w:126,h:112,desks:[[-28,-26],[28,-26],[0,14]]},
  tech:   {x:104, y:-88,w:126,h:112,desks:[[-28,-26],[28,-26],[-28,14],[28,14]]},
  mgmt:   {x:-104,y:90, w:126,h:92,desks:[[0,-6]]},
  quality:{x:104, y:90, w:126,h:92,desks:[[-28,-20],[28,-20]]}
};
function mkel(tag, cls, css){
  const n = document.createElement(tag);
  if(cls) n.className = cls;
  if(css) n.style.cssText = css;
  return n;
}
function box3(w, h, d, top, front, side){
  const b = mkel('div','b3','width:'+w+'px;height:'+h+'px;left:'+(-w/2)+'px;top:'+(-h/2)+'px');
  b.appendChild(mkel('div','f','left:0;top:100%;width:'+w+'px;height:'+d+'px;background:'+front+';transform-origin:top center;transform:rotateX(90deg)'));
  b.appendChild(mkel('div','f','left:100%;top:0;width:'+d+'px;height:'+h+'px;background:'+side+';transform-origin:left center;transform:rotateY(90deg)'));
  b.appendChild(mkel('div','f','inset:0;background:'+top+';transform:translateZ('+d+'px)'));
  return b;
}
const SY = 1.98;
const LABPOS = {quality:'left:10px;'};
const LAB = {content:['left',6], tech:['right',6], mgmt:['left',6], quality:['left',6]};
const DEPT_TINT = {content:['#CFE2EE','#EAF4FA'], tech:['#C9DCF0','#E6F0FA'], mgmt:['#F2E4CE','#FBF2E3'], quality:['#D2E7D2','#EAF5EA']};
function deptPlate(d, L){
  const p = mkel('div','plate3','left:'+(L.x-L.w/2)+'px;top:'+(L.y-L.h/2)+'px;width:'+L.w+'px;height:'+L.h+'px');
  const tint = DEPT_TINT[d.id] || ['#E7F0F5','#F8FCFE'];
  p.appendChild(mkel('div','pfloor','inset:0;background:linear-gradient(160deg,'+tint[1]+','+tint[0]+');border:1px solid rgba(96,128,145,.6);box-shadow:inset 0 0 0 1px rgba(255,255,255,.7);transform:translateZ(1px)'));
  p.appendChild(mkel('div','wall','left:0;top:0;width:'+L.w+'px;height:40px;background:linear-gradient(rgba(246,252,255,.95),rgba(206,222,232,.95));border:1px solid rgba(120,150,165,.5);transform-origin:top center;transform:rotateX(90deg)'));
  p.appendChild(mkel('div','wall','left:0;top:0;width:40px;height:'+L.h+'px;background:linear-gradient(90deg,rgba(246,252,255,.95),rgba(210,226,236,.95));border:1px solid rgba(120,150,165,.5);transform-origin:left center;transform:rotateY(90deg)'));
  const nm = mkel('div','pname','');
  nm.textContent = d.short || d.name;
  const lp = (LABPOS[d.id] || null);
  nm.style.cssText = (lp || (L.x<0 ? 'left:6px;' : 'right:6px;'))+'top:'+(L.h-19)+'px;text-align:center;padding:2px 6px;border-radius:5px;background:#FFFFFF;color:#12405B;border:1px solid rgba(96,128,145,.5);box-shadow:0 2px 6px rgba(6,16,24,.25);transform:translateZ(3px)';
  p.appendChild(nm);
  return p;
}
function deskObj(a, dx, dy){
  const o = mkel('div','obj','left:'+dx+'px;top:'+dy+'px');
  o.appendChild(box3(48,32,13,'#FFFFFF','#D9E3EA','#C2D0D8'));
  const kb = box3(14,4,1.5,'#EDF2F5','#C9D6DE','#B9C7D0');
  kb.style.left = '-7px'; kb.style.top = '2px'; kb.style.transform = 'translateZ(13px)';
  o.appendChild(kb);
  const mon = box3(20,3,9,'#3C5566','#16242E','#22333F');
  mon.style.left = '-10px'; mon.style.top = '-14px'; mon.style.transform = 'translateZ(13px)';
  o.appendChild(mon);
  const ch = box3(14,7,9,'#B7C9D4','#93A9B6','#8298A5');
  ch.style.left = '-7px'; ch.style.top = '-27px';
  o.appendChild(ch);
  const p = mkel('div','bill','left:-10px;top:-48px;width:20px;height:30px;transform:translateZ(16px) '+BILL);
  p.appendChild(mkel('div','f','left:5px;top:0;width:10px;height:10px;border-radius:50%;background:#EBC6A8'));
  p.appendChild(mkel('div','f','left:5px;top:-1px;width:10px;height:4px;border-radius:5px 5px 0 0;background:#3A2E28'));
  p.appendChild(mkel('div','f','left:-1px;top:10px;width:5px;height:13px;border-radius:3px;background:'+a.color+';filter:brightness(.86)'));
  p.appendChild(mkel('div','f','left:16px;top:10px;width:5px;height:13px;border-radius:3px;background:'+a.color+';filter:brightness(.86)'));
  p.appendChild(mkel('div','f','left:1px;top:9px;width:18px;height:18px;border-radius:7px 7px 3px 3px;background:'+a.color));
  o.appendChild(p);
  const hit = mkel('div','hit','left:-30px;top:-46px;width:60px;height:80px;transform:translateZ(2px)');
  hit.addEventListener('click', () => showCaption(a));
  o.appendChild(hit);
  return o;
}
function meetingObj(){
  const o = mkel('div','obj','left:0px;top:0px');
  const plat = box3(132,88,11,'#9CBCD2','#7E9BB0','#6C879B');
  o.appendChild(plat);
  const t = box3(74,40,13,'#FFFFFF','#E2EAF0','#CBD8E0');
  t.style.transform = 'translateZ(22px)';
  o.appendChild(t);
  const scr = box3(34,5,16,'#2C4453','#16242E','#22333F');
  scr.style.left = '-17px'; scr.style.top = '-21px'; scr.style.transform = 'translateZ(22px)';
  o.appendChild(scr);
  [[-25,-26],[25,-26],[-25,26],[0,26],[25,26]].forEach(c => {
    const ch = box3(16,16,11,'#89A5B7','#6C8697','#5F7889');
    ch.style.left = (c[0]-8.5)+'px'; ch.style.top = (c[1]-8.5)+'px'; ch.style.transform = 'translateZ(11px)';
    o.appendChild(ch);
  });
  const hit = mkel('div','hit','left:-66px;top:-44px;width:132px;height:88px;transform:translateZ(10px)');
  hit.addEventListener('click', openMeeting);
  o.appendChild(hit);
  return o;
}
function renderOffice(){
  const stage = $('#ostage'); if(!stage) return;
  let sc = stage.querySelector('#scene');
  if(!sc){ sc = mkel('div','scene',''); sc.id = 'scene'; stage.appendChild(sc); }
  const w = stage.clientWidth || 360, h = stage.clientHeight || 420;
  const kfit = Math.min((w - 2)/(w < 480 ? 552 : 508), (h - 4)/636);
  const k = Math.max(0.5, Math.min(2.2, kfit));
  window.__limPlan = (w*0.44)/k*Math.SQRT2;
  sc.style.setProperty('--k', String(k));
  sc.style.setProperty('--sy', String(SY));
  sc.innerHTML = '';
  sc.appendChild(mkel('div','basefloor','left:-460px;top:-390px;width:920px;height:780px;transform:translateZ(-3px)'));
  DEPTS.forEach(d => {
    const L = LAYOUT[d.id]; if(!L) return;
    sc.appendChild(deptPlate(d, L));
    d.ids.forEach((id, i) => {
      const a = agentOf(id); if(!a) return;
      const pos = L.desks[i] || L.desks[L.desks.length-1];
      sc.appendChild(deskObj(a, L.x + pos[0], L.y + pos[1]));
    });
  });
  sc.appendChild(meetingObj());
  const A = 56*Math.PI/180, ca = Math.cos(A), sa = Math.sin(A);
  const proj = (px,py,pz) => [((px+py)/Math.SQRT2)*k, (((-px+py)/Math.SQRT2)*ca - pz*sa)*k*SY];
  let ov = stage.querySelector('#olabels');
  if(!ov){ ov = mkel('div','olabels','position:absolute;inset:0;pointer-events:none;z-index:4'); ov.id = 'olabels'; stage.appendChild(ov); }
  ov.innerHTML = '';
  const cx = w/2, cy = h*0.45;
  const addLab = (txt, px, py, pz, cls, dy) => {
    const q = proj(px,py,pz);
    const el = mkel('div','ntag '+cls,'left:'+(cx+q[0])+'px;top:'+(cy+q[1]+(dy||0))+'px');
    el.textContent = txt; ov.appendChild(el);
  };
  addLab('قاعة الاجتماعات', 0, 44, 9, 'ntag-m', 24);
  let cap = stage.querySelector('#capbar');
  if(!cap){
    cap = mkel('div','capbar',''); cap.id = 'capbar';
    cap.addEventListener('click', () => { const a = cap._a; if(a) openAgentCard(a.id); });
    stage.appendChild(cap);
  }
  if(cap._a) cap.innerHTML = capName(cap._a);
  if(location.search.indexOf('cap=1')>-1 && !cap._a){ setTimeout(() => showCaption(agentOf('mona')), 60); }
}
function capName(a){
  return '<b>'+a.name+'</b><span class="r">'+a.role+'</span>';
}
function showCaption(a){
  const cap = $('#capbar'); if(!cap) return;
  cap._a = a; cap.innerHTML = capName(a); cap.classList.add('on');
}
function openAgentCard(id){
  const a = agentOf(id); if(!a) return;
  const k = keys(), p = a.model;
  $('#acName').textContent = a.name + ' — ' + a.role;
  $('#acMeta').textContent = a.desc + '\n' + 'الموديل: ' + MODELS[p].full + '\n' + 'المفتاح: ' + (k[p] ? 'مفتاحك على الجهاز' : (PROXY ? 'على السيرفر' : 'من غير مفتاح'));
  const go = $('#acGo');
  go.onclick = () => { closeSheets(); setTab('room'); const i = $('#inp'); i.value = 'مع ' + a.name + ': '; i.focus(); };
  $('#acSheet').classList.add('on');
}
function closeSheets(){
  document.querySelectorAll('.sheet').forEach(s => s.classList.remove('on'));
}
function openMeeting(){
  const list = $('#mList'); list.innerHTML = '';
  const core = {rana:1, karim:1, salma:1, tarek:1};
  AGENTS.forEach(a => {
    const row = el('label','pitem');
    const cb = document.createElement('input'); cb.type = 'checkbox'; cb.value = a.id; cb.checked = !!core[a.id];
    const d = el('span','pd'); d.style.background = a.color;
    row.appendChild(cb); row.appendChild(d);
    row.appendChild(el('span','pn', a.name));
    row.appendChild(el('span','pr', a.role));
    list.appendChild(row);
  });
  $('#meetSheet').classList.add('on');
}
function meetStart(){
  const topic = ($('#mTopic').value || '').trim();
  const client = ($('#mClient').value || '').trim();
  const brief = ($('#mBrief').value || '').trim();
  const goal = ($('#mGoal').value || '').trim();
  const ids = Array.from(document.querySelectorAll('#mList input:checked')).map(i => i.value);
  if(!topic){ toast('اكتب موضوع الاجتماع الأول'); return; }
  if(!ids.length){ toast('اختار مشارك واحد على الأقل'); return; }
  if(state.running){ toast('فيه شغل شغال، استنى يخلص'); return; }
  closeSheets();
  setTab('room');
  const task = 'اجتماع عمل\nالموضوع: ' + topic + '\nالعميل: ' + (client || 'غير محدد') + '\nالبريف: ' + (brief || '—') + '\nالهدف: ' + (goal || '—');
  addMsg({kind:'sys', text:'اجتماع بدأ · ' + topic + ' · ' + ids.length + ' مشاركين'});
  state.running = true; $('#send').disabled = true; renderCnts();
  meetingRun(task, ids).catch(e => {
    clearTyping();
    const msg = (e && e.message) ? e.message : 'حصل خطأ في الاجتماع. جرّب تاني.';
    addMsg({kind:'err', text: msg});
    toast(msg.slice(0, 70));
  }).finally(() => { clearTyping(); state.running = false; $('#send').disabled = false; renderCnts(); });
}
async function meetingRun(task, ids){
  resetDead(); bumpStat('tasks');
  const parts = ids.map(agentOf).filter(Boolean);
  for(const a of parts){
    typing(a.id);
    const out = await ask(a.model, systemFor(a), task + '\n\nكلام اللي قبلك في الاجتماع:\n' + (transcript() || '(لسه مفيش)') + '\n\nدورك انت (' + a.role + '): شارك في الاجتماع من زاويتك، ٢ لـ٤ جمل، وابنِ على اللي قبلك.');
    clearTyping();
    addMsg({kind:'agent', agent:a.id, name:a.name, role:a.role, text:out.text, modelLabel:labelOf(out)});
  }
  const closer = parts.filter(p => p.id === 'tarek')[0] || agentOf('amir');
  typing(closer.id);
  const fin = await ask(closer.model, 'انت ' + closer.name + '، ' + closer.role + ' في «غرفة الوكلاء». بتجمّع نتيجة الاجتماع في ناتج نهائي جاهز للاستخدام، عربي سليم وبعامية مصرية مفهومة.', task + '\n\nكلام الاجتماع:\n' + transcript() + '\n\nطلّع الناتج النهائي: سطر عنوان، وبعده النص الكامل منظّم، وبعده ٣ خطوات تنفيذ. من غير أي كلام عن نفسك.');
  clearTyping();
  addMsg({kind:'agent', agent:closer.id, name:closer.name, role:closer.role, text:'الاجتماع خلص. الناتج جاهز في تاب «الناتج».', modelLabel:labelOf(fin)});
  finishResult(task, fin.text, 'live');
}

/* ---------- ui ---------- */
function setTab(name){
  hideToast();
  document.querySelectorAll('.scr').forEach(s => s.classList.remove('on'));
  const map = {office:'#scr-office', room:'#scr-room', ideas:'#scr-ideas', agents:'#scr-agents', result:'#scr-result', settings:'#scr-settings'};
  $(map[name]).classList.add('on');
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === name));
  if(name === 'result') $('#resDot').classList.remove('on');
  const subs = {office:'مكتب الوكلاء · ' + AGENTS.length + ' موظف', room:roomSub(), ideas:'اختار فكرة أو اكتب فكرتك', agents:'الأدوار وحدود الطبقة المجانية', result: state.result ? 'آخر ناتج جاهز' : 'لسه مفيش ناتج', settings:'المفاتيح والموديلات'};
  $('#sub').textContent = subs[name] || '';
  if(name === 'office'){ renderOffice(); renderCnts(); save(LS.view, 'office'); }
  if(name === 'room'){ save(LS.view, 'chat'); }
  if(name === 'agents'){ renderAgents(); renderUsage(); }
  if(name === 'ideas') renderIdeas();
  if(name === 'result') renderResult();
}
function setMode(m){
  state.mode = m; save(LS.mode, m);
  const btn = $('#modeBtn');
  btn.classList.toggle('live', m === 'live');
  $('#modeTxt').textContent = m === 'live' ? 'لايف' : 'تجريبي';
  $('#demoBanner').style.display = m === 'live' ? 'none' : 'block';
  if($('#scr-room').classList.contains('on')) $('#sub').textContent = roomSub();
  renderSpeed();
}
function renderChips(){
  const w = $('#chips'); w.innerHTML = '';
  AGENTS.forEach(a => {
    const c = el('div','chip');
    const d = el('span','dot'); d.style.background = a.color;
    c.appendChild(d);
    c.appendChild(el('span','nm', a.name));
    c.appendChild(el('span','rl', a.role));
    w.appendChild(c);
  });
}
function renderAgents(){
  const w = $('#agentList'); w.innerHTML = '';
  const k = keys();
  AGENTS.forEach(a => {
    const card = el('div','acard');
    const av = el('div','av', a.name.slice(0,1)); av.style.background = a.color;
    const info = el('div','info');
    info.appendChild(el('div','nm', a.name + ' — ' + a.role));
    info.appendChild(el('div','rl', a.desc));
    const rt = el('div','rt');
    rt.appendChild(el('span','badge ' + a.model, MODELS[a.model].label));
    const key = el('span','key ' + (k[a.model] ? 'ok' : 'no'));
    key.appendChild(el('span','d'));
    key.appendChild(document.createTextNode(k[a.model] ? 'المفتاح شغال' : 'محتاج مفتاح'));
    rt.appendChild(key);
    card.appendChild(av); card.appendChild(info); card.appendChild(rt);
    w.appendChild(card);
  });
}
function renderUsage(){
  const w = $('#usage'); if(!w) return;
  const u = usage(); w.innerHTML = '';
  Object.keys(MODELS).forEach(p => {
    const m = MODELS[p], used = u[p] || 0, pct = Math.min(100, Math.round(used / m.limit * 100));
    const c = el('div','usecard');
    const top = el('div','top');
    top.appendChild(el('span','nm', m.full));
    top.appendChild(el('span','val', used + ' / ' + m.limit + ' رسالة'));
    const tr = el('div','track');
    const f = el('div','fill'); f.style.width = pct + '%'; f.style.background = m.color;
    tr.appendChild(f); c.appendChild(top); c.appendChild(tr); w.appendChild(c);
  });
}
function renderSettings(){
  const w = $('#providers'); if(!w) return;
  const k = keys(), md = models();
  w.innerHTML = '';
  if(PROXY){
    const nb = el('div','pblock');
    nb.appendChild(el('div','pn', 'المفاتيح مربوطة من السيرفر ✓'));
    const t = el('div'); t.style.cssText = 'font-size:11px;color:#5C6B63;line-height:1.7;margin-top:4px';
    t.textContent = 'الوكلاء بيشتغلوا من غير ما تحط أي مفتاح. الخانات اللي تحت اختيارية لو عايز مفتاحك انت.';
    nb.appendChild(t); w.appendChild(nb);
  }
  Object.keys(MODELS).forEach(p => {
    const m = MODELS[p];
    const b = el('div','pblock');
    const ph = el('div','ph');
    const pn = el('div','pn');
    const dot = el('span','d'); dot.style.background = m.color;
    pn.appendChild(dot); pn.appendChild(document.createTextNode(m.full));
    const st = el('span','pstat ' + (k[p] ? 'ok' : 'no'), k[p] ? 'المفتاح محفوظ' : 'من غير مفتاح');
    ph.appendChild(pn); ph.appendChild(st);
    b.appendChild(ph);

    const f1 = el('div','field');
    const l1 = el('label', null, 'المفتاح');
    const i1 = el('input'); i1.type = 'password'; i1.dir = 'ltr'; i1.placeholder = 'الصق المفتاح هنا';
    i1.value = k[p] || ''; i1.autocomplete = 'off'; i1.spellcheck = false;
    i1.addEventListener('input', () => { const ks = keys(); ks[p] = i1.value.trim(); save(LS.keys, ks); st.textContent = i1.value.trim() ? 'المفتاح محفوظ' : 'من غير مفتاح'; st.className = 'pstat ' + (i1.value.trim() ? 'ok' : 'no'); $('#saveNote').textContent = 'اتحفظ على جهازك ✓'; });
    f1.appendChild(l1); f1.appendChild(i1);

    const f2 = el('div','field');
    const l2 = el('label', null, 'الموديل');
    const i2 = el('input'); i2.dir = 'ltr'; i2.value = md[p] || m.model; i2.autocomplete = 'off'; i2.spellcheck = false;
    i2.addEventListener('input', () => { const ms = load(LS.models, {}); ms[p] = i2.value.trim() || m.model; save(LS.models, ms); $('#saveNote').textContent = 'اتحفظ على جهازك ✓'; });
    f2.appendChild(l2); f2.appendChild(i2);

    const link = el('a','plink','هات مفتاحك من هنا ↗'); link.href = m.keyUrl; link.target = '_blank'; link.rel = 'noopener';

    b.appendChild(f1); b.appendChild(f2); b.appendChild(link);
    w.appendChild(b);
  });
  const mn = el('div','pblock');
  mn.appendChild(el('div','pn','Manus'));
  const mnt = el('div'); mnt.style.cssText = 'font-size:11px;color:#5C6B63;line-height:1.7;margin-top:4px';
  mnt.textContent = 'Manus مفيهوش API عام، فمينفعش يتربط بالغرفة دلوقتي. لو نزلوا API هنضيفه.';
  mn.appendChild(mnt); w.appendChild(mn);
}
function bubble(m){
  if(m.kind === 'sys'){ const d = el('div','msg sys'); d.appendChild(el('div','bub', m.text)); return d; }
  const d = el('div','msg' + (m.kind === 'me' ? ' me' : '') + (m.kind === 'err' ? ' err' : ''));
  const who = el('div','who');
  if(m.kind === 'me'){ const b = el('b'); b.style.color = 'var(--brand)'; b.textContent = 'انت'; who.appendChild(b); }
  else if(m.kind === 'err'){ const b = el('b'); b.style.color = 'var(--err)'; b.textContent = 'تنبيه'; who.appendChild(b); }
  else { const a = agentOf(m.agent); const b = el('b', null, a ? a.name : m.name); if(a) b.style.color = a.color; who.appendChild(b); who.appendChild(document.createTextNode(' · ' + (a ? a.role : ''))); }
  d.appendChild(who);
  const bub = el('div','bub', m.text);
  d.appendChild(bub);
  if(m.action){
    const b = el('button','errbtn', m.action.label); b.type = 'button';
    b.addEventListener('click', m.action.fn);
    bub.appendChild(b);
  }
  if(m.modelLabel) d.appendChild(el('div','mdl', m.modelLabel));
  return d;
}
function paint(){
  const c = $('#chat'); c.innerHTML = '';
  if(!state.msgs.length){
    const e = el('div','empty');
    e.appendChild(el('h2', null, 'الغرفة فاضية'));
    e.appendChild(document.createTextNode('اكتب المهمة تحت، أو ابدأ بواحدة من دول:'));
    const s = el('div','sugg');
    ['سكريبت فيديو عروض المنظفات — 30 ثانية','خطة محتوى أسبوع لصفحة المنظفات','فكرة حلقة جديدة للشطورة','عرض سعر لعميل بياخد 20 كرتونة'].forEach(t => {
      const b = el('button', null, t); b.type = 'button';
      b.addEventListener('click', () => { $('#inp').value = t; send(); });
      s.appendChild(b);
    });
    e.appendChild(s); c.appendChild(e);
  } else {
    state.msgs.forEach(m => c.appendChild(bubble(m)));
  }
  c.scrollTop = c.scrollHeight;
  save(LS.msgs, state.msgs.slice(-40));
}
function addMsg(m){ state.msgs.push(m); paint(); }
function typing(agent){
  const a = agentOf(agent);
  const d = el('div','msg'); d.id = 'typing';
  const who = el('div','who');
  const b = el('b', null, a.name); b.style.color = a.color;
  who.appendChild(b); who.appendChild(document.createTextNode(' · ' + a.role));
  const bub = el('div','bub');
  const t = el('div','typing'); t.appendChild(el('i')); t.appendChild(el('i')); t.appendChild(el('i'));
  bub.appendChild(t);
  d.appendChild(who); d.appendChild(bub);
  const c = $('#chat'); const old = $('#typing'); if(old) old.remove();
  c.appendChild(d); c.scrollTop = c.scrollHeight;
}
function clearTyping(){ const t = $('#typing'); if(t) t.remove(); }

function renderResult(){
  const w = $('#resultBody'); w.innerHTML = '';
  if(!state.result){
    const e = el('div','empty');
    e.appendChild(el('h2', null, 'لسه مفيش ناتج'));
    e.appendChild(document.createTextNode('لما الغرفة تخلص مهمة، الناتج النهائي هيظهر هنا جاهز للنسخ.'));
    w.appendChild(e); return;
  }
  const head = el('div','card');
  head.appendChild(el('div','k','الناتج النهائي'));
  head.appendChild(el('div','v', state.result.text));
  w.appendChild(head);
  const acts = el('div','acts');
  const copy = el('button','btn p','انسخ النص'); copy.type = 'button';
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(state.result.text); toast('اتنسخ ✓'); }
    catch(e){ const ta = document.createElement('textarea'); ta.value = state.result.text; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); toast('اتنسخ ✓'); }
  });
  const share = el('button','btn s','شارك'); share.type = 'button';
  share.addEventListener('click', async () => {
    if(navigator.share){ try { await navigator.share({title:'غرفة الوكلاء', text:state.result.text}); } catch(e){} }
    else toast('النسخ أسهل: دوس «انسخ النص»');
  });
  acts.appendChild(copy); acts.appendChild(share);
  w.appendChild(acts);
  const meta = el('div','card'); meta.style.marginTop = '8px';
  meta.appendChild(el('div','k','المهمة'));
  meta.appendChild(el('div','v', state.result.task));
  const small = el('div'); small.style.cssText = 'font-size:10.5px;color:#8A968F;margin-top:6px';
  small.textContent = (state.result.mode === 'demo' ? 'اتعمل في الوضع التجريبي' : 'اتعمل في الوضع اللايف') + ' · ' + state.result.at;
  meta.appendChild(small);
  w.appendChild(meta);
  const again = el('button','btn s','ابدأ مهمة جديدة'); again.type = 'button'; again.style.width = '100%'; again.style.marginTop = '4px';
  again.addEventListener('click', () => { state.msgs = []; paint(); setTab('room'); $('#inp').focus(); });
  w.appendChild(again);
}

/* ---------- demo run ---------- */
const DEMO_STEPS = [
  {agent:'rana',  task:'شوفي السوق وأقوى زاوية',  text:'لقيت إن أقوى زاوية للموضوع ده هي المقارنة بالسعر: 4 من 5 إعلانات محلات منظفات في مصر بتفتح بالسعر قبل/بعد. الجمهور بيتفاعل مع رقم واضح أكتر من أي كلام عام، وأول 3 ثواني هي اللي بتقرر إذا كان هيكمّل ولا لأ.'},
  {agent:'karim', task:'اكتب النسخة الأولى',      text:'على كده كتبت النسخة الأولى: هوك في أول 3 ثواني بالسعر، وبعده 4 مشاهد قصيرة، كل مشهد منتج واحد ووظيفته، وفي الآخر عنوان المحل والرقمين على الشاشة. مفيش مشهد أطول من 6 ثواني عشان الناس متزهقش.'},
  {agent:'salma', task:'ظبطي الهوك والكابشن',     text:'النسخة حلوة. ضيفت: الكابشن يبقى سطر واحد فيه مدة العرض، و3 هاشتاجات بس (المحلة + نوع المنتج + تنظيف البيت). والهوك يبدأ بفعل أمر عشان يوقف السكرول.'},
  {agent:'tarek', task:'راجع العربي قبل التسليم', text:'راجعت العربي: «وفّر» بالتشديد، شلت «جودة عالية» لأنها كانت مكررة مرتين، وظبّطت الفاصلة قبل السعر. الباقي سليم وجاهز للتسليم.'}
];
const DEMO_OUT = 'سكريبت فيديو عروض — 30 ثانية\n\nالهوك (0-3 ث): «سائل الأطباق اللي بيخلص بسرعة… خده 4 لتر بسعر أقل.»\n\nالمشاهد:\n1. سائل الأطباق — كلوز على العبوة، السعر الجديد جنب القديم.\n2. الكلور — قبل/بعد على بلاط المطبخ.\n3. معطر الأرضيات — 4 لتر بسعر أقل من الأول.\n4. المشهد الأخير — عنوان المحل والرقمين على الشاشة.\n\nالكابشن: العرض لحد آخر الأسبوع. متاح من المحل أو واتساب.\n\n#عروض_المنظفات #المحلة_الكبرى #تنظيف_البيت\n\nملاحظات المراجعة: «وفّر» بالتشديد، وشيل «جودة عالية» لو اتكررت.';

async function demoRun(task){
  addMsg({kind:'agent', agent:'amir', name:'أمير', role:'مدير المكتب', text:'قريت المهمة: «' + task + '». قسّمتها على 4 وكلاء بالترتيب: رنا تشوف السوق، كريم يكتب، سلمى تظبط الهوك والكابشن، وطارق يراجع قبل التسليم.', modelLabel:MODELS.gemini.label});
  for(const s of DEMO_STEPS){
    const a = agentOf(s.agent);
    typing(s.agent);
    await sleep(950);
    clearTyping();
    addMsg({kind:'agent', agent:a.id, name:a.name, role:a.role, text:s.text, modelLabel:MODELS[a.model].label});
    await sleep(120);
  }
  finishResult(task, DEMO_OUT, 'demo');
}


/* ---------- نداء واحد للوضع المجاني ---------- */
async function roomOnce(task){
  const sys = 'انت المنسق بتاع "غرفة الوكلاء": فريق شغل مصري صغير بيشتغل على طلب العميل.\n' +
    'الفريق: أمير (مدير المكتب) يقسّم الشغل، رنا (باحثة سوق)، كريم (كاتب سكريبت)، سلمى (مسوّقة ومحتوى)، طارق (مراجع لغوي)، هالة (محاسبة وتسعير)، منى (مبرمجة)، يوسف (وكيل تطبيقات)، نور (حسابات وفواتير)، ريم (مختبر جودة).\n' +
    'مش كلهم لازم يتكلموا: 3 لـ 5 وكلاء بس حسب الطلب.\n' +
    'قواعد: كل وكيل بالعامية المصرية، جمل قصيرة عملية، كل واحد يبني على اللي قبله وميكررش، الأرقام بالحروف اللاتينية، وآخر واحد ريم تقفل.\n' +
    'رد بـ JSON بس من غير أي كلام قبله أو بعده: {"plan":["خطوة","خطوة"],"turns":[{"agent":"amir","text":"..."}],"output":"الناتج النهائي الكامل جاهز للنسخ"}';
  const raw = await callModel('free', sys, 'المهمة: ' + task);
  let data = null;
  try { const m = raw.match(/\{[\s\S]*\}/); data = JSON.parse(m ? m[0] : raw); } catch(e){ data = null; }
  if(!data || !Array.isArray(data.turns) || !data.turns.length) throw new AppError('empty', 'free');
  addMsg({kind:'agent', agent:'amir', name:'أمير', role:'مدير المكتب', text:'قريت المهمة: «' + task + '». قسّمتها كده: ' + (Array.isArray(data.plan) ? data.plan.join('، ') : 'شغل متوازي على الفريق') + '.', modelLabel:MODELS.free.full});
  for(const t of data.turns){
    const a = agentOf(t.agent) || agentOf('karim');
    typing(a.id);
    await sleep(700);
    clearTyping();
    addMsg({kind:'agent', agent:a.id, name:a.name, role:a.role, text:String(t.text || '').trim(), modelLabel:MODELS.free.full});
    await sleep(120);
  }
  const out = String(data.output || '').trim() || data.turns.map(t => String(t.text || '')).join('\n\n');
  finishResult(task, out, 'live');
}

/* ---------- live run ---------- */
function labelOf(r){ return r.label + (r.fell ? ' · بديل' : ''); }

/* سريع: المدير + الكاتب + المراجع = ٣ نداءات */
async function fastRun(task){
  const mgr = agentOf('amir'), wr = agentOf('karim'), rv = agentOf('tarek');

  typing(mgr.id);
  const p1 = await ask(mgr.model, 'انت أمير، مدير المكتب في «غرفة الوكلاء». بتفهم المهمة وبتحدد أهم حاجة لازم تطلع فيها. بتتكلم بالعامية المصرية، كلامك قصير ومباشر.', 'المهمة: ' + task + '\n\nاكتب في ٢ لـ٣ سطور: فهمك للمهمة، وأهم نقطة لازم الناتج يغطيها. من غير مقدمات.');
  clearTyping();
  addMsg({kind:'agent', agent:mgr.id, name:mgr.name, role:mgr.role, text:p1.text, modelLabel:labelOf(p1)});

  typing(wr.id);
  const p2 = await ask(wr.model, systemFor(wr), 'المهمة: ' + task + '\n\nكلام المدير:\n' + p1.text + '\n\nدورك انت (' + wr.role + '): اكتب الناتج كامل وجاهز للاستخدام.');
  clearTyping();
  addMsg({kind:'agent', agent:wr.id, name:wr.name, role:wr.role, text:p2.text, modelLabel:labelOf(p2)});

  typing(rv.id);
  const p3 = await ask(rv.model, 'انت طارق، المراجع اللغوي في «غرفة الوكلاء». بتجهّز الناتج النهائي عربي سليم وبعامية مصرية مفهومة.', 'المهمة: ' + task + '\n\nالنص:\n' + p2.text + '\n\nراجع وظبط وطلّع الناتج النهائي جاهز للاستخدام: سطر عنوان وبعده النص الكامل منظّم. من غير أي كلام عن نفسك.');
  clearTyping();
  addMsg({kind:'agent', agent:rv.id, name:rv.name, role:rv.role, text:'خلصت المراجعة. الناتج جاهز في تاب «الناتج».', modelLabel:labelOf(p3)});
  finishResult(task, p3.text, 'live');
}

/* كامل: المدير يخطّط + التسعة الباقيين كلهم + المراجعة = ١١ نداء */
async function fullRun(task){
  const plan = await managerPlan(task);
  const steps = plan.steps, byAgent = {};
  steps.forEach(s => { byAgent[s.agent] = s.task; });
  addMsg({kind:'agent', agent:'amir', name:'أمير', role:'مدير المكتب', text:'قسّمت المهمة: ' + steps.map(s => agentOf(s.agent).name).join('، ') + '، وبعدهم باقي الفريق والمراجعة النهائية.', modelLabel:labelOf(plan.res)});
  const order = AGENTS.filter(a => a.id !== 'amir');
  for(const a of order){
    typing(a.id);
    const focus = byAgent[a.id] || ('قول رأيك في المهمة من زاوية ' + a.role);
    const out = await ask(a.model, systemFor(a), 'المهمة: ' + task + '\n\nالكلام اللي حصل في الغرفة لحد دلوقتي:\n' + (transcript() || '(لسه مفيش)') + '\n\nدورك انت (' + a.role + '): ' + focus);
    clearTyping();
    addMsg({kind:'agent', agent:a.id, name:a.name, role:a.role, text:out.text, modelLabel:labelOf(out)});
  }
  const t = agentOf('tarek');
  typing('tarek');
  const final = await ask(t.model, 'انت طارق، المراجع اللغوي في «غرفة الوكلاء». بتجهّز الناتج النهائي من كلام الفريق، عربي سليم وبعامية مصرية مفهومة.', 'المهمة: ' + task + '\n\nكلام الفريق:\n' + transcript() + '\n\nطلّع الناتج النهائي جاهز للاستخدام: سطر عنوان، وبعده النص الكامل منظّم. من غير أي كلام عن نفسك ولا عن العملية.');
  clearTyping();
  addMsg({kind:'agent', agent:'tarek', name:'طارق', role:'مراجع لغوي', text:'خلصت المراجعة. الناتج جاهز في تاب «الناتج».', modelLabel:labelOf(final)});
  finishResult(task, final.text, 'live');
}

function finishResult(task, text, mode){
  bumpStat('done');
  state.result = {task, text, mode, at: new Date().toLocaleString('ar-EG', {hour:'2-digit', minute:'2-digit', day:'2-digit', month:'2-digit'})};
  save(LS.result, state.result);
  renderResult();
  $('#resDot').classList.add('on');
  toast('الناتج جاهز في تاب «الناتج»');
}

/* ---------- send ---------- */
async function send(){
  if(state.running) return;
  const inp = $('#inp');
  const text = (inp.value || '').trim();
  if(!text) return;
  if(state.mode === 'live' && !hasAny()){
    toast('مفيش مفاتيح. هيفضل تجريبي لحد ما تحط مفتاح.');
    setMode('demo');
  }
  inp.value = ''; inp.style.height = 'auto';
  state.running = true; $('#send').disabled = true;
  bumpStat('tasks'); renderCnts();
  addMsg({kind:'me', text});
  try {
    resetDead();
    if(state.mode === 'demo') await demoRun(text);
    else if(speed() === 'fast') await fastRun(text);
    else await fullRun(text);
  } catch(e){
    clearTyping();
    const msg = (e && e.message) ? e.message : 'حصل خطأ. جرّب تاني.';
    const kind = e && e.kind;
    let action = null;
    if(kind === 'auth' || kind === 'nokey' || kind === 'model') action = {label:'افتح الإعدادات ⚙', fn:() => { renderSettings(); setTab('settings'); }};
    else if(kind === 'rate' || kind === 'net' || kind === 'server' || kind === 'all') action = {label:'جرّب تاني ↻', fn:() => { $('#inp').value = text; send(); }};
    addMsg({kind:'err', text: msg, action});
    toast(msg.slice(0, 70));
  } finally {
    clearTyping();
    state.running = false; $('#send').disabled = false;
  }
}

/* ---------- boot ---------- */
function boot(){
  renderChips(); renderAgents(); renderUsage(); renderSettings(); renderIdeas(); renderSpeed();
  const savedMsgs = load(LS.msgs, []); if(Array.isArray(savedMsgs)) state.msgs = savedMsgs;
  state.result = load(LS.result, null);
  const savedMode = load(LS.mode, 'demo');
  setMode(hasAny() ? savedMode : 'demo');
  paint(); renderResult();

  document.querySelectorAll('nav button').forEach(b => b.addEventListener('click', () => setTab(b.dataset.tab)));
  $('#gear').addEventListener('click', () => { renderSettings(); setTab('settings'); });
  $('#backFromSettings').addEventListener('click', () => setTab('room'));
  $('#modeBtn').addEventListener('click', () => {
    const next = state.mode === 'demo' ? 'live' : 'demo';
    if(next === 'live' && !hasAny()){ toast('حط مفتاح الأول من الإعدادات'); renderSettings(); setTab('settings'); return; }
    setMode(next); toast(next === 'live' ? 'وضع لايف: بيتصل بالموديلات' : 'وضع تجريبي: ردود جاهزة');
  });
  const spf = $('#spdFast'), spu = $('#spdFull');
  if(spf) spf.addEventListener('click', () => setSpeed('fast'));
  if(spu) spu.addEventListener('click', () => setSpeed('full'));
  $('#clearKeys').addEventListener('click', () => {
    if(!confirm('تمسح كل المفاتيح من الجهاز؟')) return;
    save(LS.keys, {gemini:'', groq:'', openrouter:''});
    renderSettings(); renderAgents(); toast('اتمسحت المفاتيح');
  });
  $('#resetUsage').addEventListener('click', () => { save(LS.usage, {d:today(), gemini:0, groq:0, openrouter:0}); renderUsage(); toast('اتصفّرت العدادات'); });
  const inp = $('#inp');
  inp.addEventListener('input', () => { inp.style.height = 'auto'; inp.style.height = Math.min(110, inp.scrollHeight) + 'px'; });
  inp.addEventListener('keydown', e => { if(e.key === 'Enter' && !e.shiftKey){ e.preventDefault(); send(); } });
  $('#send').addEventListener('click', send);
  $('#ideaGo').addEventListener('click', () => {
    const v = ($('#ideaInp').value || '').trim();
    if(!v){ toast('اكتب الفكرة الأول'); $('#ideaInp').focus(); return; }
    $('#ideaInp').value = '';
    startIdea(v);
  });

  document.querySelectorAll('.viewsw button').forEach(b => b.addEventListener('click', () => setTab(b.dataset.view === 'office' ? 'office' : 'room')));
  const mf = $('#meetFab'); if(mf) mf.addEventListener('click', openMeeting);
  const mc = $('#meetClose'); if(mc) mc.addEventListener('click', closeSheets);
  const ms = $('#mStart'); if(ms) ms.addEventListener('click', meetStart);
  const ma = $('#mAll'); if(ma) ma.addEventListener('click', () => {
    const boxes = Array.from(document.querySelectorAll('#mList input'));
    const allOn = boxes.every(b => b.checked);
    boxes.forEach(b => { b.checked = !allOn; });
    ma.textContent = allOn ? 'اختار الكل' : 'شيل الكل';
  });
  const acx = $('#acClose'); if(acx) acx.addEventListener('click', closeSheets);
  document.querySelectorAll('.sheet').forEach(s => s.addEventListener('click', e => { if(e.target === s) closeSheets(); }));
  window.addEventListener('resize', () => { if($('#scr-office').classList.contains('on')) renderOffice(); });
  renderCnts();
  setTab(load(LS.view, 'office') === 'chat' ? 'room' : 'office');

  document.addEventListener('click', hideToast, true);
  if('serviceWorker' in navigator){
    window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(()=>{}); });
  }
}
document.addEventListener('DOMContentLoaded', boot);

/* ---------- حماية: لو حصل خطأ أو التطبيق مافتحش، رسالة واضحة + زرار تحديث ---------- */
(function(){
  function heal(){
    var jobs = [];
    try { if(navigator.serviceWorker && navigator.serviceWorker.getRegistrations){ jobs.push(navigator.serviceWorker.getRegistrations().then(function(rs){ return Promise.all(rs.filter(function(r){ return ((r.scriptURL||'') + ' ' + (r.scope||'')).indexOf('ghorfa') > -1; }).map(function(r){ return r.unregister(); })); })); } } catch(e){}
    try { if(window.caches && caches.keys){ jobs.push(caches.keys().then(function(ks){ return Promise.all(ks.filter(function(k){ return k.indexOf('ghorfa') === 0; }).map(function(k){ return caches.delete(k); })); })); } } catch(e){}
    function go(){ var u = './index.html?fresh=' + Date.now(); try { location.replace(u); } catch(e){ location.href = u; } }
    Promise.all(jobs).catch(function(){}).then(function(){ setTimeout(go, 40); });
    setTimeout(go, 1200);
  }
  window.__ghorfaHeal = heal;
  function banner(msg){
    try {
      if(document.getElementById('bootfail') || !document.body) return;
      var d = document.createElement('div'); d.id = 'bootfail';
      d.style.cssText = 'position:fixed;left:8px;right:8px;bottom:64px;z-index:99999;background:#8C1D1D;color:#fff;font:600 12.5px/1.6 system-ui,sans-serif;padding:10px 12px;border-radius:10px;box-shadow:0 8px 20px rgba(0,0,0,.35)';
      var t = document.createElement('div'); t.textContent = 'حصل خطأ والتطبيق مافتحش. دوس تحديث وجرّب تاني.'; t.style.marginBottom = '6px';
      var b = document.createElement('button'); b.type = 'button'; b.textContent = 'تحديث';
      b.style.cssText = 'background:#fff;color:#8C1D1D;border:0;border-radius:8px;padding:7px 16px;font:700 12.5px system-ui,sans-serif';
      b.addEventListener('click', heal);
      d.appendChild(t); d.appendChild(b);
      if(msg){ var sm = document.createElement('div'); sm.textContent = String(msg).slice(0,140); sm.style.cssText = 'opacity:.85;font-weight:400;margin-top:6px;font-size:11px'; d.appendChild(sm); }
      document.body.appendChild(d);
    } catch(e){}
  }
  window.addEventListener('error', function(e){ banner(e && e.message); });
  window.addEventListener('unhandledrejection', function(e){ var r = e && e.reason; banner(r && (r.message || r)); });
  setTimeout(function(){
    try { if(!document.querySelector('[id^="scr-"].on')) banner('التطبيق مافتحش'); } catch(e){}
  }, 5000);
})();
