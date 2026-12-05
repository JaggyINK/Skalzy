-- 0011 : compagnon Puffy et trophées à 3 paliers.
--  1. Repas de Puffy (spend_gems « puffy_food », 5 gemmes, une fois par jour).
--  2. Aquarium : poissons et décors achetés en gemmes (spend_gems « aquarium:<id> », table user_aquarium).
--  3. Question surprise réussie (claim_gems « surprise », 2 gemmes, 2 par jour).
--  4. Trophées : 31 familles à 3 paliers (93), gemmes par palier 3 / 8 / 15.
-- Mêmes valeurs que mobile/src/lib/puffy/care.ts, aquarium.ts et lib/motivation/trophies.ts.
-- claim_gems et spend_gems reprennent la version 0009 à l'identique, plus ces ajouts.

create table if not exists public.user_aquarium (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  item_id    text not null check (item_id ~ '^[a-z0-9-]{1,40}$'),
  bought_at  timestamptz not null default now(),
  primary key (user_id, item_id)
);
alter table public.user_aquarium enable row level security;
revoke all on public.user_aquarium from anon, authenticated;
grant select on public.user_aquarium to authenticated;
drop policy if exists user_aquarium_select_own on public.user_aquarium;
create policy user_aquarium_select_own on public.user_aquarium
  for select to authenticated using (user_id = (select auth.uid()));

alter table public.gem_claims drop constraint if exists gem_claims_source_check;
alter table public.gem_claims add constraint gem_claims_source_check
  check (source in ('lesson', 'perfect_lesson', 'game', 'quiz_first', 'quest', 'chest', 'trophy', 'surprise'));

insert into public.game_config (key, value, description) values
  ('price.puffy_food',         5,   'Repas du jour de Puffy'),
  ('gems.surprise',            2,   'Question surprise de Puffy réussie'),
  ('cap.daily.surprise',       2,   'Questions surprises récompensées par jour'),
  ('gems.trophy_tier.1',       3,   'Trophée, palier 1 (facile)'),
  ('gems.trophy_tier.2',       8,   'Trophée, palier 2 (moyen)'),
  ('gems.trophy_tier.3',       15,  'Trophée, palier 3 (difficile)'),
  ('trophy.streak', 3, 'Nombre de paliers du trophée'),
  ('trophy.xp', 3, 'Nombre de paliers du trophée'),
  ('trophy.modules', 3, 'Nombre de paliers du trophée'),
  ('trophy.perfect-games', 3, 'Nombre de paliers du trophée'),
  ('trophy.perfect-lessons', 3, 'Nombre de paliers du trophée'),
  ('trophy.reviews', 3, 'Nombre de paliers du trophée'),
  ('trophy.referrals', 3, 'Nombre de paliers du trophée'),
  ('trophy.lessons', 3, 'Nombre de paliers du trophée'),
  ('trophy.games', 3, 'Nombre de paliers du trophée'),
  ('trophy.active-days', 3, 'Nombre de paliers du trophée'),
  ('trophy.study-time', 3, 'Nombre de paliers du trophée'),
  ('trophy.first-try', 3, 'Nombre de paliers du trophée'),
  ('trophy.perfect-quizzes', 3, 'Nombre de paliers du trophée'),
  ('trophy.early-bird', 3, 'Nombre de paliers du trophée'),
  ('trophy.night-owl', 3, 'Nombre de paliers du trophée'),
  ('trophy.weekend', 3, 'Nombre de paliers du trophée'),
  ('trophy.marathon', 3, 'Nombre de paliers du trophée'),
  ('trophy.sprint', 3, 'Nombre de paliers du trophée'),
  ('trophy.explorer', 3, 'Nombre de paliers du trophée'),
  ('trophy.outfits', 3, 'Nombre de paliers du trophée'),
  ('trophy.parcours-demarrer', 3, 'Nombre de paliers du trophée'),
  ('trophy.parcours-trouver', 3, 'Nombre de paliers du trophée'),
  ('trophy.parcours-construire', 3, 'Nombre de paliers du trophée'),
  ('trophy.parcours-vendre', 3, 'Nombre de paliers du trophée'),
  ('trophy.parcours-ia', 3, 'Nombre de paliers du trophée'),
  ('trophy.puffy-fed', 3, 'Nombre de paliers du trophée'),
  ('trophy.puffy-loyal', 3, 'Nombre de paliers du trophée'),
  ('trophy.puffy-pets', 3, 'Nombre de paliers du trophée'),
  ('trophy.puffy-play', 3, 'Nombre de paliers du trophée'),
  ('trophy.surprise-correct', 3, 'Nombre de paliers du trophée'),
  ('trophy.surprise-answered', 3, 'Nombre de paliers du trophée'),
  ('price.aquarium.pebbles', 120, 'Aquarium : Galets lisses'),
  ('price.aquarium.seagrass', 180, 'Aquarium : Herbes ondulantes'),
  ('price.aquarium.driftwood', 250, 'Aquarium : Bois flotté'),
  ('price.aquarium.shell', 200, 'Aquarium : Coquillage nacré'),
  ('price.aquarium.coral', 350, 'Aquarium : Corail blanc'),
  ('price.aquarium.arch', 450, 'Aquarium : Arche de pierre'),
  ('price.aquarium.neon', 150, 'Aquarium : Néon'),
  ('price.aquarium.guppy', 200, 'Aquarium : Guppy'),
  ('price.aquarium.tetra', 250, 'Aquarium : Tétra argenté'),
  ('price.aquarium.angelfish', 400, 'Aquarium : Scalaire'),
  ('price.aquarium.betta', 500, 'Aquarium : Combattant'),
  ('price.aquarium.seahorse', 650, 'Aquarium : Hippocampe')
on conflict (key) do update set value = excluded.value, description = excluded.description;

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
  if src not in ('lesson', 'perfect_lesson', 'game', 'quiz_first', 'quest', 'chest', 'trophy', 'surprise') then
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

  -- 0008 : seuls les vrais contenus de l'app rapportent (catalogue serveur, rempli depuis content/).
  if src in ('lesson', 'perfect_lesson', 'game', 'quiz_first') and not exists (
       select 1 from public.content_catalog cc
        where cc.kind = case when src in ('lesson', 'perfect_lesson') then 'lesson'
                             when src = 'game' then 'game' else 'module' end
          and cc.id = base_id) then
    return jsonb_build_object('status', 'ref_invalide');
  end if;
  -- 0008 : une leçon ou un jeu rejoué ne rapporte qu'une fois par jour (références « id@tentative »).
  if src in ('lesson', 'perfect_lesson', 'game') and r <> base_id then
    select count(*) into n from public.gem_claims c
     where c.user_id = me and c.source = src and c.claim_day = today
       and c.ref like base_id || '@%';
    if n >= 1 then
      return jsonb_build_object('status', 'plafond', 'amount', 0, 'gems', balance);
    end if;
    -- 0009 : au plus 5 rejeux récompensés par jour, tous contenus confondus.
    select count(*) into n from public.gem_claims c
     where c.user_id = me and c.claim_day = today and c.ref like '%@%';
    if n >= 5 then
      return jsonb_build_object('status', 'plafond', 'amount', 0, 'gems', balance);
    end if;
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

  elsif src = 'surprise' then
    -- 0011 : question surprise de Puffy réussie, « jour:1 » ou « jour:2 » (2 par jour au plus).
    if r !~ '^\d{4}-\d{2}-\d{2}:[12]$' then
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
    amount := public.cfg('gems.surprise');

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
    -- 0008 : paliers dans l'ordre, et mérite vérifié sur le serveur quand la mesure y existe.
    if t_tier > 1 and not exists (select 1 from public.user_trophies ut
                                   where ut.user_id = me and ut.trophy_id = t_id and ut.tier >= t_tier - 1) then
      return jsonb_build_object('status', 'non_merite', 'amount', 0, 'gems', balance);
    end if;
    if (t_id = 'referrals' and (select count(*) from public.referrals x where x.referrer_id = me)
          < (array[1, 3, 10])[t_tier])
       or (t_id = 'modules' and (select count(*) from public.quiz_results q
                                   join public.content_catalog cc on cc.kind = 'module' and cc.id = q.module_id
                                  where q.user_id = me) < (array[1, 5, 26])[t_tier])
       or (t_id = 'perfect-lessons' and (select count(*) from public.lesson_completions l
                                           join public.content_catalog cc on cc.kind = 'lesson' and cc.id = l.lesson_id
                                          where l.user_id = me and l.best_mistakes = 0) < (array[5, 25, 100])[t_tier])
       or (t_id = 'perfect-games' and (select count(*) from public.game_completions g
                                         join public.content_catalog cc on cc.kind = 'game' and cc.id = g.game_id
                                        where g.user_id = me and g.best_score >= 1) < (array[1, 5, 20])[t_tier]) then
      return jsonb_build_object('status', 'non_merite', 'amount', 0, 'gems', balance);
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

  -- 0009 : une dette (gemmes dépensées puis achat remboursé) est remboursée en premier.
  update public.user_stats s
     set gems = s.gems + amount - least(s.gem_debt, amount),
         gem_debt = s.gem_debt - least(s.gem_debt, amount)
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
  aqua    text;
  price   int;
  s       public.user_stats%rowtype;
  p       public.profiles%rowtype;
begin
  if me is null then
    raise exception 'Connexion requise' using errcode = '28000';
  end if;

  if it in ('streak_freeze', 'hearts_refill', 'streak_repair', 'puffy_food') then
    price := public.cfg('price.' || it);
  elsif it like 'aquarium:%' then
    aqua := substr(it, 10);
    price := public.cfg_opt('price.aquarium.' || aqua);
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
  -- 0009 : boutique bloquée tant qu'un achat remboursé n'est pas « remboursé » en gemmes.
  if s.gem_debt > 0 then
    return jsonb_build_object('status', 'insuffisant', 'gems', s.gems);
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
  -- 0011 : un repas de Puffy par jour (heure de Paris).
  if it = 'puffy_food' and exists (select 1 from public.gem_spends g
                                    where g.user_id = me and g.item = 'puffy_food'
                                      and (g.created_at at time zone 'Europe/Paris')::date = public.paris_today()) then
    return jsonb_build_object('status', 'max', 'gems', s.gems);
  end if;
  if aqua is not null and exists (select 1 from public.user_aquarium a
                                   where a.user_id = me and a.item_id = aqua) then
    return jsonb_build_object('status', 'deja_possede', 'gems', s.gems);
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
  if aqua is not null then
    insert into public.user_aquarium (user_id, item_id) values (me, aqua);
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
