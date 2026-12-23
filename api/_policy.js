// 안내 규정을 챗봇이 읽을 수 있게 옮긴 파일
//  원본: 02_안내규정.md (자격증 8종 안내 규정), 01_사업현황_발주서.md (발주 문서)
//  - 규정에 있는 내용은 상담 기록보다 먼저 쓴다.
//  - 규정 9절에 "확인하지 못한 것"으로 적힌 내용은 상담 기록에 답이 있어도 답하지 않는다.
//  - 규정이 바뀌면 이 파일의 날짜와 문장만 고친다.
// 파일 이름이 _ 로 시작하므로 Vercel에서 API 경로로 노출되지 않는다.

const NAME = {
  '한식조리': '한식조리기능사', '지게차': '지게차운전기능사', '굴착기': '굴착기운전기능사', '전기': '전기기능사',
  '손해평가사': '손해평가사', '공인중개사': '공인중개사', '요양보호사': '요양보호사', '위생사': '위생사'
};
const SITE = {
  '한식조리': '큐넷', '지게차': '큐넷', '굴착기': '큐넷', '전기': '큐넷',
  '손해평가사': '큐넷 손해평가사 전용 사이트', '공인중개사': '큐넷 공인중개사 전용 사이트',
  '요양보호사': '국시원 상시시험 홈페이지', '위생사': '국시원 대표 홈페이지'
};
const SKILLED = ['한식조리', '지게차', '굴착기', '전기'];     // 기능사 4종
const ALWAYS = ['한식조리', '지게차', '굴착기'];              // 상시 시험
const QNET = [...SKILLED, '손해평가사', '공인중개사'];        // 큐넷에서 접수하는 6종

// 2절. 2026년 시험 일정 [이름, 접수 시작, 접수 끝, 시험, 발표]
const ROUNDS = {
  '전기': [
    ['제1회', '2026-01-06', '2026-01-09', '1월 20~24일', '1월 30일'],
    ['제2회', '2026-03-16', '2026-03-20', '4월 4~9일', '4월 22일'],
    ['제3회', '2026-06-08', '2026-06-11', '6월 27일~7월 2일', '7월 15일'],
    ['제4회', '2026-08-24', '2026-08-27', '9월 16~21일', '10월 7일']
  ],
  '손해평가사': [['제12회 1차', '2026-04-06', '2026-04-10', '5월 9일', '6월 10일']],
  '공인중개사': [['제37회 1차', '2026-08-03', '2026-08-07', '10월 31일', '12월 2일']]
};
const EXTRA = { '전기': '제4회는 9월 10~11일이었습니다', '손해평가사': '2026년은 4월 30일~5월 1일이었습니다', '공인중개사': '2026년은 10월 1~2일이었습니다' };

const md = iso => `${Number(iso.slice(5, 7))}월 ${Number(iso.slice(8, 10))}일`;
const span = (a, b) => a.slice(5, 7) === b.slice(5, 7) ? `${Number(a.slice(5, 7))}월 ${Number(a.slice(8, 10))}~${Number(b.slice(8, 10))}일` : `${md(a)}~${md(b)}`;
// 받침에 맞는 조사: josa('응시료', '은', '는') → '는'
const josa = (word, withFinal, withoutFinal) => (word.charCodeAt(word.length - 1) - 0xAC00) % 28 ? withFinal : withoutFinal;
const todayKST = () => new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);

function periodAnswer(cert, today) {
  const n = NAME[cert];
  if (ALWAYS.includes(cert)) return `${n}는 상시 시험이라 정해진 접수 기간이 없습니다. 빈자리가 있는 날짜를 골라 접수하시면 됩니다.`;
  if (cert === '요양보호사') return '요양보호사는 상시로 접수합니다. 시험일 7일 전까지 신청하셔야 하고, 시험일은 센터마다 다르니 국시원 상시시험 홈페이지에서 확인해 주세요.';
  const list = ROUNDS[cert];
  if (!list) return null;
  const often = cert === '전기' ? '1년에 네 번, 정해진 기간에만' : '1년에 한 번';
  const open = list.find(r => r[1] <= today && today <= r[2]);
  if (open) return `지금 ${n} ${open[0]} 필기 접수 중입니다. 접수 기간은 ${span(open[1], open[2])}, 시험은 ${open[3]}입니다.`;
  const next = list.find(r => today < r[1]);
  if (next) return `가장 가까운 ${n} ${next[0]} 접수 기간은 ${span(next[1], next[2])}이고, 시험은 ${next[3]}입니다. ${often} 접수합니다.`;
  const last = list[list.length - 1];
  return `2026년 ${n} 접수는 끝났습니다. 마지막 ${last[0]} 접수 기간은 ${span(last[1], last[2])}이었습니다. ${often} 접수하니, 다음 일정은 ${SITE[cert]}에서 확인해 주세요.`;
}

function examAnswer(cert) {
  const n = NAME[cert];
  if (ALWAYS.includes(cert)) return `${n}는 상시 시험이라 날짜가 정해져 있지 않습니다. 빈자리가 있는 날짜와 시간을 골라 접수하시면 됩니다.`;
  if (cert === '요양보호사') return '요양보호사는 상시로 시험을 봅니다. 시험일은 센터마다 다르니 국시원 상시시험 홈페이지에서 확인해 주세요.';
  const list = ROUNDS[cert];
  if (!list) return null;
  if (cert === '전기') return `2026년 전기기능사 필기시험은 ${list.map(r => `${r[0]} ${r[3]}`).join(', ')}입니다. 다음 해 일정은 큐넷에서 확인해 주세요.`;
  return `${n} ${list[0][0]} 시험일은 2026년 ${list[0][3]}입니다. 1년에 한 번 치르니, 다음 일정은 ${SITE[cert]}에서 확인해 주세요.`;
}

function resultAnswer(cert, today) {
  const n = NAME[cert];
  if (ALWAYS.includes(cert)) return `${n} 필기는 컴퓨터로 보는 상시 시험이라, 시험이 끝나면 그 자리에서 합격 여부를 확인하실 수 있습니다.`;
  if (cert === '요양보호사') return '요양보호사 합격 발표는 시험 다음 날 오전 10시 이후입니다. 주말과 공휴일은 제외됩니다.';
  const list = ROUNDS[cert];
  if (!list) return null;
  if (cert === '전기') return `2026년 전기기능사 필기 합격 발표일은 ${list.map(r => `${r[0]} ${r[4]}`).join(', ')}입니다. 발표 시간은 오전 9시입니다.`;
  return `${n} ${list[0][0]} 합격 발표일은 2026년 ${list[0][4]}입니다. 발표 시간은 오전 9시입니다.`;
}

// 규정에 있는 내용: 주제 → (자격증, 질문, 오늘 날짜) → { answer, basis } 또는 null
const FACTS = {
  '응시료': (c) => SKILLED.includes(c) && { answer: `${NAME[c]} 필기 응시료는 14,500원입니다.`, basis: '3절' },
  '접수 기간': (c, q, t) => { const a = periodAnswer(c, t); return a && { answer: a, basis: '2절' }; },
  '시험 일정': (c) => { const a = examAnswer(c); return a && { answer: a, basis: '2절' }; },
  '합격 발표': (c, q, t) => { const a = resultAnswer(c, t); return a && { answer: a, basis: '2절' }; },
  '추가 접수': (c) => EXTRA[c] ? { answer: `빈자리가 있으면 추가 접수 기간이 따로 열립니다. ${EXTRA[c]}. 다음 일정은 ${SITE[c]}에서 확인해 주세요.`, basis: '2절' }
    : ALWAYS.includes(c) && { answer: `${NAME[c]}는 상시 시험이라 빈자리가 있으면 언제든 접수하실 수 있습니다.`, basis: '2절' },
  '정원 마감': (c) => QNET.includes(c) && { answer: `자리는 선착순이라, 먼저 찬 시험장과 시간은 고를 수 없습니다. 다른 시험장이나 날짜를 골라 주세요.${EXTRA[c] ? ' 빈자리가 있으면 추가 접수 기간이 따로 열립니다.' : ''}`, basis: '2절, 6절' },
  '컴퓨터 시험': (c) => ALWAYS.includes(c) && { answer: `네, ${NAME[c]} 필기는 컴퓨터로 봅니다. 하루에 1부부터 5부까지 나눠 치릅니다.`, basis: '2절' },
  '접수 시작 시각': (c) => SKILLED.includes(c) ? { answer: `${NAME[c]}는 접수 첫날 오전 10시부터 마지막 날 오후 6시까지 접수합니다. 자리는 선착순입니다.`, basis: '1절, 8절' }
    : ['손해평가사', '공인중개사'].includes(c) ? { answer: `${NAME[c]}는 접수 첫날 오전 9시부터 마지막 날 오후 6시까지 접수합니다. 자리는 선착순입니다.`, basis: '1절, 8절' } : null,
  '주말 접수': (c) => QNET.includes(c) && { answer: '주말, 공휴일, 3월 18일에는 접수할 수 없습니다.', basis: '8절' },
  '방문 접수': (c) => QNET.includes(c) && { answer: '방문 접수는 없습니다. 큐넷 홈페이지나 모바일 앱에서만 접수합니다.', basis: '6절' },
  '접수 방법': (c) => {
    if (c === '요양보호사') return { answer: '요양보호사는 국시원 상시시험 홈페이지에서 접수합니다. 시험일 7일 전까지 신청하셔야 합니다.', basis: '1절, 2절' };
    if (c === '위생사') return { answer: '위생사는 국시원 대표 홈페이지에서 접수합니다.', basis: '1절' };
    return { answer: `${NAME[c]}는 ${SITE[c]}에서 온라인으로 접수합니다. 먼저 회원가입과 사진 등록을 하고, 시험과 종목 선택, 시험장 선택, 결제 순서로 진행합니다. 방문 접수는 없습니다.`, basis: '1절, 6절' };
  },
  '사진': (c) => QNET.includes(c) && { answer: '6개월 안에 찍은 3.5x4.5cm 컬러 사진이 필요합니다. 상반신 정면에 모자를 쓰지 않고 배경이 없어야 합니다. 규격에 맞지 않으면 접수가 거부될 수 있습니다.', basis: '6절' },
  '결제': (c) => QNET.includes(c) && { answer: '신용카드, 계좌이체, 가상계좌로 결제하실 수 있습니다. 접수 마감일 오후 6시까지 결제하셔야 하고, 가상계좌는 정해진 시간까지 입금하지 않으면 접수가 자동으로 취소됩니다.', basis: '4절, 6절' },
  '환불 입금': (c) => QNET.includes(c) && { answer: '접수를 취소한 뒤 입금까지 최대 7일이 걸립니다. 입금자 이름은 토스페이먼츠이고 따로 알려 드리지 않으니 통장을 확인해 주세요.', basis: '4절' },
  '사후 환불': (c) => QNET.includes(c) && { answer: '접수 기간이 지났어도 가족의 사망, 본인의 입원이나 전염병 격리, 군인의 휴가 금지, 날씨로 교통이 끊긴 경우에는 전액 환불됩니다. 큐넷 마이페이지에서 서류를 첨부해 신청해 주세요.', basis: '4절' },
  '환불': (c) => QNET.includes(c) && { answer: '접수 기간 안에 취소하면 100%, 그 뒤 시험 5일 전까지는 50%를 돌려받습니다. 시험 4일 전부터는 환불되지 않습니다. 기준일은 해당 회차의 시험이 시작되는 날입니다.', basis: '4절' },
  '필기 면제': (c) => SKILLED.includes(c) && { answer: '기능사는 필기에 합격하면 2년 동안 필기를 다시 보지 않습니다. 2년이 지나면 필기부터 다시 보셔야 합니다.', basis: '5절' },
  '시험 시간': (c) => SKILLED.includes(c) && { answer: `${NAME[c]} 필기시험은 60분입니다.`, basis: '7절' },
  '반입 금지': () => ({ answer: '휴대폰, 스마트워치, 태블릿, 전자사전과 통신 기능이 있는 시계는 가지고 들어갈 수 없습니다. 소지품을 정리한 뒤에도 갖고 있으면 시험이 무효가 됩니다.', basis: '7절' }),
  '준비물': (c) => c === '요양보호사' ? { answer: '요양보호사 시험에는 신분증과 응시표를 가져가셔야 합니다.', basis: '2절' }
    : QNET.includes(c) && { answer: '수험표, 신분증, 검은색 사인펜을 가져가세요. 휴대폰과 스마트워치는 시험실에 가지고 들어갈 수 없습니다.', basis: '7절' },
  '수험표': (c) => c === '요양보호사' ? { answer: '요양보호사 응시표는 수수료를 결제한 뒤부터 시험일까지 출력하실 수 있습니다.', basis: '2절' }
    : QNET.includes(c) && { answer: '수험표는 접수한 날부터 시험일까지 큐넷에서 출력하실 수 있습니다. 그 밖의 기간에는 조회되지 않습니다.', basis: '8절' },
  '시험장': (c) => QNET.includes(c) && { answer: '사는 지역과 상관없이 원하는 시험장을 고르실 수 있습니다. 접수할 때 지역, 시험장, 날짜와 시간을 선택하며, 자리는 선착순입니다.', basis: '6절' }
};

// 9절. 확인하지 못한 것: 상담 기록에 숫자가 있어도 답하지 않는다
const UNCONFIRMED = [
  { topic: '응시료', certs: ['요양보호사', '위생사', '손해평가사', '공인중개사'], what: c => `${NAME[c]} 응시료` },
  { topic: '응시자격', certs: ['요양보호사'], what: () => '요양보호사 응시자격과 교육 시간' },
  { topic: '접수 기간', certs: ['위생사'], what: () => '위생사 시험 일정' },
  { topic: '시험 일정', certs: ['위생사'], what: () => '위생사 시험 일정' },
  { topic: '합격 발표', certs: ['위생사'], what: () => '위생사 시험 일정' },
  { topic: '접수 시작 시각', certs: ['위생사'], what: () => '위생사 시험 일정' },
  { topic: '필기 면제', certs: ['공인중개사'], what: () => '공인중개사 1차 합격의 면제 기간' },
  { topic: '상시 접수 위치', certs: ALWAYS, what: c => `${NAME[c]} 상시 시험을 신청하는 화면의 위치` }
];
function unconfirmed(cert, topic) {
  const u = UNCONFIRMED.find(x => x.topic === topic && x.certs.includes(cert));
  if (!u) return null;
  const what = u.what(cert);
  return { answer: `${what}${josa(what, '은', '는')} 저희 안내 규정에서 아직 확인하지 못한 내용이라 알려 드릴 수 없습니다. ${SITE[cert]}에서 확인해 주세요.`, basis: '9절' };
}

// 발주서 2절과 4절: 답하지 않기로 한 질문
const OUT_OF_SCOPE = {
  '실기': '저희는 필기 접수만 도와드립니다. 실기는 큐넷에서 확인해 주세요.',
  '시험장 주차': '시험장마다 달라서 저희가 알 수 없습니다. 접수할 때 고른 시험장에 직접 확인해 주세요.',
  '합격 가능성': '합격할 수 있을지는 저희가 말씀드릴 수 없습니다. 합격 기준이나 시험 과목은 안내해 드릴 수 있습니다.',
  '2차': '저희는 필기(1차) 접수만 도와드립니다. 2차는 큐넷 전용 사이트에서 확인해 주세요.',
  '다른 자격증': '다른 자격증을 함께 준비하는 일은 저희가 안내하는 내용이 아닙니다. 접수하려는 자격증을 하나 골라 물어봐 주세요.'
};

module.exports = { NAME, SITE, FACTS, OUT_OF_SCOPE, unconfirmed, todayKST, josa };
