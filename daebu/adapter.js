/* 대부장부 · Supabase 연결부
   프로그램 본체는 그대로 두고, 본체가 쓰는 저장소(db)·사용자(user) 기능을 Supabase로 이어 줍니다.
   로그인·가입·승인 대기 화면과 직원 관리도 여기서 합니다. */
(function () {
  'use strict';
  // 다른 사이트 안에 몰래 끼워 넣어 누르게 하는 공격 차단
  if (window.top !== window.self) { document.documentElement.style.display = 'none'; try { window.top.location = window.self.location.href } catch (e) {} return }
  if (window.DAEBU_DEMO) return; // 연습 장부(?demo)는 서버에 연결하지 않음
  const LS_CFG = 'daebu-supa-cfg';
  const CFG = Object.assign({}, window.DAEBU_CFG || {});
  try { const s = JSON.parse(localStorage.getItem(LS_CFG) || 'null'); if (s && s.url && !CFG.url) { CFG.url = s.url; CFG.key = s.key } } catch (e) {}

  const clone = v => v == null ? v : JSON.parse(JSON.stringify(v));
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  let MT = false, org = null; // 여러 업체가 함께 쓰는 서버인지(setup-multi.sql 적용 뒤), 내 업체 정보
  let sb = null, session = null, myRow = null, members = {}, started = false;
  const cache = {};            // col -> { id: {data, at} }
  const listeners = [];        // {col, id|null, cb, err}
  const dirty = new Set(); let flushT = 0;
  let signedOut = false;       // 로그인이 끝남(서버가 거절해도 못 보낸 입력은 남김)
  let loadedOnce = false, loading = null, evDuringLoad = null;

  /* ---------- 화면 (로그인·가입·대기) ---------- */
  const css = `
#sbGate{position:fixed;inset:0;z-index:2147483000;background:var(--bg,#f2f4f6);display:flex;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;padding:20px 16px calc(40px + env(safe-area-inset-bottom));font-family:Pretendard Variable,Pretendard,system-ui,sans-serif;color:var(--ink,#191f28)}
#sbGate .box{margin:auto;width:100%;max-width:380px;background:var(--card,#fff);border-radius:20px;padding:28px 22px;box-shadow:0 6px 30px rgba(0,0,0,.06)}
@media (pointer:coarse) and (max-width:600px){#sbGate .qr{display:none}}
#sbGate{scroll-behavior:smooth;animation:sbFade .25s ease-out}
#sbGate .box{animation:sbUp .32s cubic-bezier(.2,.8,.2,1)}
@keyframes sbFade{from{opacity:0}to{opacity:1}}@keyframes sbUp{from{opacity:0;transform:translateY(14px) scale(.985)}to{opacity:1;transform:none}}
#sbGate button,#sbGate a.sub{transition:transform .12s ease,filter .15s ease,opacity .2s;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
#sbGate button:active{transform:scale(.97);filter:brightness(.92)}
#sbGate input{transition:border-color .15s,box-shadow .15s}#sbGate input:focus{outline:none;border-color:#3182f6;box-shadow:0 0 0 4px rgba(49,130,246,.15)}
#sbGate .msg:not(:empty){animation:sbShake .35s}@keyframes sbShake{20%{transform:translateX(-5px)}40%{transform:translateX(5px)}60%{transform:translateX(-3px)}80%{transform:translateX(3px)}}
#sbGate .msg.ok{animation:sbFade .3s}
#sbGate button:disabled{opacity:.55}
@media (prefers-reduced-motion:reduce){#sbGate,#sbGate *{animation:none!important;transition:none!important;scroll-behavior:auto}}
#sbGate h1{font-size:24px;margin:0 0 4px;letter-spacing:-.02em}#sbGate p{color:var(--mute,#6b7684);margin:0 0 18px;font-size:15px;line-height:1.5}
#sbGate label{display:block;font-size:14px;color:var(--mute,#6b7684);margin:12px 0 0}
#sbGate input{display:block;width:100%;margin-top:6px;font:inherit;font-size:17px;padding:13px 14px;border-radius:12px;border:1px solid var(--line,#e5e8eb);background:var(--card,#fff);color:inherit}
#sbGate button{width:100%;margin-top:16px;font:inherit;font-size:17px;font-weight:700;padding:14px;border-radius:12px;border:0;background:#3182f6;color:#fff;cursor:pointer}
#sbGate button.sub{background:transparent;color:#3182f6;font-weight:600;margin-top:8px;padding:10px}
#sbGate button:disabled{opacity:.5}#sbGate [hidden]{display:none!important}
#sbGate .seg{display:flex;gap:6px;background:var(--soft,#f2f4f6);border-radius:14px;padding:4px;margin:0 0 6px}#sbGate .seg button{margin:0;padding:10px;background:transparent;color:var(--mute,#6b7684);font-size:15px}#sbGate .seg button.on{background:var(--card,#fff);color:var(--ink,#191f28);box-shadow:0 1px 4px #0001}
#sbGate .msg{min-height:22px;margin-top:12px;font-size:14px;color:#f04452;line-height:1.5}#sbGate .msg.ok{color:#1b9c55}
#sbGate .qr{display:block;width:170px;height:170px;margin:8px auto;background:#fff;padding:8px;border-radius:12px}#sbGate .key{font:600 15px ui-monospace,monospace;letter-spacing:.08em;word-break:break-all;background:var(--soft,#f2f4f6);padding:10px 12px;border-radius:10px;margin-top:6px;user-select:all}
#sbGate a.otpbtn{display:flex;align-items:center;justify-content:center;gap:8px;margin-top:14px;padding:13px;border-radius:12px;background:var(--soft,#eef4ff);color:#1b64da;font-weight:700;text-decoration:none;font-size:16px;border:1px solid rgba(49,130,246,.25)}
#sbGate a.otpbtn:active{transform:scale(.97)}
#sbGate ol{margin:0 0 6px;padding-left:20px;font-size:15px;line-height:1.6}#sbGate input.code{font-size:26px;letter-spacing:.3em;text-align:center}
#sbNote{position:fixed;left:50%;bottom:calc(84px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:2147482000;background:#191f28;color:#fff;border-radius:999px;padding:10px 16px;font:600 14px Pretendard Variable,system-ui,sans-serif;cursor:pointer;box-shadow:0 4px 18px rgba(0,0,0,.2);max-width:92vw}
.memL{list-style:none;padding:0;margin:8px 0 0}.memL li{display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;padding:12px 0;border-top:1px solid var(--line,#e5e8eb)}
.memL .nm{font-weight:700}.memL .em{color:var(--mute,#6b7684);font-size:13px;flex-basis:100%}.memL .tag{font-size:12px;padding:2px 8px;border-radius:999px;background:var(--soft,#f2f4f6)}
.memL .tag.wait{background:#fff4e5;color:#c26a00}.memL .tag.off{background:#fde8ea;color:#d22030}.memL .acts{margin-left:auto;display:flex;gap:6px;flex-wrap:wrap}
.memL button{font:inherit;font-size:13px;padding:6px 10px;border-radius:8px}`;
  function ensureStyle() { if (document.getElementById('sbCss')) return; const s = document.createElement('style'); s.id = 'sbCss'; s.textContent = css; document.head.append(s) }
  function gate(html) {
    ensureStyle();
    if (started) try { for (const d of document.querySelectorAll('dialog[open]')) d.close() } catch (e) {} // 열린 창은 맨 위에 그려져 안내를 가림
    let g = document.getElementById('sbGate');
    if (!g) { g = document.createElement('div'); g.id = 'sbGate'; g.setAttribute('role', 'dialog'); g.setAttribute('aria-modal', 'true'); (document.body || document.documentElement).append(g) }
    g.innerHTML = `<div class="box">${html}</div>`;
    const f = g.querySelector('input'); if (f) setTimeout(() => { if (!g.contains(document.activeElement) || document.activeElement === g) f.focus() }, 30);
    return g;
  }
  function closeGate() { document.getElementById('sbGate')?.remove() }
  const whenBody = () => document.body ? Promise.resolve() : new Promise(r => addEventListener('DOMContentLoaded', r, { once: true }));

  function koErr(e) {
    const m = String(e?.message || e?.msg || e || '');
    const c = String(e?.code || e?.error_code || '');
    if (/invalid.*(credential|grant|login)/i.test(m + c)) return '이메일 또는 비밀번호가 맞지 않아요.';
    if (/already.*(registered|exists)/i.test(m + c)) return '이미 가입된 이메일이에요. 로그인해 주세요.';
    if (/password.*(at least|short|weak|contain)|weak_password/i.test(m + c)) {
      const n = /at least (\d+)/i.exec(m)?.[1], need = [];
      if (/a-z|abcdefghijklmnopqrstuvwxyz/.test(m)) need.push('영문 소문자');
      if (/A-Z|ABCDEFGHIJKLMNOPQRSTUVWXYZ/.test(m)) need.push('영문 대문자');
      if (/0-9|0123456789/.test(m)) need.push('숫자');
      if (/[!@#$%^&*]{3,}|symbol|special/i.test(m)) need.push('특수문자(!@# 등)');
      return `비밀번호가 규칙에 맞지 않아요. ${n ? n + '자 이상' : '10자 이상'}${need.length ? ', ' + need.join('·') + '를 모두 넣어' : ', 영문과 숫자를 섞어'} 주세요.`;
    }
    if (/same_password|different from the old/i.test(m + c)) return '지금 쓰는 비밀번호와 다르게 정해 주세요.';
    if (/email.*not.*confirm/i.test(m + c)) return '가입 확인 메일의 링크를 먼저 눌러 주세요.';
    if (/rate.?limit|too many|429/i.test(m + c)) return '잠시 뒤에 다시 해 주세요.';
    if (/invalid.*email|email_address_invalid/i.test(m + c)) return '이메일 주소를 다시 확인해 주세요.';
    if (/mfa_verification_failed|Invalid TOTP/i.test(m + c)) return '인증 번호가 맞지 않아요. 인증 앱의 지금 번호를 넣어 주세요. (폰 시간이 "자동"인지도 확인)';
    if (/challenge.*expired|mfa_challenge_expired/i.test(m + c)) return '시간이 지났어요. 새 번호로 다시 넣어 주세요.';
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

  let multi = false;
  async function showSignup() { try { const r = await sb.rpc('daebu_mode'); multi = !r.error && r.data === 2 } catch (e) {} showLogin('signup') }
  function showLogin(mode, note) {
    const up = mode === 'signup'; let who = 'join';
    const g = gate(`<h1>${up ? '처음 가입' : '대부장부'}</h1><p>${up ? '가입한 뒤 관리자가 승인하면 쓸 수 있어요.' : '내 이메일로 로그인하세요.'}</p>
      ${up && multi ? '<div class="seg"><button type="button" data-w="join" class="on">직원이에요</button><button type="button" data-w="new">새 업체예요</button></div><label id="sgCo">초대 코드 (사장님께 받으세요)<input id="sgJ" autocomplete="off" autocapitalize="characters" maxlength="12"></label><label id="sgOr" hidden>업체 이름<input id="sgO" maxlength="60"></label>' : ''}
      ${up ? '<label>이름 (장부에 보일 이름)<input id="sgN" autocomplete="name" maxlength="20"></label>' : ''}
      <label>이메일<input id="sgE" type="email" autocomplete="email" inputmode="email"></label>
      <label>비밀번호${up ? ' (10자 이상, 영문+숫자)' : ''}<input id="sgP" type="password" autocomplete="${up ? 'new-password' : 'current-password'}"></label>
      <button id="sgGo">${up ? '가입하기' : '로그인'}</button>
      <button class="sub" id="sgSw">${up ? '이미 가입했어요 · 로그인' : '처음 쓰시나요? 가입하기'}</button>
      ${up ? '' : '<button class="sub" id="sgFg">비밀번호를 잊었어요</button>'}
      ${up ? '' : '<a class="sub" href="?demo" style="display:block;text-align:center;color:var(--mute,#6b7684);font-size:15px;padding:10px;text-decoration:none">로그인 없이 체험해 보기</a>'}
      <div class="msg" id="sgM"></div>`);
    const M = g.querySelector('#sgM'), go = g.querySelector('#sgGo');
    if (note) { M.textContent = note; M.className = 'msg ok' }
    g.querySelector('#sgSw').onclick = () => up ? showLogin('login') : showSignup();
    g.querySelectorAll('.seg button').forEach(b => b.onclick = () => { who = b.dataset.w; g.querySelectorAll('.seg button').forEach(x => x.classList.toggle('on', x === b)); g.querySelector('#sgCo').hidden = who !== 'join'; g.querySelector('#sgOr').hidden = who !== 'new' });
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
      const jc = g.querySelector('#sgJ')?.value.replace(/\s/g, '').toUpperCase() || '', on = g.querySelector('#sgO')?.value.trim() || '';
      if (up && multi && !(who === 'join' ? jc : on)) { M.textContent = who === 'join' ? '초대 코드를 적어 주세요. 사장님 화면의 엑셀·설정 → 사용자와 권한에 있어요.' : '업체 이름을 적어 주세요.'; return }
      if (!em || !pw) { M.textContent = '이메일과 비밀번호를 적어 주세요.'; return }
      go.disabled = true; M.textContent = '';
      try {
        if (up) {
          if (multi && who === 'join') { const r = await sb.rpc('daebu_mode', { code_in: jc }); if (r.data === 0) { M.textContent = '초대 코드가 맞지 않아요. 다시 확인해 주세요.'; go.disabled = false; return } }
          const { data, error } = await sb.auth.signUp({ email: em, password: pw, options: { data: { name: nm, ...(multi ? who === 'join' ? { join_code: jc } : { org_name: on } : {}) }, emailRedirectTo: location.origin + location.pathname } });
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

  /* 메일 링크로 왔을 때: 2단계 인증을 쓰는 계정은 6자리 번호까지 확인해야 서버가 비밀번호를 바꿔 줌 */
  async function recover() {
    try { const { ok } = await verifiedFactor(); if (ok) await showMfaCode(ok, 'pw'); else showNewPassword() } catch (e) { showFatal(koErr(e)) }
  }
  function showNewPassword() {
    const g = gate(`<h1>새 비밀번호</h1><p>앞으로 쓸 비밀번호를 정해 주세요.</p>
      <label>새 비밀번호 (10자 이상, 영문+숫자)<input id="sgP" type="password" autocomplete="new-password"></label>
      <button id="sgGo">바꾸기</button>${started ? '<button class="sub" id="sgX">취소</button>' : ''}<div class="msg" id="sgM"></div>`);
    g.querySelector('#sgX')?.addEventListener('click', closeGate);
    const go = g.querySelector('#sgGo');
    go.onclick = async () => {
      const M = g.querySelector('#sgM'), pw = g.querySelector('#sgP').value; M.className = 'msg'; M.textContent = '';
      if (!pw) { M.textContent = '새 비밀번호를 적어 주세요.'; return }
      go.disabled = true;
      const { error } = await sb.auth.updateUser({ password: pw }).catch(error => ({ error }));
      if (error) { go.disabled = false; M.textContent = koErr(error); return }
      M.className = 'msg ok'; M.textContent = '바꿨어요.'; setTimeout(() => location.replace(location.pathname), 800);
    };
  }

  function showWaiting() {
    const g = gate(`<h1>승인을 기다리고 있어요</h1><p><b>${esc(myRow?.name || '')}</b> (${esc(session?.user?.email || '')})<br>${MT && myRow?.role === 'owner' && !org?.active ? `<b>${esc(org?.name || '')}</b> 업체의 이용 승인을 기다리고 있어요. 승인되면 바로 쓸 수 있어요.` : '관리자가 엑셀·설정 → 사용자와 권한에서 승인하면 바로 쓸 수 있어요.'}</p>
      <button id="sgRe">다시 확인</button><button class="sub" id="sgOut">로그아웃</button><div class="msg" id="sgM"></div>`);
    g.querySelector('#sgRe').onclick = () => location.reload();
    g.querySelector('#sgOut').onclick = signOut;
  }
  function showStopped() {
    const co = MT && myRow?.active && org && !org.active;
    const g = gate(`<h1>${co ? '이용이 멈춘 업체예요' : '사용이 중지된 계정이에요'}</h1><p>${co ? '장부 자료는 그대로 있습니다. 프로그램을 파는 곳에 문의해 주세요.' : '관리자에게 문의해 주세요.'}</p><button id="sgOut">로그아웃</button>`);
    g.querySelector('#sgOut').onclick = signOut;
  }
  function showFatal(msg) {
    const g = gate(`<h1>연결하지 못했어요</h1><p>${esc(msg)}</p><button id="sgRe">다시 시도</button>`);
    g.querySelector('#sgRe').onclick = () => location.reload();
  }
  /* 창을 닫을 때 뒤로 가기 기록을 정리하는 이동과 겹치면 화면 이동이 취소되어 '확인하는 중…'에 멈추므로, 그 이동이 끝나면 다시 감 */
  let leaving = false;
  function toStart() {
    const f = () => location.replace(location.pathname);
    if (!leaving) { leaving = true; addEventListener('popstate', () => setTimeout(f, 0)); setTimeout(f, 8000) }
    f();
  }
  async function signOut(keep) { // keep===true: 사람이 누른 로그아웃이 아님(인터넷이 없어 잠금 확인을 못 함) → 못 보낸 입력은 남겨 다시 로그인하면 이어서 저장
    window.daebuBye = true; /* 적던 내용을 다시 저장하지 않게 */
    let kk = '', kv = null; if (keep === true) try { kk = outKey(); kv = sessionStorage.getItem(kk) } catch (e) {}
    try { await Promise.race([sb.auth.signOut({ scope: 'local' }), new Promise(r => setTimeout(r, 4000))]) } catch (e) {}
    try { for (const k of Object.keys(localStorage)) if (/^daebu-(auth|mfa-pending)/.test(k)) localStorage.removeItem(k) } catch (e) {} // 끊긴 채 로그아웃해도 이 기기에 로그인이 남지 않게
    try { localStorage.removeItem('daebu-local'); out.clear(); sessionStorage.clear(); if (kv) sessionStorage.setItem(kk, kv) } catch (e) {}
    toStart();
  }

  /* ---------- 사용자 목록 ---------- */
  async function loadMembers() {
    const { data, error } = await sb.from('members').select('*').order('created_at');
    if (error) throw error;
    members = {}; for (const r of data || []) members[r.user_id] = r;
    myRow = members[session.user.id] || null; MT = !!myRow && 'org_id' in myRow;
    if (started && (!myRow || !myRow.active)) showStopped(); // 자는 사이 중지됐으면 빈 장부 대신 안내
    if (MT) { const o = await sb.rpc('my_org_info'); if (!o.error) org = [].concat(o.data || [])[0] || null; else if (!org) throw o.error }
    if (started && myRow?.active && MT && org && !org.active) showStopped(); // 쓰는 사이 업체 이용이 멈춤
    return myRow;
  }
  /* 지금도 장부를 볼 수 있는 계정·업체인지. 아니면 자료가 0건으로 와도 지워진 것이 아님 */
  async function alive() { const r = await loadMembers(); return !!r?.active && !(MT && org && !org.active) }

  /* ---------- 자료 받기 ---------- */
  /* 아직 서버에 가는 중인 내 입력·삭제를 받은 자료 위에 얹어 보임(다른 사람의 저장이 먼저 도착해도 방금 적은 것이 화면에서 사라지지 않게) */
  const gone = new Map(), kOf = (col, id) => col + '\u0000' + id;
  const dataOf = (col, id) => { const k = kOf(col, id); return (out.get(k) || (gone.has(k) ? null : cache[col]?.[id]))?.data };
  const snapOf = col => {
    const ids = new Set(Object.keys(cache[col] || {})); for (const x of out.values()) if (x.col === col) ids.add(x.id);
    return { docs: [...ids].map(id => [id, dataOf(col, id)]).filter(x => x[1]).map(([id, d]) => ({ id, data: () => d })), metadata: { fromCache: false } };
  };
  function emit(cols) {
    for (const c of cols) dirty.add(c);
    clearTimeout(flushT);
    flushT = setTimeout(() => {
      const cs = [...dirty]; dirty.clear();
      for (const l of listeners) if (cs.includes(l.col)) {
        try {
          if (l.id == null) l.cb(snapOf(l.col));
          else { const d = dataOf(l.col, l.id); l.cb({ exists: !!d, data: () => clone(d) }) }
        } catch (e) { console.error(e) }
      }
    }, 40);
  }
  let maxTs = 0, maxLoc = 0, calm = 0; const seen = at => { if (at > maxTs) { maxTs = at; maxLoc = Date.now(); calm = 0 } }; // 여기까지는 빠짐없이 받았다고 아는 저장 시각(통째로·이어서 받을 때만 올림. 내 저장이나 실시간 한 건으로 올리면 끊긴 사이의 것을 건너뜀)
  function applyRow(r) {
    const t = (cache[r.col] ||= {}), o = t[r.id], at = Date.parse(r.updated_at) || 0;
    if (o && o.ts === r.updated_at) return false;
    if (o && o.at && at && o.at > at) return false;
    t[r.id] = { data: r.data, at, ts: r.updated_at };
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
      // 종류별로 나란히, 마지막 번호 다음부터 이어서 받음(뒤로 갈수록 느려지지 않고, 받는 사이 지워져도 밀리지 않음)
      let fresh, n;
      const put = data => { for (const r of data) { const t = (fresh[r.col] ||= {}), at = Date.parse(r.updated_at) || 0; seen(at); if (!t[r.id]) n++; t[r.id] = { data: r.data, at, ts: r.updated_at } } };
      const run = async (col, last) => { for (;;) {
        let qy = sb.from('docs').select('col,id,data,updated_at').eq('col', col); if (last != null) qy = qy.gt('id', last);
        const { data, error } = await qy.order('id').limit(1000); if (error) throw error;
        put(data); if (data.length < 1000) return; last = data.at(-1).id;
      } };
      for (let tryN = 0; tryN < 2; tryN++) {
        fresh = {}; n = 0;
        await Promise.all(['settings', 'bundles', 'customers', 'loans', 'payments', 'notes', 'sales', 'deposits'].map(c => run(c)));
        const { count, error } = await sb.from('docs').select('id', { count: 'exact', head: true }).neq('col', 'photos'); if (error) throw error;
        if (n >= count) break;
      }
      if (!n && loadedOnce && Object.values(cache).some(t => Object.keys(t).length) && !(await alive())) return; // 이용이 멈춰 0건으로 온 것: 받아 둔 장부를 비우지 않음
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
  /* 달라진 것만 받기: 마지막으로 받은 시각 이후 저장된 것 + 건수가 다르면(지워진 것이 있으면) 전체 */
  let syncing = null;
  function syncNew() {
    if (!loadedOnce || !maxTs) return loadAll();
    return syncing ||= (async () => {
      const t0 = Date.now(), m0 = maxTs, still = calm === maxTs, since = new Date(still ? maxTs : maxTs - 120000).toISOString(), cols = new Set(); let top = 0;
      for (let from = since; ;) { // 순서 번호가 아니라 시각으로 이어 받음(받는 사이 또 고쳐지면 순서가 밀려 빠지는 것이 생김)
        const { data, error } = await sb.from('docs').select('col,id,data,updated_at').neq('col', 'photos').gte('updated_at', from).order('updated_at').order('col').order('id').limit(1000);
        if (error) throw error;
        for (const r of data) { top = Math.max(top, Date.parse(r.updated_at) || 0); if (applyRow(r)) cols.add(r.col) }
        if (data.length < 1000) break;
        const nx = data.at(-1).updated_at; if (nx === from) { await loadAll(); return } from = nx;
      }
      seen(top);
      if (maxTs === m0 && t0 - maxLoc > 120000) calm = maxTs; // 2분 넘게 조용했으면 다음부터는 그 뒤에 저장된 것만
      if (cols.size) emit(cols);
      const { count, error } = await sb.from('docs').select('id', { count: 'exact', head: true }).neq('col', 'photos');
      if (error) throw error;
      if (count !== Object.values(cache).reduce((a, t) => a + Object.keys(t).length, 0)) await loadAll();
    })().finally(() => { syncing = null });
  }
  function onDocEvent(p) {
    const type = p.eventType, row = type === 'DELETE' ? p.old : p.new;
    if (row?.col === 'photos') return; // 물건 사진은 대출을 열 때만 받음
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
    const f = MT ? { filter: 'org_id=eq.' + myRow.org_id } : {};
    channel = sb.channel('daebu-' + Math.random().toString(36).slice(2))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'docs', ...f }, onDocEvent)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'members', ...f }, onMemberEvent)
      .subscribe(st => {
        if (st === 'SUBSCRIBED') {
          if (joinedOnce) setTimeout(refresh, Math.random() * 3000); // 끊겼다 다시 붙으면 그 사이 바뀐 것을 받음(모두가 한꺼번에 몰리지 않게 조금씩 나눠서)
          joinedOnce = true;
        }
      });
  }
  function refresh() { again(); syncNew().catch(() => {}); loadMembers().then(() => { renderMembers(); notePending() }).catch(() => {}) }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hiddenAt = Date.now();
    else if (hiddenAt && Date.now() - hiddenAt > 30000 && loadedOnce) refresh();
  });
  addEventListener('online', () => { if (loadedOnce) refresh() });

  /* ---------- 저장 (모아서 한 번에) ---------- */
  let q = [], qT = 0, chain = Promise.resolve();
  /* 아직 서버에 못 넣은 입력: 새로고침·끊김에도 남게 이 탭에만 잠깐 보관했다가, 들어가면 지움. 로그아웃하면 지워짐 */
  const out = new Map(), outKey = () => 'daebu-out-' + session.user.id;
  function outSave() { try { out.size && out.size <= 300 ? sessionStorage.setItem(outKey(), JSON.stringify([...out.values()])) : sessionStorage.removeItem(outKey()) } catch (e) {} }
  /* 문자·전화 앱으로 넘어가는 것은 장부를 떠나는 게 아니므로 '사이트에서 나가시겠습니까'를 묻지 않음(크롬은 sms: 링크도 나가기로 봄). 저장은 뒤에서 계속됨 */
  let extAt = -1e4; addEventListener('click', e => { if (/^(sms|tel|mailto):/i.test(e.target.closest?.('a[href]')?.getAttribute('href') || '')) extAt = performance.now() }, true);
  addEventListener('beforeunload', e => { if (performance.now() - extAt < 1500) return; if (out.size && !(signedOut && out.size <= 300)) { e.preventDefault(); e.returnValue = '' } });
  function outReplay() {
    let a = []; try { a = JSON.parse(sessionStorage.getItem(outKey()) || '[]') } catch (e) {}
    try { sessionStorage.removeItem(outKey()) } catch (e) {}
    a = a.map(rebase).filter(Boolean);
    if (!a.length) return;
    Promise.allSettled(a.map(x => queueSet(x.col, x.id, x.data, x.base || null))).then(r => { const n = r.filter(x => x.status === 'fulfilled').length; try { if (n) window.daebuToast?.(`저장되지 않았던 입력 ${n}건을 마저 저장했습니다.`) } catch (e) {} emit(new Set(a.map(x => x.col))) });
    emit(new Set(a.map(x => x.col)));
  }
  /* 늦게 다시 보내는 입력: 그 사이 서버 자료가 더 새로 바뀌었으면, 그쪽이 안 건드린 칸만 얹음(같은 칸은 새 것이 남음). 얹을 것이 없으면 null */
  function rebase(x) {
    const s = cache[x.col]?.[x.id], b = x.base || { data: x.was || x.data };
    if (!s || !s.ts || x.base && (b.ts === s.ts || !s.data.updatedAt || s.data.updatedAt < x.data.updatedAt)) return x;
    if (s.data.updatedAt === x.data.updatedAt || s.data.deleted || x.data.deleted) return null;
    const data = { ...s.data }; let n = 0;
    for (const k of new Set([...Object.keys(x.data), ...Object.keys(b.data)])) if (k !== 'updatedAt' && k !== 'updatedBy' && J(x.data[k]) !== J(b.data[k]) && J(s.data[k]) === J(b.data[k])) { n++; if (x.data[k] === undefined) delete data[k]; else data[k] = x.data[k] }
    if (!n) return null;
    data.updatedAt = new Date().toISOString(); data.updatedBy = x.data.updatedBy;
    return { ...x, data, base: { data: s.data, ts: s.ts } };
  }
  /* 다시 시도할 내용: undefined=보관된 것 없음(그대로 보냄), null=더 보낼 것 없음 */
  function late(col, id) {
    const k = kOf(col, id), x = out.get(k); if (!x) return undefined;
    const r = rebase(x);
    if (r) out.set(k, r); else out.delete(k);
    outSave(); if (r !== x) emit([col]);
    return r && clone(r.data);
  }
  /* 같은 자료를 두 사람이 동시에 고치면: 내가 바꾼 칸만 상대가 저장한 것 위에 얹음 */
  const J = v => JSON.stringify(v ?? null);
  function mix(base, mine, theirs) {
    if (!!mine.deleted !== !!theirs.deleted) return mine;
    const o = { ...theirs };
    for (const k of new Set([...Object.keys(mine), ...Object.keys(base || {})])) if (J(mine[k]) !== J(base?.[k])) { if (mine[k] === undefined) delete o[k]; else o[k] = mine[k] }
    o.updatedAt = new Date().toISOString(); if (mine.updatedBy) o.updatedBy = mine.updatedBy;
    return o;
  }
  function mapErr(error) {
    const e = new Error(error?.message || '저장 실패');
    const c = String(error?.code || '');
    e.code = c === '42501' || /row-level security|permission/i.test(e.message) ? 'permission_denied'
      : c === '25006' || c === '53100' || /read-only|disk|quota/i.test(e.message) ? 'quota_exceeded'
      : /JWT|token/i.test(e.message) ? 'unauthenticated' : 'unavailable';
    return e;
  }
  function queueSet(col, id, data, base) {
    return new Promise((res, rej) => {
      const k = col + '\u0000' + id, c = cache[col]?.[id];
      if (base === undefined) base = gone.has(k) ? null : out.get(k)?.base || (c?.ts ? { data: c.data, ts: c.ts } : null);
      const w = out.get(k), was = base ? undefined : w && !w.base && (w.was || w.data) || undefined; // 새 자료를 처음 보낸 내용(답을 못 받았을 뿐 서버에 들어갔을 수 있음)
      out.set(k, { col, id, data, base, was }); if (out.size <= 300) outSave();
      q.push({ col, id, data, base, res, rej });
      clearTimeout(qT); qT = setTimeout(flushQ, q.length >= 400 ? 0 : 25);
    });
  }
  const conf = () => MT ? 'org_id,col,id' : 'col,id';
  async function saveOne(x) {
    let data = x.data, ts = x.base.ts;
    for (let i = 0; i < 5; i++) {
      const r = await sb.from('docs').update({ data }).eq('col', x.col).eq('id', x.id).eq('updated_at', ts).select('updated_at');
      if (r.error) throw r.error;
      if (r.data.length) return { data, ts: r.data[0].updated_at };
      const c = await sb.from('docs').select('data,updated_at').eq('col', x.col).eq('id', x.id);
      if (c.error) throw c.error;
      if (!c.data.length && !(await alive())) throw { code: '42501', message: 'permission' }; // 중지된 계정: 지워진 것이 아니라 못 보는 것
      if (!c.data.length) return null; // 그 사이 다른 사람이 지운 자료: 되살리지 않음
      if (c.data[0].updated_at === ts) throw { code: '42501', message: 'permission' };
      ts = c.data[0].updated_at; data = mix(x.base.data, x.data, c.data[0].data);
    }
    return (await saveMany([{ ...x, data }]))[0];
  }
  async function saveMany(xs) {
    const { data, error } = await sb.from('docs').upsert(xs.map(x => ({ col: x.col, id: x.id, data: x.data })), { onConflict: conf() }).select('col,id,updated_at');
    if (error) throw error;
    const m = new Map((data || []).map(r => [r.col + '\u0000' + r.id, r.updated_at]));
    return xs.map(x => ({ data: x.data, ts: m.get(x.col + '\u0000' + x.id) }));
  }
  function flushQ() { const items = q, ds = [...gone.values()]; q = []; return chain = chain.then(() => Promise.allSettled(ds)).then(() => flushItems(items)).catch(() => {}) }
  async function flushItems(items) {
    const last = new Map(), key = x => x.col + '\u0000' + x.id;
    for (const it of items) { const k = key(it), o = last.get(k); last.set(k, o ? { ...it, base: o.base } : it) }
    const uniq = [...last.values()], one = uniq.filter(x => x.base), many = uniq.filter(x => !one.includes(x)), done = new Map();
    const ok = (x, r) => {
      if (!r) { if (cache[x.col]) delete cache[x.col][x.id]; if (out.get(key(x))?.data === x.data) out.delete(key(x)); done.set(key(x), null); emit([x.col]); setTimeout(() => { try { window.daebuToast?.('다른 사람이 이미 지운 자료라 고친 내용은 저장하지 않았습니다. 필요하면 관리자가 수정·삭제 기록에서 되살릴 수 있습니다.') } catch (e) {} }, 600); return }
      const at = Date.parse(r.ts) || 0, t = (cache[x.col] ||= {}), c = t[x.id];
      if (!c || !c.at || c.at <= at) t[x.id] = { data: r.data, at, ts: r.ts };
      evDuringLoad?.push({ type: 'SET', row: { col: x.col, id: x.id, data: r.data, updated_at: r.ts } }); // 전체를 다시 받는 중에 저장된 것도 빠지지 않게
      if (x.base) { if (r.data === x.data) x.base.ts = r.ts; x.base.data = x.data } // 곧이어 또 고친 것은 방금 저장한 내용과 비교(바로 되돌린 값이 묻히지 않게)
      if (r.data !== x.data) emit([x.col]);
      if (out.get(key(x))?.data === x.data) out.delete(key(x)); done.set(key(x), null);
    };
    let ch = null; const no = async (x, e) => { const m = mapErr(e); if (m.code === 'permission_denied' && MT) { try { await (ch ||= loadMembers()) } catch (e) {} if (org && !org.active) m.code = 'unavailable' } /* 업체 이용이 멈춘 동안의 입력은 버리지 않고 보관 */ if (m.code === 'permission_denied' && !signedOut && out.get(key(x))?.data === x.data) out.delete(key(x)); done.set(key(x), m) };
    for (let i = 0; i < one.length; i += 20) await Promise.all(one.slice(i, i + 20).map(async x => { try { ok(x, await saveOne(x)) } catch (e) { await no(x, e) } })); // 고친 자료는 건수가 많아도 한 건씩 견줘, 그 사이 다른 직원이 고친 것을 덮지 않게
    for (let i = 0; i < many.length; i += 400) {
      const part = many.slice(i, i + 400);
      try { const r = await saveMany(part); part.forEach((x, j) => ok(x, r[j])) } catch (e) { for (const x of part) await no(x, e) }
    }
    outSave();
    for (const it of items) { const e = done.get(key(it)); e ? it.rej(e) : it.res() }
  }
  function delDoc(col, id) {
    const k = kOf(col, id);
    if (out.delete(k)) outSave();
    const p = (q.length ? flushQ() : chain).then(() => delNow(col, id)) /* 여러 건을 지울 때 한 건씩 줄 서지 않게 */.finally(() => { if (gone.get(k) === p) gone.delete(k) });
    gone.set(k, p); return p;
  }
  async function delNow(col, id) {
    const { data, error } = await sb.from('docs').delete().eq('col', col).eq('id', id).select('id');
    if (error) throw mapErr(error);
    if (!data.length && cache[col]?.[id]) {
      const c = await sb.from('docs').select('id').eq('col', col).eq('id', id); if (c.error) throw mapErr(c.error);
      if (c.data.length) { const e = new Error('지울 권한이 없습니다'); e.code = 'permission_denied'; throw e }
    }
    evDuringLoad?.push({ type: 'DELETE', row: { col, id } });
    if (cache[col]) delete cache[col][id];
  }

  const db = {
    late,
    /* 저장하지 못했다고 알리고 되돌린 입력: 나중에 저절로 저장되지 않게 보관함에서도 뺌 */
    forget(col, id) { if (out.delete(kOf(col, id))) { outSave(); emit([col]) } },
    /* 물건 사진(전당포): 장부를 받을 때 함께 받지 않고, 대출을 열 때 그 대출 것만 */
    photos: {
      list: async key => {
        const { data, error } = await sb.from('docs').select('id,data').eq('col', 'photos').like('id', String(key).replace(/[\\%_]/g, '\\$&') + '.%').order('id').limit(100);
        if (error) throw error; return data.map(r => r.data);
      },
      add: async p => { const { data, error } = await sb.from('docs').insert({ col: 'photos', id: p.id, data: p }).select('id'); if (error || !data.length) throw error || new Error('photo') },
      del: async id => { const { data, error } = await sb.from('docs').delete().eq('col', 'photos').eq('id', id).select('id'); if (error || !data.length) throw error || new Error('photo') }
    },
    fresh: () => (again(), Promise.race([syncNew(), new Promise(r => setTimeout(r, 8000))])).catch(() => {}),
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
          if (loadedOnce) setTimeout(() => { const d = dataOf(col, id); try { cb({ exists: !!d, data: () => clone(d) }) } catch (e) { console.error(e) } }, 0);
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

  function logAccess(kind) { if (MT) sb.rpc('log_access', { kind }).then(() => {}, () => {}) }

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
          ? `<button data-m="role" data-u="${m.user_id}">${m.role === 'owner' ? '직원으로' : '관리자로'}</button><button data-m="mfa" data-u="${m.user_id}">2단계 인증 초기화</button><button data-m="stop" data-u="${m.user_id}">사용 중지</button>`
          : m.stopped ? `<button data-m="ok" data-u="${m.user_id}">다시 사용</button><button data-m="del" data-u="${m.user_id}">목록에서 지우기</button>`
          : `<button class="pri" data-m="ok" data-u="${m.user_id}">승인</button><button data-m="del" data-u="${m.user_id}">거절</button>`;
      }
      return `<li><span class="nm">${esc(m.name || '이름 없음')}${me ? ' (나)' : ''}</span>${tag}<span class="acts">${acts}</span><span class="em">${esc(m.email || '')}</span></li>`;
    };
    const oh = box.querySelector('#memHistBox'), om = box.querySelector('#memMsg')?.textContent || '';
    box.innerHTML = `${own && wait.length ? `<p class="note" style="color:#c26a00;margin:6px 0 0"><b>승인을 기다리는 사람이 ${wait.length}명 있어요.</b> 아는 사람인지 확인하고 승인하세요.</p>` : ''}
      <ul class="memL">${(own ? list : list.filter(m => m.active)).map(row).join('')}</ul>
      ${own && org?.code ? `<p style="margin:10px 0 0">우리 업체 초대 코드 <b style="font-family:ui-monospace,monospace;letter-spacing:.06em;user-select:all">${esc(org.code)}</b> <button id="memCode">새 코드로 바꾸기</button></p>` : ''}
      ${own ? '<p class="note">직원은 이 장부 주소를 열고 <b>처음 쓰시나요? 가입하기</b>로 가입합니다. 가입하면 여기에 "승인 대기"로 나타나고, 승인해야 장부를 볼 수 있어요. 그만둔 직원은 <b>사용 중지</b>를 누르면 바로 막힙니다.</p>' : ''}
      <div class="bar" style="margin-top:10px">${own ? '<button id="memHist">수정·삭제 기록</button>' + (MT ? '<button id="memLog">접속 기록</button>' + (org?.host ? '<button id="memOrg">이용 업체 관리</button>' : '') : '') : ''}<button id="memPw">내 비밀번호 바꾸기</button><button id="memOut">이 기기에서 로그아웃</button></div><p class="note" id="memMsg"></p><div id="memHistBox"></div>
      <p class="note">로그인할 때 비밀번호와 휴대폰 인증 앱의 6자리 번호를 함께 넣습니다. ${LOCK_TXT} 동안 쓰지 않으면 화면이 잠기고, 6자리 번호를 넣어야 다시 열립니다.</p>`;
    box.querySelector('#memMsg').textContent = om; if (oh) box.querySelector('#memHistBox').replaceWith(oh);
    box.querySelector('#memHist')?.addEventListener('click', () => showHistory(box.querySelector('#memHistBox')));
    const hb = box.querySelector('#memHistBox');
    box.querySelector('#memLog')?.addEventListener('click', async () => {
      const { data, error } = await sb.from('access_log').select('user_id,at,kind,ip').order('id', { ascending: false }).limit(100);
      hb.innerHTML = error ? '<p class="note">불러오지 못했어요.</p>' : '<ul class="memL">' + data.map(h => `<li><span class="nm">${esc(members[h.user_id]?.name || '알 수 없음')}</span><span class="tag">${esc(h.kind)}</span><span class="em">${esc(new Date(h.at).toLocaleString('ko-KR'))} · ${esc(h.ip || '')}</span></li>`).join('') + '</ul>';
    });
    const orgs = async () => {
      const { data, error } = await sb.rpc('org_list'); if (error) { hb.innerHTML = '<p class="note">불러오지 못했어요.</p>'; return }
      hb.innerHTML = '<p class="note">업체 이름과 사람 수만 보입니다. 다른 업체의 고객 자료는 운영자도 볼 수 없어요.</p><ul class="memL">' + [].concat(data || []).map(o => `<li><span class="nm">${esc(o.name)}</span><span class="tag ${o.active ? '' : 'wait'}">${o.host ? '운영 업체' : o.active ? '이용 중' : '멈춤·승인 대기'}</span><span class="acts">${o.host ? '' : `<button data-o="${o.id}" data-v="${o.active ? '' : 1}">${o.active ? '이용 멈춤' : '이용 승인'}</button>`}</span><span class="em">${esc(o.owner || '')} · ${o.people}명</span></li>`).join('') + '</ul>';
      hb.querySelectorAll('button[data-o]').forEach(b => b.onclick = async () => { if (!confirmLike(b.dataset.v ? '이 업체의 이용을 승인할까요?' : '이 업체의 이용을 멈출까요? 그 업체 사람들은 바로 장부를 못 봅니다.')) return; b.disabled = true; await sb.rpc('org_set', { target: b.dataset.o, on_off: !!b.dataset.v }); orgs() });
    };
    box.querySelector('#memOrg')?.addEventListener('click', orgs);
    box.querySelector('#memCode')?.addEventListener('click', async () => { if (!confirmLike('초대 코드를 새로 바꿀까요? 예전 코드로는 더 가입할 수 없어요.')) return; const r = await sb.rpc('new_code'); if (!r.error) { org.code = r.data; renderMembers() } });
    box.querySelector('#memOut').onclick = () => { if (confirmLike(out.size ? `아직 저장되지 않은 입력 ${out.size}건이 있어요. 지금 로그아웃하면 사라집니다. 그래도 로그아웃할까요?` : '이 기기에서 로그아웃할까요?')) signOut() };
    box.querySelector('#memPw').onclick = showNewPassword;
    box.querySelectorAll('button[data-m]').forEach(b => b.onclick = () => memberAct(b.dataset.m, b.dataset.u, b));
  }
  function confirmLike(t) { try { return window.confirm(t) } catch (e) { return true } }
  async function memberAct(kind, uid, btn) {
    const m = members[uid]; if (!m) return;
    const say = t => { const msg = document.getElementById('memMsg'); if (msg) msg.textContent = t };
    say('');
    let patch = null;
    if (kind === 'ok') patch = { active: true, stopped: false };
    if (kind === 'stop') { if (!confirmLike(`${m.name}님의 사용을 중지할까요? 바로 장부를 볼 수 없게 됩니다.`)) return; patch = { active: false, stopped: true } }
    if (kind === 'role') { const to = m.role === 'owner' ? 'staff' : 'owner'; if (to === 'owner' && !confirmLike(`${m.name}님을 관리자로 바꿀까요? 관리자는 삭제·회사 정보·직원 승인까지 할 수 있어요.`)) return; patch = { role: to } }
    if (kind === 'mfa') {
      if (!confirmLike(`${m.name}님의 2단계 인증을 초기화할까요? 휴대폰을 잃어버렸거나 바꿨을 때만 하세요. 다음 로그인 때 새로 등록합니다.`)) return;
      btn.disabled = true;
      const { error } = await sb.rpc('reset_mfa', { target: uid });
      say(error ? '초기화하지 못했어요: ' + error.message : `${m.name}님의 2단계 인증을 초기화했어요. 다음 로그인 때 새로 등록합니다.`);
      btn.disabled = false; return;
    }
    btn.disabled = true;
    try {
      if (kind === 'del') {
        if (!confirmLike(m.stopped ? `${m.name}님을 목록에서 지울까요? 다시 쓰려면 새로 가입해야 해요.` : `${m.name}님의 가입 요청을 거절할까요?`)) { btn.disabled = false; return }
        const { data, error } = await sb.from('members').delete().eq('user_id', uid).select('user_id');
        if (error) throw error; if (!data.length) throw new Error('권한이 없습니다');
        delete members[uid];
      } else {
        const { data, error } = await sb.from('members').update(patch).eq('user_id', uid).select('*');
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
  const LOCK_MIN = Math.max(5, +(CFG.lockMinutes || 60)), LOCK_TXT = LOCK_MIN % 60 ? LOCK_MIN + '분' : LOCK_MIN / 60 + '시간'; // 사장님 요청으로 1시간
  let lastAct = Date.now(), locked = false;
  for (const ev of ['pointerdown', 'keydown', 'touchstart', 'wheel']) addEventListener(ev, () => { if (!locked) lastAct = Date.now() }, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkIdle() });
  function checkIdle() { if (started && !locked && Date.now() - lastAct > LOCK_MIN * 60000) lock() }
  setInterval(checkIdle, 20000);
  const LS_LAST = 'daebu-last';
  const lastSaved = () => { try { return +localStorage.getItem(LS_LAST) || 0 } catch (e) { return 0 } };
  let lastW = 0; function touchLast() { if (Date.now() - lastW < 15000) return; lastW = Date.now(); try { localStorage.setItem(LS_LAST, String(lastAct)) } catch (e) {} }
  for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => { if (started && !locked) touchLast() }, { capture: true, passive: true });
  const again = () => { try { sb.auth.lastRefreshFailure = null } catch (e) {} }; // 로그인 연장이 한 번 실패하면 1분 동안 다시 해 보지 않는 것을 풀어 줌
  const netErr = e => e?.name === 'AuthRetryableFetchError' || e?.status === 429 || e?.status >= 500 || /fetch|network|load failed|시간 초과/i.test(String(e?.message || ''));
  const leave = () => { if (!started) signOut(true); else if (!out.size || confirmLike(`아직 저장되지 않은 입력 ${out.size}건이 있어요. 지금 로그아웃하면 사라집니다. 그래도 로그아웃할까요?`)) signOut() };
  async function lock() {
    if (locked) return; locked = true; again();
    try { for (const d of document.querySelectorAll('dialog[open]')) d.close() } catch (e) {}
    gate('<h1>잠겨 있어요</h1><p>확인하는 중…</p>'); // 인터넷이 느려도 장부부터 가림
    try { const { ok } = await verifiedFactor(); if (!ok) { signOut(true); return } await showMfaCode(ok, 'lock') } catch (e) {
      if (!netErr(e)) { signOut(true); return }
      const g = gate(`<h1>잠겨 있어요</h1><p>인터넷에 연결되면 6자리 번호를 넣어 다시 열 수 있어요.</p><button id="sgRe">다시 시도</button><button class="sub" id="sgOut">다른 사람으로 로그인</button>`);
      const re = () => { removeEventListener('online', re); if (g.querySelector('#sgRe')) { locked = false; lock() } };
      g.querySelector('#sgRe').onclick = re; addEventListener('online', re); g.querySelector('#sgOut').onclick = leave;
    }
  }

  /* ---------- 변경 기록 (관리자) ---------- */
  const COLN = { customers: '고객', loans: '대출', payments: '수납', notes: '상담', sales: '매도', deposits: '통장 입금', settings: '회사 설정' };
  function descOf(col, d) { d = d || {}; return [d.no, d.name, d.amount != null ? Number(d.amount).toLocaleString('ko-KR') + '원' : '', d.date || d.start || '', d.text ? String(d.text).slice(0, 20) : ''].filter(Boolean).join(' · ') }
  async function showHistory(box) {
    box.innerHTML = '<p class="note">불러오는 중…</p>';
    const { data, error } = await sb.from('docs_history').select('hid,col,id,op,old_data,at,by_user').neq('col', 'photos').order('hid', { ascending: false }).limit(100);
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

  /* ---------- 2단계 인증 ---------- */
  async function verifiedFactor() {
    const { data, error } = await sb.auth.mfa.listFactors();
    if (error) throw error;
    return { ok: (data.totp || [])[0] || null, all: data.all || [] };
  }
  new MutationObserver(ms => { for (const m of ms) { const el = m.target.closest?.('#sgM') || (m.target.id === 'sgM' ? m.target : null); if (el && el.textContent) { el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); break } } }).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  // 인증 앱 바로 열기 (안드로이드: Google OTP 앱 실행, 없으면 설치 화면 / 아이폰: 앱스토어)
  const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(navigator.userAgent);
  function otpAppLink() {
    if (isAndroid) return 'intent://#Intent;package=com.google.android.apps.authenticator2;S.browser_fallback_url=' + encodeURIComponent('https://play.google.com/store/apps/details?id=com.google.android.apps.authenticator2') + ';end';
    if (isIOS) return 'https://apps.apple.com/app/google-authenticator/id388497605';
    return '';
  }
  const otpBtn = () => otpAppLink() ? `<a class="otpbtn" href="${esc(otpAppLink())}">${isIOS ? 'Google OTP 앱 받기 / 열기' : 'Google OTP 앱 열기'}</a><p style="font-size:13px;margin:6px 0 0">앱에서 <b>Daebu</b>(또는 대부장부) 항목의 6자리를 보고 돌아와 넣으세요.</p>` : '';
  function codeInput(g, onDone) {
    const inp = g.querySelector('#sgC'), go = g.querySelector('#sgGo');
    const back = () => { if (!document.hidden && document.body.contains(inp)) setTimeout(() => inp.focus(), 150) };
    document.addEventListener('visibilitychange', back);
    inp.addEventListener('input', () => { inp.value = inp.value.replace(/\D/g, '').slice(0, 6); if (inp.value.length === 6) go.click() });
    inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) go.click() });
    go.onclick = async () => {
      const M = g.querySelector('#sgM'); M.className = 'msg'; M.textContent = '';
      if (!/^\d{6}$/.test(inp.value)) { M.textContent = '6자리 번호를 넣어 주세요.'; return }
      go.disabled = true; const t0 = go.textContent; go.textContent = '확인 중…';
      try { await onDone(inp.value) } catch (e) { M.textContent = e.message && /맞지|시간|번 더|키가|서버|어긋/.test(e.message) ? e.message : koErr(e); inp.value = ''; inp.focus() } finally { go.disabled = false; go.textContent = t0 }
    };
  }
  function qrSrc(q) {
    q = String(q || '');
    const m = /^data:image\/svg\+xml;(?:utf-8|charset=utf-8),([\s\S]*)$/i.exec(q);
    if (m) return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(m[1]);
    if (/^\s*<svg/i.test(q)) return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(q);
    return q;
  }
  // 진단용: 화면의 설정 키로 지금 번호를 직접 계산 (등록 화면에서만 씀, 키는 이미 화면에 보이는 값)
  async function totpLocal(secret, t) {
    const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567', clean = String(secret).replace(/[\s=]/g, '').toUpperCase();
    let bits = ''; for (const ch of clean) { const v = A.indexOf(ch); if (v < 0) return null; bits += v.toString(2).padStart(5, '0') }
    const key = new Uint8Array(Math.floor(bits.length / 8)); for (let i = 0; i < key.length; i++) key[i] = parseInt(bits.slice(i * 8, i * 8 + 8), 2);
    const ctr = new ArrayBuffer(8), dv = new DataView(ctr), step = Math.floor(t / 30000);
    dv.setUint32(0, Math.floor(step / 4294967296)); dv.setUint32(4, step >>> 0);
    const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
    const h = new Uint8Array(await crypto.subtle.sign('HMAC', k, ctr)), o = h[19] & 15;
    return String((((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3]) % 1e6).padStart(6, '0');
  }
  let clockSkew = null; // 초 단위: 이 기기 시계 - 서버 시계 (로그인 직후 토큰 발급 시각으로 추정)
  function noteSkew(s) { try { const p = JSON.parse(atobSafe(s.access_token.split('.')[1])); const d = Date.now() / 1000 - p.iat; if (Math.abs(d) < 3600) clockSkew = Math.round(d) } catch (e) {} }

  // 인증 앱에 다녀오는 사이 화면이 새로 열려도 같은 키를 계속 쓰도록, 등록을 마칠 때까지 이 기기에 잠시 보관
  const pendKey = () => 'daebu-mfa-pending-' + session.user.id;
  async function showMfaEnroll(fresh) {
    const { all } = await verifiedFactor();
    let data = null;
    try { const p = JSON.parse(localStorage.getItem(pendKey()) || 'null'); if (!fresh && p && all.some(f => f.id === p.id && f.status !== 'verified')) data = p } catch (e) {}
    if (!data) {
      for (const f of all) if (f.status !== 'verified') await sb.auth.mfa.unenroll({ factorId: f.id }).catch(() => {});
      const r = await sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: '대부장부 ' + new Date().toISOString().slice(0, 16), issuer: 'Daebu' });
      if (r.error) throw r.error;
      data = { id: r.data.id, totp: { qr_code: r.data.totp.qr_code, secret: r.data.totp.secret, uri: r.data.totp.uri } };
      try { localStorage.setItem(pendKey(), JSON.stringify(data)) } catch (e) {}
    }
    if (codeFor === data.id && document.querySelector('#sbGate #sgC')) return;
    codeFor = data.id;
    const g = gate(`<h1>2단계 인증 등록</h1><p>비밀번호가 새어 나가도 내 휴대폰이 없으면 아무도 못 들어오게 합니다. 처음 한 번만 하면 돼요.</p>
      <ol><li>휴대폰에 <b>Google Authenticator</b>(또는 Microsoft Authenticator) 앱을 설치합니다.</li>
      <li>앱에서 <b>+</b> → <b>QR 코드 스캔</b>으로 아래 그림을 찍습니다.<br>이 휴대폰으로 보고 있다면 <b>설정 키 입력</b>을 골라 아래 키를 넣으세요.</li>
      <li>앱에 나온 <b>6자리 번호</b>를 넣습니다.</li></ol>
      <img class="qr" alt="QR 코드" src="${esc(qrSrc(data.totp.qr_code))}">
      <a class="sub" href="${esc(data.totp.uri)}" style="display:block;text-align:center;color:#3182f6;font-weight:600;margin:4px 0 8px">이 휴대폰의 인증 앱에서 바로 열기</a>
      <label>설정 키 (종이에 적어 금고에 보관하면 휴대폰을 잃어도 복구할 수 있어요)<div class="key">${esc(String(data.totp.secret).replace(/(.{4})/g, '$1 ').trim())}</div></label>
      <label>인증 앱의 6자리 번호<input id="sgC" class="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6"></label>
      <button id="sgGo">등록 완료</button><div class="msg" id="sgM"></div>
      <p style="font-size:13px;margin:12px 0 0">번호가 계속 안 맞으면: 인증 앱에서 '대부장부'를 모두 지우고, 아래 <b>새 키로 다시 시작</b>을 누른 뒤 다시 추가하세요.</p>
      <button class="sub" id="sgNew">새 키로 다시 시작</button><button class="sub" id="sgOut">로그아웃</button>`);
    g.querySelector('#sgOut').onclick = signOut;
    g.querySelector('#sgNew').onclick = () => { inFlight = true; showMfaEnroll(true).catch(e => showFatal(koErr(e))).finally(() => { inFlight = false }) };
    codeInput(g, async code => {
      const { error } = await sb.auth.mfa.challengeAndVerify({ factorId: data.id, code });
      if (error) {
        const raw = `${error.code || error.status || ''} ${error.message || ''}`.trim();
        let near = [];
        try { const t = Date.now(); near = await Promise.all([-60000, -30000, 0, 30000, 60000].map(d => totpLocal(data.totp.secret, t + d))) } catch (e) {}
        const skewTxt = clockSkew != null && Math.abs(clockSkew) >= 20 ? ` 이 폰 시계가 서버보다 ${Math.abs(clockSkew)}초 ${clockSkew > 0 ? '빨라요' : '느려요'}. 설정 → 날짜 및 시간 → "자동"을 켜 주세요.` : '';
        let why;
        if (near.length && !near.includes(code)) why = '인증 앱에 들어간 키가 이 화면의 키와 달라요. 인증 앱에서 "대부장부"를 모두 지운 뒤, 앱의 + → "설정 키 입력"으로 위의 키를 직접 넣어 주세요. (계정 이름: 대부장부, 키 종류: 시간 기준)';
        else if (near.length && near.slice(1, 4).includes(code)) why = '번호는 맞는데 서버가 받아 주지 않았어요.' + (skewTxt || ' 잠시 뒤 다음 번호로 다시 해 보세요.');
        else if (near.includes(code)) why = '번호가 1분쯤 어긋나요.' + (skewTxt || ' 폰의 날짜 및 시간을 "자동"으로 켜 주세요.');
        else why = koErr(error) + skewTxt;
        const e2 = new Error(why + ` [${raw}]`); throw e2;
      }
      try { localStorage.removeItem(pendKey()) } catch (e) {}
      inFlight = false; afterSignIn();
    });
  }
  let codeFor = ''; // 지금 번호를 묻고 있는 인증 항목
  async function showMfaCode(factor, why) {
    if (!why && codeFor === factor.id && document.querySelector('#sbGate #sgC')) return; // 인증 앱에 다녀와도 치던 번호를 지우지 않게
    codeFor = why ? '' : factor.id;
    const g = gate(`<h1>${why === 'lock' ? '잠겨 있어요' : '인증 번호'}</h1><p>${why === 'lock' ? `<b>${esc(myRow?.name || '')}</b> (${esc(session?.user?.email || '')})<br>${LOCK_TXT} 동안 쓰지 않아 잠갔어요. ` : ''}휴대폰 인증 앱(Google Authenticator 등)에 나온 <b>대부장부 6자리 번호</b>를 넣어 주세요.</p>
      ${otpBtn()}
      <label>6자리 번호<input id="sgC" class="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6"></label>
      <button id="sgGo">${why === 'lock' ? '열기' : '확인'}</button><button class="sub" id="sgOut">${why === 'lock' ? '다른 사람으로 로그인' : '로그아웃'}</button>
      <p style="font-size:13px;margin-top:10px">휴대폰을 잃어버렸다면 관리자에게 "2단계 인증 초기화"를 부탁하세요.</p><div class="msg" id="sgM"></div>`);
    g.querySelector('#sgOut').onclick = leave;
    let fails = 0;
    codeInput(g, async code => {
      const { error } = await sb.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
      if (error) { if (netErr(error)) { again(); throw new Error(error.status === 429 ? '서버에 너무 자주 물어봤어요. 잠시 뒤에 다시 넣어 주세요.' : '인터넷 연결을 확인하고 다시 넣어 주세요. 서버에 닿지 않았어요.') } if (++fails >= 5) { signOut(true); return } const e = new Error(koErr(error) + ` (${5 - fails}번 더 틀리면 로그아웃)`); throw e }
      const { data: s2 } = await sb.auth.getSession(); if (s2?.session) { session = s2.session; try { sb.realtime.setAuth(session.access_token) } catch (e) {} }
      if (why === 'pw') { showNewPassword(); return }
      if (why === 'lock') { locked = false; lastAct = Date.now(); touchLast(); closeGate(); refresh(); return }
      restored = false;
      inFlight = false; afterSignIn();
    });
  }

  /* ---------- 시작 ---------- */
  let resolveReady, restored = false; const ready = new Promise(r => resolveReady = r);
  let inFlight = false;
  async function afterSignIn() {
    if (started || inFlight) return;
    inFlight = true;
    try {
      let r = await loadMembers();
      if (r && r.stopped && !r.active) { showStopped(); return }
      const { data: aal, error: ae } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
      if (ae) throw ae;
      if (aal.currentLevel !== 'aal2') {
        const { ok } = await verifiedFactor();
        if (ok) await showMfaCode(ok); else await showMfaEnroll();
        return;
      }
      const { data: s2 } = await sb.auth.getSession(); if (s2?.session) session = s2.session;
      r = await loadMembers();
      if (!r || !r.active || MT && !org?.active) { r && r.stopped ? showStopped() : showWaiting(); return }
      started = true;
      try { sb.realtime.setAuth(session.access_token) } catch (e) {}
      subscribe();
      await loadAll();
      closeGate(); resolveReady(); outReplay(); logAccess(restored ? '다시 열기' : '로그인');
      renderMembers(); notePending();
      setInterval(() => { if (!document.hidden) syncNew().catch(() => {}) }, 5 * 60 * 1000);
      if (restored && lastSaved() && Date.now() - lastSaved() > LOCK_MIN * 60000) lock();
      else { lastAct = Date.now(); lastW = 0; touchLast() } // 잠글 때는 시각을 새로 적지 않음(적으면 새로고침 한 번으로 잠금이 풀림)
    } catch (e) {
      if (/JWT|token|401/i.test(String(e?.message || e?.code))) { await sb.auth.signOut({ scope: 'local' }).catch(() => {}); showLogin('login', '다시 로그인해 주세요.'); return }
      showFatal(koErr(e));
    } finally { inFlight = false }
  }
  /* 답이 영영 안 오는 요청은 1분 뒤 끊음: 하나가 멈추면 뒤의 저장이 모두 줄 서서 기다리므로 */
  function slowFetch(u, o = {}) {
    if (started && /\/rest\/v1\//.test(String(u?.url || u))) { const a = new Headers(o.headers).get('Authorization'); if (!a || a === 'Bearer ' + CFG.key) return Promise.reject(new TypeError('Failed to fetch (로그인 확인 중)')) } // 로그인 확인이 잠깐 안 될 때 손님 자격으로 보내면 '권한 없음'이 되어 입력을 버리게 됨 → 끊긴 것으로 보고 남겨 둠
    if (o.signal) return fetch(u, o);
    const c = new AbortController(); setTimeout(() => c.abort(), 60000);
    return fetch(u, { ...o, signal: c.signal }).catch(e => { throw c.signal.aborted ? new TypeError('Failed to fetch (시간 초과)') : e });
  }
  async function start() {
    await whenBody();
    if (!CFG.url || !CFG.key) { showSetup(); return }
    if (!window.supabase?.createClient) { showFatal('프로그램 파일 일부를 불러오지 못했어요. 새로고침해 주세요.'); return }
    gate('<h1>대부장부</h1><p>불러오는 중…</p>');
    let recovering = /type=recovery/.test(location.hash); const mailLink = recovering || /error_(code|description)=/.test(location.hash);
    sb = window.supabase.createClient(CFG.url, CFG.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'daebu-auth' }, global: { fetch: slowFetch } });
    sb.auth.onAuthStateChange((ev, s) => {
      if (ev === 'PASSWORD_RECOVERY') { recovering = true; session = s; setTimeout(recover, 0); return }
      if (ev === 'SIGNED_OUT') { signedOut = true; if (window.daebuBye) return; if (started) toStart(); else if (document.querySelector('#sbGate #sgOut')) { recovering = false; showLogin('login', '다시 로그인해 주세요.') } return }
      if (s) { session = s; signedOut = false }
      if (ev === 'INITIAL_SESSION' && s) restored = true;
      if (ev === 'SIGNED_IN') { restored = false; if (s) noteSkew(s) }
      if ((ev === 'SIGNED_IN' || ev === 'INITIAL_SESSION') && s && !recovering) setTimeout(afterSignIn, 0);
    });
    const { data, error } = await sb.auth.getSession(), le = mailLink ? (await sb.auth.initialize()).error : null; // le: 메일 링크를 쓰지 못한 까닭
    if (le?.name === 'AuthRetryableFetchError') { showFatal(koErr(le)); return }
    if (le) { recovering = false; history.replaceState(null, '', location.pathname) }
    if (error || !data.session) { if (!recovering) showLogin('login', le ? '메일의 링크가 이미 쓰였거나 시간이 지났어요. 로그인이 안 되면 이메일을 적고 "비밀번호를 잊었어요"를 눌러 새로 받아 주세요.' : '') }
    else if (le) afterSignIn();
  }
  window.claude = { use: async n => { await ready; return n === 'db' ? db : n === 'user' ? user : null } };
  window.daebuAuth = { log: logAccess, signOut, renderMembers, me: () => user.me() };
  start().catch(e => showFatal(koErr(e)));
})();
