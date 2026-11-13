-- One shared atlas per project. Run once in the Supabase SQL editor.
-- All data writes use a versioned transaction; browser keys cannot bypass it.
begin;
create table public.editors (email text primary key check (email = lower(email)), person text unique not null check (person in ('a','b')));
create table public.profiles (id uuid primary key references auth.users(id) on delete cascade, display_name text not null default '');
create table public.atlas_revision (id int primary key check (id = 1), revision bigint not null default 0);
insert into public.atlas_revision values (1, 0);
create function public.is_editor() returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and exists (select 1 from public.editors where email = lower(auth.jwt()->>'email'));
$$;
create table public.settings (
  id text primary key check (id = 'atlas'),
  title text not null,
  motto text not null default '',
  people jsonb not null check (jsonb_array_length(people) = 2),
  home jsonb not null,
  is_public boolean not null default false,
  vibe_dimensions jsonb not null,
  vibe_weights jsonb not null,
  has_seed boolean not null default false
);
create table public.places (
  id text primary key,
  iso3 text not null,
  country text not null,
  city text not null,
  region text,
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  status text not null check (status in ('visited','wishlist')),
  wish_reason text,
  wish_priority int check (wish_priority between 1 and 3),
  created_at timestamptz not null
);
create table public.trips (
  id text primary key,
  name text not null,
  start_date date not null,
  end_date date not null check (end_date >= start_date),
  summary text not null default '',
  highlights jsonb not null default '[]'
);
create table public.trip_stops (
  id text primary key,
  trip_id text not null references public.trips(id),
  place_id text not null references public.places(id),
  position int not null check (position >= 0), unique(trip_id, place_id), unique(trip_id, position)
);
create table public.trip_days (
  id text primary key,
  trip_id text not null references public.trips(id),
  date date not null,
  place_id text references public.places(id),
  summary text not null
);
create table public.visits (
  id text primary key,
  place_id text not null references public.places(id),
  trip_id text references public.trips(id),
  start_date date not null,
  end_date date not null check (end_date >= start_date)
);
create table public.reviews (
  id text primary key,
  place_id text not null references public.places(id),
  person text not null check (person in ('a','b')),
  notes text not null default '',
  review text not null default '', unique(place_id, person)
);
create table public.ratings (
  id text primary key,
  place_id text not null references public.places(id),
  person text not null check (person in ('a','b')),
  category text not null check (category in ('overall','food','sights','vibe','value','return')),
  score int not null check (score between 1 and 5), unique(place_id, person, category)
);
create table public.spots (
  id text primary key,
  place_id text not null references public.places(id),
  name text not null,
  kind text not null check (kind in ('food','drink','view','sight','stay','shop','other')),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  note text not null default '',
  person text check (person in ('a','b'))
);
create table public.photos (
  id text primary key,
  place_id text not null references public.places(id),
  path text not null,
  thumb_path text,
  caption text not null default '',
  bytes int not null check (bytes >= 0),
  width int not null check (width > 0),
  height int not null check (height > 0),
  taken_at date
);
create table public.achievements (
  id text primary key,
  unlocked_at timestamptz not null
);
create table public.vibe_ratings (
  id text primary key,
  iso3 text not null,
  person text not null check (person in ('a','b')),
  dimension text not null,
  score double precision not null check (score between 0 and 10), unique(iso3, person, dimension)
);
create function public.can_read_atlas() returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_editor() or coalesce((select is_public from public.settings where id = 'atlas'), false);
$$;
alter table public.settings enable row level security;
create policy atlas_read on public.settings for select to anon, authenticated using (public.can_read_atlas());
grant select on public.settings to anon, authenticated;
revoke insert, update, delete, truncate, references, trigger on public.settings from anon, authenticated;
alter table public.places enable row level security;
create policy atlas_read on public.places for select to anon, authenticated using (public.can_read_atlas());
grant select on public.places to anon, authenticated;
revoke insert, update, delete, truncate, references, trigger on public.places from anon, authenticated;
alter table public.trips enable row level security;
create policy atlas_read on public.trips for select to anon, authenticated using (public.can_read_atlas());
grant select on public.trips to anon, authenticated;
revoke insert, update, delete, truncate, references, trigger on public.trips from anon, authenticated;
alter table public.trip_stops enable row level security;
create policy atlas_read on public.trip_stops for select to anon, authenticated using (public.can_read_atlas());
grant select on public.trip_stops to anon, authenticated;
revoke insert, update, delete, truncate, references, trigger on public.trip_stops from anon, authenticated;
alter table public.trip_days enable row level security;
create policy atlas_read on public.trip_days for select to anon, authenticated using (public.can_read_atlas());
grant select on public.trip_days to anon, authenticated;
revoke insert, update, delete, truncate, references, trigger on public.trip_days from anon, authenticated;
alter table public.visits enable row level security;
create policy atlas_read on public.visits for select to anon, authenticated using (public.can_read_atlas());
grant select on public.visits to anon, authenticated;
revoke insert, update, delete, truncate, references, trigger on public.visits from anon, authenticated;
alter table public.reviews enable row level security;
create policy atlas_read on public.reviews for select to anon, authenticated using (public.can_read_atlas());
grant select on public.reviews to anon, authenticated;
revoke insert, update, delete, truncate, references, trigger on public.reviews from anon, authenticated;
alter table public.ratings enable row level security;
create policy atlas_read on public.ratings for select to anon, authenticated using (public.can_read_atlas());
grant select on public.ratings to anon, authenticated;
revoke insert, update, delete, truncate, references, trigger on public.ratings from anon, authenticated;
alter table public.spots enable row level security;
create policy atlas_read on public.spots for select to anon, authenticated using (public.can_read_atlas());
grant select on public.spots to anon, authenticated;
revoke insert, update, delete, truncate, references, trigger on public.spots from anon, authenticated;
alter table public.photos enable row level security;
create policy atlas_read on public.photos for select to anon, authenticated using (public.can_read_atlas());
grant select on public.photos to anon, authenticated;
revoke insert, update, delete, truncate, references, trigger on public.photos from anon, authenticated;
alter table public.achievements enable row level security;
create policy atlas_read on public.achievements for select to anon, authenticated using (public.can_read_atlas());
grant select on public.achievements to anon, authenticated;
revoke insert, update, delete, truncate, references, trigger on public.achievements from anon, authenticated;
alter table public.vibe_ratings enable row level security;
create policy atlas_read on public.vibe_ratings for select to anon, authenticated using (public.can_read_atlas());
grant select on public.vibe_ratings to anon, authenticated;
revoke insert, update, delete, truncate, references, trigger on public.vibe_ratings from anon, authenticated;
alter table public.editors enable row level security;
revoke insert, update, delete, truncate, references, trigger on public.editors from anon, authenticated;
alter table public.profiles enable row level security;
create policy own_profile on public.profiles for select to authenticated using (id = auth.uid());
grant select on public.profiles to authenticated;
revoke insert, update, delete, truncate, references, trigger on public.profiles from anon, authenticated;
alter table public.atlas_revision enable row level security;
revoke insert, update, delete, truncate, references, trigger on public.atlas_revision from anon, authenticated;
create function public.read_atlas() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
 if not public.can_read_atlas() then return null; end if;
 return jsonb_build_object('revision', (select revision from public.atlas_revision where id = 1), 'data', jsonb_build_object(
'settings', (select jsonb_strip_nulls(jsonb_build_object('id', id,'title', title,'motto', motto,'people', people,'home', home,'isPublic', is_public,'vibeDimensions', vibe_dimensions,'vibeWeights', vibe_weights,'hasSeed', has_seed)) from public.settings where id = 'atlas'),
'places', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', id,'iso3', iso3,'country', country,'city', city,'region', region,'lat', lat,'lng', lng,'status', status,'wishReason', wish_reason,'wishPriority', wish_priority,'createdAt', created_at)) order by id) from public.places), '[]'::jsonb),
'trips', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', id,'name', name,'startDate', start_date,'endDate', end_date,'summary', summary,'highlights', highlights)) order by id) from public.trips), '[]'::jsonb),
'tripStops', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', id,'tripId', trip_id,'placeId', place_id,'position', position)) order by id) from public.trip_stops), '[]'::jsonb),
'tripDays', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', id,'tripId', trip_id,'date', date,'placeId', place_id,'summary', summary)) order by id) from public.trip_days), '[]'::jsonb),
'visits', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', id,'placeId', place_id,'tripId', trip_id,'startDate', start_date,'endDate', end_date)) order by id) from public.visits), '[]'::jsonb),
'reviews', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', id,'placeId', place_id,'person', person,'notes', notes,'review', review)) order by id) from public.reviews), '[]'::jsonb),
'ratings', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', id,'placeId', place_id,'person', person,'category', category,'score', score)) order by id) from public.ratings), '[]'::jsonb),
'spots', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', id,'placeId', place_id,'name', name,'kind', kind,'lat', lat,'lng', lng,'note', note,'person', person)) order by id) from public.spots), '[]'::jsonb),
'photos', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', id,'placeId', place_id,'path', path,'thumbPath', thumb_path,'caption', caption,'bytes', bytes,'width', width,'height', height,'takenAt', taken_at)) order by id) from public.photos), '[]'::jsonb),
'achievements', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', id,'unlockedAt', unlocked_at)) order by id) from public.achievements), '[]'::jsonb),
'vibeRatings', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', id,'iso3', iso3,'person', person,'dimension', dimension,'score', score)) order by id) from public.vibe_ratings), '[]'::jsonb)));
end; $$;
create function public.save_atlas(snapshot jsonb, expected_revision bigint) returns bigint language plpgsql security definer set search_path = '' as $$
declare current_revision bigint;
begin
 if not public.is_editor() then raise exception 'Only allowed editors may save this atlas' using errcode = '42501'; end if;
 select revision into current_revision from public.atlas_revision where id = 1 for update;
 if current_revision <> expected_revision then raise exception 'The shared atlas changed. Reload it before editing again.' using errcode = '40001'; end if;
 if snapshot->'settings'->>'id' <> 'atlas' or snapshot->'settings' is null then raise exception 'Invalid atlas settings'; end if;
 if jsonb_typeof(snapshot->'places') is distinct from 'array' then raise exception 'Missing or invalid places'; end if;
 if jsonb_typeof(snapshot->'trips') is distinct from 'array' then raise exception 'Missing or invalid trips'; end if;
 if jsonb_typeof(snapshot->'tripStops') is distinct from 'array' then raise exception 'Missing or invalid tripStops'; end if;
 if jsonb_typeof(snapshot->'tripDays') is distinct from 'array' then raise exception 'Missing or invalid tripDays'; end if;
 if jsonb_typeof(snapshot->'visits') is distinct from 'array' then raise exception 'Missing or invalid visits'; end if;
 if jsonb_typeof(snapshot->'reviews') is distinct from 'array' then raise exception 'Missing or invalid reviews'; end if;
 if jsonb_typeof(snapshot->'ratings') is distinct from 'array' then raise exception 'Missing or invalid ratings'; end if;
 if jsonb_typeof(snapshot->'spots') is distinct from 'array' then raise exception 'Missing or invalid spots'; end if;
 if jsonb_typeof(snapshot->'photos') is distinct from 'array' then raise exception 'Missing or invalid photos'; end if;
 if jsonb_typeof(snapshot->'achievements') is distinct from 'array' then raise exception 'Missing or invalid achievements'; end if;
 if jsonb_typeof(snapshot->'vibeRatings') is distinct from 'array' then raise exception 'Missing or invalid vibeRatings'; end if;
delete from public.vibe_ratings;
delete from public.achievements;
delete from public.photos;
delete from public.spots;
delete from public.ratings;
delete from public.reviews;
delete from public.visits;
delete from public.trip_days;
delete from public.trip_stops;
delete from public.trips;
delete from public.places;
delete from public.settings;
insert into public.settings (id, title, motto, people, home, is_public, vibe_dimensions, vibe_weights, has_seed) select "id", "title", "motto", "people", "home", "isPublic", "vibeDimensions", "vibeWeights", "hasSeed" from jsonb_to_recordset(jsonb_build_array(snapshot->'settings')) as r("id" text, "title" text, "motto" text, "people" jsonb, "home" jsonb, "isPublic" boolean, "vibeDimensions" jsonb, "vibeWeights" jsonb, "hasSeed" boolean);
insert into public.places (id, iso3, country, city, region, lat, lng, status, wish_reason, wish_priority, created_at) select "id", "iso3", "country", "city", "region", "lat", "lng", "status", "wishReason", "wishPriority", "createdAt" from jsonb_to_recordset(snapshot->'places') as r("id" text, "iso3" text, "country" text, "city" text, "region" text, "lat" double precision, "lng" double precision, "status" text, "wishReason" text, "wishPriority" int, "createdAt" timestamptz);
insert into public.trips (id, name, start_date, end_date, summary, highlights) select "id", "name", "startDate", "endDate", "summary", "highlights" from jsonb_to_recordset(snapshot->'trips') as r("id" text, "name" text, "startDate" date, "endDate" date, "summary" text, "highlights" jsonb);
insert into public.trip_stops (id, trip_id, place_id, position) select "id", "tripId", "placeId", "position" from jsonb_to_recordset(snapshot->'tripStops') as r("id" text, "tripId" text, "placeId" text, "position" int);
insert into public.trip_days (id, trip_id, date, place_id, summary) select "id", "tripId", "date", "placeId", "summary" from jsonb_to_recordset(snapshot->'tripDays') as r("id" text, "tripId" text, "date" date, "placeId" text, "summary" text);
insert into public.visits (id, place_id, trip_id, start_date, end_date) select "id", "placeId", "tripId", "startDate", "endDate" from jsonb_to_recordset(snapshot->'visits') as r("id" text, "placeId" text, "tripId" text, "startDate" date, "endDate" date);
insert into public.reviews (id, place_id, person, notes, review) select "id", "placeId", "person", "notes", "review" from jsonb_to_recordset(snapshot->'reviews') as r("id" text, "placeId" text, "person" text, "notes" text, "review" text);
insert into public.ratings (id, place_id, person, category, score) select "id", "placeId", "person", "category", "score" from jsonb_to_recordset(snapshot->'ratings') as r("id" text, "placeId" text, "person" text, "category" text, "score" int);
insert into public.spots (id, place_id, name, kind, lat, lng, note, person) select "id", "placeId", "name", "kind", "lat", "lng", "note", "person" from jsonb_to_recordset(snapshot->'spots') as r("id" text, "placeId" text, "name" text, "kind" text, "lat" double precision, "lng" double precision, "note" text, "person" text);
insert into public.photos (id, place_id, path, thumb_path, caption, bytes, width, height, taken_at) select "id", "placeId", "path", "thumbPath", "caption", "bytes", "width", "height", "takenAt" from jsonb_to_recordset(snapshot->'photos') as r("id" text, "placeId" text, "path" text, "thumbPath" text, "caption" text, "bytes" int, "width" int, "height" int, "takenAt" date);
insert into public.achievements (id, unlocked_at) select "id", "unlockedAt" from jsonb_to_recordset(snapshot->'achievements') as r("id" text, "unlockedAt" timestamptz);
insert into public.vibe_ratings (id, iso3, person, dimension, score) select "id", "iso3", "person", "dimension", "score" from jsonb_to_recordset(snapshot->'vibeRatings') as r("id" text, "iso3" text, "person" text, "dimension" text, "score" double precision);
 update public.atlas_revision set revision = revision + 1 where id = 1 returning revision into current_revision;
 return current_revision;
end; $$;
revoke all on function public.save_atlas(jsonb, bigint) from public, anon;
grant execute on function public.save_atlas(jsonb, bigint) to authenticated;
revoke all on function public.read_atlas(), public.is_editor(), public.can_read_atlas() from public;
grant execute on function public.read_atlas(), public.is_editor(), public.can_read_atlas() to anon, authenticated;

-- Private storage; signed URLs only after the same atlas read policy passes.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 400000, array['image/jpeg']);
create policy atlas_photos_read on storage.objects for select to anon, authenticated using (bucket_id = 'photos' and public.can_read_atlas());
create policy atlas_photos_insert on storage.objects for insert to authenticated with check (bucket_id = 'photos' and public.is_editor() and (storage.foldername(name))[1] = 'atlas');
create policy atlas_photos_delete on storage.objects for delete to authenticated using (bucket_id = 'photos' and public.is_editor());
commit;
