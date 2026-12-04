
'use strict';
/* ================= 공통 도구 ================= */
const $ = s => document.querySelector(s);
const DOW = ['일','월','화','수','목','금','토'];
const pad = n => String(n).padStart(2,'0');
const fmt = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const parseD = s => { const [y,m,d] = s.split('-').map(Number); return new Date(y, m-1, d, 12); };
const addDays = (d,n) => { const x = new Date(d); x.setDate(x.getDate()+n); return x; };
const mondayOf = d => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12); return addDays(x, -((x.getDay()+6)%7)); };
function isoOf(d){ const mon = mondayOf(d), thu = addDays(mon,3), y = thu.getFullYear(); const w1 = mondayOf(new Date(y,0,4,12)); return { y, w: 1 + Math.round((mon - w1)/(7*864e5)), mon }; }
const weekKey = d => { const {y,w} = isoOf(d); return `${y}-W${pad(w)}`; };
const mondayFromKey = k => { const [y,w] = k.split('-W').map(Number); return addDays(mondayOf(new Date(y,0,4,12)), (w-1)*7); };
const weekLabel = mon => { const t = addDays(mon,3); return `${t.getMonth()+1}월 ${Math.ceil(t.getDate()/7)}주차`; };
const weekLabelY = mon => `${addDays(mon,3).getFullYear()}년 ${weekLabel(mon)}`;
const monthOfWeek = mon => { const t = addDays(mon,3); return `${t.getFullYear()}-${pad(t.getMonth()+1)}`; };
const md = d => `${d.getMonth()+1}/${d.getDate()}`;
const mdw = d => `${md(d)}(${DOW[d.getDay()]})`;
const rangeTxt = mon => `${md(mon)}(월) ~ ${md(addDays(mon,6))}(일)`;
const won = n => Math.round(n||0).toLocaleString('ko-KR') + '원';
const num = n => Math.round(n||0).toLocaleString('ko-KR');
const pct = (a,b) => b > 0 ? (a/b*100).toFixed(1) + '%' : '-';
const signPct = (c,p) => p > 0 ? `${c >= p ? '+' : ''}${pct(c-p,p)}` : '-';
function short(n){ n = n||0; const s = n < 0 ? '-' : ''; n = Math.abs(n); if (n >= 1e8) return s + (n/1e8).toFixed(n >= 1e10 ? 0 : 1).replace(/\.0$/,'') + '억'; if (n >= 1e4) return s + Math.round(n/1e4).toLocaleString('ko-KR') + '만'; return s + Math.round(n).toLocaleString('ko-KR'); }
const todayStr = () => fmt(new Date());
const curMonth = () => todayStr().slice(0,7);
const hm = ms => { const d = new Date(ms||0); return `${md(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const ST = { plan:'계획', doing:'진행', done:'완료', hold:'보류' };
const NEXT = { plan:'doing', doing:'done', done:'hold', hold:'plan' };
function lsGet(k){ try { return localStorage.getItem('wn:'+k); } catch(e){ return null; } }
function lsSet(k,v){ try { localStorage.setItem('wn:'+k, v); } catch(e){} }

function h(tag, props, ...kids){
  const e = document.createElement(tag);
  if (props) for (const [k,v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'value') e.value = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) { if (c == null || c === false) continue; e.append(c instanceof Node ? c : document.createTextNode(String(c))); }
  return e;
}
const SVGNS = 'http://www.w3.org/2000/svg';
function sv(tag, attrs, ...kids){ const e = document.createElementNS(SVGNS, tag); for (const [k,v] of Object.entries(attrs||{})) e.setAttribute(k, v); for (const c of kids) { if (c==null) continue; e.append(c instanceof Node ? c : document.createTextNode(String(c))); } return e; }

let toastT;
function toast(msg){ const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(()=>{ t.hidden = true; }, 2800); }
const notes = new Map();
function setNote(key, msg){ if (msg) notes.set(key,msg); else notes.delete(key); $('#notes').replaceChildren(...[...notes.values()].map(m => h('p',{class:'note'}, m))); }
function armed(btn, label, fn){
  if (btn.dataset.armed === '1') { btn.dataset.armed = ''; btn.textContent = btn.dataset.orig; fn(); return; }
  btn.dataset.orig = btn.textContent; btn.dataset.armed = '1'; btn.textContent = label;
  setTimeout(()=>{ if (btn.dataset.armed === '1') { btn.dataset.armed = ''; btn.textContent = btn.dataset.orig; } }, 3500);
}
async function copyText(text, btn){
  let ok = false;
  try { if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); ok = true; } } catch(e){}
  if (!ok) { try { const ta = h('textarea',{style:'position:fixed;top:0;left:0;opacity:0'}); ta.value = text; document.body.append(ta); ta.select(); ok = document.execCommand('copy'); ta.remove(); } catch(e){} }
  if (ok) { const o = btn.textContent; btn.textContent = '복사됨'; setTimeout(()=>{ btn.textContent = o; }, 1400); }
  else toast('복사하지 못했어요. 글상자를 눌러 전체 선택(Ctrl+A) 후 복사해 주세요.');
}
function saveFile(filename, data, type){
  const url = URL.createObjectURL(new Blob([data], { type: type || 'text/plain;charset=utf-8' }));
  const a = h('a', { href:url, download:filename }); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

/* ================= 깃허브 데이터 저장소 ================= */
/* 저장 구조 (데이터 저장소 안)
   config.json                  엑셀 정리 기준·팀 이름
   tasks/2026-W48.json          주간 업무 (주차별 파일)
   goals/2026.json              월간 목표·일정 { "2026-11": [...] }
   sales/2026.json              주간 매출 요약 { "2026-W48": {...} }
   sales-items/2026-W48.json    주간 회원별·상품별 전체 합계
   reports/2026.json            확정 저장한 주간 보고 { "2026-W48": {text, savedAt} }
   (업무 한 건: type 업무 유형, title 업무명, detail 업무 내용, owner 담당자, status, result 실행 결과_다음번 참고 사항) */
const DEFAULT_CFG = {
  team_name: '도서영업부',
  sales: {
    columns: { member_id:'D', member_name:'E', product:'H', qty:'N', amount:'R' },
    channels: [ { id:'10949249', name:'쿠팡(로켓배송)' }, { id:'10941724', name:'네이버스마트스토어' } ],
    excluded: [ { id:'10000003', name:'비회원' } ],
    top_n: 4, products_per_member: 3
  }
};
const P = {
  week: k => `tasks/${k}.json`, goals: y => `goals/${y}.json`, sales: y => `sales/${y}.json`,
  items: k => `sales-items/${k}.json`, reports: y => `reports/${y}.json`, memos: y => `memos/${y}.json`
};
const GH = { api:'https://api.github.com', repo:'', branch:'main', token:'', push:false, login:'', name:'', isPrivate:true };
const cache = new Map();
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pending = 0;
function syncState(d){
  pending = Math.max(0, pending + d); $('#sync').textContent = pending > 0 ? '저장 중…' : '';
  if (pending === 0 && S.needRefresh) { S.needRefresh = false; setTimeout(refresh, 0); }
}
const encPath = p => p.split('/').map(encodeURIComponent).join('/');
function b64ToText(b64){
  const bin = atob(String(b64).replace(/\s/g,'')); const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder('utf-8').decode(bytes);
}
function textToB64(text){
  const bytes = new TextEncoder().encode(text); let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
async function ghFetch(method, url, body, extra){
  const headers = Object.assign({ 'Accept':'application/vnd.github+json', 'Authorization':'Bearer ' + GH.token, 'X-GitHub-Api-Version':'2022-11-28' }, extra || {});
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  let r;
  try { r = await fetch(GH.api + url, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined, cache:'no-store' }); }
  catch(e){ setNote('conn','깃허브에 연결할 수 없어요. 인터넷 연결을 확인해 주세요. 연결되면 자동으로 다시 불러와요.'); const err = new Error('깃허브에 연결할 수 없어요.'); err.net = true; throw err; }
  setNote('conn', null);
  if (r.status === 401) setNote('auth','접속 키가 올바르지 않거나 만료됐어요. 오른쪽 위 연결 설정에서 새 키를 넣어 주세요.');
  else if (r.ok) setNote('auth', null);
  return r;
}
async function ghError(r){
  let m = ''; try { m = (await r.json()).message || ''; } catch(e){}
  const rem = r.headers.get('x-ratelimit-remaining');
  let msg;
  if (r.status === 401) msg = '접속 키가 올바르지 않거나 만료됐어요. 연결 설정에서 새 키를 넣어 주세요.';
  else if ((r.status === 403 || r.status === 429) && rem === '0') msg = '깃허브 요청 한도를 넘었어요. 잠시 후 다시 시도해 주세요.';
  else if (r.status === 403) msg = '이 저장소에 저장할 권한이 없어요. 접속 키 권한(Contents: Read and write)을 확인해 주세요.';
  else if (r.status === 404) msg = '저장소를 찾을 수 없어요. 저장소 이름과 접속 키의 저장소 접근 범위를 확인해 주세요.';
  else msg = `깃허브 오류가 났어요 (${r.status}${m ? ': ' + m : ''})`;
  const e = new Error(msg); e.status = r.status;
  if (r.status === 409 || (r.status === 422 && /sha/i.test(m))) e.conflict = true;
  return e;
}
/* 파일 읽기: {data, sha}. 파일이 없으면 data=null */
async function ghRead(path){
  const c = cache.get(path);
  if (c && c.data === null && c.missAt && Date.now() - c.missAt < 60000) return c; // 없는 파일은 1분 동안 다시 묻지 않음
  const r = await ghFetch('GET', `/repos/${GH.repo}/contents/${encPath(path)}?ref=${encodeURIComponent(GH.branch)}`, undefined, c && c.etag ? { 'If-None-Match': c.etag } : undefined);
  if (r.status === 304 && c) { c.ts = Date.now(); return c; }
  if (r.status === 404) {
    if (c && c.localUntil > Date.now()) return c;
    const e = { data:null, sha:null, etag:null, localUntil:0, missAt: Date.now(), ts: Date.now() }; cache.set(path, e); return e;
  }
  if (!r.ok) throw await ghError(r);
  const j = await r.json();
  if (Array.isArray(j)) throw new Error(`${path}는 파일이 아니라 폴더예요.`);
  if (c && c.localUntil > Date.now() && c.sha && c.sha !== j.sha) return c; // 방금 저장한 내용보다 오래된 응답은 무시
  let text;
  if (j.encoding === 'base64' && j.content) text = b64ToText(j.content);
  else if (!j.size) text = '';
  else { // 1MB가 넘는 파일
    const br = await ghFetch('GET', `/repos/${GH.repo}/git/blobs/${j.sha}`);
    if (!br.ok) throw await ghError(br);
    text = b64ToText((await br.json()).content);
  }
  let data = null;
  try { data = text.trim() ? JSON.parse(text) : null; } catch(e){ throw new Error(`데이터 저장소의 ${path} 파일 내용이 올바르지 않아요. 직접 고친 적이 있다면 확인해 주세요.`); }
  const e = { data, sha:j.sha, etag: r.headers.get('ETag'), localUntil:0, ts: Date.now() }; cache.set(path, e); return e;
}
/* 폴더 목록: [{name, path, sha}] */
async function ghList(path){
  const key = 'dir:' + path, c = cache.get(key);
  const r = await ghFetch('GET', `/repos/${GH.repo}/contents/${encPath(path)}?ref=${encodeURIComponent(GH.branch)}`, undefined, c && c.etag ? { 'If-None-Match': c.etag } : undefined);
  if (r.status === 304 && c) return c.data;
  if (r.status === 404) { cache.set(key, { data:[], etag:null }); return []; }
  if (!r.ok) throw await ghError(r);
  const j = await r.json();
  const data = Array.isArray(j) ? j.filter(x => x.type === 'file').map(x => ({ name:x.name, path:x.path, sha:x.sha })) : [];
  cache.set(key, { data, etag: r.headers.get('ETag') }); return data;
}
async function ghWrite(path, data, sha, message, pretty){
  const text = JSON.stringify(data, null, pretty ? 2 : 0) + '\n';
  const body = { message, content: textToB64(text), branch: GH.branch };
  if (sha) body.sha = sha;
  const r = await ghFetch('PUT', `/repos/${GH.repo}/contents/${encPath(path)}`, body);
  if (!r.ok) throw await ghError(r);
  const j = await r.json();
  cache.set(path, { data, sha: j.content && j.content.sha, etag:null, localUntil: Date.now() + 90000, ts: Date.now() });
  for (const k of cache.keys()) if (k.startsWith('dir:')) cache.delete(k);
}
async function ghDelete(path, sha, message){
  const r = await ghFetch('DELETE', `/repos/${GH.repo}/contents/${encPath(path)}`, { message, sha, branch: GH.branch });
  if (!r.ok && r.status !== 404) throw await ghError(r);
  cache.set(path, { data:null, sha:null, etag:null, localUntil: Date.now() + 90000, ts: Date.now() });
  for (const k of cache.keys()) if (k.startsWith('dir:')) cache.delete(k);
}
/* 같은 파일 저장은 차례대로 처리 (내 저장끼리 부딪히지 않게) */
const queues = new Map();
function enqueue(key, job){
  const p = (queues.get(key) || Promise.resolve()).then(job, job);
  queues.set(key, p);
  const clean = () => { if (queues.get(key) === p) queues.delete(key); };
  p.then(clean, clean);
  return p;
}
/* 고치고 → 저장. 방금 읽은 내용이 있으면 바로 저장하고, 다른 사람이 먼저 저장했으면(충돌) 다시 읽어서 재시도 */
function mutate(path, fn, message, pretty){ return enqueue(path, () => mutateNow(path, fn, message, pretty)); }
async function mutateNow(path, fn, message, pretty){
  for (let i = 0; i < 5; i++) {
    const c = cache.get(path);
    const cur = (i === 0 && c && c.ts && Date.now() - c.ts < 120000) ? c : await ghRead(path);
    const next = fn(cur.data == null ? null : JSON.parse(JSON.stringify(cur.data)));
    if (next === undefined) return cur.data;
    try {
      if (next === null) { if (cur.sha) await ghDelete(path, cur.sha, message); }
      else await ghWrite(path, next, cur.sha, message, pretty);
      return next;
    } catch(e){
      if (!e.conflict) throw e;
      cache.delete(path); await sleep(400 + Math.random() * 900);
    }
  }
  throw new Error('다른 사람이 같은 자료를 동시에 고치고 있어요. 잠시 후 다시 시도해 주세요.');
}
async function pmap(arr, n, fn){
  const out = new Array(arr.length); let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, arr.length) }, async () => { while (i < arr.length) { const j = i++; out[j] = await fn(arr[j]); } }));
  return out;
}
/* 화면은 먼저 바꾸고 저장은 뒤에서. 실패하면 저장된 내용으로 되돌림 */
function save(fn, okMsg){
  if (!GH.push) { toast('보기 전용 연결이에요. 저장하려면 쓰기 권한이 있는 접속 키가 필요해요.'); refresh(); return Promise.resolve(false); }
  syncState(1);
  return Promise.resolve().then(fn).then(
    () => { if (okMsg) toast(okMsg); return true; },
    e => { toast(`${(e && e.message) || '저장하지 못했어요.'} 화면을 저장된 내용으로 되돌렸어요.`); S.needRefresh = true; return false; })
    .finally(() => syncState(-1));
}
async function write(fn, okMsg){
  if (!GH.push) { toast('보기 전용 연결이에요. 저장하려면 쓰기 권한이 있는 접속 키가 필요해요.'); return false; }
  syncState(1);
  try { await fn(); if (okMsg) toast(okMsg); await refresh(); return true; }
  catch(e){ toast(e.message || '저장하지 못했어요.'); refresh(); return false; }
  finally { syncState(-1); }
}

/* ================= 상태 ================= */
const S = {
  cfg:null, site:{}, tab:'weekly', mon: mondayOf(new Date()), month: curMonth(),
  weekTasks:[], weekLoaded:false, monthTasks:[], monthLoaded:false,
  sales:new Map(), salesLoaded:false, salesYears:[], reports:new Map(), monthDoc:null,
  lastYear:{ key:'', tasks:[] }, editing:null, upload:null,
  txtMode:'all', rank:'member',
  archYear: new Date().getFullYear(), arch:null, started:false, owner:'', resType:'',
  events:[], evCols:null, evSales:new Map(), evUp:null, needRefresh:false
};
const ro = () => !GH.push;

function yearsNeeded(){
  const ys = new Set(), add = y => { ys.add(y); ys.add(y-1); };
  add(isoOf(S.mon).y); add(isoOf(addDays(S.mon,7)).y); add(Number(S.month.slice(0,4))); add(S.archYear);
  return [...ys];
}
async function loadYearMaps(dir){
  const files = await ghList(dir);
  const years = files.map(f => /^(\d{4})\.json$/.exec(f.name)).filter(Boolean).map(m => Number(m[1]));
  const docs = await Promise.all(yearsNeeded().filter(y => years.includes(y)).map(y => ghRead(`${dir}/${y}.json`)));
  const map = new Map();
  docs.forEach(d => { if (d.data) for (const [k,v] of Object.entries(d.data)) map.set(k, { ...v, week:k }); });
  return { map, years };
}
async function loadSales(){ const { map, years } = await loadYearMaps('sales'); S.sales = map; S.salesYears = years; S.salesLoaded = true; }
async function loadReports(){ S.reports = (await loadYearMaps('reports')).map; }
async function loadEvSales(){ S.evSales = (await loadYearMaps('event-sales')).map; }
async function loadEvents(){ const d = (await ghRead('events.json')).data || {}; S.events = Array.isArray(d.events) ? d.events : []; S.evCols = d.cols || null; }
function uniqById(arr){
  const m = new Map();
  for (const t of arr || []) { if (!t) continue; const k = t.id || JSON.stringify(t); const o = m.get(k); if (!o || (t.updatedAt||0) > (o.updatedAt||0)) m.set(k, o ? { ...t } : t); }
  return [...m.values()];
}
const weekTasksOf = d => (d && Array.isArray(d.tasks)) ? uniqById(d.tasks) : [];
async function loadWeek(){
  const a = weekKey(S.mon), b = weekKey(addDays(S.mon,7));
  const [da, db] = await Promise.all([ghRead(P.week(a)), ghRead(P.week(b))]);
  if (weekKey(S.mon) !== a) return;
  S.weekTasks = uniqById([...weekTasksOf(da.data), ...weekTasksOf(db.data)]); S.weekLoaded = true;
}
async function loadLastYear(){
  const {y,w} = isoOf(S.mon), key = `${y-1}-W${pad(w)}`;
  if (S.lastYear.key !== key) S.lastYear = { key, tasks:[] };
  const d = await ghRead(P.week(key));
  if (S.lastYear.key === key) S.lastYear.tasks = weekTasksOf(d.data);
}
async function loadMonth(){
  const m = S.month, y = m.slice(0,4), { first, last } = monthParts(), keys = [];
  for (let mon = mondayOf(first); mon <= last; mon = addDays(mon,7)) keys.push(weekKey(mon));
  const [weeks, goals] = await Promise.all([Promise.all(keys.map(k => ghRead(P.week(k)))), ghRead(P.goals(y))]);
  if (S.month !== m) return;
  const weekly = weeks.flatMap(d => weekTasksOf(d.data)).filter(t => t.month === m);
  S.monthTasks = uniqById([...((goals.data && goals.data[m]) || []), ...weekly]); S.monthLoaded = true;
}
async function loadArchive(){
  const Y = S.archYear;
  const files = await ghList('tasks');
  const want = files.map(f => /^(\d{4})-W(\d{2})\.json$/.exec(f.name)).filter(Boolean)
    .filter(m => Number(m[1]) === Y || (Number(m[1]) === Y+1 && m[2] === '01') || (Number(m[1]) === Y-1 && Number(m[2]) >= 52))
    .map(m => P.week(`${m[1]}-W${m[2]}`));
  const [docs, goals] = await Promise.all([pmap(want, 6, p => ghRead(p)), ghRead(P.goals(Y))]);
  if (S.archYear !== Y) return;
  const tasks = docs.flatMap(d => weekTasksOf(d.data)).filter(t => (t.month||'').startsWith(Y + '-'));
  Object.values(goals.data || {}).forEach(arr => tasks.push(...arr));
  if (!S.arch || S.arch.year !== Y) S.arch = { year:Y, tasks:null, items:null };
  S.arch.tasks = tasks;
}
const salesSig = Y => [...S.sales.values()].filter(s => s.year === Y).map(s => s.week + ':' + s.uploadedAt).sort().join('|');
const itemsFresh = Y => !!(S.arch && S.arch.year === Y && S.arch.items && S.arch.sig === salesSig(Y));
async function loadItems(){
  const Y = S.archYear, sig = salesSig(Y);
  if (itemsFresh(Y)) return S.arch.items;
  const files = (await ghList('sales-items')).filter(f => f.name.startsWith(Y + '-W')).sort((a,b) => a.name.localeCompare(b.name));
  const docs = await pmap(files, 6, f => ghRead(f.path));
  const items = docs.map((d,i) => ({ week: files[i].name.replace('.json',''), members:(d.data && d.data.members) || [], products:(d.data && d.data.products) || [] }));
  if (!S.arch || S.arch.year !== Y) S.arch = { year:Y, tasks:null, items:null };
  S.arch.items = items; S.arch.sig = sig; return items;
}

let refreshing = null, refreshAgain = false;
async function refresh(){
  if (!S.started) return;
  if (pending > 0) { S.needRefresh = true; return; }
  if (refreshing) { refreshAgain = true; return refreshing; }
  refreshing = (async () => {
    do {
      refreshAgain = false;
      try {
        const jobs = [loadSales(), loadReports(), loadEvSales(), loadEvents()];
        if (S.tab === 'weekly') jobs.push(loadWeek(), loadLastYear());
        if (S.tab === 'monthly') jobs.push(loadMonth());
        if (S.tab === 'archive') jobs.push(loadArchive());
        await Promise.all(jobs);
      } catch(e){ if (!e.net && e.status !== 401) toast(e.message); }
      renderCurrent();
    } while (refreshAgain);
  })();
  try { await refreshing; } finally { refreshing = null; }
}
function renderCurrent(){
  ownerList();
  if (S.tab === 'weekly') { if (!S.editing) renderWeekLists(); renderSales(); if (!S.upload) renderUpload(); renderEvents(); renderLastYear(); renderTxt(); }
  if (S.tab === 'monthly' && !S.editing) renderMonth();
  if (S.tab === 'archive') renderArchive();
}

/* ================= 업무 저장 ================= */
const sortTasks = arr => arr.slice().sort((a,b) => (a.date||'').localeCompare(b.date||'') || (a.createdAt||0) - (b.createdAt||0));
const newId = () => (window.crypto && crypto.randomUUID) ? crypto.randomUUID().replace(/-/g,'') : Date.now().toString(36) + Math.random().toString(36).slice(2);
function normTask(t){
  if (t.kind === 'weekly') { const d = parseD(t.date); t.week = weekKey(d); t.month = t.date.slice(0,7); }
  else { t.week = ''; if (t.date) t.month = t.date.slice(0,7); }
  return t;
}
function taskLoc(t){
  if (t.kind === 'weekly') return { path: P.week(t.week), key: t.week, get: d => weekTasksOf(d), set: (d, arr) => { d = d || { week: t.week }; d.tasks = arr; return d; } };
  return { path: P.goals(t.month.slice(0,4)), key: t.month, get: d => uniqById((d && d[t.month]) || []), set: (d, arr) => { d = d || {}; if (arr.length) d[t.month] = arr; else delete d[t.month]; return d; } };
}
function putTask(t, msg){ const L = taskLoc(t); return mutate(L.path, d => { const arr = L.get(d).filter(x => x.id !== t.id); arr.push(t); return L.set(d, arr); }, msg); }
function dropTask(t, msg){ const L = taskLoc(t); return mutate(L.path, d => { const arr = L.get(d); if (!arr.some(x => x.id === t.id)) return undefined; return L.set(d, arr.filter(x => x.id !== t.id)); }, msg); }
const TASK_TYPES = ['기획전','인스타그램','CRM','상품 운영','유튜브','외부 플랫폼','기타'];
const taskTypes = () => (S.cfg && Array.isArray(S.cfg.task_types) && S.cfg.task_types.length) ? S.cfg.task_types : TASK_TYPES;
const firstLine = v => String(v || '').split(/\r?\n/).map(x => x.trim()).find(Boolean) || '';
const tyTag = t => t.type ? `[${t.type}] ` : '';
const ownerOk = t => !S.owner || (t.owner || '') === S.owner;
function myOwner(){ const o = lsGet('owner') || ''; return (o && (o === GH.login || o === GH.name)) ? '' : o; }
function typeSel(val, required){
  const list = taskTypes();
  return h('select',{'aria-label':'업무 유형', required: !!required, class:'f-ty'},
    h('option',{value:'', selected:!val, disabled: !!required}, '업무 유형'),
    list.map(x => h('option',{value:x, selected: x === val}, x)),
    val && !list.includes(val) ? h('option',{value:val, selected:true}, val) : null);
}
/* 화면에 있는 목록을 바로 고침 (저장은 뒤에서) */
function localApply(t, removeId){
  const wA = weekKey(S.mon), wB = weekKey(addDays(S.mon,7));
  const rm = arr => removeId ? arr.filter(x => x.id !== removeId) : arr;
  S.weekTasks = rm(S.weekTasks); S.monthTasks = rm(S.monthTasks); S.lastYear.tasks = rm(S.lastYear.tasks);
  if (S.arch && S.arch.tasks) S.arch.tasks = rm(S.arch.tasks);
  if (t) {
    if (t.kind === 'weekly' && (t.week === wA || t.week === wB)) S.weekTasks.push(t);
    if (t.month === S.month) S.monthTasks.push(t);
    if (t.kind === 'weekly' && t.week === S.lastYear.key) S.lastYear.tasks.push(t);
    if (S.arch && S.arch.tasks && (t.month || '').startsWith(S.arch.year + '-')) S.arch.tasks.push(t);
  }
  renderCurrent();
}
function addTask(o){
  const t = normTask({ id:newId(), kind:o.kind, type:(o.type||'').slice(0,30), title:o.title.slice(0,200), detail:(o.detail||'').slice(0,2000), result:'', owner:(o.owner||'').slice(0,30), status:'plan', date:o.date||'', week:'', month:o.month||'', createdAt:Date.now(), updatedAt:Date.now() });
  if (ro()) { toast('보기 전용 연결이에요.'); return Promise.resolve(false); }
  localApply(t);
  return save(() => putTask(t, `업무 추가: ${t.title}`));
}
function updTask(t, patch){
  const nt = normTask({ ...t, ...patch, updatedAt: Date.now() });
  if (ro()) { toast('보기 전용 연결이에요.'); return Promise.resolve(false); }
  localApply(nt, t.id);
  return save(() => updTaskRemote(t, patch, nt));
}
async function updTaskRemote(t, patch, nt){
  const a = taskLoc(t), b = taskLoc(nt);
  if (a.path === b.path && a.key === b.key) {
    await mutate(a.path, d => {
      const arr = a.get(d), i = arr.findIndex(x => x.id === t.id);
      if (i < 0) throw new Error('다른 사람이 이미 삭제한 업무예요.');
      arr[i] = { ...arr[i], ...patch, week: nt.week, month: nt.month, updatedAt: nt.updatedAt };
      return a.set(d, arr);
    }, `업무 수정: ${nt.title}`);
  } else {
    await putTask(nt, `업무 이동: ${nt.title}`);
    await dropTask(t, `업무 이동: ${nt.title}`);
  }
}
function delTask(t){
  if (ro()) { toast('보기 전용 연결이에요.'); return Promise.resolve(false); }
  localApply(null, t.id);
  return save(() => dropTask(t, `업무 삭제: ${t.title}`));
}

function ownerList(){
  const set = new Set();
  [...S.weekTasks, ...S.monthTasks, ...S.lastYear.tasks, ...((S.arch && S.arch.tasks) || [])].forEach(t => { if (t.owner && t.owner !== GH.login) set.add(t.owner); });
  const mine = myOwner(); if (mine) set.add(mine);
  const names = [...set].sort((a,b) => a.localeCompare(b,'ko'));
  $('#owners').replaceChildren(...names.map(n => h('option',{value:n})));
  const opts = names.includes(S.owner) || !S.owner ? names : [...names, S.owner];
  document.querySelectorAll('.ownerSel').forEach(sel => {
    sel.replaceChildren(h('option',{value:'', selected:!S.owner}, '전체'), ...opts.map(n => h('option',{value:n, selected: n === S.owner}, n)));
  });
}
function taskRow(t, opt = {}){
  const chip = h('button', { class:`chip s-${t.status||'plan'}`, type:'button', title:'눌러서 상태 바꾸기 (계획→진행→완료→보류)', disabled: ro(),
    'aria-label':`상태 ${ST[t.status]||'계획'}, 눌러서 바꾸기`, onclick: () => updTask(t, { status: NEXT[t.status] || 'doing' }) }, ST[t.status] || '계획');
  const sub = firstLine(t.detail);
  const body = h('button',{class:'t-body', type:'button', title:'눌러서 업무 내용·실행 결과 보기', onclick: () => openTask(t)},
    h('span',{class:'t-line'},
      opt.showDate && t.date ? h('span',{class:'t-date'}, mdw(parseD(t.date))) : null,
      t.type ? h('span',{class:'t-type'}, t.type) : null,
      h('span',{class:'t-title'}, t.title),
      t.owner ? h('span',{class:'t-owner'}, t.owner) : null,
      t.result ? h('span',{class:'t-res', title:'실행 결과 기록됨'}, '결과') : null),
    sub ? h('span',{class:'t-sub'}, sub) : null);
  const acts = ro() ? null : h('span',{class:'t-acts'},
    h('button',{class:'icon',type:'button','aria-label':'자세히',onclick:()=>openTask(t)}, '자세히'),
    h('button',{class:'icon danger',type:'button','aria-label':'삭제',onclick:e=>armed(e.currentTarget,'삭제?',()=>delTask(t))}, '삭제'));
  return h('div',{class:'task' + (t.status === 'done' ? ' is-done' : '')}, chip, body, acts);
}
function openTask(t){
  const d = $('#tdlg'), dis = ro(), weekly = t.kind === 'weekly';
  const date = h('input',{type:'date', value:t.date||'', disabled:dis});
  const type = typeSel(t.type, false); type.disabled = dis;
  const owner = h('input',{type:'text', value:t.owner||'', maxlength:'30', list:'owners', placeholder:'담당자', disabled:dis});
  const status = h('select',{disabled:dis}, Object.entries(ST).map(([k,v]) => h('option',{value:k, selected:(t.status||'plan') === k}, v)));
  const title = h('input',{type:'text', value:t.title, maxlength:'200', disabled:dis});
  const detail = h('textarea',{rows:'5', maxlength:'2000', readonly:dis, placeholder:'업무 내용을 자세히 적어 두세요.'});
  const result = h('textarea',{rows:'6', maxlength:'3000', readonly:dis, placeholder:'무엇을 했고 결과가 어땠는지, 다음번에 참고할 점을 적어 두세요. TXT에는 들어가지 않고, 월간·기록 화면과 내년 같은 주차에서 다시 볼 수 있어요.'});
  detail.value = t.detail || ''; result.value = t.result || '';
  const fld = (label, el, cls, hint) => h('label',{class:'tf' + (cls ? ' ' + cls : '')}, h('span',null,label), el, hint ? h('small',null,hint) : null);
  const close = () => { if (d.close) d.close(); else d.removeAttribute('open'); };
  const saveBtn = dis ? null : h('button',{class:'primary',type:'submit'},'저장');
  const form = h('form',{class:'tform', onsubmit: async e => {
    e.preventDefault();
    if (dis) return close();
    const v = title.value.trim(); if (!v) { title.focus(); return; }
    if (weekly && !date.value) { date.focus(); return; }
    const patch = { date: date.value, type: type.value, title: v.slice(0,200), owner: owner.value.trim().slice(0,30), status: status.value, detail: detail.value.slice(0,2000), result: result.value.slice(0,3000) };
    if (Object.keys(patch).every(k => (patch[k] || '') === (t[k] || ''))) return close();
    close();
    updTask(t, patch);
  }},
    h('h3',null, weekly ? '업무 상세' : '월간 목표·일정 상세'),
    h('div',{class:'tgrid'}, fld(weekly ? '날짜' : '마감일', date), fld('업무 유형', type), fld('담당자', owner), fld('상태', status)),
    fld('업무명', title),
    fld('업무 내용', detail, '', '주간 보고 TXT에는 모두, 월간 정리 TXT에는 첫 줄만 들어가요.'),
    fld('실행 결과_다음번 참고 사항', result, 'res', 'TXT에는 들어가지 않아요.'),
    h('p',{class:'muted',style:'font-size:12.5px;margin:0'}, `등록 ${hm(t.createdAt)}` + (t.updatedAt && t.updatedAt !== t.createdAt ? ` · 최근 수정 ${hm(t.updatedAt)}` : '')),
    h('div',{class:'actions'}, saveBtn, h('button',{class:'ghost',type:'button',onclick:close}, dis ? '닫기' : '취소'),
      dis ? null : h('button',{class:'ghost danger-btn',type:'button',style:'margin-left:auto',onclick:e=>armed(e.currentTarget,'정말 삭제할까요?', () => { close(); delTask(t); })}, '삭제')));
  d.replaceChildren(form);
  if (d.showModal) d.showModal(); else d.setAttribute('open','');
  setTimeout(() => (dis ? null : (t.detail ? result : detail).focus()), 0);
}
function rerender(){
  if (S.tab === 'weekly') { renderWeekLists(); renderTxt(); }
  if (S.tab === 'monthly') renderMonth();
}

/* ================= 주간 화면 ================= */
function weekForm(mon, box){
  if (ro()) return '';
  const tday = todayStr();
  const sel = h('select',{'aria-label':'날짜'}, [0,1,2,3,4,5,6].map(i => { const d = addDays(mon,i); return h('option',{value:fmt(d), selected: fmt(d) === tday}, mdw(d)); }));
  sel.classList.add('f-d');
  const ty = typeSel('', true);
  const ow = h('input',{type:'text', class:'f-ow', placeholder:'담당자', list:'owners', maxlength:'30','aria-label':'담당자', required:true, value: myOwner()});
  const ti = h('input',{type:'text', class:'f-ti', placeholder:'업무명', maxlength:'200','aria-label':'업무명'});
  const de = h('textarea',{class:'f-de', rows:'2', maxlength:'2000', placeholder:'업무 내용 (여러 줄 가능)', 'aria-label':'업무 내용'});
  const btn = h('button',{class:'primary f-btn',type:'submit'},'추가');
  const f = h('form',{class:'addf w', onsubmit: e => {
    e.preventDefault();
    const title = ti.value.trim(); if (!title) { ti.focus(); return; }
    lsSet('owner', ow.value.trim());
    const o = { kind:'weekly', date: sel.value, type: ty.value, title, detail: de.value.trim(), owner: ow.value.trim() };
    ti.value = ''; de.value = '';
    addTask(o);
    setTimeout(() => { const n = $(`#${box}`).querySelector('.f-ti'); if (n) n.focus(); }, 0);
  }}, sel, ty, ow, ti, de, h('span',{class:'f-hint'},'실행 결과는 추가한 뒤 업무를 눌러 적어요'), btn);
  de.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) f.requestSubmit(); });
  return f;
}
function changeWeek(mon){
  S.mon = mondayOf(mon); S.weekLoaded = false; S.weekTasks = []; S.upload = null; S.editing = null;
  renderWeekHeader(); refresh();
}
function renderWeekHeader(){
  const a = S.mon, b = addDays(a,7);
  $('#wTitle').textContent = `${weekLabelY(a)} 주간 보고`;
  $('#wSub').textContent = `${rangeTxt(a)} 실적과 다음 주 계획을 함께 정리해요`;
  $('#hA').textContent = `${weekLabel(a)} 실적`;
  $('#rA').textContent = `${rangeTxt(a)} · TXT의 지난 주간 Action plan`;
  $('#hB').textContent = `${weekLabel(b)} 계획`;
  $('#rB').textContent = `${rangeTxt(b)} · TXT의 예정 주간 Action plan`;
  $('#fA').replaceChildren(weekForm(a, 'fA'));
  $('#fB').replaceChildren(weekForm(b, 'fB'));
  S.evUp = null;
  renderWeekLists(); renderSales(); renderUpload(); renderEvents(); renderLastYear(); renderTxt();
}
function renderDays(mon, box, countEl){
  const key = weekKey(mon);
  const tasks = sortTasks(S.weekTasks.filter(t => t.week === key));
  const done = tasks.filter(t => t.status === 'done').length;
  countEl.textContent = tasks.length ? `완료 ${done} / ${tasks.length}` : '';
  const tday = todayStr(), rows = [];
  for (let i = 0; i < 7; i++) {
    const d = addDays(mon,i), ds = fmt(d), its = tasks.filter(t => t.date === ds);
    if (i >= 5 && !its.length) continue;
    rows.push(h('div',{class:'day' + (ds === tday ? ' today' : '') + (i >= 5 ? ' weekend' : '')},
      h('div',{class:'dl'}, h('b',null,d.getDate()), h('span',null,DOW[d.getDay()])),
      h('div',{class:'dt'}, its.map(t => taskRow(t)))));
  }
  if (!S.weekLoaded) rows.unshift(h('p',{class:'empty-note'},'불러오는 중…'));
  box.replaceChildren(...rows);
  return tasks;
}
function renderWeekLists(){
  const a = S.mon;
  const ta = renderDays(a, $('#dA'), $('#cA'));
  renderDays(addDays(a,7), $('#dB'), $('#cB'));
  const left = ta.filter(t => t.status === 'plan' || t.status === 'doing');
  $('#xA').replaceChildren(left.length && !ro() ? h('button',{class:'ghost sm',type:'button', onclick: e => armed(e.currentTarget, `${left.length}건을 다음 주 같은 요일로 옮길까요? 한 번 더 누르세요`, () => carryOver(left))}, `미완료 ${left.length}건 다음 주로 넘기기`) : '');
}
function carryOver(left){
  const from = weekKey(S.mon), ids = new Set(left.map(t => t.id));
  const moved = left.map(t => normTask({ ...t, date: fmt(addDays(parseD(t.date),7)), updatedAt: Date.now() }));
  const to = moved[0].week;
  if (ro()) return;
  moved.forEach(t => localApply(t, t.id));
  return save(async () => {
    await mutate(P.week(to), d => { d = d || { week:to, tasks:[] }; d.tasks = weekTasksOf(d).filter(x => !ids.has(x.id)).concat(moved); return d; }, `미완료 업무 ${moved.length}건 다음 주로 이동`);
    await mutate(P.week(from), d => { if (!d) return undefined; d.tasks = weekTasksOf(d).filter(x => !ids.has(x.id)); return d; }, `미완료 업무 ${moved.length}건 다음 주로 이동`);
  }, '미완료 업무를 다음 주로 옮겼어요.');
}

/* ================= 엑셀 매출 정리 (기준은 config.json) ================= */
/* PARSE-START */
function toNum(v){
  if (typeof v === 'number') return v;
  if (v == null) return NaN;
  let s = String(v).replace(/[,\s원₩]/g,'');
  let neg = false; if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1,-1); }
  if (!/^-?\d+(\.\d+)?$/.test(s)) return NaN;
  return neg ? -parseFloat(s) : parseFloat(s);
}
function normId(v){
  if (typeof v === 'number') return Number.isFinite(v) ? String(Math.round(v)) : '';
  const s = String(v == null ? '' : v).trim().replace(/\.0+$/,'');
  if (!/^\d+$/.test(s)) return '';
  return s.replace(/^0+(?=\d)/,'');
}
function colIndex(letter){
  let n = 0; for (const ch of String(letter).trim().toUpperCase()) n = n*26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}
function analyzeSales(rows, sc){
  const ci = { id: colIndex(sc.columns.member_id), name: colIndex(sc.columns.member_name), prod: colIndex(sc.columns.product), qty: colIndex(sc.columns.qty), amt: colIndex(sc.columns.amount) };
  const chMap = new Map((sc.channels||[]).map(c => [normId(c.id), { id:String(c.id), name:c.name, a:0, q:0, rows:0 }]));
  const exSet = new Set((sc.excluded||[]).map(e => normId(e.id)));
  const members = new Map(), products = new Map();
  let used = 0, skipped = 0, exRows = 0, exAmt = 0, total = 0;
  for (const row of rows) {
    const r = row || [];
    const id = normId(r[ci.id]); const a = toNum(r[ci.amt]);
    if (!id || isNaN(a)) { skipped++; continue; }
    if (exSet.has(id)) { exRows++; exAmt += a; continue; }
    const q0 = toNum(r[ci.qty]), q = isNaN(q0) ? 0 : q0;
    const prod = String(r[ci.prod] == null ? '' : r[ci.prod]).trim() || '(상품명 없음)';
    used++; total += a;
    let p = products.get(prod); if (!p) { p = { n:prod, a:0, q:0 }; products.set(prod, p); } p.a += a; p.q += q;
    const ch = chMap.get(id);
    if (ch) { ch.a += a; ch.q += q; ch.rows++; continue; }
    const nm = String(r[ci.name] == null ? '' : r[ci.name]).trim();
    let m = members.get(id); if (!m) { m = { id, name:nm, a:0, q:0, prods:new Map() }; members.set(id, m); }
    if (!m.name && nm) m.name = nm;
    m.a += a; m.q += q;
    let mp = m.prods.get(prod); if (!mp) { mp = { n:prod, a:0, q:0 }; m.prods.set(prod, mp); } mp.a += a; mp.q += q;
  }
  const K = sc.products_per_member || 3, R = x => Math.round(x);
  const memberList = [...members.values()].sort((x,y) => y.a - x.a).map(m => {
    const ps = [...m.prods.values()].sort((x,y) => y.a - x.a);
    return { id:m.id, name:m.name.slice(0,60), a:R(m.a), q:R(m.q), pc:ps.length, p: ps.slice(0,K).map(p => ({ n:p.n.slice(0,120), a:R(p.a), q:R(p.q) })) };
  });
  const productList = [...products.values()].sort((x,y) => y.a - x.a).map(p => ({ n:p.n.slice(0,200), a:R(p.a), q:R(p.q) }));
  const channels = [...chMap.values()].map(c => ({ id:c.id, name:c.name, a:R(c.a), q:R(c.q), rows:c.rows }));
  return { channels, members: memberList, products: productList, total: R(total),
    memberTotal: R(memberList.reduce((s,m) => s + m.a, 0)), used, skipped, exRows, exAmt: R(exAmt) };
}
const prodText = m => (m.p||[]).map(p => p.n).join(', ') + (m.pc > (m.p||[]).length ? ` 외 ${m.pc - m.p.length}종` : '');
/* PARSE-END */

function chAmount(s, ch){ const c = (s.channels||[]).find(x => normId(x.id) === normId(ch.id)); return c ? c.a : 0; }
function salesView(res){
  const N = S.cfg.sales.top_n || 4;
  const chs = h('div',{class:'chs'}, res.channels.map(c => h('div',{class:'chbox'}, h('span',null,c.name), h('b',null, won(c.a)))));
  const top = res.members.slice(0, N);
  const list = top.length ? h('ol',{class:'ranks'}, top.map((m,i) => h('li',{class:'rank'},
    h('span',{class:'no'}, i+1),
    h('span',{class:'nm'}, h('span',{class:'mid'}, m.id), m.name || '(이름 없음)'),
    h('span',{class:'amt'}, won(m.a)),
    h('span',{class:'sub'}, h('span',null,`수량 ${num(m.q)}`), h('span',{class:'ptxt'}, prodText(m)))))) : h('p',{class:'empty-note'},'회원 매출이 없어요.');
  return [chs, h('h3',{class:'subh'}, `회원 매출 상위 ${N}`), list];
}
function renderSales(){
  const key = weekKey(S.mon), s = S.sales.get(key), box = $('#salesSaved');
  if (!s) {
    $('#salesMeta').textContent = '';
    box.replaceChildren(h('p',{class:'empty-note'}, !S.salesLoaded ? '불러오는 중…' : `${weekLabel(S.mon)} 매출 자료가 아직 없어요. 엑셀을 올리면 바로 정리해요.`));
    return;
  }
  $('#salesMeta').textContent = `전체 ${won(s.total)}`;
  const rest = (s.top||[]).slice(S.cfg.sales.top_n || 4, 10);
  const more = rest.length ? h('details',{class:'more'}, h('summary',null,`회원 ${(S.cfg.sales.top_n||4)+1}~${(S.cfg.sales.top_n||4)+rest.length}위 보기`),
    h('ol',{start:String((S.cfg.sales.top_n||4)+1)}, rest.map(m => h('li',null, h('span',null,`${m.id} ${m.name}`), h('span',null,won(m.a)))))) : null;
  const meta = h('div',{class:'actions'},
    h('span',{class:'muted'}, `회원 ${num(s.memberCount)}곳 · 회원 매출 ${won(s.memberTotal)} · 제외 ${num(s.exRows)}행 · ${s.fileName||'파일'} ${hm(s.uploadedAt)} 업로드`),
    ro() ? null : h('button',{class:'icon danger',type:'button',onclick:e=>armed(e.currentTarget,'매출 자료 삭제?', () => { S.sales.delete(key); renderSales(); renderUpload(); renderTxt(); save(async () => {
      await mutate(P.sales(key.slice(0,4)), d => { if (!d || !d[key]) return undefined; delete d[key]; return d; }, `주간 매출 삭제: ${key}`);
      await mutate(P.items(key), d => d ? null : undefined, `매출 상세 삭제: ${key}`);
    }, '매출 자료를 삭제했어요.'); })}, '이 주 매출 삭제'));
  box.replaceChildren(...salesView({ channels: s.channels||[], members: s.top||[] }), more, meta);
}
async function readFile(file){
  if (typeof XLSX === 'undefined') { toast('엑셀 읽기 도구를 불러오지 못했어요. 페이지를 새로 고쳐 주세요.'); return; }
  try {
    const buf = await file.arrayBuffer(); let wb;
    if (/\.csv$/i.test(file.name)) {
      let text = new TextDecoder('utf-8').decode(buf);
      if (text.includes('\uFFFD')) { try { text = new TextDecoder('euc-kr').decode(buf); } catch(e){} }
      wb = XLSX.read(text, { type:'string', raw:true });
    } else wb = XLSX.read(buf, { type:'array' });
    S.upload = { fileName: file.name.slice(0,120), wb, sheet: wb.SheetNames[0] };
    prepUpload(); renderUpload();
  } catch(e){ toast('파일을 읽지 못했어요. .xlsx, .xls, .csv 파일인지 확인해 주세요.'); }
}
/* 표가 B열 등에서 시작해도 열 위치가 밀리지 않도록 항상 A1부터 읽음 */
function sheetRows(ws){
  if (!ws || !ws['!ref']) return [];
  const r = XLSX.utils.decode_range(ws['!ref']); r.s.c = 0; r.s.r = 0;
  return XLSX.utils.sheet_to_json(ws, { header:1, defval:'', raw:true, blankrows:false, range:r });
}
function prepUpload(){
  const up = S.upload;
  up.rows = sheetRows(up.wb.Sheets[up.sheet]);
  up.res = analyzeSales(up.rows, S.cfg.sales);
}
function columnPeek(rows){
  const C = S.cfg.sales.columns, keys = [['member_id','회원번호'],['amount','매출금액']];
  const sample = rows.filter(r => r && r.some(v => v !== '' && v != null)).slice(0,3);
  return h('div',{class:'upsum'}, '파일 앞부분에서 읽은 값: ',
    h('ul',{class:'ly-list'}, sample.map((r,i) => h('li',null, keys.map(([k,label]) => `${C[k]}열(${label}) = ${r[colIndex(C[k])] === '' || r[colIndex(C[k])] == null ? '빈칸' : String(r[colIndex(C[k])]).slice(0,30)}`).join(' · ')))),
    '회원번호는 숫자만, 매출금액은 숫자로 된 칸이어야 해요. 다른 값이 보이면 config.json의 열 알파벳을 확인해 주세요.');
}
function renderUpload(){
  const box = $('#salesUp'), up = S.upload;
  if (ro()) { box.replaceChildren(); return; }
  if (!up) {
    const input = h('input',{type:'file', accept:'.xlsx,.xls,.csv', onchange: e => { const f = e.target.files[0]; if (f) readFile(f); }});
    const has = S.sales.has(weekKey(S.mon));
    const lab = h('label',{class:'drop'}, input, h('b',null, has ? '다른 파일로 다시 올리기' : '주간 매출 엑셀 올리기'), h('small',null,'파일을 끌어 놓거나 눌러서 선택하세요 · .xlsx .xls .csv'));
    lab.addEventListener('dragover', e => { e.preventDefault(); lab.classList.add('over'); });
    lab.addEventListener('dragleave', () => lab.classList.remove('over'));
    lab.addEventListener('drop', e => { e.preventDefault(); lab.classList.remove('over'); const f = e.dataTransfer.files[0]; if (f) readFile(f); });
    box.replaceChildren(lab); return;
  }
  const res = up.res, C = S.cfg.sales.columns;
  const parts = [h('div',{class:'preview-head'}, h('b',null,'미리보기'), h('span',{class:'muted'}, ` ${up.fileName}`))];
  if (up.wb.SheetNames.length > 1) parts.push(h('label',{class:'upsum'}, '시트 ',
    h('select',{onchange: e => { up.sheet = e.target.value; prepUpload(); renderUpload(); }}, up.wb.SheetNames.map(n => h('option',{value:n, selected: n === up.sheet}, n)))));
  parts.push(h('p',{class:'upsum'}, `회원번호 ${C.member_id}열 · 이름 ${C.member_name}열 · 상품 ${C.product}열 · 수량 ${C.qty}열 · 매출금액 ${C.amount}열 기준으로 ${num(res.used)}행을 합산했어요.` +
    (res.exRows ? ` 제외 회원 ${num(res.exRows)}행(${won(res.exAmt)})은 뺐어요.` : '') + (res.skipped ? ` 머리글·빈 행 등 ${num(res.skipped)}행은 건너뛰었어요.` : '')));
  if (!res.used) parts.push(h('p',{class:'warn'}, `${C.member_id}열 회원번호와 ${C.amount}열 매출금액을 찾지 못했어요.`), columnPeek(up.rows));
  else parts.push(...salesView(res), h('p',{class:'upsum'}, `주간 전체 ${won(res.total)} · 회원 ${num(res.members.length)}곳 · 상품 ${num(res.products.length)}종`));
  const exists = S.sales.has(weekKey(S.mon));
  parts.push(h('div',{class:'actions'},
    h('button',{class:'primary',type:'button', disabled: !res.used, onclick: e => { const go = () => saveSales(); if (exists) armed(e.currentTarget, '기존 자료를 덮어쓸까요? 한 번 더 누르세요', go); else go(); }}, `${weekLabel(S.mon)} 매출로 저장`),
    h('button',{class:'ghost',type:'button',onclick:()=>{ S.upload = null; renderUpload(); }}, '취소'),
    exists ? h('span',{class:'warn'}, '이 주에는 이미 저장된 매출이 있어요.') : null));
  box.replaceChildren(...parts);
}
async function saveSales(){
  const up = S.upload, res = up.res, key = weekKey(S.mon), {y,w} = isoOf(S.mon);
  const summary = { week:key, year:y, weekNo:w, monday:fmt(S.mon), month: monthOfWeek(S.mon),
    total: res.total, memberTotal: res.memberTotal, channels: res.channels, memberCount: res.members.length,
    productCount: res.products.length, rowCount: res.used, exRows: res.exRows, exAmt: res.exAmt,
    fileName: up.fileName, uploadedAt: Date.now(), top: res.members.slice(0,10) };
  const mon = S.mon;
  S.sales.set(key, summary); S.upload = null;
  if (S.arch) S.arch.items = null;
  renderSales(); renderUpload(); renderLastYear(); renderTxt();
  save(async () => {
    await mutate(P.items(key), () => ({ week:key, members: res.members, products: res.products }), `매출 상세 저장: ${key}`);
    await mutate(P.sales(y), d => { d = d || {}; d[key] = summary; return d; }, `주간 매출 저장: ${weekLabelY(mon)}`, true);
  }, `${weekLabel(mon)} 매출을 저장했어요.`);
}

function renderLastYear(){
  const key = S.lastYear.key, box = $('#lyBody');
  if (!key) { box.replaceChildren(); return; }
  const mon = mondayFromKey(key);
  $('#lyMeta').textContent = `${weekLabelY(mon)} · ${md(mon)}~${md(addDays(mon,6))}`;
  const s = S.sales.get(key), tasks = sortTasks(S.lastYear.tasks);
  if (!s && !tasks.length && !S.evSales.get(key)) { box.replaceChildren(h('p',{class:'empty-note'}, '작년 이맘때 기록이 아직 없어요. 올해 기록이 쌓이면 내년 이 자리에 비교 자료가 나타나요.')); return; }
  const out = [];
  if (s) {
    const cur = S.sales.get(weekKey(S.mon));
    out.push(h('div',{class:'ly-total'}, won(s.total)));
    if (cur) out.push(h('div',{class:'muted',style:'font-size:13px'}, `올해 ${won(cur.total)} · 작년 대비 ${signPct(cur.total, s.total)}`));
    out.push(h('ul',{class:'ly-list'}, (s.channels||[]).map(c => h('li',null, `${c.name} ${short(c.a)}원`))));
    out.push(h('h3',null,'작년 회원 상위'), h('ol',{class:'ly-list'}, (s.top||[]).slice(0,4).map(m => h('li',null, `${m.name || m.id} · ${short(m.a)}원`))));
  }
  const lev = S.evSales.get(key);
  if (lev && (lev.events||[]).length) out.push(h('h3',null,'작년 이벤트 매출'), h('ul',{class:'ly-list'}, lev.events.map(x => h('li',null, `${x.name || x.id} · 수량 ${num(x.q)} · ${short(x.a)}원`))));
  if (tasks.length) out.push(h('h3',null,`작년 이 주 업무 ${tasks.length}건`), h('ul',{class:'ly-list'}, tasks.slice(0,10).map(t => h('li',null,
    h('button',{class:'linkbtn',type:'button',style:'text-decoration:none;color:inherit;text-align:left',onclick:()=>openTask(t)}, `${tyTag(t)}${t.title}${t.owner ? ` (${t.owner})` : ''}`),
    t.result ? h('div',{class:'muted',style:'font-size:13px'}, `↳ ${firstLine(t.result)}`) : null))));
  box.replaceChildren(...out);
}

/* ---- TXT ---- */
const tasksOfWeek = mon => { const k = weekKey(mon); return sortTasks(S.weekTasks.filter(t => t.week === k && ownerOk(t))); };
const subLine = (t, ind) => { const f = firstLine(t.detail); return f ? [`${ind}└ ${f}`] : []; };
const detailLines = (t, ind) => String(t.detail || '').split(/\r?\n/).map(x => x.trim()).filter(Boolean).map(x => ind + x);
function groupByType(list){
  const order = taskTypes(), g = new Map();
  list.forEach(t => { const k = (t.type || '').trim(); if (!g.has(k)) g.set(k, []); g.get(k).push(t); });
  const rank = k => !k ? 9999 : (order.indexOf(k) < 0 ? 5000 : order.indexOf(k));
  return [...g.keys()].sort((a,b) => rank(a) - rank(b) || a.localeCompare(b,'ko')).map(k => [k || '미분류', sortTasks(g.get(k))]);
}
/* past: 진행·완료만, 유형별로 한 번씩, 업무 내용 전체, [진행]만 표시 / 예정: 상태 없이 유형과 내용 */
function planLines(list, past){
  const items = past ? list.filter(t => t.status === 'doing' || t.status === 'done') : list;
  if (!items.length) return [past ? ' - 진행·완료된 업무가 없습니다.' : ' - 등록된 계획이 없습니다.'];
  const L = [];
  groupByType(items).forEach(([ty, ts], gi) => {
    if (gi) L.push('');
    L.push(`[${ty}]`);
    ts.forEach(t => {
      L.push(` · ${t.title}${t.owner && !S.owner ? ` — ${t.owner}` : ''}${past && t.status === 'doing' ? ' [진행]' : ''}`);
      L.push(...detailLines(t, '   '));
    });
  });
  return L;
}
function salesTxt(mon){
  const s = S.sales.get(weekKey(mon)), N = S.cfg.sales.top_n || 4;
  const head = `[${weekLabelY(mon)} 주간 매출] ${rangeTxt(mon)}`;
  const L = [head, ''];
  if (!s) L.push(' - 등록된 매출 자료가 없습니다.');
  else {
    (s.channels||[]).forEach(c => L.push(`■ ${c.name} 주간 매출금액: ${won(c.a)}`));
    L.push('', `■ 회원 매출 상위 ${N}`);
    const top = (s.top||[]).slice(0, N);
    if (!top.length) L.push(' - 회원 매출이 없습니다.');
    top.forEach((m,i) => { L.push(`${i+1}위  ${m.id} ${m.name} — ${won(m.a)} (수량 ${num(m.q)})`); L.push(`     상품: ${prodText(m)}`); });
  }
  const ev = evTxt(mon); if (ev.length) L.push('', ...ev);
  return L.join('\n');
}
function actionTxt(mon){
  const b = addDays(mon,7), who = S.owner ? ` (담당: ${S.owner})` : '';
  return [`■ 지난 주간 Action plan — ${weekLabel(mon)} ${rangeTxt(mon)}${who}`, ...planLines(tasksOfWeek(mon), true), '',
    `■ 예정 주간 Action plan — ${weekLabel(b)} 계획 ${rangeTxt(b)}${who}`, ...planLines(tasksOfWeek(b), false)].join('\n');
}
const fullTxt = mon => [`[${S.cfg.team_name || ''} 주간 보고] ${weekLabelY(mon)} (${rangeTxt(mon)})${S.owner ? ` — 담당 ${S.owner}` : ''}`.replace('[ ','['), '', '1. 주간 매출', salesTxt(mon), '', '2. Action plan', actionTxt(mon)].join('\n');
const currentTxt = () => S.txtMode === 'sales' ? salesTxt(S.mon) : S.txtMode === 'action' ? actionTxt(S.mon) : fullTxt(S.mon);
function renderTxt(){
  $('#txt').value = currentTxt();
  const r = S.reports.get(weekKey(S.mon));
  $('#txtMeta').textContent = r ? `확정 저장됨 ${hm(r.savedAt)}` : '';
  $('#txtLock').textContent = r ? '확정본 다시 저장' : '보고서 확정 저장';
  $('#txtLock').hidden = ro();
}

/* ================= 월간 화면 ================= */
function monthParts(){ const [y,m] = S.month.split('-').map(Number); return { y, m, first: new Date(y,m-1,1,12), last: new Date(y,m,0,12) }; }
function monthWeeks(){ const { y, m } = monthParts(); const out = []; let mon = mondayOf(new Date(y,m-1,1,12));
  for (let i = 0; i < 7; i++) { const t = addDays(mon,3); if (t.getFullYear() === y && t.getMonth() === m-1) out.push(mon); mon = addDays(mon,7); } return out; }
function monthForm(){
  if (ro()) return '';
  const ty = typeSel('', true);
  const ti = h('input',{type:'text', placeholder:'목표·일정명', maxlength:'200','aria-label':'목표·일정명'});
  const ow = h('input',{type:'text', placeholder:'담당자', list:'owners', maxlength:'30','aria-label':'담당자', required:true, value: myOwner()});
  const du = h('input',{type:'date','aria-label':'마감일 (선택)', title:'마감일 (선택)'});
  const btn = h('button',{class:'primary',type:'submit'},'추가');
  return h('form',{class:'addf m', onsubmit: e => {
    e.preventDefault();
    const title = ti.value.trim(); if (!title) { ti.focus(); return; }
    lsSet('owner', ow.value.trim());
    const o = { kind:'monthly', type: ty.value, title, owner: ow.value.trim(), date: du.value, month: S.month };
    ti.value = ''; du.value = '';
    addTask(o); ti.focus();
  }}, ty, ti, ow, du, btn);
}
function changeMonth(m){ S.month = m; S.monthLoaded = false; S.monthTasks = []; S.editing = null; renderMonth(); refresh(); }
function resultList(list, box, empty){
  const items = sortTasks(list.filter(t => (t.result || '').trim()));
  box.replaceChildren(...(items.length ? items.map(t => h('button',{class:'ri',type:'button',onclick:()=>openTask(t)},
    h('div',{class:'rh'}, t.date ? h('span',{class:'muted'}, mdw(parseD(t.date)) + ' ') : null, t.type ? h('span',{class:'t-type'}, t.type) : null,
      h('b',null, t.title), t.owner ? h('span',{class:'muted'}, ` · ${t.owner}`) : null),
    h('div',{class:'rb'}, t.result))) : [h('p',{class:'empty-note'}, empty)]));
}
function renderMonth(){
  const { y, m, first, last } = monthParts();
  $('#mTitle').textContent = `${y}년 ${m}월`;
  const weekly = S.monthTasks.filter(t => t.kind === 'weekly');
  $('#mSub').textContent = S.monthLoaded ? `주간 업무 ${weekly.length}건 중 완료 ${weekly.filter(t=>t.status==='done').length}건` : '불러오는 중…';
  const goals = sortTasks(S.monthTasks.filter(t => t.kind === 'monthly'));
  $('#mCount').textContent = goals.length ? `완료 ${goals.filter(t=>t.status==='done').length} / ${goals.length}` : '';
  $('#mGoals').replaceChildren(...(goals.length ? goals.map(t => h('div',{class:'goal'}, taskRow(t,{showDate:true}))) : [h('p',{class:'empty-note'},'이번 달 목표나 큰 일정을 적어 두세요. 마감일은 비워도 돼요.')]));
  const cells = [h('div',{class:'hd'},'주차')]; ['월','화','수','목','금','토','일'].forEach(d => cells.push(h('div',{class:'hd'},d)));
  const tday = todayStr(); let mon = mondayOf(first);
  while (mon <= last) {
    const s = S.sales.get(weekKey(mon)), mref = mon;
    cells.push(h('div',{class:'wk', role:'button', tabindex:'0', title:'이 주로 이동', onclick:()=>gotoWeek(mref), onkeydown:e=>{ if (e.key === 'Enter') gotoWeek(mref); }},
      h('b',null, weekLabel(mon)), s ? h('span',null, `매출 ${short(s.total)}`) : null));
    for (let i = 0; i < 7; i++) {
      const d = addDays(mon,i), ds = fmt(d), out = d.getMonth() !== m-1;
      const all = [...goals.filter(t => t.date === ds).map(t => ({...t, _g:true})), ...sortTasks(weekly.filter(t => t.date === ds))];
      cells.push(h('div',{class:'cd' + (out ? ' out' : '') + (ds === tday ? ' today' : ''), onclick:()=>gotoWeek(mref)},
        h('span',{class:'n'}, d.getDate()),
        all.slice(0,4).map(t => h('div',{class:`it s-${t.status}`, title:`${tyTag(t)}${t.title}${t.owner ? ' · ' + t.owner : ''}`}, h('i'), h('span',null, (t._g ? '◆ ' : '') + t.title))),
        all.length > 4 ? h('div',{class:'muted'}, `+${all.length-4}건`) : null));
    }
    mon = addDays(mon,7);
  }
  $('#cal').replaceChildren(...cells);
  resultList(S.monthTasks, $('#mResults'), S.monthLoaded ? '아직 기록된 실행 결과가 없어요. 업무를 눌러 실행 결과와 다음번 참고 사항을 적으면 여기에 모여요.' : '불러오는 중…');
  renderMonthTxt();
}
function renderMonthTxt(){
  const { y, m } = monthParts();
  const goals = sortTasks(S.monthTasks.filter(t => t.kind === 'monthly' && ownerOk(t)));
  const weekly = sortTasks(S.monthTasks.filter(t => t.kind === 'weekly' && ownerOk(t)));
  const own = t => t.owner && !S.owner ? ` — ${t.owner}` : '';
  const L = [`[${y}년 ${m}월 ${S.cfg ? S.cfg.team_name : ''} 업무 정리]${S.owner ? ` — 담당 ${S.owner}` : ''}`, '', '■ 월간 목표·일정'];
  if (goals.length) goals.forEach(t => L.push(` · ${tyTag(t)}${t.title}${own(t)}${t.date ? ` (마감 ${mdw(parseD(t.date))})` : ''} [${ST[t.status]||'계획'}]`, ...subLine(t, '     ')));
  else L.push(' - 등록된 목표가 없습니다.');
  L.push('', '■ 주차별 업무');
  const byWeek = new Map(); weekly.forEach(t => { if (!byWeek.has(t.week)) byWeek.set(t.week, []); byWeek.get(t.week).push(t); });
  if (!byWeek.size) L.push(' - 등록된 업무가 없습니다.');
  [...byWeek.keys()].sort().forEach(k => {
    const ts = byWeek.get(k), mon = mondayFromKey(k);
    L.push(` ▸ ${weekLabel(mon)} (${md(mon)}~${md(addDays(mon,6))}) 완료 ${ts.filter(t=>t.status==='done').length}/${ts.length}`);
    ts.forEach(t => L.push(`   · ${mdw(parseD(t.date))} ${tyTag(t)}${t.title}${own(t)} [${ST[t.status]||'계획'}]`, ...subLine(t, '       ')));
  });
  if (S.cfg) {
    const chs = S.cfg.sales.channels || [];
    L.push('', '■ 주차별 매출');
    const sum = { total:0, member:0, ch: chs.map(() => 0) }; let cnt = 0;
    monthWeeks().forEach(mon => {
      const s = S.sales.get(weekKey(mon));
      if (!s) { L.push(` ▸ ${weekLabel(mon)} 자료 없음`); return; }
      cnt++; sum.total += s.total; sum.member += s.memberTotal || 0; chs.forEach((c,i) => { sum.ch[i] += chAmount(s, c); });
      L.push(` ▸ ${weekLabel(mon)} 전체 ${won(s.total)} (${chs.map(c => `${c.name} ${won(chAmount(s,c))}`).join(', ')}, 회원 ${won(s.memberTotal)})`);
    });
    L.push(` 월 합계 ${won(sum.total)} — ${chs.map((c,i) => `${c.name} ${won(sum.ch[i])}`).join(', ')}, 회원 ${won(sum.member)} (${cnt}주 등록)`);
    const prevKey = `${y-1}-${pad(m)}`, prev = [...S.sales.values()].filter(s => s.month === prevKey).reduce((a,s) => a + s.total, 0);
    if (prev > 0) L.push(` 작년 ${m}월 ${won(prev)} 대비 ${signPct(sum.total, prev)}`);
  }
  $('#mTxt').value = L.join('\n');
}

/* ================= 기록·분석 ================= */
function renderArchive(){
  const Y = S.archYear, chs = S.cfg.sales.channels || [];
  const years = new Set([new Date().getFullYear(), Y, ...S.salesYears]);
  $('#aYear').replaceChildren(...[...years].sort((a,b) => b-a).map(y => h('option',{value:String(y), selected: y === Y}, `${y}년`)));
  const all = [...S.sales.values()], cur = all.filter(s => s.year === Y), prev = all.filter(s => s.year === Y-1);
  const sumC = cur.reduce((a,s) => a + s.total, 0);
  const curWeeks = new Set(cur.map(s => s.weekNo));
  const sumPsame = prev.filter(s => curWeeks.has(s.weekNo)).reduce((a,s) => a + s.total, 0);
  const tasks = S.arch && S.arch.year === Y ? S.arch.tasks : null;
  const wk = tasks ? tasks.filter(t => t.kind === 'weekly') : [];
  const stat = (b, s) => h('div',{class:'stat'}, h('b',null,b), h('span',null,s));
  $('#aStats').replaceChildren(
    stat(won(sumC), `${Y}년 매출 합계 · ${cur.length}주 등록`),
    stat(sumPsame ? signPct(sumC, sumPsame) : '-', sumPsame ? `작년 같은 주차들 ${won(sumPsame)} 대비` : '비교할 작년 매출이 없어요'),
    ...chs.map(c => stat(short(cur.reduce((a,s) => a + chAmount(s,c), 0)) + '원', `${c.name} 연간`)),
    stat(tasks ? `${wk.filter(t=>t.status==='done').length} / ${wk.length}` : '…', '주간 업무 완료 / 전체'));
  renderChart(Y, cur, prev);
  // 월별
  const rows = []; const tot = { c:0, p:0, m:0, ch: chs.map(() => 0) };
  for (let i = 1; i <= 12; i++) {
    const k = `${Y}-${pad(i)}`, kp = `${Y-1}-${pad(i)}`;
    const cs = cur.filter(s => s.month === k), c = cs.reduce((a,s) => a + s.total, 0), p = prev.filter(s => s.month === kp).reduce((a,s) => a + s.total, 0);
    const mem = cs.reduce((a,s) => a + (s.memberTotal||0), 0), chv = chs.map(ch => cs.reduce((a,s) => a + chAmount(s,ch), 0));
    tot.c += c; tot.p += p; tot.m += mem; chv.forEach((v,j) => { tot.ch[j] += v; });
    const ts = tasks ? wk.filter(t => t.month === k) : null;
    rows.push(h('tr',{class:'click', onclick:()=>openMonth(k)},
      h('td',null,`${i}월`), ...chv.map(v => h('td',{class:'num'}, v ? short(v) : '-')), h('td',{class:'num'}, mem ? short(mem) : '-'),
      h('td',{class:'num strong'}, c ? short(c) : '-'), h('td',{class:'num'}, p ? short(p) : '-'),
      h('td',{class:'num'}, c && p ? h('span',{class: c >= p ? 'up' : 'down'}, signPct(c,p)) : '-'),
      h('td',{class:'num'}, ts ? (ts.length ? `${ts.filter(t=>t.status==='done').length}/${ts.length}` : '-') : '…')));
  }
  $('#aMonths').replaceChildren(h('table',null,
    h('thead',null,h('tr',null, h('th',null,'월'), ...chs.map(c => h('th',{class:'num'},c.name)), h('th',{class:'num'},'회원'), h('th',{class:'num'},`${Y} 합계`), h('th',{class:'num'},`${Y-1} 합계`), h('th',{class:'num'},'증감'), h('th',{class:'num'},'업무 완료'))),
    h('tbody',null, rows),
    h('tfoot',null,h('tr',null, h('th',null,'합계'), ...tot.ch.map(v => h('th',{class:'num'}, short(v))), h('th',{class:'num'}, short(tot.m)), h('th',{class:'num'}, short(tot.c)), h('th',{class:'num'}, tot.p ? short(tot.p) : '-'), h('th',{class:'num'}, signPct(tot.c, tot.p)), h('th',null,'')))));
  // 주차별
  const keys = new Set(cur.map(s => s.week));
  wk.forEach(t => { if (t.week && t.week.startsWith(Y + '-')) keys.add(t.week); });
  for (const k of S.reports.keys()) if (k.startsWith(Y + '-')) keys.add(k);
  const wrows = [...keys].sort().reverse().map(k => {
    const mon = mondayFromKey(k), s = S.sales.get(k), ts = wk.filter(t => t.week === k), r = S.reports.get(k);
    return h('tr',{class:'click', onclick:()=>gotoWeek(mon)},
      h('td',null, weekLabel(mon)), h('td',{class:'muted'}, `${md(mon)}~${md(addDays(mon,6))}`),
      ...chs.map(c => h('td',{class:'num'}, s ? short(chAmount(s,c)) : '-')),
      h('td',{class:'num'}, s ? short(s.memberTotal) : '-'), h('td',{class:'num strong'}, s ? won(s.total) : '-'),
      h('td',null, s && s.top && s.top[0] ? (s.top[0].name || s.top[0].id) : '-'),
      h('td',{class:'num'}, tasks ? (ts.length ? `${ts.filter(t=>t.status==='done').length}/${ts.length}` : '-') : '…'),
      h('td',null, r ? h('button',{class:'linkbtn',type:'button',onclick:e=>{ e.stopPropagation(); openReport(k); }},'보기') : '-'));
  });
  $('#aWeeks').replaceChildren(wrows.length ? h('table',null,
    h('thead',null,h('tr',null, h('th',null,'주차'), h('th',null,'기간'), ...chs.map(c => h('th',{class:'num'},c.name)), h('th',{class:'num'},'회원'), h('th',{class:'num'},'합계'), h('th',null,'회원 1위'), h('th',{class:'num'},'업무 완료'), h('th',null,'확정 보고'))),
    h('tbody',null, wrows)) : h('p',{class:'empty-note'}, `${Y}년 기록이 아직 없어요. 주간 화면에서 업무와 매출을 쌓으면 여기에 모여요.`));
  renderTypes(tasks);
  renderCheck(tasks);
  const rt = $('#aResType');
  rt.replaceChildren(h('option',{value:''},'전체'), ...taskTypes().map(x => h('option',{value:x, selected: x === S.resType}, x)));
  resultList((tasks || []).filter(t => !S.resType || t.type === S.resType), $('#aResults'), tasks ? `${Y}년에 기록된 실행 결과가 없어요.` : '불러오는 중…');
  renderRank();
}
function renderTypes(tasks){
  const box = $('#aTypes');
  if (!tasks) { box.replaceChildren(h('p',{class:'empty-note'},'불러오는 중…')); return; }
  if (!tasks.length) { box.replaceChildren(h('p',{class:'empty-note'},'등록된 업무가 없어요.')); return; }
  const types = [...taskTypes()]; if (tasks.some(t => !t.type)) types.push('');
  tasks.forEach(t => { if (t.type && !types.includes(t.type)) types.splice(types.length - (types.includes('') ? 1 : 0), 0, t.type); });
  const cell = ts => ts.length ? `${ts.length} (${ts.filter(t => t.status === 'done').length})` : '-';
  const rows = types.map(ty => {
    const ts = tasks.filter(t => (t.type || '') === ty);
    return h('tr',null, h('td',null, ty || '미분류'), ...Array.from({length:12}, (_,i) => h('td',{class:'num'}, cell(ts.filter(t => (t.month||'').slice(5,7) === pad(i+1))))), h('td',{class:'num strong'}, cell(ts)));
  });
  box.replaceChildren(h('table',null,
    h('thead',null,h('tr',null, h('th',null,'유형'), ...Array.from({length:12}, (_,i) => h('th',{class:'num'},`${i+1}월`)), h('th',{class:'num'},'합계'))),
    h('tbody',null, rows)));
}
function renderChart(Y, cur, prev){
  const series = arr => { const v = Array(54).fill(null); arr.forEach(s => { v[s.weekNo] = s.total; }); return v; };
  const c = series(cur), p = series(prev), vals = [...c, ...p].filter(v => v != null), box = $('#aChart');
  $('#aLegend').replaceChildren(h('span',null, h('i',{style:'background:var(--brand)'}), `${Y}년`), h('span',null, h('i',{style:'background:var(--gold)'}), `${Y-1}년`));
  if (!vals.length) { box.replaceChildren(h('p',{class:'empty-note'},'매출 자료를 올리면 주차별 추이가 그려져요.')); return; }
  const W = 760, H = 240, pl = 52, pr = 12, pt = 12, pb = 28;
  const raw = Math.max(1, ...vals), mag = Math.pow(10, Math.floor(Math.log10(raw))), max = Math.ceil(raw / mag) * mag;
  const x = i => pl + (i-1) * (W-pl-pr) / 52, y = v => pt + (H-pt-pb) * (1 - Math.max(0,v)/max);
  const svg = sv('svg',{viewBox:`0 0 ${W} ${H}`, role:'img', 'aria-label':`${Y}년과 ${Y-1}년 주차별 매출 추이`});
  for (let g = 0; g <= 4; g++) { const v = max*g/4, yy = y(v);
    svg.append(sv('line',{x1:pl, x2:W-pr, y1:yy, y2:yy, stroke:'var(--line)', 'stroke-width':1}));
    svg.append(sv('text',{x:pl-8, y:yy+4, 'text-anchor':'end', 'font-size':11, fill:'var(--muted)'}, short(v))); }
  for (let mm = 0; mm < 12; mm++) svg.append(sv('text',{x: x(1 + mm*52/12) + 6, y: H-8, 'font-size':11, fill:'var(--muted)'}, `${mm+1}월`));
  const line = (v, color, dash) => {
    let d = '', pen = false;
    for (let i = 1; i <= 53; i++) { if (v[i] == null) { pen = false; continue; } d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)},${y(v[i]).toFixed(1)}`; pen = true; }
    if (d) svg.append(sv('path',{d, fill:'none', stroke:color, 'stroke-width':2, 'stroke-dasharray':dash||'none', 'stroke-linejoin':'round'}));
    for (let i = 1; i <= 53; i++) if (v[i] != null) svg.append(sv('circle',{cx:x(i), cy:y(v[i]), r:3, fill:color}, sv('title',{}, `${i}주차 ${won(v[i])}`)));
  };
  line(p, 'var(--gold)', '5 4'); line(c, 'var(--brand)');
  box.replaceChildren(svg);
}
async function renderRank(){
  const box = $('#aRank'), Y = S.archYear;
  const cur = [...S.sales.values()].filter(s => s.year === Y);
  if (!cur.length) { box.replaceChildren(h('p',{class:'muted'}, `${Y}년에 올린 매출 자료가 없어요.`)); return; }
  if (!itemsFresh(Y)) {
    box.replaceChildren(h('p',{class:'muted'}, `${Y}년 ${cur.length}주 매출을 합산하고 있어요…`));
    try { await loadItems(); } catch(e){ box.replaceChildren(h('p',{class:'warn'}, '순위를 계산하지 못했어요.')); return; }
    if (S.archYear !== Y || S.tab !== 'archive') return;
  }
  const items = S.arch.items, agg = new Map();
  if (S.rank === 'member') {
    items.forEach(d => (d.members||[]).forEach(m => { let e = agg.get(m.id); if (!e) { e = { k:m.id, n:m.name, a:0, q:0, w:0 }; agg.set(m.id, e); } e.a += m.a; e.q += m.q; e.w++; if (m.name) e.n = m.name; }));
  } else {
    items.forEach(d => (d.products||[]).forEach(p => { let e = agg.get(p.n); if (!e) { e = { k:'', n:p.n, a:0, q:0, w:0 }; agg.set(p.n, e); } e.a += p.a; e.q += p.q; e.w++; }));
  }
  const list = [...agg.values()].sort((a,b) => b.a - a.a), total = list.reduce((a,e) => a + e.a, 0);
  const isM = S.rank === 'member';
  box.replaceChildren(h('p',{class:'muted',style:'font-size:13px;margin:0 0 8px'}, isM ? '쿠팡·네이버 같은 채널 회원과 제외 회원은 빼고, 일반 회원만 합산했어요.' : '제외 회원을 뺀 전체 판매(채널 포함)를 상품별로 합산했어요.'),
    h('div',{class:'tbl-wrap'}, h('table',null,
    h('thead',null,h('tr',null, h('th',null,'순위'), isM ? h('th',null,'회원번호') : null, h('th',null, isM ? '이름' : '상품'), h('th',{class:'num'},'매출'), h('th',{class:'num'},'비중'), h('th',{class:'num'},'수량'), h('th',{class:'num'}, isM ? '거래 주' : '판매 주'))),
    h('tbody',null, list.slice(0,30).map((e,i) => h('tr',null, h('td',null,i+1), isM ? h('td',{class:'muted'},e.k) : null, h('td',null,e.n || '-'),
      h('td',{class:'num'},short(e.a)), h('td',{class:'num'},pct(e.a,total)), h('td',{class:'num'},num(e.q)), h('td',{class:'num'},`${e.w}주`)))))));
}
function openReport(k){
  const r = S.reports.get(k); if (!r) return;
  $('#dlgTitle').textContent = `${weekLabelY(mondayFromKey(k))} 확정 보고`; $('#dlgTxt').value = r.text || '';
  const d = $('#dlg'); if (d.showModal) d.showModal(); else d.setAttribute('open','');
}
const csvCell = v => { let s = v == null ? '' : String(v); if (typeof v === 'string' && /^[=+\-@]/.test(s)) s = "'" + s; return /[",\r\n]/.test(s) ? `"${s.replace(/"/g,'""')}"` : s; };
const toCsv = rows => '\uFEFF' + rows.map(r => r.map(csvCell).join(',')).join('\r\n');
const csvType = 'text/csv;charset=utf-8';
const period = mon => `${fmt(mon)}~${fmt(addDays(mon,6))}`;
async function exportTasks(){
  const Y = S.archYear;
  try { await loadArchive(); } catch(e){ toast(e.message); return; }
  const rows = [['구분','날짜','주차','기간','월','업무 유형','업무명','업무 내용','담당자','상태','실행 결과_다음번 참고 사항']];
  sortTasks(S.arch.tasks).forEach(t => { const mon = t.week ? mondayFromKey(t.week) : null;
    rows.push([t.kind === 'monthly' ? '월간 목표' : '주간 업무', t.date, mon ? weekLabelY(mon) : '', mon ? period(mon) : '', t.month, t.type || '', t.title, t.detail || '', t.owner, ST[t.status]||'계획', t.result || '']); });
  if (rows.length === 1) { toast(`${Y}년 업무 기록이 없어요.`); return; }
  saveFile(`업무기록_${Y}.csv`, toCsv(rows), csvType);
}
function exportWeekly(){
  const Y = S.archYear, chs = S.cfg.sales.channels || [];
  const list = [...S.sales.values()].filter(s => s.year === Y).sort((a,b) => a.week.localeCompare(b.week));
  if (!list.length) { toast(`${Y}년 매출 자료가 없어요.`); return; }
  const rows = [['주차','기간','월', ...chs.map(c => c.name), '회원 매출','합계','회원 수','회원 1위','제외 행']];
  list.forEach(s => { const mon = mondayFromKey(s.week);
    rows.push([weekLabelY(mon), period(mon), s.month, ...chs.map(c => chAmount(s,c)), s.memberTotal, s.total, s.memberCount, s.top && s.top[0] ? `${s.top[0].id} ${s.top[0].name}` : '', s.exRows]); });
  saveFile(`주간매출요약_${Y}.csv`, toCsv(rows), csvType);
}
async function exportItems(kind){
  const Y = S.archYear, meta = $('#exMeta'); meta.textContent = '자료를 모으는 중…';
  try {
    const items = await loadItems(); meta.textContent = '';
    if (!items.length) { toast(`${Y}년 매출 자료가 없어요.`); return; }
    if (kind === 'member') {
      const rows = [['주차','기간','월','순위','회원번호','이름','매출금액','수량','상품 종수','대표 상품']];
      items.forEach(d => { const mon = mondayFromKey(d.week); (d.members||[]).forEach((m,i) => rows.push([weekLabelY(mon), period(mon), monthOfWeek(mon), i+1, m.id, m.name, m.a, m.q, m.pc, prodText(m)])); });
      saveFile(`회원별매출_${Y}.csv`, toCsv(rows), csvType);
    } else {
      const rows = [['주차','기간','월','순위','상품','매출금액','수량']];
      items.forEach(d => { const mon = mondayFromKey(d.week); (d.products||[]).forEach((p,i) => rows.push([weekLabelY(mon), period(mon), monthOfWeek(mon), i+1, p.n, p.a, p.q])); });
      saveFile(`상품별매출_${Y}.csv`, toCsv(rows), csvType);
    }
  } catch(e){ meta.textContent = ''; toast(e.message || '자료를 모으지 못했어요.'); }
}

/* ================= 주간 이벤트 매출 ================= */
/* 저장 구조: events.json { events:[{id, name, addedAt}], cols:{id,name,qty,amount 머리글} }
              event-sales/2026.json { "2026-W49": { events:[{id,name,q,a,rows}], total, qty, ... } } */
const EV_KW = {
  id: ['이벤트id','이벤트번호','이벤트코드','이벤트no','기획전id','기획전번호','기획전코드','eventid','eventno','eventcode'],
  qty: ['판매수량','주문수량','수량','qty','quantity'],
  amount: ['결제금액','매출금액','판매금액','주문금액','실결제금액','합계금액','금액','매출','amount'],
  name: ['이벤트명','기획전명','이벤트이름','이벤트제목','eventname','이벤트','기획전']
};
const evNorm = v => String(v == null ? '' : v).replace(/\s/g,'').toLowerCase();
function evIdMap(){ return new Map(S.events.map(e => [e.id, e])); }
/* 칸 값이 등록된 4자리 이벤트 ID와 같은지 */
function evMatch(v, ids){
  if (v === '' || v == null) return null;
  if (typeof v === 'number') { if (!Number.isFinite(v)) return null; return ids.get(String(Math.round(v)).padStart(4,'0')) || null; }
  const s = String(v).trim();
  if (/^\d{1,4}$/.test(s)) return ids.get(s.padStart(4,'0')) || null;
  for (const x of (s.match(/\d+/g) || [])) if (x.length === 4 && ids.has(x)) return ids.get(x);
  return null;
}
function evHeaderRow(rows){
  const all = Object.values(EV_KW).flat();
  let best = -1, bestHits = 1;
  for (let r = 0; r < Math.min(rows.length, 20); r++) {
    const hits = (rows[r] || []).filter(c => typeof c === 'string' && all.some(k => evNorm(c).includes(k))).length;
    if (hits > bestHits) { bestHits = hits; best = r; }
  }
  return best;
}
function evGuess(headers, key, used){
  for (const kw of EV_KW[key]) {
    const i = headers.findIndex((hd, j) => {
      if (used.has(j)) return false;
      const n = evNorm(hd);
      if (!n.includes(kw)) return false;
      if (key === 'name' && /(번호|코드|id|no)$/.test(n)) return false;
      if (key === 'amount' && /(율|률|단가|할인)/.test(n)) return false;
      return true;
    });
    if (i >= 0) return i;
  }
  return -1;
}
function prepEv(){
  const u = S.evUp, ids = evIdMap();
  u.rows = sheetRows(u.wb.Sheets[u.sheet]);
  u.hr = evHeaderRow(u.rows);
  const width = u.rows.reduce((m, r) => Math.max(m, (r || []).length), 0);
  const hdr = u.hr >= 0 ? (u.rows[u.hr] || []) : [];
  u.headers = Array.from({ length: width }, (_, i) => { const v = hdr[i]; return (v !== '' && v != null) ? String(v).trim() : ''; });
  u.labels = u.headers.map((hd, i) => `${XLSX.utils.encode_col(i)}열${hd ? ' · ' + hd : ''}`);
  const used = new Set(), saved = S.evCols || {}, map = {};
  for (const k of ['id','qty','amount','name']) {
    let i = -1;
    if (saved[k]) i = u.headers.findIndex((hd, j) => !used.has(j) && hd === saved[k]);
    if (i < 0) i = evGuess(u.headers, k, used);
    map[k] = i; if (i >= 0) used.add(i);
  }
  // 이벤트 ID 열은 실제로 등록 ID가 가장 많이 들어 있는 열을 우선
  const start = u.hr + 1, cnt = new Array(width).fill(0);
  for (let r = start; r < u.rows.length; r++) { const row = u.rows[r] || []; for (let j = 0; j < width; j++) if (evMatch(row[j], ids)) cnt[j]++; }
  const bestCol = cnt.reduce((b, c, j) => c > cnt[b] ? j : b, 0);
  if (cnt[bestCol] > 0 && (map.id < 0 || cnt[map.id] === 0)) map.id = bestCol;
  u.map = map; u.cnt = cnt;
  u.res = analyzeEv(u);
}
function analyzeEv(u){
  const ids = evIdMap(), agg = new Map(), m = u.map;
  let rows = 0;
  if (m.id < 0) return { list:[], missing:S.events.slice(), rows:0, total:0, qty:0 };
  for (let r = u.hr + 1; r < u.rows.length; r++) {
    const row = u.rows[r] || [], e = evMatch(row[m.id], ids);
    if (!e) continue;
    let x = agg.get(e.id); if (!x) { x = { id:e.id, name:'', q:0, a:0, rows:0 }; agg.set(e.id, x); }
    if (!x.name && m.name >= 0) { const nm = String(row[m.name] == null ? '' : row[m.name]).trim(); if (nm && !/^\d+$/.test(nm)) x.name = nm.slice(0,120); }
    const q = m.qty >= 0 ? toNum(row[m.qty]) : NaN, a = m.amount >= 0 ? toNum(row[m.amount]) : NaN;
    if (!isNaN(q)) x.q += q; if (!isNaN(a)) x.a += a;
    x.rows++; rows++;
  }
  const list = S.events.filter(e => agg.has(e.id)).map(e => { const x = agg.get(e.id); return { id:e.id, name: x.name || e.name || '', q: Math.round(x.q), a: Math.round(x.a), rows: x.rows }; });
  return { list, missing: S.events.filter(e => !agg.has(e.id)), rows,
    total: list.reduce((s, x) => s + x.a, 0), qty: list.reduce((s, x) => s + x.q, 0) };
}
async function readEvFile(file){
  if (typeof XLSX === 'undefined') { toast('엑셀 읽기 도구를 불러오지 못했어요. 페이지를 새로 고쳐 주세요.'); return; }
  try {
    const buf = await file.arrayBuffer(); let wb;
    if (/\.csv$/i.test(file.name)) {
      let text = new TextDecoder('utf-8').decode(buf);
      if (text.includes('�')) { try { text = new TextDecoder('euc-kr').decode(buf); } catch(e){} }
      wb = XLSX.read(text, { type:'string', raw:true });
    } else wb = XLSX.read(buf, { type:'array' });
    S.evUp = { fileName: file.name.slice(0,120), wb, sheet: wb.SheetNames[0] };
    prepEv(); renderEvents();
  } catch(e){ toast('파일을 읽지 못했어요. .xlsx, .xls, .csv 파일인지 확인해 주세요.'); }
}
function evTable(list, withRows){
  const total = list.reduce((s, x) => s + x.a, 0), qty = list.reduce((s, x) => s + x.q, 0);
  return h('div',{class:'tbl-wrap evtbl'}, h('table',null,
    h('thead',null, h('tr',null, h('th',null,'이벤트 ID'), h('th',null,'이벤트명'), h('th',{class:'num'},'수량'), h('th',{class:'num'},'금액'), withRows ? h('th',{class:'num'},'행') : null)),
    h('tbody',null, list.map(x => h('tr',null, h('td',{class:'id'}, x.id), h('td',null, x.name || '-'), h('td',{class:'num'}, num(x.q)), h('td',{class:'num'}, won(x.a)), withRows ? h('td',{class:'num'}, num(x.rows)) : null))),
    list.length > 1 ? h('tfoot',null, h('tr',null, h('th',null,'합계'), h('th',null,''), h('th',{class:'num'}, num(qty)), h('th',{class:'num'}, won(total)), withRows ? h('th',null,'') : null)) : null));
}
function addEvent(id, name){
  if (ro()) return;
  S.events = S.events.filter(x => x.id !== id).concat([{ id, name, addedAt: Date.now() }]);
  if (S.evUp) { prepEv(); }
  renderEvents(); renderTxt();
  save(() => mutate('events.json', d => { d = d || {}; d.events = (Array.isArray(d.events) ? d.events : []).filter(x => x.id !== id).concat([{ id, name, addedAt: Date.now() }]); return d; }, `이벤트 ID 등록: ${id}`, true));
}
function removeEvent(id){
  if (ro()) return;
  S.events = S.events.filter(x => x.id !== id);
  if (S.evUp) { prepEv(); }
  renderEvents(); renderTxt();
  save(() => mutate('events.json', d => { if (!d || !Array.isArray(d.events)) return undefined; d.events = d.events.filter(x => x.id !== id); return d; }, `이벤트 ID 삭제: ${id}`, true));
}
function renderEvents(){
  if (!S.cfg) return;
  const key = weekKey(S.mon), saved = S.evSales.get(key);
  // 등록된 이벤트 ID
  const chips = S.events.map(e => h('span',{class:'evchip', title: e.name || ''}, h('b',null, e.id), e.name ? h('span',null, e.name) : null,
    ro() ? null : h('button',{class:'x',type:'button','aria-label':`${e.id} 등록 해제`, onclick: ev => armed(ev.currentTarget, '해제?', () => removeEvent(e.id))}, '×')));
  let form = null;
  if (!ro()) {
    const id = h('input',{type:'text', class:'ev-id', inputmode:'numeric', maxlength:'4', placeholder:'이벤트 ID 4자리', 'aria-label':'이벤트 ID 4자리'});
    const nm = h('input',{type:'text', class:'ev-nm', maxlength:'60', placeholder:'메모 (선택 · 예: 성탄 기획전)', 'aria-label':'이벤트 메모'});
    form = h('form',{class:'evform', onsubmit: e => {
      e.preventDefault();
      const v = id.value.trim();
      if (!/^\d{4}$/.test(v)) { toast('이벤트 ID는 숫자 4자리로 입력해 주세요.'); id.focus(); return; }
      if (S.events.some(x => x.id === v)) { toast('이미 등록된 이벤트 ID예요.'); id.select(); return; }
      addEvent(v, nm.value.trim()); id.value = ''; nm.value = ''; id.focus();
    }}, id, nm, h('button',{class:'ghost',type:'submit'},'ID 등록'));
  }
  $('#evIds').replaceChildren(
    h('div',{class:'evlabel'}, `등록된 이벤트 ID ${S.events.length}개`, h('span',{class:'muted'}, ' · 엑셀을 올리면 등록한 ID의 매출만 정리해요. 끝난 이벤트는 ×로 해제하세요')),
    h('div',{class:'evchips'}, S.events.length ? chips : h('span',{class:'muted'}, '아직 없어요. 엑셀을 올리기 전에 이벤트 ID를 먼저 등록해 주세요.')),
    form);
  // 이 주 저장된 결과
  $('#evMeta').textContent = saved ? `${weekLabel(S.mon)} · 합계 ${won(saved.total)}` : '';
  $('#evSaved').replaceChildren(...(saved ? [
    (saved.events || []).length ? evTable(saved.events) : h('p',{class:'ev-empty'}, '이 주에는 등록한 이벤트의 판매가 없었어요.'),
    h('div',{class:'actions'}, h('span',{class:'muted'}, `${saved.fileName || '파일'} · ${hm(saved.uploadedAt)} 업로드`),
      ro() ? null : h('button',{class:'icon danger',type:'button',onclick: e => armed(e.currentTarget, '이벤트 매출 삭제?', () => deleteEvWeek(key))}, '이 주 이벤트 매출 삭제'))
  ] : [h('p',{class:'ev-empty'}, `${weekLabel(S.mon)} 이벤트 매출 자료가 아직 없어요.`)]));
  // 업로드
  const box = $('#evUp'), u = S.evUp;
  if (ro()) { box.replaceChildren(); return; }
  if (!u) {
    if (!S.events.length) { box.replaceChildren(); return; }
    const input = h('input',{type:'file', accept:'.xlsx,.xls,.csv', onchange: e => { const f = e.target.files[0]; if (f) readEvFile(f); }});
    const lab = h('label',{class:'drop'}, input, h('b',null, saved ? '이벤트 매출 엑셀 다시 올리기' : '이벤트 매출 엑셀 올리기'), h('small',null,'파일을 끌어 놓거나 눌러서 선택하세요 · .xlsx .xls .csv'));
    lab.addEventListener('dragover', e => { e.preventDefault(); lab.classList.add('over'); });
    lab.addEventListener('dragleave', () => lab.classList.remove('over'));
    lab.addEventListener('drop', e => { e.preventDefault(); lab.classList.remove('over'); const f = e.dataTransfer.files[0]; if (f) readEvFile(f); });
    box.replaceChildren(lab); return;
  }
  const res = u.res;
  const colSel = (k, label, optional) => h('label',null, label,
    h('select',{onchange: e => { u.map[k] = Number(e.target.value); u.res = analyzeEv(u); renderEvents(); }},
      (optional || u.map[k] < 0) ? h('option',{value:'-1', selected: u.map[k] < 0}, optional ? '사용 안 함' : '열을 골라 주세요') : null,
      u.labels.map((lb, i) => h('option',{value:String(i), selected: u.map[k] === i}, lb + (k === 'id' && u.cnt[i] ? ` (ID ${u.cnt[i]}건)` : '')))));
  const parts = [h('div',{class:'preview-head'}, h('b',null,'미리보기'), h('span',{class:'muted'}, ` ${u.fileName}`))];
  if (u.wb.SheetNames.length > 1) parts.push(h('label',{class:'upsum'}, '시트 ',
    h('select',{onchange: e => { u.sheet = e.target.value; prepEv(); renderEvents(); }}, u.wb.SheetNames.map(n => h('option',{value:n, selected: n === u.sheet}, n)))));
  parts.push(h('p',{class:'upsum'}, '열이 맞는지 확인해 주세요. 고른 열은 팀 전체가 다음 업로드 때도 그대로 써요.'),
    h('div',{class:'map'}, colSel('id','이벤트 ID 열'), colSel('name','이벤트명 열', true), colSel('qty','수량 열'), colSel('amount','금액 열')));
  if (u.map.id < 0) parts.push(h('p',{class:'warn'}, '등록한 이벤트 ID가 들어 있는 열을 찾지 못했어요. 이벤트 ID 열을 골라 주세요.'));
  else if (!res.list.length) parts.push(h('p',{class:'warn'}, '등록한 이벤트 ID와 같은 행이 없어요. 이벤트 ID 열과 등록한 ID를 확인해 주세요.'));
  else {
    if (u.map.qty < 0 || u.map.amount < 0) parts.push(h('p',{class:'warn'}, '수량 열과 금액 열을 골라 주세요.'));
    parts.push(evTable(res.list, true));
  }
  if (res.missing.length && res.list.length) parts.push(h('p',{class:'upsum'}, `이 파일에 판매가 없는 등록 ID: ${res.missing.map(e => e.id + (e.name ? ` ${e.name}` : '')).join(', ')}`));
  const exists = !!saved;
  parts.push(h('div',{class:'actions'},
    h('button',{class:'primary',type:'button', disabled: u.map.id < 0 || u.map.qty < 0 || u.map.amount < 0, onclick: e => { const go = () => saveEv(); if (exists) armed(e.currentTarget, '기존 자료를 덮어쓸까요? 한 번 더 누르세요', go); else go(); }}, `${weekLabel(S.mon)} 이벤트 매출로 저장`),
    h('button',{class:'ghost',type:'button',onclick: () => { S.evUp = null; renderEvents(); }}, '취소'),
    exists ? h('span',{class:'warn'}, '이 주에는 이미 저장된 이벤트 매출이 있어요.') : null));
  box.replaceChildren(...parts);
}
function saveEv(){
  const u = S.evUp, res = u.res, mon = S.mon, key = weekKey(mon), { y, w } = isoOf(mon);
  const doc = { week:key, year:y, weekNo:w, month: monthOfWeek(mon), events: res.list, total: res.total, qty: res.qty, rows: res.rows, fileName: u.fileName, uploadedAt: Date.now() };
  const cols = { id: u.headers[u.map.id] || '', name: u.map.name >= 0 ? (u.headers[u.map.name] || '') : '', qty: u.headers[u.map.qty] || '', amount: u.headers[u.map.amount] || '' };
  const colsChanged = JSON.stringify(cols) !== JSON.stringify(S.evCols || {});
  S.evSales.set(key, doc); S.evCols = cols; S.evUp = null;
  renderEvents(); renderTxt();
  save(async () => {
    await mutate(`event-sales/${y}.json`, d => { d = d || {}; d[key] = doc; return d; }, `주간 이벤트 매출 저장: ${weekLabelY(mon)}`, true);
    if (colsChanged) await mutate('events.json', d => { d = d || { events: [] }; d.cols = cols; return d; }, '이벤트 엑셀 열 기억', true);
  }, `${weekLabel(mon)} 이벤트 매출을 저장했어요.`);
}
function deleteEvWeek(key){
  S.evSales.delete(key); renderEvents(); renderTxt();
  save(() => mutate(`event-sales/${key.slice(0,4)}.json`, d => { if (!d || !d[key]) return undefined; delete d[key]; return d; }, `주간 이벤트 매출 삭제: ${key}`, true), '이벤트 매출 자료를 삭제했어요.');
}
function evTxt(mon){
  const e = S.evSales.get(weekKey(mon));
  if (!e) return S.events.length ? ['■ 주간 이벤트 매출', ' - 등록된 이벤트 매출 자료가 없습니다.'] : [];
  const L = ['■ 주간 이벤트 매출'];
  if (!(e.events || []).length) L.push(' - 등록한 이벤트의 판매가 없습니다.');
  (e.events || []).forEach(x => L.push(` · ${x.name || '이벤트'} (ID ${x.id}) — 수량 ${num(x.q)} / ${won(x.a)}`));
  if ((e.events || []).length > 1) L.push(` 합계 — 수량 ${num(e.qty)} / ${won(e.total)}`);
  return L;
}
function exportEvents(){
  const Y = S.archYear;
  const list = [...S.evSales.values()].filter(e => e.year === Y).sort((a, b) => a.week.localeCompare(b.week));
  if (!list.length) { toast(`${Y}년 이벤트 매출 자료가 없어요.`); return; }
  const rows = [['주차','기간','월','이벤트 ID','이벤트명','수량','금액']];
  list.forEach(e => { const mon = mondayFromKey(e.week); (e.events || []).forEach(x => rows.push([weekLabelY(mon), period(mon), e.month, x.id, x.name, x.q, x.a])); });
  saveFile(`이벤트매출_${Y}.csv`, toCsv(rows), csvType);
}

/* ================= 기록 정리 ================= */
function cleanTask(t){
  const tidy = v => String(v == null ? '' : v).trim();
  const detail = String(t.detail || '').split(/\r?\n/).map(x => x.replace(/\s+$/,'')).join('\n').replace(/^\n+|\n+$/g,'');
  return { ...t, title: tidy(t.title), owner: tidy(t.owner), type: tidy(t.type), detail };
}
/* 같은 id, 또는 날짜·유형·업무명·담당자·내용이 모두 같은 업무는 하나만 남김 (실행 결과·진행이 더 많이 된 쪽을 남김) */
function dedupeTasks(arr){
  const score = t => (t.result ? 8 : 0) + ({ done:3, doing:2, hold:1 }[t.status] || 0) + (t.updatedAt || 0) / 1e14;
  const out = new Map();
  uniqById(arr.map(cleanTask)).forEach(t => {
    const k = [t.kind, t.date || '', t.month || '', t.type, t.title, t.owner, t.detail].join('\u0001');
    const o = out.get(k); if (!o || score(t) > score(o)) out.set(k, t);
  });
  return [...out.values()];
}
async function cleanupData(){
  if (ro()) { toast('보기 전용 연결이에요.'); return; }
  const btn = $('#cleanBtn'), meta = $('#cleanMeta');
  btn.disabled = true; btn.textContent = '정리 중…'; meta.textContent = '';
  let removed = 0, fixedFiles = 0;
  syncState(1);
  try {
    for (const f of (await ghList('tasks')).filter(f => /\.json$/.test(f.name))) {
      let cut = 0;
      await mutate(f.path, d => {
        cut = 0;
        if (!d || !Array.isArray(d.tasks)) return undefined;
        const after = dedupeTasks(d.tasks);
        if (JSON.stringify(after) === JSON.stringify(d.tasks)) return undefined;
        cut = d.tasks.length - after.length; d.tasks = after; return d;
      }, '기록 정리: 중복 업무 합치기');
      if (cut) { removed += cut; fixedFiles++; }
    }
    for (const f of (await ghList('goals')).filter(f => /\.json$/.test(f.name))) {
      let cut = 0;
      await mutate(f.path, d => {
        cut = 0;
        if (!d) return undefined;
        let changed = false;
        for (const m of Object.keys(d)) {
          if (!Array.isArray(d[m])) continue;
          const after = dedupeTasks(d[m]);
          if (JSON.stringify(after) !== JSON.stringify(d[m])) { cut += d[m].length - after.length; d[m] = after; changed = true; }
        }
        return changed ? d : undefined;
      }, '기록 정리: 중복 월간 목표 합치기');
      if (cut) { removed += cut; fixedFiles++; }
    }
    meta.textContent = removed ? `중복 ${removed}건을 정리했어요.` : '중복된 기록이 없어요. 띄어쓰기만 정리했어요.';
  } catch(e){ toast(e.message || '정리하지 못했어요.'); meta.textContent = ''; }
  finally {
    btn.disabled = false; btn.textContent = '중복 기록 정리';
    S.arch = null; S.needRefresh = true; syncState(-1);
  }
}
function renderCheck(tasks){
  const box = $('#aCheck');
  if (!tasks) { box.replaceChildren(); return; }
  const why = t => [!t.type ? '유형 없음' : '', (!t.owner || t.owner === GH.login) ? '담당자 확인' : ''].filter(Boolean);
  const list = sortTasks(tasks.filter(t => why(t).length));
  if (!list.length) { box.replaceChildren(h('p',{class:'empty-note'}, `${S.archYear}년 업무는 유형과 담당자가 모두 채워져 있어요.`)); return; }
  box.replaceChildren(h('p',{class:'upsum',style:'margin:10px 0 0'}, `유형이나 담당자를 확인해야 하는 업무 ${list.length}건 · 누르면 고칠 수 있어요`),
    ...list.slice(0, 60).map(t => h('button',{class:'ri',type:'button',onclick:()=>openTask(t)},
      h('div',{class:'rh'}, t.date ? h('span',{class:'muted'}, mdw(parseD(t.date)) + ' ') : null, t.type ? h('span',{class:'t-type'}, t.type) : null,
        h('b',null, t.title), h('span',{class:'muted'}, ` · ${t.owner || '담당자 없음'} · ${why(t).join(', ')}`)))));
}

/* ================= 이동 ================= */
function gotoWeek(mon){ if (S.tab === 'weekly') return changeWeek(mon); S.mon = mondayOf(mon); S.weekLoaded = false; S.weekTasks = []; S.upload = null; setTab('weekly'); }
function openMonth(m){ S.month = m; S.monthLoaded = false; S.monthTasks = []; setTab('monthly'); }
function setTab(t){
  if (!['weekly','monthly','archive'].includes(t)) t = 'weekly';
  const changed = S.tab !== t; S.tab = t; S.editing = null;
  document.querySelectorAll('.tab').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === t)));
  if (!S.started) return;
  document.querySelectorAll('.view').forEach(v => { v.hidden = v.id !== 'v-' + t; });
  if (location.hash !== '#' + t) history.replaceState(null, '', '#' + t);
  if (!S.cfg) return;
  if (t === 'weekly') renderWeekHeader();
  if (t === 'monthly') renderMonth();
  if (t === 'archive') renderArchive();
  if (changed) { window.scrollTo(0,0); refresh(); }
}

/* ================= 연결 ================= */
document.querySelectorAll('.tab').forEach(b => b.addEventListener('click', () => setTab(b.dataset.tab)));
window.addEventListener('hashchange', () => { const t = location.hash.slice(1); if (t && t !== S.tab) setTab(t); });
$('#wPrev').onclick = () => changeWeek(addDays(S.mon,-7));
$('#wNext').onclick = () => changeWeek(addDays(S.mon,7));
$('#wToday').onclick = () => changeWeek(new Date());
$('#mPrev').onclick = () => { const {y,m} = monthParts(); const d = new Date(y, m-2, 1, 12); changeMonth(`${d.getFullYear()}-${pad(d.getMonth()+1)}`); };
$('#mNext').onclick = () => { const {y,m} = monthParts(); const d = new Date(y, m, 1, 12); changeMonth(`${d.getFullYear()}-${pad(d.getMonth()+1)}`); };
$('#mToday').onclick = () => changeMonth(curMonth());
document.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => {
  S.txtMode = b.dataset.mode; document.querySelectorAll('[data-mode]').forEach(x => x.setAttribute('aria-selected', String(x === b))); renderTxt();
}));
document.querySelectorAll('[data-rank]').forEach(b => b.addEventListener('click', () => {
  S.rank = b.dataset.rank; document.querySelectorAll('[data-rank]').forEach(x => x.setAttribute('aria-selected', String(x === b))); renderRank();
}));
$('#txtCopy').onclick = e => copyText($('#txt').value, e.currentTarget);
$('#txtDl').onclick = () => { const n = { all:'주간보고', sales:'주간매출', action:'ActionPlan' }[S.txtMode]; saveFile(`${weekKey(S.mon)}_${n}.txt`, $('#txt').value); };
$('#txtLock').onclick = () => { const k = weekKey(S.mon), text = fullTxt(S.mon); if (ro()) return; S.reports.set(k, { week:k, text, savedAt: Date.now() }); renderTxt(); save(() => mutate(P.reports(k.slice(0,4)), d => { d = d || {}; d[k] = { text, savedAt: Date.now() }; return d; }, `주간 보고 확정: ${weekLabelY(S.mon)}`, true), '주간 보고를 기록에 확정 저장했어요.'); };
$('#mCopy').onclick = e => copyText($('#mTxt').value, e.currentTarget);
$('#mDl').onclick = () => saveFile(`${S.month}_월간정리.txt`, $('#mTxt').value);
document.querySelectorAll('.ownerSel').forEach(sel => sel.addEventListener('change', e => { S.owner = e.target.value; ownerList(); if (S.started && S.cfg) { renderTxt(); renderMonthTxt(); } }));
$('#aResType').onchange = e => { S.resType = e.target.value; renderArchive(); };
window.addEventListener('beforeunload', e => { if (pending > 0) { e.preventDefault(); e.returnValue = ''; } });
$('#aYear').onchange = e => { S.archYear = Number(e.target.value); S.arch = null; renderArchive(); refresh(); };
$('#exTasks').onclick = exportTasks;
$('#exEvents').onclick = exportEvents;
$('#cleanBtn').onclick = cleanupData;
$('#exWeekly').onclick = exportWeekly;
$('#exMembers').onclick = () => exportItems('member');
$('#exProducts').onclick = () => exportItems('product');
$('#dlgClose').onclick = () => { const d = $('#dlg'); if (d.close) d.close(); else d.removeAttribute('open'); };
$('#dlgCopy').onclick = e => copyText($('#dlgTxt').value, e.currentTarget);

/* ================= 연결 설정 ================= */
async function loadSite(){
  try { const r = await fetch('site.json', { cache:'no-store' }); if (r.ok) return await r.json(); } catch(e){}
  return {};
}
async function connect(repo, branch, token){
  GH.repo = repo; GH.branch = branch; GH.token = token;
  const r = await ghFetch('GET', `/repos/${repo}`);
  if (!r.ok) throw await ghError(r);
  const j = await r.json();
  const p = j.permissions || {};
  GH.push = !!(p.push || p.maintain || p.admin);
  GH.isPrivate = !!j.private;
  try { const u = await ghFetch('GET', '/user'); if (u.ok) { const uj = await u.json(); GH.login = uj.login || ''; GH.name = uj.name || uj.login || ''; } } catch(e){}
}
function showSetup(msg){
  S.started = false;
  $('#tabs').hidden = true;
  document.querySelectorAll('.view').forEach(v => { v.hidden = v.id !== 'v-setup'; });
  $('#sRepo').value = GH.repo || lsGet('repo') || S.site.dataRepo || '';
  $('#sBranch').value = GH.branch || lsGet('branch') || S.site.branch || 'main';
  const saved = !!lsGet('token');
  $('#sToken').value = ''; $('#sToken').placeholder = saved ? '저장된 키 사용 중 (바꿀 때만 입력)' : 'github_pat_로 시작하는 키';
  $('#sOut').hidden = !saved; $('#sBack').hidden = !GH.token || !S.cfg;
  const err = $('#sErr'); err.hidden = !msg; err.textContent = msg || '';
  const ok = $('#sOk');
  if (GH.token && S.cfg && !msg) { ok.hidden = false; ok.textContent = `연결됨: ${GH.repo} · ${GH.name || '접속 키'} · ${GH.push ? '쓰기 가능' : '보기 전용'}`; }
  else ok.hidden = true;
}
async function startApp(){
  setNote('auth', null);
  let cfg = null;
  const c = await ghRead('config.json');
  if (c.data) cfg = c.data;
  else if (GH.push) { await ghWrite('config.json', DEFAULT_CFG, null, '설정 파일 만들기', true); cfg = DEFAULT_CFG; }
  else cfg = DEFAULT_CFG;
  S.cfg = cfg;
  try { await loadEvents(); } catch(e){}
  const team = cfg.team_name || '';
  $('#brand').textContent = `${team} 업무노트`.trim(); document.title = `${team} 업무노트`.trim();
  $('#repoLink').href = `https://github.com/${GH.repo}`;
  if (lsGet('owner') && !myOwner()) lsSet('owner', '');
  $('#mForm').replaceChildren(monthForm());
  setNote('ro', GH.push ? null : '보기 전용으로 연결됐어요. 업무를 입력하거나 매출을 올리려면 쓰기 권한이 있는 접속 키가 필요해요.');
  setNote('pub', GH.isPrivate ? null : '주의: 데이터 저장소가 공개(public) 상태예요. 누구나 기록을 볼 수 있으니 저장소 Settings에서 비공개(private)로 바꿔 주세요.');
  $('#tabs').hidden = false;
  S.started = true;
  const t = S.tab; S.tab = '';
  setTab(t || 'weekly');
}
$('#setupForm').addEventListener('submit', async e => {
  e.preventDefault();
  const repo = $('#sRepo').value.trim().replace(/^https:\/\/github\.com\//,'').replace(/\.git$/,'').replace(/\/$/,'');
  const branch = $('#sBranch').value.trim() || 'main';
  const token = $('#sToken').value.trim() || lsGet('token') || '';
  const err = $('#sErr');
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) { err.hidden = false; err.textContent = '데이터 저장소는 소유자/저장소 이름 형식으로 입력해 주세요.'; return; }
  if (!token) { err.hidden = false; err.textContent = '접속 키를 입력해 주세요.'; return; }
  const btn = $('#sBtn'); btn.disabled = true; btn.textContent = '연결 중…';
  try {
    await connect(repo, branch, token);
    lsSet('repo', repo); lsSet('branch', branch); lsSet('token', token);
    cache.clear(); S.cfg = null;
    await startApp();
  } catch(ex){ GH.token = ''; showSetup(ex.message || '연결하지 못했어요.'); }
  finally { btn.disabled = false; btn.textContent = '연결'; }
});
$('#sOut').onclick = () => {
  try { localStorage.removeItem('wn:token'); } catch(e){}
  GH.token = ''; GH.push = false; S.cfg = null; cache.clear();
  showSetup('이 브라우저에서 연결을 해제했어요. 저장된 접속 키를 지웠어요.');
};
$('#sBack').onclick = () => { if (S.cfg && GH.token) { $('#tabs').hidden = false; S.started = true; const t = S.tab; S.tab = ''; setTab(t || 'weekly'); } };
$('#gear').onclick = () => showSetup();

(async function init(){
  S.site = await loadSite();
  if (S.site.apiBase) GH.api = String(S.site.apiBase).replace(/\/$/,'');
  const h0 = location.hash.slice(1);
  S.tab = ['weekly','monthly','archive'].includes(h0) ? h0 : 'weekly';
  const repo = lsGet('repo') || S.site.dataRepo || '', branch = lsGet('branch') || S.site.branch || 'main', token = lsGet('token') || '';
  if (!repo || !token) { GH.repo = repo; GH.branch = branch; return showSetup(); }
  try { await connect(repo, branch, token); await startApp(); }
  catch(e){ GH.token = ''; showSetup(e.message || '연결하지 못했어요.'); }
  setInterval(() => { const dlg = $('#tdlg'); if (S.started && document.visibilityState === 'visible' && !S.editing && !pending && !(dlg && dlg.open)) refresh(); }, 30000);
  document.addEventListener('visibilitychange', () => { if (S.started && document.visibilityState === 'visible' && !S.editing) refresh(); });
})();
