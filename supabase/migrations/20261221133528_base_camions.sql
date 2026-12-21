-- Base de l'app FFCK Camions.
-- Aucune table n'est lisible ni modifiable directement depuis l'app : tout passe par
-- get_state (lire) et save (modifier), qui appliquent les droits de chaque profil.

create table public.access (
  id text primary key,
  name text not null,
  email text not null unique check (email = lower(btrim(email))),
  profile text not null check (profile in ('admin', 'réservation directe', 'demande')),
  -- Le chef des camions : toujours admin, impossible à retirer.
  main boolean not null default false,
  created_at timestamptz not null default now(),
  n bigint generated always as identity,
  check (not main or profile = 'admin')
);
create unique index access_one_main on public.access (main) where main;

create table public.teams (
  code text primary key,
  label text not null,
  color text not null,
  created_at timestamptz not null default now(),
  n bigint generated always as identity
);

create table public.actions (
  name text primary key,
  created_at timestamptz not null default now(),
  n bigint generated always as identity
);

create table public.settings (
  id boolean primary key default true check (id),
  requests_open boolean not null default true
);

create table public.trucks (
  id text primary key,
  name text not null,
  model text not null,
  site text not null,
  seats integer,
  referent text,
  toll_badge text,
  plate text not null,
  mileage integer not null default 0 check (mileage >= 0),
  status text not null default 'disponible' check (status in ('disponible', 'pris', 'maintenance')),
  position text,
  position_coordinates jsonb,
  inspection_due date,
  pollution_due date,
  insurance_due date,
  next_service_km integer,
  next_service_date date,
  created_at timestamptz not null default now(),
  n bigint generated always as identity
);

create table public.trailers (
  id text primary key,
  name text not null,
  plate text,
  site text not null,
  capacity integer,
  referent text,
  created_at timestamptz not null default now(),
  n bigint generated always as identity
);

create table public.reservations (
  id text primary key,
  requester text not null,
  email text,
  -- L'ordre compte : la remorque n° 1 va avec le camion n° 1.
  truck_ids text[] not null default '{}',
  truck_count integer not null check (truck_count between 1 and 50),
  trailer_ids text[] not null default '{}',
  from_date date not null,
  to_date date not null,
  action text not null,
  team text not null,
  place text not null,
  status text not null check (status in ('en attente', 'acceptée', 'refusée')),
  requested_on date not null,
  refusal_reason text,
  author_name text,
  author_email text,
  created_at timestamptz not null default now(),
  n bigint generated always as identity,
  check (to_date >= from_date)
);
create index reservations_dates on public.reservations (from_date, to_date);

create table public.trips (
  id text primary key,
  truck_id text not null references public.trucks (id) on delete cascade,
  reservation_id text references public.reservations (id) on delete set null,
  driver text not null,
  driver_email text,
  action text not null,
  team text not null,
  place text,
  from_date date not null,
  to_date date not null,
  start_time text not null,
  end_time text,
  start_km integer not null check (start_km >= 0),
  previous_km integer,
  end_km integer check (end_km >= start_km),
  start_place text not null,
  end_place text,
  created_at timestamptz not null default now(),
  n bigint generated always as identity
);
create index trips_truck on public.trips (truck_id, from_date desc);
create index trips_reservation on public.trips (reservation_id);
-- Un camion ne peut pas être dehors deux fois.
create unique index trips_one_open on public.trips (truck_id) where end_km is null;

create table public.issues (
  id text primary key,
  truck_id text not null references public.trucks (id) on delete cascade,
  date date not null,
  description text not null,
  author text not null,
  status text not null default 'ouvert' check (status in ('ouvert', 'en cours', 'réglé')),
  photo text,
  manual boolean not null default false,
  created_at timestamptz not null default now(),
  n bigint generated always as identity
);
create index issues_truck on public.issues (truck_id);

create table public.downtimes (
  id text primary key,
  truck_id text not null references public.trucks (id) on delete cascade,
  from_date date not null,
  to_date date not null,
  reason text not null,
  check (to_date >= from_date)
);
create index downtimes_truck on public.downtimes (truck_id);

create table public.services (
  id text primary key,
  truck_id text not null references public.trucks (id) on delete cascade,
  date date not null,
  label text not null,
  mileage integer not null,
  garage text not null
);
create index services_truck on public.services (truck_id);

create table public.documents (
  truck_id text not null references public.trucks (id) on delete cascade,
  type text not null check (type in ('Carte grise', 'Attestation d’assurance', 'Constat amiable')),
  added_on date,
  expires_on date,
  file text,
  primary key (truck_id, type)
);

create table public.history (
  id text primary key,
  date date not null,
  time text,
  kind text not null check (kind in ('réservation', 'qr', 'problème', 'flotte', 'administration')),
  title text not null,
  detail text not null,
  actor text not null,
  truck_ids text[] not null default '{}',
  created_at timestamptz not null default now(),
  n bigint generated always as identity
);
create index history_recent on public.history (n desc);

-- Personne n'accède aux tables en direct.
do $$
declare t text;
begin
  foreach t in array array['access','teams','actions','settings','trucks','trailers','reservations',
                           'trips','issues','downtimes','services','documents','history'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Fonctions internes
-- ---------------------------------------------------------------------------
create schema private;
revoke all on schema private from public, anon, authenticated;

/* 'conducteur' : venu par le QR code, sans e-mail. */
create function private.profile_of(p_email text) returns text
language sql stable set search_path = '' as $$
  select case
    when coalesce(btrim(p_email), '') = '' then 'conducteur'
    else coalesce((select a.profile from public.access a where a.email = lower(btrim(p_email))), 'demande')
  end
$$;

create function private.texts(p jsonb) returns text[]
language sql immutable set search_path = '' as $$
  select coalesce(array_agg(value order by ordinality), '{}')
  from jsonb_array_elements_text(case when jsonb_typeof(p) = 'array' then p else '[]'::jsonb end) with ordinality
$$;

/* Refuse un camion ou une remorque déjà réservé ; un camion déjà rendu est libre. */
create function private.check_free(
  p_id text, p_trucks text[], p_trailers text[], p_from date, p_to date
) returns void
language plpgsql set search_path = '' as $$
declare v_name text;
begin
  -- Deux accords en même temps passent l'un après l'autre.
  perform pg_advisory_xact_lock(20261221);
  select coalesce(tr.name, tl.name) into v_name
  from public.reservations r
  cross join lateral generate_series(1, greatest(cardinality(r.truck_ids), cardinality(r.trailer_ids))) i
  left join public.trucks tr on tr.id = r.truck_ids[i] and tr.id = any (p_trucks)
  left join public.trailers tl on tl.id = r.trailer_ids[i] and tl.id = any (p_trailers)
  where r.id <> p_id and r.status = 'acceptée'
    and r.from_date <= p_to and r.to_date >= p_from
    and (tr.id is not null or tl.id is not null)
    and not exists (
      select 1 from public.trips t
      where t.reservation_id = r.id and t.truck_id = r.truck_ids[i]
        and t.end_km is not null and t.to_date >= r.from_date and t.to_date <= p_from
    )
  limit 1;
  if v_name is not null then
    raise exception '% est déjà réservé sur ces dates.', v_name;
  end if;
end $$;

create function private.truck_json(t public.trucks, p_profile text, p_email text) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', t.id, 'name', t.name, 'model', t.model, 'site', t.site, 'seats', t.seats,
    'plate', t.plate, 'mileage', t.mileage, 'status', t.status, 'position', t.position,
    'positionCoordinates', t.position_coordinates,
    'referent', case when p_profile = 'admin' then t.referent end,
    'tollBadge', case when p_profile = 'admin' then t.toll_badge end,
    'inspectionDue', case when p_profile = 'admin' then t.inspection_due end,
    'pollutionDue', case when p_profile = 'admin' then t.pollution_due end,
    'insuranceDue', case when p_profile = 'admin' then t.insurance_due end,
    'nextServiceKm', case when p_profile = 'admin' then t.next_service_km end,
    'nextServiceDate', case when p_profile = 'admin' then t.next_service_date end,
    'trips', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', x.id, 'driver', x.driver, 'action', x.action, 'team', x.team, 'place', x.place,
          'from', x.from_date, 'to', x.to_date, 'startTime', x.start_time, 'endTime', x.end_time,
          'startKm', x.start_km, 'endKm', x.end_km, 'startPlace', x.start_place, 'endPlace', x.end_place
        ) || jsonb_strip_nulls(jsonb_build_object(
          'reservationId', x.reservation_id, 'previousKm', x.previous_km,
          'driverEmail', case when p_profile = 'admin' or x.driver_email = p_email then x.driver_email end
        )) order by x.from_date desc, x.start_time desc, x.n desc)
      from public.trips x
      where x.truck_id = t.id
        -- Membres et conducteurs : seulement ce qui sert à savoir si le camion est libre.
        and (p_profile in ('admin', 'réservation directe') or x.end_km is null
             or x.to_date >= current_date - 1
             or exists (select 1 from public.reservations r
                        where r.id = x.reservation_id and r.to_date >= current_date - 1))
    ), '[]'),
    'downtimes', coalesce((
      select jsonb_agg(jsonb_build_object('id', d.id, 'from', d.from_date, 'to', d.to_date, 'reason', d.reason)
                       order by d.from_date, d.id)
      from public.downtimes d where d.truck_id = t.id
    ), '[]'),
    'services', case when p_profile = 'admin' then coalesce((
      select jsonb_agg(jsonb_build_object('id', s.id, 'date', s.date, 'label', s.label,
                                          'mileage', s.mileage, 'garage', s.garage) order by s.date desc, s.id)
      from public.services s where s.truck_id = t.id
    ), '[]') else '[]' end,
    'issues', case when p_profile = 'admin' then coalesce((
      select jsonb_agg(jsonb_build_object('id', i.id, 'date', i.date, 'description', i.description,
                                          'author', i.author, 'status', i.status, 'photo', i.photo)
                       || case when i.manual then '{"manual": true}'::jsonb else '{}'::jsonb end
                       order by i.date desc, i.n desc)
      from public.issues i where i.truck_id = t.id
    ), '[]') else '[]' end,
    'documents', case when p_profile = 'admin' then (
      select jsonb_agg(jsonb_build_object('type', k.type, 'addedOn', d.added_on,
                                          'expiresOn', d.expires_on, 'file', d.file) order by k.n)
      from unnest(array['Carte grise', 'Attestation d’assurance', 'Constat amiable'])
           with ordinality as k (type, n)
      left join public.documents d on d.truck_id = t.id and d.type = k.type
    ) else '[]' end
  )
$$;

-- ---------------------------------------------------------------------------
-- Lire : tout ce que cette personne a le droit de voir, en une fois.
-- ---------------------------------------------------------------------------
create function public.get_state(p_email text default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_email text := nullif(lower(btrim(p_email)), '');
  v_profile text := private.profile_of(p_email);
  v_planner boolean := v_profile in ('admin', 'réservation directe');
begin
  return jsonb_build_object(
    'me', (select jsonb_build_object('name', a.name, 'profile', a.profile) from public.access a where a.email = v_email),
    'trucks', coalesce((select jsonb_agg(private.truck_json(t, v_profile, v_email) order by t.n, t.id)
                        from public.trucks t), '[]'),
    'trailers', coalesce((
      select jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'plate', t.plate, 'site', t.site,
                                          'capacity', t.capacity,
                                          'referent', case when v_profile = 'admin' then t.referent end)
                       order by t.n, t.id)
      from public.trailers t), '[]'),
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

-- ---------------------------------------------------------------------------
-- Modifier. Rejouer deux fois la même action (réseau coupé) ne change rien.
-- ---------------------------------------------------------------------------
create function public.save(p_email text, p_op text, p_data jsonb, p_events jsonb default '[]') returns void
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

  if p_op not in ('trip_start', 'trip_end', 'issue_add', 'reservation_add') and v_profile <> 'admin' then
    raise exception 'Seul un admin peut faire ça.';
  end if;

  case p_op
  -- Ouvert à tous : c'est ce que fait un conducteur après avoir scanné le QR code.
  when 'trip_start' then
    if exists (select 1 from public.trips where id = v_id) then return; end if;
    perform 1 from public.trucks where id = v_truck for update;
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
    update public.settings set requests_open = (p_data ->> 'open')::boolean;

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

revoke all on all functions in schema private from public, anon, authenticated;
revoke all on function public.get_state(text) from public;
revoke all on function public.save(text, text, jsonb, jsonb) from public;
grant execute on function public.get_state(text) to anon, authenticated;
grant execute on function public.save(text, text, jsonb, jsonb) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Fichiers : photos de problèmes et documents. On peut déposer un fichier, mais ni lister,
-- ni remplacer, ni effacer. Le nom, impossible à deviner, n'est donné qu'aux admins.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fichiers', 'fichiers', true, 10485760,
        array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'application/pdf']);

create policy "Déposer un fichier" on storage.objects for insert to anon, authenticated
with check (bucket_id = 'fichiers' and name ~ '^[0-9a-f]{32}\.[a-z]{3,4}$');

-- ---------------------------------------------------------------------------
-- Réglages de départ
-- ---------------------------------------------------------------------------
insert into public.settings default values;

insert into public.teams (code, label, color) values
  ('CEL & PARA', 'Course en ligne et para', '#114db7'),
  ('CEL U23/U18', 'Course en ligne U23/U18', '#52bfde'),
  ('HOPES', 'Hopes', '#8c67e6'),
  ('SLALOM', 'Slalom', '#eecf28'),
  ('SLALOM U23/U18', 'Slalom U23/U18', '#ee8625'),
  ('KAP', 'Kayak-polo', '#e25398'),
  ('DES', 'Descente', '#367f35'),
  ('MAR', 'Marathon', '#1f2734'),
  ('FFCK', 'Employé FFCK', '#8a1f6a'),
  ('AUTRES', 'Autres', '#6a4320');

insert into public.actions (name) values
  ('Stage'), ('Compétition'), ('Entraînement'), ('Transport de matériel'), ('Autre');
