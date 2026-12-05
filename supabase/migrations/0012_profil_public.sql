-- 0012 : profil public d'un joueur (depuis le classement ou les amis).
-- Visible par les joueurs connectés, sauf en cas de blocage : pseudo, Puffy (thème, tenue, forme évoluée),
-- statistiques de jeu, trophées choisis pour la vitrine (3 au plus) et aquarium. Jamais l'email.
-- La forme évoluée est calculée ici, à partir des leçons enregistrées sur le compte (catalogue serveur) :
-- mêmes seuils que mobile/src/lib/puffy/evolution.ts (15 %, 40 %, 70 %, 100 %).

alter table public.profiles add column if not exists showcase text[] not null default '{}';
alter table public.profiles drop constraint if exists profiles_showcase_max;
alter table public.profiles add constraint profiles_showcase_max check (cardinality(showcase) <= 3);
-- Pas de droit d'écriture direct sur showcase (droits par colonne de 0001) : seulement via set_showcase.

-- Forme évoluée de Puffy (0 à 4) d'après les leçons terminées.
create or replace function public.puffy_stage(p_user uuid)
returns int
language sql
stable
security definer
set search_path = ''
as $$
  with t as (
    select (select count(*) from public.content_catalog where kind = 'lesson')::numeric as total,
           (select count(*) from public.lesson_completions l
              join public.content_catalog cc on cc.kind = 'lesson' and cc.id = l.lesson_id
             where l.user_id = p_user)::numeric as done
  )
  select case when total = 0 then 0
              when done >= total then 4
              when done / total >= 0.70 then 3
              when done / total >= 0.40 then 2
              when done / total >= 0.15 then 1
              else 0 end
    from t;
$$;
revoke all on function public.puffy_stage(uuid) from public, anon, authenticated;

-- Vitrine : 3 trophées au plus, parmi ceux réellement débloqués.
create or replace function public.set_showcase(trophy_ids text[])
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me   uuid := auth.uid();
  ids  text[] := coalesce(trophy_ids, '{}');
begin
  if me is null then
    raise exception 'Connexion requise' using errcode = '28000';
  end if;
  ids := (select coalesce(array_agg(distinct x), '{}') from unnest(ids) x);
  if cardinality(ids) > 3 then
    return jsonb_build_object('status', 'trop');
  end if;
  if exists (select 1 from unnest(ids) as x(id)
              where not exists (select 1 from public.user_trophies t where t.user_id = me and t.trophy_id = x.id)) then
    return jsonb_build_object('status', 'non_debloque');
  end if;
  update public.profiles set showcase = ids where id = me;
  return jsonb_build_object('status', 'ok');
end;
$$;
revoke all on function public.set_showcase(text[]) from public, anon;
grant execute on function public.set_showcase(text[]) to authenticated;

-- Fiche complète d'un joueur.
create or replace function public.get_player_card(p_user uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  me     uuid := auth.uid();
  p      public.profiles%rowtype;
  s      public.user_stats%rowtype;
begin
  if me is null then
    raise exception 'Connexion requise' using errcode = '28000';
  end if;
  select * into p from public.profiles where id = p_user;
  if not found or p.pseudo is null or public.is_blocked_between(me, p_user) then
    return jsonb_build_object('status', 'introuvable');
  end if;
  select * into s from public.user_stats where user_id = p_user;
  return jsonb_build_object(
    'status', 'ok',
    'user_id', p.id,
    'pseudo', p.pseudo,
    'theme', p.theme,
    'outfit', s.equipped_outfit,
    'stage', public.puffy_stage(p.id),
    'xp', coalesce(s.xp, 0),
    -- Série en cours seulement (pas encore cassée) ; -2 : jour local en retard sur Paris (Antilles, Polynésie).
    'streak', case when s.streak_last_day >= public.paris_today() - 2 then coalesce(s.streak_count, 0) else 0 end,
    'lessons', (select count(*) from public.lesson_completions l
                  join public.content_catalog cc on cc.kind = 'lesson' and cc.id = l.lesson_id
                 where l.user_id = p.id),
    'badges', (select count(*) from public.quiz_results q
                 join public.content_catalog cc on cc.kind = 'module' and cc.id = q.module_id
                where q.user_id = p.id),
    'trophy_tiers', (select coalesce(sum(least(t.tier, 3)), 0) from public.user_trophies t where t.user_id = p.id),
    'showcase', (select coalesce(jsonb_agg(jsonb_build_object('id', t.trophy_id, 'tier', least(t.tier, 3))), '[]'::jsonb)
                   from public.user_trophies t where t.user_id = p.id and t.trophy_id = any (p.showcase)),
    'aquarium', (select coalesce(jsonb_agg(a.item_id), '[]'::jsonb) from public.user_aquarium a where a.user_id = p.id),
    'joined', p.created_at::date);
end;
$$;
revoke all on function public.get_player_card(uuid) from public, anon;
grant execute on function public.get_player_card(uuid) to authenticated;
