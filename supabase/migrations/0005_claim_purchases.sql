-- =============================================================================
-- Skalzy — migration 0005 : l'app réclame les achats faits en invité (claim-purchases).
-- =============================================================================
-- Prérequis : 0001 → 0004 déjà installées. À exécuter tel quel dans le SQL Editor
-- (ou `supabase db push`). Rejouable : CREATE OR REPLACE, contrainte recréée. N'efface aucune donnée.
--
-- Le problème : un invité achète des gemmes ou des vies ; le webhook garde l'achat « en attente »
-- sous « $RCAnonymousID:… » (migration 0004). L'invité crée ensuite un compte NEUF : l'app appelle
-- Purchases.logIn(uuid) et RevenueCat relie les deux identifiants SANS envoyer de webhook
-- (pas de TRANSFER). L'achat restait donc en attente pour toujours.
--
-- La solution : juste après logIn, l'app appelle l'Edge Function claim-purchases avec son JWT.
-- La fonction lit l'UUID dans le JWT (jamais dans le corps), demande à l'API REST RevenueCat
-- (clé secrète, côté serveur) les achats de CE client, et transmet ici les transactions prouvées.
-- Cette fonction livre, une seule fois, les lignes en attente correspondantes.
--
-- Sécurité (le client ne peut jamais réclamer l'achat de quelqu'un d'autre) :
--   * seule la clé service_role (l'Edge Function) peut appeler claim_revenuecat_purchases ;
--   * une ligne n'est livrée que si sa transaction figure dans la liste renvoyée par RevenueCat
--     pour ce compte, si elle est en attente (user_id null, applied_at null), et si ses
--     identifiants RevenueCat ne contiennent aucun AUTRE compte Supabase (UUID) ;
--   * une transaction déjà livrée (applied_at) n'est jamais relivrée : même garantie que
--     rc_deliver / apply_revenuecat_transfer.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Les liens appris par réclamation sont notés « claim »
-- -----------------------------------------------------------------------------

alter table public.revenuecat_aliases drop constraint if exists revenuecat_aliases_source_check;
alter table public.revenuecat_aliases
  add constraint revenuecat_aliases_source_check check (source in ('transfer', 'alias', 'claim'));

-- -----------------------------------------------------------------------------
-- 2. claim_revenuecat_purchases
-- -----------------------------------------------------------------------------
-- p_uid             : compte Supabase (UUID lu dans le JWT par l'Edge Function) ;
-- p_transaction_ids : store_transaction_id renvoyés par RevenueCat pour ce compte
--                     (= clé transaction_id du registre) ;
-- p_rc_ids          : identifiants RevenueCat de ce client (original_app_user_id, alias),
--                     rattachés au compte (si au moins un achat est livré) pour les webhooks en retard.
-- Livre aussi un remboursement en attente de ces transactions (clé « CANCELLATION:<tx> »),
-- après l'achat, comme rc_claim_pending.
-- Réponse : {"delivered": n, …derniers totaux (gems_total, extra_lives_total, energy_until)}.

create or replace function public.claim_revenuecat_purchases(
  p_uid             uuid,
  p_transaction_ids text[],
  p_rc_ids          text[]
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  keys     text[];
  learned  text[] := '{}';
  r        record;
  applied  jsonb;
  totals   jsonb := '{}'::jsonb;
  n        int := 0;
begin
  if p_uid is null or not exists (select 1 from public.profiles p where p.id = p_uid) then
    return jsonb_build_object('delivered', 0);
  end if;

  select coalesce(array_agg(distinct k), '{}') into keys
    from (
      select t as k from unnest(coalesce(p_transaction_ids, '{}')) t where coalesce(t, '') <> ''
      union all
      select 'CANCELLATION:' || t from unnest(coalesce(p_transaction_ids, '{}')) t where coalesce(t, '') <> ''
    ) s;
  if cardinality(keys) = 0 then
    return jsonb_build_object('delivered', 0);
  end if;

  for r in
    select l.id, l.rc_ids from public.purchases_ledger l
     where l.transaction_id = any(keys)
       and l.user_id is null and l.applied_at is null
       -- Aucun autre compte Supabase parmi les identifiants de l'achat.
       and not exists (
         select 1 from unnest(l.rc_ids) x
          where x ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
            and x <> p_uid::text)
     order by (l.event_type = 'CANCELLATION'), l.id
       for update
  loop
    applied := public.rc_deliver(r.id, p_uid);
    if applied is not null then
      n := n + 1;
      totals := totals || applied;
      learned := learned || public.rc_linkable_ids(r.rc_ids);
    end if;
  end loop;

  -- Au moins un achat livré : ses identifiants anonymes (et ceux que RevenueCat donne pour ce compte)
  -- sont rattachés au compte ; un webhook qui arrive plus tard avec le seul id anonyme est alors livré
  -- directement (revenuecat_aliases, migration 0004). Un lien existant n'est jamais déplacé.
  if n = 0 then
    return jsonb_build_object('delivered', 0);
  end if;
  insert into public.revenuecat_aliases (rc_id, user_id, source, updated_at)
  select x, p_uid, 'claim', now() from unnest(public.rc_linkable_ids(coalesce(p_rc_ids, '{}') || learned)) x
  on conflict (rc_id) do nothing;

  return jsonb_build_object('delivered', n) || totals;
end;
$$;

-- -----------------------------------------------------------------------------
-- 3. Droits : Edge Function claim-purchases uniquement (clé service_role)
-- -----------------------------------------------------------------------------

revoke all on function public.claim_revenuecat_purchases(uuid, text[], text[]) from public, anon, authenticated;
grant execute on function public.claim_revenuecat_purchases(uuid, text[], text[]) to service_role;

comment on function public.claim_revenuecat_purchases(uuid, text[], text[]) is
  'Livre une seule fois les achats en attente dont RevenueCat confirme qu''ils appartiennent au compte. '
  'Appelée par l''Edge Function claim-purchases (service_role) ; jamais par l''app.';
