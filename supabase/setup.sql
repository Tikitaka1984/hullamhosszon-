-- Egy hullámhosszon! – adatbázis-beállítás (Supabase → SQL Editor)
-- 1) Futtassa le a teljes fájlt.
-- 2) Utána külön futtassa (saját, legalább 12 karakteres jelmondattal):
--      select hh.set_teacher_password('IDE-A-SAJAT-JELMONDAT');

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

-- A táblák privát sémában vannak: a böngészőből közvetlenül nem érhetők el.
create schema if not exists hh;
revoke all on schema hh from public;

create table if not exists hh.settings (
  id boolean primary key default true check (id),
  teacher_hash text not null
);

create table if not exists hh.rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  host_token uuid not null unique default gen_random_uuid(),
  display_token uuid not null unique default gen_random_uuid(),
  phase text not null default 'lobby'
    check (phase in ('lobby','answering','review','result','finished')),
  mode text not null,
  answer_seconds int not null check (answer_seconds between 10 and 60),
  round_no int not null default 0,
  valid_rounds int not null default 0,
  question text,
  used text[] not null default '{}',
  deadline timestamptz,
  sheep uuid,
  result jsonb,
  winners uuid[] not null default '{}',
  end_reason text,
  last_activity timestamptz not null default now()
);

create table if not exists hh.players (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references hh.rooms(id) on delete cascade,
  token uuid not null unique default gen_random_uuid(),
  nickname text not null,
  score int not null default 0,
  active boolean not null default true,
  seq bigint generated always as identity
);
create unique index if not exists players_nick
  on hh.players (room_id, lower(nickname)) where active;

create table if not exists hh.answers (
  id bigint generated always as identity primary key,
  room_id uuid not null references hh.rooms(id) on delete cascade,
  round_no int not null,
  player_id uuid not null references hh.players(id) on delete cascade,
  body text not null,
  norm text not null,
  group_no bigint not null,
  hidden boolean not null default false,
  awarded boolean not null default false,
  unique (room_id, round_no, player_id)
);

create or replace function hh.set_teacher_password(p text) returns text
language plpgsql set search_path = '' as $$
begin
  if p is null or length(p) < 12 or p = 'IDE-A-SAJAT-JELMONDAT' then
    raise exception 'Adjon meg saját, legalább 12 karakteres jelmondatot.';
  end if;
  insert into hh.settings(id, teacher_hash)
  values (true, extensions.crypt(p, extensions.gen_salt('bf', 10)))
  on conflict (id) do update set teacher_hash = excluded.teacher_hash;
  return 'A tanári jelmondat beállítva.';
end $$;

create or replace function hh.clean(p text) returns text
language sql immutable set search_path = '' as $$
  select btrim(regexp_replace(regexp_replace(normalize(coalesce(p,''), NFC),
    '[[:cntrl:]]', ' ', 'g'), '\s+', ' ', 'g'))
$$;

create or replace function hh.eff_phase(r hh.rooms) returns text
language sql stable set search_path = '' as $$
  select case when r.phase = 'answering' and now() > r.deadline + interval '1 second'
              then 'review' else r.phase end
$$;

create or replace function hh.host_room(p_token uuid) returns hh.rooms
language plpgsql set search_path = '' as $$
declare r hh.rooms;
begin
  select * into r from hh.rooms where host_token = p_token for update;
  if not found then raise exception 'NINCS_SZOBA'; end if;
  update hh.rooms set last_activity = now() where id = r.id;
  return r;
end $$;

-- Jóváhagyott / jóváhagyásra váró válaszcsoportok, nevek nélkül
create or replace function hh.groups_public(p_room uuid, p_round int) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('label', label, 'count', n, 'point', pt)
                  order by n desc, label), '[]'::jsonb)
  from (
    -- a felirat a csoport leggyakoribb írásmódja, egyenlőségnél a korábban beérkezett
    select (array_agg(v.body order by v.c desc, v.first_id))[1] as label,
           sum(v.c)::int as n, bool_or(v.pt) as pt
    from (
      select a.group_no, a.body, count(*) as c, min(a.id) as first_id, bool_or(a.awarded) as pt
      from hh.answers a join hh.players p on p.id = a.player_id and p.active
      where a.room_id = p_room and a.round_no = p_round and not a.hidden
      group by a.group_no, a.body
    ) v
    group by v.group_no
  ) g
$$;

create or replace function hh.winner_names(r hh.rooms) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(nickname order by nickname), '[]'::jsonb)
  from hh.players where id = any(r.winners)
$$;

---------------------------------------------------------------- Tanár

-- A mode mező a régi classic, r5 és r10 értékeket is elfogadja.
create or replace function hh.limits(m text) returns int[]
language plpgsql immutable set search_path = '' as $$
begin
  if m = 'classic' then return array[0,8]; end if;
  if m ~ '^r([1-9]|[1-4][0-9]|50)$' then return array[substr(m,2)::int,0]; end if;
  if m ~ '^p([1-9]|[12][0-9]|30)$' then return array[0,substr(m,2)::int]; end if;
  if m ~ '^c([1-9]|[1-4][0-9]|50)-([1-9]|[12][0-9]|30)$' then
    return array[split_part(substr(m,2),'-',1)::int,split_part(m,'-',2)::int];
  end if;
  raise exception 'Érvénytelen játékmód. A körszám 1–50, a ponthatár 1–30 lehet.';
end $$;

alter table hh.rooms drop constraint if exists rooms_mode_check;
alter table hh.rooms add constraint rooms_mode_check check (hh.limits(mode) is not null);

create or replace function public.eh_host_limits(p_token uuid, p_round int, p_previous text, p_mode text)
returns void language plpgsql security definer set search_path = '' as $$
declare r hh.rooms; a int[]; b int[];
begin
  r := hh.host_room(p_token);
  if r.phase <> 'result' or r.round_no is distinct from p_round or r.mode is distinct from p_previous then
    raise exception 'A játék állapota megváltozott. Csak két kör között lehet módosítani.';
  end if;
  a := hh.limits(r.mode);
  b := hh.limits(p_mode);
  if (a[1]=0) <> (b[1]=0) or (a[2]=0) <> (b[2]=0) then
    raise exception 'Játék közben a mód nem változhat.';
  end if;
  if b[1] > 0 and b[1] <= r.valid_rounds then
    raise exception 'A körszám legyen nagyobb a teljesített körök számánál.';
  end if;
  if b[2] < a[2] and exists(select from hh.players where room_id=r.id and active and score >= b[2]) then
    raise exception 'Az új ponthatár legyen nagyobb az éllovas pontszámánál.';
  end if;
  update hh.rooms set mode=p_mode where id=r.id;
end $$;

create or replace function public.eh_create_room(p_password text, p_mode text, p_seconds int)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare h text; c text; r hh.rooms; abc constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  select teacher_hash into h from hh.settings;
  if h is null then raise exception 'A tanári jelmondat még nincs beállítva.'; end if;
  if extensions.crypt(coalesce(p_password,''), h) <> h then
    perform pg_sleep(1);
    raise exception 'Hibás tanári jelmondat.';
  end if;
  -- 24 órája nem használt szobák törlése (játékosokkal, válaszokkal együtt)
  delete from hh.rooms where last_activity < now() - interval '24 hours';
  loop
    select string_agg(substr(abc, 1 + (get_byte(b, i) % 32), 1), '') into c
    from (select extensions.gen_random_bytes(6) as b) x, generate_series(0,5) i;
    exit when not exists (select 1 from hh.rooms where code = c);
  end loop;
  insert into hh.rooms(code, mode, answer_seconds) values (c, p_mode, p_seconds) returning * into r;
  return jsonb_build_object('code', r.code, 'host_token', r.host_token, 'display_token', r.display_token);
end $$;

create or replace function public.eh_host_state(p_token uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r hh.rooms; ph text;
begin
  select * into r from hh.rooms where host_token = p_token;
  if not found then raise exception 'NINCS_SZOBA'; end if;
  ph := hh.eff_phase(r);
  return jsonb_build_object(
    'leader_score', (select coalesce(max(score),0) from hh.players where room_id=r.id and active),
    'code', r.code, 'display_token', r.display_token, 'phase', ph, 'mode', r.mode,
    'round', r.round_no, 'valid_rounds', r.valid_rounds, 'question', r.question,
    'used', to_jsonb(r.used), 'result', r.result, 'end_reason', r.end_reason,
    'remaining', greatest(0, ceil(extract(epoch from r.deadline - now()))),
    'winners', hh.winner_names(r),
    'players', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'nickname', p.nickname,
                  'score', p.score, 'sheep', p.id is not distinct from r.sheep,
                  'answered', exists(select 1 from hh.answers a where a.player_id = p.id and a.round_no = r.round_no))
                  order by p.score desc, p.seq), '[]'::jsonb)
                from hh.players p where p.room_id = r.id and p.active),
    -- a nyers válaszokat a tanár is csak a lezárás után kapja meg
    'answers', case when ph = 'review' then
        (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'group', a.group_no, 'text', a.body,
            'hidden', a.hidden, 'nickname', p.nickname,
            'similar', regexp_replace(translate(a.norm, 'áéíóöőúüű', 'aeiooouuu'), '[^a-z0-9]', '', 'g'))
            order by a.group_no, a.id), '[]'::jsonb)
         from hh.answers a join hh.players p on p.id = a.player_id and p.active
         where a.room_id = r.id and a.round_no = r.round_no) else '[]'::jsonb end,
    'groups', case when ph in ('result','finished') and r.result->>'status' <> 'skipped'
                   then hh.groups_public(r.id, r.round_no) else '[]'::jsonb end
  );
end $$;

create or replace function public.eh_host_next(p_token uuid, p_round int, p_qid text, p_question text)
returns void language plpgsql security definer set search_path = '' as $$
declare r hh.rooms; q text := hh.clean(p_question);
begin
  r := hh.host_room(p_token);
  if r.round_no <> p_round or r.phase not in ('lobby','result') then return; end if;
  if (select count(*) from hh.players where room_id = r.id and active) < 4 then
    raise exception 'Legalább 4 játékos szükséges.';
  end if;
  if p_qid = any(r.used) then raise exception 'Ez a kérdés már szerepelt.'; end if;
  if length(q) not between 3 and 200 then raise exception 'Hibás kérdésszöveg.'; end if;
  update hh.rooms set phase = 'answering', round_no = round_no + 1, question = q,
    used = array_append(used, p_qid), result = null,
    deadline = now() + make_interval(secs => answer_seconds)
  where id = r.id;
end $$;

create or replace function public.eh_host_close(p_token uuid, p_round int)
returns void language plpgsql security definer set search_path = '' as $$
declare r hh.rooms;
begin
  r := hh.host_room(p_token);
  if r.round_no = p_round and r.phase = 'answering' then
    update hh.rooms set phase = 'review' where id = r.id;
  end if;
end $$;

create or replace function public.eh_host_skip(p_token uuid, p_round int)
returns void language plpgsql security definer set search_path = '' as $$
declare r hh.rooms;
begin
  r := hh.host_room(p_token);
  if r.round_no = p_round and r.phase in ('answering','review') then
    update hh.rooms set phase = 'result', result = '{"status":"skipped"}' where id = r.id;
  end if;
end $$;

-- Moderálás: összevonás, külön csoportba tétel, elrejtés
create or replace function public.eh_host_merge(p_token uuid, p_round int, p_groups bigint[])
returns void language plpgsql security definer set search_path = '' as $$
declare r hh.rooms;
begin
  r := hh.host_room(p_token);
  if r.round_no <> p_round or hh.eff_phase(r) <> 'review' then raise exception 'Most nem moderálható.'; end if;
  update hh.answers set group_no = (select min(x) from unnest(p_groups) x)
  where room_id = r.id and round_no = p_round and group_no = any(p_groups);
  update hh.rooms set phase = 'review' where id = r.id;
end $$;

create or replace function public.eh_host_split(p_token uuid, p_round int, p_answer bigint)
returns void language plpgsql security definer set search_path = '' as $$
declare r hh.rooms; g bigint;
begin
  r := hh.host_room(p_token);
  if r.round_no <> p_round or hh.eff_phase(r) <> 'review' then raise exception 'Most nem moderálható.'; end if;
  select greatest(max(group_no), max(id)) + 1 into g from hh.answers where room_id = r.id and round_no = p_round;
  update hh.answers set group_no = g where id = p_answer and room_id = r.id and round_no = p_round;
  update hh.rooms set phase = 'review' where id = r.id;
end $$;

create or replace function public.eh_host_hide(p_token uuid, p_round int, p_answer bigint, p_hidden boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare r hh.rooms;
begin
  r := hh.host_room(p_token);
  if r.round_no <> p_round or hh.eff_phase(r) <> 'review' then raise exception 'Most nem moderálható.'; end if;
  update hh.answers set hidden = p_hidden where id = p_answer and room_id = r.id and round_no = p_round;
  update hh.rooms set phase = 'review' where id = r.id;
end $$;

-- Pontozás. Sorrend: 1) pont, 2) bárány, 3) győzelem.
create or replace function public.eh_host_approve(p_token uuid, p_round int)
returns void language plpgsql security definer set search_path = '' as $$
declare
  r hh.rooms; v_valid int; v_max int; v_top int; v_single int;
  v_group bigint; v_new uuid; v_sheep uuid; v_moved boolean := false;
  v_rounds int; limits int[]; reason text; v_best int; v_win uuid[] := '{}'; v_done boolean := false;
begin
  r := hh.host_room(p_token);  -- sorzár: párhuzamos jóváhagyás nem pontozhat kétszer
  if r.round_no <> p_round or hh.eff_phase(r) <> 'review' then return; end if;
  v_sheep := r.sheep;
  v_rounds := r.valid_rounds;

  with g as (
    select a.group_no, count(*) as n
    from hh.answers a join hh.players p on p.id = a.player_id and p.active
    where a.room_id = r.id and a.round_no = p_round and not a.hidden
    group by a.group_no
  )
  select coalesce(sum(n),0), coalesce(max(n),0),
         count(*) filter (where n = (select max(n) from g)),
         count(*) filter (where n = 1)
    into v_valid, v_max, v_top, v_single from g;

  if v_valid >= 4 then
    v_rounds := v_rounds + 1;
    if v_top = 1 and v_max >= 2 then
      select a.group_no into v_group
      from hh.answers a join hh.players p on p.id = a.player_id and p.active
      where a.room_id = r.id and a.round_no = p_round and not a.hidden
      group by a.group_no having count(*) = v_max;

      update hh.answers a set awarded = true from hh.players p
      where p.id = a.player_id and p.active and a.room_id = r.id and a.round_no = p_round
        and a.group_no = v_group and not a.hidden;
      update hh.players set score = score + 1 where id in
        (select player_id from hh.answers where room_id = r.id and round_no = p_round and awarded);
    end if;

    if v_single = 1 then
      select (array_agg(a.player_id))[1] into v_new
      from hh.answers a join hh.players p on p.id = a.player_id and p.active
      where a.room_id = r.id and a.round_no = p_round and not a.hidden
      group by a.group_no having count(*) = 1;
      v_moved := v_new is distinct from v_sheep;
      v_sheep := v_new;
    end if;

    limits := hh.limits(r.mode);
    if limits[2] > 0 then
      select max(score) into v_best from hh.players
      where room_id = r.id and active and id is distinct from v_sheep and score >= limits[2];
      if v_best is not null then
        select array_agg(id) into v_win from hh.players
        where room_id = r.id and active and id is distinct from v_sheep and score = v_best;
        if cardinality(v_win) = 1 then v_done := true; reason := 'points'; else v_win := '{}'; end if;
      end if;
    end if;
    if not v_done and limits[1] > 0 and v_rounds >= limits[1] then
        v_done := true;
        reason := 'rounds';
        select max(score) into v_best from hh.players
        where room_id = r.id and active and id is distinct from v_sheep and score > 0;
        select coalesce(array_agg(id), '{}') into v_win from hh.players
        where room_id = r.id and active and id is distinct from v_sheep and score = v_best;
    end if;
  end if;

  update hh.rooms set
    phase = case when v_done then 'finished' else 'result' end,
    end_reason = reason,
    valid_rounds = v_rounds, sheep = v_sheep, winners = v_win,
    result = jsonb_build_object('status', case when v_valid >= 4 then 'scored' else 'invalid' end,
                                'sheep_moved', v_moved)
  where id = r.id;
end $$;

create or replace function public.eh_host_kick(p_token uuid, p_player uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare r hh.rooms;
begin
  r := hh.host_room(p_token);
  update hh.players set active = false where id = p_player and room_id = r.id;
  update hh.rooms set sheep = null where id = r.id and sheep = p_player;
end $$;

create or replace function public.eh_host_end(p_token uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare r hh.rooms;
begin
  r := hh.host_room(p_token);
  if r.phase = 'finished' then return; end if;
  update hh.rooms set phase = 'finished', end_reason = 'stopped', winners = '{}',
    result = coalesce(case when r.phase = 'result' then r.result end, '{"status":"skipped"}')
  where id = r.id;
end $$;

create or replace function public.eh_host_delete(p_token uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare r hh.rooms;
begin
  r := hh.host_room(p_token);
  delete from hh.rooms where id = r.id;
end $$;

---------------------------------------------------------------- Diák

create or replace function public.eh_join(p_code text, p_nickname text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r hh.rooms; n text := hh.clean(p_nickname); t uuid;
begin
  select * into r from hh.rooms where code = upper(btrim(p_code)) for update;
  if not found or r.phase = 'finished' then raise exception 'Nincs ilyen nyitott szoba.'; end if;
  if length(n) not between 2 and 20 then raise exception 'A becenév 2–20 karakter legyen.'; end if;
  if (select count(*) from hh.players where room_id = r.id and active) >= 40 then
    raise exception 'A szoba megtelt (40 játékos).';
  end if;
  if (select count(*) from hh.players where room_id = r.id) >= 200 then
    raise exception 'Túl sok csatlakozási kísérlet ebben a szobában.';
  end if;
  if exists (select 1 from hh.players where room_id = r.id and active and lower(nickname) = lower(n)) then
    raise exception 'Ez a becenév már foglalt.';
  end if;
  insert into hh.players(room_id, nickname) values (r.id, n) returning token into t;
  return jsonb_build_object('token', t);
end $$;

create or replace function public.eh_submit(p_token uuid, p_round int, p_text text)
returns void language plpgsql security definer set search_path = '' as $$
declare p hh.players; r hh.rooms; b text := hh.clean(p_text); nn text; aid bigint; g bigint;
begin
  select * into p from hh.players where token = p_token and active;
  if not found then raise exception 'NINCS_JATEKOS'; end if;
  select * into r from hh.rooms where id = p.room_id for update;
  if r.round_no <> p_round or hh.eff_phase(r) <> 'answering' then
    raise exception 'A válaszadás már lezárult.';
  end if;
  if length(b) not between 1 and 80 then raise exception 'A válasz 1–80 karakter legyen.'; end if;
  if exists (select 1 from hh.answers where room_id = r.id and round_no = p_round and player_id = p.id) then
    raise exception 'Ebben a körben már válaszolt.';
  end if;
  nn := lower(b);
  select group_no into g from hh.answers where room_id = r.id and round_no = p_round and norm = nn limit 1;
  insert into hh.answers(room_id, round_no, player_id, body, norm, group_no)
  values (r.id, p_round, p.id, b, nn, coalesce(g, 0)) returning id into aid;
  if g is null then update hh.answers set group_no = aid where id = aid; end if;
  update hh.rooms set last_activity = now() where id = r.id;
end $$;

create or replace function public.eh_player_state(p_token uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare p hh.players; r hh.rooms; a hh.answers; ph text; mine jsonb;
begin
  select * into p from hh.players where token = p_token;
  if not found then raise exception 'NINCS_JATEKOS'; end if;
  if not p.active then raise exception 'NINCS_JATEKOS'; end if;
  select * into r from hh.rooms where id = p.room_id;
  ph := hh.eff_phase(r);
  select * into a from hh.answers where room_id = r.id and round_no = r.round_no and player_id = p.id;
  if ph in ('result','finished') and a.id is not null and r.result->>'status' <> 'skipped' then
    if a.hidden then
      mine := '{"hidden":true}';
    else
      select jsonb_build_object('hidden', false, 'count', count(*), 'point', a.awarded) into mine
      from hh.answers x join hh.players q on q.id = x.player_id and q.active
      where x.room_id = r.id and x.round_no = r.round_no and x.group_no = a.group_no and not x.hidden;
    end if;
  end if;
  return jsonb_build_object(
    'mode', r.mode, 'valid_rounds', r.valid_rounds,
    'nickname', p.nickname, 'score', p.score, 'sheep', p.id is not distinct from r.sheep,
    'sheep_holder', (select x.nickname from hh.players x where x.id = r.sheep and x.active),
    'phase', ph, 'round', r.round_no, 'question', r.question, 'result', r.result,
    'remaining', greatest(0, ceil(extract(epoch from r.deadline - now()))),
    'my_answer', a.body, 'mine', mine, 'end_reason', r.end_reason,
    'winners', hh.winner_names(r), 'won', coalesce(p.id = any(r.winners), false));
end $$;

---------------------------------------------------------------- Kivetítő (csak olvasás)

create or replace function public.eh_display_state(p_token uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r hh.rooms; ph text;
begin
  select * into r from hh.rooms where display_token = p_token;
  if not found then raise exception 'NINCS_SZOBA'; end if;
  ph := hh.eff_phase(r);
  return jsonb_build_object(
    'mode', r.mode, 'valid_rounds', r.valid_rounds,
    'leader_score', (select coalesce(max(score),0) from hh.players where room_id=r.id and active),
    'code', r.code, 'phase', ph, 'round', r.round_no, 'question', r.question,
    'winner_score', (select max(score) from hh.players where id = any(r.winners)),
    'result', r.result, 'end_reason', r.end_reason, 'winners', hh.winner_names(r),
    'sheep_holder', (select x.nickname from hh.players x where x.id = r.sheep and x.active),
    'remaining', greatest(0, ceil(extract(epoch from r.deadline - now()))),
    'player_count', (select count(*) from hh.players where room_id = r.id and active),
    'nicknames', case when ph = 'lobby' then
       (select coalesce(jsonb_agg(nickname order by seq), '[]'::jsonb) from hh.players where room_id = r.id and active)
       else '[]'::jsonb end,
    'answered', (select count(*) from hh.answers a join hh.players p on p.id = a.player_id and p.active
                 where a.room_id = r.id and a.round_no = r.round_no),
    'groups', case when ph in ('result','finished') and r.result->>'status' <> 'skipped'
                   then hh.groups_public(r.id, r.round_no) else '[]'::jsonb end);
end $$;

---------------------------------------------------------------- Jogosultságok

revoke all on all tables in schema hh from public;
revoke execute on all functions in schema hh from public;

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p
           join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname like 'eh\_%'
  loop
    execute format('revoke execute on function %s from public', f.sig);
    execute format('grant execute on function %s to anon, authenticated', f.sig);
  end loop;
end $$;

-- Védelem Supabase-en: az anon és authenticated szerepkör közvetlenül se érje el az hh sémát.
revoke all on schema hh from anon, authenticated;
revoke all on all tables in schema hh from anon, authenticated;
revoke all on all sequences in schema hh from anon, authenticated;
revoke execute on all functions in schema hh from anon, authenticated;
