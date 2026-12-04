-- =============================================================================
-- Skalzy : pseudo modifiable une fois tous les 90 jours + gains de gemmes réduits
--
-- 1. Pseudo : le premier choix est libre ; ensuite, un changement tous les 90 jours au plus
--    (profiles.pseudo_changed_at). set_my_pseudo renvoie 'too_soon' avant l'échéance.
-- 2. Gemmes : gains divisés par ~3 (≈ 35 par jour pour un joueur régulier au lieu de ~85),
--    pour que les packs achetés gardent de la valeur. Mêmes valeurs que l'app
--    (mobile/src/lib/motivation/gems.ts, quests.ts, trophies.ts, claims.ts).
-- À exécuter après 0006. Rejouable.
-- =============================================================================

-- 1. Pseudo : date du dernier changement (null = jamais changé depuis le premier choix).
alter table public.profiles add column if not exists pseudo_changed_at timestamptz;

create or replace function public.profiles_guard_sensitive()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.is_client_role() and (
       new.id                is distinct from old.id
    or new.referral_code     is distinct from old.referral_code
    or new.referred_by       is distinct from old.referred_by
    or new.pro_until         is distinct from old.pro_until
    or new.energy_until      is distinct from old.energy_until
    or new.created_at        is distinct from old.created_at
    or new.pseudo_changed_at is distinct from old.pseudo_changed_at
  ) then
    raise exception 'Champ protégé : modification réservée au serveur'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

-- 'ok' | 'taken' | 'invalid' | 'too_soon'
create or replace function public.set_my_pseudo(new_pseudo text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  wanted text := regexp_replace(btrim(coalesce(new_pseudo, '')), '\s+', ' ', 'g');
  current_pseudo text;
  changed_at timestamptz;
begin
  if me is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  if not public.pseudo_is_valid(wanted) then
    return 'invalid';
  end if;
  select p.pseudo, p.pseudo_changed_at into current_pseudo, changed_at from public.profiles p where p.id = me;
  if current_pseudo = wanted then
    return 'ok';
  end if;
  -- Premier choix (pas encore de pseudo) : libre. Ensuite : 90 jours entre deux changements.
  if current_pseudo is not null and changed_at is not null and changed_at > now() - interval '90 days' then
    return 'too_soon';
  end if;
  begin
    update public.profiles
       set pseudo = wanted,
           pseudo_changed_at = case when current_pseudo is null then pseudo_changed_at else now() end
     where id = me;
  exception when unique_violation then
    return 'taken';
  end;
  return 'ok';
end;
$$;

revoke all on function public.set_my_pseudo(text) from public;
grant execute on function public.set_my_pseudo(text) to authenticated;

-- 2. Gemmes : nouveaux gains (les prix de la boutique et des packs ne changent pas).
insert into public.game_config (key, value, description) values
  ('gems.lesson',              2,   'Leçon terminée'),
  ('gems.perfect_lesson',      2,   'Bonus leçon sans faute'),
  ('gems.game',                2,   'Mini-jeu terminé'),
  ('gems.quiz_first',          10,  'Quiz final réussi la première fois'),
  ('gems.chest',               10,  'Coffre du jour (3 quêtes faites)'),
  ('gems.trophy_tier.1',       5,   'Trophée, palier 1'),
  ('gems.trophy_tier.2',       10,  'Trophée, palier 2'),
  ('gems.trophy_tier.3',       20,  'Trophée, palier 3'),
  ('gems.trophy_tier.4',       40,  'Trophée, palier 4'),
  ('quest.lessons-2',          4,   'Quête : 2 leçons'),
  ('quest.lessons-3',          6,   'Quête : 3 leçons'),
  ('quest.xp-30',              4,   'Quête : 30 XP'),
  ('quest.xp-50',              6,   'Quête : 50 XP'),
  ('quest.perfect-game',       6,   'Quête : mini-jeu sans erreur'),
  ('quest.perfect-lesson',     6,   'Quête : leçon sans faute'),
  ('quest.combo-10',           8,   'Quête : 10 d''affilée'),
  ('quest.review-1',           4,   'Quête : une révision'),
  ('quest.correct-15',         4,   'Quête : 15 bonnes réponses'),
  ('cap.daily_gems',           300, 'Gemmes gagnées au maximum par jour, toutes sources')
on conflict (key) do update set value = excluded.value, description = excluded.description;

-- =============================================================================
-- Vérifications (à lancer à la main dans le SQL Editor)
-- =============================================================================
-- select key, value from public.game_config where key like 'gems.%' or key like 'quest.%' order by key;
-- select column_name from information_schema.columns where table_name = 'profiles' and column_name = 'pseudo_changed_at';
