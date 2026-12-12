-- Egy hullámhosszon! 2.1 – meglévő 2.0 telepítéshez
begin;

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

revoke execute on function hh.limits(text) from public, anon, authenticated;
revoke execute on function public.eh_host_limits(uuid,int,text,text) from public;
grant execute on function public.eh_host_limits(uuid,int,text,text) to anon, authenticated;
notify pgrst, 'reload schema';
commit;
