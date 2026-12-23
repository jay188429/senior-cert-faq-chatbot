-- 챗봇 운영: 운영자가 고친 답변(faq_edits)과 받은 질문(faq_questions)
-- 실행: Supabase 대시보드 > SQL Editor 에 붙여 넣고 Run

-- 1) 운영자 이메일. 이 표는 화면이나 API로 읽을 수 없다.
create table if not exists public.faq_admins (
  email text primary key
);
alter table public.faq_admins enable row level security;

create or replace function public.is_faq_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.faq_admins a where a.email = (auth.jwt() ->> 'email'));
$$;

-- 2) 운영자가 고친 답변: 누구나 읽고, 운영자만 쓴다
create table if not exists public.faq_edits (
  cert text not null,
  topic text not null,
  answer text not null check (char_length(answer) between 5 and 500),
  updated_at timestamptz not null default now(),
  primary key (cert, topic)
);
alter table public.faq_edits enable row level security;
drop policy if exists "faq_edits read" on public.faq_edits;
create policy "faq_edits read" on public.faq_edits for select using (true);
drop policy if exists "faq_edits write" on public.faq_edits;
create policy "faq_edits write" on public.faq_edits for all to authenticated
  using (public.is_faq_admin()) with check (public.is_faq_admin());

-- 3) 받은 질문: 챗봇이 남기고, 운영자만 읽는다
create table if not exists public.faq_questions (
  id bigint generated always as identity primary key,
  asked_at timestamptz not null default now(),
  question text not null check (char_length(question) between 1 and 200),
  cert text check (char_length(cert) <= 20),
  topic text check (char_length(topic) <= 20),
  status text not null check (char_length(status) <= 30)
);
alter table public.faq_questions enable row level security;
drop policy if exists "faq_questions insert" on public.faq_questions;
create policy "faq_questions insert" on public.faq_questions for insert with check (true);
drop policy if exists "faq_questions read" on public.faq_questions;
create policy "faq_questions read" on public.faq_questions for select to authenticated using (public.is_faq_admin());

-- 4) 마지막 줄의 이메일을 관리 화면에서 로그인할 본인 이메일로 바꾼 뒤 실행한다
-- insert into public.faq_admins (email) values ('본인이메일@example.com');
