-- =============================================================================
-- Skalzy : durcissement après l'audit de sécurité (décembre 2026)
--
-- Le serveur ne fait plus confiance au téléphone là où l'audit a trouvé des abus :
--   1. Gemmes : seuls les vrais contenus rapportent (catalogue serveur), une leçon/un jeu rejoué
--      rapporte une fois par jour, trophées vérifiés (ordre des paliers + mesures serveur), plafonds réduits.
--   2. Parrainage : une personne réelle (email confirmé ou Apple) n'utilise un code qu'une fois, même
--      en recréant son compte ; le parrain gagne au plus 10 jours de Pro par an.
--   3. Modules gratuits : 3 au maximum enregistrés côté serveur (un ajout direct par l'API est ignoré).
--   4. Ligues : plus d'XP pour un jour futur ; plafond quotidien réduit ; clôture sans file d'attente.
--   5. Vies : une hausse ne peut pas dépasser la recharge naturelle (4 h par vie) + les révisions.
--   6. Pseudos : caractères latins seulement (pas de sosies cyrilliques), forme NFC, mots interdits
--      et noms réservés ; RPC pseudo_check (libre / pris / refusé) ; course sur les 90 jours fermée.
--   7. Signalement d'un joueur (table reports, RPC report_user) ; joueurs bloqués masqués en ligue.
--   8. Suppression de compte : le registre d'achats perd ses identifiants (raw_event, rc_ids).
--   9. Comptes jamais confirmés (7 jours) et inactifs (3 ans) supprimés chaque nuit (si pg_cron).
--  10. Fonctions utilitaires retirées au rôle anon.
-- À exécuter après 0007. Rejouable.
-- =============================================================================

create extension if not exists pgcrypto with schema extensions;

-- -----------------------------------------------------------------------------
-- 1. Catalogue du contenu (modules, leçons, mini-jeux) et gemmes
-- -----------------------------------------------------------------------------
-- Rempli depuis content/ : à chaque nouveau contenu, ajouter ses identifiants (node scripts/content-catalog.mjs).
create table if not exists public.content_catalog (
  kind text not null check (kind in ('module', 'lesson', 'game')),
  id   text not null,
  primary key (kind, id)
);
alter table public.content_catalog enable row level security;
revoke all on public.content_catalog from anon, authenticated;

insert into public.content_catalog (kind, id) values
  ('module', 'm01-bienvenue'),
  ('lesson', 'm01-l01'),
  ('lesson', 'm01-l02'),
  ('lesson', 'm01-l03'),
  ('lesson', 'm01-l04'),
  ('lesson', 'm01-l05'),
  ('lesson', 'm01-l06'),
  ('game', 'm01-g01'),
  ('game', 'm01-g02'),
  ('game', 'm01-g03'),
  ('module', 'm02-prerequis'),
  ('lesson', 'm02-l01'),
  ('lesson', 'm02-l02'),
  ('lesson', 'm02-l03'),
  ('lesson', 'm02-l04'),
  ('lesson', 'm02-l05'),
  ('lesson', 'm02-l06'),
  ('lesson', 'm02-l07'),
  ('lesson', 'm02-l08'),
  ('lesson', 'm02-l09'),
  ('game', 'm02-g01'),
  ('game', 'm02-g02'),
  ('game', 'm02-g03'),
  ('module', 'm03-budget'),
  ('lesson', 'm03-l01'),
  ('lesson', 'm03-l02'),
  ('lesson', 'm03-l03'),
  ('lesson', 'm03-l04'),
  ('lesson', 'm03-l05'),
  ('lesson', 'm03-l06'),
  ('lesson', 'm03-l07'),
  ('lesson', 'm03-l08'),
  ('lesson', 'm03-l09'),
  ('lesson', 'm03-l10'),
  ('game', 'm03-g01'),
  ('game', 'm03-g02'),
  ('game', 'm03-g03'),
  ('module', 'm04-outils-indispensables'),
  ('lesson', 'm04-l01'),
  ('lesson', 'm04-l02'),
  ('lesson', 'm04-l03'),
  ('lesson', 'm04-l04'),
  ('lesson', 'm04-l05'),
  ('lesson', 'm04-l06'),
  ('lesson', 'm04-l07'),
  ('lesson', 'm04-l08'),
  ('game', 'm04-g01'),
  ('game', 'm04-g02'),
  ('game', 'm04-g03'),
  ('module', 'm05-choisir-sa-niche'),
  ('lesson', 'm05-l01'),
  ('lesson', 'm05-l02'),
  ('lesson', 'm05-l03'),
  ('lesson', 'm05-l04'),
  ('lesson', 'm05-l05'),
  ('lesson', 'm05-l06'),
  ('lesson', 'm05-l07'),
  ('lesson', 'm05-l08'),
  ('lesson', 'm05-l09'),
  ('game', 'm05-g01'),
  ('game', 'm05-g02'),
  ('game', 'm05-g03'),
  ('module', 'm06-probleme-solution'),
  ('lesson', 'm06-l01'),
  ('lesson', 'm06-l02'),
  ('lesson', 'm06-l03'),
  ('lesson', 'm06-l04'),
  ('lesson', 'm06-l05'),
  ('lesson', 'm06-l06'),
  ('lesson', 'm06-l07'),
  ('lesson', 'm06-l08'),
  ('game', 'm06-g01'),
  ('game', 'm06-g02'),
  ('game', 'm06-g03'),
  ('module', 'm07-analyse-de-marche'),
  ('lesson', 'm07-l01'),
  ('lesson', 'm07-l02'),
  ('lesson', 'm07-l03'),
  ('lesson', 'm07-l04'),
  ('lesson', 'm07-l05'),
  ('lesson', 'm07-l06'),
  ('lesson', 'm07-l07'),
  ('lesson', 'm07-l08'),
  ('lesson', 'm07-l09'),
  ('game', 'm07-g01'),
  ('game', 'm07-g02'),
  ('game', 'm07-g03'),
  ('module', 'm08-persona'),
  ('lesson', 'm08-l01'),
  ('lesson', 'm08-l02'),
  ('lesson', 'm08-l03'),
  ('lesson', 'm08-l04'),
  ('lesson', 'm08-l05'),
  ('lesson', 'm08-l06'),
  ('lesson', 'm08-l07'),
  ('lesson', 'm08-l08'),
  ('game', 'm08-g01'),
  ('game', 'm08-g02'),
  ('game', 'm08-g03'),
  ('module', 'm09-sourcing'),
  ('lesson', 'm09-l01'),
  ('lesson', 'm09-l02'),
  ('lesson', 'm09-l03'),
  ('lesson', 'm09-l04'),
  ('lesson', 'm09-l05'),
  ('lesson', 'm09-l06'),
  ('lesson', 'm09-l07'),
  ('lesson', 'm09-l08'),
  ('lesson', 'm09-l09'),
  ('lesson', 'm09-l10'),
  ('game', 'm09-g01'),
  ('game', 'm09-g02'),
  ('game', 'm09-g03'),
  ('module', 'm10-site-no-code'),
  ('lesson', 'm10-l01'),
  ('lesson', 'm10-l02'),
  ('lesson', 'm10-l03'),
  ('lesson', 'm10-l04'),
  ('lesson', 'm10-l05'),
  ('lesson', 'm10-l06'),
  ('lesson', 'm10-l07'),
  ('lesson', 'm10-l08'),
  ('lesson', 'm10-l09'),
  ('lesson', 'm10-l10'),
  ('game', 'm10-g01'),
  ('game', 'm10-g02'),
  ('game', 'm10-g03'),
  ('module', 'm11-hebergement'),
  ('lesson', 'm11-l01'),
  ('lesson', 'm11-l02'),
  ('lesson', 'm11-l03'),
  ('lesson', 'm11-l04'),
  ('lesson', 'm11-l05'),
  ('lesson', 'm11-l06'),
  ('lesson', 'm11-l07'),
  ('lesson', 'm11-l08'),
  ('game', 'm11-g01'),
  ('game', 'm11-g02'),
  ('game', 'm11-g03'),
  ('module', 'm12-app-no-code'),
  ('lesson', 'm12-l01'),
  ('lesson', 'm12-l02'),
  ('lesson', 'm12-l03'),
  ('lesson', 'm12-l04'),
  ('lesson', 'm12-l05'),
  ('lesson', 'm12-l06'),
  ('lesson', 'm12-l07'),
  ('lesson', 'm12-l08'),
  ('game', 'm12-g01'),
  ('game', 'm12-g02'),
  ('game', 'm12-g03'),
  ('module', 'm13-paiements'),
  ('lesson', 'm13-l01'),
  ('lesson', 'm13-l02'),
  ('lesson', 'm13-l03'),
  ('lesson', 'm13-l04'),
  ('lesson', 'm13-l05'),
  ('lesson', 'm13-l06'),
  ('lesson', 'm13-l07'),
  ('lesson', 'm13-l08'),
  ('game', 'm13-g01'),
  ('game', 'm13-g02'),
  ('game', 'm13-g03'),
  ('module', 'm14-gestion-boutique'),
  ('lesson', 'm14-l01'),
  ('lesson', 'm14-l02'),
  ('lesson', 'm14-l03'),
  ('lesson', 'm14-l04'),
  ('lesson', 'm14-l05'),
  ('lesson', 'm14-l06'),
  ('lesson', 'm14-l07'),
  ('lesson', 'm14-l08'),
  ('lesson', 'm14-l09'),
  ('game', 'm14-g01'),
  ('game', 'm14-g02'),
  ('game', 'm14-g03'),
  ('module', 'm15-bases-marketing'),
  ('lesson', 'm15-l01'),
  ('lesson', 'm15-l02'),
  ('lesson', 'm15-l03'),
  ('lesson', 'm15-l04'),
  ('lesson', 'm15-l05'),
  ('lesson', 'm15-l06'),
  ('lesson', 'm15-l07'),
  ('lesson', 'm15-l08'),
  ('game', 'm15-g01'),
  ('game', 'm15-g02'),
  ('game', 'm15-g03'),
  ('module', 'm16-marketing-digital'),
  ('lesson', 'm16-l01'),
  ('lesson', 'm16-l02'),
  ('lesson', 'm16-l03'),
  ('lesson', 'm16-l04'),
  ('lesson', 'm16-l05'),
  ('lesson', 'm16-l06'),
  ('lesson', 'm16-l07'),
  ('lesson', 'm16-l08'),
  ('lesson', 'm16-l09'),
  ('game', 'm16-g01'),
  ('game', 'm16-g02'),
  ('game', 'm16-g03'),
  ('module', 'm17-marketing-organique'),
  ('lesson', 'm17-l01'),
  ('lesson', 'm17-l02'),
  ('lesson', 'm17-l03'),
  ('lesson', 'm17-l04'),
  ('lesson', 'm17-l05'),
  ('lesson', 'm17-l06'),
  ('lesson', 'm17-l07'),
  ('lesson', 'm17-l08'),
  ('lesson', 'm17-l09'),
  ('game', 'm17-g01'),
  ('game', 'm17-g02'),
  ('game', 'm17-g03'),
  ('module', 'm18-marketing-ads'),
  ('lesson', 'm18-l01'),
  ('lesson', 'm18-l02'),
  ('lesson', 'm18-l03'),
  ('lesson', 'm18-l04'),
  ('lesson', 'm18-l05'),
  ('lesson', 'm18-l06'),
  ('lesson', 'm18-l07'),
  ('lesson', 'm18-l08'),
  ('lesson', 'm18-l09'),
  ('lesson', 'm18-l10'),
  ('game', 'm18-g01'),
  ('game', 'm18-g02'),
  ('game', 'm18-g03'),
  ('module', 'm19-tiktok'),
  ('lesson', 'm19-l01'),
  ('lesson', 'm19-l02'),
  ('lesson', 'm19-l03'),
  ('lesson', 'm19-l04'),
  ('lesson', 'm19-l05'),
  ('lesson', 'm19-l06'),
  ('lesson', 'm19-l07'),
  ('lesson', 'm19-l08'),
  ('lesson', 'm19-l09'),
  ('lesson', 'm19-l10'),
  ('lesson', 'm19-l11'),
  ('game', 'm19-g01'),
  ('game', 'm19-g02'),
  ('game', 'm19-g03'),
  ('module', 'm20-meta-ads'),
  ('lesson', 'm20-l01'),
  ('lesson', 'm20-l02'),
  ('lesson', 'm20-l03'),
  ('lesson', 'm20-l04'),
  ('lesson', 'm20-l05'),
  ('lesson', 'm20-l06'),
  ('lesson', 'm20-l07'),
  ('lesson', 'm20-l08'),
  ('lesson', 'm20-l09'),
  ('lesson', 'm20-l10'),
  ('lesson', 'm20-l11'),
  ('game', 'm20-g01'),
  ('game', 'm20-g02'),
  ('game', 'm20-g03'),
  ('module', 'm21-youtube'),
  ('lesson', 'm21-l01'),
  ('lesson', 'm21-l02'),
  ('lesson', 'm21-l03'),
  ('lesson', 'm21-l04'),
  ('lesson', 'm21-l05'),
  ('lesson', 'm21-l06'),
  ('lesson', 'm21-l07'),
  ('lesson', 'm21-l08'),
  ('lesson', 'm21-l09'),
  ('game', 'm21-g01'),
  ('game', 'm21-g02'),
  ('game', 'm21-g03'),
  ('module', 'm22-personal-branding'),
  ('lesson', 'm22-l01'),
  ('lesson', 'm22-l02'),
  ('lesson', 'm22-l03'),
  ('lesson', 'm22-l04'),
  ('lesson', 'm22-l05'),
  ('lesson', 'm22-l06'),
  ('lesson', 'm22-l07'),
  ('lesson', 'm22-l08'),
  ('game', 'm22-g01'),
  ('game', 'm22-g02'),
  ('game', 'm22-g03'),
  ('module', 'm23-outils-ia'),
  ('lesson', 'm23-l01'),
  ('lesson', 'm23-l02'),
  ('lesson', 'm23-l03'),
  ('lesson', 'm23-l04'),
  ('lesson', 'm23-l05'),
  ('lesson', 'm23-l06'),
  ('lesson', 'm23-l07'),
  ('lesson', 'm23-l08'),
  ('lesson', 'm23-l09'),
  ('lesson', 'm23-l10'),
  ('game', 'm23-g01'),
  ('game', 'm23-g02'),
  ('game', 'm23-g03'),
  ('module', 'm24-contenu-anime-ugc-ia'),
  ('lesson', 'm24-l01'),
  ('lesson', 'm24-l02'),
  ('lesson', 'm24-l03'),
  ('lesson', 'm24-l04'),
  ('lesson', 'm24-l05'),
  ('lesson', 'm24-l06'),
  ('lesson', 'm24-l07'),
  ('lesson', 'm24-l08'),
  ('lesson', 'm24-l09'),
  ('game', 'm24-g01'),
  ('game', 'm24-g02'),
  ('game', 'm24-g03'),
  ('module', 'm25-agents-ia'),
  ('lesson', 'm25-l01'),
  ('lesson', 'm25-l02'),
  ('lesson', 'm25-l03'),
  ('lesson', 'm25-l04'),
  ('lesson', 'm25-l05'),
  ('lesson', 'm25-l06'),
  ('lesson', 'm25-l07'),
  ('lesson', 'm25-l08'),
  ('game', 'm25-g01'),
  ('game', 'm25-g02'),
  ('game', 'm25-g03'),
  ('module', 'm26-automatisation'),
  ('lesson', 'm26-l01'),
  ('lesson', 'm26-l02'),
  ('lesson', 'm26-l03'),
  ('lesson', 'm26-l04'),
  ('lesson', 'm26-l05'),
  ('lesson', 'm26-l06'),
  ('lesson', 'm26-l07'),
  ('lesson', 'm26-l08'),
  ('lesson', 'm26-l09'),
  ('game', 'm26-g01'),
  ('game', 'm26-g02'),
  ('game', 'm26-g03')
on conflict do nothing;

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

-- Plafonds réalistes (un joueur régulier gagne ≈ 35 gemmes par jour).
update public.game_config set value = 150 where key = 'cap.daily_gems';
update public.game_config set value = 20  where key in ('cap.daily.lesson', 'cap.daily.perfect_lesson');
update public.game_config set value = 15  where key = 'cap.daily.game';
update public.game_config set value = 3   where key = 'cap.daily.quiz_first';
update public.game_config set value = 6   where key = 'cap.daily.trophy';
update public.game_config set value = 600 where key = 'league.daily_xp_cap';

-- Identifiants écrits par l'app : longueur bornée (pas de stockage abusif).
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'lesson_completions_id_len') then
    alter table public.lesson_completions add constraint lesson_completions_id_len check (char_length(lesson_id) <= 80) not valid;
    alter table public.module_starts add constraint module_starts_id_len check (char_length(module_id) <= 80) not valid;
    alter table public.quiz_results add constraint quiz_results_id_len check (char_length(module_id) <= 80) not valid;
    alter table public.game_completions add constraint game_completions_id_len check (char_length(game_id) <= 80) not valid;
    alter table public.missed_exercises add constraint missed_exercises_id_len check (char_length(exercise_id) <= 80) not valid;
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- 2. Parrainage
-- -----------------------------------------------------------------------------
-- Empreinte (SHA-256, non réversible) d'une personne réelle : le compte Apple, sinon l'email confirmé
-- normalisé (sans « +étiquette », sans points pour Gmail). Gardée après suppression du compte, sans
-- autre donnée, pour qu'un code ne serve qu'une fois par personne.
create table if not exists public.referral_identities (
  identity_hash text primary key,
  created_at    timestamptz not null default now()
);
alter table public.referral_identities enable row level security;
revoke all on public.referral_identities from anon, authenticated;

create or replace function public.referral_identity(uid uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select encode(extensions.digest(coalesce(
    (select 'apple:' || i.provider_id from auth.identities i where i.user_id = uid and i.provider = 'apple' limit 1),
    (select 'email:' || case
              when split_part(lower(u.email), '@', 2) in ('gmail.com', 'googlemail.com')
                then replace(split_part(split_part(lower(u.email), '@', 1), '+', 1), '.', '') || '@gmail.com'
              else split_part(split_part(lower(u.email), '@', 1), '+', 1) || '@' || split_part(lower(u.email), '@', 2)
            end
       from auth.users u where u.id = uid and u.email is not null and u.email_confirmed_at is not null)
  ), 'sha256'), 'hex');
$$;
revoke all on function public.referral_identity(uuid) from public, anon, authenticated;

-- Filleuls déjà inscrits : leur identité compte comme utilisée.
insert into public.referral_identities (identity_hash)
select public.referral_identity(r.referee_id) from public.referrals r
 where public.referral_identity(r.referee_id) is not null
on conflict do nothing;

create or replace function public.redeem_referral(code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  referee_days  constant int := 3;
  referrer_days int := 1;
  identity      text;
  recent        int;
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

  -- 0008 : identité réelle (email confirmé ou compte Apple). Une même personne ne profite d'un code
  -- qu'une fois, même après suppression et recréation du compte.
  identity := public.referral_identity(me);
  if identity is null then
    return jsonb_build_object('status', 'email_non_confirme');
  end if;
  if exists (select 1 from public.referral_identities ri where ri.identity_hash = identity) then
    return jsonb_build_object('status', 'deja_utilise');
  end if;

  if exists (select 1 from public.profiles p where p.id = referrer and p.referred_by = me)
     or exists (select 1 from public.referrals r where r.referrer_id = me and r.referee_id = referrer) then
    return jsonb_build_object('status', 'croise');
  end if;

  -- 0008 : le parrain gagne au plus 10 jours par an (au-delà, le filleul garde ses jours).
  select count(*) into recent from public.referrals x
   where x.referrer_id = referrer and x.referrer_days > 0 and x.created_at > now() - interval '365 days';
  if recent >= 10 then
    referrer_days := 0;
  end if;

  begin
    insert into public.referral_identities (identity_hash) values (identity);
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
   where p.id = referrer and referrer_days > 0;

  return jsonb_build_object(
    'status', 'ok',
    'code', normalized,
    'bonus_days', referee_days,
    'pro_until', new_pro_until
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- 3. Modules gratuits : 3 au maximum côté serveur (cf. FREE_MODULE_LIMIT dans l'app)
-- -----------------------------------------------------------------------------
-- Pas de SECURITY DEFINER : is_client_role() doit voir le rôle de l'appelant.
create or replace function public.module_starts_free_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.is_client_role()
     and (select count(*) from public.module_starts m where m.user_id = new.user_id and m.module_id <> new.module_id) >= 3 then
    return null;  -- ignoré sans erreur (la synchro continue)
  end if;
  return new;
end;
$$;
drop trigger if exists module_starts_free_limit on public.module_starts;
create trigger module_starts_free_limit
  before insert on public.module_starts
  for each row execute function public.module_starts_free_limit();

-- -----------------------------------------------------------------------------
-- 4. Ligues
-- -----------------------------------------------------------------------------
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
  -- 0008 : plus de jour futur (on ne pré-remplit pas demain, ni la semaine suivante).
  if new.day < greatest(week, today - 1) or new.day > today then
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

create or replace function public.league_maybe_rollover()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.league_groups gr
              where gr.week_start < public.league_week_start() and gr.processed_at is null)
     -- 0008 : un seul appel fait la clôture ; les autres n'attendent pas (pas de file derrière le verrou).
     and pg_try_advisory_xact_lock(hashtext('skalzy_league_rollover')) then
    perform public.rollover_leagues();
  end if;
end;
$$;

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
           -- 0008 : un joueur bloqué (dans un sens ou dans l'autre) reste classé mais masqué.
           'pseudo', case when st.user_id <> me and public.is_blocked_between(me, st.user_id)
                          then 'Joueur masqué' else coalesce(p.pseudo, 'Anonyme') end,
           'xp', st.xp,
           'theme', p.theme,
           'outfit', case when st.user_id <> me and public.is_blocked_between(me, st.user_id) then null else us.equipped_outfit end,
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
-- 5. Vies : pas plus vite que la recharge naturelle (4 h par vie) + les révisions du jour
-- -----------------------------------------------------------------------------
create or replace function public.user_stats_guard_lives()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  regen   int;
  bonus   int;
  allowed int;
begin
  if not public.is_client_role() then
    return new;
  end if;
  -- Le point de départ de la recharge n'avance que vers le futur, jamais au-delà de maintenant.
  if new.lives_updated_at < old.lives_updated_at then
    new.lives_updated_at := old.lives_updated_at;
  end if;
  if new.lives_updated_at > now() + interval '5 minutes' then
    new.lives_updated_at := now();
  end if;
  if new.lives > old.lives then
    regen := floor(greatest(0, extract(epoch from (now() - old.lives_updated_at))) / 14400)::int;
    bonus := greatest(0, new.review_count
                         - case when new.review_day is not distinct from old.review_day then old.review_count else 0 end);
    allowed := least(5, old.lives + regen + bonus);
    if new.lives > allowed then
      new.lives := allowed;
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists user_stats_guard_lives on public.user_stats;
create trigger user_stats_guard_lives
  before update on public.user_stats
  for each row execute function public.user_stats_guard_lives();

-- -----------------------------------------------------------------------------
-- 6. Pseudos
-- -----------------------------------------------------------------------------
-- Forme comparable : minuscules, sans accents, chiffres « leet » remplacés (0→o, 1→i, 3→e, 4→a, 5→s, 7→t).
create or replace function public.pseudo_fold(t text)
returns text
language sql
immutable
set search_path = ''
as $$
  select translate(lower(coalesce(t, '')), 'àâäáãåçéèêëíìîïñóòôöõúùûüýÿœ013457@$', 'aaaaaaceeeeiiiinooooouuuuyyooieastas');
$$;

-- Mots interdits (insultes, haine) et noms réservés (marque, équipe, support).
create or replace function public.pseudo_is_reserved(t text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  with f as (select public.pseudo_fold(t) as s)
  select exists (select 1 from f, unnest(array['skalzy', 'moderat', 'salope', 'connard', 'connass', 'encule', 'batard', 'putain', 'nigger', 'nigga', 'hitler', 'pedophil', 'terroris', 'bitch', 'whore', 'fucker', 'motherfuck', 'asshole', 'porno', 'officiel', 'official']) w
                  where regexp_replace(f.s, '[^a-z]', '', 'g') like '%' || w || '%')
      or exists (select 1 from f, unnest(regexp_split_to_array(f.s, '[^a-z]+')) tok
                  where tok = any (array['pute', 'putes', 'nique', 'niquer', 'ntm', 'fdp', 'pd', 'tg', 'merde', 'fuck', 'shit', 'cunt', 'nazi', 'nazis', 'sex', 'sexe', 'porn', 'pedo', 'cul', 'bite', 'couille', 'couilles', 'con', 'conne', 'viol', 'violeur', 'puffy', 'support', 'staff', 'modo', 'apple', 'admin', 'administrateur', 'negro']));
$$;

create or replace function public.pseudo_is_valid(candidate text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select candidate is not null
     and char_length(candidate) between 3 and 20
     and candidate = btrim(candidate)
     and candidate !~ '\s\s'
     and candidate is nfc normalized
     -- Lettres latines (accents français compris) : pas de sosies cyrilliques ou grecs.
     and candidate ~ '^[A-Za-z0-9À-ÖØ-öø-ÿŒœ _.''-]+$'
     and not public.pseudo_is_reserved(candidate);
$$;

-- 'available' | 'taken' | 'invalid' (règles ou mot interdit). Appelable sans compte (accueil).
create or replace function public.pseudo_check(candidate text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when not public.pseudo_is_valid(btrim(candidate)) then 'invalid'
    when exists (select 1 from public.profiles
                  where lower(pseudo) = lower(btrim(candidate)) and id is distinct from auth.uid()) then 'taken'
    else 'available' end;
$$;
revoke all on function public.pseudo_check(text) from public;
grant execute on function public.pseudo_check(text) to anon, authenticated;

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
  -- FOR UPDATE : deux demandes simultanées ne passent pas toutes les deux avant les 90 jours.
  select p.pseudo, p.pseudo_changed_at into current_pseudo, changed_at
    from public.profiles p where p.id = me for update;
  if current_pseudo = wanted then
    return 'ok';
  end if;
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

-- Défense en profondeur : même si un droit UPDATE (pseudo) était rouvert, le client ne peut pas l'écrire.
create or replace function public.profiles_guard_sensitive()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.is_client_role() and (
       new.id                is distinct from old.id
    or new.pseudo            is distinct from old.pseudo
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

-- -----------------------------------------------------------------------------
-- 7. Signalements (App Store 1.2 : contenu des utilisateurs)
-- -----------------------------------------------------------------------------
-- À traiter depuis le dashboard (Table Editor → reports) sous 24 h, comme annoncé dans les CGU.
create table if not exists public.reports (
  id              bigint generated always as identity primary key,
  reporter_id     uuid not null references public.profiles (id) on delete cascade,
  target_id       uuid not null references public.profiles (id) on delete cascade,
  reason          text not null check (reason in ('pseudo', 'harcelement', 'autre')),
  pseudo_snapshot text,
  created_at      timestamptz not null default now(),
  handled_at      timestamptz
);
create index if not exists reports_open_idx on public.reports (created_at) where handled_at is null;
alter table public.reports enable row level security;
revoke all on public.reports from anon, authenticated;

-- 'ok' | 'invalid' | 'plafond'
create or replace function public.report_user(target uuid, reason text)
returns text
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
  if target is null or target = me or reason not in ('pseudo', 'harcelement', 'autre')
     or not exists (select 1 from public.profiles p where p.id = target) then
    return 'invalid';
  end if;
  if (select count(*) from public.reports r where r.reporter_id = me and r.created_at > now() - interval '1 day') >= 20 then
    return 'plafond';
  end if;
  if exists (select 1 from public.reports r
              where r.reporter_id = me and r.target_id = target and r.created_at > now() - interval '1 day') then
    return 'ok';
  end if;
  insert into public.reports (reporter_id, target_id, reason, pseudo_snapshot)
  select me, target, reason, p.pseudo from public.profiles p where p.id = target;
  return 'ok';
end;
$$;
revoke all on function public.report_user(uuid, text) from public, anon;
grant execute on function public.report_user(uuid, text) to authenticated;

-- -----------------------------------------------------------------------------
-- 8. Suppression de compte : le registre d'achats perd ses identifiants
-- -----------------------------------------------------------------------------
-- Gardés : transaction, produit, date (comptabilité, anti-rejeu). Effacés : charge utile brute et ids RevenueCat.
create or replace function public.scrub_ledger_on_user_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.purchases_ledger l
     set raw_event = null,
         rc_ids = array(select x from unnest(l.rc_ids) x
                         where x <> old.id::text and x not like '$RCAnonymousID:%')
   where l.user_id = old.id or old.id::text = any (l.rc_ids);
  return old;
end;
$$;
drop trigger if exists scrub_ledger_on_user_delete on auth.users;
create trigger scrub_ledger_on_user_delete
  before delete on auth.users
  for each row execute function public.scrub_ledger_on_user_delete();

-- -----------------------------------------------------------------------------
-- 9. Comptes jamais confirmés (7 jours) et inactifs depuis 3 ans (politique de confidentialité)
-- -----------------------------------------------------------------------------
create or replace function public.purge_stale_accounts()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  unconfirmed int;
  inactive    int;
begin
  -- Inscription email jamais confirmée : libère aussi le pseudo réservé.
  delete from auth.users u
   where u.email_confirmed_at is null and u.created_at < now() - interval '7 days'
     and not exists (select 1 from auth.identities i where i.user_id = u.id and i.provider = 'apple');
  get diagnostics unconfirmed = row_count;
  -- Aucune connexion ni activité depuis 3 ans.
  delete from auth.users u
   where greatest(coalesce(u.last_sign_in_at, u.created_at),
                  coalesce((select s.updated_at from public.user_stats s where s.user_id = u.id), u.created_at),
                  coalesce((select max(d.day)::timestamptz from public.daily_xp d where d.user_id = u.id), u.created_at))
         < now() - interval '3 years';
  get diagnostics inactive = row_count;
  -- Signalements de plus d'un an (politique de confidentialité).
  delete from public.reports r where r.created_at < now() - interval '1 year';
  return jsonb_build_object('non_confirmes', unconfirmed, 'inactifs', inactive);
end;
$$;
revoke all on function public.purge_stale_accounts() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    execute $cron$select cron.schedule('skalzy-purge-comptes', '30 3 * * *',
                                        'select public.purge_stale_accounts()')$cron$;
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- 9 bis. Limite d'appels de l'Edge Function claim-purchases (6 par heure et par compte)
-- -----------------------------------------------------------------------------
create table if not exists public.claim_attempts (
  user_id uuid not null references auth.users (id) on delete cascade,
  at      timestamptz not null default now()
);
create index if not exists claim_attempts_user_idx on public.claim_attempts (user_id, at desc);
alter table public.claim_attempts enable row level security;
revoke all on public.claim_attempts from anon, authenticated;

-- true : appel autorisé (et compté) ; false : limite atteinte. Réservée à service_role (Edge Function).
create or replace function public.claim_purchases_allowed(p_user uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.claim_attempts a where a.at < now() - interval '1 day';
  if (select count(*) from public.claim_attempts a where a.user_id = p_user and a.at > now() - interval '1 hour') >= 6 then
    return false;
  end if;
  insert into public.claim_attempts (user_id) values (p_user);
  return true;
end;
$$;
revoke all on function public.claim_purchases_allowed(uuid) from public, anon, authenticated;
grant execute on function public.claim_purchases_allowed(uuid) to service_role;

-- -----------------------------------------------------------------------------
-- 10. Fonctions utilitaires : plus exécutables sans compte
-- -----------------------------------------------------------------------------
do $$
declare
  f record;
begin
  for f in
    select p.oid::regprocedure as sig
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.proname in ('is_client_role', 'paris_today', 'league_week_start', 'cfg', 'cfg_opt',
                         'league_tier_name', 'pseudo_is_valid', 'pseudo_fold', 'pseudo_is_reserved')
  loop
    execute format('revoke execute on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated, service_role', f.sig);
  end loop;
end;
$$;

-- =============================================================================
-- Vérifications (à lancer à la main dans le SQL Editor)
-- =============================================================================
-- select count(*) from public.content_catalog;                      -- 335
-- select public.pseudo_check('Anna_42'), public.pseudo_check('Аnna'), public.pseudo_check('sal0pe');
--                                                                    -- available | invalid | invalid
-- select jobname, schedule from cron.job;                           -- si pg_cron est activé
