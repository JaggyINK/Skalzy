-- =============================================================================
-- Skalzy : durcissement après le 2e audit (décembre 2026)
--
--   1. Vies : la garde porte sur le TOTAL (vies achetées converties en vies normales = libre) et les
--      dates de révision fantaisistes ne « rechargent » plus de vies.
--   2. Parrainage : supprimer un filleul ne rend plus de place au plafond du parrain (lien gardé, anonyme).
--   3. Modules gratuits : ni remplacement (UPDATE) ni suppression par le client ; insertions sérialisées.
--   4. Pseudos : filtre renforcé (chiffres et lettres nordiques, i/l, « puffy », faux comptes officiels),
--      sans bloquer « Salopette » ou « Bitche » ; pas de pseudo réservé par un email non confirmé.
--   5. Gemmes : 5 rejeux récompensés par jour au total, plafond 80/jour ; dette après remboursement
--      (gemmes déjà dépensées) qui bloque la boutique ; remboursement débité au compte crédité.
--   6. Achats sandbox (TestFlight) : sans effet en production sauf testeurs autorisés.
--   7. Ligues : pas de placement pendant une clôture ; joueur bloqué non identifiable ; XP des fuseaux
--      en avance sur Paris de nouveau comptée.
--   8. Purge : un abonné qui renouvelle n'est jamais considéré inactif.
-- À exécuter après 0008. Rejouable.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Vies
-- -----------------------------------------------------------------------------
create or replace function public.user_stats_guard_lives()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  regen         int;
  bonus         int;
  allowed_total int;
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
  -- Révisions : un jour plausible (hier, aujourd'hui, demain à Paris) qui n'avance que vers le futur,
  -- et un compteur qui ne baisse pas le même jour. Sinon, une fausse date « recharge » 3 vies à volonté.
  if new.review_day is distinct from old.review_day then
    if new.review_day is null
       or new.review_day not between public.paris_today() - 1 and public.paris_today() + 1
       or (old.review_day is not null and new.review_day < old.review_day) then
      new.review_day := old.review_day;
      new.review_count := old.review_count;
    end if;
  elsif new.review_count < old.review_count then
    new.review_count := old.review_count;
  end if;
  if new.lives + new.extra_lives > old.lives + old.extra_lives then
    regen := floor(greatest(0, extract(epoch from (now() - old.lives_updated_at))) / 14400)::int;
    bonus := greatest(0, new.review_count
                         - case when new.review_day is not distinct from old.review_day then old.review_count else 0 end);
    allowed_total := old.lives + old.extra_lives + regen + bonus;
    if new.lives + new.extra_lives > allowed_total then
      new.lives := least(5, greatest(0, allowed_total - new.extra_lives));
    end if;
  end if;
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- 2. Parrainage : le lien survit à la suppression du filleul (sans donnée : referee_id devient null)
-- -----------------------------------------------------------------------------
alter table public.referrals alter column referee_id drop not null;
alter table public.referrals drop constraint if exists referrals_referee_id_fkey;
alter table public.referrals add constraint referrals_referee_id_fkey
  foreign key (referee_id) references public.profiles (id) on delete set null;

-- -----------------------------------------------------------------------------
-- 3. Modules gratuits
-- -----------------------------------------------------------------------------
create or replace function public.module_starts_free_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.is_client_role() then
    -- Deux insertions simultanées ne passent pas toutes les deux sous la limite.
    perform pg_advisory_xact_lock(hashtext('module_starts:' || new.user_id::text));
    if (select count(*) from public.module_starts m where m.user_id = new.user_id and m.module_id <> new.module_id) >= 3 then
      return null;  -- ignoré sans erreur (la synchro continue)
    end if;
  end if;
  return new;
end;
$$;

-- Un module choisi le reste : le client ne peut ni le remplacer ni le supprimer
-- (la suppression du compte passe par la cascade, hors rôle client).
create or replace function public.module_starts_keep()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not public.is_client_role() then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  if tg_op = 'DELETE' then
    return null;
  end if;
  new.user_id := old.user_id;
  new.module_id := old.module_id;
  new.started_at := least(old.started_at, new.started_at);
  return new;
end;
$$;
drop trigger if exists module_starts_keep on public.module_starts;
create trigger module_starts_keep
  before update or delete on public.module_starts
  for each row execute function public.module_starts_keep();

-- -----------------------------------------------------------------------------
-- 4. Pseudos
-- -----------------------------------------------------------------------------
create or replace function public.pseudo_fold(t text)
returns text
language sql
immutable
set search_path = ''
as $$
  select translate(lower(coalesce(t, '')), 'àâäáãåæçéèêëíìîïñóòôöõøúùûüýÿœðþß0134578@$', 'aaaaaaaceeeeiiiinoooooouuuuyyodpsoieastbas');
$$;

create or replace function public.pseudo_is_reserved(t text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  with f as (
    -- Mots légitimes qui contiennent un mot interdit (vêtement, ville de Moselle) retirés d'abord.
    select replace(replace(regexp_replace(public.pseudo_fold(t), '[^a-z]', '', 'g'), 'salopette', ''), 'bitche', '') as flat,
           -- Mots entiers : les chiffres séparent (« Modo1 » = « modo »).
           regexp_split_to_array(public.pseudo_fold(regexp_replace(coalesce(t, ''), '[0-9]', ' ', 'g')), '[^a-z]+') as toks
  )
  select exists (select 1 from f, unnest(array['skalzy', 'puffy', 'moderat', 'salope', 'connard', 'connass', 'encule', 'batard', 'putain', 'nigger', 'nigga', 'hitler', 'pedophil', 'terroris', 'bitch', 'whore', 'fucker', 'motherfuck', 'asshole', 'porno', 'officiel', 'official']) w
                  where f.flat like '%' || w || '%' or translate(f.flat, 'i', 'l') like '%' || w || '%')
      or exists (select 1 from f, unnest(f.toks) tok where tok = any (array['pute', 'putes', 'nique', 'niquer', 'ntm', 'fdp', 'pd', 'tg', 'merde', 'fuck', 'shit', 'cunt', 'nazi', 'nazis', 'sex', 'sexe', 'porn', 'pedo', 'cul', 'bite', 'couille', 'couilles', 'con', 'conne', 'viol', 'violeur', 'support', 'staff', 'modo', 'apple', 'admin', 'administrateur', 'negro']));
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  wanted text := regexp_replace(btrim(coalesce(new.raw_user_meta_data ->> 'pseudo', '')), '\s+', ' ', 'g');
begin
  if not public.pseudo_is_valid(wanted) then
    wanted := null;
  end if;
  -- 0009 : un email jamais confirmé ne réserve pas de pseudo (l'app le donne au compte après la 1re connexion).
  if new.email_confirmed_at is null and coalesce(new.raw_app_meta_data ->> 'provider', 'email') = 'email' then
    wanted := null;
  end if;
  begin
    insert into public.profiles (id, pseudo) values (new.id, wanted) on conflict (id) do nothing;
  exception when unique_violation then
    insert into public.profiles (id, pseudo) values (new.id, null) on conflict (id) do nothing;
  end;

  insert into public.user_stats (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- 5. Gemmes
-- -----------------------------------------------------------------------------
alter table public.user_stats add column if not exists gem_debt integer not null default 0 check (gem_debt >= 0);
update public.game_config set value = 80 where key = 'cap.daily_gems';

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

create or replace function public.rc_apply_effect(p_uid uuid, p_effect jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lives    int := (p_effect ->> 'extra_lives')::int;
  v_secs     bigint := (p_effect ->> 'energy_seconds')::bigint;
  v_gems     int := (p_effect ->> 'gems')::int;
  new_lives  int;
  new_until  timestamptz;
  new_gems   int;
  applied    jsonb := '{}'::jsonb;
begin
  -- Vies achetées (pack 5 vies) : stock jamais sous 0.
  if v_lives is not null and v_lives <> 0 then
    update public.user_stats s set extra_lives = greatest(0, s.extra_lives + v_lives)
     where s.user_id = p_uid returning s.extra_lives into new_lives;
    applied := applied || jsonb_build_object('extra_lives_total', new_lives);
  end if;

  -- Vies illimitées 24 h / 7 jours : prolonge energy_until (cumulable), ou le raccourcit en cas
  -- de remboursement (null si la date retombe dans le passé).
  if v_secs is not null and v_secs <> 0 then
    update public.profiles p
       set energy_until = case
             when v_secs > 0 then greatest(now(), coalesce(p.energy_until, now())) + make_interval(secs => v_secs)
             when p.energy_until is null then null
             when p.energy_until + make_interval(secs => v_secs) <= now() then null
             else p.energy_until + make_interval(secs => v_secs) end
     where p.id = p_uid returning p.energy_until into new_until;
    applied := applied || jsonb_build_object('energy_until', new_until);
  end if;

  -- Gemmes : crédit à l'achat (qui rembourse d'abord une éventuelle dette), retrait au remboursement.
  -- 0009 : si les gemmes ont déjà été dépensées, le manque devient une dette (boutique bloquée) au lieu
  -- de disparaître (acheter, dépenser, se faire rembourser ne donne plus rien gratuitement).
  if v_gems is not null and v_gems <> 0 then
    update public.user_stats s
       set gems = case when v_gems > 0 then s.gems + v_gems - least(s.gem_debt, v_gems)
                       else greatest(0, s.gems + v_gems) end,
           gem_debt = case when v_gems > 0 then s.gem_debt - least(s.gem_debt, v_gems)
                           else s.gem_debt + greatest(0, -(s.gems + v_gems)) end
     where s.user_id = p_uid returning s.gems into new_gems;
    applied := applied || jsonb_build_object('gems_total', new_gems);
  end if;

  return applied;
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
-- 6. Achats sandbox
-- -----------------------------------------------------------------------------
-- Pendant les tests (TestFlight, vérification Apple) : purchases.accept_sandbox = 1.
-- Après le lancement : le passer à 0 et ajouter les comptes de test et le compte de démo Apple
-- dans sandbox_testers (Table Editor).
create table if not exists public.sandbox_testers (
  user_id uuid primary key references auth.users (id) on delete cascade,
  note    text
);
alter table public.sandbox_testers enable row level security;
revoke all on public.sandbox_testers from anon, authenticated;

insert into public.game_config (key, value, description)
values ('purchases.accept_sandbox', 1, 'Achats sandbox appliqués à tous (1) ou aux seuls sandbox_testers (0)')
on conflict (key) do nothing;

create or replace function public.sandbox_allowed(p_uid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.cfg_opt('purchases.accept_sandbox'), 1) = 1
      or exists (select 1 from public.sandbox_testers t where t.user_id = p_uid);
$$;
revoke all on function public.sandbox_allowed(uuid) from public, anon, authenticated;

create or replace function public.rc_deliver(p_ledger_id bigint, p_uid uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  r        public.purchases_ledger%rowtype;
  p        public.purchases_ledger%rowtype;
  applied  jsonb;
  target   uuid := p_uid;
begin
  select * into r from public.purchases_ledger l where l.id = p_ledger_id for update;
  if not found or r.applied_at is not null then
    return null;
  end if;

  -- 0009 : achats sandbox (TestFlight, gratuits) sans effet sur la base de production, sauf testeurs
  -- autorisés (purchases.accept_sandbox = 1 ou table sandbox_testers).
  if r.environment = 'SANDBOX' and not public.sandbox_allowed(p_uid) then
    update public.purchases_ledger l
       set user_id = p_uid, applied_at = now(), effect = l.effect || '{"note": "sandbox_sans_effet"}'::jsonb
     where l.id = r.id;
    return '{}'::jsonb;
  end if;

  -- Remboursement d'un achat encore en attente (jamais livré) : on annule les deux, sans effet.
  if r.event_type = 'CANCELLATION' and r.transaction_id like 'CANCELLATION:%' then
    select * into p from public.purchases_ledger l
     where l.transaction_id = substr(r.transaction_id, length('CANCELLATION:') + 1)
       for update;
    if found and p.applied_at is null then
      update public.purchases_ledger l
         set user_id = coalesce(l.user_id, p_uid), applied_at = now(),
             effect = l.effect || '{"note": "rembourse_avant_livraison"}'::jsonb
       where l.id = p.id;
      update public.purchases_ledger l
         set user_id = p_uid, applied_at = now(),
             effect = l.effect || '{"note": "achat_jamais_livre"}'::jsonb
       where l.id = r.id;
      return '{}'::jsonb;
    end if;
    -- 0009 : le remboursement débite le compte qui a reçu l'achat, pas celui de l'événement
    -- (sinon : transférer le reçu à un compte jetable puis se faire rembourser).
    if found and p.user_id is not null then
      target := p.user_id;
    end if;
  end if;

  applied := public.rc_apply_effect(target, r.effect);
  update public.purchases_ledger l
     set user_id = p_uid, applied_at = now(), effect = l.effect || applied
   where l.id = r.id;
  return applied;
end;
$$;

-- -----------------------------------------------------------------------------
-- 7. Ligues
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
  -- 0009 : jour local de l'appareil accepté jusqu'au fuseau le plus avancé (DOM-TOM, Pacifique), mais
  -- jamais au-delà du jour courant quelque part sur Terre (pas de pré-remplissage de demain).
  if new.day < greatest(week, today - 1) or new.day > (now() at time zone 'Pacific/Kiritimati')::date then
    return null;
  end if;
  counted := least(new.xp, public.cfg('league.daily_xp_cap'));

  insert into public.league_xp_days as d (user_id, day, xp)
  values (new.user_id, new.day, counted)
  on conflict (user_id, day) do update set xp = greatest(d.xp, excluded.xp);

  if counted > 0 then
    perform public.league_maybe_rollover();
    -- 0009 : pendant une clôture en cours (verrou pris par un autre appel), pas de placement avec
    -- l'ancien palier : le joueur sera placé par la clôture ou à son prochain XP.
    if not exists (select 1 from public.league_groups gr where gr.week_start < week and gr.processed_at is null) then
      perform public.league_join(new.user_id, week);
    end if;
  end if;
  return null;
end;
$$;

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
  values (g, p_user, p_week, t)
  on conflict (user_id, week_start) do nothing;
  -- Déjà placé par un appel concurrent : son groupe réel.
  select m.group_id into g from public.league_members m where m.user_id = p_user and m.week_start = p_week;
  return g;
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
           -- 0009 : un joueur masqué (bloqué) n'est pas identifiable.
           'user_id', case when st.user_id <> me and public.is_blocked_between(me, st.user_id) then null else st.user_id end,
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
-- 8. Purge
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
                  coalesce((select max(d.day)::timestamptz from public.daily_xp d where d.user_id = u.id), u.created_at),
                  coalesce((select max(l.created_at) from public.purchases_ledger l where l.user_id = u.id), u.created_at))
         < now() - interval '3 years';
  get diagnostics inactive = row_count;
  -- Signalements de plus d'un an (politique de confidentialité).
  delete from public.reports r where r.created_at < now() - interval '1 year';
  return jsonb_build_object('non_confirmes', unconfirmed, 'inactifs', inactive);
end;
$$;
