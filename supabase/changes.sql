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

-- 13. Moderator page (2026-12-05): admins, mod log, review queue, users list
-- Run 2026-12-05 in the Supabase SQL Editor, as one script (one transaction). DO NOT RE-RUN.
-- Admin functions are security definer and check public.admins first. They never return
-- reporters, user_ids of content authors, or emails, except the two logged "reveal" calls.
begin;

-- 13a. Who can moderate. No policies and no grants: only the functions below read it.
create table public.admins (
  user_id uuid primary key references auth.users on delete cascade,
  role text not null default 'owner' check (role in ('owner', 'moderator')),
  created_at timestamptz default now()
);
alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;

-- 13b. Every moderator action, written by the functions below.
create table public.mod_log (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid references auth.users on delete set null,
  action text not null,
  target_type text check (target_type in ('post', 'comment', 'user')),
  target_id uuid,
  created_at timestamptz default now()
);
alter table public.mod_log enable row level security;
revoke all on public.mod_log from anon, authenticated;

-- 13c. Review state. A report with resolved_at set no longer counts toward auto-hide.
alter table public.reports  add column resolved_at timestamptz;
alter table public.posts    add column mod_hidden boolean not null default false;
alter table public.comments add column mod_hidden boolean not null default false;

-- 13d. Views: same columns in the same order as section 10. Hidden now means 3 or more
-- UNRESOLVED reports, or hidden by a moderator. Authors still see their own hidden
-- content, with is_hidden = true. Owner rights on purpose (NOT security_invoker), see section 1.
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
             or (not c.mod_hidden
                 and (select count(*) from public.reports r
                      where r.comment_id = c.id and r.resolved_at is null) < 3))
     ) as comment_count,
     h.is_hidden
   from public.posts p
   join public.profiles pr on pr.id = p.user_id
   cross join lateral (
     select p.mod_hidden or count(*) >= 3 as is_hidden
     from public.reports r
     where r.post_id = p.id and r.comment_id is null and r.resolved_at is null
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
     select c.mod_hidden or count(*) >= 3 as is_hidden
     from public.reports r
     where r.comment_id = c.id and r.resolved_at is null
   ) h
   where not h.is_hidden or c.user_id = auth.uid();

revoke all on public.feed_posts, public.feed_comments from anon;
grant select on public.feed_posts, public.feed_comments to authenticated;

-- 13e. Is the caller an admin? Never raises; false for everyone else.
create function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from admins a where a.user_id = auth.uid());
$$;

-- 13f. Review queue: posts and comments with unresolved reports, or hidden by a moderator.
-- reasons is {"spam": 2, "other": 1}. author_name is null when anonymous; zip_code is
-- shown for posts (as in the feed) and for comments only when not anonymous.
create function public.mod_queue()
returns table (
  item_type text, id uuid, post_id uuid, content text, category text, zip_code text,
  created_at timestamptz, is_anonymous boolean, author_name text,
  report_count bigint, reasons jsonb, auto_hidden boolean, mod_hidden boolean
)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  if not exists (select 1 from admins a where a.user_id = auth.uid()) then
    raise exception 'NOT_ALLOWED';
  end if;

  return query
  with by_reason as (
    select case when r.comment_id is null then 'post' else 'comment' end as t_type,
           coalesce(r.comment_id, r.post_id) as t_id,
           coalesce(r.reason, 'other') as reason,
           count(*) as n
    from reports r
    where r.resolved_at is null
    group by 1, 2, 3
  ), totals as (
    select b.t_type, b.t_id, sum(b.n)::bigint as n, jsonb_object_agg(b.reason, b.n) as reasons
    from by_reason b
    group by 1, 2
  )
  select 'post'::text, p.id, p.id, p.content, p.category, pr.zip_code, p.created_at,
         coalesce(p.is_anonymous, false),
         case when p.is_anonymous then null else pr.username end,
         coalesce(t.n, 0::bigint), coalesce(t.reasons, '{}'::jsonb), coalesce(t.n, 0) >= 3, p.mod_hidden
  from posts p
  join profiles pr on pr.id = p.user_id
  left join totals t on t.t_type = 'post' and t.t_id = p.id
  where t.t_id is not null or p.mod_hidden
  union all
  select 'comment'::text, c.id, c.post_id, c.content, null::text,
         case when c.is_anonymous then null else pr.zip_code end, c.created_at,
         coalesce(c.is_anonymous, false),
         case when c.is_anonymous then null else pr.username end,
         coalesce(t.n, 0::bigint), coalesce(t.reasons, '{}'::jsonb), coalesce(t.n, 0) >= 3, c.mod_hidden
  from comments c
  join profiles pr on pr.id = c.user_id
  left join totals t on t.t_type = 'comment' and t.t_id = c.id
  where t.t_id is not null or c.mod_hidden
  order by 10 desc, 7 desc;
end $$;

-- 13g. Reports made in the last 7 days (resolved or not), for the stat tile.
create function public.mod_stats()
returns table (reports_this_week bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from admins a where a.user_id = auth.uid()) then
    raise exception 'NOT_ALLOWED';
  end if;
  return query
  select count(*)::bigint from reports r where r.created_at >= now() - interval '7 days';
end $$;

-- 13h. Keep: resolve its reports and show it again.
create function public.mod_keep(target_type text, target_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from admins a where a.user_id = auth.uid()) then
    raise exception 'NOT_ALLOWED';
  end if;
  if mod_keep.target_type = 'post' then
    update posts p set mod_hidden = false where p.id = mod_keep.target_id;
    if not found then raise exception 'NOT_FOUND'; end if;
    update reports r set resolved_at = now()
    where r.post_id = mod_keep.target_id and r.comment_id is null and r.resolved_at is null;
  elsif mod_keep.target_type = 'comment' then
    update comments c set mod_hidden = false where c.id = mod_keep.target_id;
    if not found then raise exception 'NOT_FOUND'; end if;
    update reports r set resolved_at = now()
    where r.comment_id = mod_keep.target_id and r.resolved_at is null;
  else
    raise exception 'BAD_TARGET';
  end if;
  insert into mod_log (admin_id, action, target_type, target_id)
  values (auth.uid(), 'keep', mod_keep.target_type, mod_keep.target_id);
end $$;

-- 13i. Hide: hidden by a moderator (until kept), and its reports resolved.
create function public.mod_hide(target_type text, target_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from admins a where a.user_id = auth.uid()) then
    raise exception 'NOT_ALLOWED';
  end if;
  if mod_hide.target_type = 'post' then
    update posts p set mod_hidden = true where p.id = mod_hide.target_id;
    if not found then raise exception 'NOT_FOUND'; end if;
    update reports r set resolved_at = now()
    where r.post_id = mod_hide.target_id and r.comment_id is null and r.resolved_at is null;
  elsif mod_hide.target_type = 'comment' then
    update comments c set mod_hidden = true where c.id = mod_hide.target_id;
    if not found then raise exception 'NOT_FOUND'; end if;
    update reports r set resolved_at = now()
    where r.comment_id = mod_hide.target_id and r.resolved_at is null;
  else
    raise exception 'BAD_TARGET';
  end if;
  insert into mod_log (admin_id, action, target_type, target_id)
  values (auth.uid(), 'hide', mod_hide.target_type, mod_hide.target_id);
end $$;

-- 13j. Delete: logged first, then deleted (its comments, replies and reports cascade).
-- If nothing was deleted, the whole call is rolled back, log row included.
create function public.mod_delete(target_type text, target_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from admins a where a.user_id = auth.uid()) then
    raise exception 'NOT_ALLOWED';
  end if;
  if mod_delete.target_type not in ('post', 'comment') then
    raise exception 'BAD_TARGET';
  end if;
  insert into mod_log (admin_id, action, target_type, target_id)
  values (auth.uid(), 'delete', mod_delete.target_type, mod_delete.target_id);
  if mod_delete.target_type = 'post' then
    delete from posts p where p.id = mod_delete.target_id;
  else
    delete from comments c where c.id = mod_delete.target_id;
  end if;
  if not found then raise exception 'NOT_FOUND'; end if;
end $$;

-- 13k. Who wrote this? Logged before the username is returned.
create function public.mod_reveal_author(target_type text, target_id uuid) returns text
language plpgsql security definer set search_path = public as $$
declare
  name text;
begin
  if not exists (select 1 from admins a where a.user_id = auth.uid()) then
    raise exception 'NOT_ALLOWED';
  end if;
  if mod_reveal_author.target_type = 'post' then
    select pr.username into name
    from posts p join profiles pr on pr.id = p.user_id
    where p.id = mod_reveal_author.target_id;
  elsif mod_reveal_author.target_type = 'comment' then
    select pr.username into name
    from comments c join profiles pr on pr.id = c.user_id
    where c.id = mod_reveal_author.target_id;
  else
    raise exception 'BAD_TARGET';
  end if;
  if name is null then raise exception 'NOT_FOUND'; end if;
  insert into mod_log (admin_id, action, target_type, target_id)
  values (auth.uid(), 'reveal_author', mod_reveal_author.target_type, mod_reveal_author.target_id);
  return name;
end $$;

-- 13l. Users list, newest first. Counts only public (non-anonymous) posts, and reports on
-- public posts and comments, so nothing here ties anonymous content to anyone.
-- profiles.created_at is still timestamp (UTC, section 2 didn't change it), so it's converted.
create function public.mod_users()
returns table (
  user_id uuid, username text, zip_code text, joined timestamptz,
  public_post_count bigint, public_reports_count bigint, is_admin boolean
)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  if not exists (select 1 from admins a where a.user_id = auth.uid()) then
    raise exception 'NOT_ALLOWED';
  end if;
  return query
  select pr.id, pr.username, pr.zip_code, pr.created_at at time zone 'UTC',
         (select count(*) from posts p where p.user_id = pr.id and p.is_anonymous = false),
         (select count(*) from reports r join posts p on p.id = r.post_id
          where r.comment_id is null and p.user_id = pr.id and p.is_anonymous = false)
         + (select count(*) from reports r join comments c on c.id = r.comment_id
            where c.user_id = pr.id and c.is_anonymous = false),
         exists (select 1 from admins a where a.user_id = pr.id)
  from profiles pr
  order by pr.created_at desc;
end $$;

-- 13m. One user: profile and their public posts, newest first. Nothing anonymous.
create function public.mod_user_detail(user_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  result jsonb;
begin
  if not exists (select 1 from admins a where a.user_id = auth.uid()) then
    raise exception 'NOT_ALLOWED';
  end if;
  select jsonb_build_object(
           'username', pr.username,
           'zip_code', pr.zip_code,
           'joined', pr.created_at at time zone 'UTC',
           'posts', coalesce((
             select jsonb_agg(jsonb_build_object('id', p.id, 'content', p.content, 'created_at', p.created_at)
                              order by p.created_at desc)
             from posts p
             where p.user_id = pr.id and p.is_anonymous = false
           ), '[]'::jsonb))
    into result
  from profiles pr
  where pr.id = mod_user_detail.user_id;
  if result is null then raise exception 'NOT_FOUND'; end if;
  return result;
end $$;

-- 13n. An account's email. Logged before it's returned.
create function public.mod_reveal_email(user_id uuid) returns text
language plpgsql security definer set search_path = public as $$
declare
  found_email text;
begin
  if not exists (select 1 from admins a where a.user_id = auth.uid()) then
    raise exception 'NOT_ALLOWED';
  end if;
  select u.email into found_email from auth.users u where u.id = mod_reveal_email.user_id;
  if found_email is null then raise exception 'NOT_FOUND'; end if;
  insert into mod_log (admin_id, action, target_type, target_id)
  values (auth.uid(), 'reveal_email', 'user', mod_reveal_email.user_id);
  return found_email;
end $$;

-- 13o. Signed-in users may call these (each checks admins itself); nobody else.
-- Supabase grants new functions to anon directly, so anon is revoked by name.
revoke execute on function
  public.is_admin(), public.mod_queue(), public.mod_stats(),
  public.mod_keep(text, uuid), public.mod_hide(text, uuid), public.mod_delete(text, uuid),
  public.mod_reveal_author(text, uuid), public.mod_users(), public.mod_user_detail(uuid),
  public.mod_reveal_email(uuid)
  from public, anon;
grant execute on function
  public.is_admin(), public.mod_queue(), public.mod_stats(),
  public.mod_keep(text, uuid), public.mod_hide(text, uuid), public.mod_delete(text, uuid),
  public.mod_reveal_author(text, uuid), public.mod_users(), public.mod_user_detail(uuid),
  public.mod_reveal_email(uuid)
  to authenticated;

commit;

-- 13p. Make yourself the owner: run once, separately, with your sign-in email.
-- insert into public.admins (user_id) select id from auth.users where email = '<your-email>';

-- 12. Notifications, phase 1 (2026-12-18): database only
-- Run 2026-12-18 in the Supabase SQL Editor, as one script (one transaction). DO NOT RE-RUN.
-- Numbered 12 to fill the gap, but it must run AFTER section 13: it adds to mod_keep,
-- mod_hide and mod_delete, and uses mod_hidden and reports.resolved_at.
-- Privacy: notifications never store or return who acted. The only name ever kept is
-- last_actor_name, copied from a NON-anonymous commenter. Moderator notifications carry no
-- name and never say who reported or who wrote the content.
begin;

-- 12a. Checks before changing anything:
--   - section 13 must already be run;
--   - the unused notifications table from schema-original.sql (message/type/read columns,
--     not used by the app) is dropped, but only if it is empty.
do $$
begin
  if to_regprocedure('public.mod_keep(text, uuid)') is null then
    raise exception 'Run section 13 before section 12';
  end if;
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'notifications'
               and column_name = 'message') then
    if exists (select 1 from public.notifications) then
      raise exception 'The old public.notifications table has rows: check them before dropping it';
    end if;
    drop table public.notifications;
  end if;
end $$;

-- 12b. One row per recipient, kind and post while unread. New activity on the same post bumps
-- count and updated_at on the existing unread row (unique index below). Once read, the next
-- activity starts a new row.
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,   -- the recipient
  kind text not null check (kind in ('post_comments', 'thread_reply',
                                     'report_kept', 'report_removed', 'content_removed')),
  post_id uuid references public.posts on delete set null,
  count int not null default 1 check (count >= 1),
  -- Username of the newest NON-anonymous commenter, copied as plain text when they comment.
  -- Anonymous comments never set it. Always null for moderator notifications.
  last_actor_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  read_at timestamptz
);

create unique index notifications_unread_key
  on public.notifications (user_id, kind, post_id) where read_at is null;
create index notifications_user_updated_idx
  on public.notifications (user_id, updated_at desc);

-- 12c. Muted posts: no comment notifications from these posts for this user.
create table public.notification_mutes (
  user_id uuid not null references auth.users on delete cascade,
  post_id uuid not null references public.posts on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);
create index notification_mutes_post_idx on public.notification_mutes (post_id);

-- 12d. Comment notifications on or off (moderator notifications are always sent).
-- Users change it through the existing "Users can update their own profile" policy.
alter table public.profiles add column notify_replies boolean not null default true;

-- 12e. RLS. Supabase grants new tables to anon and authenticated by default, so revoke all
-- first. No insert grant on notifications: only the definer functions below write them.
-- Users may update only read_at (column grant), only on their own rows (policy).
alter table public.notifications enable row level security;
revoke all on public.notifications from anon, authenticated;
grant select, delete on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

create policy "Users can view own notifications" on public.notifications
  for select using (auth.uid() = user_id);
create policy "Users can update own notifications" on public.notifications
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users can delete own notifications" on public.notifications
  for delete using (auth.uid() = user_id);

alter table public.notification_mutes enable row level security;
revoke all on public.notification_mutes from anon, authenticated;
grant select, insert, delete on public.notification_mutes to authenticated;

create policy "Users can view own mutes" on public.notification_mutes
  for select using (auth.uid() = user_id);
create policy "Users can add own mutes" on public.notification_mutes
  for insert with check (auth.uid() = user_id);
create policy "Users can delete own mutes" on public.notification_mutes
  for delete using (auth.uid() = user_id);

-- 12f. Internal helper: upsert one notification for each distinct recipient.
--   - Skips null ids and the current user (auth.uid()), so nobody is notified about their own
--     comment or moderator action.
--   - On an existing unread row: count + 1, updated_at = now(). last_actor_name changes only
--     when a name is passed (null, from an anonymous comment or a moderator, keeps the old one;
--     on a new row it stays null).
-- Not callable by any client (revoked in 12k); the definer functions below run as its owner.
create function public.notify_users(p_recipients uuid[], p_kind text, p_post_id uuid, p_actor_name text)
returns void
language sql security definer set search_path = '' as $$
  insert into public.notifications as n (user_id, kind, post_id, last_actor_name)
  select distinct r.id, p_kind, p_post_id, p_actor_name
  from unnest(p_recipients) as r(id)
  where r.id is not null
    and r.id is distinct from auth.uid()
  on conflict (user_id, kind, post_id) where read_at is null
  do update set count = n.count + 1,
                updated_at = now(),
                last_actor_name = coalesce(excluded.last_actor_name, n.last_actor_name);
$$;

-- 12g. New comment -> notify the post owner and the other people in the thread.
-- Runs AFTER insert, so comments rejected at insert (blocked terms, rate limit; sections 7
-- and 8) never notify anyone. Auto-hide needs 3 reports, which a new comment can't have yet;
-- mod_hidden is checked anyway in case content is ever hidden at insert.
create function public.notify_on_comment() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid;
  actor text;   -- stays null for anonymous comments
begin
  if new.mod_hidden then
    return null;
  end if;

  select p.user_id into owner_id from public.posts p where p.id = new.post_id;

  if not coalesce(new.is_anonymous, false) then
    select pr.username into actor from public.profiles pr where pr.id = new.user_id;
  end if;

  -- Post owner: unless they wrote this comment, muted the post, or turned replies off.
  if owner_id is not null
     and owner_id <> new.user_id
     and not exists (select 1 from public.notification_mutes m
                     where m.user_id = owner_id and m.post_id = new.post_id)
     and exists (select 1 from public.profiles pr
                 where pr.id = owner_id and pr.notify_replies) then
    perform public.notify_users(array[owner_id], 'post_comments', new.post_id, actor);
  end if;

  -- Everyone else who has commented on this post (each once): not the commenter, not the
  -- post owner, not anyone who muted the post or turned replies off.
  perform public.notify_users(
    array(
      select distinct c.user_id
      from public.comments c
      join public.profiles pr on pr.id = c.user_id
      where c.post_id = new.post_id
        and c.user_id <> new.user_id
        and c.user_id is distinct from owner_id
        and pr.notify_replies
        and not exists (select 1 from public.notification_mutes m
                        where m.user_id = c.user_id and m.post_id = new.post_id)
    ),
    'thread_reply', new.post_id, actor);

  return null;
end $$;

create trigger comments_notify after insert on public.comments
  for each row execute function public.notify_on_comment();

-- 12h. Moderator actions, re-created from section 13. Checks, updates, log rows, errors and
-- permissions are unchanged (create or replace keeps the existing grants). Lines added
-- for notifications are marked "12:".
--   - Reporters whose reports this action resolves get report_kept / report_removed (once each).
--   - On hide or delete, the author gets content_removed, unless a moderator had already
--     hidden it (they were told then).
--   - post_id is the post, or the comment's post. No name is ever set. The moderator is never
--     notified about their own action (notify_users skips auth.uid()).

-- Keep: resolve its reports and show it again.
create or replace function public.mod_keep(target_type text, target_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  reporters uuid[];   -- 12: people whose reports this call resolves
  item_post uuid;     -- 12: the post, or the comment's post
begin
  if not exists (select 1 from admins a where a.user_id = auth.uid()) then
    raise exception 'NOT_ALLOWED';
  end if;
  if mod_keep.target_type = 'post' then
    update posts p set mod_hidden = false where p.id = mod_keep.target_id;
    if not found then raise exception 'NOT_FOUND'; end if;
    with resolved as (
      update reports r set resolved_at = now()
      where r.post_id = mod_keep.target_id and r.comment_id is null and r.resolved_at is null
      returning r.user_id
    )
    select array_agg(distinct resolved.user_id) into reporters from resolved;   -- 12
    item_post := mod_keep.target_id;                                             -- 12
  elsif mod_keep.target_type = 'comment' then
    update comments c set mod_hidden = false where c.id = mod_keep.target_id
    returning c.post_id into item_post;                                          -- 12
    if not found then raise exception 'NOT_FOUND'; end if;
    with resolved as (
      update reports r set resolved_at = now()
      where r.comment_id = mod_keep.target_id and r.resolved_at is null
      returning r.user_id
    )
    select array_agg(distinct resolved.user_id) into reporters from resolved;   -- 12
  else
    raise exception 'BAD_TARGET';
  end if;
  insert into mod_log (admin_id, action, target_type, target_id)
  values (auth.uid(), 'keep', mod_keep.target_type, mod_keep.target_id);
  perform public.notify_users(reporters, 'report_kept', item_post, null);       -- 12
end $$;

-- Hide: hidden by a moderator (until kept), and its reports resolved.
create or replace function public.mod_hide(target_type text, target_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  reporters uuid[];      -- 12: people whose reports this call resolves
  item_post uuid;        -- 12: the post, or the comment's post
  author uuid;           -- 12: who wrote it (used only as a recipient, never returned)
  was_hidden boolean;    -- 12: already hidden by a moderator before this call
begin
  if not exists (select 1 from admins a where a.user_id = auth.uid()) then
    raise exception 'NOT_ALLOWED';
  end if;
  if mod_hide.target_type = 'post' then
    select p.user_id, p.mod_hidden into author, was_hidden                       -- 12
    from posts p where p.id = mod_hide.target_id for update;                     -- 12
    update posts p set mod_hidden = true where p.id = mod_hide.target_id;
    if not found then raise exception 'NOT_FOUND'; end if;
    with resolved as (
      update reports r set resolved_at = now()
      where r.post_id = mod_hide.target_id and r.comment_id is null and r.resolved_at is null
      returning r.user_id
    )
    select array_agg(distinct resolved.user_id) into reporters from resolved;   -- 12
    item_post := mod_hide.target_id;                                             -- 12
  elsif mod_hide.target_type = 'comment' then
    select c.user_id, c.mod_hidden, c.post_id into author, was_hidden, item_post -- 12
    from comments c where c.id = mod_hide.target_id for update;                  -- 12
    update comments c set mod_hidden = true where c.id = mod_hide.target_id;
    if not found then raise exception 'NOT_FOUND'; end if;
    with resolved as (
      update reports r set resolved_at = now()
      where r.comment_id = mod_hide.target_id and r.resolved_at is null
      returning r.user_id
    )
    select array_agg(distinct resolved.user_id) into reporters from resolved;   -- 12
  else
    raise exception 'BAD_TARGET';
  end if;
  insert into mod_log (admin_id, action, target_type, target_id)
  values (auth.uid(), 'hide', mod_hide.target_type, mod_hide.target_id);
  perform public.notify_users(reporters, 'report_removed', item_post, null);    -- 12
  if not was_hidden then                                                         -- 12
    perform public.notify_users(array[author], 'content_removed', item_post, null);
  end if;
end $$;

-- Delete: logged first, then deleted (its comments, replies and reports cascade).
-- If nothing was deleted, the whole call is rolled back, log row included.
-- 12: notifications are written BEFORE the delete: the reports they come from cascade away,
-- and a deleted post's id could not be stored after it is gone. When a post is deleted, the
-- notifications.post_id foreign key then sets those rows' post_id to null (on delete set null).
create or replace function public.mod_delete(target_type text, target_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  reporters uuid[];      -- 12: people with unresolved reports on it
  item_post uuid;        -- 12: the post, or the comment's post
  author uuid;           -- 12: who wrote it (used only as a recipient, never returned)
  was_hidden boolean;    -- 12: already hidden by a moderator (author was told then)
begin
  if not exists (select 1 from admins a where a.user_id = auth.uid()) then
    raise exception 'NOT_ALLOWED';
  end if;
  if mod_delete.target_type not in ('post', 'comment') then
    raise exception 'BAD_TARGET';
  end if;
  insert into mod_log (admin_id, action, target_type, target_id)
  values (auth.uid(), 'delete', mod_delete.target_type, mod_delete.target_id);

  -- 12: gather recipients and notify while the item and its reports still exist.
  if mod_delete.target_type = 'post' then
    select p.user_id, p.mod_hidden, p.id into author, was_hidden, item_post
    from posts p where p.id = mod_delete.target_id for update;
    select array_agg(distinct r.user_id) into reporters
    from reports r
    where r.post_id = mod_delete.target_id and r.comment_id is null and r.resolved_at is null;
  else
    select c.user_id, c.mod_hidden, c.post_id into author, was_hidden, item_post
    from comments c where c.id = mod_delete.target_id for update;
    select array_agg(distinct r.user_id) into reporters
    from reports r
    where r.comment_id = mod_delete.target_id and r.resolved_at is null;
  end if;
  -- If the item doesn't exist, reporters and author are null and nothing is written.
  perform public.notify_users(reporters, 'report_removed', item_post, null);
  if author is not null and not was_hidden then
    perform public.notify_users(array[author], 'content_removed', item_post, null);
  end if;

  if mod_delete.target_type = 'post' then
    delete from posts p where p.id = mod_delete.target_id;
  else
    delete from comments c where c.id = mod_delete.target_id;
  end if;
  if not found then raise exception 'NOT_FOUND'; end if;
end $$;

-- 12i. The caller's notifications. First removes the caller's old ones (age is counted from
-- updated_at, the last activity): read and older than 30 days, unread and older than 60.
-- Then returns the newest 50. Never returns a user_id.
-- Post visibility goes through feed_posts, so the usual rules apply (gone, or hidden from
-- the caller -> not visible). For a post the caller can't see, snippet is '' and post_id is
-- returned as null, so the UI never links to a post it can't open.
create function public.my_notifications()
returns table (
  id uuid, kind text, count int, last_actor_name text,
  read_at timestamptz, updated_at timestamptz, post_id uuid, snippet text
)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
begin
  if auth.uid() is null then
    raise exception 'NOT_ALLOWED';
  end if;

  delete from public.notifications n
  where n.user_id = auth.uid()
    and ((n.read_at is not null and n.updated_at < now() - interval '30 days')
      or (n.read_at is null     and n.updated_at < now() - interval '60 days'));

  return query
  select n.id, n.kind, n.count, n.last_actor_name, n.read_at, n.updated_at,
         fp.id,
         coalesce(left(fp.content, 60), '')
  from public.notifications n
  left join public.feed_posts fp on fp.id = n.post_id
  where n.user_id = auth.uid()
  order by n.updated_at desc
  limit 50;
end $$;

-- 12j. Badge count, mark all read, mute toggle. All only for auth.uid().
-- The count leaves out unread rows past 60 days, which my_notifications would delete anyway.
create function public.unread_notification_count() returns int
language sql stable security definer set search_path = '' as $$
  select count(*)::int
  from public.notifications n
  where n.user_id = auth.uid()
    and n.read_at is null
    and n.updated_at >= now() - interval '60 days';
$$;

create function public.mark_notifications_read() returns void
language sql security definer set search_path = '' as $$
  update public.notifications n
  set read_at = now()
  where n.user_id = auth.uid() and n.read_at is null;
$$;

-- Returns true if the post is now muted, false if unmuted. Unmuting always works; muting
-- needs a post the caller can see (NOT_FOUND otherwise, same as a missing post).
create function public.toggle_post_mute(post_id uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'NOT_ALLOWED';
  end if;

  delete from public.notification_mutes m
  where m.user_id = auth.uid() and m.post_id = toggle_post_mute.post_id;
  if found then
    return false;
  end if;

  if not exists (select 1 from public.feed_posts fp where fp.id = toggle_post_mute.post_id) then
    raise exception 'NOT_FOUND';
  end if;
  insert into public.notification_mutes (user_id, post_id)
  values (auth.uid(), toggle_post_mute.post_id)
  on conflict do nothing;
  return true;
end $$;

-- 12k. Grants. Supabase grants new functions to anon directly, so anon is revoked by name.
-- Internal functions: nobody (the definer functions and trigger run as their owner).
revoke execute on function
  public.notify_users(uuid[], text, uuid, text), public.notify_on_comment()
  from public, anon, authenticated;

revoke execute on function
  public.my_notifications(), public.unread_notification_count(),
  public.mark_notifications_read(), public.toggle_post_mute(uuid)
  from public, anon;
grant execute on function
  public.my_notifications(), public.unread_notification_count(),
  public.mark_notifications_read(), public.toggle_post_mute(uuid)
  to authenticated;

commit;
