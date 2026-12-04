-- =============================================================================
-- Skalzy — migration 0004 : achats faits en invité, livrés au compte créé ensuite.
-- =============================================================================
-- Prérequis : 0001, 0002 et 0003 déjà installées. À exécuter tel quel dans le SQL Editor
-- (ou `supabase db push`). Rejouable : IF NOT EXISTS, CREATE OR REPLACE. N'efface aucune donnée.
-- ⚠️ Si tu relances un jour la 0002 ou la 0003, relance la 0004 juste après : elles remettraient
-- une ancienne version de apply_revenuecat_event, qui ne garde pas les achats en attente.
--
-- Le problème : un invité (sans compte) achète des gemmes, des vies ou des vies illimitées.
-- RevenueCat le connaît sous un identifiant « $RCAnonymousID:… », qui n'est pas un compte
-- Supabase : jusqu'ici le webhook gardait l'achat au registre sans jamais le livrer. Quand
-- l'invité crée ensuite un compte ou se connecte, l'app repart du solde serveur (anti-triche :
-- le solde local de l'invité n'est jamais importé). Il perdait donc des gemmes payées.
--
-- La solution, côté serveur (source de vérité) :
--   1. Achat d'un identifiant anonyme : gardé au registre « en attente » (user_id null,
--      applied_at null), avec tous les identifiants RevenueCat de l'événement (rc_ids).
--   2. Quand RevenueCat relie cet identifiant anonyme à un compte, les achats en attente sont
--      livrés une seule fois à ce compte :
--        * événement TRANSFER (transferred_from -> transferred_to), via apply_revenuecat_transfer ;
--        * ou tout événement ultérieur dont les alias contiennent l'id Supabase et l'id anonyme
--          (achat suivant, renvoi du webhook après la connexion…).
--      Le lien appris est gardé dans revenuecat_aliases : un webhook d'achat qui arrive APRÈS le
--      transfert, avec seulement l'id anonyme, est livré directement au bon compte.
--   3. Idempotence : une ligne du registre (clé = transaction) n'est livrée qu'une fois
--      (applied_at). Un transfert rejoué ne trouve plus rien en attente.
--   4. Remboursement : appliqué comme avant au compte (retrait, jamais sous 0). S'il arrive
--      alors que l'achat est encore en attente, l'achat est annulé sans rien livrer ni retirer.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Registre : identifiants RevenueCat de chaque événement
-- -----------------------------------------------------------------------------
-- rc_ids = app_user_id, original_app_user_id et aliases de l'événement. Sert à retrouver les
-- achats en attente d'un identifiant anonyme quand il est relié à un compte.

alter table public.purchases_ledger add column if not exists rc_ids text[] not null default '{}';

create index if not exists purchases_ledger_pending_idx on public.purchases_ledger using gin (rc_ids)
  where user_id is null and applied_at is null;

-- -----------------------------------------------------------------------------
-- 2. Liens identifiant RevenueCat -> compte Supabase
-- -----------------------------------------------------------------------------
-- Appris des événements TRANSFER et des alias. Uniquement des identifiants qui ne sont PAS des
-- UUID (anonymes ou autres) : un compte Supabase n'est jamais rattaché à un autre compte.
-- Écriture et lecture réservées au serveur (aucune politique RLS pour le client).

create table if not exists public.revenuecat_aliases (
  rc_id      text primary key,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  source     text not null check (source in ('transfer', 'alias')),
  updated_at timestamptz not null default now()
);

create index if not exists revenuecat_aliases_user_idx on public.revenuecat_aliases (user_id);

alter table public.revenuecat_aliases enable row level security;
revoke all on public.revenuecat_aliases from public, anon, authenticated;
grant all on public.revenuecat_aliases to service_role;

-- -----------------------------------------------------------------------------
-- 3. Fonctions internes (jamais appelables par l'app)
-- -----------------------------------------------------------------------------

-- Identifiants RevenueCat d'un événement d'achat (sans doublon ni vide).
create or replace function public.rc_ids_of(p_app_user_id text, p_raw jsonb)
returns text[]
language sql
immutable
set search_path = ''
as $$
  select coalesce(array_agg(distinct x order by x), '{}')
    from (
      select p_app_user_id as x
      union all select p_raw ->> 'app_user_id'
      union all select p_raw ->> 'original_app_user_id'
      union all select jsonb_array_elements_text(
                  case when jsonb_typeof(p_raw -> 'aliases') = 'array' then p_raw -> 'aliases' else '[]'::jsonb end)
    ) ids
   where coalesce(x, '') <> '';
$$;

-- Identifiants qui peuvent être rattachés à un compte : tout sauf les UUID (comptes Supabase).
create or replace function public.rc_linkable_ids(p_ids text[])
returns text[]
language sql
immutable
set search_path = ''
as $$
  select coalesce(array_agg(distinct x order by x), '{}')
    from unnest(coalesce(p_ids, '{}')) x
   where coalesce(x, '') <> ''
     and x !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
$$;

-- Effet d'un achat sur un compte (même règles qu'en 0002 / 0003) :
--   {"extra_lives": ±n} · {"energy_seconds": ±s} (vies illimitées) · {"gems": ±n}.
-- Renvoie les totaux après effet (extra_lives_total, energy_until, gems_total).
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

  -- Gemmes : crédit à l'achat, retrait au remboursement, solde jamais sous 0.
  if v_gems is not null and v_gems <> 0 then
    update public.user_stats s set gems = greatest(0, s.gems + v_gems)
     where s.user_id = p_uid returning s.gems into new_gems;
    applied := applied || jsonb_build_object('gems_total', new_gems);
  end if;

  return applied;
end;
$$;

-- Livre UNE ligne du registre à un compte. Ne fait rien si elle est déjà livrée (applied_at) :
-- c'est la garantie « une transaction = un seul crédit ». Renvoie null si rien n'a été fait.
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
begin
  select * into r from public.purchases_ledger l where l.id = p_ledger_id for update;
  if not found or r.applied_at is not null then
    return null;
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
  end if;

  applied := public.rc_apply_effect(p_uid, r.effect);
  update public.purchases_ledger l
     set user_id = p_uid, applied_at = now(), effect = l.effect || applied
   where l.id = r.id;
  return applied;
end;
$$;

-- Rattache des identifiants RevenueCat (non UUID) à un compte, puis livre leurs achats en attente,
-- dans l'ordre d'arrivée (achats avant remboursements). Renvoie {"livres": n} + les derniers totaux.
create or replace function public.rc_claim_pending(p_uid uuid, p_ids text[], p_source text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  ids      text[] := public.rc_linkable_ids(p_ids);
  row_id   bigint;
  applied  jsonb;
  totals   jsonb := '{}'::jsonb;
  n        int := 0;
begin
  if p_uid is null or cardinality(ids) = 0 then
    return jsonb_build_object('livres', 0);
  end if;

  insert into public.revenuecat_aliases (rc_id, user_id, source, updated_at)
  select x, p_uid, p_source, now() from unnest(ids) x
  on conflict (rc_id) do update
    set user_id = excluded.user_id, source = excluded.source, updated_at = excluded.updated_at;

  for row_id in
    select l.id from public.purchases_ledger l
     where l.user_id is null and l.applied_at is null and l.rc_ids && ids
     order by (l.event_type = 'CANCELLATION'), l.id
       for update
  loop
    applied := public.rc_deliver(row_id, p_uid);
    if applied is not null then
      n := n + 1;
      totals := totals || applied;
    end if;
  end loop;

  return jsonb_build_object('livres', n) || totals;
end;
$$;

-- -----------------------------------------------------------------------------
-- 4. apply_revenuecat_event : même signature, garde et livre les achats d'invités
-- -----------------------------------------------------------------------------
-- Compte trouvé : 1) par l'id Supabase (app_user_id ou un alias, choisi par l'Edge Function) ;
-- 2) sinon par un lien appris (revenuecat_aliases) pour l'un des identifiants de l'événement.
-- Réponses :
--   {"status": "ok", …totaux} : livré (et achats en attente des alias livrés au passage, « livres ») ;
--   {"status": "en_attente"} : identifiant anonyme sans compte connu, gardé au registre ;
--   {"status": "utilisateur_inconnu"} : autre identifiant sans compte, gardé au registre ;
--   {"status": "deja_traite"} : transaction déjà inscrite (webhook rejoué), rien de plus.
-- Un renvoi du webhook qui arrive après la connexion (alias contenant l'id Supabase) livre un
-- achat resté en attente.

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
  uid       uuid;
  lid       bigint;
  ids       text[] := public.rc_ids_of(p_app_user_id, p_raw);
  existing  public.purchases_ledger%rowtype;
  applied   jsonb;
  claimed   jsonb;
begin
  if coalesce(p_ledger_key, '') = '' or coalesce(p_product_id, '') = '' then
    raise exception 'ledger_key et product_id sont obligatoires';
  end if;
  if p_app_user_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    select p.id into uid from public.profiles p where p.id = p_app_user_id::uuid;
  end if;
  if uid is null then
    select a.user_id into uid from public.revenuecat_aliases a
     where a.rc_id = any(public.rc_linkable_ids(ids))
     order by a.updated_at desc
     limit 1;
  end if;

  -- Registre d'abord : la clé unique bloque tout double crédit.
  insert into public.purchases_ledger (user_id, product_id, transaction_id, event_type, environment,
                                       purchased_at, effect, raw_event, rc_ids)
  values (uid, p_product_id, p_ledger_key, p_event_type,
          case when upper(coalesce(p_environment, '')) = 'PRODUCTION' then 'PRODUCTION' else 'SANDBOX' end,
          coalesce(p_purchased_at, now()), coalesce(p_effect, '{}'::jsonb), p_raw, ids)
  on conflict (transaction_id) do nothing
  returning id into lid;

  if lid is null then
    -- Transaction déjà inscrite. Encore en attente ? On note les nouveaux identifiants, et on la
    -- livre si le compte est maintenant connu (webhook renvoyé après la connexion).
    select * into existing from public.purchases_ledger l where l.transaction_id = p_ledger_key for update;
    if existing.applied_at is null and existing.user_id is null then
      update public.purchases_ledger l
         set rc_ids = array(select distinct x from unnest(l.rc_ids || ids) x order by x)
       where l.id = existing.id;
      if uid is not null then
        applied := public.rc_deliver(existing.id, uid);
        claimed := public.rc_claim_pending(uid, ids, 'alias');
        return jsonb_build_object('status', 'ok', 'ledger_id', existing.id, 'livre_apres_coup', true)
               || coalesce(applied, '{}'::jsonb) || (claimed - 'livres');
      end if;
    end if;
    return jsonb_build_object('status', 'deja_traite');
  end if;

  if uid is null then
    return jsonb_build_object(
      'status', case when p_app_user_id like '$RCAnonymousID:%' then 'en_attente' else 'utilisateur_inconnu' end,
      'ledger_id', lid);
  end if;

  applied := coalesce(public.rc_deliver(lid, uid), '{}'::jsonb);
  -- Les alias de l'événement relient d'éventuels identifiants anonymes à ce compte :
  -- leurs achats en attente sont livrés maintenant (une seule fois).
  claimed := public.rc_claim_pending(uid, ids, 'alias');
  return jsonb_build_object('status', 'ok', 'ledger_id', lid) || applied
         || case when (claimed ->> 'livres')::int > 0 then claimed else '{}'::jsonb end;
end;
$$;

-- -----------------------------------------------------------------------------
-- 5. apply_revenuecat_transfer : événement TRANSFER de RevenueCat
-- -----------------------------------------------------------------------------
-- RevenueCat transfère les achats de transferred_from vers transferred_to (par exemple quand
-- l'invité se connecte à un compte qui existait déjà). Le compte cible est le premier UUID de
-- transferred_to qui a un profil. Les achats en attente des identifiants anonymes sont livrés
-- une seule fois ; un achat déjà livré à un autre compte n'est jamais déplacé.
-- Le transfert est inscrit au registre (clé « TRANSFER:<id de l'événement> ») pour l'audit.
-- Réponses : {"status": "ok", "livres": n, …totaux} · {"status": "sans_compte"} (aucun compte
-- Supabase dans transferred_to : rien à faire).

create or replace function public.apply_revenuecat_transfer(
  p_event_key    text,
  p_from         text[],
  p_to           text[],
  p_environment  text,
  p_raw          jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid      uuid;
  claimed  jsonb;
begin
  if coalesce(p_event_key, '') = '' then
    raise exception 'event_key est obligatoire';
  end if;

  select p.id into uid
    from unnest(coalesce(p_to, '{}')) with ordinality t(x, pos)
    join public.profiles p
      on t.x ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' and p.id = t.x::uuid
   order by t.pos
   limit 1;
  if uid is null then
    return jsonb_build_object('status', 'sans_compte');
  end if;

  -- Les autres identifiants du compte cible (transferred_to) lui appartiennent aussi.
  claimed := public.rc_claim_pending(uid, coalesce(p_from, '{}') || coalesce(p_to, '{}'), 'transfer');

  insert into public.purchases_ledger (user_id, product_id, transaction_id, event_type, environment,
                                       purchased_at, effect, raw_event, rc_ids, applied_at)
  values (uid, 'revenuecat.transfer', 'TRANSFER:' || p_event_key, 'TRANSFER',
          case when upper(coalesce(p_environment, '')) = 'PRODUCTION' then 'PRODUCTION' else 'SANDBOX' end,
          now(), jsonb_build_object('from', to_jsonb(p_from), 'to', to_jsonb(p_to)) || claimed, p_raw,
          public.rc_linkable_ids(coalesce(p_from, '{}') || coalesce(p_to, '{}')), now())
  on conflict (transaction_id) do nothing;

  return jsonb_build_object('status', 'ok') || claimed;
end;
$$;

-- -----------------------------------------------------------------------------
-- 6. Droits : seule l'Edge Function revenuecat-webhook (clé service_role) peut livrer
-- -----------------------------------------------------------------------------

do $$
declare
  f text;
begin
  foreach f in array array[
    'public.rc_ids_of(text, jsonb)', 'public.rc_linkable_ids(text[])',
    'public.rc_apply_effect(uuid, jsonb)', 'public.rc_deliver(bigint, uuid)',
    'public.rc_claim_pending(uuid, text[], text)',
    'public.apply_revenuecat_event(text, text, text, text, text, timestamptz, jsonb, jsonb)',
    'public.apply_revenuecat_transfer(text, text[], text[], text, jsonb)']
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
  end loop;
end;
$$;

grant execute on function public.apply_revenuecat_event(text, text, text, text, text, timestamptz, jsonb, jsonb)
  to service_role;
grant execute on function public.apply_revenuecat_transfer(text, text[], text[], text, jsonb) to service_role;

comment on table public.revenuecat_aliases is
  'Identifiants RevenueCat anonymes rattachés à un compte (TRANSFER ou alias). Serveur uniquement.';
comment on column public.purchases_ledger.rc_ids is
  'Identifiants RevenueCat de l''événement (app_user_id, original_app_user_id, aliases). '
  'Achat en attente = user_id null et applied_at null ; livré quand un identifiant est relié à un compte.';
