-- =============================================================================
-- Tests de 0005_claim_purchases.sql — blocs DO + ASSERT (pas de pgTAP).
--
-- Transaction annulée à la fin (ROLLBACK) : aucune donnée ne reste. Le script
-- s'arrête à la première assertion fausse. Succès = « TOUS LES TESTS 0005 SONT PASSÉS ».
--
-- En local (Docker) : _auth_stub.sql, 0001 → 0005, puis ce fichier (voir docs/supabase-setup.md).
-- Sur Supabase : coller ce fichier dans le SQL Editor et cliquer sur Run.
-- =============================================================================

begin;

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000005a1', 'lea5@test.skalzy', '{"pseudo": "Zz Lea"}'),
  ('00000000-0000-0000-0000-0000000005b2', 'marc5@test.skalzy', '{"pseudo": "Zz Marc"}');

set local role service_role;

-- ---------------------------------------------------------------------------
-- T1. Invité qui achète, puis compte neuf (logIn sans webhook) : réclamer = un seul crédit
-- ---------------------------------------------------------------------------
do $$
declare
  r    jsonb;
  lea  uuid := '00000000-0000-0000-0000-0000000005a1';
  anon text := '$RCAnonymousID:t5-anon-1';
  lives_before int := (select extra_lives from public.user_stats where user_id = lea);
begin
  r := public.apply_revenuecat_event('a5-tx-1', anon, 'app.skalzy.ios.gems1500', 'NON_RENEWING_PURCHASE', 'PRODUCTION',
         now(), '{"gems": 1500}', jsonb_build_object('app_user_id', anon));
  assert r ->> 'status' = 'en_attente', format('T1 : achat invité en attente : %s', r);
  r := public.apply_revenuecat_event('a5-tx-2', anon, 'app.skalzy.ios.hearts5', 'NON_RENEWING_PURCHASE', 'PRODUCTION',
         now(), '{"extra_lives": 5}', jsonb_build_object('app_user_id', anon));

  r := public.claim_revenuecat_purchases(lea, array['a5-tx-1', 'a5-tx-2'], array[anon]);
  assert (r ->> 'delivered')::int = 2 and (r ->> 'gems_total')::int = 1500, format('T1 : 2 achats livrés : %s', r);
  assert (select gems from public.user_stats where user_id = lea) = 1500, 'T1 : solde 1 500';
  assert (select extra_lives from public.user_stats where user_id = lea) = lives_before + 5, 'T1 : +5 vies';
  assert (select count(*) from public.purchases_ledger
           where transaction_id in ('a5-tx-1', 'a5-tx-2') and user_id = lea and applied_at is not null) = 2,
    'T1 : lignes rattachées au compte et marquées livrées';
  assert (select user_id from public.revenuecat_aliases where rc_id = anon and source = 'claim') = lea,
    'T1 : lien anonyme -> compte appris';
  raise notice 'T1 OK : réclamation après logIn = crédit';
end;
$$;

-- ---------------------------------------------------------------------------
-- T2. Réclamer deux fois = un seul crédit ; webhook rejoué ensuite = rien
-- ---------------------------------------------------------------------------
do $$
declare
  r    jsonb;
  lea  uuid := '00000000-0000-0000-0000-0000000005a1';
  anon text := '$RCAnonymousID:t5-anon-1';
begin
  r := public.claim_revenuecat_purchases(lea, array['a5-tx-1', 'a5-tx-2'], array[anon]);
  assert (r ->> 'delivered')::int = 0, format('T2 : deuxième réclamation sans effet : %s', r);
  r := public.apply_revenuecat_transfer('evt-t5-1', array[anon], array[lea::text], 'PRODUCTION', null);
  assert (r ->> 'livres')::int = 0, 'T2 : transfert ultérieur sans effet';
  r := public.apply_revenuecat_event('a5-tx-1', anon, 'app.skalzy.ios.gems1500', 'NON_RENEWING_PURCHASE', 'PRODUCTION',
         now(), '{"gems": 1500}', jsonb_build_object('app_user_id', anon));
  assert r ->> 'status' = 'deja_traite', 'T2 : webhook rejoué sans effet';
  assert (select gems from public.user_stats where user_id = lea) = 1500, 'T2 : toujours 1 500';
  raise notice 'T2 OK : réclamer deux fois = un seul crédit';
end;
$$;

-- ---------------------------------------------------------------------------
-- T3. Transaction d'un autre id anonyme non relié : rien (non prouvée, ou autre compte)
-- ---------------------------------------------------------------------------
do $$
declare
  r     jsonb;
  lea   uuid := '00000000-0000-0000-0000-0000000005a1';
  marc  uuid := '00000000-0000-0000-0000-0000000005b2';
  other text := '$RCAnonymousID:t5-anon-autre';
begin
  r := public.apply_revenuecat_event('a5-tx-3', other, 'app.skalzy.ios.gems4000', 'NON_RENEWING_PURCHASE', 'PRODUCTION',
         now(), '{"gems": 4000}', jsonb_build_object('app_user_id', other));
  assert r ->> 'status' = 'en_attente', 'T3 : achat de l''autre invité en attente';

  -- RevenueCat ne renvoie pas a5-tx-3 pour Léa : sa liste ne la contient pas.
  r := public.claim_revenuecat_purchases(lea, array['a5-tx-1', 'inconnue'], array['$RCAnonymousID:t5-anon-1']);
  assert (r ->> 'delivered')::int = 0, format('T3 : rien de livré : %s', r);
  assert (select applied_at is null and user_id is null from public.purchases_ledger where transaction_id = 'a5-tx-3'),
    'T3 : l''achat de l''autre invité reste en attente';

  -- Ligne dont les identifiants désignent un AUTRE compte (Marc) : jamais livrée à Léa.
  r := public.apply_revenuecat_event('a5-tx-4', other, 'app.skalzy.ios.gems500', 'NON_RENEWING_PURCHASE', 'PRODUCTION',
         now(), '{"gems": 500}', jsonb_build_object('app_user_id', other));
  -- Simule un achat dont les identifiants contiennent l'UUID de Marc (profil créé après coup).
  update public.purchases_ledger set rc_ids = array[other, marc::text], user_id = null
   where transaction_id = 'a5-tx-4' and applied_at is null;
  r := public.claim_revenuecat_purchases(lea, array['a5-tx-4'], array[other]);
  assert (r ->> 'delivered')::int = 0, format('T3 : achat d''un autre compte refusé : %s', r);
  assert (select gems from public.user_stats where user_id = lea) = 1500, 'T3 : Léa toujours à 1 500';
  assert not exists (select 1 from public.revenuecat_aliases where rc_id = other),
    'T3 : aucun lien appris pour l''autre invité';

  -- Compte inexistant : rien.
  r := public.claim_revenuecat_purchases('99999999-9999-4999-8999-999999999999', array['a5-tx-3'], array[other]);
  assert (r ->> 'delivered')::int = 0, 'T3 : compte inconnu sans effet';
  raise notice 'T3 OK : transaction d''un autre invité non relié = rien';
end;
$$;

-- ---------------------------------------------------------------------------
-- T4. Transaction déjà appliquée (livrée à un autre compte par le webhook) : rien
-- ---------------------------------------------------------------------------
do $$
declare
  r     jsonb;
  lea   uuid := '00000000-0000-0000-0000-0000000005a1';
  marc  uuid := '00000000-0000-0000-0000-0000000005b2';
  marc_before int;
begin
  r := public.apply_revenuecat_event('a5-tx-5', marc::text, 'app.skalzy.ios.gems500', 'NON_RENEWING_PURCHASE', 'PRODUCTION',
         now(), '{"gems": 500}', jsonb_build_object('app_user_id', marc::text));
  assert r ->> 'status' = 'ok', format('T4 : livré à Marc : %s', r);
  marc_before := (select gems from public.user_stats where user_id = marc);
  r := public.claim_revenuecat_purchases(lea, array['a5-tx-5'], null);
  assert (r ->> 'delivered')::int = 0, format('T4 : déjà appliquée = rien : %s', r);
  assert (select user_id from public.purchases_ledger where transaction_id = 'a5-tx-5') = marc, 'T4 : reste à Marc';
  assert (select gems from public.user_stats where user_id = marc) = marc_before, 'T4 : Marc inchangé';
  assert (select gems from public.user_stats where user_id = lea) = 1500, 'T4 : Léa inchangée';
  raise notice 'T4 OK : transaction déjà appliquée = rien';
end;
$$;

-- ---------------------------------------------------------------------------
-- T5. Achat puis remboursement encore en attente : réclamés ensemble = annulés, sans effet
-- ---------------------------------------------------------------------------
do $$
declare
  r    jsonb;
  lea  uuid := '00000000-0000-0000-0000-0000000005a1';
  anon text := '$RCAnonymousID:t5-anon-3';
begin
  r := public.apply_revenuecat_event('a5-tx-6', anon, 'app.skalzy.ios.gems4000', 'NON_RENEWING_PURCHASE', 'SANDBOX',
         now(), '{"gems": 4000}', jsonb_build_object('app_user_id', anon));
  r := public.apply_revenuecat_event('CANCELLATION:a5-tx-6', anon, 'app.skalzy.ios.gems4000', 'CANCELLATION', 'SANDBOX',
         now(), '{"gems": -4000}', jsonb_build_object('app_user_id', anon));
  r := public.claim_revenuecat_purchases(lea, array['a5-tx-6'], array[anon]);
  assert (select gems from public.user_stats where user_id = lea) = 1500, format('T5 : solde inchangé : %s', r);
  assert (select count(*) from public.purchases_ledger
           where transaction_id in ('a5-tx-6', 'CANCELLATION:a5-tx-6') and applied_at is not null) = 2,
    'T5 : les deux lignes sont closes';
  raise notice 'T5 OK : achat remboursé avant livraison = rien';
end;
$$;
reset role;

-- ---------------------------------------------------------------------------
-- T6. Le client ne peut pas appeler la RPC lui-même
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000005a1", "role": "authenticated"}', true);
set local role authenticated;
do $$
begin
  begin
    perform public.claim_revenuecat_purchases(auth.uid(), array['a5-tx-3'], null);
    assert false, 'T6 : claim_revenuecat_purchases interdite au client';
  exception when insufficient_privilege then null;
  end;
  raise notice 'T6 OK : réclamation réservée au serveur';
end;
$$;
reset role;

set local role anon;
do $$
begin
  begin
    perform public.claim_revenuecat_purchases('00000000-0000-0000-0000-0000000005a1', array['a5-tx-3'], null);
    assert false, 'T6 : claim_revenuecat_purchases interdite à anon';
  exception when insufficient_privilege then null;
  end;
end;
$$;
reset role;

do $$ begin raise notice 'TOUS LES TESTS 0005 SONT PASSÉS'; end; $$;

rollback;
