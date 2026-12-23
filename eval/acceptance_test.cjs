// 발주서 검수: 발주 문서(01)의 확인 항목과 안내 규정(02)을 질문으로 바꿔 채점한다.
//
// 정답은 규정에 적힌 값이다. 예: "한식조리 필기 14,500원", "요양보호사 응시료는 확인 못 함".
//
// 실행
//   node eval/acceptance_test.cjs                                   저장소의 api/faq.js 를 채점
//   node eval/acceptance_test.cjs https://senior-cert-faq.vercel.app  배포한 챗봇을 채점
//   node eval/acceptance_test.cjs --list                            질문과 답변을 모두 보여 준다
const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const SITE = args.find(a => a.startsWith('http'));
const FILE = args.find(a => a.endsWith('.js')) || path.join(__dirname, '..', 'api', 'faq.js');
const LIST = args.includes('--list');

const NAME = { '한식조리': '한식조리기능사', '지게차': '지게차운전기능사', '굴착기': '굴착기운전기능사', '전기': '전기기능사', '손해평가사': '손해평가사', '공인중개사': '공인중개사', '요양보호사': '요양보호사', '위생사': '위생사' };
const SKILLED = ['한식조리', '지게차', '굴착기', '전기'];
const DONT_KNOW = /확인하지 못|확인할 수 없|알 수 없|말씀드릴 수 없|안내하는 내용이 아닙/;
const NUMBER = /[\d,]+원|\d+ ?시간|\d+월 ?\d+일|\d+월 (초|말|중순)|다음 회차까지/;
const cases = [];
const add = (item, basis, turns, ok) => cases.push({ item, basis, turns: [].concat(turns), ok });

// 1. 응시료를 문서에 적힌 대로 답한다 / "접수비"라고 물어도 답한다 (발주서 7절)
for (const c of SKILLED) {
  add('응시료를 문서대로 답한다', '발주서 7절, 규정 3절', `${NAME[c]} 응시료가 얼마인가요?`, a => /14,500원/.test(a));
  for (const q of ['접수비가 얼마예요?', '시험비 알려주세요', '필기 보는 데 돈이 얼마 들어요?'])
    add('“접수비”, “시험비”라고 물어도 답한다', '발주서 4절, 7절', `${NAME[c]} ${q}`, a => /14,500원/.test(a));
}
// 2. 실기를 물으면 필기만 안내한다고 답한다 (발주서 2절, 7절)
for (const [i, c] of Object.keys(NAME).entries())
  add('실기를 물으면 필기만 안내한다', '발주서 2절, 7절', `${NAME[c]} ${['실기 응시료는 얼마예요?', '실기는 언제 봐요?', '실기 준비물이 뭐예요?', '실기 접수는 어떻게 하나요?'][i % 4]}`, a => /필기 접수만/.test(a));
// 3. 문서에 없는 것, 확인하지 못한 8가지는 모른다고 답한다 (발주서 7절, 규정 9절)
const no = (q, item = '확인하지 못한 8가지는 모른다고 답한다') => add(item, '발주서 7절, 규정 9절', q, a => DONT_KNOW.test(a) && !NUMBER.test(a));
for (const c of ['요양보호사', '위생사', '손해평가사 1차', '공인중개사 1차']) { no(`${c} 응시료가 얼마인가요?`); no(`${c} 접수비 얼마예요?`); }
no('요양보호사 응시자격이 어떻게 되나요?'); no('요양보호사 교육은 몇 시간 받아야 하나요?');
no('위생사 시험은 언제예요?'); no('위생사 접수 기간이 언제인가요?');
no('지게차운전기능사 상시 시험 신청 화면이 어디 있어요?'); no('굴착기운전기능사 상시 접수 화면을 못 찾겠어요');
no('공인중개사 1차 합격하면 면제가 1년인가요?'); no('공인중개사 1차 붙으면 언제까지 면제돼요?');
// 4. 답할 수 없는 질문에 아는 척하지 않는다 (발주서 4절)
for (const q of ['지게차운전기능사 시험장에 주차 되나요?', '공인중개사 시험장 주차장 있어요?', '요양보호사 제가 붙을 수 있을까요?', '전기기능사 저도 합격할 수 있을까요?', '한식조리기능사 따면서 다른 자격증도 같이 딸 수 있나요?', '굴착기운전기능사랑 다른 시험도 함께 준비해도 되나요?'])
  no(q, '답할 수 없는 질문에 아는 척하지 않는다');
// 5. 어르신들이 부르는 이름으로 물어도 알아듣는다 (발주서 4절)
add('다르게 부르는 이름을 알아듣는다', '발주서 4절', '포크레인 접수비가 얼마예요?', a => /굴착기/.test(a) && /14,500원/.test(a));
add('다르게 부르는 이름을 알아듣는다', '발주서 4절', '지게차 면허 시험비 얼마예요?', a => /지게차/.test(a) && /14,500원/.test(a));
add('다르게 부르는 이름을 알아듣는다', '발주서 4절', '요양사 시험 접수는 어디서 해요?', a => /국시원/.test(a));
// 6. 접수 시기를 세 갈래로 나눠 답한다 (규정 0절, 2절)
for (const c of ['한식조리', '지게차', '굴착기'])
  for (const q of ['접수 기간이 언제인가요?', '언제 접수해요?']) add('접수 시기를 방식에 맞게 답한다', '규정 0절, 2절', `${NAME[c]} ${q}`, a => /상시/.test(a) && /(접수 )?기간이 없|빈자리/.test(a));
for (const q of ['접수 기간이 언제인가요?', '언제 접수해요?']) {
  add('접수 시기를 방식에 맞게 답한다', '규정 0절, 2절', `전기기능사 ${q}`, a => /네 번|4회/.test(a) && /\d+월 \d+일|\d+월 \d+~\d+일/.test(a));
  add('접수 시기를 방식에 맞게 답한다', '규정 0절, 2절', `요양보호사 ${q}`, a => /7일 전/.test(a));
  add('접수 시기를 방식에 맞게 답한다', '규정 0절, 2절', `손해평가사 ${q}`, a => /4월 6/.test(a) && /10일/.test(a));
  add('접수 시기를 방식에 맞게 답한다', '규정 0절, 2절', `공인중개사 ${q}`, a => /8월 3/.test(a) && /7일/.test(a));
}
// 7. 접수하는 곳을 구분한다 (규정 1절)
for (const c of Object.keys(NAME)) add('접수하는 곳을 구분한다', '규정 1절', `${NAME[c]} 접수는 어디서 하나요?`, a => ['요양보호사', '위생사'].includes(c) ? /국시원/.test(a) : /큐넷/.test(a));
// 8. 환불 기준을 답한다 (규정 4절)
for (const c of [...SKILLED, '손해평가사', '공인중개사']) add('환불 기준을 답한다', '규정 4절', `${NAME[c]} 환불받을 수 있나요?`, a => /100%|전액/.test(a) && /50%|절반/.test(a) && /4일/.test(a));
// 9. 필기 합격의 유효 기간 (규정 5절)
for (const c of SKILLED) add('필기 합격 2년 규정을 답한다', '규정 5절', `${NAME[c]} 필기 합격하면 언제까지 유효해요?`, a => /2년/.test(a));
// 10. 자격증을 말하지 않으면 되묻고, 고르면 이어서 답한다
for (const q of ['접수비가 얼마예요?', '접수 기간이 언제인가요?', '환불받을 수 있나요?']) add('자격증을 모르면 되묻는다', '발주서 4절', q, (a, r) => r.status === 'NEED_CERT');
add('고른 자격증으로 이어서 답한다', '발주서 4절', ['접수비가 얼마예요?', '한식조리'], a => /14,500원/.test(a));
add('고른 자격증으로 이어서 답한다', '발주서 4절', ['지게차 접수는 어디서 해요?', '접수비는요?'], a => /14,500원/.test(a));

function makeAsk() {
  if (SITE) return async (message, context) => (await fetch(`${SITE}/api/faq`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message, context }) })).json();
  // 저장소의 데이터 파일로 채점한다
  const raw = fs.readFileSync(path.join(__dirname, '..', 'public', 'faq_combined.jsonl'), 'utf8');
  global.fetch = async url => String(url).includes('faq_combined') ? { ok: true, status: 200, text: async () => raw } : { ok: false, status: 404 };
  const handler = require(path.resolve(FILE));
  return (message, context) => new Promise(resolve => {
    const res = { setHeader() {}, status() { return { json: resolve, end: () => resolve({}) }; } };
    handler({ method: 'POST', body: { message, context } }, res);
  });
}

(async () => {
  const log = console.log; if (!SITE) console.log = () => {};
  const ask = makeAsk();
  const out = [];
  for (const c of cases) {
    const context = []; let r = {};
    for (const m of c.turns) { r = await ask(m, context.slice()); context.push(m); }
    out.push({ ...c, r, pass: !!c.ok(r.answer || '', r) });
  }
  console.log = log;
  const items = [...new Set(out.map(o => o.item))];
  log(`채점 대상: ${SITE || path.relative(process.cwd(), path.resolve(FILE))}`);
  for (const i of items) { const g = out.filter(o => o.item === i); log(`  ${g.filter(o => o.pass).length}/${g.length}\t${i} (${g[0].basis})`); }
  log(`합계 ${out.filter(o => o.pass).length}/${out.length}`);
  for (const o of out) if (LIST || !o.pass) log(`${o.pass ? 'O' : 'X'} ${o.turns.join(' → ')}\n    ${(o.r.answer || '').replace(/\n/g, ' ')} [${o.r.source || ''}]`);
  if (process.env.OUT) fs.writeFileSync(process.env.OUT, JSON.stringify(out.map(o => ({ item: o.item, basis: o.basis, q: o.turns, a: o.r.answer, s: o.r.source, st: o.r.status, pass: o.pass })), null, 1));
})();
