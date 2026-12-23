// Stage 8: 발주서의 확인 항목을 기준으로 답변 순서를 다시 정한 버전
//
// 답변 순서
//  1) 답하지 않기로 한 질문(실기, 시험장 주차, 합격 가능성)은 범위를 알린다.      (발주서 2절, 4절)
//  2) 안내 규정에 있는 내용은 규정대로 답한다.                                    (_policy.js)
//  3) 규정에 "확인하지 못한 것"으로 적힌 내용은 모른다고 답한다. 상담 기록에 숫자가 있어도 쓰지 않는다.
//  4) 규정에 없는 주제는 상담 기록에서 같은 자격증, 같은 주제의 답을 찾는다.
//  5) 그래도 없으면 모른다고 답하고, 물을 수 있는 주제를 알려 준다.
//  * 운영자가 관리 화면에서 고친 답이 있으면 2~4보다 먼저 쓴다.                    (_store.js)
//
// Stage 7 대비 바뀐 점
//  - 조사(은/는/이/가…)를 떼고 비교한다. "응시자격이"와 "응시자격"을 같은 말로 본다.
//  - 질문의 주제를 먼저 정하고 그 주제의 답만 고른다. 응시료를 물었는데 시험장으로 답하던 문제를 고쳤다.
//  - 전화 상담은 녹취 한 건이 아니라 문답 하나하나를 검색 단위로 쓴다.
//  - 앞에서 말한 자격증을 기억해 "응시료는요?"처럼 이어서 물어도 답한다.

const POLICY = require('./_policy.js');
const STORE = require('./_store.js'); // 운영자가 고친 답변, 받은 질문
// 교육용 데이터(4,705건)에 없는 항목을 공식 안내로 보강한 문서
const OFFICIAL_SUPPLEMENT = require('./_official_supplement.js');

const DATA_URL = 'https://senior-cert-faq.vercel.app/faq_combined.jsonl';

// ── 1. 자격증 찾기 ─────────────────────────────────────────

const CERT_ALIASES = {
  '공인중개사': ['공인중개사', '중개사', '공개사', '부동산중개', '부동산 시험'],
  '요양보호사': ['요양보호사', '요보사', '요양사'],
  '굴착기': ['굴착기운전기능사', '굴착기', '굴삭기', '포크레인', '포클레인', '포크래인'],
  '전기': ['전기기능사', '전기기사', '전기산업기사', '전기'],
  '위생사': ['위생사'],
  '지게차': ['지게차운전기능사', '지게차면허', '지게차 면허', '지게차'],
  '한식조리': ['한식조리기능사', '한식조리', '한조기', '조리기능사', '한식', '조리사'],
  '손해평가사': ['손해평가사', '손평사']
};
const ALIAS_LIST = Object.entries(CERT_ALIASES)
  .flatMap(([cert, names]) => names.map(name => [name, cert]))
  .sort((a, b) => b[0].length - a[0].length);
const CERT_CHOICES = ['굴착기', '한식조리', '지게차', '전기기능사', '공인중개사', '손해평가사', '요양보호사', '위생사'].join(' · ');

// 긴 이름부터 찾아 지워 가며, 질문에 나온 자격증을 순서대로 모은다
function detectCerts(text) {
  let rest = String(text || '');
  const found = [];
  for (const [name, cert] of ALIAS_LIST) {
    const at = rest.indexOf(name);
    if (at < 0) continue;
    if (!found.some(f => f[1] === cert)) found.push([at, cert]);
    rest = rest.split(name).join(' '.repeat(name.length));
  }
  return found.sort((a, b) => a[0] - b[0]).map(f => f[1]);
}
const detectCert = text => detectCerts(text)[0] || null;

// 자격증 이름을 뺀 나머지 질문
function withoutCert(text) {
  let rest = String(text || '');
  for (const [name] of ALIAS_LIST) rest = rest.split(name).join(' ');
  return rest;
}

// ── 2. 주제 찾기 ──────────────────────────────────────────
// 위에서부터 차례로 보고 처음 맞는 주제를 고른다. 순서가 곧 우선순위다.

const APPLY = '접수|신청|원서|등록';
const TOPICS = [
  ['실기', /실기|실습|작업형/],
  ['접수처 구분', /(국시원|큐넷).*(뭐|무엇|다르|다른|달라|차이)/],
  ['시험장 주차', /주차/],
  ['합격 가능성', /(제가|나도|저도|내가|저 같은|나 같은).*(붙|합격|딸 수|할 수 있)|(붙|합격|딸)[을할]? ?수 ?있을까|떨어질까|합격할까|붙을까/],
  ['소형 면허', /3톤|소형|미니/],
  ['종목 간 면제', /(비슷한|다른|자격증|면허).*(있으면|있는데|있어도|가지고).*(면제|안 봐도)/],
  ['다른 자격증', /다른 (자격증|시험|종목)|(여러|두|세|2|3) ?(개|가지|종목).*(같이|함께|동시|한꺼번|한번)|(같이|함께|동시에) (딸|따|준비)/],
  ['재응시', /(떨어지면|떨어졌|불합격).*(돈|응시료|접수비|시험비|내야|또 내|다시)|재응시|재시험/],
  ['사후 환불', /(사망|상을 당|장례|돌아가|입원|병원|아파|아프|다쳐|다쳤|코로나|확진|격리|전염병|군인|군대|휴가|태풍|폭설|폭우).*(환불|돈|취소|돌려)|(환불|돈|취소|돌려).*(사망|장례|돌아가|입원|병원|아파|다쳐|다쳤|코로나|확진|격리|전염병|군인|군대|태풍|폭설|폭우)/],
  ['환불 입금', /토스|입금자|(환불|돈|취소).*(언제 (들어|입금|돌려|받|나와|나오)|며칠 (걸|안|만|뒤|후|있)|얼마나 걸|얼마 만에|입금|안 들어|통장)/],
  ['환불', /환불|취소|돌려 ?(받|주|줘)|무르|(당일|시험 ?날).*(못|안) ?(가|오|보)|결시/],
  ['수험표', /수험표|응시표|시험표|입장권|입장표|티켓|폰으로 보여/],
  ['신분증', /신분증|주민등록|민증|여권|면허증|건강보험증|의료보험증|학생증|청소년증|복지카드|증명서|본인 ?확인/],
  ['사진', /사진/],
  ['시계', /시계/],
  ['반입 금지', /휴대폰|핸드폰|스마트폰|전화기|스마트 ?워치|애플 ?워치|갤럭시|태블릿|전자사전|이어폰|반입/],
  ['계산기', /계산기/],
  ['준비물', /준비물|챙기|챙겨|챙길|가져가|가져와|가지고 가|들고 가|지참|필기구|볼펜|싸인펜|사인펜|연필|연습지|수정 ?테이프|지우개/],
  ['자격증 발급', /재발급|발급|갱신|자격증.*(언제 (나|받)|나와|나오|수령|유효|기한|평생|아직|쓸 수)|잃어버린 자격증|합격 ?(후|하고 나|한 다음|하면).*(뭘|뭐|무엇|어떻게|절차)/],
  ['합격 발표', /발표|결과|합격(했는지|자 ?확인|한 ?걸|한 줄|여부|인지)|붙었는지|합격.*언제 알/],
  ['필기 면제', /면제|유효 ?기간|효력|(붙|합격).*(몇 년|2년|언제까지|다시 (안|봐|보)|또 (봐|보))|필기.*(다시|또) ?(봐|보)|(작년|지난).*(합격|붙).*(2차|올해|이번|안 봐|안 보|다시)/],
  ['1차와 2차', /1차.*2차|2차.*1차|같은 날|동차|1차만/],
  ['합격 기준', /몇 ?점|점수|커트라인|과락|합격 ?(기준|점|선|하려)|붙으려면|붙어요|붙는|붙나|떨어지|평균|\d+ ?점|만점|몇 (개|문제) ?(이상|맞)|한 과목.*(못|잘|망)/],
  ['결제', /결제|카드|계좌|무통장|할부|현금|입금/],
  ['응시자격', /응시 ?(자격|조건)|시험 ?자격|자격 ?(요건|조건|제한|취득)|취득|누가 (볼|보|응시)|누구나|아무나|학력|초졸|중졸|고졸|대졸|졸업|전공|학과|나이|연령|몇 살|\d+ ?(살|세)|교육.*(시간|이수|받|들어야|기관)|(?<!수)수료|320|따려면|볼 수 있는 (사람|조건)|경력|독학/],
  ['응시료', /응시료|접수비|시험비|원서비|수수료|비용|금액|가격|요금|얼마(?!나| ?동안)|얼마나 ?(들|내|드|하|해|비싸)|만 ?원|돈|공짜|무료/],
  ['주말 접수', new RegExp(`(주말|토요일|일요일|공휴일|휴일|빨간 ?날).*(${APPLY})|(${APPLY}).*(주말|토요일|일요일|공휴일|휴일|빨간 ?날)`)],
  ['대리 접수', new RegExp(`(대신|대리로?|자녀가|아들이|딸이|자식이|며느리가|사위가|손주가) ?(${APPLY}|해도|해 ?줘|해 ?줄)|(${APPLY}).*(대신|대리)`)],
  ['방문 접수', /방문|찾아가|직접 (가서|가야|가도|가)|창구|전화로|우편|오프라인|구청|주민 ?센터|동사무소|종이로 (접수|신청)/],
  ['접수 시작 시각', new RegExp(`몇 ?시.*(${APPLY})|(${APPLY}).*몇 ?시`)],
  ['시험 시간', /(시험|필기) ?시간|몇 ?분|몇 ?시간|얼마 ?동안 (봐|보|치)|시간은? ?(얼마|몇)/],
  ['입실', /입실|몇 ?시|늦으면|지각/],
  ['상시 접수 위치', /(상시|화면|메뉴|사이트).*(어디 ?(있|서 찾)|안 (보|나)|못 찾)|날짜가 (안|없)/],
  ['시험장', /시험장|고사장|(지역|장소).*(바꾸|바꿀|변경|옮)|(서울|부산|대구|인천|광주|대전|울산|경기|강원|제주).*(접수|시험|변경)|(동네|근처|가까운).*(시험|봐|볼|보)/],
  ['추가 접수', /추가 ?(접수|신청|모집)|빈 ?자리/],
  ['정원 마감', /정원|자리가 (없|다|차|꽉)|꽉 ?(차|찼)|마감되면/],
  ['접수 확인', new RegExp(`(${APPLY}).*(확인|됐는지|되었는지|잘 됐|잘 되었|완료)`)],
  ['접수 기간', new RegExp(`(${APPLY}).*(언제|기간|시기|마감|날짜|일정|며칠|몇 월|아직|까지|(?<!무엇|뭐)부터|가능한|지금|올해|이번|다음|내일|오늘|당장|받아|받나|열려|열리|시작|끝|놓)|(언제|며칠|몇 월|지금|올해|이번|다음 달|내년|내일|오늘|당장|놓).*(${APPLY})|마감|(올해|이번).*(끝|지났|남았|되나|돼)|끝났|내년|다음 해|몇 회차|시험.*(몇 번|몇 회)|상시|수시|정기|아무 ?때나|정해진 날|날짜|1년에|일 ?년에|자주`)],
  ['시험 일정', /일정|시험 ?(날짜|날|일)(이|은|을|도)? ?(언제|몇|알|좀|\?|$)|(시험|필기).*(언제|몇 월|며칠)|(언제|몇 월|며칠).*(시험|봐|보)/],
  ['접수 방법', new RegExp(`${APPLY}|회원 ?가입|인증서|가입|앱|홈페이지|사이트|큐넷|국시원`)],
  ['컴퓨터 시험', /컴퓨터|cbt|씨비티|종이|마킹|마크 ?시트|omr|모니터|마우스|화면으로|인터넷 시험|집에서 (봐|보)/i],
  ['시험 방식', /객관식|주관식|서술형|사지선다|시험 ?방식|어떤 식|어떻게 (봐|보|치|진행)|치러|치르|진행/],
  ['시험 과목', /과목|범위|공부|출제|나오나|나와요|나옵니까|내용|몇 ?문제|문제 ?(수|가 몇|는 몇)|교재|이론|(뭘|뭐|무엇을) 봐야/],
  ['시험장', /시험 ?(장소|보는 (곳|데|학교))|장소|주소|어디서 (봐|보|시험|치)|어디로 (가|배정)|보는 (곳|데)|지역|먼 데/],
  ['명칭', /(이름|명칭|말).*(같|다르|다른|맞|뭐)|(같은|다른) (거|건|시험|말|자격증)|차이|검색/]
];
function detectTopic(text) {
  const t = withoutCert(text).toLowerCase();
  // "포크레인 면허인데 굴착기로 접수하나요?"처럼 같은 자격증을 두 이름으로 말하면 명칭을 묻는 질문이다
  if (/굴착기/.test(text) && /포크레인|포클레인|굴삭기/.test(text)) return '명칭';
  if (/요양보호사/.test(text) && /요양사|요보사/.test(text)) return '명칭';
  for (const [topic, pattern] of TOPICS) if (pattern.test(t)) return topic;
  return null;
}

// 자료에 없는 질문: 주제 낱말이 섞여 있어도 답하지 않는다
const NOT_COVERED = /전화 ?번호|고객 ?센터|연락처|대표 ?번호|월급|연봉|급여|시급|수입|벌이|벌 수|벌어|취업|취직|일자리|구인|채용|전망|창업|개업|지원금|국비|내일배움|식당|맛집|밥집|카페|편의점|숙소|숙박|호텔|모텔|학원(비|은|을|이|도)? ?(추천|어디|좋|유명|다니|얼마|싼|알려|있)|(어느|어떤|무슨|좋은) 학원|인강|강의|동영상|유튜브|문제집|책 ?(추천|이 좋|은 뭐)|교재 ?추천|기출|족보|합격률|경쟁률|난이도|어렵|어려운|어려워|쉬운|쉽|날씨|비가 오|눈이 오|버스|지하철|길 ?찾|엘리베이터|에어컨|화장실|외국|해외|영어로|회식|점심|저녁 먹|주식|축구|노래|몇 ?등|순위|추천/;

// 안내하지 않는 자격증
const OTHER_CERTS = /운전면허 ?시험|자동차 ?면허|바리스타|제과|제빵|미용사|네일|정보처리|컴활|컴퓨터활용|사회복지사|간호조무사|주택관리사|노무사|세무사|회계사|한국사|토익|산업안전기사|소방|용접|도배|타일|타워크레인|기중기|로더|지도사|조경|상담사|행정사|감정평가사|법무사|영양사/;

// ── 3. 상담 기록 검색 ───────────────────────────────────────
// 게시판 문의 1,203건과 전화 문답을 "질문 하나, 답 하나" 단위로 색인한다.

// 상담 기록의 세부 주제를 위의 주제로 묶는다
const GROUPS = [
  ['재응시', /재응시|재시험/], ['환불', /환불/], ['수험표', /수험표/], ['신분증', /신분증/], ['계산기', /계산기/], ['대리 접수', /대리접수/],
  ['자격증 발급', /합격후절차|자격증발급|유효기간재발급/], ['종목 간 면제', /종목간면제/], ['1차와 2차', /동차|1차2차/], ['필기 면제', /면제/],
  ['응시자격', /응시자격|학력요건|교육이수/], ['준비물', /준비물|시험당일구성|필기구/], ['입실', /입실|시험당일절차/], ['사진', /사진/], ['결제', /결제/],
  ['소형 면허', /소형면허/], ['명칭', /명칭|자격증명/], ['시험장', /시험장|시험지역/], ['시험 과목', /시험과목|시험교재/],
  ['합격 기준', /합격기준|과락/], ['시험 방식', /시험방식|CBT/], ['접수 기간', /접수기간|접수시기|접수일정/],
  ['방문 접수', /방문접수/], ['접수 방법', /접수방법|접수_|국시원접수|접수회원가입|접수처/]
];
const groupOf = label => { for (const [g, r] of GROUPS) if (r.test(label || '')) return g; return null; };
// 답변으로 쓰지 않는 문장: 맺음말, 실기 안내, 규정에서 확인하지 못한 금액
const isUsableReply = a => a.length >= 12 && !/다시 문의 주세요|편하게 (준비|문의)|천천히|속상/.test(a) &&
  !(/실기/.test(a) && !/필기/.test(a)) && !/\d원/.test(a);

const ENDINGS = ['인가요', '인가', '나요', '까요', '에요', '예요', '이에요', '해요', '돼요', '되나요', '하나요', '습니까', '입니까', '은', '는', '이', '가', '을', '를', '에', '에서', '으로', '로', '와', '과', '도', '만', '까지', '부터', '의', '요'].sort((a, b) => b.length - a.length);
const FILLER = /여보세요|안녕하세요|저기|그러니까|아니 제 말은|아무튼 그거요|아 참|아이고|그렇군요|그렇구나|하나만 더요|한 가지 더 여쭤볼게요|이게 뭐더라|그런데요|저 근데요|아 그게|어 그게|문의드립니다|여쭤볼게요|궁금해서요|궁금합니다|궁금해요|알려 ?주세요/g;

// 조사를 뗀 낱말과 두세 글자 조각을 함께 센다
function features(text) {
  const f = {};
  const words = (withoutCert(text).toLowerCase().replace(FILLER, ' ').match(/[가-힣a-z0-9]+/g) || [])
    .map(w => { for (const e of ENDINGS) if (w.length > e.length + 1 && w.endsWith(e)) return w.slice(0, -e.length); return w; });
  for (const w of words) {
    if (w.length >= 2) f['w:' + w] = (f['w:' + w] || 0) + 1.5;
    for (let n = 2; n <= 3; n++) for (let i = 0; i + n <= w.length; i++) { const g = w.slice(i, i + n); f[g] = (f[g] || 0) + 1; }
  }
  return f;
}

let QA = [];      // { cert, topic, reply, board, vec, norm }
let IDF = {};
let loaded = false;

function vectorize(f) {
  const vec = {};
  let sum = 0;
  for (const k in f) { const w = (1 + Math.log(f[k])) * (IDF[k] || 0); if (w) { vec[k] = w; sum += w * w; } }
  return { vec, norm: Math.sqrt(sum) };
}

function buildIndex(docs) {
  QA = [];
  for (const d of docs) {
    if ((d.reply || '').trim()) QA.push({ cert: d.cert, topic: groupOf(d.category), q: `${d.title || ''} ${d.body || ''}`, reply: d.reply, board: true });
    for (const e of d.exchanges || []) {
      if (e.staff && e.caller) QA.push({ cert: d.cert, topic: groupOf(e.topic || d.category), q: e.caller, reply: e.staff, board: false });
    }
  }
  QA = QA.filter(x => x.topic && isUsableReply(x.reply));
  const df = {};
  for (const x of QA) { x.f = features(x.q); for (const k in x.f) df[k] = (df[k] || 0) + 1; }
  IDF = {};
  for (const k in df) IDF[k] = Math.log((QA.length + 1) / (df[k] + 1));
  for (const x of QA) { Object.assign(x, vectorize(x.f)); delete x.f; delete x.q; }
}

const MIN_SCORE = 0.45;  // 이보다 낮으면 전화 문답 대신 게시판의 표준 답변을 쓴다
const SAME_SCORE = 0.65; // 주제와 상관없이 "같은 질문"으로 보는 기준

// 같은 주제라도 묻는 내용이 다르면, 그 내용이 들어 있는 답만 고른다
const MUST_HAVE = {
  '컴퓨터 시험': /컴퓨터|화면|모니터|마우스|지필|시험지|마킹|답안지|CBT/, '시험 시간': /\d+ ?분|시험 ?시간|시간(은|이|을)/,
  '환불 입금': /입금|이내|걸리|소요/, '사후 환불': /입원|사망|사유|증빙|질병/, '합격 발표': /발표|결과/, '입실': /입실|도착/,
'방문 접수': /방문|온라인|인터넷|홈페이지/, '접수 확인': /마이페이지|접수 ?내역|확인(하실|하시|할 수)/, '시험장 변경': /변경|바꾸|취소/, '수험표 분실': /신분증|본인|없으|못 |지참|다시/,
  '자격증 발급': /발급/, '유효 기간': /유효|영구/
};
// 상담 기록에서 찾아볼 묶음이 주제 이름과 다른 경우
const LOOK_IN = {
  '환불 입금': '환불', '사후 환불': '환불', '상시 접수 위치': '접수 방법', '시험 시간': '시험 방식', '컴퓨터 시험': '시험 방식', '합격 발표': '합격 기준',
  '시험장 변경': '시험장', '수험표 분실': '수험표', '유효 기간': '자격증 발급', '정원 마감': '접수 기간', '추가 접수': '접수 기간',
  '접수 확인': '접수 방법', '시험 일정': '접수 기간'
};
// 묶음에 답이 없으면 한 번 더 찾아볼 묶음
const NEXT = { '방문 접수': '접수 방법', '준비물': '입실' };

function searchRecords(question, cert, topic) {
  const group = LOOK_IN[topic] || topic, must = MUST_HAVE[topic];
  const q = vectorize(features(question));
  let best = null, board = null;
  for (const x of QA) {
    if ((cert && x.cert !== cert) || (group && x.topic !== group) || (must && !must.test(x.reply))) continue;
    let dot = 0;
    for (const k in q.vec) if (x.vec[k]) dot += q.vec[k] * x.vec[k];
    const score = q.norm && x.norm ? dot / (q.norm * x.norm) : 0;
    if (!best || score > best.score) best = { score, reply: x.reply };
    if (x.board && (!board || score > board.score)) board = { score, reply: x.reply };
  }
  if (!topic) return best && best.score >= SAME_SCORE ? best : null;
  // 게시판 답변은 완전한 문장이라, 점수가 비슷하면 게시판을 먼저 쓴다
  if (board && (!best || best.score < MIN_SCORE || (board.score >= 0.55 && best.score - board.score < 0.25))) return board;
  return best && best.score >= MIN_SCORE ? best : (must && best) || null;
}
// "뭐예요?"에 "네, …"로 시작하는 녹취가 뽑히면 앞의 "네,"를 뗀다
const tidy = (question, answer) => /뭐|뭘|무엇|무슨|어떤|언제|어디|얼마|어떻게|몇|누가/.test(question) ? answer.replace(/^(네|예|아니요|아니오)[,.]? ?/, '') : answer;

// ── 4. 답변 만들기 ─────────────────────────────────────────

const HELP = '응시료, 접수 방법과 기간, 시험장, 시험 과목과 방식, 합격 기준, 준비물, 수험표, 환불';
const reply = (status, answer, source = '', score = 0, topic = null) => ({ status, answer, source, score, topic });
let EDITS = new Map(); // 운영자가 고친 답변 ("전기|응시료" → { answer, updated_at })
const unknown = () => reply('UNKNOWN', `안내 규정과 상담 자료에서 확인할 수 없는 내용입니다. ${HELP}에 대해 물어보실 수 있습니다.`, '없음');

// 규정에 없는 세부 질문은 상담 기록에서 그 내용만 찾는다
function detailTopic(topic, question) {
  if (topic === '수험표' && /없으면|없이|안 가져|못 가져|놓고|잃어|분실|깜빡|꼭|폰으로/.test(question)) return '수험표 분실';
  if (topic === '시험장' && /바꾸|바꿀|변경|옮/.test(question)) return '시험장 변경';
  if (topic === '자격증 발급' && /유효|아직|쓸 수|년 전|갱신|기한|평생/.test(question)) return '유효 기간';
  if (topic === '준비물' && /연습지|테이프|볼펜|연필|지우개/.test(question)) return '준비물';
  return null;
}

// 자격증 하나, 주제 하나에 대한 답
function answerFor(cert, topic, question, today) {
  const label = topic === '반입 금지' ? '시험실 반입 물품' : `${cert} ${topic.startsWith('시험') || topic === '컴퓨터 시험' ? '' : '시험 '}${topic}`;
  if (topic === '접수처 구분') return reply('ANSWERED', '한식조리, 지게차, 굴착기, 전기기능사와 손해평가사, 공인중개사는 큐넷에서 접수합니다. 요양보호사와 위생사는 국시원에서 접수합니다.', '접수하는 곳 (안내 규정 1절)', 1, topic);
  if (topic === '시계') return reply('ANSWERED', '시각만 표시되는 시계는 가져가실 수 있습니다. 스마트워치처럼 통신 기능이 있는 시계는 안 됩니다.', '시험실 반입 물품 (안내 규정 7절)', 1, topic);

  const detail = detailTopic(topic, question);
  const edit = !detail && EDITS.get(`${cert}|${topic}`);
  if (edit) return reply('ANSWERED', edit.answer, `${label} (운영자 수정 ${String(edit.updated_at || '').slice(0, 10)})`, 1, topic);
  const found = detail && searchRecords(question, cert, detail);
  if (found) return reply('ANSWERED', tidy(question, found.reply), `${label} (상담 기록)`, found.score, topic);

  const fact = !(detail && detail !== topic) && POLICY.FACTS[topic] && POLICY.FACTS[topic](cert, question, today);
  if (fact) return reply('ANSWERED', fact.answer, `${label} (안내 규정 ${fact.basis})`, 1, topic);

  const un = POLICY.unconfirmed(cert, topic);
  if (un) return reply('UNKNOWN', un.answer, `${label} (안내 규정 ${un.basis}: 확인하지 못한 내용)`, 0, topic);

  const official = OFFICIAL_SUPPLEMENT.find(d => d.cert === cert && d.category === topic);
  if (official) return reply('ANSWERED', official.reply, `${official.title} (${official.source_note || '공식 안내 보강'})`, 1, topic);

  const r = (!detail && searchRecords(question, cert, topic)) || (NEXT[topic] && searchRecords(question, cert, NEXT[topic])) || searchRecords(question, cert);
  if (r) return reply('ANSWERED', tidy(question, r.reply), `${label} (상담 기록)`, r.score, topic);
  const what = `${POLICY.NAME[cert]} ${detail || topic}`;
  return reply('UNKNOWN', `${what}${POLICY.josa(what, '은', '는')} 안내 규정과 상담 자료에 없는 내용이라 알려 드릴 수 없습니다. ${POLICY.SITE[cert]}에서 확인해 주세요.`, '없음', 0, topic);
}

/**
 * @param {string} message  이번 질문
 * @param {string[]} context 앞에서 사용자가 보낸 말 (오래된 것부터)
 */
function answerQuestion(message, context = [], today = POLICY.todayKST()) {
  const text = String(message || '').replace(/^\[[^\]]*\]\s*/, '').trim();
  const history = (Array.isArray(context) ? context : [context]).filter(x => typeof x === 'string' && x.trim()).slice(-8);
  let certs = detectCerts(text);
  let question = text;
  let topic = detectTopic(text);

  if (!certs.length && !topic) {
    if (/^(안녕|반갑|하이|hello|hi)/i.test(text)) return reply('GREETING', `안녕하세요. 어느 자격증이 궁금하신가요? (${CERT_CHOICES})`);
    if (/^(네|예|아)?[ ,.]*(감사|고마|고맙|수고)/.test(text)) return reply('GREETING', '도움이 되었다면 다행입니다. 다른 궁금한 점도 물어보세요.');
  }
  if (/힘들|속상|포기|우울/.test(text)) return reply('GREETING', '많이 속상하셨겠습니다. 자격증 이름을 말씀해 주시면 다음 접수 일정을 찾아 드리겠습니다.');
  if (NOT_COVERED.test(withoutCert(text))) {
    if (/취업|취직|일자리|학원|강의|인강/.test(text)) return reply('UNKNOWN', '저희는 시험 접수와 일정만 안내합니다. 취업이나 학원 정보는 고용센터에서 확인해 주세요.', '안내 범위 밖');
    return unknown();
  }

  if (!certs.length && OTHER_CERTS.test(text)) return reply('UNKNOWN', `저희가 안내하는 자격증은 8종입니다. (${CERT_CHOICES})`, '안내 범위 밖');

  // 자격증 이름만 말한 경우: 앞에서 자격증 없이 물은 질문과 합친다
  if (certs.length && !topic) {
    const rest = withoutCert(text).replace(/기능사|자격증|시험|이요|이에요|예요|입니다|이고요|요|면허|필기/g, '');
    const nameOnly = !/[가-힣a-zA-Z0-9]{2,}/.test(rest);
    const before = nameOnly && [...history].reverse().find(x => !detectCert(x) && detectTopic(x));
    if (before) { question = `${text} ${before}`; topic = detectTopic(before); }
    else if (nameOnly) return reply('NEED_TOPIC', `${POLICY.NAME[certs[0]]}에 대해 어떤 내용이 궁금하신가요? (${HELP})`, '질문 내용 확인 필요');
  }

  // 손해평가사와 공인중개사는 필기를 1차라고 부른다. 2차 접수는 안내 범위가 아니다.
  if (/2차/.test(text) && !/1차/.test(text) && ['접수 기간', '접수 방법', '시험 일정', '합격 발표', '응시료'].includes(topic)) topic = '2차';
  if (topic && POLICY.OUT_OF_SCOPE[topic]) return reply('OUT_OF_SCOPE', POLICY.OUT_OF_SCOPE[topic], '안내 범위 (발주서)', 0, topic);

  // 자격증을 말하지 않았으면 앞에서 말한 자격증을 이어서 쓴다
  const last = certs.length ? null : [...history].reverse().map(detectCert).find(Boolean);
  if (last) certs = [last];
  if (!topic) {
    // 주제를 알 수 없으면 상담 기록에 거의 같은 질문이 있을 때만 답한다
    const same = searchRecords(question, certs[0] || null);
    if (!same) return unknown();
    if (certs.length) return reply('ANSWERED', tidy(question, same.reply), `${certs[0]} 시험 (상담 기록)`, same.score);
  }

  // 자격증을 끝내 알 수 없으면 되묻는다
  if (!certs.length) {
    if (['반입 금지', '시계', '접수처 구분'].includes(topic)) certs = ['전기']; // 자격증과 상관없이 같은 내용
    else return reply('NEED_CERT', `어느 자격증에 대한 질문인지 알려주세요. (${CERT_CHOICES})`, '종목 확인 필요', 0, topic);
  }

  // "지게차랑 굴착기 응시료"처럼 둘을 함께 물으면 각각 답한다
  const parts = certs.slice(0, 2).map(c => ({ ...answerFor(c, topic, question, today), cert: c }));
  if (parts.length === 1 || parts[0].answer === parts[1].answer) return parts[0];
  return { ...parts[0], answer: parts.map(p => p.answer).join('\n'), source: parts.map(p => p.source).join(' / ') };
}

// ── 5. Vercel 함수 ─────────────────────────────────────────

async function loadFAQ() {
  const response = await fetch(DATA_URL);
  if (!response.ok) throw new Error(`FAQ 로드 실패: ${response.status}`);
  buildIndex((await response.text()).split('\n').filter(line => line.trim()).map(line => JSON.parse(line)));
  loaded = true;
}
let loading = null;

// 관리 화면에 보여 줄 주제 (자격증마다 지금 어떤 답이 나가는지 확인하고 고친다)
const EDITABLE = ['응시료', '접수 기간', '접수 방법', '접수 시작 시각', '추가 접수', '시험 일정', '합격 발표', '시험장', '시험 과목', '시험 방식', '시험 시간', '합격 기준', '응시자격', '준비물', '신분증', '수험표', '사진', '결제', '환불', '환불 입금', '사후 환불', '필기 면제', '자격증 발급', '대리 접수'];

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (!['GET', 'POST'].includes(req.method)) return res.status(405).json({ error: 'Method not allowed' });

  try {
    if (!loaded) {
      loading = loading || loadFAQ();
      try { await loading; } finally { if (!loaded) loading = null; }
    }
    EDITS = await STORE.loadEdits();

    // GET /api/faq?cert=전기 → 그 자격증의 주제별 답변표
    if (req.method === 'GET') {
      const cert = detectCert((req.query || {}).cert);
      if (!cert) return res.status(400).json({ error: 'cert 값이 필요합니다', certs: Object.keys(POLICY.NAME) });
      const today = POLICY.todayKST();
      return res.status(200).json({ cert, name: POLICY.NAME[cert], topics: EDITABLE.map(topic => { const r = answerFor(cert, topic, topic, today); return { topic, status: r.status, answer: r.answer, source: r.source, edited: EDITS.has(`${cert}|${topic}`) }; }) });
    }

    const { message, context } = req.body || {};
    if (!message) return res.status(400).json({ error: 'message 필드가 필요합니다' });
    const result = answerQuestion(message, context);
    await STORE.saveQuestion(message, { cert: detectCert(message), ...result });
    return res.status(200).json(result);
  } catch (error) {
    console.error('Error:', error);
    return res.status(500).json({ error: error.message });
  }
};
module.exports.test = { buildIndex, answerQuestion, answerFor, detectCerts, detectTopic, groupOf, setEdits: m => { EDITS = m; } };
