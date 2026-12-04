-- =============================================================================
-- Skalzy — schéma initial (profils, progression, parrainage, registre d'achats)
-- =============================================================================
-- À exécuter tel quel dans le SQL Editor de Supabase (ou via `supabase db push`).
-- Rejouable : les tables/index utilisent IF NOT EXISTS, les fonctions CREATE OR REPLACE,
-- les triggers et politiques sont supprimés puis recréés.
--
-- Principes de sécurité :
--   * RLS activée sur TOUTES les tables : chacun ne voit que ses lignes.
--   * Les droits payants ou offerts (pro_until, energy_until, extra_lives gagnées,
--     crédits de parrainage) ne sont jamais modifiables par le client : privilèges
--     par colonne + triggers de garde. Seules les fonctions SECURITY DEFINER
--     ci-dessous (ou le serveur, avec la clé service_role) peuvent les changer.
--   * Toutes les fonctions SECURITY DEFINER fixent `search_path = ''` et
--     qualifient chaque nom (public.…, auth.…).
--
-- Correspondance avec l'app (mobile/src/store/progressStore.ts) :
--   completedLessons  -> lesson_completions      startedModules  -> module_starts
--   passedQuizzes     -> quiz_results (= badges) completedGames  -> game_completions
--   xp / streak / hearts / reviewLog / lastModuleId -> user_stats
--   xpByDay           -> daily_xp                missedExercises -> missed_exercises
--   energyUntil       -> profiles.energy_until   (entitlements) proUntil -> profiles.pro_until
--   Les dates en millisecondes côté app deviennent des timestamptz.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 0. Fonctions utilitaires
-- -----------------------------------------------------------------------------

-- Vrai quand la requête vient d'un client (clé anon ou utilisateur connecté via l'API),
-- faux pour le propriétaire des fonctions SECURITY DEFINER, postgres ou service_role.
create or replace function public.is_client_role()
returns boolean
language sql
stable
set search_path = ''
as $$
  select current_user in ('anon', 'authenticated');
$$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Code de parrainage : 6 caractères sans ambiguïté (pas de 0/O ni 1/I),
-- même alphabet que mobile/src/lib/referral.ts.
create or replace function public.generate_referral_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  candidate text;
  attempts int := 0;
begin
  loop
    candidate := '';
    for i in 1..6 loop
      candidate := candidate || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from public.profiles p where p.referral_code = candidate);
    attempts := attempts + 1;
    if attempts > 50 then
      raise exception 'Impossible de générer un code de parrainage unique';
    end if;
  end loop;
  return candidate;
end;
$$;

-- -----------------------------------------------------------------------------
-- 1. Profils (1 ligne par compte, créée automatiquement à l'inscription)
-- -----------------------------------------------------------------------------

create table if not exists public.profiles (
  id             uuid primary key references auth.users (id) on delete cascade,
  pseudo         text check (pseudo is null or char_length(pseudo) between 1 and 30),
  theme          text not null default 'menthe'
                   check (theme in ('menthe', 'indigo', 'corail', 'lime')),
  goal           text check (goal is null or goal in ('lancer', 'side', 'scaler', 'curieux')),
  daily_minutes  smallint not null default 10 check (daily_minutes in (5, 10, 15, 20)),
  referral_code  text not null unique
                   check (referral_code ~ '^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$'),
  referred_by    uuid references public.profiles (id) on delete set null
                   check (referred_by is null or referred_by <> id),
  -- Fin du Pro « daté » : jours offerts par le parrainage, et plus tard l'expiration
  -- de l'abonnement recopiée par le webhook RevenueCat.
  pro_until      timestamptz,
  -- Fin des vies illimitées achetées (packs 24 h / 7 jours).
  energy_until   timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create index if not exists profiles_referred_by_idx on public.profiles (referred_by);

create or replace function public.profiles_before_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.referral_code is null then
    new.referral_code := public.generate_referral_code();
  end if;
  return new;
end;
$$;

-- Garde-fou en plus des privilèges par colonne : même si quelqu'un rouvre un jour
-- les droits UPDATE, un client ne peut pas toucher aux champs sensibles.
create or replace function public.profiles_guard_sensitive()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.is_client_role() and (
       new.id            is distinct from old.id
    or new.referral_code is distinct from old.referral_code
    or new.referred_by   is distinct from old.referred_by
    or new.pro_until     is distinct from old.pro_until
    or new.energy_until  is distinct from old.energy_until
    or new.created_at    is distinct from old.created_at
  ) then
    raise exception 'Champ protégé : modification réservée au serveur'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_before_insert on public.profiles;
create trigger profiles_before_insert
  before insert on public.profiles
  for each row execute function public.profiles_before_insert();

drop trigger if exists profiles_guard_sensitive on public.profiles;
create trigger profiles_guard_sensitive
  before update on public.profiles
  for each row execute function public.profiles_guard_sensitive();

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 2. Statistiques (1 ligne par compte) : XP, série, vies, révisions du jour
-- -----------------------------------------------------------------------------
-- Vies côté app = lives (recharge naturelle, 0 à 5) + extra_lives (packs achetés).
-- Le client peut consommer des extra_lives (les faire baisser) mais jamais en ajouter.

create table if not exists public.user_stats (
  user_id           uuid primary key references public.profiles (id) on delete cascade,
  xp                integer not null default 0 check (xp >= 0),
  streak_count      integer not null default 0 check (streak_count >= 0),
  streak_last_day   date,
  lives             smallint not null default 5 check (lives between 0 and 5),
  lives_updated_at  timestamptz not null default now(),
  extra_lives       integer not null default 0 check (extra_lives >= 0),
  review_day        date,
  review_count      smallint not null default 0 check (review_count between 0 and 3),
  last_module_id    text,
  updated_at        timestamptz not null default now()
);

create or replace function public.user_stats_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.is_client_role() then
    if new.user_id is distinct from old.user_id then
      raise exception 'Champ protégé : user_id' using errcode = '42501';
    end if;
    if new.extra_lives > old.extra_lives then
      raise exception 'Les vies achetées ne peuvent être créditées que par le serveur'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists user_stats_guard on public.user_stats;
create trigger user_stats_guard
  before update on public.user_stats
  for each row execute function public.user_stats_guard();

drop trigger if exists user_stats_set_updated_at on public.user_stats;
create trigger user_stats_set_updated_at
  before update on public.user_stats
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 3. Progression détaillée (tables normalisées, 1 ligne par élément)
-- -----------------------------------------------------------------------------
-- Les triggers « keep_best » rendent les upserts sûrs pour la synchro hors ligne
-- et multi-appareils : la 1re date de réussite et le meilleur score sont conservés,
-- quel que soit l'ordre d'arrivée des écritures.

create table if not exists public.lesson_completions (
  user_id        uuid not null references public.profiles (id) on delete cascade,
  lesson_id      text not null,
  completed_at   timestamptz not null default now(),
  best_mistakes  integer not null default 0 check (best_mistakes >= 0),
  primary key (user_id, lesson_id)
);

create table if not exists public.module_starts (
  user_id     uuid not null references public.profiles (id) on delete cascade,
  module_id   text not null,
  started_at  timestamptz not null default now(),
  primary key (user_id, module_id)
);

-- Quiz final réussi = badge du module.
create table if not exists public.quiz_results (
  user_id     uuid not null references public.profiles (id) on delete cascade,
  module_id   text not null,
  passed_at   timestamptz not null default now(),
  best_score  numeric(4, 3) not null check (best_score between 0 and 1),
  primary key (user_id, module_id)
);

create table if not exists public.game_completions (
  user_id       uuid not null references public.profiles (id) on delete cascade,
  game_id       text not null,
  completed_at  timestamptz not null default now(),
  best_score    numeric(4, 3) not null check (best_score between 0 and 1),
  primary key (user_id, game_id)
);

-- XP gagnés par jour (calendrier de série, écran stats, objectif quotidien).
create table if not exists public.daily_xp (
  user_id  uuid not null references public.profiles (id) on delete cascade,
  day      date not null,
  xp       integer not null default 0 check (xp >= 0),
  primary key (user_id, day)
);

-- Exercices ratés (prioritaires en révision).
create table if not exists public.missed_exercises (
  user_id         uuid not null references public.profiles (id) on delete cascade,
  exercise_id     text not null,
  miss_count      integer not null default 1 check (miss_count >= 1),
  last_missed_at  timestamptz not null default now(),
  primary key (user_id, exercise_id)
);

create index if not exists missed_exercises_priority_idx
  on public.missed_exercises (user_id, miss_count desc, last_missed_at desc);
create index if not exists module_starts_user_started_idx
  on public.module_starts (user_id, started_at);

create or replace function public.lesson_completions_keep_best()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.completed_at  := least(old.completed_at, new.completed_at);
  new.best_mistakes := least(old.best_mistakes, new.best_mistakes);
  return new;
end;
$$;

create or replace function public.module_starts_keep_first()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.started_at := least(old.started_at, new.started_at);
  return new;
end;
$$;

create or replace function public.quiz_results_keep_best()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.passed_at  := least(old.passed_at, new.passed_at);
  new.best_score := greatest(old.best_score, new.best_score);
  return new;
end;
$$;

create or replace function public.game_completions_keep_best()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.completed_at := least(old.completed_at, new.completed_at);
  new.best_score   := greatest(old.best_score, new.best_score);
  return new;
end;
$$;

drop trigger if exists lesson_completions_keep_best on public.lesson_completions;
create trigger lesson_completions_keep_best
  before update on public.lesson_completions
  for each row execute function public.lesson_completions_keep_best();

drop trigger if exists module_starts_keep_first on public.module_starts;
create trigger module_starts_keep_first
  before update on public.module_starts
  for each row execute function public.module_starts_keep_first();

drop trigger if exists quiz_results_keep_best on public.quiz_results;
create trigger quiz_results_keep_best
  before update on public.quiz_results
  for each row execute function public.quiz_results_keep_best();

drop trigger if exists game_completions_keep_best on public.game_completions;
create trigger game_completions_keep_best
  before update on public.game_completions
  for each row execute function public.game_completions_keep_best();

-- -----------------------------------------------------------------------------
-- 4. Parrainages
-- -----------------------------------------------------------------------------

create table if not exists public.referrals (
  id             bigint generated always as identity primary key,
  -- Parrain supprimé : la ligne reste (referrer_id = null) pour que le filleul
  -- ne puisse pas réutiliser un code une 2e fois.
  referrer_id    uuid references public.profiles (id) on delete set null,
  referee_id     uuid not null references public.profiles (id) on delete cascade,
  code           text not null,
  created_at     timestamptz not null default now(),
  -- Jours de Pro crédités à chacun (historique, utile si les règles changent).
  referrer_days  smallint not null default 1 check (referrer_days >= 0),
  referee_days   smallint not null default 3 check (referee_days >= 0),
  constraint referrals_one_per_referee unique (referee_id),
  constraint referrals_no_self check (referrer_id is null or referrer_id <> referee_id)
);

create index if not exists referrals_referrer_idx on public.referrals (referrer_id, created_at desc);

-- -----------------------------------------------------------------------------
-- 5. Registre des achats (préparé pour les webhooks RevenueCat, pas encore branché)
-- -----------------------------------------------------------------------------

create table if not exists public.purchases_ledger (
  id              bigint generated always as identity primary key,
  -- Conservé (anonymisé) si le compte est supprimé : obligations comptables
  -- et protection contre le rejeu d'une transaction.
  user_id         uuid references public.profiles (id) on delete set null,
  product_id      text not null,               -- ex. app.skalzy.ios.hearts5
  transaction_id  text not null unique,        -- id de transaction App Store / RevenueCat
  event_type      text,                        -- type d'événement RevenueCat (INITIAL_PURCHASE…)
  environment     text not null default 'PRODUCTION'
                    check (environment in ('PRODUCTION', 'SANDBOX')),
  purchased_at    timestamptz not null,
  -- Effet appliqué, ex. {"extra_lives": 5} ou {"energy_until": "2026-12-10T…"}.
  effect          jsonb not null default '{}'::jsonb,
  applied_at      timestamptz,                 -- null tant que l'effet n'est pas appliqué
  raw_event       jsonb,                       -- charge utile brute du webhook (audit)
  created_at      timestamptz not null default now()
);

create index if not exists purchases_ledger_user_idx on public.purchases_ledger (user_id, purchased_at desc);

-- -----------------------------------------------------------------------------
-- 6. Création automatique du profil à l'inscription
-- -----------------------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  wanted_pseudo text := nullif(btrim(new.raw_user_meta_data ->> 'pseudo'), '');
begin
  insert into public.profiles (id, pseudo)
  values (new.id, left(wanted_pseudo, 30))
  on conflict (id) do nothing;

  insert into public.user_stats (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Comptes déjà créés avant cette migration (comptes de test, par exemple).
insert into public.profiles (id)
select u.id from auth.users u
on conflict (id) do nothing;

insert into public.user_stats (user_id)
select p.id from public.profiles p
on conflict (user_id) do nothing;

-- -----------------------------------------------------------------------------
-- 7. RLS : chaque utilisateur ne lit et n'écrit que ses lignes
-- -----------------------------------------------------------------------------

alter table public.profiles           enable row level security;
alter table public.user_stats         enable row level security;
alter table public.lesson_completions enable row level security;
alter table public.module_starts      enable row level security;
alter table public.quiz_results       enable row level security;
alter table public.game_completions   enable row level security;
alter table public.daily_xp           enable row level security;
alter table public.missed_exercises   enable row level security;
alter table public.referrals          enable row level security;
alter table public.purchases_ledger   enable row level security;

-- Profils : lecture et mise à jour de son propre profil (colonnes autorisées plus bas).
-- Pas d'INSERT (trigger d'inscription) ni de DELETE (delete_my_account).
drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles
  for select to authenticated using (id = (select auth.uid()));

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

drop policy if exists user_stats_select_own on public.user_stats;
create policy user_stats_select_own on public.user_stats
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists user_stats_update_own on public.user_stats;
create policy user_stats_update_own on public.user_stats
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Tables de progression : CRUD complet sur ses propres lignes.
do $$
declare
  t text;
begin
  foreach t in array array['lesson_completions', 'module_starts', 'quiz_results',
                           'game_completions', 'daily_xp', 'missed_exercises']
  loop
    execute format('drop policy if exists %I on public.%I', t || '_own', t);
    execute format(
      'create policy %I on public.%I for all to authenticated '
      'using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))',
      t || '_own', t);
  end loop;
end;
$$;

-- Parrainages : lecture seule, côté parrain comme côté filleul. Écriture via redeem_referral.
drop policy if exists referrals_select_own on public.referrals;
create policy referrals_select_own on public.referrals
  for select to authenticated
  using (referrer_id = (select auth.uid()) or referee_id = (select auth.uid()));

-- Achats : lecture seule de ses achats. Écriture par le serveur (service_role).
drop policy if exists purchases_ledger_select_own on public.purchases_ledger;
create policy purchases_ledger_select_own on public.purchases_ledger
  for select to authenticated using (user_id = (select auth.uid()));

-- -----------------------------------------------------------------------------
-- 8. Privilèges : Supabase donne ALL aux rôles anon/authenticated par défaut,
--    on resserre au strict nécessaire (la RLS filtre ensuite les lignes).
-- -----------------------------------------------------------------------------

revoke all on public.profiles, public.user_stats, public.lesson_completions,
              public.module_starts, public.quiz_results, public.game_completions,
              public.daily_xp, public.missed_exercises, public.referrals,
              public.purchases_ledger
  from anon, authenticated;

grant select on public.profiles to authenticated;
grant update (pseudo, theme, goal, daily_minutes) on public.profiles to authenticated;

grant select on public.user_stats to authenticated;
grant update (xp, streak_count, streak_last_day, lives, lives_updated_at, extra_lives,
              review_day, review_count, last_module_id)
  on public.user_stats to authenticated;

grant select, insert, update, delete on public.lesson_completions, public.module_starts,
  public.quiz_results, public.game_completions, public.daily_xp, public.missed_exercises
  to authenticated;

grant select on public.referrals, public.purchases_ledger to authenticated;

grant all on public.profiles, public.user_stats, public.lesson_completions,
             public.module_starts, public.quiz_results, public.game_completions,
             public.daily_xp, public.missed_exercises, public.referrals,
             public.purchases_ledger
  to service_role;

-- -----------------------------------------------------------------------------
-- 9. RPC redeem_referral(code) : utiliser un code de parrainage
-- -----------------------------------------------------------------------------
-- Règles (cahier des charges §5) : le filleul gagne 3 jours de Pro, une seule fois
-- par compte ; le parrain gagne 1 jour ; jamais avec son propre code. Les jours
-- s'ajoutent à partir de max(maintenant, pro_until).
-- Anti-triche : le code doit être utilisé dans les 7 jours qui suivent la création
-- du compte du filleul (« à l'inscription »), et le parrainage croisé est refusé
-- (A parraine B, puis B ne peut pas parrainer A).
-- Retour JSON : {"status": "ok" | "code_invalide" | "propre_code" | "deja_utilise"
--                          | "trop_tard" | "croise", ...}
-- Atomique (une transaction, lignes verrouillées) et idempotente : un 2e appel,
-- même concurrent, renvoie "deja_utilise" sans rien créditer.

create or replace function public.redeem_referral(code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  referee_days  constant int := 3;
  referrer_days constant int := 1;
  redeem_window constant interval := interval '7 days';
  me            uuid := auth.uid();
  normalized    text := upper(regexp_replace(coalesce(code, ''), '[^A-Za-z0-9]', '', 'g'));
  referrer      uuid;
  signed_up_at  timestamptz;
  new_pro_until timestamptz;
begin
  if me is null then
    raise exception 'Connexion requise' using errcode = '28000';
  end if;

  if normalized !~ '^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$' then
    return jsonb_build_object('status', 'code_invalide');
  end if;

  select p.id into referrer from public.profiles p where p.referral_code = normalized;
  if referrer is null then
    return jsonb_build_object('status', 'code_invalide');
  end if;
  if referrer = me then
    return jsonb_build_object('status', 'propre_code');
  end if;

  -- Verrouille les deux profils dans un ordre stable (évite les interblocages
  -- si deux personnes utilisent le code l'une de l'autre au même moment).
  perform 1 from public.profiles p
   where p.id in (me, referrer)
   order by p.id
   for update;

  if exists (select 1 from public.referrals r where r.referee_id = me)
     or exists (select 1 from public.profiles p where p.id = me and p.referred_by is not null) then
    return jsonb_build_object('status', 'deja_utilise');
  end if;

  -- Date d'inscription : celle d'auth.users (source de vérité), sinon celle du profil.
  select coalesce(u.created_at, p.created_at) into signed_up_at
    from public.profiles p
    left join auth.users u on u.id = p.id
   where p.id = me;
  if signed_up_at < now() - redeem_window then
    return jsonb_build_object('status', 'trop_tard');
  end if;

  if exists (select 1 from public.profiles p where p.id = referrer and p.referred_by = me)
     or exists (select 1 from public.referrals r where r.referrer_id = me and r.referee_id = referrer) then
    return jsonb_build_object('status', 'croise');
  end if;

  begin
    insert into public.referrals (referrer_id, referee_id, code, referrer_days, referee_days)
    values (referrer, me, normalized, referrer_days, referee_days);
  exception when unique_violation then
    return jsonb_build_object('status', 'deja_utilise');
  end;

  update public.profiles p
     set referred_by = referrer,
         pro_until   = greatest(now(), coalesce(p.pro_until, now())) + make_interval(days => referee_days)
   where p.id = me
  returning p.pro_until into new_pro_until;

  update public.profiles p
     set pro_until = greatest(now(), coalesce(p.pro_until, now())) + make_interval(days => referrer_days)
   where p.id = referrer;

  return jsonb_build_object(
    'status', 'ok',
    'code', normalized,
    'bonus_days', referee_days,
    'pro_until', new_pro_until
  );
end;
$$;

revoke all on function public.redeem_referral(text) from public, anon;
grant execute on function public.redeem_referral(text) to authenticated;

-- -----------------------------------------------------------------------------
-- 10. RPC delete_my_account() : suppression du compte (obligatoire App Store)
-- -----------------------------------------------------------------------------
-- Supprime l'utilisateur d'auth.users ; les cascades effacent profil, statistiques,
-- progression et parrainages. Le registre d'achats est conservé sans user_id.
-- Côté app : appeler la RPC puis supabase.auth.signOut().

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'Connexion requise' using errcode = '28000';
  end if;
  delete from auth.users u where u.id = me;
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- Les fonctions internes ne sont pas des RPC appelables par les clients.
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.generate_referral_code() from public, anon, authenticated;
