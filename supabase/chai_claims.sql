-- Chai Lover free-chai claim: ₹10 on UPI (manual payout).
-- The internal cap is never exposed as a public count or public copy.
-- Run once in the Supabase SQL editor (project hzoadsjwphlvfyrvdayb).
-- Namespaced chai_* objects only; gallery tables are untouched.
--
-- Privacy: RLS is on with NO public policies, so anon/authenticated
-- cannot read or write the tables directly. The only public doors are
-- the SECURITY DEFINER functions below: a count, a boolean device check,
-- and the claim itself. Availability is boolean-only. Device
-- fingerprint and IP are stored ONLY as
-- SHA-256 hashes, never raw.
--
-- Anti-repeat layers (one free chai per person):
--   unique mobile, unique UPI id, unique device-fingerprint hash,
--   unique IP hash, honeypot + minimum fill time (bots),
--   rate limit 10 attempts/hour per IP or fingerprint.
-- Honest limit: without account/KYC nobody can prove a brand-new phone +
-- new number + new UPI is the same human. These layers make repeat
-- claiming impractical for an ordinary person, which is the real goal
-- for a ₹10, 5-spot offer.

create table if not exists public.chai_claims (
  id uuid primary key default gen_random_uuid(),
  name text check (name is null or char_length(trim(name)) between 2 and 60),
  mobile text not null unique check (mobile ~ '^[6-9][0-9]{9}$'),
  upi_id text not null unique check (upi_id ~ '^[a-z0-9._-]{2,}@[a-z]{2,}[a-z0-9]*$'),
  fingerprint_hash text unique check (fingerprint_hash ~ '^[a-f0-9]{32,128}$'),
  ip_hash text unique check (ip_hash ~ '^[a-f0-9]{64}$'),
  position int not null unique check (position between 1 and 5),
  amount_inr int not null default 10 check (amount_inr = 10),
  status text not null default 'pending' check (status in ('pending', 'paid', 'rejected')),
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

create table if not exists public.chai_claim_attempts (
  id bigint generated always as identity primary key,
  ip_hash text,
  fingerprint_hash text,
  created_at timestamptz not null default now()
);
create index if not exists chai_claim_attempts_time_idx
  on public.chai_claim_attempts (created_at);

alter table public.chai_claims enable row level security;
alter table public.chai_claim_attempts enable row level security;
revoke all on public.chai_claims from anon, authenticated;
revoke all on public.chai_claim_attempts from anon, authenticated;

create or replace function public.chai_caller_ip_hash()
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_headers jsonb;
  v_ip text;
begin
  begin
    v_headers := current_setting('request.headers', true)::jsonb;
  exception when others then
    return null;
  end;
  v_ip := trim(split_part(coalesce(v_headers ->> 'x-forwarded-for', ''), ',', 1));
  if v_ip = '' then
    v_ip := trim(coalesce(v_headers ->> 'cf-connecting-ip', ''));
  end if;
  if v_ip = '' then
    return null;
  end if;
  return encode(sha256(('chai-ip:' || v_ip)::bytea), 'hex');
end;
$$;

create or replace function public.chai_claims_count()
returns int
language sql
security definer
set search_path = public
as $$
  select count(*)::int from public.chai_claims where status <> 'rejected';
$$;

create or replace function public.chai_offer_available()
returns boolean
language sql
security definer
set search_path = public
as $$
  select count(*) < 5 from public.chai_claims where status <> 'rejected';
$$;

create or replace function public.chai_fingerprint_claimed(p_fingerprint_hash text)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.chai_claims
    where fingerprint_hash = lower(trim(coalesce(p_fingerprint_hash, '')))
  );
$$;

drop function if exists public.claim_chai(text, text, text);
drop function if exists public.claim_chai(text, text, text, text, text, int);
create or replace function public.claim_chai(
  p_mobile text,
  p_upi_id text,
  p_fingerprint_hash text default '',
  p_honeypot text default '',
  p_fill_ms int default 0
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_mobile text := regexp_replace(coalesce(p_mobile, ''), '\D', '', 'g');
  v_upi text := lower(trim(coalesce(p_upi_id, '')));
  v_fp text := lower(trim(coalesce(p_fingerprint_hash, '')));
  v_ip_hash text := public.chai_caller_ip_hash();
  v_count int;
  v_position int;
  v_recent int;
begin
  if v_fp !~ '^[a-f0-9]{32,128}$' then
    v_fp := null;
  end if;

  select count(*) into v_recent
  from public.chai_claim_attempts
  where created_at > now() - interval '1 hour'
    and ((v_ip_hash is not null and ip_hash = v_ip_hash)
      or (v_fp is not null and fingerprint_hash = v_fp));
  insert into public.chai_claim_attempts (ip_hash, fingerprint_hash)
  values (v_ip_hash, v_fp);
  if v_recent >= 10 then
    return jsonb_build_object('status', 'rate_limited');
  end if;

  if coalesce(trim(p_honeypot), '') <> '' or coalesce(p_fill_ms, 0) < 1500 then
    return jsonb_build_object('status', 'invalid',
      'message', 'Please check your details and try again.');
  end if;

  if length(v_mobile) = 12 and left(v_mobile, 2) = '91' then
    v_mobile := substr(v_mobile, 3);
  elsif length(v_mobile) = 11 and left(v_mobile, 1) = '0' then
    v_mobile := substr(v_mobile, 2);
  end if;

  if v_mobile !~ '^[6-9][0-9]{9}$' then
    return jsonb_build_object('status', 'invalid', 'message', 'Enter a valid 10-digit Indian mobile number.');
  end if;
  if v_upi !~ '^[a-z0-9._-]{2,}@[a-z]{2,}[a-z0-9]*$' or char_length(v_upi) > 80 then
    return jsonb_build_object('status', 'invalid', 'message', 'Enter a valid UPI id, like yourname@okhdfc.');
  end if;

  perform pg_advisory_xact_lock(hashtext('chai_claims_first5'));

  -- IP is a hard block by owner's choice; a shared hostel/NAT IP can
  -- block a second genuine person on that network. With only 5 spots
  -- this strictness is intentional.
  if exists (select 1 from public.chai_claims
             where mobile = v_mobile
                or upi_id = v_upi
                or (v_fp is not null and fingerprint_hash = v_fp)
                or (v_ip_hash is not null and ip_hash = v_ip_hash)) then
    return jsonb_build_object('status', 'already_claimed');
  end if;

  select count(*) into v_count from public.chai_claims where status <> 'rejected';
  if v_count >= 5 then
    return jsonb_build_object('status', 'full');
  end if;

  v_position := v_count + 1;
  insert into public.chai_claims (mobile, upi_id, fingerprint_hash, ip_hash, position)
  values (v_mobile, v_upi, v_fp, v_ip_hash, v_position);

  return jsonb_build_object('status', 'accepted', 'position', v_position);
exception
  when unique_violation then
    return jsonb_build_object('status', 'already_claimed');
end;
$$;

revoke all on function public.chai_caller_ip_hash() from public;
revoke all on function public.chai_claims_count() from public;
revoke all on function public.chai_offer_available() from public;
revoke all on function public.chai_fingerprint_claimed(text) from public;
revoke all on function public.claim_chai(text, text, text, text, int) from public;
grant execute on function public.chai_offer_available() to anon, authenticated;
grant execute on function public.chai_fingerprint_claimed(text) to anon, authenticated;
grant execute on function public.claim_chai(text, text, text, text, int) to anon, authenticated;
