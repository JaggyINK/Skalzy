-- =============================================================================
-- Skalzy — migration 0002 : gemmes et boutique côté serveur, ligues hebdomadaires,
-- amis, achats RevenueCat (registre + application des effets).
-- =============================================================================
-- Prérequis : 0001_initial.sql déjà installée. À exécuter tel quel dans le SQL Editor
-- (ou `supabase db push`). Rejouable : IF NOT EXISTS, CREATE OR REPLACE, triggers et
-- politiques supprimés puis recréés. N'efface aucune donnée. Le barème (game_config)
-- n'est inséré que s'il manque : une valeur modifiée à la main n'est pas écrasée.
--
-- Principes (mêmes que 0001) :
--   * RLS activée sur toutes les nouvelles tables ; chacun ne voit que ses lignes.
--   * Les gemmes, les gels de série, les tenues, les trophées et les quêtes récompensées
--     ne sont JAMAIS créditables par le client : pas de privilège UPDATE/INSERT sur ces
--     colonnes + triggers de garde. Seules les RPC SECURITY DEFINER ci-dessous les changent.
--   * Les ligues ne lisent pas daily_xp directement (le client peut y écrire ce qu'il veut) :
--     un trigger recopie dans league_xp_days, non modifiable par le client, uniquement les
--     jours de la semaine en cours (aujourd'hui ± 1 jour, heure de Paris) et plafonnés par jour.
--   * Fonctions SECURITY DEFINER : `search_path = ''`, noms qualifiés.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 0. Utilitaires : dates (Europe/Paris) et barème
-- -----------------------------------------------------------------------------

create or replace function public.paris_today()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'Europe/Paris')::date;
$$;

-- Lundi (heure de Paris) de la semaine contenant `at_time`.
create or replace function public.league_week_start(at_time timestamptz default now())
returns date
language sql
stable
set search_path = ''
as $$
  select date_trunc('week', at_time at time zone 'Europe/Paris')::date;
$$;

create table if not exists public.game_config (
  key          text primary key,
  value        integer not null,
  description  text
);

insert into public.game_config (key, value, description) values
  -- Gains (cf. mobile/src/lib/motivation/gems.ts, quests.ts, trophies.ts)
  ('gems.lesson',              5,   'Leçon terminée'),
  ('gems.perfect_lesson',      5,   'Bonus leçon sans faute'),
  ('gems.game',                5,   'Mini-jeu terminé'),
  ('gems.quiz_first',          20,  'Quiz final réussi la première fois'),
  ('gems.chest',               20,  'Coffre du jour (3 quêtes faites)'),
  ('gems.trophy_tier.1',       10,  'Trophée, palier 1'),
  ('gems.trophy_tier.2',       25,  'Trophée, palier 2'),
  ('gems.trophy_tier.3',       50,  'Trophée, palier 3'),
  ('gems.trophy_tier.4',       100, 'Trophée, palier 4'),
  ('quest.lessons-2',          10,  'Quête : 2 leçons'),
  ('quest.lessons-3',          15,  'Quête : 3 leçons'),
  ('quest.xp-30',              10,  'Quête : 30 XP'),
  ('quest.xp-50',              15,  'Quête : 50 XP'),
  ('quest.perfect-game',       15,  'Quête : mini-jeu sans erreur'),
  ('quest.perfect-lesson',     15,  'Quête : leçon sans faute'),
  ('quest.combo-10',           20,  'Quête : 10 d''affilée'),
  ('quest.review-1',           10,  'Quête : une révision'),
  ('quest.correct-15',         10,  'Quête : 15 bonnes réponses'),
  ('trophy.streak',            4,   'Nombre de paliers du trophée'),
  ('trophy.xp',                3,   'Nombre de paliers du trophée'),
  ('trophy.modules',           3,   'Nombre de paliers du trophée'),
  ('trophy.perfect-games',     3,   'Nombre de paliers du trophée'),
  ('trophy.perfect-lessons',   3,   'Nombre de paliers du trophée'),
  ('trophy.reviews',           3,   'Nombre de paliers du trophée'),
  ('trophy.referrals',         3,   'Nombre de paliers du trophée'),
  -- Plafonds anti-triche, par jour (heure de Paris)
  ('cap.daily_gems',           800, 'Gemmes gagnées au maximum par jour, toutes sources'),
  ('cap.daily.lesson',         40,  'Réclamations par jour'),
  ('cap.daily.perfect_lesson', 40,  'Réclamations par jour'),
  ('cap.daily.game',           30,  'Réclamations par jour'),
  ('cap.daily.quiz_first',     10,  'Réclamations par jour'),
  ('cap.daily.quest',          3,   'Réclamations par jour'),
  ('cap.daily.chest',          1,   'Réclamations par jour'),
  ('cap.daily.trophy',         15,  'Réclamations par jour'),
  ('cap.quests_per_day',       3,   'Quêtes récompensées pour une même date'),
  -- Boutique (cf. shop.ts, streakGuard.ts)
  ('price.streak_freeze',      200, 'Gel de série'),
  ('max.streak_freezes',       2,   'Gels en stock au maximum'),
  ('price.hearts_refill',      350, 'Recharge de vies'),
  ('price.streak_repair',      400, 'Réparation de série'),
  ('price.outfit.glasses',     250, 'Tenue : lunettes'),
  ('price.outfit.cap',         300, 'Tenue : casquette'),
  ('price.outfit.scarf',       350, 'Tenue : écharpe'),
  ('price.outfit.crown',       800, 'Tenue : couronne'),
  -- Ligues
  ('league.group_size',        30,  'Joueurs par groupe au maximum'),
  ('league.promote',           7,   'Promus par groupe'),
  ('league.relegate',          5,   'Relégués par groupe'),
  ('league.daily_xp_cap',      1000,'XP comptés en ligue par jour au maximum')
on conflict (key) do nothing;

create or replace function public.cfg_opt(config_key text)
returns integer
language sql
stable
set search_path = ''
as $$
  select c.value from public.game_config c where c.key = config_key;
$$;

create or replace function public.cfg(config_key text)
returns integer
language plpgsql
stable
set search_path = ''
as $$
declare
  v integer := public.cfg_opt(config_key);
begin
  if v is null then
    raise exception 'Réglage manquant dans game_config : %', config_key;
  end if;
  return v;
end;
$$;

-- -----------------------------------------------------------------------------
-- 1. Gamification : colonnes de user_stats et nouvelles tables
-- -----------------------------------------------------------------------------

alter table public.user_stats add column if not exists gems integer not null default 0;
alter table public.user_stats add column if not exists streak_freezes smallint not null default 0;
alter table public.user_stats add column if not exists equipped_outfit text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'user_stats_gems_check') then
    alter table public.user_stats add constraint user_stats_gems_check check (gems >= 0);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'user_stats_streak_freezes_check') then
    alter table public.user_stats add constraint user_stats_streak_freezes_check
      check (streak_freezes between 0 and 2);
  end if;
end;
$$;

-- Gains de gemmes : une ligne par (utilisateur, source, référence) = idempotence.
create table if not exists public.gem_claims (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  source      text not null check (source in ('lesson', 'perfect_lesson', 'game', 'quiz_first',
                                              'quest', 'chest', 'trophy')),
  ref         text not null check (char_length(ref) between 1 and 120),
  amount      integer not null check (amount >= 0),
  claim_day   date not null,               -- jour de Paris (plafonds quotidiens)
  created_at  timestamptz not null default now(),
  constraint gem_claims_once unique (user_id, source, ref)
);
create index if not exists gem_claims_day_idx on public.gem_claims (user_id, claim_day);

-- Dépenses de gemmes (historique de la boutique).
create table if not exists public.gem_spends (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  item        text not null,
  price       integer not null check (price >= 0),
  created_at  timestamptz not null default now()
);
create index if not exists gem_spends_user_idx on public.gem_spends (user_id, created_at desc);

create table if not exists public.user_outfits (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  outfit_id  text not null,
  bought_at  timestamptz not null default now(),
  primary key (user_id, outfit_id)
);

create table if not exists public.user_trophies (
  user_id      uuid not null references public.profiles (id) on delete cascade,
  trophy_id    text not null,
  tier         smallint not null check (tier between 1 and 4),   -- palier le plus haut débloqué
  unlocked_at  timestamptz not null default now(),
  primary key (user_id, trophy_id)
);

-- Quêtes du jour : progression écrite par l'app, récompenses écrites par claim_gems.
create table if not exists public.daily_quests (
  user_id       uuid not null references public.profiles (id) on delete cascade,
  day           date not null,
  progress      jsonb not null default '{}'::jsonb check (jsonb_typeof(progress) = 'object'),
  rewarded      text[] not null default '{}',
  chest_opened  boolean not null default false,
  updated_at    timestamptz not null default now(),
  primary key (user_id, day)
);

-- Garde : le client ne touche jamais aux gemmes, ne s'ajoute pas de gel et ne porte
-- qu'une tenue achetée.
create or replace function public.user_stats_guard_gamification()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.is_client_role() then
    if new.gems is distinct from old.gems then
      raise exception 'Les gemmes ne sont modifiables que par le serveur' using errcode = '42501';
    end if;
    if new.streak_freezes > old.streak_freezes then
      raise exception 'Les gels s''achètent avec spend_gems' using errcode = '42501';
    end if;
    if new.equipped_outfit is not null
       and new.equipped_outfit is distinct from old.equipped_outfit
       and not exists (select 1 from public.user_outfits o
                        where o.user_id = new.user_id and o.outfit_id = new.equipped_outfit) then
      raise exception 'Tenue non achetée : %', new.equipped_outfit using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists user_stats_guard_gamification on public.user_stats;
create trigger user_stats_guard_gamification
  before update on public.user_stats
  for each row execute function public.user_stats_guard_gamification();

-- daily_quests : récompenses protégées, progression fusionnée par maximum (synchro hors ligne).
create or replace function public.daily_quests_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.is_client_role() then
    if tg_op = 'INSERT' then
      if new.rewarded <> '{}' or new.chest_opened then
        raise exception 'Récompenses de quêtes réservées au serveur' using errcode = '42501';
      end if;
    elsif new.rewarded is distinct from old.rewarded or new.chest_opened is distinct from old.chest_opened
       or new.user_id is distinct from old.user_id or new.day is distinct from old.day then
      raise exception 'Récompenses de quêtes réservées au serveur' using errcode = '42501';
    end if;
  end if;
  if tg_op = 'UPDATE' then
    select coalesce(jsonb_object_agg(k, to_jsonb(v)), '{}'::jsonb) into new.progress
      from (
        select e.key as k, max(case when jsonb_typeof(e.value) = 'number' then (e.value)::numeric end) as v
          from (select * from jsonb_each(old.progress) union all select * from jsonb_each(new.progress)) e
         group by e.key
      ) merged
     where v is not null;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists daily_quests_guard on public.daily_quests;
create trigger daily_quests_guard
  before insert or update on public.daily_quests
  for each row execute function public.daily_quests_guard();

-- -----------------------------------------------------------------------------
-- 2. Ligues hebdomadaires
-- -----------------------------------------------------------------------------
-- Paliers : 1 Bronze, 2 Argent, 3 Or, 4 Saphir, 5 Rubis, 6 Émeraude, 7 Diamant.

create or replace function public.league_tier_name(tier integer)
returns text
language sql
immutable
set search_path = ''
as $$
  select (array['Bronze', 'Argent', 'Or', 'Saphir', 'Rubis', 'Émeraude', 'Diamant'])[tier];
$$;

create table if not exists public.user_leagues (
  user_id     uuid primary key references public.profiles (id) on delete cascade,
  tier        smallint not null default 1 check (tier between 1 and 7),
  updated_at  timestamptz not null default now()
);

create table if not exists public.league_groups (
  id            bigint generated always as identity primary key,
  week_start    date not null,          -- lundi (Paris)
  tier          smallint not null check (tier between 1 and 7),
  created_at    timestamptz not null default now(),
  processed_at  timestamptz              -- rempli par rollover_leagues()
);
create index if not exists league_groups_week_idx on public.league_groups (week_start, tier);
create index if not exists league_groups_unprocessed_idx on public.league_groups (week_start)
  where processed_at is null;

create table if not exists public.league_members (
  group_id    bigint not null references public.league_groups (id) on delete cascade,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  week_start  date not null,
  tier        smallint not null check (tier between 1 and 7),
  joined_at   timestamptz not null default now(),
  primary key (group_id, user_id),
  constraint league_members_one_per_week unique (user_id, week_start)
);

-- XP comptés pour les ligues : alimentés uniquement par le trigger sur daily_xp.
create table if not exists public.league_xp_days (
  user_id  uuid not null references public.profiles (id) on delete cascade,
  day      date not null,
  xp       integer not null default 0 check (xp >= 0),
  primary key (user_id, day)
);

-- Résultat de chaque semaine (affichage « Tu es promu en Or ! »).
create table if not exists public.league_results (
  user_id     uuid not null references public.profiles (id) on delete cascade,
  week_start  date not null,
  group_id    bigint references public.league_groups (id) on delete set null,
  tier        smallint not null,
  rank        integer not null,
  xp          integer not null,
  new_tier    smallint not null,
  outcome     text not null check (outcome in ('promu', 'maintenu', 'relegue')),
  created_at  timestamptz not null default now(),
  primary key (user_id, week_start)
);

create or replace function public.weekly_xp(p_user uuid, p_week date)
returns integer
language sql
stable
set search_path = ''
as $$
  select coalesce(sum(d.xp), 0)::int
    from public.league_xp_days d
   where d.user_id = p_user and d.day between p_week and p_week + 6;
$$;

-- Classement d'un groupe : XP de la semaine décroissants, puis arrivée la plus ancienne.
create or replace function public.league_group_standings(p_group bigint)
returns table (user_id uuid, tier smallint, xp integer, rnk integer, n integer)
language sql
stable
set search_path = ''
as $$
  select m.user_id, m.tier, public.weekly_xp(m.user_id, m.week_start) as xp,
         (row_number() over (order by public.weekly_xp(m.user_id, m.week_start) desc,
                                      m.joined_at, m.user_id))::int as rnk,
         (count(*) over ())::int as n
    from public.league_members m
   where m.group_id = p_group;
$$;

-- Place un joueur dans un groupe de la semaine (dans son palier, ≤ 30 joueurs).
create or replace function public.league_join(p_user uuid, p_week date)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  g bigint;
  t smallint;
begin
  select m.group_id into g from public.league_members m
   where m.user_id = p_user and m.week_start = p_week;
  if g is not null then
    return g;
  end if;

  insert into public.user_leagues (user_id) values (p_user) on conflict (user_id) do nothing;
  select ul.tier into t from public.user_leagues ul where ul.user_id = p_user;

  -- Un seul placement à la fois par (semaine, palier) : pas de groupe à 31.
  perform pg_advisory_xact_lock(hashtext('skalzy_league_join'), (p_week - date '2000-01-03') * 10 + t);

  select m.group_id into g from public.league_members m
   where m.user_id = p_user and m.week_start = p_week;
  if g is not null then
    return g;
  end if;

  select gr.id into g
    from public.league_groups gr
   where gr.week_start = p_week and gr.tier = t and gr.processed_at is null
     and (select count(*) from public.league_members m where m.group_id = gr.id)
         < public.cfg('league.group_size')
   order by gr.id
   limit 1;

  if g is null then
    insert into public.league_groups (week_start, tier) values (p_week, t) returning id into g;
  end if;

  insert into public.league_members (group_id, user_id, week_start, tier)
  values (g, p_user, p_week, t);
  return g;
end;
$$;

-- Fin de semaine : classe chaque groupe des semaines passées, promeut le top 7
-- (s'il a gagné de l'XP), relègue les 5 derniers, puis replace les joueurs actifs
-- de la semaine écoulée dans de nouveaux groupes (ordre aléatoire, ≤ 30 par groupe).
-- Rejouable : un groupe déjà traité ne l'est plus. Appelée par pg_cron le lundi,
-- et à défaut par get_my_league / le trigger d'XP au premier passage de la semaine.
create or replace function public.rollover_leagues(p_now timestamptz default now())
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  cur        date := public.league_week_start(p_now);
  promo      int := public.cfg('league.promote');
  releg      int := public.cfg('league.relegate');
  grp        record;
  u          record;
  n_groups   int := 0;
  n_up       int := 0;
  n_down     int := 0;
  n_placed   int := 0;
  last_week  date;
begin
  perform pg_advisory_xact_lock(hashtext('skalzy_league_rollover'));

  for grp in
    select gr.id, gr.week_start
      from public.league_groups gr
     where gr.week_start < cur and gr.processed_at is null
     order by gr.week_start, gr.id
     for update
  loop
    insert into public.league_results (user_id, week_start, group_id, tier, rank, xp, new_tier, outcome)
    select r.user_id, grp.week_start, grp.id, r.tier, r.rnk, r.xp, r.new_tier,
           case when r.new_tier > r.tier then 'promu'
                when r.new_tier < r.tier then 'relegue'
                else 'maintenu' end
      from (
        select s.*,
               case when s.rnk <= promo and s.xp > 0 and s.tier < 7 then s.tier + 1
                    when s.rnk > greatest(s.n - releg, promo) and s.tier > 1 then s.tier - 1
                    else s.tier end::smallint as new_tier
          from public.league_group_standings(grp.id) s
      ) r
    on conflict (user_id, week_start) do nothing;

    insert into public.user_leagues as ul (user_id, tier)
    select r.user_id, r.new_tier
      from public.league_results r
     where r.group_id = grp.id and r.week_start = grp.week_start
    on conflict (user_id) do update set tier = excluded.tier, updated_at = now();

    select n_up + count(*) filter (where r.outcome = 'promu'),
           n_down + count(*) filter (where r.outcome = 'relegue')
      into n_up, n_down
      from public.league_results r
     where r.group_id = grp.id;

    update public.league_groups gr set processed_at = now() where gr.id = grp.id;
    n_groups := n_groups + 1;
    last_week := grp.week_start;
  end loop;

  -- Nouveaux groupes : uniquement si une semaine vient d'être close, pour la semaine en cours.
  if last_week is not null then
    for u in
      select r.user_id
        from public.league_results r
       where r.week_start = last_week and r.xp > 0
         and not exists (select 1 from public.league_members m
                          where m.user_id = r.user_id and m.week_start = cur)
       order by random()
    loop
      perform public.league_join(u.user_id, cur);
      n_placed := n_placed + 1;
    end loop;
  end if;

  return jsonb_build_object('week_start', cur, 'groups_closed', n_groups,
                            'promoted', n_up, 'relegated', n_down, 'placed', n_placed);
end;
$$;

create or replace function public.league_maybe_rollover()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.league_groups gr
              where gr.week_start < public.league_week_start() and gr.processed_at is null) then
    perform public.rollover_leagues();
  end if;
end;
$$;

-- daily_xp (écrit par le client) -> league_xp_days (protégé).
-- Ne compte que la semaine en cours, entre hier et demain (heure de Paris, tolérance
-- de fuseau), jamais en baisse, et au plus league.daily_xp_cap par jour.
create or replace function public.daily_xp_feed_league()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  today   date := public.paris_today();
  week    date := public.league_week_start();
  counted int;
begin
  if new.day < greatest(week, today - 1) or new.day > today + 1 then
    return null;
  end if;
  counted := least(new.xp, public.cfg('league.daily_xp_cap'));

  insert into public.league_xp_days as d (user_id, day, xp)
  values (new.user_id, new.day, counted)
  on conflict (user_id, day) do update set xp = greatest(d.xp, excluded.xp);

  if counted > 0 then
    perform public.league_maybe_rollover();
    perform public.league_join(new.user_id, week);
  end if;
  return null;
end;
$$;

drop trigger if exists daily_xp_feed_league on public.daily_xp;
create trigger daily_xp_feed_league
  after insert or update of xp on public.daily_xp
  for each row execute function public.daily_xp_feed_league();

-- -----------------------------------------------------------------------------
-- 3. Amis et blocages
-- -----------------------------------------------------------------------------

create table if not exists public.friendships (
  id            bigint generated always as identity primary key,
  user_low      uuid not null references public.profiles (id) on delete cascade,
  user_high     uuid not null references public.profiles (id) on delete cascade,
  requester_id  uuid not null references public.profiles (id) on delete cascade,
  status        text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint friendships_pair unique (user_low, user_high),
  constraint friendships_ordered check (user_low < user_high),
  constraint friendships_requester check (requester_id in (user_low, user_high))
);
create index if not exists friendships_high_idx on public.friendships (user_high);

create table if not exists public.user_blocks (
  blocker_id  uuid not null references public.profiles (id) on delete cascade,
  blocked_id  uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint user_blocks_no_self check (blocker_id <> blocked_id)
);
create index if not exists user_blocks_blocked_idx on public.user_blocks (blocked_id);

create or replace function public.is_blocked_between(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.user_blocks x
                  where (x.blocker_id = a and x.blocked_id = b)
                     or (x.blocker_id = b and x.blocked_id = a));
$$;

-- Profil public : pseudo, thème, avatar (tenue portée), série, XP. Jamais l'email.
create or replace function public.public_profile_json(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
           'user_id', p.id,
           'pseudo', coalesce(p.pseudo, 'Anonyme'),
           'theme', p.theme,
           'outfit', s.equipped_outfit,
           'streak', coalesce(s.streak_count, 0),
           'streak_last_day', s.streak_last_day,
           'xp', coalesce(s.xp, 0),
           'weekly_xp', public.weekly_xp(p.id, public.league_week_start()))
    from public.profiles p
    left join public.user_stats s on s.user_id = p.id
   where p.id = p_user;
$$;

-- -----------------------------------------------------------------------------
-- 4. RLS et privilèges des nouvelles tables
-- -----------------------------------------------------------------------------

alter table public.game_config     enable row level security;
alter table public.gem_claims      enable row level security;
alter table public.gem_spends      enable row level security;
alter table public.user_outfits    enable row level security;
alter table public.user_trophies   enable row level security;
alter table public.daily_quests    enable row level security;
alter table public.user_leagues    enable row level security;
alter table public.league_groups   enable row level security;
alter table public.league_members  enable row level security;
alter table public.league_xp_days  enable row level security;
alter table public.league_results  enable row level security;
alter table public.friendships     enable row level security;
alter table public.user_blocks     enable row level security;

drop policy if exists game_config_read_all on public.game_config;
create policy game_config_read_all on public.game_config
  for select to anon, authenticated using (true);

do $$
declare
  t text;
begin
  foreach t in array array['gem_claims', 'gem_spends', 'user_outfits', 'user_trophies',
                           'user_leagues', 'league_xp_days', 'league_results']
  loop
    execute format('drop policy if exists %I on public.%I', t || '_select_own', t);
    execute format(
      'create policy %I on public.%I for select to authenticated using (user_id = (select auth.uid()))',
      t || '_select_own', t);
  end loop;
end;
$$;

drop policy if exists daily_quests_own on public.daily_quests;
create policy daily_quests_own on public.daily_quests
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Amitiés : visibles par les deux personnes concernées seulement. Écriture via RPC.
drop policy if exists friendships_select_own on public.friendships;
create policy friendships_select_own on public.friendships
  for select to authenticated
  using ((select auth.uid()) in (user_low, user_high));

-- Blocages : seul l'auteur voit qui il a bloqué (la personne bloquée n'en sait rien).
drop policy if exists user_blocks_select_own on public.user_blocks;
create policy user_blocks_select_own on public.user_blocks
  for select to authenticated using (blocker_id = (select auth.uid()));

-- league_groups / league_members : aucune politique = aucun accès direct ; lecture via get_my_league.

revoke all on public.game_config, public.gem_claims, public.gem_spends, public.user_outfits,
              public.user_trophies, public.daily_quests, public.user_leagues, public.league_groups,
              public.league_members, public.league_xp_days, public.league_results,
              public.friendships, public.user_blocks
  from anon, authenticated;

grant select on public.game_config to anon, authenticated;
grant select on public.gem_claims, public.gem_spends, public.user_outfits, public.user_trophies,
                public.user_leagues, public.league_xp_days, public.league_results,
                public.friendships, public.user_blocks
  to authenticated;
grant select, delete on public.daily_quests to authenticated;
grant insert (user_id, day, progress) on public.daily_quests to authenticated;
grant update (progress) on public.daily_quests to authenticated;

-- Nouvelles colonnes de user_stats : le client peut consommer un gel et choisir
-- une tenue achetée ; jamais toucher aux gemmes (aucun privilège sur `gems`).
grant update (streak_freezes, equipped_outfit) on public.user_stats to authenticated;

grant all on public.game_config, public.gem_claims, public.gem_spends, public.user_outfits,
             public.user_trophies, public.daily_quests, public.user_leagues, public.league_groups,
             public.league_members, public.league_xp_days, public.league_results,
             public.friendships, public.user_blocks
  to service_role;

-- -----------------------------------------------------------------------------
-- 5. RPC claim_gems(source, ref) : créditer des gemmes selon le barème serveur
-- -----------------------------------------------------------------------------
-- source / ref attendus :
--   lesson          ref = '<lesson_id>' ou '<lesson_id>@<id de tentative>' (rejouer une leçon)
--                   -> la leçon doit exister dans lesson_completions
--   perfect_lesson  idem, et best_mistakes = 0
--   game            ref = '<game_id>' ou '<game_id>@<tentative>' -> game_completions
--   quiz_first      ref = '<module_id>' -> quiz_results (une seule fois par module)
--   quest           ref = 'AAAA-MM-JJ:<quest_id>' (date d'hier à demain, 3 par date)
--   chest           ref = 'AAAA-MM-JJ' (les 3 quêtes de cette date réclamées)
--   trophy          ref = '<trophy_id>:<palier 1..4>'
-- Retour : {"status": "ok" | "deja_reclame" | "plafond" | "non_merite" | "ref_invalide"
--           | "hors_delai" | "source_inconnue", "amount": n, "gems": solde}

create or replace function public.claim_gems(source text, ref text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me        uuid := auth.uid();
  src       text := lower(btrim(coalesce(source, '')));
  r         text := btrim(coalesce(ref, ''));
  base_id   text := split_part(btrim(coalesce(ref, '')), '@', 1);
  today     date := public.paris_today();
  amount    int;
  balance   int;
  q_day     date;
  q_id      text;
  t_id      text;
  t_tier    int;
  n         int;
begin
  if me is null then
    raise exception 'Connexion requise' using errcode = '28000';
  end if;
  if src not in ('lesson', 'perfect_lesson', 'game', 'quiz_first', 'quest', 'chest', 'trophy') then
    return jsonb_build_object('status', 'source_inconnue');
  end if;
  if r = '' or char_length(r) > 120 or base_id = '' then
    return jsonb_build_object('status', 'ref_invalide');
  end if;

  -- Verrou par utilisateur : les réclamations d'un même compte passent l'une après l'autre.
  select s.gems into balance from public.user_stats s where s.user_id = me for update;
  if not found then
    raise exception 'Statistiques introuvables' using errcode = 'P0002';
  end if;

  if exists (select 1 from public.gem_claims c
              where c.user_id = me and c.source = src and c.ref = r) then
    return jsonb_build_object('status', 'deja_reclame', 'amount', 0, 'gems', balance);
  end if;

  if src = 'lesson' then
    if not exists (select 1 from public.lesson_completions l
                    where l.user_id = me and l.lesson_id = base_id) then
      return jsonb_build_object('status', 'non_merite', 'amount', 0, 'gems', balance);
    end if;
    amount := public.cfg('gems.lesson');

  elsif src = 'perfect_lesson' then
    if not exists (select 1 from public.lesson_completions l
                    where l.user_id = me and l.lesson_id = base_id and l.best_mistakes = 0) then
      return jsonb_build_object('status', 'non_merite', 'amount', 0, 'gems', balance);
    end if;
    amount := public.cfg('gems.perfect_lesson');

  elsif src = 'game' then
    if not exists (select 1 from public.game_completions g
                    where g.user_id = me and g.game_id = base_id) then
      return jsonb_build_object('status', 'non_merite', 'amount', 0, 'gems', balance);
    end if;
    amount := public.cfg('gems.game');

  elsif src = 'quiz_first' then
    if r <> base_id then
      return jsonb_build_object('status', 'ref_invalide');
    end if;
    if not exists (select 1 from public.quiz_results q
                    where q.user_id = me and q.module_id = base_id) then
      return jsonb_build_object('status', 'non_merite', 'amount', 0, 'gems', balance);
    end if;
    amount := public.cfg('gems.quiz_first');

  elsif src in ('quest', 'chest') then
    if (src = 'quest' and r !~ '^\d{4}-\d{2}-\d{2}:[a-z0-9-]{1,40}$')
       or (src = 'chest' and r !~ '^\d{4}-\d{2}-\d{2}$') then
      return jsonb_build_object('status', 'ref_invalide');
    end if;
    begin
      q_day := split_part(r, ':', 1)::date;
    exception when others then
      return jsonb_build_object('status', 'ref_invalide');
    end;
    if q_day not between today - 1 and today + 1 then
      return jsonb_build_object('status', 'hors_delai', 'amount', 0, 'gems', balance);
    end if;
    select count(*) into n from public.gem_claims c
     where c.user_id = me and c.source = 'quest' and c.ref like q_day::text || ':%';
    if src = 'quest' then
      q_id := split_part(r, ':', 2);
      amount := public.cfg_opt('quest.' || q_id);
      if amount is null then
        return jsonb_build_object('status', 'ref_invalide');
      end if;
      if n >= public.cfg('cap.quests_per_day') then
        return jsonb_build_object('status', 'plafond', 'amount', 0, 'gems', balance);
      end if;
    else
      if n < public.cfg('cap.quests_per_day') then
        return jsonb_build_object('status', 'non_merite', 'amount', 0, 'gems', balance);
      end if;
      amount := public.cfg('gems.chest');
    end if;

  else -- trophy
    if r !~ '^[a-z0-9-]{1,40}:[1-4]$' then
      return jsonb_build_object('status', 'ref_invalide');
    end if;
    t_id := split_part(r, ':', 1);
    t_tier := split_part(r, ':', 2)::int;
    if t_tier > coalesce(public.cfg_opt('trophy.' || t_id), 0) then
      return jsonb_build_object('status', 'ref_invalide');
    end if;
    amount := public.cfg('gems.trophy_tier.' || t_tier);
  end if;

  -- Plafonds du jour (heure de Paris).
  select count(*) into n from public.gem_claims c
   where c.user_id = me and c.source = src and c.claim_day = today;
  if n >= public.cfg('cap.daily.' || src) then
    return jsonb_build_object('status', 'plafond', 'amount', 0, 'gems', balance);
  end if;
  select coalesce(sum(c.amount), 0) into n from public.gem_claims c
   where c.user_id = me and c.claim_day = today;
  if n + amount > public.cfg('cap.daily_gems') then
    return jsonb_build_object('status', 'plafond', 'amount', 0, 'gems', balance);
  end if;

  insert into public.gem_claims (user_id, source, ref, amount, claim_day)
  values (me, src, r, amount, today);

  update public.user_stats s set gems = s.gems + amount
   where s.user_id = me
  returning s.gems into balance;

  if src = 'quest' then
    insert into public.daily_quests as d (user_id, day, rewarded)
    values (me, q_day, array[q_id])
    on conflict (user_id, day) do update
      set rewarded = case when q_id = any (d.rewarded) then d.rewarded else d.rewarded || q_id end;
  elsif src = 'chest' then
    insert into public.daily_quests as d (user_id, day, chest_opened)
    values (me, q_day, true)
    on conflict (user_id, day) do update set chest_opened = true;
  elsif src = 'trophy' then
    insert into public.user_trophies as t (user_id, trophy_id, tier)
    values (me, t_id, t_tier)
    on conflict (user_id, trophy_id) do update set tier = greatest(t.tier, excluded.tier);
  end if;

  return jsonb_build_object('status', 'ok', 'amount', amount, 'gems', balance);
end;
$$;

-- -----------------------------------------------------------------------------
-- 6. RPC spend_gems(item) : boutique côté serveur
-- -----------------------------------------------------------------------------
-- item : 'streak_freeze' | 'hearts_refill' | 'streak_repair' | 'outfit:<glasses|cap|scarf|crown>'
-- Retour : {"status": "ok" | "insuffisant" | "max" | "deja_possede" | "pro" | "inconnu",
--           "price", "gems", "streak_freezes", "lives", "outfit"}
-- Atomique : ligne user_stats verrouillée, solde jamais sous 0 (et contrainte CHECK).
-- streak_repair ne fait que débiter : l'app rétablit la série (règle locale streakGuard.ts).
-- Avec Pro, l'app ne doit pas appeler streak_repair (gratuit) ni hearts_refill (inutile).

create or replace function public.spend_gems(item text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me      uuid := auth.uid();
  it      text := lower(btrim(coalesce(item, '')));
  outfit  text;
  price   int;
  s       public.user_stats%rowtype;
  p       public.profiles%rowtype;
begin
  if me is null then
    raise exception 'Connexion requise' using errcode = '28000';
  end if;

  if it in ('streak_freeze', 'hearts_refill', 'streak_repair') then
    price := public.cfg('price.' || it);
  elsif it like 'outfit:%' then
    outfit := substr(it, 8);
    price := public.cfg_opt('price.outfit.' || outfit);
  end if;
  if price is null then
    return jsonb_build_object('status', 'inconnu');
  end if;

  select * into s from public.user_stats us where us.user_id = me for update;
  if not found then
    raise exception 'Statistiques introuvables' using errcode = 'P0002';
  end if;

  if it = 'streak_freeze' and s.streak_freezes >= public.cfg('max.streak_freezes') then
    return jsonb_build_object('status', 'max', 'gems', s.gems, 'streak_freezes', s.streak_freezes);
  end if;
  if it = 'hearts_refill' then
    select * into p from public.profiles pr where pr.id = me;
    if p.energy_until > now() or p.pro_until > now() then
      return jsonb_build_object('status', 'pro', 'gems', s.gems);
    end if;
  end if;
  if outfit is not null and exists (select 1 from public.user_outfits o
                                     where o.user_id = me and o.outfit_id = outfit) then
    return jsonb_build_object('status', 'deja_possede', 'gems', s.gems);
  end if;
  if s.gems < price then
    return jsonb_build_object('status', 'insuffisant', 'price', price, 'gems', s.gems);
  end if;

  if outfit is not null then
    insert into public.user_outfits (user_id, outfit_id) values (me, outfit);
  end if;

  update public.user_stats us
     set gems            = us.gems - price,
         streak_freezes  = us.streak_freezes + case when it = 'streak_freeze' then 1 else 0 end,
         lives           = case when it = 'hearts_refill' then 5 else us.lives end,
         lives_updated_at = case when it = 'hearts_refill' then now() else us.lives_updated_at end,
         equipped_outfit = coalesce(outfit, us.equipped_outfit)
   where us.user_id = me
  returning * into s;

  insert into public.gem_spends (user_id, item, price) values (me, it, price);

  return jsonb_build_object('status', 'ok', 'price', price, 'gems', s.gems,
                            'streak_freezes', s.streak_freezes, 'lives', s.lives,
                            'outfit', s.equipped_outfit);
end;
$$;

-- -----------------------------------------------------------------------------
-- 7. RPC get_my_league() : mon groupe de la semaine
-- -----------------------------------------------------------------------------
-- {"status": "ok" | "hors_ligue", "tier", "tier_name", "week_start", "ends_at",
--  "promotion_count", "relegation_count", "my_rank", "last_result": {...} | null,
--  "members": [{"rank", "user_id", "pseudo", "xp", "theme", "outfit", "is_me",
--               "zone": "promotion" | "relegation" | "stable"}]}
-- « hors_ligue » : pas encore d'XP cette semaine (on rejoint un groupe au 1er XP gagné).

create or replace function public.get_my_league()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me       uuid := auth.uid();
  cur      date;
  t        smallint;
  g        bigint;
  promo    int := public.cfg('league.promote');
  releg    int := public.cfg('league.relegate');
  last_res jsonb;
  members  jsonb;
  my_rank  int;
begin
  if me is null then
    raise exception 'Connexion requise' using errcode = '28000';
  end if;
  perform public.league_maybe_rollover();
  cur := public.league_week_start();

  select coalesce((select ul.tier from public.user_leagues ul where ul.user_id = me), 1) into t;
  select m.group_id into g from public.league_members m where m.user_id = me and m.week_start = cur;

  select to_jsonb(x) into last_res from (
    select r.week_start, r.rank, r.xp, r.tier, r.new_tier, r.outcome,
           public.league_tier_name(r.new_tier) as new_tier_name
      from public.league_results r where r.user_id = me
     order by r.week_start desc limit 1) x;

  if g is null then
    return jsonb_build_object(
      'status', 'hors_ligue', 'tier', t, 'tier_name', public.league_tier_name(t),
      'week_start', cur, 'ends_at', ((cur + 7)::timestamp at time zone 'Europe/Paris'),
      'promotion_count', case when t < 7 then promo else 0 end,
      'relegation_count', case when t > 1 then releg else 0 end,
      'my_rank', null, 'last_result', last_res, 'members', '[]'::jsonb);
  end if;

  select jsonb_agg(jsonb_build_object(
           'rank', st.rnk,
           'user_id', st.user_id,
           'pseudo', coalesce(p.pseudo, 'Anonyme'),
           'xp', st.xp,
           'theme', p.theme,
           'outfit', us.equipped_outfit,
           'is_me', st.user_id = me,
           'zone', case when st.rnk <= promo and st.tier < 7 then 'promotion'
                        when st.rnk > greatest(st.n - releg, promo) and st.tier > 1 then 'relegation'
                        else 'stable' end)
           order by st.rnk),
         max(st.rnk) filter (where st.user_id = me)
    into members, my_rank
    from public.league_group_standings(g) st
    join public.profiles p on p.id = st.user_id
    left join public.user_stats us on us.user_id = st.user_id;

  return jsonb_build_object(
    'status', 'ok', 'tier', t, 'tier_name', public.league_tier_name(t),
    'week_start', cur, 'ends_at', ((cur + 7)::timestamp at time zone 'Europe/Paris'),
    'promotion_count', case when t < 7 then promo else 0 end,
    'relegation_count', case when t > 1 then releg else 0 end,
    'my_rank', my_rank, 'last_result', last_res, 'members', coalesce(members, '[]'::jsonb));
end;
$$;

-- -----------------------------------------------------------------------------
-- 8. RPC amis
-- -----------------------------------------------------------------------------

-- Recherche par pseudo (début du pseudo, 2 caractères minimum) ou par code ami
-- (= referral_code, 6 caractères). 20 résultats au plus, jamais l'email.
create or replace function public.search_profiles(query text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me     uuid := auth.uid();
  q      text := btrim(coalesce(query, ''));
  code   text := upper(regexp_replace(coalesce(query, ''), '[^A-Za-z0-9]', '', 'g'));
  pat    text;
  result jsonb;
begin
  if me is null then
    raise exception 'Connexion requise' using errcode = '28000';
  end if;
  if char_length(q) < 2 or char_length(q) > 30 then
    return '[]'::jsonb;
  end if;
  pat := replace(replace(replace(q, '\', '\\'), '%', '\%'), '_', '\_') || '%';

  select coalesce(jsonb_agg(public.public_profile_json(x.id) || jsonb_build_object(
           'friendship', x.friendship) order by x.exact desc, x.pseudo), '[]'::jsonb)
    into result
    from (
      select p.id, p.pseudo, (p.referral_code = code) as exact,
             case when f.status = 'accepted' then 'ami'
                  when f.status = 'pending' and f.requester_id = me then 'demande_envoyee'
                  when f.status = 'pending' then 'demande_recue' end as friendship
        from public.profiles p
        left join public.friendships f
          on f.user_low = least(me, p.id) and f.user_high = greatest(me, p.id)
       where p.id <> me
         and (p.referral_code = code or p.pseudo ilike pat)
         and not public.is_blocked_between(me, p.id)
       order by (p.referral_code = code) desc, p.pseudo
       limit 20
    ) x;
  return result;
end;
$$;

-- {"status": "envoyee" | "acceptee" | "deja_amis" | "deja_demandee" | "bloque"
--            | "introuvable" | "soi_meme" | "trop_de_demandes"}
create or replace function public.send_friend_request(target uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me  uuid := auth.uid();
  f   public.friendships%rowtype;
begin
  if me is null then
    raise exception 'Connexion requise' using errcode = '28000';
  end if;
  if target is null or not exists (select 1 from public.profiles p where p.id = target) then
    return jsonb_build_object('status', 'introuvable');
  end if;
  if target = me then
    return jsonb_build_object('status', 'soi_meme');
  end if;
  if public.is_blocked_between(me, target) then
    return jsonb_build_object('status', 'bloque');
  end if;

  select * into f from public.friendships x
   where x.user_low = least(me, target) and x.user_high = greatest(me, target)
   for update;
  if found then
    if f.status = 'accepted' then
      return jsonb_build_object('status', 'deja_amis');
    elsif f.requester_id = me then
      return jsonb_build_object('status', 'deja_demandee');
    end if;
    update public.friendships x set status = 'accepted', updated_at = now() where x.id = f.id;
    return jsonb_build_object('status', 'acceptee');
  end if;

  if (select count(*) from public.friendships x
       where x.requester_id = me and x.status = 'pending') >= 100 then
    return jsonb_build_object('status', 'trop_de_demandes');
  end if;

  insert into public.friendships (user_low, user_high, requester_id)
  values (least(me, target), greatest(me, target), me)
  on conflict (user_low, user_high) do nothing;
  return jsonb_build_object('status', 'envoyee');
end;
$$;

-- Accepter (accept = true) ou refuser (false) une demande reçue.
-- {"status": "acceptee" | "refusee" | "introuvable"}
create or replace function public.respond_friend_request(requester uuid, accept boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me  uuid := auth.uid();
  fid bigint;
begin
  if me is null then
    raise exception 'Connexion requise' using errcode = '28000';
  end if;
  select x.id into fid from public.friendships x
   where x.user_low = least(me, requester) and x.user_high = greatest(me, requester)
     and x.requester_id = requester and x.requester_id <> me and x.status = 'pending'
   for update;
  if fid is null then
    return jsonb_build_object('status', 'introuvable');
  end if;
  if accept then
    update public.friendships x set status = 'accepted', updated_at = now() where x.id = fid;
    return jsonb_build_object('status', 'acceptee');
  end if;
  delete from public.friendships x where x.id = fid;
  return jsonb_build_object('status', 'refusee');
end;
$$;

-- Retirer un ami, ou annuler une demande envoyée / reçue. {"status": "ok" | "introuvable"}
create or replace function public.remove_friend(other uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  n  int;
begin
  if me is null then
    raise exception 'Connexion requise' using errcode = '28000';
  end if;
  delete from public.friendships x
   where x.user_low = least(me, other) and x.user_high = greatest(me, other);
  get diagnostics n = row_count;
  return jsonb_build_object('status', case when n > 0 then 'ok' else 'introuvable' end);
end;
$$;

-- Bloquer : supprime l'amitié ou la demande, et empêche toute nouvelle demande,
-- dans les deux sens. La personne bloquée disparaît des recherches (et inversement).
create or replace function public.block_user(other uuid)
returns jsonb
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
  if other is null or other = me or not exists (select 1 from public.profiles p where p.id = other) then
    return jsonb_build_object('status', 'introuvable');
  end if;
  delete from public.friendships x
   where x.user_low = least(me, other) and x.user_high = greatest(me, other);
  insert into public.user_blocks (blocker_id, blocked_id) values (me, other)
  on conflict do nothing;
  return jsonb_build_object('status', 'ok');
end;
$$;

create or replace function public.unblock_user(other uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  n  int;
begin
  if me is null then
    raise exception 'Connexion requise' using errcode = '28000';
  end if;
  delete from public.user_blocks b where b.blocker_id = me and b.blocked_id = other;
  get diagnostics n = row_count;
  return jsonb_build_object('status', case when n > 0 then 'ok' else 'introuvable' end);
end;
$$;

-- Demandes en attente : {"incoming": [profil…], "outgoing": [profil…]}
create or replace function public.get_friend_requests()
returns jsonb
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
  return jsonb_build_object(
    'incoming', coalesce((
      select jsonb_agg(public.public_profile_json(x.requester_id)
                       || jsonb_build_object('requested_at', x.created_at) order by x.created_at desc)
        from public.friendships x
       where x.status = 'pending' and x.requester_id <> me and me in (x.user_low, x.user_high)), '[]'::jsonb),
    'outgoing', coalesce((
      select jsonb_agg(public.public_profile_json(case when x.user_low = me then x.user_high else x.user_low end)
                       || jsonb_build_object('requested_at', x.created_at) order by x.created_at desc)
        from public.friendships x
       where x.status = 'pending' and x.requester_id = me), '[]'::jsonb));
end;
$$;

-- Fil des amis (et moi, is_me = true), trié par XP de la semaine :
-- pseudo, thème, tenue, série, XP total et de la semaine, dernière activité.
create or replace function public.get_friends_feed()
returns jsonb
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
  return coalesce((
    select jsonb_agg(public.public_profile_json(u.id) || jsonb_build_object(
             'is_me', u.id = me,
             'last_active_at', s.updated_at,
             'last_xp_day', (select max(d.day) from public.daily_xp d where d.user_id = u.id and d.xp > 0))
           order by public.weekly_xp(u.id, public.league_week_start()) desc, u.id = me desc)
      from (
        select me as id
        union
        select case when x.user_low = me then x.user_high else x.user_low end
          from public.friendships x
         where x.status = 'accepted' and me in (x.user_low, x.user_high)
      ) u
      left join public.user_stats s on s.user_id = u.id), '[]'::jsonb);
end;
$$;

-- Profil public d'un autre joueur (null si inconnu ou bloqué).
create or replace function public.get_public_profile(target uuid)
returns jsonb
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
  if public.is_blocked_between(me, target) then
    return null;
  end if;
  return public.public_profile_json(target);
end;
$$;

-- -----------------------------------------------------------------------------
-- 9. Achats RevenueCat : appliqué par l'Edge Function revenuecat-webhook (service_role)
-- -----------------------------------------------------------------------------
-- Une transaction SQL : insertion dans purchases_ledger (clé unique = transaction_id,
-- ou « TYPE:id » pour les événements sans effet), puis effet sur les champs protégés.
-- p_effect : {"extra_lives": ±n} et/ou {"energy_seconds": ±s}; autres clés = information.
-- Rejeu du même événement : {"status": "deja_traite"} sans rien créditer.

create or replace function public.apply_revenuecat_event(
  p_ledger_key   text,
  p_app_user_id  text,
  p_product_id   text,
  p_event_type   text,
  p_environment  text,
  p_purchased_at timestamptz,
  p_effect       jsonb,
  p_raw          jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid        uuid;
  lid        bigint;
  v_lives    int := (p_effect ->> 'extra_lives')::int;
  v_secs     bigint := (p_effect ->> 'energy_seconds')::bigint;
  new_lives  int;
  new_energy timestamptz;
  applied    jsonb := '{}'::jsonb;
begin
  if coalesce(p_ledger_key, '') = '' or coalesce(p_product_id, '') = '' then
    raise exception 'ledger_key et product_id sont obligatoires';
  end if;
  if p_app_user_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    select p.id into uid from public.profiles p where p.id = p_app_user_id::uuid;
  end if;

  insert into public.purchases_ledger (user_id, product_id, transaction_id, event_type, environment,
                                       purchased_at, effect, raw_event)
  values (uid, p_product_id, p_ledger_key, p_event_type,
          case when upper(coalesce(p_environment, '')) = 'PRODUCTION' then 'PRODUCTION' else 'SANDBOX' end,
          coalesce(p_purchased_at, now()), coalesce(p_effect, '{}'::jsonb), p_raw)
  on conflict (transaction_id) do nothing
  returning id into lid;

  if lid is null then
    return jsonb_build_object('status', 'deja_traite');
  end if;
  if uid is null then
    return jsonb_build_object('status', 'utilisateur_inconnu', 'ledger_id', lid);
  end if;

  if v_lives is not null and v_lives <> 0 then
    update public.user_stats s set extra_lives = greatest(0, s.extra_lives + v_lives)
     where s.user_id = uid returning s.extra_lives into new_lives;
    applied := applied || jsonb_build_object('extra_lives_total', new_lives);
  end if;

  if v_secs is not null and v_secs <> 0 then
    update public.profiles p
       set energy_until = case
             when v_secs > 0 then greatest(now(), coalesce(p.energy_until, now())) + make_interval(secs => v_secs)
             when p.energy_until is null then null
             when p.energy_until + make_interval(secs => v_secs) <= now() then null
             else p.energy_until + make_interval(secs => v_secs) end
     where p.id = uid returning p.energy_until into new_energy;
    applied := applied || jsonb_build_object('energy_until', new_energy);
  end if;

  update public.purchases_ledger l
     set applied_at = now(), effect = l.effect || applied
   where l.id = lid;

  return jsonb_build_object('status', 'ok', 'ledger_id', lid) || applied;
end;
$$;

-- -----------------------------------------------------------------------------
-- 10. Droits d'exécution des fonctions
-- -----------------------------------------------------------------------------

-- RPC appelables par l'app (utilisateur connecté).
do $$
declare
  f text;
begin
  foreach f in array array[
    'public.claim_gems(text, text)', 'public.spend_gems(text)', 'public.get_my_league()',
    'public.search_profiles(text)', 'public.send_friend_request(uuid)',
    'public.respond_friend_request(uuid, boolean)', 'public.remove_friend(uuid)',
    'public.block_user(uuid)', 'public.unblock_user(uuid)', 'public.get_friend_requests()',
    'public.get_friends_feed()', 'public.get_public_profile(uuid)']
  loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;

  -- Fonctions internes : ni anon ni authenticated.
  foreach f in array array[
    'public.league_join(uuid, date)', 'public.rollover_leagues(timestamptz)',
    'public.league_maybe_rollover()', 'public.daily_xp_feed_league()',
    'public.league_group_standings(bigint)', 'public.weekly_xp(uuid, date)',
    'public.is_blocked_between(uuid, uuid)', 'public.public_profile_json(uuid)',
    'public.user_stats_guard_gamification()', 'public.daily_quests_guard()',
    'public.apply_revenuecat_event(text, text, text, text, text, timestamptz, jsonb, jsonb)']
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
  end loop;
end;
$$;

grant execute on function public.apply_revenuecat_event(text, text, text, text, text, timestamptz, jsonb, jsonb)
  to service_role;
grant execute on function public.rollover_leagues(timestamptz) to service_role;

-- -----------------------------------------------------------------------------
-- 11. pg_cron (optionnel) : clôture des ligues chaque lundi
-- -----------------------------------------------------------------------------
-- pg_cron tourne en UTC. « 5 23 * * 0 » = dimanche 23 h 05 UTC = lundi 00 h 05 à Paris
-- en hiver, 01 h 05 en été : toujours après le lundi 00 h 00 de Paris.
-- Si pg_cron n'est pas activé, rien n'est planifié ici (voir docs/supabase-setup.md) ;
-- les ligues se clôturent quand même au premier get_my_league / XP de la semaine.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    execute $cron$select cron.schedule('skalzy-rollover-ligues', '5 23 * * 0',
                                        'select public.rollover_leagues()')$cron$;
  end if;
end;
$$;
