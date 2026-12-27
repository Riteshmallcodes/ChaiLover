-- Chai Lover — global leaderboard (Supabase free tier)
-- =====================================================
-- Chalane ka tareeka: Supabase dashboard -> SQL Editor -> ye poora file
-- paste karke Run. Ek hi baar chalana hai; dobara chalane par bhi safe hai.
--
-- Design:
--   * Har browser ki ek anonymous id (UUID) hoti hai, localStorage me.
--     Wahi id us bande ki ek hi row hai — duplicate nahi banta.
--   * Sab log leaderboard padh sakte hain (anon SELECT).
--   * Likhna sirf upsert_chai_score() function se hota hai. Table par
--     direct INSERT/UPDATE/DELETE kisi ko nahi hai, isliye koi dusre ki
--     row badal ya mita nahi sakta — function sirf wahi row chhoota hai
--     jiski id bheji gayi ho, aur id sirf usi browser ko pata hoti hai.
--   * Anti-cheat basic: count 0-15 (site ka daily cap), naam 1-24
--     characters, streak/total ki limits, date aaj se aage nahi.

create table if not exists public.chai_leaderboard (
  id          uuid primary key,
  name        text not null check (char_length(btrim(name)) between 1 and 24),
  count       int  not null default 0 check (count between 0 and 15),
  streak      int  not null default 0 check (streak between 0 and 3650),
  total       int  not null default 0 check (total between 0 and 100000),
  score_date  date not null default current_date,
  updated_at  timestamptz not null default now()
);

-- Aaj ke top scores jaldi milen.
create index if not exists chai_leaderboard_rank_idx
  on public.chai_leaderboard (score_date desc, count desc, streak desc, total desc);

alter table public.chai_leaderboard enable row level security;

-- Sab padh sakte hain. Likhne ki koi policy nahi hai, matlab direct
-- insert/update/delete anon ke liye band hai.
drop policy if exists "chai leaderboard is public to read" on public.chai_leaderboard;
create policy "chai leaderboard is public to read"
  on public.chai_leaderboard
  for select
  to anon, authenticated
  using (true);

grant select on public.chai_leaderboard to anon, authenticated;
revoke insert, update, delete on public.chai_leaderboard from anon, authenticated;

-- Score likhne ka ekmatra rasta. SECURITY DEFINER hai taaki table par
-- direct write diye bina ye function row upsert kar sake.
create or replace function public.upsert_chai_score(
  p_id uuid,
  p_name text,
  p_count int,
  p_streak int,
  p_total int,
  p_date date
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  clean_name text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
begin
  if p_id is null then
    raise exception 'id required';
  end if;
  if char_length(clean_name) < 1 or char_length(clean_name) > 24 then
    raise exception 'name must be 1-24 characters';
  end if;
  if p_count is null or p_count < 0 or p_count > 15 then
    raise exception 'count must be between 0 and 15';
  end if;
  if p_streak is null or p_streak < 0 or p_streak > 3650 then
    raise exception 'streak out of range';
  end if;
  if p_total is null or p_total < 0 or p_total > 100000 then
    raise exception 'total out of range';
  end if;
  -- Ek din ka timezone farq chalega, usse aage ki date nahi.
  if p_date is null or p_date > current_date + 1 or p_date < current_date - 365 then
    raise exception 'score date out of range';
  end if;

  insert into public.chai_leaderboard (id, name, count, streak, total, score_date, updated_at)
  values (p_id, clean_name, p_count, p_streak, p_total, p_date, now())
  on conflict (id) do update
    set name = excluded.name,
        count = excluded.count,
        streak = excluded.streak,
        total = excluded.total,
        score_date = excluded.score_date,
        updated_at = now()
    -- Purani date wala score naye ko kabhi overwrite na kare.
    where public.chai_leaderboard.score_date <= excluded.score_date;
end;
$$;

revoke all on function public.upsert_chai_score(uuid, text, int, int, int, date) from public;
grant execute on function public.upsert_chai_score(uuid, text, int, int, int, date)
  to anon, authenticated;
