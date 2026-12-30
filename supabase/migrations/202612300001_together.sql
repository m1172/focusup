-- Vaqtim Together: friends leave short videos together for 14 days, with a group chat.
-- Additive only. Every table is private: no anon or authenticated access. The Edge API calls
-- the functions below with the server role after it has verified the person's token.
-- There is no timer. Each call first "settles" the group: it locks the row and writes every
-- step that was due (start, move, end of a break, finish), so the result depends on the clock
-- and not on who looked when. p_now is an argument only so that tests can move time.
begin;

create table public.together_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 40),
  code text not null unique check (code ~ '^[A-HJKMNP-Z2-9]{8}$'),
  state text not null default 'gathering' check (state in ('gathering', 'active', 'finished', 'closed')),
  starts_at timestamptz not null,
  ends_at timestamptz,
  min_people integer not null check (min_people between 2 and 8),
  moves integer not null default 0 check (moves between 0 and 7),
  -- No foreign key: members point at the group, and settling repairs a missing creator.
  creator_member_id uuid,
  ended_at timestamptz,
  created_at timestamptz not null default now()
);
create index together_groups_open_idx on public.together_groups (state, starts_at);
create index together_groups_ended_idx on public.together_groups (ended_at) where ended_at is not null;

create table public.together_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.together_groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 40),
  -- For the push about the start: the server writes that one text itself.
  locale text not null check (locale in ('uz', 'ru', 'en')),
  utc_offset integer not null check (utc_offset between -840 and 840),
  rules_version text not null check (rules_version ~ '^[a-z0-9.-]{1,32}$'),
  joined_at timestamptz not null,
  left_at timestamptz,
  -- The creator or the team took this person out, so the code no longer works for them.
  removed boolean not null default false,
  muted boolean not null default false,
  protected boolean not null default true,
  reported_at timestamptz not null,
  created_at timestamptz not null default now(),
  unique (group_id, user_id)
);
create unique index together_members_current_idx on public.together_members (user_id) where left_at is null;

create table public.together_messages (
  id bigint generated always as identity primary key,
  group_id uuid not null references public.together_groups(id) on delete cascade,
  member_id uuid references public.together_members(id) on delete cascade,
  client_id uuid,
  kind text not null check (kind in ('text', 'break', 'joined', 'left', 'started', 'moved', 'back', 'finished', 'closed')),
  body text check (char_length(body) between 1 and 500),
  meta jsonb,
  deleted_at timestamptz,
  created_at timestamptz not null,
  check (kind in ('text', 'break') and (body is not null or deleted_at is not null) or kind not in ('text', 'break') and body is null),
  unique (member_id, client_id)
);
create index together_messages_group_idx on public.together_messages (group_id, id);

create table public.together_breaks (
  id uuid primary key,
  member_id uuid not null references public.together_members(id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  ended_at timestamptz,
  created_at timestamptz not null default now()
);
create index together_breaks_member_idx on public.together_breaks (member_id, starts_at);

-- The text is copied, so the team can still read a report after the message or group is gone.
create table public.together_reports (
  id uuid primary key default gen_random_uuid(),
  message_id bigint references public.together_messages(id) on delete set null,
  reporter_id uuid references auth.users(id) on delete set null,
  reported_user_id uuid not null references auth.users(id) on delete cascade,
  body text not null,
  telegram_message_id bigint unique,
  created_at timestamptz not null default now(),
  unique (message_id, reporter_id)
);
create index together_reports_created_idx on public.together_reports (created_at);

create table public.together_blocks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  blocked_user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  unique (user_id, blocked_user_id),
  check (user_id <> blocked_user_id)
);

create table public.together_bans (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

do $$
declare
  name text;
begin
  foreach name in array array['groups', 'members', 'messages', 'breaks', 'reports', 'blocks', 'bans'] loop
    execute format('alter table public.together_%s enable row level security', name);
    execute format('revoke all on public.together_%s from public, anon, authenticated', name);
  end loop;
end;
$$;

-- Writes one line of the chat. Callers hold the group's row lock, so ids follow commit order
-- and "messages after <id>" never skips one. A step written late keeps the chat in time order.
create function api_private.together_line(p_group uuid, p_member uuid, p_kind text, p_at timestamptz, p_meta jsonb default null)
returns void language sql security definer set search_path = ''
as $$
  insert into public.together_messages (group_id, member_id, kind, meta, created_at) values (p_group, p_member, p_kind, p_meta,
    greatest(p_at, (select created_at from public.together_messages where group_id = p_group order by id desc limit 1)));
$$;

-- Locks the group and brings it up to date, always taking the earliest step that is due.
-- Null when there is no such group, or when it ended 30 days ago: then it is deleted here, whoever asked.
create function api_private.together_settle(p_group uuid, p_now timestamptz)
returns public.together_groups language plpgsql security definer set search_path = ''
as $$
declare
  g public.together_groups;
  due public.together_breaks;
  people integer;
begin
  select * into g from public.together_groups where id = p_group for update;
  if not found then return null; end if;
  loop
    if g.state = 'gathering' then
      exit when g.starts_at > p_now;
      select count(*) into people from public.together_members where group_id = g.id and left_at is null;
      if people >= g.min_people then
        perform api_private.together_line(g.id, null, 'started', g.starts_at);
        g.state := 'active'; g.ends_at := g.starts_at + interval '14 days';
      elsif g.moves < 7 then
        perform api_private.together_line(g.id, null, 'moved', g.starts_at, jsonb_build_object('startsAt', g.starts_at + interval '24 hours'));
        g.starts_at := g.starts_at + interval '24 hours'; g.moves := g.moves + 1;
      else
        perform api_private.together_line(g.id, null, 'closed', g.starts_at);
        g.state := 'closed'; g.ended_at := g.starts_at;
      end if;
    else
      select b.* into due from public.together_breaks b join public.together_members m on m.id = b.member_id
        where m.group_id = g.id and b.ended_at is null and b.ends_at <= p_now order by b.ends_at, b.id limit 1;
      if g.state = 'active' and g.ends_at <= p_now and (due.id is null or due.ends_at > g.ends_at) then
        perform api_private.together_line(g.id, null, 'finished', g.ends_at);
        g.state := 'finished'; g.ended_at := g.ends_at;
      elsif due.id is not null then
        update public.together_breaks set ended_at = ends_at where id = due.id;
        perform api_private.together_line(g.id, due.member_id, 'back', due.ends_at);
      else
        exit;
      end if;
    end if;
  end loop;
  if g.ended_at <= p_now - interval '30 days' then
    delete from public.together_groups where id = g.id;
    return null;
  end if;
  if not exists (select 1 from public.together_members where id = g.creator_member_id and group_id = g.id and left_at is null) then
    g.creator_member_id := coalesce((select id from public.together_members where group_id = g.id and left_at is null order by joined_at, id limit 1), g.creator_member_id);
  end if;
  update public.together_groups set state = g.state, starts_at = g.starts_at, ends_at = g.ends_at, moves = g.moves, ended_at = g.ended_at, creator_member_id = g.creator_member_id
    where id = g.id and (state, starts_at, ends_at, moves, ended_at, creator_member_id) is distinct from (g.state, g.starts_at, g.ends_at, g.moves, g.ended_at, g.creator_member_id);
  return g;
end;
$$;

create function api_private.together_drop_empty(p_group uuid)
returns void language sql security definer set search_path = ''
as $$
  delete from public.together_groups g where g.id = p_group
    and not exists (select 1 from public.together_members m where m.group_id = g.id and m.left_at is null);
$$;

-- Deleting an account removes the membership; a group nobody is in goes with it.
create function api_private.together_member_deleted()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  perform api_private.together_drop_empty(old.group_id);
  return null;
end;
$$;
create trigger together_member_deleted after delete on public.together_members
  for each row execute function api_private.together_member_deleted();

-- However someone goes, their break ends with them, silently: nobody "comes back" to a group they left.
create function api_private.together_member_left()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  update public.together_breaks set ended_at = greatest(starts_at, least(ends_at, new.left_at)) where member_id = new.id and ended_at is null;
  return null;
end;
$$;
create trigger together_member_left after update of left_at on public.together_members
  for each row when (old.left_at is null and new.left_at is not null) execute function api_private.together_member_left();

create function api_private.together_message_json(m public.together_messages)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('id', m.id, 'clientId', m.client_id, 'memberId', m.member_id,
    'name', (select display_name from public.together_members where id = m.member_id),
    'kind', m.kind, 'body', m.body, 'startsAt', m.meta->'startsAt', 'createdAt', m.created_at);
$$;

-- Deleted by the team, or written by someone this person blocked. System lines always show.
create function api_private.together_hidden(p_user uuid, m public.together_messages)
returns boolean language sql stable security definer set search_path = ''
as $$
  select m.deleted_at is not null or m.kind in ('text', 'break') and exists (select 1 from public.together_members a
    join public.together_blocks b on b.blocked_user_id = a.user_id where a.id = m.member_id and b.user_id = p_user);
$$;

-- What one person sees: TogetherView in src/services/together/types.ts.
create function api_private.together_view(p_user uuid, p_after bigint, p_now timestamptz)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  me public.together_members;
  g public.together_groups;
  ids bigint[];
begin
  select * into me from public.together_members where user_id = p_user and left_at is null;
  if me.id is not null then g := api_private.together_settle(me.group_id, p_now); end if;
  if g.id is null then
    return jsonb_build_object('serverTime', p_now, 'group', null, 'me', null, 'people', '[]'::jsonb, 'messages', '[]'::jsonb, 'cursor', 0, 'more', false, 'deletedIds', '[]'::jsonb, 'blocks', '[]'::jsonb);
  end if;
  -- Up to 100 at a time: the newest ones first, then whatever came after the last one the phone has.
  if p_after = 0 then
    select array_agg(id order by id) into ids from (select id from public.together_messages where group_id = g.id order by id desc limit 100) page;
  else
    select array_agg(id order by id) into ids from (select id from public.together_messages where group_id = g.id and id > p_after order by id limit 100) page;
  end if;
  return jsonb_build_object(
    'serverTime', p_now,
    'group', jsonb_build_object('id', g.id, 'name', g.name, 'code', case when g.state = 'gathering' then g.code end, 'state', g.state,
      'startsAt', g.starts_at, 'endsAt', g.ends_at, 'minPeople', g.min_people, 'moves', g.moves, 'creatorMemberId', g.creator_member_id),
    'me', jsonb_build_object('memberId', me.id, 'muted', me.muted),
    'people', (select coalesce(jsonb_agg(jsonb_build_object('memberId', m.id, 'name', m.display_name,
        'status', case when b.ends_at is not null then 'break' when m.reported_at < p_now - interval '48 hours' then 'unseen' when not m.protected then 'unprotected' else 'in' end,
        'breakEndsAt', b.ends_at, 'breaks', (select count(*) from public.together_breaks where member_id = m.id)) order by m.joined_at, m.id), '[]'::jsonb)
      from public.together_members m left join lateral (select ends_at from public.together_breaks where member_id = m.id and ended_at is null order by starts_at desc limit 1) b on true
      where m.group_id = g.id and (m.left_at is null or g.state = 'finished' and m.left_at >= g.ended_at)),
    'messages', (select coalesce(jsonb_agg(api_private.together_message_json(m) order by m.id), '[]'::jsonb) from public.together_messages m where m.id = any(ids) and not api_private.together_hidden(p_user, m)),
    'cursor', coalesce(ids[cardinality(ids)], p_after),
    'more', case when ids is null then false when p_after = 0 then exists (select 1 from public.together_messages where group_id = g.id and id < ids[1])
      else exists (select 1 from public.together_messages where group_id = g.id and id > ids[cardinality(ids)]) end,
    'deletedIds', (select coalesce(jsonb_agg(id order by id), '[]'::jsonb) from (select id from public.together_messages where group_id = g.id and deleted_at is not null order by id desc limit 100) gone),
    'blocks', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name) order by created_at, id), '[]'::jsonb) from public.together_blocks where user_id = p_user));
end;
$$;

-- Finishes what nobody opened, then deletes what is too old, a few rows per call. It runs last in its callers and
-- skips locked rows, so it never waits for anyone.
create function api_private.together_cleanup(p_now timestamptz)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  overdue uuid;
begin
  for overdue in select id from public.together_groups where state = 'gathering' and starts_at < p_now or state = 'active' and ends_at < p_now
    order by starts_at limit 20 for update skip locked loop
    perform api_private.together_settle(overdue, p_now);
  end loop;
  delete from public.together_groups where id in (select id from public.together_groups where ended_at <= p_now - interval '30 days' order by ended_at limit 20 for update skip locked);
  delete from public.together_reports where id in (select id from public.together_reports where created_at <= p_now - interval '90 days' order by created_at limit 50 for update skip locked);
end;
$$;

-- This person's current membership, with its group locked and up to date.
create function api_private.together_me(p_user uuid, p_group uuid, p_now timestamptz)
returns public.together_members language plpgsql security definer set search_path = ''
as $$
declare
  me public.together_members;
begin
  select * into me from public.together_members where user_id = p_user and left_at is null and (p_group is null or group_id = p_group);
  if me.id is not null then
    perform api_private.together_settle(me.group_id, p_now);
    -- Read again: they may have been removed while this call waited for the lock.
    select * into me from public.together_members where id = me.id and left_at is null;
  end if;
  if me.id is null then raise exception 'TOGETHER_NOT_MEMBER'; end if;
  return me;
end;
$$;

-- Who gets a push about something this person wrote.
create function api_private.together_tokens(me public.together_members)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(t.token order by t.token), '[]'::jsonb) from public.together_members m join public.support_push_tokens t on t.user_id = m.user_id
    where m.group_id = me.group_id and m.left_at is null and m.id <> me.id and not m.muted
      and not exists (select 1 from public.together_blocks b where b.user_id = m.user_id and b.blocked_user_id = me.user_id);
$$;

-- Saves a text once per client id; the second value says whether it is new.
create function api_private.together_write(me public.together_members, p_kind text, p_client uuid, p_body text, p_now timestamptz)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  saved public.together_messages;
  fresh boolean := true;
begin
  insert into public.together_messages (group_id, member_id, client_id, kind, body, created_at)
    values (me.group_id, me.id, p_client, p_kind, p_body, greatest(p_now, (select created_at from public.together_messages where group_id = me.group_id order by id desc limit 1)))
    on conflict (member_id, client_id) do nothing returning * into saved;
  if saved.id is null then
    fresh := false;
    select * into saved from public.together_messages where member_id = me.id and client_id = p_client;
  end if;
  return jsonb_build_object('message', api_private.together_message_json(saved), 'senderName', me.display_name, 'tokens', case when fresh then api_private.together_tokens(me) else '[]'::jsonb end);
end;
$$;

-- One group at a time. A finished or closed group does not hold anyone: its membership ends quietly here.
-- The lock makes two taps, or two phones, take turns.
create function api_private.together_free_user(p_user uuid, p_now timestamptz)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  me public.together_members;
  g public.together_groups;
begin
  perform pg_advisory_xact_lock(hashtextextended('together:' || p_user::text, 0));
  if exists (select 1 from public.together_bans where user_id = p_user) then raise exception 'TOGETHER_BANNED'; end if;
  select * into me from public.together_members where user_id = p_user and left_at is null;
  if me.id is null then return; end if;
  g := api_private.together_settle(me.group_id, p_now);
  if g.state in ('gathering', 'active') then raise exception 'TOGETHER_ALREADY_IN_GROUP'; end if;
  update public.together_members set left_at = p_now where id = me.id;
  perform api_private.together_drop_empty(g.id);
end;
$$;

create function public.together_create(p_user uuid, p_display_name text, p_name text, p_starts_at timestamptz, p_min_people integer, p_code text, p_locale text, p_utc_offset integer, p_rules_version text, p_now timestamptz default now())
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  new_group uuid;
  new_member uuid;
  result jsonb;
begin
  perform api_private.together_free_user(p_user, p_now);
  if p_starts_at <= p_now or p_starts_at > p_now + interval '15 days' then raise exception 'TOGETHER_START_INVALID'; end if;
  insert into public.together_groups (name, code, starts_at, min_people) values (btrim(p_name), p_code, p_starts_at, p_min_people) returning id into new_group;
  insert into public.together_members (group_id, user_id, display_name, locale, utc_offset, rules_version, joined_at, reported_at)
    values (new_group, p_user, btrim(p_display_name), p_locale, p_utc_offset, p_rules_version, p_now, p_now) returning id into new_member;
  update public.together_groups set creator_member_id = new_member where id = new_group;
  result := api_private.together_view(p_user, 0, p_now);
  perform api_private.together_cleanup(p_now);
  return result;
end;
$$;

-- The group a code opens for this person, locked and up to date.
create function api_private.together_by_code(p_user uuid, p_code text, p_now timestamptz)
returns public.together_groups language plpgsql security definer set search_path = ''
as $$
declare
  g public.together_groups;
begin
  g := api_private.together_settle((select id from public.together_groups where code = p_code), p_now);
  if g.id is null or g.state <> 'gathering' then raise exception 'TOGETHER_CODE_INVALID'; end if;
  if exists (select 1 from public.together_members where group_id = g.id and user_id = p_user and removed)
    or exists (select 1 from public.together_blocks b join public.together_members c on c.user_id = b.user_id where c.id = g.creator_member_id and b.blocked_user_id = p_user)
  then raise exception 'TOGETHER_CANNOT_JOIN'; end if;
  if (select count(*) from public.together_members where group_id = g.id and left_at is null and user_id <> p_user) >= 8 then raise exception 'TOGETHER_FULL'; end if;
  return g;
end;
$$;

create function public.together_invite(p_user uuid, p_code text, p_now timestamptz default now())
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  g public.together_groups;
begin
  g := api_private.together_by_code(p_user, p_code, p_now);
  return jsonb_build_object('name', g.name, 'creatorName', (select display_name from public.together_members where id = g.creator_member_id), 'startsAt', g.starts_at,
    'people', (select count(*) from public.together_members where group_id = g.id and left_at is null), 'minPeople', g.min_people);
end;
$$;

create function public.together_join(p_user uuid, p_display_name text, p_code text, p_locale text, p_utc_offset integer, p_rules_version text, p_now timestamptz default now())
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  g public.together_groups;
  member uuid;
  ready jsonb;
  result jsonb;
begin
  perform api_private.together_free_user(p_user, p_now);
  g := api_private.together_by_code(p_user, p_code, p_now);
  insert into public.together_members (group_id, user_id, display_name, locale, utc_offset, rules_version, joined_at, reported_at)
    values (g.id, p_user, btrim(p_display_name), p_locale, p_utc_offset, p_rules_version, p_now, p_now)
    on conflict (group_id, user_id) do update set display_name = excluded.display_name, locale = excluded.locale, utc_offset = excluded.utc_offset,
      rules_version = excluded.rules_version, joined_at = excluded.joined_at, reported_at = excluded.reported_at, left_at = null, protected = true
    returning id into member;
  perform api_private.together_line(g.id, member, 'joined', p_now);
  if (select count(*) from public.together_members where group_id = g.id and left_at is null) = g.min_people then
    select jsonb_build_object('name', g.name, 'startsAt', g.starts_at, 'targets', jsonb_agg(jsonb_build_object('locale', m.locale, 'utcOffset', m.utc_offset,
      'tokens', (select coalesce(jsonb_agg(t.token order by t.token), '[]'::jsonb) from public.support_push_tokens t where t.user_id = m.user_id)) order by m.joined_at, m.id))
      into ready from public.together_members m where m.group_id = g.id and m.left_at is null and not m.muted;
  end if;
  result := jsonb_build_object('view', api_private.together_view(p_user, 0, p_now), 'ready', ready);
  perform api_private.together_cleanup(p_now);
  return result;
end;
$$;

create function public.together_leave(p_user uuid, p_group uuid, p_now timestamptz default now())
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  member uuid;
begin
  -- Settling comes first: a start that was due still counts this person.
  perform api_private.together_settle(p_group, p_now);
  update public.together_members set left_at = p_now where group_id = p_group and user_id = p_user and left_at is null returning id into member;
  if member is null then return null; end if;
  perform api_private.together_line(p_group, member, 'left', p_now);
  perform api_private.together_settle(p_group, p_now);
  perform api_private.together_drop_empty(p_group);
  return null;
end;
$$;

create function public.together_state(p_user uuid, p_after bigint, p_now timestamptz default now())
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  result jsonb := api_private.together_view(p_user, p_after, p_now);
begin
  perform api_private.together_cleanup(p_now);
  return result;
end;
$$;

create function public.together_send(p_user uuid, p_client uuid, p_body text, p_now timestamptz default now())
returns jsonb language sql security definer set search_path = ''
as $$ select api_private.together_write(api_private.together_me(p_user, null, p_now), 'text', p_client, p_body, p_now); $$;

create function public.together_older(p_user uuid, p_before bigint, p_now timestamptz default now())
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  me public.together_members := api_private.together_me(p_user, null, p_now);
  ids bigint[];
begin
  select array_agg(id order by id) into ids from (select id from public.together_messages where group_id = me.group_id and id < p_before order by id desc limit 100) page;
  return jsonb_build_object(
    'messages', (select coalesce(jsonb_agg(api_private.together_message_json(m) order by m.id), '[]'::jsonb) from public.together_messages m where m.id = any(ids) and not api_private.together_hidden(p_user, m)),
    'more', ids is not null and exists (select 1 from public.together_messages where group_id = me.group_id and id < ids[1]));
end;
$$;

-- The phone's own yes or no: is at least one real app blocked? Without a group it does nothing.
create function public.together_status(p_user uuid, p_protected boolean, p_now timestamptz default now())
returns jsonb language plpgsql security definer set search_path = ''
as $$
begin
  update public.together_members set protected = p_protected, reported_at = p_now where user_id = p_user and left_at is null;
  perform api_private.together_cleanup(p_now);
  return null;
end;
$$;

-- The phone has already opened the app and says how long ago, because its clock may be wrong and it may have been offline.
create function public.together_break(p_user uuid, p_group uuid, p_break uuid, p_seconds_ago integer, p_body text, p_now timestamptz default now())
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  me public.together_members := api_private.together_me(p_user, p_group, p_now);
  g public.together_groups;
  starts timestamptz;
  result jsonb;
begin
  if exists (select 1 from public.together_breaks where id = p_break and member_id = me.id) then
    return api_private.together_write(me, 'break', p_break, p_body, p_now);
  end if;
  select * into g from public.together_groups where id = me.group_id;
  starts := greatest(p_now - make_interval(secs => greatest(p_seconds_ago, 0)), g.starts_at);
  if g.state not in ('active', 'finished') or starts >= g.ends_at then raise exception 'TOGETHER_NOT_ACTIVE'; end if;
  if exists (select 1 from public.together_breaks where member_id = me.id and starts < coalesce(ended_at, ends_at) and starts + interval '24 hours' > starts_at) then
    raise exception 'TOGETHER_BREAK_RUNNING';
  end if;
  insert into public.together_breaks (id, member_id, starts_at, ends_at) values (p_break, me.id, starts, starts + interval '24 hours');
  update public.together_members set reported_at = p_now where id = me.id;
  result := api_private.together_write(me, 'break', p_break, p_body, p_now);
  perform api_private.together_settle(me.group_id, p_now);
  return result;
end;
$$;

create function public.together_back(p_user uuid, p_group uuid, p_break uuid, p_seconds_ago integer, p_now timestamptz default now())
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  me public.together_members := api_private.together_me(p_user, p_group, p_now);
begin
  update public.together_breaks set ended_at = greatest(starts_at, p_now - make_interval(secs => greatest(p_seconds_ago, 0)))
    where id = p_break and member_id = me.id and ended_at is null;
  if found then
    update public.together_members set reported_at = p_now where id = me.id;
    perform api_private.together_line(me.group_id, me.id, 'back', p_now);
  end if;
  return null;
end;
$$;

create function public.together_remove(p_user uuid, p_member uuid, p_now timestamptz default now())
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  me public.together_members := api_private.together_me(p_user, null, p_now);
begin
  if not exists (select 1 from public.together_groups where id = me.group_id and creator_member_id = me.id) then raise exception 'TOGETHER_NOT_CREATOR'; end if;
  update public.together_members set left_at = p_now, removed = true where id = p_member and id <> me.id and group_id = me.group_id and left_at is null;
  if not found then raise exception 'TOGETHER_NOT_MEMBER'; end if;
  perform api_private.together_line(me.group_id, p_member, 'left', p_now);
  return null;
end;
$$;

create function public.together_mute(p_user uuid, p_muted boolean)
returns jsonb language plpgsql security definer set search_path = ''
as $$
begin
  update public.together_members set muted = p_muted where user_id = p_user and left_at is null;
  if not found then raise exception 'TOGETHER_NOT_MEMBER'; end if;
  return null;
end;
$$;

create function public.together_block(p_user uuid, p_member uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  other public.together_members;
begin
  select o.* into other from public.together_members o join public.together_members me on me.group_id = o.group_id
    where me.user_id = p_user and me.left_at is null and o.id = p_member and o.user_id <> p_user;
  if other.id is null then raise exception 'TOGETHER_NOT_MEMBER'; end if;
  insert into public.together_blocks (user_id, blocked_user_id, name) values (p_user, other.user_id, other.display_name) on conflict (user_id, blocked_user_id) do nothing;
  return null;
end;
$$;

create function public.together_unblock(p_user uuid, p_block uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.together_blocks where id = p_block and user_id = p_user;
  return null;
end;
$$;

-- Keeps a copy of the text. Reporting the same message again returns the same report, so a failed post can be retried.
create function public.together_report(p_user uuid, p_message bigint, p_now timestamptz default now())
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  me public.together_members := api_private.together_me(p_user, null, p_now);
  message public.together_messages;
  author public.together_members;
  report public.together_reports;
begin
  select * into message from public.together_messages where id = p_message and group_id = me.group_id and member_id <> me.id and kind in ('text', 'break') and deleted_at is null;
  if message.id is null then raise exception 'TOGETHER_MESSAGE_NOT_FOUND'; end if;
  select * into author from public.together_members where id = message.member_id;
  insert into public.together_reports (message_id, reporter_id, reported_user_id, body, created_at) values (message.id, p_user, author.user_id, message.body, p_now) on conflict (message_id, reporter_id) do nothing;
  select * into report from public.together_reports where message_id = message.id and reporter_id = p_user;
  return jsonb_build_object('reportId', report.id, 'posted', report.telegram_message_id is not null, 'body', report.body,
    'reporterName', me.display_name, 'reportedName', author.display_name, 'groupName', (select name from public.together_groups where id = me.group_id));
end;
$$;

create function public.together_report_posted(p_report uuid, p_telegram bigint)
returns jsonb language plpgsql security definer set search_path = ''
as $$
begin
  update public.together_reports set telegram_message_id = p_telegram where id = p_report and telegram_message_id is null;
  return null;
end;
$$;

-- The team's answer to a report in Telegram. Null means this post is not a report.
create function public.together_moderate(p_telegram bigint, p_action text, p_now timestamptz default now())
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  report public.together_reports;
  member public.together_members;
begin
  select * into report from public.together_reports where telegram_message_id = p_telegram;
  if report.id is null then return null; end if;
  if p_action not in ('delete', 'ban') then return jsonb_build_object('result', 'help'); end if;
  update public.together_messages set deleted_at = p_now, body = null where id = report.message_id and deleted_at is null;
  if p_action = 'delete' then return jsonb_build_object('result', 'deleted'); end if;
  -- The same lock as create and join, so a ban cannot miss a group they are joining right now.
  perform pg_advisory_xact_lock(hashtextextended('together:' || report.reported_user_id::text, 0));
  insert into public.together_bans (user_id) values (report.reported_user_id) on conflict do nothing;
  select * into member from public.together_members where user_id = report.reported_user_id and left_at is null;
  if member.id is not null then
    perform api_private.together_settle(member.group_id, p_now);
    -- Nothing to do when the group was old enough to be deleted just now.
    update public.together_members set left_at = p_now, removed = true where id = member.id;
    if found then
      perform api_private.together_line(member.group_id, member.id, 'left', p_now);
      perform api_private.together_settle(member.group_id, p_now);
      perform api_private.together_drop_empty(member.group_id);
    end if;
  end if;
  return jsonb_build_object('result', 'banned');
end;
$$;

create function public.together_export(p_user uuid)
returns jsonb language sql security definer set search_path = ''
as $$
  select jsonb_build_object(
    'groups', (select coalesce(jsonb_agg(jsonb_build_object('name', g.name, 'state', g.state, 'startsAt', g.starts_at, 'displayName', m.display_name, 'joinedAt', m.joined_at, 'leftAt', m.left_at) order by m.joined_at, m.id), '[]'::jsonb)
      from public.together_members m join public.together_groups g on g.id = m.group_id where m.user_id = p_user),
    'messages', (select coalesce(jsonb_agg(jsonb_build_object('kind', t.kind, 'body', t.body, 'createdAt', t.created_at) order by t.id), '[]'::jsonb)
      from public.together_messages t join public.together_members m on m.id = t.member_id where m.user_id = p_user and t.body is not null),
    'breaks', (select coalesce(jsonb_agg(jsonb_build_object('startsAt', b.starts_at, 'endsAt', coalesce(b.ended_at, b.ends_at)) order by b.starts_at), '[]'::jsonb)
      from public.together_breaks b join public.together_members m on m.id = b.member_id where m.user_id = p_user));
$$;

-- The server role may call the public functions; nobody may call the private ones directly.
do $$
declare
  fn record;
begin
  for fn in select p.oid::regprocedure::text as name, n.nspname as space from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'api_private') and p.proname like 'together\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated', fn.name);
    if fn.space = 'public' then execute format('grant execute on function %s to service_role', fn.name); end if;
  end loop;
end;
$$;

commit;
