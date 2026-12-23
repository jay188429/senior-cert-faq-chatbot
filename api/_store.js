// 운영자가 고친 답변과 받은 질문을 Supabase에 저장하고 읽는다.
//  - 표가 없거나 연결이 안 되면 건너뛴다. 챗봇은 안내 규정과 상담 자료만으로도 답한다.
//  - 여기서는 공개 키만 쓴다. 쓰기 권한은 Supabase의 행 단위 보안(RLS)이 막는다.
//    (supabase/migrations/20261223000000_faq_edits_and_questions.sql)
// 파일 이름이 _ 로 시작하므로 Vercel에서 API 경로로 노출되지 않는다.
global.window = global.window || {};
try { require('../supabase-config.js'); } catch (error) { console.error('Supabase 설정을 읽지 못함:', error.message); }
const BASE = process.env.SUPABASE_URL || global.window.SUPABASE_URL;
const KEY = process.env.SUPABASE_ANON_KEY || global.window.SUPABASE_ANON_KEY;
const headers = { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' };

const CACHE_MS = 15 * 1000; // 운영자가 고친 답은 늦어도 15초 뒤에 반영된다
let edits = new Map(), readAt = 0, pausedUntil = 0;

async function call(path, options = {}, limit = 1500) {
  return fetch(`${BASE}/rest/v1/${path}`, { headers, signal: AbortSignal.timeout(limit), ...options });
}

// 운영자가 고친 답변: "전기|응시료" → { answer, updated_at }
async function loadEdits() {
  if (!BASE || Date.now() - readAt < CACHE_MS) return edits;
  readAt = Date.now();
  try {
    const r = await call('faq_edits?select=cert,topic,answer,updated_at');
    if (r.ok) edits = new Map((await r.json()).map(e => [`${e.cert}|${e.topic}`, e]));
  } catch (error) { console.error('수정 답변을 읽지 못함:', error.message); }
  return edits;
}

// 받은 질문을 남긴다. 전화번호와 이메일은 지우고 저장한다.
async function saveQuestion(question, result) {
  if (!BASE || Date.now() < pausedUntil) return;
  const text = String(question).replace(/[\w.+-]+@[\w.-]+/g, '[이메일]').replace(/\d{2,3}[ -]?\d{3,4}[ -]?\d{4}/g, '[전화번호]').slice(0, 200);
  const body = JSON.stringify({ question: text, cert: result.cert || null, topic: result.topic || null, status: result.status });
  try {
    const r = await call('faq_questions', { method: 'POST', headers: { ...headers, Prefer: 'return=minimal' }, body }, 700);
    if (!r.ok) pausedUntil = Date.now() + 10 * 60 * 1000; // 표가 아직 없으면 10분 동안 쉰다
  } catch (error) { console.error('질문을 남기지 못함:', error.message); }
}

module.exports = { loadEdits, saveQuestion };
