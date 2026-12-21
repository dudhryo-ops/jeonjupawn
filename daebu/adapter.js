/* 대부장부 · Supabase 연결부
   프로그램 본체는 그대로 두고, 본체가 쓰는 저장소(db)·사용자(user) 기능을 Supabase로 이어 줍니다.
   로그인·가입·승인 대기 화면과 직원 관리도 여기서 합니다. */
(function () {
  'use strict';
  // 다른 사이트 안에 몰래 끼워 넣어 누르게 하는 공격 차단
  if (window.top !== window.self) { document.documentElement.style.display = 'none'; try { window.top.location = window.self.location.href } catch (e) {} return }
  const LS_CFG = 'daebu-supa-cfg';
  const CFG = Object.assign({}, window.DAEBU_CFG || {});
  try { const s = JSON.parse(localStorage.getItem(LS_CFG) || 'null'); if (s && s.url && !CFG.url) { CFG.url = s.url; CFG.key = s.key } } catch (e) {}

  const clone = v => v == null ? v : JSON.parse(JSON.stringify(v));
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  let sb = null, session = null, myRow = null, members = {}, started = false;
  const cache = {};            // col -> { id: {data, at} }
  const listeners = [];        // {col, id|null, cb, err}
  const dirty = new Set(); let flushT = 0;
  let loadedOnce = false, loading = null, evDuringLoad = null;

  /* ---------- 화면 (로그인·가입·대기) ---------- */
  const css = `
#sbGate{position:fixed;inset:0;z-index:2147483000;background:var(--bg,#f2f4f6);display:flex;align-items:center;justify-content:center;padding:20px;font-family:Pretendard Variable,Pretendard,system-ui,sans-serif;color:var(--ink,#191f28)}
#sbGate .box{width:100%;max-width:380px;background:var(--card,#fff);border-radius:20px;padding:28px 22px;box-shadow:0 6px 30px rgba(0,0,0,.06)}
#sbGate h1{font-size:24px;margin:0 0 4px;letter-spacing:-.02em}#sbGate p{color:var(--mute,#6b7684);margin:0 0 18px;font-size:15px;line-height:1.5}
#sbGate label{display:block;font-size:14px;color:var(--mute,#6b7684);margin:12px 0 0}
#sbGate input{display:block;width:100%;margin-top:6px;font:inherit;font-size:17px;padding:13px 14px;border-radius:12px;border:1px solid var(--line,#e5e8eb);background:var(--card,#fff);color:inherit}
#sbGate button{width:100%;margin-top:16px;font:inherit;font-size:17px;font-weight:700;padding:14px;border-radius:12px;border:0;background:#3182f6;color:#fff;cursor:pointer}
#sbGate button.sub{background:transparent;color:#3182f6;font-weight:600;margin-top:8px;padding:10px}
#sbGate button:disabled{opacity:.5}
#sbGate .msg{min-height:22px;margin-top:12px;font-size:14px;color:#f04452;line-height:1.5}#sbGate .msg.ok{color:#1b9c55}
#sbNote{position:fixed;left:50%;bottom:calc(84px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:2147482000;background:#191f28;color:#fff;border-radius:999px;padding:10px 16px;font:600 14px Pretendard Variable,system-ui,sans-serif;cursor:pointer;box-shadow:0 4px 18px rgba(0,0,0,.2);max-width:92vw}
.memL{list-style:none;padding:0;margin:8px 0 0}.memL li{display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;padding:12px 0;border-top:1px solid var(--line,#e5e8eb)}
.memL .nm{font-weight:700}.memL .em{color:var(--mute,#6b7684);font-size:13px;flex-basis:100%}.memL .tag{font-size:12px;padding:2px 8px;border-radius:999px;background:var(--soft,#f2f4f6)}
.memL .tag.wait{background:#fff4e5;color:#c26a00}.memL .tag.off{background:#fde8ea;color:#d22030}.memL .acts{margin-left:auto;display:flex;gap:6px;flex-wrap:wrap}
.memL button{font:inherit;font-size:13px;padding:6px 10px;border-radius:8px}`;
  function ensureStyle() { if (document.getElementById('sbCss')) return; const s = document.createElement('style'); s.id = 'sbCss'; s.textContent = css; document.head.append(s) }
  function gate(html) {
    ensureStyle();
    let g = document.getElementById('sbGate');
    if (!g) { g = document.createElement('div'); g.id = 'sbGate'; g.setAttribute('role', 'dialog'); g.setAttribute('aria-modal', 'true'); (document.body || document.documentElement).append(g) }
    g.innerHTML = `<div class="box">${html}</div>`;
    const f = g.querySelector('input'); if (f) setTimeout(() => f.focus(), 30);
    return g;
  }
  function closeGate() { document.getElementById('sbGate')?.remove() }
  const whenBody = () => document.body ? Promise.resolve() : new Promise(r => addEventListener('DOMContentLoaded', r, { once: true }));

  function koErr(e) {
    const m = String(e?.message || e?.msg || e || '');
    const c = String(e?.code || e?.error_code || '');
    if (/invalid.*(credential|grant|login)/i.test(m + c)) return '이메일 또는 비밀번호가 맞지 않아요.';
    if (/already.*(registered|exists)/i.test(m + c)) return '이미 가입된 이메일이에요. 로그인해 주세요.';
    if (/password.*(at least|short|weak)|weak_password/i.test(m + c)) return '비밀번호는 6자 이상으로 정해 주세요.';
    if (/email.*not.*confirm/i.test(m + c)) return '가입 확인 메일의 링크를 먼저 눌러 주세요.';
    if (/rate.?limit|too many|429/i.test(m + c)) return '잠시 뒤에 다시 해 주세요.';
    if (/invalid.*email|email_address_invalid/i.test(m + c)) return '이메일 주소를 다시 확인해 주세요.';
    if (/fetch|network|Failed to fetch|Load failed/i.test(m)) return '인터넷 연결을 확인해 주세요.';
    return '문제가 생겼어요: ' + m;
  }

  function showSetup() {
    const g = gate(`<h1>대부장부 연결</h1><p>처음 한 번만 합니다. Supabase 프로젝트의 주소와 공개 키를 넣어 주세요.</p>
      <label>Project URL<input id="sgU" placeholder="https://xxxx.supabase.co" autocomplete="off"></label>
      <label>공개 키 (anon / publishable)<input id="sgK" autocomplete="off"></label>
      <button id="sgGo">연결</button><div class="msg" id="sgM"></div>`);
    g.querySelector('#sgGo').onclick = () => {
      const u = g.querySelector('#sgU').value.trim().replace(/\/+$/, ''), k = g.querySelector('#sgK').value.trim();
      if (!/^https:\/\/.+/.test(u) || k.length < 20) { g.querySelector('#sgM').textContent = '주소와 키를 다시 확인해 주세요.'; return }
      if (/service_role|sb_secret_/i.test(k) || /"role"\s*:\s*"service_role"/.test(atobSafe(k.split('.')[1]))) { g.querySelector('#sgM').textContent = '이건 비밀 키예요. 공개 키(anon 또는 publishable)를 넣어 주세요.'; return }
      localStorage.setItem(LS_CFG, JSON.stringify({ url: u, key: k })); location.reload();
    };
  }
  function atobSafe(s) { try { return atob(String(s || '').replace(/-/g, '+').replace(/_/g, '/')) } catch (e) { return '' } }

  function showLogin(mode, note) {
    const up = mode === 'signup';
    const g = gate(`<h1>${up ? '처음 가입' : '대부장부'}</h1><p>${up ? '가입한 뒤 관리자가 승인하면 쓸 수 있어요.' : '내 이메일로 로그인하세요.'}</p>
      ${up ? '<label>이름 (장부에 보일 이름)<input id="sgN" autocomplete="name" maxlength="20"></label>' : ''}
      <label>이메일<input id="sgE" type="email" autocomplete="email" inputmode="email"></label>
      <label>비밀번호${up ? ' (6자 이상)' : ''}<input id="sgP" type="password" autocomplete="${up ? 'new-password' : 'current-password'}"></label>
      <button id="sgGo">${up ? '가입하기' : '로그인'}</button>
      <button class="sub" id="sgSw">${up ? '이미 가입했어요 · 로그인' : '처음 쓰시나요? 가입하기'}</button>
      ${up ? '' : '<button class="sub" id="sgFg">비밀번호를 잊었어요</button>'}
      <div class="msg" id="sgM"></div>`);
    const M = g.querySelector('#sgM'), go = g.querySelector('#sgGo');
    if (note) { M.textContent = note; M.className = 'msg ok' }
    g.querySelector('#sgSw').onclick = () => showLogin(up ? 'login' : 'signup');
    g.querySelector('#sgFg')?.addEventListener('click', async () => {
      const em = g.querySelector('#sgE').value.trim();
      if (!em) { M.className = 'msg'; M.textContent = '위에 이메일을 먼저 적어 주세요.'; return }
      const { error } = await sb.auth.resetPasswordForEmail(em, { redirectTo: location.origin + location.pathname });
      M.className = error ? 'msg' : 'msg ok'; M.textContent = error ? koErr(error) : '비밀번호를 새로 정하는 메일을 보냈어요. 메일의 링크를 눌러 주세요.';
    });
    const submit = async () => {
      const em = g.querySelector('#sgE').value.trim(), pw = g.querySelector('#sgP').value, nm = g.querySelector('#sgN')?.value.trim();
      M.className = 'msg';
      if (up && !nm) { M.textContent = '이름을 적어 주세요.'; return }
      if (!em || !pw) { M.textContent = '이메일과 비밀번호를 적어 주세요.'; return }
      go.disabled = true; M.textContent = '';
      try {
        if (up) {
          const { data, error } = await sb.auth.signUp({ email: em, password: pw, options: { data: { name: nm }, emailRedirectTo: location.origin + location.pathname } });
          if (error) throw error;
          if (!data.session) { showLogin('login', '가입 확인 메일을 보냈어요. 메일의 링크를 누른 뒤 로그인하세요.'); return }
        } else {
          const { error } = await sb.auth.signInWithPassword({ email: em, password: pw });
          if (error) throw error;
        }
      } catch (e) { M.textContent = koErr(e); go.disabled = false }
    };
    go.onclick = submit;
    g.querySelectorAll('input').forEach(i => i.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) submit() }));
  }

  function showNewPassword() {
    const g = gate(`<h1>새 비밀번호</h1><p>앞으로 쓸 비밀번호를 정해 주세요.</p>
      <label>새 비밀번호 (6자 이상)<input id="sgP" type="password" autocomplete="new-password"></label>
      <button id="sgGo">바꾸기</button><div class="msg" id="sgM"></div>`);
    g.querySelector('#sgGo').onclick = async () => {
      const { error } = await sb.auth.updateUser({ password: g.querySelector('#sgP').value });
      const M = g.querySelector('#sgM');
      if (error) { M.className = 'msg'; M.textContent = koErr(error); return }
      M.className = 'msg ok'; M.textContent = '바꿨어요.'; setTimeout(() => location.replace(location.pathname), 800);
    };
  }

  function showWaiting() {
    const g = gate(`<h1>승인을 기다리고 있어요</h1><p><b>${esc(myRow?.name || '')}</b> (${esc(session?.user?.email || '')})<br>관리자가 엑셀·설정 → 사용자와 권한에서 승인하면 바로 쓸 수 있어요.</p>
      <button id="sgRe">다시 확인</button><button class="sub" id="sgOut">로그아웃</button><div class="msg" id="sgM"></div>`);
    g.querySelector('#sgRe').onclick = () => location.reload();
    g.querySelector('#sgOut').onclick = signOut;
  }
  function showStopped() {
    const g = gate(`<h1>사용이 중지된 계정이에요</h1><p>관리자에게 문의해 주세요.</p><button id="sgOut">로그아웃</button>`);
    g.querySelector('#sgOut').onclick = signOut;
  }
  function showFatal(msg) {
    const g = gate(`<h1>연결하지 못했어요</h1><p>${esc(msg)}</p><button id="sgRe">다시 시도</button>`);
    g.querySelector('#sgRe').onclick = () => location.reload();
  }
  async function signOut() {
    try { await sb.auth.signOut() } catch (e) {}
    try { localStorage.removeItem('daebu-local') } catch (e) {}
    location.replace(location.pathname);
  }

  /* ---------- 사용자 목록 ---------- */
  async function loadMembers() {
    const { data, error } = await sb.from('members').select('user_id,email,name,role,active,stopped,created_at').order('created_at');
    if (error) throw error;
    members = {}; for (const r of data || []) members[r.user_id] = r;
    myRow = members[session.user.id] || null;
    return myRow;
  }

  /* ---------- 자료 받기 ---------- */
  const snapOf = col => {
    const m = cache[col] || {};
    return { docs: Object.keys(m).map(id => ({ id, data: () => clone(m[id].data) })), metadata: { fromCache: false } };
  };
  function emit(cols) {
    for (const c of cols) dirty.add(c);
    clearTimeout(flushT);
    flushT = setTimeout(() => {
      const cs = [...dirty]; dirty.clear();
      for (const l of listeners) if (cs.includes(l.col)) {
        try {
          if (l.id == null) l.cb(snapOf(l.col));
          else { const r = cache[l.col]?.[l.id]; l.cb({ exists: !!r, data: () => clone(r?.data) }) }
        } catch (e) { console.error(e) }
      }
    }, 40);
  }
  function applyRow(r) {
    const t = (cache[r.col] ||= {}), o = t[r.id], at = Date.parse(r.updated_at) || 0;
    if (o && o.at && at && o.at > at) return false;
    t[r.id] = { data: r.data, at };
    return true;
  }
  function applyDel(r) {
    const t = cache[r.col]; if (!t || !t[r.id]) return false;
    const at = Date.parse(r.updated_at) || 0;
    if (at && t[r.id].at && t[r.id].at > at) return false;
    delete t[r.id]; return true;
  }
  async function loadAll() {
    if (loading) return loading;
    evDuringLoad = [];
    loading = (async () => {
      const fresh = {}, PAGE = 1000;
      for (let from = 0; ; from += PAGE) {
        const { data, error } = await sb.from('docs').select('col,id,data,updated_at').order('col').order('id').range(from, from + PAGE - 1);
        if (error) throw error;
        for (const r of data) (fresh[r.col] ||= {})[r.id] = { data: r.data, at: Date.parse(r.updated_at) || 0 };
        if (data.length < PAGE) break;
      }
      const cols = new Set([...Object.keys(cache), ...Object.keys(fresh)]);
      for (const c of Object.keys(cache)) delete cache[c];
      Object.assign(cache, fresh);
      for (const ev of evDuringLoad) ev.type === 'DELETE' ? applyDel(ev.row) : applyRow(ev.row);
      evDuringLoad = null; loadedOnce = true;
      for (const l of listeners) cols.add(l.col);
      emit(cols);
    })().finally(() => { loading = null; evDuringLoad = null });
    return loading;
  }
  function onDocEvent(p) {
    const type = p.eventType, row = type === 'DELETE' ? p.old : p.new;
    if (!row || !row.col) return;
    if (evDuringLoad) evDuringLoad.push({ type, row });
    if (type === 'DELETE' ? applyDel(row) : applyRow(row)) emit([row.col]);
  }
  function onMemberEvent(p) {
    const row = p.eventType === 'DELETE' ? p.old : p.new;
    if (!row?.user_id) return;
    if (p.eventType === 'DELETE') delete members[row.user_id]; else members[row.user_id] = Object.assign(members[row.user_id] || {}, row);
    if (row.user_id === session.user.id) {
      if (p.eventType === 'DELETE' || row.active === false) { showStopped(); return }
      if (myRow && row.role && row.role !== myRow.role) { location.reload(); return }
      myRow = members[row.user_id];
    }
    renderMembers(); notePending();
  }

  let channel = null, joinedOnce = false, hiddenAt = 0;
  function subscribe() {
    channel = sb.channel('daebu-' + Math.random().toString(36).slice(2))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'docs' }, onDocEvent)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'members' }, onMemberEvent)
      .subscribe(st => {
        if (st === 'SUBSCRIBED') {
          if (joinedOnce) refresh(); // 끊겼다 다시 붙으면 그 사이 바뀐 것을 다시 받음
          joinedOnce = true;
        }
      });
  }
  function refresh() { loadAll().catch(() => {}); loadMembers().then(() => { renderMembers(); notePending() }).catch(() => {}) }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hiddenAt = Date.now();
    else if (hiddenAt && Date.now() - hiddenAt > 30000 && loadedOnce) refresh();
  });
  addEventListener('online', () => { if (loadedOnce) refresh() });

  /* ---------- 저장 (모아서 한 번에) ---------- */
  let q = [], qT = 0;
  function mapErr(error) {
    const e = new Error(error?.message || '저장 실패');
    const c = String(error?.code || '');
    e.code = c === '42501' || /row-level security|permission/i.test(e.message) ? 'permission_denied'
      : c === '25006' || c === '53100' || /read-only|disk|quota/i.test(e.message) ? 'quota_exceeded'
      : /JWT|token/i.test(e.message) ? 'unauthenticated' : 'unavailable';
    return e;
  }
  function queueSet(col, id, data) {
    return new Promise((res, rej) => {
      q.push({ col, id, data, res, rej });
      clearTimeout(qT); qT = setTimeout(flushQ, q.length >= 400 ? 0 : 25);
    });
  }
  async function flushQ() {
    const items = q; q = [];
    const last = new Map(); for (const it of items) last.set(it.col + '\u0000' + it.id, it);
    const uniq = [...last.values()];
    for (let i = 0; i < uniq.length; i += 400) {
      const part = uniq.slice(i, i + 400);
      const { error } = await sb.from('docs').upsert(part.map(x => ({ col: x.col, id: x.id, data: x.data })), { onConflict: 'col,id' });
      // 서버 시각을 모르므로 at:0 (다음에 오는 서버 자료가 항상 이김)
      for (const x of part) if (!error) (cache[x.col] ||= {})[x.id] = { data: x.data, at: 0 };
      for (const it of items) if (part.includes(last.get(it.col + '\u0000' + it.id))) error ? it.rej(mapErr(error)) : it.res();
    }
  }
  async function delDoc(col, id) {
    const { data, error } = await sb.from('docs').delete().eq('col', col).eq('id', id).select('id');
    if (error) throw mapErr(error);
    if (!data.length && cache[col]?.[id]) { const e = new Error('지울 권한이 없습니다'); e.code = 'permission_denied'; throw e }
    if (cache[col]) delete cache[col][id];
  }

  const db = {
    collection(col) {
      return {
        onSnapshot(cb, err) {
          const l = { col, id: null, cb, err }; listeners.push(l);
          if (loadedOnce) setTimeout(() => { try { cb(snapOf(col)) } catch (e) { console.error(e) } }, 0);
          return () => { const i = listeners.indexOf(l); if (i >= 0) listeners.splice(i, 1) };
        },
        doc(id) { return { set: v => queueSet(col, String(id), clone(v)), delete: () => delDoc(col, String(id)) } }
      };
    },
    doc(path) {
      const [col, id] = String(path).split('/');
      return {
        onSnapshot(cb, err) {
          const l = { col, id, cb, err }; listeners.push(l);
          if (loadedOnce) setTimeout(() => { const r = cache[col]?.[id]; try { cb({ exists: !!r, data: () => clone(r?.data) }) } catch (e) { console.error(e) } }, 0);
          return () => { const i = listeners.indexOf(l); if (i >= 0) listeners.splice(i, 1) };
        },
        set: v => queueSet(col, id, clone(v)),
        delete: () => delDoc(col, id)
      };
    }
  };
  const user = {
    id: async () => session.user.id,
    isOwner: async () => myRow?.role === 'owner',
    profiles: async ids => { const o = {}; for (const i of ids) o[i] = { name: members[i]?.name || '직원' }; return o },
    me: () => ({ id: session?.user?.id, email: session?.user?.email, name: myRow?.name, role: myRow?.role })
  };

  /* ---------- 사용자와 권한 (엑셀·설정 화면) ---------- */
  function renderMembers() {
    const box = document.getElementById('memBox'); if (!box || !myRow) return;
    const own = myRow.role === 'owner', list = Object.values(members).sort((a, b) => (a.active - b.active) || String(a.created_at).localeCompare(b.created_at));
    const wait = list.filter(m => !m.active && !m.stopped);
    list.sort((a, b) => ((!a.active && !a.stopped) ? 0 : a.active ? 1 : 2) - ((!b.active && !b.stopped) ? 0 : b.active ? 1 : 2));
    const row = m => {
      const me = m.user_id === session.user.id;
      const tag = m.active ? `<span class="tag">${m.role === 'owner' ? '관리자' : '직원'}</span>` : m.stopped ? `<span class="tag off">사용 중지</span>` : `<span class="tag wait">승인 대기</span>`;
      let acts = '';
      if (own && !me) {
        acts = m.active
          ? `<button data-m="role" data-u="${m.user_id}">${m.role === 'owner' ? '직원으로' : '관리자로'}</button><button data-m="stop" data-u="${m.user_id}">사용 중지</button>`
          : m.stopped ? `<button data-m="ok" data-u="${m.user_id}">다시 사용</button><button data-m="del" data-u="${m.user_id}">목록에서 지우기</button>`
          : `<button class="pri" data-m="ok" data-u="${m.user_id}">승인</button><button data-m="del" data-u="${m.user_id}">거절</button>`;
      }
      return `<li><span class="nm">${esc(m.name || '이름 없음')}${me ? ' (나)' : ''}</span>${tag}<span class="acts">${acts}</span><span class="em">${esc(m.email || '')}</span></li>`;
    };
    box.innerHTML = `${own && wait.length ? `<p class="note" style="color:#c26a00;margin:6px 0 0"><b>승인을 기다리는 사람이 ${wait.length}명 있어요.</b> 아는 사람인지 확인하고 승인하세요.</p>` : ''}
      <ul class="memL">${(own ? list : list.filter(m => m.active)).map(row).join('')}</ul>
      ${own ? '<p class="note">직원은 이 장부 주소를 열고 <b>처음 쓰시나요? 가입하기</b>로 가입합니다. 가입하면 여기에 "승인 대기"로 나타나고, 승인해야 장부를 볼 수 있어요. 그만둔 직원은 <b>사용 중지</b>를 누르면 바로 막힙니다.</p>' : ''}
      <div class="bar" style="margin-top:10px">${own ? '<button id="memHist">수정·삭제 기록</button>' : ''}<button id="memPw">내 비밀번호 바꾸기</button><button id="memOut">이 기기에서 로그아웃</button></div><p class="note" id="memMsg"></p><div id="memHistBox"></div>
      <p class="note">${LOCK_MIN}분 동안 쓰지 않으면 화면이 잠기고, 비밀번호를 넣어야 다시 열립니다.</p>`;
    box.querySelector('#memHist')?.addEventListener('click', () => showHistory(box.querySelector('#memHistBox')));
    box.querySelector('#memOut').onclick = () => { if (confirmLike('이 기기에서 로그아웃할까요?')) signOut() };
    box.querySelector('#memPw').onclick = showNewPassword;
    box.querySelectorAll('button[data-m]').forEach(b => b.onclick = () => memberAct(b.dataset.m, b.dataset.u, b));
  }
  function confirmLike(t) { try { return window.confirm(t) } catch (e) { return true } }
  async function memberAct(kind, uid, btn) {
    const m = members[uid]; if (!m) return;
    const msg = document.getElementById('memMsg');
    const say = t => { if (msg) msg.textContent = t };
    let patch = null;
    if (kind === 'ok') patch = { active: true, stopped: false };
    if (kind === 'stop') { if (!confirmLike(`${m.name}님의 사용을 중지할까요? 바로 장부를 볼 수 없게 됩니다.`)) return; patch = { active: false, stopped: true } }
    if (kind === 'role') { const to = m.role === 'owner' ? 'staff' : 'owner'; if (to === 'owner' && !confirmLike(`${m.name}님을 관리자로 바꿀까요? 관리자는 삭제·회사 정보·직원 승인까지 할 수 있어요.`)) return; patch = { role: to } }
    btn.disabled = true;
    try {
      if (kind === 'del') {
        if (!confirmLike(m.stopped ? `${m.name}님을 목록에서 지울까요? 다시 쓰려면 새로 가입해야 해요.` : `${m.name}님의 가입 요청을 거절할까요?`)) { btn.disabled = false; return }
        const { data, error } = await sb.from('members').delete().eq('user_id', uid).select('user_id');
        if (error) throw error; if (!data.length) throw new Error('권한이 없습니다');
        delete members[uid];
      } else {
        const { data, error } = await sb.from('members').update(patch).eq('user_id', uid).select('user_id,email,name,role,active,stopped,created_at');
        if (error) throw error; if (!data.length) throw new Error('권한이 없습니다');
        members[uid] = data[0];
      }
      say(kind === 'ok' ? `${m.name}님이 이제 장부를 쓸 수 있어요.` : kind === 'stop' ? `${m.name}님의 사용을 중지했어요.` : kind === 'del' ? '목록에서 지웠어요.' : '바꿨어요.');
    } catch (e) { say(/관리자가 최소/.test(e.message) ? '관리자가 최소 한 명은 있어야 해요.' : '바꾸지 못했어요: ' + (e.message || e)) }
    renderMembers(); notePending();
  }
  let noteShownFor = -1;
  function notePending() {
    const n = myRow?.role === 'owner' && myRow.active ? Object.values(members).filter(m => !m.active && !m.stopped).length : 0;
    let el = document.getElementById('sbNote');
    if (!n) { el?.remove(); noteShownFor = 0; return }
    if (n === noteShownFor && el) return;
    noteShownFor = n; ensureStyle();
    if (!el) { el = document.createElement('div'); el.id = 'sbNote'; el.setAttribute('role', 'status'); document.body.append(el) }
    el.textContent = `직원 가입 승인 대기 ${n}명 · 눌러서 보기`;
    el.onclick = () => { location.hash = 'export'; el.remove(); setTimeout(() => document.getElementById('memBox')?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300) };
  }
  new MutationObserver(() => { const b = document.getElementById('memBox'); if (b && !b.firstChild && myRow) renderMembers() }).observe(document.documentElement, { childList: true, subtree: true });

  /* ---------- 자리 비움 잠금 ---------- */
  const LOCK_MIN = Math.max(5, +(CFG.lockMinutes || 30));
  let lastAct = Date.now(), locked = false, lockFails = 0;
  for (const ev of ['pointerdown', 'keydown', 'touchstart', 'wheel']) addEventListener(ev, () => { if (!locked) lastAct = Date.now() }, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkIdle() });
  function checkIdle() { if (started && !locked && Date.now() - lastAct > LOCK_MIN * 60000) lock() }
  setInterval(checkIdle, 20000);
  function lock() {
    locked = true; lockFails = 0;
    try { for (const d of document.querySelectorAll('dialog[open]')) d.close() } catch (e) {}
    const g = gate(`<h1>잠겨 있어요</h1><p><b>${esc(myRow?.name || '')}</b> (${esc(session?.user?.email || '')})<br>${LOCK_MIN}분 동안 쓰지 않아 잠갔어요. 비밀번호를 넣으면 이어서 씁니다.</p>
      <label>비밀번호<input id="sgP" type="password" autocomplete="current-password"></label>
      <button id="sgGo">열기</button><button class="sub" id="sgOut">다른 사람으로 로그인</button><div class="msg" id="sgM"></div>`);
    const M = g.querySelector('#sgM'), go = g.querySelector('#sgGo');
    const un = async () => {
      go.disabled = true; M.className = 'msg'; M.textContent = '';
      const { error } = await sb.auth.signInWithPassword({ email: session.user.email, password: g.querySelector('#sgP').value });
      if (!error) { locked = false; lastAct = Date.now(); closeGate(); return }
      lockFails++; go.disabled = false; g.querySelector('#sgP').value = '';
      if (lockFails >= 5) { signOut(); return }
      M.textContent = koErr(error) + ` (${5 - lockFails}번 더 틀리면 로그아웃)`;
    };
    go.onclick = un; g.querySelector('#sgP').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) un() });
    g.querySelector('#sgOut').onclick = signOut;
  }

  /* ---------- 변경 기록 (관리자) ---------- */
  const COLN = { customers: '고객', loans: '대출', payments: '수납', notes: '상담', sales: '매도', settings: '회사 설정' };
  function descOf(col, d) { d = d || {}; return [d.no, d.name, d.amount != null ? Number(d.amount).toLocaleString('ko-KR') + '원' : '', d.date || d.start || '', d.text ? String(d.text).slice(0, 20) : ''].filter(Boolean).join(' · ') }
  async function showHistory(box) {
    box.innerHTML = '<p class="note">불러오는 중…</p>';
    const { data, error } = await sb.from('docs_history').select('hid,col,id,op,old_data,at,by_user').order('hid', { ascending: false }).limit(100);
    if (error) { box.innerHTML = `<p class="note">기록을 불러오지 못했어요. (${esc(error.message)})</p>`; return }
    if (!data.length) { box.innerHTML = '<p class="note">아직 수정·삭제 기록이 없어요.</p>'; return }
    box.innerHTML = '<ul class="memL">' + data.map(h => {
      const when = new Date(h.at).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
      const who = members[h.by_user]?.name || '알 수 없음', del = h.op === 'DELETE' || h.old_data?.deleted;
      const can = del && h.col !== 'settings' && !cache[h.col]?.[h.id];
      return `<li><span class="nm">${esc(COLN[h.col] || h.col)} ${del ? '삭제' : '수정 전'}</span><span class="tag">${esc(who)} · ${esc(when)}</span><span class="acts">${can ? `<button data-h="${h.hid}">되살리기</button>` : ''}</span><span class="em">${esc(descOf(h.col, h.old_data))}</span></li>`;
    }).join('') + '</ul><p class="note">최근 100건입니다. 지워진 자료는 "되살리기"로 그대로 돌려놓을 수 있어요.</p>';
    box.querySelectorAll('button[data-h]').forEach(b => b.onclick = async () => {
      const h = data.find(x => String(x.hid) === b.dataset.h); if (!h) return;
      if (!confirmLike('이 자료를 되살릴까요?')) return;
      b.disabled = true;
      const d = clone(h.old_data); delete d.deleted;
      try { await queueSet(h.col, h.id, d); applyRow({ col: h.col, id: h.id, data: d, updated_at: new Date(0).toISOString() }); emit([h.col]); b.replaceWith(Object.assign(document.createElement('span'), { className: 'tag', textContent: '되살림' })) }
      catch (e) { b.disabled = false; alert('되살리지 못했어요: ' + e.message) }
    });
  }

  /* ---------- 시작 ---------- */
  let resolveReady; const ready = new Promise(r => resolveReady = r);
  async function afterSignIn() {
    if (started) return;
    try {
      const r = await loadMembers();
      if (!r) { showWaiting(); return }
      if (!r.active) { r.stopped ? showStopped() : showWaiting(); return }
      started = true;
      subscribe();
      await loadAll();
      closeGate(); resolveReady();
      renderMembers(); notePending();
      setInterval(() => { if (!document.hidden) loadAll().catch(() => {}) }, 5 * 60 * 1000);
    } catch (e) {
      if (/JWT|token|401/i.test(String(e?.message || e?.code))) { await sb.auth.signOut().catch(() => {}); showLogin('login', '다시 로그인해 주세요.'); return }
      showFatal(koErr(e));
    }
  }
  async function start() {
    await whenBody();
    if (!CFG.url || !CFG.key) { showSetup(); return }
    if (!window.supabase?.createClient) { showFatal('프로그램 파일 일부를 불러오지 못했어요. 새로고침해 주세요.'); return }
    gate('<h1>대부장부</h1><p>불러오는 중…</p>');
    sb = window.supabase.createClient(CFG.url, CFG.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'daebu-auth' } });
    let recovering = /type=recovery/.test(location.hash);
    sb.auth.onAuthStateChange((ev, s) => {
      if (ev === 'PASSWORD_RECOVERY') { recovering = true; session = s; showNewPassword(); return }
      if (ev === 'SIGNED_OUT') { if (started) location.replace(location.pathname); return }
      if (s) session = s;
      if ((ev === 'SIGNED_IN' || ev === 'INITIAL_SESSION') && s && !recovering) setTimeout(afterSignIn, 0);
    });
    const { data, error } = await sb.auth.getSession();
    if (error || !data.session) { if (!recovering) showLogin('login') }
  }
  window.claude = { use: async n => { await ready; return n === 'db' ? db : n === 'user' ? user : null } };
  window.daebuAuth = { signOut, renderMembers, me: () => user.me() };
  start().catch(e => showFatal(koErr(e)));
})();
