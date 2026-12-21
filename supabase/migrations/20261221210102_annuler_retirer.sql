-- Annuler une réservation, modifier une remorque, retirer un véhicule sans rien effacer.
-- get_state et save sont repris en entier : seuls ces ajouts changent.
alter table public.trucks add column archived boolean not null default false;
alter table public.trailers add column archived boolean not null default false;

create or replace function public.get_state(p_email text default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_email text := nullif(lower(btrim(p_email)), '');
  v_profile text := private.profile_of(p_email);
  v_planner boolean := v_profile in ('admin', 'réservation directe');
begin
  return jsonb_build_object(
    'me', (select jsonb_build_object('name', a.name, 'profile', a.profile) from public.access a where a.email = v_email),
    'trucks', coalesce((select jsonb_agg(private.truck_json(t, v_profile, v_email)
                                         || case when t.archived then '{"archived": true}'::jsonb else '{}'::jsonb end
                                         order by t.n, t.id)
                        from public.trucks t where not t.archived or v_profile = 'admin'), '[]'),
    'trailers', coalesce((
      select jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'plate', t.plate, 'site', t.site,
                                          'capacity', t.capacity,
                                          'referent', case when v_profile = 'admin' then t.referent end)
                       || case when t.archived then '{"archived": true}'::jsonb else '{}'::jsonb end
                       order by t.n, t.id)
      from public.trailers t where not t.archived or v_profile = 'admin'), '[]'),
    'reservations', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', r.id, 'requester', r.requester,
          'email', case when v_profile = 'admin' or r.email = v_email then r.email end,
          'truckIds', to_jsonb(r.truck_ids), 'truckCount', r.truck_count, 'trailerIds', to_jsonb(r.trailer_ids),
          'from', r.from_date, 'to', r.to_date, 'action', r.action, 'team', r.team, 'place', r.place,
          'status', r.status, 'requestedOn', r.requested_on, 'refusalReason', r.refusal_reason
        ) || case when r.author_name is not null and v_planner then jsonb_build_object('author', jsonb_build_object(
          'name', r.author_name,
          'email', case when v_profile = 'admin' or r.author_email = v_email then r.author_email else '' end
        )) else '{}'::jsonb end
        order by r.n, r.id)
      from public.reservations r
      where v_planner or r.email = v_email or (r.status = 'acceptée' and r.to_date >= current_date - 1)
    ), '[]'),
    'access', case when v_profile = 'admin' then (
      select jsonb_agg(jsonb_build_object('id', a.id, 'name', a.name, 'email', a.email, 'profile', a.profile)
                       order by a.main desc, a.n, a.id)
      from public.access a) else '[]' end,
    'history', case when v_profile = 'admin' then coalesce((
      select jsonb_agg(jsonb_build_object('id', h.id, 'date', h.date, 'time', h.time, 'kind', h.kind,
                                          'title', h.title, 'detail', h.detail, 'actor', h.actor,
                                          'truckIds', to_jsonb(h.truck_ids)) order by h.n, h.id)
      from (select * from public.history order by n desc limit 2000) h), '[]') else '[]' end,
    'teams', coalesce((select jsonb_agg(jsonb_build_object('code', t.code, 'label', t.label, 'color', t.color)
                                        order by t.n, t.code) from public.teams t), '[]'),
    'actions', coalesce((select jsonb_agg(a.name order by a.n, a.name) from public.actions a), '[]'),
    'requestsOpen', coalesce((select s.requests_open from public.settings s), true)
  );
end $$;

create or replace function public.save(p_email text, p_op text, p_data jsonb, p_events jsonb default '[]') returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_email text := nullif(lower(btrim(p_email)), '');
  v_profile text := private.profile_of(p_email);
  v_id text := p_data ->> 'id';
  v_truck text := p_data ->> 'truckId';
  v_fields jsonb := coalesce(p_data -> 'fields', '{}');
  v_trucks text[];
  v_trailers text[];
  v_res public.reservations;
  v_trip public.trips;
  v_name text;
  v_item jsonb;
begin
  if pg_column_size(p_data) > 100000 or pg_column_size(p_events) > 100000 then
    raise exception 'Trop de données envoyées.';
  end if;

  if p_op not in ('trip_start', 'trip_end', 'issue_add', 'reservation_add', 'reservation_cancel') and v_profile <> 'admin' then
    raise exception 'Seul un admin peut faire ça.';
  end if;

  case p_op
  -- Ouvert à tous : c'est ce que fait un conducteur après avoir scanné le QR code.
  when 'trip_start' then
    if exists (select 1 from public.trips where id = v_id) then return; end if;
    perform 1 from public.trucks where id = v_truck and not archived for update;
    if not found then raise exception 'Camion introuvable.'; end if;
    select driver into v_name from public.trips where truck_id = v_truck and end_km is null;
    if found then raise exception 'Ce camion est déjà pris par %.', v_name; end if;
    if exists (select 1 from public.downtimes where truck_id = v_truck
               and (p_data ->> 'from')::date between from_date and to_date) then
      raise exception 'Ce camion est immobilisé.';
    end if;
    insert into public.trips (id, truck_id, reservation_id, driver, driver_email, action, team, place,
                              from_date, to_date, start_time, start_km, previous_km, start_place)
    values (v_id, v_truck,
            (select r.id from public.reservations r where r.id = p_data ->> 'reservationId'),
            p_data ->> 'driver', p_data ->> 'driverEmail', p_data ->> 'action', p_data ->> 'team',
            p_data ->> 'place', (p_data ->> 'from')::date, (p_data ->> 'to')::date, p_data ->> 'startTime',
            (p_data ->> 'startKm')::integer, (p_data ->> 'previousKm')::integer, p_data ->> 'startPlace');
    update public.trucks set status = 'pris', mileage = (p_data ->> 'startKm')::integer where id = v_truck;

  when 'trip_end' then
    select * into v_trip from public.trips where id = v_id for update;
    if not found then raise exception 'Trajet introuvable.'; end if;
    if v_trip.end_km is not null then return; end if;
    if (p_data ->> 'endKm')::integer < v_trip.start_km then
      raise exception 'Le compteur d’arrivée est plus petit que celui du départ.';
    end if;
    update public.trips set to_date = (p_data ->> 'to')::date, end_km = (p_data ->> 'endKm')::integer,
      end_time = p_data ->> 'endTime', end_place = p_data ->> 'endPlace' where id = v_id;
    update public.trucks t set
      mileage = (p_data ->> 'endKm')::integer,
      position = p_data ->> 'endPlace',
      position_coordinates = nullif(p_data -> 'coordinates', 'null'::jsonb),
      status = case when exists (select 1 from public.downtimes d where d.truck_id = t.id
                                 and (p_data ->> 'to')::date between d.from_date and d.to_date)
                    then 'maintenance' else 'disponible' end
    where t.id = v_trip.truck_id;

  when 'issue_add' then
    if exists (select 1 from public.issues where id = v_id) then return; end if;
    insert into public.issues (id, truck_id, date, description, author, photo, manual)
    values (v_id, v_truck, (p_data ->> 'date')::date, left(p_data ->> 'description', 2000),
            left(p_data ->> 'author', 200), p_data ->> 'photo',
            v_profile = 'admin' and coalesce((p_data ->> 'manual')::boolean, false));

  when 'reservation_add' then
    if exists (select 1 from public.reservations where id = v_id) then return; end if;
    if v_email is null then raise exception 'Indique ton e-mail pour réserver.'; end if;
    v_trucks := private.texts(p_data -> 'truckIds');
    v_trailers := private.texts(p_data -> 'trailerIds');
    if p_data ->> 'status' = 'acceptée' then
      if v_profile not in ('admin', 'réservation directe') then
        raise exception 'Ta demande doit être acceptée par un admin.';
      end if;
      perform private.check_free(v_id, v_trucks, v_trailers, (p_data ->> 'from')::date, (p_data ->> 'to')::date);
      select a.name into v_name from public.access a where a.email = v_email;
    elsif not (select requests_open from public.settings) then
      raise exception 'Les demandes sont fermées. Contacte le chef des camions.';
    end if;
    insert into public.reservations (id, requester, email, truck_ids, truck_count, trailer_ids, from_date, to_date,
                                     action, team, place, status, requested_on, author_name, author_email)
    values (v_id, left(p_data ->> 'requester', 200), case when v_name is null then v_email end,
            v_trucks, (p_data ->> 'truckCount')::integer, v_trailers,
            (p_data ->> 'from')::date, (p_data ->> 'to')::date, p_data ->> 'action', p_data ->> 'team',
            left(p_data ->> 'place', 300), case when v_name is null then 'en attente' else 'acceptée' end,
            (p_data ->> 'requestedOn')::date, v_name, case when v_name is not null then v_email end);

  -- Chacun peut annuler ce qu'il a demandé ou réservé, tant que le camion n'est pas parti.
  when 'reservation_cancel' then
    select * into v_res from public.reservations where id = v_id for update;
    if not found then return; end if;
    if v_profile <> 'admin' and (v_email is null or v_email is distinct from coalesce(v_res.author_email, v_res.email)) then
      raise exception 'Cette réservation n’est pas à toi.';
    end if;
    if exists (select 1 from public.trips where reservation_id = v_id and (end_km is null or to_date >= v_res.from_date)) then
      raise exception 'Le camion est déjà parti pour cette réservation.';
    end if;
    delete from public.reservations where id = v_id;

  -- À partir d'ici : admin uniquement.
  when 'reservation_accept' then
    select * into v_res from public.reservations where id = v_id for update;
    if not found then raise exception 'Demande introuvable.'; end if;
    v_trucks := private.texts(p_data -> 'truckIds');
    v_trailers := private.texts(p_data -> 'trailerIds');
    perform private.check_free(v_id, v_trucks, v_trailers, v_res.from_date, v_res.to_date);
    update public.reservations set status = 'acceptée', truck_ids = v_trucks, trailer_ids = v_trailers,
      refusal_reason = null where id = v_id;

  when 'reservation_refuse' then
    update public.reservations set status = 'refusée', refusal_reason = p_data ->> 'reason' where id = v_id;

  when 'reservation_reopen' then
    update public.reservations set status = 'en attente', refusal_reason = null where id = v_id;

  when 'truck_add' then
    insert into public.trucks (id, name, model, site, seats, referent, toll_badge, plate, mileage, inspection_due,
                               pollution_due, insurance_due, next_service_km, next_service_date)
    select v_id, f.name, f.model, f.site, f.seats, f.referent, f."tollBadge", f.plate, f.mileage, f."inspectionDue",
           f."pollutionDue", f."insuranceDue", f."nextServiceKm", f."nextServiceDate"
    from jsonb_to_record(v_fields) as f (name text, model text, site text, seats integer, referent text,
      "tollBadge" text, plate text, mileage integer, "inspectionDue" date, "pollutionDue" date,
      "insuranceDue" date, "nextServiceKm" integer, "nextServiceDate" date)
    on conflict (id) do nothing;

  -- Seuls les champs envoyés changent.
  when 'truck_update' then
    update public.trucks t set
      name = case when v_fields ? 'name' then v_fields ->> 'name' else t.name end,
      model = case when v_fields ? 'model' then v_fields ->> 'model' else t.model end,
      site = case when v_fields ? 'site' then v_fields ->> 'site' else t.site end,
      seats = case when v_fields ? 'seats' then (v_fields ->> 'seats')::integer else t.seats end,
      referent = case when v_fields ? 'referent' then v_fields ->> 'referent' else t.referent end,
      toll_badge = case when v_fields ? 'tollBadge' then v_fields ->> 'tollBadge' else t.toll_badge end,
      plate = case when v_fields ? 'plate' then v_fields ->> 'plate' else t.plate end,
      mileage = case when v_fields ? 'mileage' then (v_fields ->> 'mileage')::integer else t.mileage end,
      status = case when v_fields ? 'status' then v_fields ->> 'status' else t.status end,
      inspection_due = case when v_fields ? 'inspectionDue' then (v_fields ->> 'inspectionDue')::date else t.inspection_due end,
      pollution_due = case when v_fields ? 'pollutionDue' then (v_fields ->> 'pollutionDue')::date else t.pollution_due end,
      insurance_due = case when v_fields ? 'insuranceDue' then (v_fields ->> 'insuranceDue')::date else t.insurance_due end,
      next_service_km = case when v_fields ? 'nextServiceKm' then (v_fields ->> 'nextServiceKm')::integer else t.next_service_km end,
      next_service_date = case when v_fields ? 'nextServiceDate' then (v_fields ->> 'nextServiceDate')::date else t.next_service_date end
    where t.id = v_id;
    if not found then raise exception 'Camion introuvable.'; end if;
    for v_item in select * from jsonb_array_elements(coalesce(p_data -> 'issues', '[]')) loop
      update public.issues set status = v_item ->> 'status' where id = v_item ->> 'id' and truck_id = v_id;
    end loop;
    for v_item in select * from jsonb_array_elements(coalesce(p_data -> 'downtimes', '[]')) loop
      insert into public.downtimes (id, truck_id, from_date, to_date, reason)
      values (v_item ->> 'id', v_id, (v_item ->> 'from')::date, (v_item ->> 'to')::date, v_item ->> 'reason')
      on conflict (id) do nothing;
    end loop;
    delete from public.downtimes where truck_id = v_id and id = any (private.texts(p_data -> 'removedDowntimes'));
    for v_item in select * from jsonb_array_elements(coalesce(p_data -> 'services', '[]')) loop
      insert into public.services (id, truck_id, date, label, mileage, garage)
      values (v_item ->> 'id', v_id, (v_item ->> 'date')::date, v_item ->> 'label',
              (v_item ->> 'mileage')::integer, v_item ->> 'garage')
      on conflict (id) do nothing;
    end loop;
    for v_item in select * from jsonb_array_elements(coalesce(p_data -> 'documents', '[]')) loop
      insert into public.documents (truck_id, type, added_on, expires_on, file)
      values (v_id, v_item ->> 'type', (v_item ->> 'addedOn')::date, (v_item ->> 'expiresOn')::date, v_item ->> 'file')
      on conflict (truck_id, type) do update
        set added_on = excluded.added_on, expires_on = excluded.expires_on, file = excluded.file;
    end loop;

  -- Retirer n'efface rien : le carnet de bord reste, et on peut remettre le véhicule.
  when 'truck_archive' then
    if (p_data ->> 'archived')::boolean then
      if exists (select 1 from public.trips where truck_id = v_id and end_km is null) then
        raise exception 'Ce camion n’est pas encore rendu.';
      end if;
      if exists (select 1 from public.reservations r where r.status = 'acceptée' and r.to_date >= current_date
                 and v_id = any (r.truck_ids)
                 and not exists (select 1 from public.trips t where t.reservation_id = r.id and t.truck_id = v_id
                                 and t.to_date >= r.from_date)) then
        raise exception 'Ce camion est encore réservé.';
      end if;
      update public.reservations set truck_ids = array_remove(truck_ids, v_id)
      where status = 'en attente' and v_id = any (truck_ids);
    end if;
    update public.trucks set archived = (p_data ->> 'archived')::boolean where id = v_id;

  when 'trailer_archive' then
    if (p_data ->> 'archived')::boolean then
      if exists (select 1 from public.reservations r where r.status = 'acceptée' and r.to_date >= current_date
                 and v_id = any (r.trailer_ids)
                 -- Rendue en même temps que son camion.
                 and not exists (select 1 from public.trips t where t.reservation_id = r.id and t.end_km is not null
                                 and t.truck_id = r.truck_ids[array_position(r.trailer_ids, v_id)]
                                 and t.to_date >= r.from_date)) then
        raise exception 'Cette remorque est encore réservée.';
      end if;
      update public.reservations set trailer_ids = array_remove(trailer_ids, v_id)
      where status = 'en attente' and v_id = any (trailer_ids);
    end if;
    update public.trailers set archived = (p_data ->> 'archived')::boolean where id = v_id;

  when 'trailer_update' then
    update public.trailers set name = p_data ->> 'name', plate = p_data ->> 'plate', site = p_data ->> 'site',
      capacity = (p_data ->> 'capacity')::integer, referent = p_data ->> 'referent' where id = v_id;

  when 'trailer_add' then
    insert into public.trailers (id, name, plate, site, capacity, referent)
    values (v_id, p_data ->> 'name', p_data ->> 'plate', p_data ->> 'site',
            (p_data ->> 'capacity')::integer, p_data ->> 'referent')
    on conflict (id) do nothing;

  when 'access_save' then
    if exists (select 1 from public.access where email = lower(btrim(p_data ->> 'email')) and id <> v_id) then
      raise exception 'Cet e-mail est déjà dans la liste.';
    end if;
    insert into public.access (id, name, email, profile)
    values (v_id, p_data ->> 'name', lower(btrim(p_data ->> 'email')), p_data ->> 'profile')
    on conflict (id) do update set name = excluded.name, email = excluded.email,
      profile = case when public.access.main then 'admin' else excluded.profile end;

  when 'access_remove' then
    delete from public.access where id = v_id and not main;

  when 'team_save' then
    insert into public.teams (code, label, color)
    values (p_data ->> 'code', p_data ->> 'label', p_data ->> 'color')
    on conflict (code) do update set label = excluded.label, color = excluded.color;

  when 'team_remove' then
    delete from public.teams where code = p_data ->> 'code';

  when 'action_add' then
    insert into public.actions (name) values (p_data ->> 'name') on conflict do nothing;

  when 'action_remove' then
    delete from public.actions where name = p_data ->> 'name';

  when 'requests_open' then
    update public.settings set requests_open = (p_data ->> 'open')::boolean where id;

  else
    raise exception 'Action inconnue : %', p_op;
  end case;

  insert into public.history (id, date, time, kind, title, detail, actor, truck_ids)
  select e ->> 'id', (e ->> 'date')::date, e ->> 'time', e ->> 'kind', left(e ->> 'title', 300),
         left(e ->> 'detail', 1000), left(e ->> 'actor', 200), private.texts(e -> 'truckIds')
  from jsonb_array_elements(coalesce(p_events, '[]')) with ordinality as x (e, n)
  where n <= 20
  order by n
  on conflict (id) do nothing;

  -- Prévient les appareils ouverts : un simple signal, sans aucune donnée.
  perform realtime.send('{}'::jsonb, 'changed', 'ffck-camions', false);
end $$;
