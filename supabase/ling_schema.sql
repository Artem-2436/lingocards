-- LingoCards: схема и функции Supabase (проект epklfzbvlqzarptpwsdn)
-- Все таблицы только с префиксом ling_. Авторизация своя: auth.users не используется.

-- Таблицы (созданы в проекте nfa-forum / supabase):
--   public.ling_profiles(id uuid pk, login text unique, email text, display_name text, password_hash text, created_at, updated_at)
--   public.ling_sessions(token text pk, user_id uuid -> ling_profiles, created_at, last_seen_at, expires_at)
--   public.ling_progress(user_id uuid pk -> ling_profiles, data jsonb, updated_at)
--   public.ling_sets(user_id uuid, id text, data jsonb, updated_at, pk(user_id, id))
--   public.ling_tests(user_id uuid, id text, title text, data jsonb, created_at, updated_at, pk(user_id, id))
--   public.ling_test_blocks(user_id uuid, test_id text, id text, position int, type text, data jsonb, pk(user_id, test_id, id))
--   public.ling_cards(user_id uuid, set_id text, term text, favorite bool, difficult bool, updated_at, pk(user_id, set_id, term))
-- На всех таблицах включён RLS без политик, прямой доступ anon/authenticated отозван.

create or replace function public.ling_hash(pw text) returns text
language sql security definer set search_path = public, extensions as $$
  select extensions.crypt(pw, extensions.gen_salt('bf', 10))
$$;

create or replace function public.ling_auth(p_token text) returns uuid
language sql security definer set search_path = public as $$
  select user_id from public.ling_sessions
  where token = p_token and expires_at > now() and length(coalesce(p_token, '')) > 10
  limit 1
$$;

-- ling_register(p_login, p_password, p_display_name default '')
--   -> {ok:true, token, profile:{id, login, display_name}} | {ok:false, error: bad_login|bad_password|login_taken}
create or replace function public.ling_register(p_login text, p_password text, p_display_name text default '') returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_login text := lower(btrim(coalesce(p_login, '')));
  v_pw text := coalesce(p_password, '');
  v_name text := btrim(coalesce(p_display_name, ''));
  v_id uuid;
  v_token text;
begin
  if length(v_login) < 3 or length(v_login) > 40 or v_login !~ '^[a-z0-9_.@-]+$' then
    return jsonb_build_object('ok', false, 'error', 'bad_login');
  end if;
  if length(v_pw) < 4 then
    return jsonb_build_object('ok', false, 'error', 'bad_password');
  end if;
  if exists(select 1 from ling_profiles where login = v_login) then
    return jsonb_build_object('ok', false, 'error', 'login_taken');
  end if;
  insert into ling_profiles(login, display_name, password_hash)
  values (v_login, coalesce(nullif(v_name, ''), v_login), ling_hash(v_pw))
  returning id into v_id;
  v_token := encode(gen_random_bytes(24), 'hex');
  insert into ling_sessions(token, user_id) values (v_token, v_id);
  return jsonb_build_object('ok', true, 'token', v_token,
    'profile', jsonb_build_object('id', v_id, 'login', v_login, 'display_name', coalesce(nullif(v_name, ''), v_login)));
exception when unique_violation then
  return jsonb_build_object('ok', false, 'error', 'login_taken');
end $$;

-- ling_login(p_login, p_password) -> {ok:true, token, profile} | {ok:false, error: bad_credentials}
create or replace function public.ling_login(p_login text, p_password text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_login text := lower(btrim(coalesce(p_login, '')));
  v_pw text := coalesce(p_password, '');
  v_row ling_profiles%rowtype;
  v_token text;
begin
  select * into v_row from ling_profiles where login = v_login;
  if not found then return jsonb_build_object('ok', false, 'error', 'bad_credentials'); end if;
  if v_row.password_hash <> extensions.crypt(v_pw, v_row.password_hash) then
    return jsonb_build_object('ok', false, 'error', 'bad_credentials');
  end if;
  v_token := encode(gen_random_bytes(24), 'hex');
  insert into ling_sessions(token, user_id) values (v_token, v_row.id);
  return jsonb_build_object('ok', true, 'token', v_token,
    'profile', jsonb_build_object('id', v_row.id, 'login', v_row.login, 'display_name', v_row.display_name));
end $$;

-- ling_logout(p_token) -> {ok:true}
create or replace function public.ling_logout(p_token text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  delete from ling_sessions where token = p_token;
  return jsonb_build_object('ok', true);
end $$;

-- ling_me(p_token) -> {ok:true, profile} | {ok:false, error: unauthorized}
create or replace function public.ling_me(p_token text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := ling_auth(p_token);
  v_row ling_profiles%rowtype;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'unauthorized'); end if;
  select * into v_row from ling_profiles where id = v_uid;
  update ling_sessions set last_seen_at = now() where token = p_token;
  return jsonb_build_object('ok', true,
    'profile', jsonb_build_object('id', v_row.id, 'login', v_row.login, 'display_name', v_row.display_name));
end $$;

-- ling_state(v_uid) -> {ok, profile, progress, sets, tests, cards}
create or replace function public.ling_state(v_uid uuid) returns jsonb
language sql security definer set search_path = public as $$
select jsonb_build_object(
  'ok', true,
  'profile', (select jsonb_build_object('id', id, 'login', login, 'display_name', display_name) from ling_profiles where id = v_uid),
  'progress', coalesce((select data from ling_progress where user_id = v_uid), '{}'::jsonb),
  'sets', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'data', data, 'updated_at', updated_at)) from ling_sets where user_id = v_uid), '[]'::jsonb),
  'tests', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'title', t.title, 'data', t.data, 'updated_at', t.updated_at,
      'blocks', coalesce((select jsonb_agg(jsonb_build_object('id', b.id, 'position', b.position, 'type', b.type, 'data', b.data) order by b.position, b.id)
                          from ling_test_blocks b where b.user_id = v_uid and b.test_id = t.id), '[]'::jsonb)))
      from ling_tests t where t.user_id = v_uid), '[]'::jsonb),
  'cards', coalesce((select jsonb_agg(jsonb_build_object('set_id', set_id, 'term', term, 'favorite', favorite, 'difficult', difficult)) from ling_cards where user_id = v_uid), '[]'::jsonb)
)
$$;

-- ling_pull(p_token) -> полное состояние пользователя
create or replace function public.ling_pull(p_token text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := ling_auth(p_token);
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'unauthorized'); end if;
  update ling_sessions set last_seen_at = now() where token = p_token;
  return ling_state(v_uid);
end $$;

-- ling_sync(p_token, p_payload) -> полное состояние после сохранения
-- p_payload: {progress?: object, sets?: [{id, data}], tests?: [{id, title, data, blocks:[{id, position, type, data}]}],
--             cards?: [{set_id, term, favorite, difficult}], deleted?: {sets?: [id], tests?: [id], cards?: [{set_id, term}]}}
create or replace function public.ling_sync(p_token text, p_payload jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := ling_auth(p_token);
  v_item jsonb;
  v_test jsonb;
  v_block jsonb;
  v_deleted jsonb := coalesce(p_payload->'deleted', '{}'::jsonb);
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'unauthorized'); end if;
  if p_payload ? 'progress' and jsonb_typeof(p_payload->'progress') = 'object' then
    insert into ling_progress(user_id, data, updated_at) values (v_uid, p_payload->'progress', now())
    on conflict (user_id) do update set data = excluded.data, updated_at = now();
  end if;
  if jsonb_typeof(v_deleted->'sets') = 'array' then
    delete from ling_sets s where s.user_id = v_uid and s.id in (select jsonb_array_elements_text(v_deleted->'sets'));
  end if;
  if jsonb_typeof(v_deleted->'tests') = 'array' then
    delete from ling_tests t where t.user_id = v_uid and t.id in (select jsonb_array_elements_text(v_deleted->'tests'));
  end if;
  if jsonb_typeof(v_deleted->'cards') = 'array' then
    for v_item in select value from jsonb_array_elements(v_deleted->'cards') loop
      delete from ling_cards c where c.user_id = v_uid and c.set_id = coalesce(v_item->>'set_id', '') and c.term = coalesce(v_item->>'term', '');
    end loop;
  end if;
  if jsonb_typeof(p_payload->'sets') = 'array' then
    for v_item in select value from jsonb_array_elements(p_payload->'sets') loop
      if v_item ? 'id' then
        insert into ling_sets(user_id, id, data, updated_at) values (v_uid, v_item->>'id', coalesce(v_item->'data', '{}'::jsonb), now())
        on conflict (user_id, id) do update set data = excluded.data, updated_at = now();
      end if;
    end loop;
  end if;
  if jsonb_typeof(p_payload->'tests') = 'array' then
    for v_test in select value from jsonb_array_elements(p_payload->'tests') loop
      if v_test ? 'id' then
        insert into ling_tests(user_id, id, title, data, updated_at)
        values (v_uid, v_test->>'id', coalesce(v_test->>'title', ''), coalesce(v_test->'data', '{}'::jsonb), now())
        on conflict (user_id, id) do update set title = excluded.title, data = excluded.data, updated_at = now();
        delete from ling_test_blocks b where b.user_id = v_uid and b.test_id = v_test->>'id';
        if jsonb_typeof(v_test->'blocks') = 'array' then
          for v_block in select value from jsonb_array_elements(v_test->'blocks') loop
            insert into ling_test_blocks(user_id, test_id, id, position, type, data)
            values (v_uid, v_test->>'id', coalesce(v_block->>'id', gen_random_uuid()::text), coalesce((v_block->>'position')::int, 0), coalesce(v_block->>'type', ''), coalesce(v_block->'data', '{}'::jsonb))
            on conflict (user_id, test_id, id) do update set position = excluded.position, type = excluded.type, data = excluded.data;
          end loop;
        end if;
      end if;
    end loop;
  end if;
  if jsonb_typeof(p_payload->'cards') = 'array' then
    for v_item in select value from jsonb_array_elements(p_payload->'cards') loop
      if v_item ? 'set_id' and v_item ? 'term' then
        insert into ling_cards(user_id, set_id, term, favorite, difficult, updated_at)
        values (v_uid, v_item->>'set_id', v_item->>'term', coalesce((v_item->>'favorite')::boolean, false), coalesce((v_item->>'difficult')::boolean, false), now())
        on conflict (user_id, set_id, term) do update set favorite = excluded.favorite, difficult = excluded.difficult, updated_at = now();
      end if;
    end loop;
  end if;
  return ling_state(v_uid);
end $$;

-- Права: прямого доступа к таблицам нет, только функции.
revoke all on function public.ling_hash(text) from public, anon, authenticated;
revoke all on function public.ling_auth(text) from public, anon, authenticated;
revoke all on function public.ling_state(uuid) from public, anon, authenticated;
revoke all on table public.ling_profiles, public.ling_sessions, public.ling_progress, public.ling_sets, public.ling_tests, public.ling_test_blocks, public.ling_cards from anon, authenticated;
grant execute on function public.ling_register(text, text, text) to anon, authenticated;
grant execute on function public.ling_login(text, text) to anon, authenticated;
grant execute on function public.ling_logout(text) to anon, authenticated;
grant execute on function public.ling_me(text) to anon, authenticated;
grant execute on function public.ling_pull(text) to anon, authenticated;
grant execute on function public.ling_sync(text, jsonb) to anon, authenticated;
