create role anon nologin; create role authenticated nologin; create role gate login password 'gate' ; grant anon,authenticated to gate;
create schema auth; create table auth.users(id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}'); create table auth.mfa_factors(id uuid default gen_random_uuid(), user_id uuid);
create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
create function auth.uid() returns uuid language sql stable as $$select (auth.jwt()->>'sub')::uuid$$;
grant usage on schema auth,public to anon,authenticated; grant execute on all functions in schema auth to anon,authenticated;
create publication supabase_realtime;
