-- =============================================================================
-- Tests de 0004_anonymous_purchases.sql — blocs DO + ASSERT (pas de pgTAP).
--
-- Transaction annulée à la fin (ROLLBACK) : aucune donnée ne reste. Le script
-- s'arrête à la première assertion fausse. Succès = « TOUS LES TESTS 0004 SONT PASSÉS ».
--
-- En local (Docker) : _auth_stub.sql, 0001 → 0004, puis ce fichier (voir docs/supabase-setup.md).
-- Sur Supabase : coller ce fichier dans le SQL Editor et cliquer sur Run.
-- =============================================================================

begin;

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000004a1', 'ines4@test.skalzy', '{"pseudo": "Zz Ines"}');

set local role service_role;

-- ---------------------------------------------------------------------------
-- T1. Achat d'un invité : gardé en attente, rien n'est crédité
-- ---------------------------------------------------------------------------
do $$
declare
  r    jsonb;
  ines uuid := '00000000-0000-0000-0000-0000000004a1';
  anon text := '$RCAnonymousID:t4-anon-1';
begin
  r := public.apply_revenuecat_event('a4-tx-1', anon, 'app.skalzy.ios.gems1500', 'NON_RENEWING_PURCHASE', 'PRODUCTION',
         now(), '{"gems": 1500}', jsonb_build_object('id', 'e1', 'app_user_id', anon, 'aliases', jsonb_build_array(anon)));
  assert r ->> 'status' = 'en_attente', format('T1 : achat invité en attente : %s', r);
  r := public.apply_revenuecat_event('a4-tx-2', anon, 'app.skalzy.ios.hearts5', 'NON_RENEWING_PURCHASE', 'PRODUCTION',
         now(), '{"extra_lives": 5}', jsonb_build_object('id', 'e2', 'app_user_id', anon));
  assert r ->> 'status' = 'en_attente', 'T1 : pack de vies en attente';
  assert (select gems from public.user_stats where user_id = ines) = 0, 'T1 : rien crédité';
  assert (select count(*) from public.purchases_ledger
           where rc_ids @> array[anon] and user_id is null and applied_at is null) = 2, 'T1 : 2 achats en attente';
  raise notice 'T1 OK : achats d''invité gardés au registre, en attente';
end;
$$;

-- ---------------------------------------------------------------------------
-- T2. TRANSFER invité -> compte : crédit unique
-- ---------------------------------------------------------------------------
do $$
declare
  r    jsonb;
  ines uuid := '00000000-0000-0000-0000-0000000004a1';
  anon text := '$RCAnonymousID:t4-anon-1';
  lives_before int := (select extra_lives from public.user_stats where user_id = ines);
begin
  r := public.apply_revenuecat_transfer('evt-tr-1', array[anon], array[ines::text], 'PRODUCTION', '{"type": "TRANSFER"}');
  assert r ->> 'status' = 'ok' and (r ->> 'livres')::int = 2, format('T2 : 2 achats livrés : %s', r);
  assert (r ->> 'gems_total')::int = 1500, format('T2 : +1 500 gemmes : %s', r);
  assert (select gems from public.user_stats where user_id = ines) = 1500, 'T2 : solde 1 500';
  assert (select extra_lives from public.user_stats where user_id = ines) = lives_before + 5, 'T2 : +5 vies';
  assert (select count(*) from public.purchases_ledger
           where rc_ids @> array[anon] and user_id = ines and applied_at is not null and event_type <> 'TRANSFER') = 2,
    'T2 : achats rattachés au compte et marqués livrés';
  assert (select user_id from public.revenuecat_aliases where rc_id = anon) = ines, 'T2 : lien anonyme -> compte appris';
  raise notice 'T2 OK : achat anonyme puis transfert = crédit unique';
end;
$$;

-- ---------------------------------------------------------------------------
-- T3. Double livraison du transfert : pas de double crédit
-- ---------------------------------------------------------------------------
do $$
declare
  r    jsonb;
  ines uuid := '00000000-0000-0000-0000-0000000004a1';
  anon text := '$RCAnonymousID:t4-anon-1';
begin
  r := public.apply_revenuecat_transfer('evt-tr-1', array[anon], array[ines::text], 'PRODUCTION', '{"type": "TRANSFER"}');
  assert r ->> 'status' = 'ok' and (r ->> 'livres')::int = 0, format('T3 : transfert rejoué sans effet : %s', r);
  r := public.apply_revenuecat_transfer('evt-tr-1-bis', array[anon], array[ines::text], 'PRODUCTION', null);
  assert (r ->> 'livres')::int = 0, 'T3 : nouveau transfert du même invité sans effet';
  r := public.apply_revenuecat_event('a4-tx-1', anon, 'app.skalzy.ios.gems1500', 'NON_RENEWING_PURCHASE', 'PRODUCTION',
         now(), '{"gems": 1500}', jsonb_build_object('app_user_id', anon, 'aliases', jsonb_build_array(anon, ines::text)));
  assert r ->> 'status' = 'deja_traite', 'T3 : webhook d''achat rejoué après livraison sans effet';
  assert (select gems from public.user_stats where user_id = ines) = 1500, 'T3 : toujours 1 500';
  assert (select count(*) from public.purchases_ledger where transaction_id = 'TRANSFER:evt-tr-1') = 1,
    'T3 : transfert inscrit une fois au registre';
  raise notice 'T3 OK : double livraison du transfert = pas de double crédit';
end;
$$;

-- ---------------------------------------------------------------------------
-- T4. Remboursement après transfert : retrait (même avec le seul id anonyme)
-- ---------------------------------------------------------------------------
do $$
declare
  r    jsonb;
  ines uuid := '00000000-0000-0000-0000-0000000004a1';
  anon text := '$RCAnonymousID:t4-anon-1';
begin
  r := public.apply_revenuecat_event('CANCELLATION:a4-tx-1', anon, 'app.skalzy.ios.gems1500', 'CANCELLATION', 'PRODUCTION',
         now(), '{"gems": -1500, "cancel_reason": "CUSTOMER_SUPPORT"}', jsonb_build_object('app_user_id', anon));
  assert r ->> 'status' = 'ok' and (r ->> 'gems_total')::int = 0, format('T4 : −1 500 via le lien appris : %s', r);
  r := public.apply_revenuecat_event('CANCELLATION:a4-tx-1', anon, 'app.skalzy.ios.gems1500', 'CANCELLATION', 'PRODUCTION',
         now(), '{"gems": -1500}', null);
  assert r ->> 'status' = 'deja_traite' and (select gems from public.user_stats where user_id = ines) = 0,
    'T4 : remboursement rejoué sans effet';
  raise notice 'T4 OK : remboursement après transfert = retrait';
end;
$$;

-- ---------------------------------------------------------------------------
-- T5. Connexion rapide, webhook en retard ; puis webhook parti avant la connexion et renvoyé après
-- ---------------------------------------------------------------------------
do $$
declare
  r    jsonb;
  ines uuid := '00000000-0000-0000-0000-0000000004a1';
  anon text := '$RCAnonymousID:t4-anon-2';
begin
  -- Les alias contiennent déjà l'id Supabase : l'Edge Function transmet l'UUID, livré tout de suite.
  r := public.apply_revenuecat_event('a4-tx-3', ines::text, 'app.skalzy.ios.gems500', 'NON_RENEWING_PURCHASE', 'SANDBOX',
         now(), '{"gems": 500}', jsonb_build_object('app_user_id', anon, 'aliases', jsonb_build_array(anon, ines::text)));
  assert r ->> 'status' = 'ok' and (r ->> 'gems_total')::int = 500, format('T5 : livré directement : %s', r);

  -- Webhook parti avant la connexion (en attente), renvoyé après (alias avec l'UUID) : livré une fois.
  r := public.apply_revenuecat_event('a4-tx-4', '$RCAnonymousID:t4-anon-3', 'app.skalzy.ios.gems500', 'NON_RENEWING_PURCHASE',
         'SANDBOX', now(), '{"gems": 500}', '{"app_user_id": "$RCAnonymousID:t4-anon-3"}');
  assert r ->> 'status' = 'en_attente', 'T5 : d''abord en attente';
  r := public.apply_revenuecat_event('a4-tx-4', ines::text, 'app.skalzy.ios.gems500', 'NON_RENEWING_PURCHASE', 'SANDBOX',
         now(), '{"gems": 500}', jsonb_build_object('app_user_id', '$RCAnonymousID:t4-anon-3',
                                                    'aliases', jsonb_build_array('$RCAnonymousID:t4-anon-3', ines::text)));
  assert r ->> 'status' = 'ok' and (r ->> 'gems_total')::int = 1000, format('T5 : livré au renvoi : %s', r);
  r := public.apply_revenuecat_event('a4-tx-4', ines::text, 'app.skalzy.ios.gems500', 'NON_RENEWING_PURCHASE', 'SANDBOX',
         now(), '{"gems": 500}', null);
  assert r ->> 'status' = 'deja_traite' and (select gems from public.user_stats where user_id = ines) = 1000,
    'T5 : troisième envoi sans effet';
  raise notice 'T5 OK : les deux ordres (connexion avant / après le webhook) livrent une seule fois';
end;
$$;

-- ---------------------------------------------------------------------------
-- T6. TRANSFER reçu AVANT le webhook d'achat : livré via le lien appris
-- ---------------------------------------------------------------------------
do $$
declare
  r    jsonb;
  ines uuid := '00000000-0000-0000-0000-0000000004a1';
  anon text := '$RCAnonymousID:t4-anon-4';
begin
  r := public.apply_revenuecat_transfer('evt-tr-4', array[anon], array[ines::text], 'SANDBOX', null);
  assert (r ->> 'livres')::int = 0, 'T6 : rien en attente au moment du transfert';
  r := public.apply_revenuecat_event('a4-tx-5', anon, 'app.skalzy.ios.unlimited24h', 'NON_RENEWING_PURCHASE', 'SANDBOX',
         now(), '{"energy_seconds": 86400}', jsonb_build_object('app_user_id', anon));
  assert r ->> 'status' = 'ok', format('T6 : livré au compte relié : %s', r);
  assert (select energy_until from public.profiles where id = ines) = now() + interval '24 hours', 'T6 : vies illimitées 24 h';
  raise notice 'T6 OK : transfert puis achat en retard = livré';
end;
$$;

-- ---------------------------------------------------------------------------
-- T7. Remboursé avant d'être livré : ni crédit ni retrait
-- ---------------------------------------------------------------------------
do $$
declare
  r    jsonb;
  ines uuid := '00000000-0000-0000-0000-0000000004a1';
  anon text := '$RCAnonymousID:t4-anon-5';
  gems_before int := (select gems from public.user_stats where user_id = ines);
begin
  r := public.apply_revenuecat_event('a4-tx-6', anon, 'app.skalzy.ios.gems4000', 'NON_RENEWING_PURCHASE', 'SANDBOX',
         now(), '{"gems": 4000}', jsonb_build_object('app_user_id', anon));
  r := public.apply_revenuecat_event('CANCELLATION:a4-tx-6', anon, 'app.skalzy.ios.gems4000', 'CANCELLATION', 'SANDBOX',
         now(), '{"gems": -4000}', jsonb_build_object('app_user_id', anon));
  assert r ->> 'status' = 'en_attente', 'T7 : remboursement d''un invité en attente aussi';
  r := public.apply_revenuecat_transfer('evt-tr-5', array[anon], array[ines::text], 'SANDBOX', null);
  assert (select gems from public.user_stats where user_id = ines) = gems_before,
    format('T7 : achat + remboursement = solde inchangé : %s', r);
  assert (select count(*) from public.purchases_ledger
           where transaction_id in ('a4-tx-6', 'CANCELLATION:a4-tx-6') and applied_at is not null and user_id = ines) = 2,
    'T7 : les deux lignes sont closes';

  -- Remboursement d'un achat en attente alors que le compte est déjà connu : achat annulé, rien retiré.
  r := public.apply_revenuecat_event('a4-tx-7', '$RCAnonymousID:t4-anon-6', 'app.skalzy.ios.gems1500',
         'NON_RENEWING_PURCHASE', 'SANDBOX', now(), '{"gems": 1500}', null);
  r := public.apply_revenuecat_event('CANCELLATION:a4-tx-7', ines::text, 'app.skalzy.ios.gems1500', 'CANCELLATION',
         'SANDBOX', now(), '{"gems": -1500}', null);
  assert r ->> 'status' = 'ok' and (select gems from public.user_stats where user_id = ines) = gems_before,
    format('T7 : remboursement avant livraison sans retrait : %s', r);
  r := public.apply_revenuecat_transfer('evt-tr-6', array['$RCAnonymousID:t4-anon-6'], array[ines::text], 'SANDBOX', null);
  assert (r ->> 'livres')::int = 0 and (select gems from public.user_stats where user_id = ines) = gems_before,
    'T7 : l''achat remboursé n''est plus livrable';
  raise notice 'T7 OK : remboursement avant livraison = rien';
end;
$$;

-- ---------------------------------------------------------------------------
-- T8. Événement ultérieur dont les alias relient l'invité au compte : livre l'attente
-- ---------------------------------------------------------------------------
do $$
declare
  r    jsonb;
  ines uuid := '00000000-0000-0000-0000-0000000004a1';
  anon text := '$RCAnonymousID:t4-anon-7';
  gems_before int := (select gems from public.user_stats where user_id = ines);
begin
  r := public.apply_revenuecat_event('a4-tx-8', anon, 'app.skalzy.ios.gems500', 'NON_RENEWING_PURCHASE', 'SANDBOX',
         now(), '{"gems": 500}', jsonb_build_object('app_user_id', anon));
  assert r ->> 'status' = 'en_attente', 'T8 : en attente';
  r := public.apply_revenuecat_event('a4-tx-9', ines::text, 'app.skalzy.ios.gems1500', 'NON_RENEWING_PURCHASE', 'SANDBOX',
         now(), '{"gems": 1500}', jsonb_build_object('app_user_id', ines::text, 'aliases', jsonb_build_array(anon, ines::text)));
  assert r ->> 'status' = 'ok' and (r ->> 'livres')::int = 1 and (r ->> 'gems_total')::int = gems_before + 2000,
    format('T8 : nouvel achat + achat en attente livrés : %s', r);
  raise notice 'T8 OK : alias d''un événement ultérieur = livraison de l''attente';
end;
$$;

-- ---------------------------------------------------------------------------
-- T9. Identifiant inconnu non anonyme : comportement 0002 inchangé ; un UUID n'est jamais rattaché
-- ---------------------------------------------------------------------------
do $$
declare
  r    jsonb;
  ines uuid := '00000000-0000-0000-0000-0000000004a1';
begin
  r := public.apply_revenuecat_event('a4-tx-10', 'autre-id', 'app.skalzy.ios.pro.monthly', 'INITIAL_PURCHASE', 'SANDBOX',
         now(), '{"pro": "revenuecat"}', null);
  assert r ->> 'status' = 'utilisateur_inconnu', format('T9 : %s', r);
  r := public.apply_revenuecat_transfer('evt-tr-7', array['11111111-2222-4333-8444-555555555555'], array[ines::text],
         'SANDBOX', null);
  assert not exists (select 1 from public.revenuecat_aliases where rc_id = '11111111-2222-4333-8444-555555555555'),
    'T9 : un UUID (compte) n''est jamais rattaché à un autre compte';
  r := public.apply_revenuecat_transfer('evt-tr-8', array['$RCAnonymousID:x'], array['$RCAnonymousID:y'], 'SANDBOX', null);
  assert r ->> 'status' = 'sans_compte', 'T9 : transfert sans compte Supabase sans effet';
  raise notice 'T9 OK : cas limites';
end;
$$;
reset role;

-- ---------------------------------------------------------------------------
-- T10. Le client ne peut ni transférer ni lire les liens
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000004a1", "role": "authenticated"}', true);
set local role authenticated;
do $$
begin
  begin
    perform public.apply_revenuecat_transfer('x', array['$RCAnonymousID:z'], array[auth.uid()::text], 'SANDBOX', null);
    assert false, 'T10 : apply_revenuecat_transfer interdite au client';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.rc_claim_pending(auth.uid(), array['$RCAnonymousID:z'], 'alias');
    assert false, 'T10 : rc_claim_pending interdite au client';
  exception when insufficient_privilege then null;
  end;
  begin
    perform 1 from public.revenuecat_aliases;
    assert false, 'T10 : revenuecat_aliases illisible pour le client';
  exception when insufficient_privilege then null;
  end;
  raise notice 'T10 OK : livraison réservée au serveur';
end;
$$;
reset role;

do $$ begin raise notice 'TOUS LES TESTS 0004 SONT PASSÉS'; end; $$;

rollback;
