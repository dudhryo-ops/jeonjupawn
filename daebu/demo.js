/* 연습 장부 (주소 끝에 ?demo): 서버에 연결하지 않고 가상 자료로 모든 기능을 눌러 볼 수 있음. 이름·번호·금액은 모두 지어낸 것 */
if (/[?&]demo\b/.test(location.search)) window.DAEBU_DEMO = function () {
  const p2 = n => String(n).padStart(2, '0'), f = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()), now = new Date();
  const ago = (m, k) => { const d = new Date(now.getFullYear(), now.getMonth() - m, 1), n = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); d.setDate(Math.min(k, n)); return f(d) };
  const back = n => f(new Date(now.getFullYear(), now.getMonth(), now.getDate() - n));
  let r = 11; const R = () => (r = r * 16807 % 2147483647) / 2147483647, pick = a => a[Math.floor(R() * a.length)];
  const SN = [...'김이박최정강조윤장임한오서신권황안송류홍'], GN = ['민수', '영희', '철수', '지훈', '서연', '도윤', '하은', '준호', '수빈', '예진', '동현', '미경', '성호', '은주', '태양', '가람'];
  const S = { customers: {}, loans: {}, payments: {}, notes: {}, sales: {}, deposits: {}, settings: { name: '한빛대부 (연습)', tel: '02-000-0000', bank: '한빛은행 000-000-000000', rate: 20, orate: 0, kinds: '신용대출, 부동산 담보, 자동차 담보', cols: '신용, 아파트, 주택, 자동차' } };
  const no = {}, used = {}, AMT = [1.2e6, 2.4e6, 3e6, 6e6, 1.2e7, 1.8e7, 3e7], T = f(now), t0 = now.getDate();
  for (let i = 0; i < 40; i++) {
    let nm; do nm = pick(SN) + pick(GN); while (used[nm]); used[nm] = 1;
    const cid = 'c' + i, made = back(320 - i * 6) + 'T01:00:00.000Z';
    S.customers[cid] = { id: cid, name: nm, tel: '010-0000-' + (2001 + i), addr: '가상시 연습구 보기로 ' + (i + 1), createdAt: made, updatedAt: made };
    for (let k = 0; k < (i % 6 === 1 ? 2 : 1); k++) {
      const mAgo = 1 + Math.floor(R() * 11), day = i % 8 === 0 ? t0 + 1 : i % 8 === 1 ? t0 + 3 : 1 + Math.floor(R() * 28), st = ago(mAgo, day), P = pick(AMT), rate = pick([20, 20, 18, 15, 12]), col = pick(['신용', '아파트', '주택', '자동차']);
      const pre = st.slice(2, 4) + st.slice(5, 7); no[pre] = (no[pre] || 0) + 1;
      const id = 'l' + i + '_' + k, at = st + 'T02:00:00.000Z', L = S.loans[id] = { id, no: pre + '-' + p2(no[pre]).padStart(3, '0'), customerId: cid, principal: P, rate, orate: 0, method: i % 9 === 4 ? 'annuity' : 'free', term: i % 9 === 4 ? 12 : '', start: st, collateral: col, kind: col === '신용' ? '신용대출' : col === '자동차' ? '자동차 담보' : '부동산 담보', intT: 'pre', createdAt: at, updatedAt: at };
      const late = i % 7 === 3 ? 1 + i % 3 : 0, mi = Math.round(P * rate / 1200), m = rate / 1200, ann = Math.round(P * m / (1 - Math.pow(1 + m, -12))); let bal = P;
      for (let q = 1; q <= mAgo + 1; q++) {
        const [y, mo] = st.split('-').map(Number), last = new Date(y, mo - 1 + q + 1, 0).getDate(), D = new Date(y, mo - 1 + q, Math.min(+st.slice(8), last) - (L.method === 'free' ? 1 : 0)), dt = f(D);
        if (dt >= T || q > mAgo - late) break;
        const it = L.method === 'free' ? mi : Math.round(bal * m), pr = L.method === 'free' ? 0 : ann - it; bal -= pr;
        const pid = 'p' + id + '_' + q, pa = dt + 'T05:00:00.000Z';
        S.payments[pid] = { id: pid, loanId: id, date: dt, int: it, prin: pr, amount: it + pr, way: R() < .8 ? '계좌이체' : '현금', memo: '', createdAt: pa, updatedAt: pa, ...(L.method === 'free' ? { mon: 1, owe: 0, adv: true } : {}) };
      }
    }
  }
  const na = new Date(now - 864e5).toISOString();
  S.notes.n1 = { id: 'n1', customerId: 'c3', text: '통화함. 이번 주 안에 입금하기로 함', next: back(-2), promise: 100000, ch: '전화', at: na, createdAt: na, updatedAt: na };
  const ap = Object.values(S.loans).filter(L => L.collateral === '아파트'), fw = n => back(-n);
  ap.slice(0, 3).forEach((L, i) => { L.appr = 3e8; L.senior = [18e7, 25e7, 29e7][i]; });
  if (ap[0]) ap[0].evs = [{ id: 'e1', k: '임대차 만기', d: fw(20), m: '보증금 5천만원' }, { id: 'e2', k: '보험 만기', d: fw(90), m: '' }];
  S.customers.c10.lang = 'en';
  [['임대료', 700000, 5], ['인건비', 2000000, 10], ['광고비', 300000, 12]].forEach(([cat, amount, d], i) => { for (let m = 0; m < 3; m++) { const date = ago(m, d); if (date > T) continue; const at = date + 'T03:00:00.000Z', id = 'x' + i + m; S.notes[id] = { id, kind: 'exp', customerId: '', cat, amount, date, memo: '', text: '[지출] ' + cat, at, createdAt: at, updatedAt: at } } });
  const L8 = S.loans.l8_0, mi8 = Math.round(L8.principal * L8.rate / 1200);
  S.deposits.d1 = { id: 'd1', name: S.customers.c8.name, amount: mi8, date: T, time: '09:12', createdAt: na, updatedAt: na };
  return S;
};
