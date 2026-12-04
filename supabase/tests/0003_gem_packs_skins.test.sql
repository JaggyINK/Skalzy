-- =============================================================================
-- Tests de 0003_gem_packs_skins.sql — blocs DO + ASSERT (pas de pgTAP).
--
-- Transaction annulée à la fin (ROLLBACK) : aucune donnée ne reste. Le script
-- s'arrête à la première assertion fausse. Succès = « TOUS LES TESTS 0003 SONT PASSÉS ».
--
-- En local (Docker) : _auth_stub.sql, 0001, 0002, 0003, puis ce fichier (voir docs/supabase-setup.md).
-- Sur Supabase : coller ce fichier dans le SQL Editor et cliquer sur Run.
-- =============================================================================

begin;

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000003a1', 'gina3@test.skalzy', '{"pseudo": "Zz Gina"}');

-- ---------------------------------------------------------------------------
-- T1. Barème : les 16 tenues ont un prix
-- ---------------------------------------------------------------------------
do $$
declare
  id text;
begin
  foreach id in array array['glasses', 'cap', 'scarf', 'crown', 'courier', 'suit', 'headset', 'hardhat',
                            'santa', 'summer', 'witch', 'party', 'hero', 'diamond-crown', 'astronaut', 'boss']
  loop
    assert public.cfg_opt('price.outfit.' || id) is not null, format('T1 : prix manquant pour %s', id);
  end loop;
  assert public.cfg('price.outfit.courier') = 900 and public.cfg('price.outfit.diamond-crown') = 4000,
    'T1 : barème Métiers / Prestige';
  raise notice 'T1 OK : 16 tenues dans game_config';
end;
$$;

-- ---------------------------------------------------------------------------
-- T2. Packs de gemmes via apply_revenuecat_event (clé service_role)
-- ---------------------------------------------------------------------------
set local role service_role;
do $$
declare
  r    jsonb;
  gina uuid := '00000000-0000-0000-0000-0000000003a1';
begin
  assert (select gems from public.user_stats where user_id = gina) = 0, 'T2 : 0 gemme au départ';

  r := public.apply_revenuecat_event('g-tx-1', gina::text, 'app.skalzy.ios.gems500', 'NON_RENEWING_PURCHASE',
                                     'SANDBOX', now(), '{"gems": 500}', '{"id": "evt-g1"}');
  assert r ->> 'status' = 'ok' and (r ->> 'gems_total')::int = 500, format('T2 : +500 gemmes : %s', r);

  r := public.apply_revenuecat_event('g-tx-1', gina::text, 'app.skalzy.ios.gems500', 'NON_RENEWING_PURCHASE',
                                     'SANDBOX', now(), '{"gems": 500}', '{"id": "evt-g1-rejoue"}');
  assert r ->> 'status' = 'deja_traite', 'T2 : webhook rejoué (même transaction_id) sans effet';
  assert (select gems from public.user_stats where user_id = gina) = 500, 'T2 : crédité une seule fois';

  r := public.apply_revenuecat_event('g-tx-2', gina::text, 'app.skalzy.ios.gems1500', 'INITIAL_PURCHASE',
                                     'PRODUCTION', now(), '{"gems": 1500}', null);
  r := public.apply_revenuecat_event('g-tx-3', gina::text, 'app.skalzy.ios.gems4000', 'NON_RENEWING_PURCHASE',
                                     'PRODUCTION', now(), '{"gems": 4000}', null);
  assert (r ->> 'gems_total')::int = 6000, format('T2 : 500 + 1 500 + 4 000 = 6 000 : %s', r);
  assert (select effect ->> 'gems_total' from public.purchases_ledger where transaction_id = 'g-tx-3') = '6000',
    'T2 : effet appliqué noté au registre';
  assert (select applied_at from public.purchases_ledger where transaction_id = 'g-tx-3') is not null,
    'T2 : applied_at rempli';

  -- Remboursement : gemmes retirées, rejeu sans effet.
  r := public.apply_revenuecat_event('CANCELLATION:g-tx-2', gina::text, 'app.skalzy.ios.gems1500', 'CANCELLATION',
                                     'PRODUCTION', now(), '{"gems": -1500, "cancel_reason": "CUSTOMER_SUPPORT"}', null);
  assert (r ->> 'gems_total')::int = 4500, format('T2 : remboursement −1 500 : %s', r);
  r := public.apply_revenuecat_event('CANCELLATION:g-tx-2', gina::text, 'app.skalzy.ios.gems1500', 'CANCELLATION',
                                     'PRODUCTION', now(), '{"gems": -1500}', null);
  assert r ->> 'status' = 'deja_traite' and (select gems from public.user_stats where user_id = gina) = 4500,
    'T2 : remboursement rejoué sans effet';

  -- Les gemmes achetées ne touchent ni aux vies ni aux vies illimitées.
  assert (select extra_lives from public.user_stats where user_id = gina) = 0, 'T2 : vies inchangées';
  assert (select energy_until from public.profiles where id = gina) is null, 'T2 : vies illimitées inchangées';
  raise notice 'T2 OK : packs de gemmes crédités, idempotents, remboursables';
end;
$$;
reset role;

-- ---------------------------------------------------------------------------
-- T3. Le client ne peut toujours pas se créditer de gemmes ni appeler la RPC d'achat
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000003a1", "role": "authenticated"}', true);
set local role authenticated;
do $$
begin
  begin
    perform public.apply_revenuecat_event('x', auth.uid()::text, 'app.skalzy.ios.gems4000',
                                          'NON_RENEWING_PURCHASE', 'SANDBOX', now(), '{"gems": 4000}', null);
    assert false, 'T3 : apply_revenuecat_event interdite au client';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.user_stats set gems = 99999 where user_id = auth.uid();
    assert false, 'T3 : gems ne doit pas être modifiable par le client';
  exception when insufficient_privilege then null;
  end;
  raise notice 'T3 OK : crédit de gemmes réservé au serveur';
end;
$$;

-- ---------------------------------------------------------------------------
-- T4. spend_gems : nouvelles tenues achetables avec les gemmes achetées
-- ---------------------------------------------------------------------------
do $$
declare
  r jsonb;
begin
  r := public.spend_gems('outfit:diamond-crown');
  assert r ->> 'status' = 'ok' and (r ->> 'price')::int = 4000 and (r ->> 'gems')::int = 500
     and r ->> 'outfit' = 'diamond-crown', format('T4 : couronne de diamants : %s', r);
  r := public.spend_gems('outfit:diamond-crown');
  assert r ->> 'status' = 'deja_possede', 'T4 : déjà possédée';
  r := public.spend_gems('outfit:santa');
  assert r ->> 'status' = 'insuffisant' and (r ->> 'price')::int = 1400, format('T4 : pas assez : %s', r);
  r := public.spend_gems('outfit:licorne');
  assert r ->> 'status' = 'inconnu', 'T4 : tenue inconnue refusée';

  -- Porter une tenue achetée : permis ; une tenue non achetée : refusé.
  update public.user_stats set equipped_outfit = 'diamond-crown' where user_id = auth.uid();
  begin
    update public.user_stats set equipped_outfit = 'astronaut' where user_id = auth.uid();
    assert false, 'T4 : porter une tenue non achetée doit échouer';
  exception when insufficient_privilege then null;
  end;
  raise notice 'T4 OK : 12 nouvelles tenues achetables et portables';
end;
$$;
reset role;

-- ---------------------------------------------------------------------------
-- T5. Remboursement après dépense : le solde ne passe jamais sous 0
-- ---------------------------------------------------------------------------
set local role service_role;
do $$
declare
  r    jsonb;
  gina uuid := '00000000-0000-0000-0000-0000000003a1';
begin
  r := public.apply_revenuecat_event('CANCELLATION:g-tx-3', gina::text, 'app.skalzy.ios.gems4000', 'CANCELLATION',
                                     'PRODUCTION', now(), '{"gems": -4000}', null);
  assert r ->> 'status' = 'ok' and (r ->> 'gems_total')::int = 0, format('T5 : 500 − 4 000 => 0 : %s', r);
  assert exists (select 1 from public.user_outfits where user_id = gina and outfit_id = 'diamond-crown'),
    'T5 : la tenue déjà achetée reste acquise';
  raise notice 'T5 OK : remboursement plafonné à 0';
end;
$$;
reset role;

do $$ begin raise notice 'TOUS LES TESTS 0003 SONT PASSÉS'; end; $$;

rollback;
