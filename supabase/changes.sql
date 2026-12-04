-- Oakland Community Hub: database changes run manually in the Supabase SQL Editor.
-- Listed in the order they were run. Exact SQL, not reconstructed, except section 0, as noted there.

-- =====================================================================
-- SECTION 0: Summer setup (from saved Supabase SQL Editor snippets)
-- Already run. DO NOT RE-RUN. Recorded for history only.
-- Runs after schema-original.sql, before section 1.
-- Order is approximate. Some policies here (the "using (true)" selects)
-- were dropped and replaced by section 1's privacy fix (2026-10-30).
-- created_at columns were changed to timestamptz in section 2.
-- RLS on profiles/upvotes/comments/reports was likely enabled
-- in the dashboard; no saved snippet for that.
-- =====================================================================

-- 0a. Row-Level Security for User Profiles
create policy "Users can insert their own profile"
on profiles for insert
with check (auth.uid() = id);

create policy "Users can view all profiles"   -- replaced in section 1
on profiles for select
using (true);

create policy "Users can update their own profile"
on profiles for update
using (auth.uid() = id);

-- 0b. Grant Select on Profiles
grant select on public.profiles to authenticated;

-- 0c. Auto-create profile records on user signup
-- (replaced in section 3: full_name removed, search_path added)
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, username, full_name, zip_code)
  values (
    new.id,
    new.raw_user_meta_data->>'username',
    new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'zip_code'
  );
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 0d. Create Profile for User by Email (one-time backfill for an
-- account created before the trigger existed)
insert into profiles (id, username, full_name, zip_code)
values (
  (select id from auth.users where email = '<your-email>'),
  '<username>',
  '<full name>',
  '<zip>'
);

-- 0e. Row-Level Security for Posts
alter table posts enable row level security;

create policy "Anyone can view posts"   -- replaced in section 1
on posts for select
using (true);

create policy "Users can create posts"
on posts for insert
with check (auth.uid() = user_id);

-- 0f. Grant Permissions on Posts Table
grant insert on public.posts to authenticated;
grant select on public.posts to authenticated;

-- 0g. Enable Anonymous Posts and Track Reactions
alter table posts add column is_anonymous boolean default false;

create table upvotes (
  id uuid default gen_random_uuid() primary key,
  post_id uuid references posts(id) on delete cascade,
  user_id uuid references profiles(id) on delete cascade,
  created_at timestamp default now(),
  unique(post_id, user_id)
);

create table comments (
  id uuid default gen_random_uuid() primary key,
  post_id uuid references posts(id) on delete cascade,
  user_id uuid references profiles(id) on delete cascade,
  content text not null,
  is_anonymous boolean default false,
  created_at timestamp default now()
);

create table reports (
  id uuid default gen_random_uuid() primary key,
  post_id uuid references posts(id) on delete cascade,
  user_id uuid references profiles(id) on delete cascade,
  reason text check (reason in ('spam','misinformation','harassment','inappropriate','other')),
  created_at timestamp default now(),
  unique(post_id, user_id)
);

grant insert, select on public.upvotes to authenticated;
grant insert, select on public.comments to authenticated;
grant insert, select on public.reports to authenticated;
grant insert, select, update on public.posts to authenticated;

-- 0h. Grant permissions on upvotes and comments
grant insert, select, delete on public.upvotes to authenticated;
grant insert, select on public.comments to authenticated;

-- 0i. Row-Level Access Controls for Upvotes and Comments
create policy "Users can insert upvotes"
on upvotes for insert
with check (auth.uid() = user_id);

create policy "Users can delete own upvotes"
on upvotes for delete
using (auth.uid() = user_id);

create policy "Users can view upvotes"   -- replaced in section 1
on upvotes for select
using (true);

create policy "Users can insert comments"
on comments for insert
with check (auth.uid() = user_id);

create policy "Users can view comments"   -- replaced in section 1
on comments for select
using (true);

-- 0j. RLS Policies for User Reports
create policy "Users can insert reports"
on reports for insert
with check (auth.uid() = user_id);

create policy "Users can view own reports"
on reports for select
using (auth.uid() = user_id);

grant insert, select on public.reports to authenticated;

-- 0k. Threaded replies (original snippet not saved; reconstructed)
alter table comments add column parent_id uuid references comments(id) on delete cascade;

-- 1. Privacy fix (2026-10-30): safe views + own-row rules
--    Views run with owner rights on purpose (NOT security_invoker):
--    they show everyone's posts while never exposing user_id.

drop policy "Anyone can view posts" on public.posts;
create policy "Users can view own posts" on public.posts
  for select using (auth.uid() = user_id);

drop policy "Users can view comments" on public.comments;
create policy "Users can view own comments" on public.comments
  for select using (auth.uid() = user_id);

drop policy "Users can view upvotes" on public.upvotes;
create policy "Users can view own upvotes" on public.upvotes
  for select using (auth.uid() = user_id);

drop policy "Users can view all profiles" on public.profiles;
create policy "Users can view own profile" on public.profiles
  for select using (auth.uid() = id);

create policy "Users can delete own posts" on public.posts
  for delete using (auth.uid() = user_id);
create policy "Users can delete own comments" on public.comments
  for delete using (auth.uid() = user_id);

-- 2. Time zone fix (2026-11-02): timestamptz columns, views recreated
drop view public.feed_posts;
drop view public.feed_comments;

alter table public.posts   alter column created_at type timestamptz using created_at at time zone 'UTC';
alter table public.comments alter column created_at type timestamptz using created_at at time zone 'UTC';
alter table public.upvotes  alter column created_at type timestamptz using created_at at time zone 'UTC';
alter table public.reports  alter column created_at type timestamptz using created_at at time zone 'UTC';

create view public.feed_posts as
select
  p.id, p.content, p.category, p.created_at, p.is_anonymous,
  case when p.is_anonymous then null else pr.username end as author_name,
  pr.zip_code,
  (select count(*) from public.upvotes u where u.post_id = p.id) as upvote_count,
  exists (select 1 from public.upvotes u
          where u.post_id = p.id and u.user_id = auth.uid()) as i_upvoted,
  (p.user_id = auth.uid()) as is_mine
from public.posts p
join public.profiles pr on pr.id = p.user_id;

create view public.feed_comments as
select
  c.id, c.post_id, c.parent_id, c.content, c.created_at, c.is_anonymous,
  case when c.is_anonymous then null else pr.username end as author_name,
  (c.user_id = auth.uid()) as is_mine
from public.comments c
join public.profiles pr on pr.id = c.user_id;

revoke all on public.feed_posts, public.feed_comments from anon;
grant select on public.feed_posts, public.feed_comments to authenticated;

-- 3. Signup trigger (2026-11-09): no full_name, locked search_path
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, username, zip_code)
  values (
    new.id,
    new.raw_user_meta_data->>'username',
    new.raw_user_meta_data->>'zip_code'
  );
  return new;
end;
$$;

-- 4. Allow deletes (2026-11-09); RLS still limits each user to their own rows
grant delete on public.posts, public.comments to authenticated;

-- 5. Comment count on posts (2026-11-10): feed_posts gets comment_count
create or replace view public.feed_posts as
   select
     p.id, p.content, p.category, p.created_at, p.is_anonymous,
     case when p.is_anonymous then null else pr.username end as author_name,
     pr.zip_code,
     (select count(*) from public.upvotes u where u.post_id = p.id) as upvote_count,
     exists (select 1 from public.upvotes u
             where u.post_id = p.id and u.user_id = auth.uid()) as i_upvoted,
     (p.user_id = auth.uid()) as is_mine,
     (select count(*) from public.comments c where c.post_id = p.id) as comment_count
   from public.posts p
   join public.profiles pr on pr.id = p.user_id;

-- 6. Oakland zip check (2026-12-01): profiles.zip_code limited to Oakland residential ZIPs;
--    replaces the original column check from the first schema
alter table public.profiles drop constraint if exists profiles_zip_code_check;
alter table public.profiles drop constraint if exists profiles_zip_oakland;
alter table public.profiles add constraint profiles_zip_oakland check (zip_code in ('94601','94602','94603','94605','94606','94607','94608','94609','94610','94611','94612','94613','94618','94619','94621','94705')) not valid;

-- 7. Rate limits (2026-12-01): inserts into posts, comments, reports raise RATE_LIMIT when too fast
create or replace function public.limit_rate() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  recent int;
  max_allowed int;
  window_len interval;
begin
  if tg_table_name = 'posts' then
    max_allowed := 5;  window_len := interval '10 minutes';
    select count(*) into recent from posts
      where user_id = new.user_id and created_at > now() - window_len;
  elsif tg_table_name = 'comments' then
    max_allowed := 20; window_len := interval '10 minutes';
    select count(*) into recent from comments
      where user_id = new.user_id and created_at > now() - window_len;
  else
    max_allowed := 10; window_len := interval '1 hour';
    select count(*) into recent from reports
      where user_id = new.user_id and created_at > now() - window_len;
  end if;

  if recent >= max_allowed then
    raise exception 'RATE_LIMIT: slow down and try again in a few minutes';
  end if;
  return new;
end $$;

create trigger posts_rate_limit before insert on public.posts
  for each row execute function public.limit_rate();
create trigger comments_rate_limit before insert on public.comments
  for each row execute function public.limit_rate();
create trigger reports_rate_limit before insert on public.reports
  for each row execute function public.limit_rate();

-- 8. Basic moderation (2026-12-03): blocked terms and auto-hide after 3 reports
-- Terms are managed in the Supabase dashboard. RLS with no policies and no
-- grants, so users can never read this table.
create table public.blocked_terms (
  term text primary key
);
alter table public.blocked_terms enable row level security;
revoke all on public.blocked_terms from anon, authenticated;

-- Whole-word match (\m and \M), ignoring case. Special regex characters in a
-- term are escaped so each term is matched literally.
create or replace function public.check_blocked_terms() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (
    select 1 from blocked_terms b
    where lower(new.content) ~
      ('\m' || regexp_replace(lower(btrim(b.term)), '([.^$*+?(){}|\[\]\\])', '\\\1', 'g') || '\M')
  ) then
    raise exception 'BLOCKED: content contains a blocked term';
  end if;
  return new;
end $$;

create trigger posts_blocked_terms before insert on public.posts
  for each row execute function public.check_blocked_terms();
create trigger comments_blocked_terms before insert on public.comments
  for each row execute function public.check_blocked_terms();

-- Auto-hide: same columns as section 5, minus posts with 3 or more reports.
-- Runs with owner rights on purpose (NOT security_invoker), see section 1.
create or replace view public.feed_posts as
   select
     p.id, p.content, p.category, p.created_at, p.is_anonymous,
     case when p.is_anonymous then null else pr.username end as author_name,
     pr.zip_code,
     (select count(*) from public.upvotes u where u.post_id = p.id) as upvote_count,
     exists (select 1 from public.upvotes u
             where u.post_id = p.id and u.user_id = auth.uid()) as i_upvoted,
     (p.user_id = auth.uid()) as is_mine,
     (select count(*) from public.comments c where c.post_id = p.id) as comment_count
   from public.posts p
   join public.profiles pr on pr.id = p.user_id
   where (select count(*) from public.reports r where r.post_id = p.id) < 3;

revoke all on public.feed_posts from anon;
grant select on public.feed_posts to authenticated;

-- 9. Happening retired (2026-12-03): events now come from APIs, so old Happening posts move to Neighbors
update public.posts set category = 'general' where category = 'events';

-- 10. Comment reports and hidden notice (2026-12-03): comments can be reported; content with
--     3 or more reports is returned only to its author, with is_hidden = true
begin;

alter table public.reports
  add column comment_id uuid references public.comments(id) on delete cascade;

-- Drop the unique (post_id, user_id) constraint by its real name, whatever it is
do $$
declare
  found_name text;
begin
  select con.conname into found_name
  from pg_constraint con
  where con.conrelid = 'public.reports'::regclass
    and con.contype = 'u'
    and (select array_agg(a.attname::text order by a.attname)
         from pg_attribute a
         where a.attrelid = con.conrelid and a.attnum = any (con.conkey))
        = array['post_id', 'user_id'];
  if found_name is null then
    raise exception 'No unique (post_id, user_id) constraint found on public.reports';
  end if;
  execute format('alter table public.reports drop constraint %I', found_name);
end $$;

create unique index reports_post_user_key on public.reports (post_id, user_id)
  where comment_id is null;
create unique index reports_comment_user_key on public.reports (comment_id, user_id)
  where comment_id is not null;

-- Both views run with owner rights on purpose (NOT security_invoker), see section 1.
-- Same columns as before, plus is_hidden last. Only post reports count against a post.
-- comment_count leaves out hidden comments, except your own, to match feed_comments.
create or replace view public.feed_posts as
   select
     p.id, p.content, p.category, p.created_at, p.is_anonymous,
     case when p.is_anonymous then null else pr.username end as author_name,
     pr.zip_code,
     (select count(*) from public.upvotes u where u.post_id = p.id) as upvote_count,
     exists (select 1 from public.upvotes u
             where u.post_id = p.id and u.user_id = auth.uid()) as i_upvoted,
     (p.user_id = auth.uid()) as is_mine,
     (select count(*) from public.comments c
      where c.post_id = p.id
        and (c.user_id = auth.uid()
             or (select count(*) from public.reports r where r.comment_id = c.id) < 3)
     ) as comment_count,
     h.is_hidden
   from public.posts p
   join public.profiles pr on pr.id = p.user_id
   cross join lateral (
     select count(*) >= 3 as is_hidden
     from public.reports r
     where r.post_id = p.id and r.comment_id is null
   ) h
   where not h.is_hidden or p.user_id = auth.uid();

create or replace view public.feed_comments as
   select
     c.id, c.post_id, c.parent_id, c.content, c.created_at, c.is_anonymous,
     case when c.is_anonymous then null else pr.username end as author_name,
     (c.user_id = auth.uid()) as is_mine,
     h.is_hidden
   from public.comments c
   join public.profiles pr on pr.id = c.user_id
   cross join lateral (
     select count(*) >= 3 as is_hidden
     from public.reports r
     where r.comment_id = c.id
   ) h
   where not h.is_hidden or c.user_id = auth.uid();

revoke all on public.feed_posts, public.feed_comments from anon;
grant select on public.feed_posts, public.feed_comments to authenticated;

commit;

-- 11. Username rules (2026-12-03): lowercase, unique, format, reserved and blocked names
-- STEP 1, run alone first (read-only). If it returns any rows, stop: rename the extra
-- accounts before running step 2.
select lower(username) as name, count(*) as accounts,
       array_agg(username || ' | ' || id || ' | ' || created_at order by created_at) as details
from public.profiles
group by lower(username)
having count(*) > 1;

-- STEP 2
begin;

update public.profiles set username = lower(username) where username <> lower(username);
create unique index profiles_username_lower_key on public.profiles (lower(username));

-- Returns only a status, never other users' data. "taken" is checked last, so it
-- means the name is fine in every other way.
create function public.check_username(name text) returns text
language plpgsql stable security definer set search_path = public as $$
declare
  n text := lower(coalesce(name, ''));
  words text := regexp_replace(n, '_+', ' ', 'g');          -- underscores split words
  letters text := regexp_replace(n, '[_0-9]+', ' ', 'g');   -- underscores and digits split words
begin
  if n !~ '^[a-z0-9_]{3,20}$' then
    return 'invalid';
  end if;

  if n in ('admin', 'administrator', 'mod', 'moderator', 'oaklandhub', 'theoaklandhub',
           'official', 'support', 'help', 'police', 'opd', 'city', 'cityofoakland',
           'oakland', 'staff', 'system', 'null', 'anonymous', 'you') then
    return 'reserved';
  end if;

  -- Whole words only, same escaping as check_blocked_terms (section 8). "words" keeps
  -- digits so that terms containing digits still match.
  if exists (
    select 1
    from blocked_terms b
    cross join lateral (
      select '\m' || regexp_replace(lower(btrim(b.term)), '([.^$*+?(){}|\[\]\\])', '\\\1', 'g') || '\M' as pattern
    ) t
    where btrim(b.term) <> '' and (words ~ t.pattern or letters ~ t.pattern)
  ) then
    return 'not_allowed';
  end if;

  if exists (select 1 from profiles p where lower(p.username) = n) then
    return 'taken';
  end if;
  return 'ok';
end $$;

revoke all on function public.check_username(text) from public;
grant execute on function public.check_username(text) to anon, authenticated;

create function public.enforce_username() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  status text;
begin
  new.username := lower(new.username);
  status := check_username(new.username);
  -- Your own row doesn't count as taken
  if status = 'taken' and not exists (
    select 1 from profiles p where lower(p.username) = new.username and p.id <> new.id
  ) then
    status := 'ok';
  end if;
  if status <> 'ok' then
    raise exception 'USERNAME: %', status;
  end if;
  return new;
end $$;

create trigger profiles_username_rules before insert or update of username on public.profiles
  for each row execute function public.enforce_username();

commit;
