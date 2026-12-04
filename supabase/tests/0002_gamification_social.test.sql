-- =============================================================================
-- Tests de 0002_gamification_social.sql — blocs DO + ASSERT (pas de pgTAP).
--
-- Transaction annulée à la fin (ROLLBACK) : aucune donnée ne reste. Le script
-- s'arrête à la première assertion fausse. Succès = « TOUS LES TESTS 0002 SONT PASSÉS ».
--
-- En local (Docker) : _auth_stub.sql, 0001, 0002, puis ce fichier (voir docs/supabase-setup.md).
-- Sur Supabase : coller ce fichier dans le SQL Editor et cliquer sur Run.
--
-- Comptes : Alice, Bob, Carol, Dan (…@test.skalzy) + 112 joueurs fictifs pour les ligues.
-- now() est figé pendant la transaction.
-- Sur un vrai projet, T5/T6 supposent qu'aucune ligue n'existe encore (groupes vides) :
-- à lancer avant l'ouverture des ligues, ou en local.
-- =============================================================================

begin;

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000002a1', 'alice2@test.skalzy', '{"pseudo": "Zz Alice"}'),
  ('00000000-0000-0000-0000-0000000002b2', 'bob2@test.skalzy',   '{"pseudo": "Zz Bobby"}'),
  ('00000000-0000-0000-0000-0000000002c3', 'carol2@test.skalzy', '{"pseudo": "Zz Carol"}'),
  ('00000000-0000-0000-0000-0000000002d4', 'dan2@test.skalzy',   '{"pseudo": "Zz Danou"}');

update public.profiles set referral_code = 'CARLZ7' where id = '00000000-0000-0000-0000-0000000002c3';

insert into public.lesson_completions (user_id, lesson_id, best_mistakes) values
  ('00000000-0000-0000-0000-0000000002a1', 'l1', 0),
  ('00000000-0000-0000-0000-0000000002a1', 'l2', 2);
insert into public.game_completions (user_id, game_id, best_score) values
  ('00000000-0000-0000-0000-0000000002a1', 'g1', 1);
insert into public.quiz_results (user_id, module_id, best_score) values
  ('00000000-0000-0000-0000-0000000002a1', 'm1', 0.9);

-- ---------------------------------------------------------------------------
-- T1. claim_gems : barème, idempotence, vérifications
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000002a1", "role": "authenticated"}', true);
set local role authenticated;

do $$
declare
  r jsonb;
  d text := public.paris_today()::text;
  old_day text := (public.paris_today() - 10)::text;
begin
  r := public.claim_gems('lesson', 'l1');
  assert r ->> 'status' = 'ok' and (r ->> 'amount')::int = 5 and (r ->> 'gems')::int = 5, format('T1 leçon : %s', r);
  r := public.claim_gems('lesson', 'l1');
  assert r ->> 'status' = 'deja_reclame' and (r ->> 'gems')::int = 5, format('T1 idempotence : %s', r);
  assert public.claim_gems('LESSON', ' l1 ') ->> 'status' = 'deja_reclame', 'T1 : source et ref normalisées';
  assert public.claim_gems('lesson', 'inconnue') ->> 'status' = 'non_merite', 'T1 : leçon non terminée';
  assert public.claim_gems('perfect_lesson', 'l1') ->> 'gems' = '10', 'T1 : bonus sans faute';
  assert public.claim_gems('perfect_lesson', 'l2') ->> 'status' = 'non_merite', 'T1 : l2 a des erreurs';
  assert public.claim_gems('lesson', 'l1@tentative-2') ->> 'gems' = '15', 'T1 : leçon rejouée (nouvelle tentative)';
  assert public.claim_gems('game', 'g1') ->> 'gems' = '20', 'T1 : mini-jeu';
  assert public.claim_gems('quiz_first', 'm1') ->> 'gems' = '40', 'T1 : quiz réussi 1re fois = 20';
  assert public.claim_gems('quiz_first', 'm1') ->> 'status' = 'deja_reclame', 'T1 : quiz une seule fois';
  assert public.claim_gems('quiz_first', 'm1@bis') ->> 'status' = 'ref_invalide', 'T1 : pas de tentative pour le quiz';
  assert public.claim_gems('quiz_first', 'm2') ->> 'status' = 'non_merite', 'T1 : quiz non réussi';

  -- Quêtes : 3 par date, montant du barème, puis coffre.
  assert public.claim_gems('chest', d) ->> 'status' = 'non_merite', 'T1 : coffre avant les 3 quêtes';
  assert public.claim_gems('quest', d || ':lessons-2') ->> 'gems' = '50', 'T1 : quête lessons-2 = 10';
  assert public.claim_gems('quest', d || ':lessons-2') ->> 'status' = 'deja_reclame', 'T1 : quête une fois';
  assert public.claim_gems('quest', d || ':inventee') ->> 'status' = 'ref_invalide', 'T1 : quête inconnue';
  assert public.claim_gems('quest', '2026-02-30:xp-30') ->> 'status' = 'ref_invalide', 'T1 : date impossible';
  assert public.claim_gems('quest', old_day || ':xp-30') ->> 'status' = 'hors_delai', 'T1 : quête trop ancienne';
  assert public.claim_gems('quest', d || ':xp-30') ->> 'gems' = '60', 'T1 : quête xp-30 = 10';
  assert public.claim_gems('quest', d || ':combo-10') ->> 'gems' = '80', 'T1 : quête combo-10 = 20';
  assert public.claim_gems('quest', d || ':review-1') ->> 'status' = 'plafond', 'T1 : 3 quêtes max par jour';
  assert public.claim_gems('chest', d) ->> 'gems' = '100', 'T1 : coffre = 20';
  assert public.claim_gems('chest', d) ->> 'status' = 'deja_reclame', 'T1 : coffre une fois';
  assert (select cardinality(rewarded) = 3 and chest_opened from public.daily_quests
           where user_id = auth.uid() and day = d::date), 'T1 : daily_quests mis à jour par le serveur';

  -- Trophées.
  assert public.claim_gems('trophy', 'streak:1') ->> 'gems' = '110', 'T1 : trophée palier 1 = 10';
  assert public.claim_gems('trophy', 'streak:2') ->> 'gems' = '135', 'T1 : trophée palier 2 = 25';
  assert public.claim_gems('trophy', 'xp:4') ->> 'status' = 'ref_invalide', 'T1 : le trophée xp a 3 paliers';
  assert public.claim_gems('trophy', 'inconnu:1') ->> 'status' = 'ref_invalide', 'T1 : trophée inconnu';
  assert (select tier from public.user_trophies where user_id = auth.uid() and trophy_id = 'streak') = 2,
    'T1 : user_trophies garde le palier le plus haut';

  assert public.claim_gems('triche', 'x') ->> 'status' = 'source_inconnue', 'T1 : source inconnue';
  assert public.claim_gems('lesson', '') ->> 'status' = 'ref_invalide', 'T1 : ref vide';
  assert (select gems from public.user_stats where user_id = auth.uid()) = 135, 'T1 : solde final 135';
  raise notice 'T1 OK : claim_gems crédite selon le barème, une seule fois par (source, ref)';
end;
$$;

-- Plafonds quotidiens : on les abaisse (en tant que serveur) pour les atteindre vite.
reset role;
update public.game_config set value = 3 where key = 'cap.daily.lesson';
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000002a1", "role": "authenticated"}', true);
set local role authenticated;
do $$
begin
  assert public.claim_gems('lesson', 'l2@a') ->> 'status' = 'ok', 'T1b : 3e leçon du jour acceptée';
  assert public.claim_gems('lesson', 'l2@b') ->> 'status' = 'plafond', 'T1b : 4e leçon refusée (plafond 3)';
  assert (select count(*) from public.gem_claims where user_id = auth.uid() and ref = 'l2@b') = 0,
    'T1b : rien n''est enregistré au-delà du plafond';
end;
$$;
reset role;
update public.game_config set value = 145 where key = 'cap.daily_gems';
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000002a1", "role": "authenticated"}', true);
set local role authenticated;
do $$
declare
  r jsonb;
begin
  -- 140 gagnées aujourd'hui, plafond total 145 : +5 passe, +5 de plus non.
  r := public.claim_gems('game', 'g1@2');
  assert r ->> 'status' = 'ok' and r ->> 'gems' = '145', format('T1b : jeu sous le plafond total : %s', r);
  r := public.claim_gems('game', 'g1@3');
  assert r ->> 'status' = 'plafond' and r ->> 'gems' = '145', format('T1b : plafond total atteint : %s', r);
  raise notice 'T1b OK : plafonds quotidiens par source et total';
end;
$$;
reset role;
update public.game_config set value = 40 where key = 'cap.daily.lesson';
update public.game_config set value = 800 where key = 'cap.daily_gems';

-- ---------------------------------------------------------------------------
-- T2. Le client ne peut jamais modifier ses gemmes ni les tables protégées
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000002a1", "role": "authenticated"}', true);
set local role authenticated;
do $$
begin
  begin
    update public.user_stats set gems = 99999 where user_id = auth.uid();
    assert false, 'T2 : gems ne doit pas être modifiable';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.gem_claims (user_id, source, ref, amount, claim_day)
    values (auth.uid(), 'lesson', 'x', 1000, current_date);
    assert false, 'T2 : gem_claims ne doit pas être inscriptible';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.game_config set value = 100000 where key = 'gems.lesson';
    assert false, 'T2 : le barème ne doit pas être modifiable';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.user_outfits (user_id, outfit_id) values (auth.uid(), 'crown');
    assert false, 'T2 : une tenue ne s''obtient pas sans payer';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.user_trophies (user_id, trophy_id, tier) values (auth.uid(), 'xp', 3);
    assert false, 'T2 : user_trophies réservé au serveur';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.daily_quests set rewarded = '{a,b,c}' where user_id = auth.uid();
    assert false, 'T2 : rewarded réservé au serveur';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.daily_quests (user_id, day, progress, chest_opened)
    values (auth.uid(), current_date + 1, '{}', true);
    assert false, 'T2 : chest_opened réservé au serveur';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.user_stats set streak_freezes = 2 where user_id = auth.uid();
    assert false, 'T2 : un gel ne s''ajoute pas sans payer';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.user_stats set equipped_outfit = 'crown' where user_id = auth.uid();
    assert false, 'T2 : on ne porte pas une tenue non achetée';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.league_xp_days (user_id, day, xp) values (auth.uid(), current_date, 5000);
    assert false, 'T2 : league_xp_days réservé au serveur';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.apply_revenuecat_event('x', auth.uid()::text, 'app.skalzy.ios.hearts15',
      'NON_RENEWING_PURCHASE', 'PRODUCTION', now(), '{"extra_lives": 15}', null);
    assert false, 'T2 : apply_revenuecat_event réservé au service_role';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.rollover_leagues();
    assert false, 'T2 : rollover_leagues réservé au serveur';
  exception when insufficient_privilege then null;
  end;

  -- La progression des quêtes reste libre, fusionnée par maximum.
  insert into public.daily_quests (user_id, day, progress) values (auth.uid(), current_date - 3, '{"xp-30": 20}');
  update public.daily_quests set progress = '{"xp-30": 5, "lessons-2": 1}' where user_id = auth.uid() and day = current_date - 3;
  assert (select progress from public.daily_quests where user_id = auth.uid() and day = current_date - 3)
         = '{"xp-30": 20, "lessons-2": 1}'::jsonb, 'T2 : progression des quêtes fusionnée par maximum';

  assert (select gems from public.user_stats where user_id = auth.uid()) = 145, 'T2 : solde inchangé';
end;
$$;
reset role;

-- Même si quelqu'un rouvre un jour le privilège sur la colonne, le trigger bloque.
grant update (gems) on public.user_stats to authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000002a1", "role": "authenticated"}', true);
set local role authenticated;
do $$
begin
  begin
    update public.user_stats set gems = 99999 where user_id = auth.uid();
    assert false, 'T2 : le trigger doit bloquer les gemmes même avec le privilège';
  exception when insufficient_privilege then null;
  end;
  raise notice 'T2 OK : gemmes, gels, tenues, trophées, quêtes et ligues protégés côté client';
end;
$$;
reset role;
revoke update (gems) on public.user_stats from authenticated;

-- ---------------------------------------------------------------------------
-- T3. spend_gems : prix serveur, 2 gels max, jamais sous 0
-- ---------------------------------------------------------------------------
update public.user_stats set gems = 1000, lives = 1 where user_id = '00000000-0000-0000-0000-0000000002a1';
update public.user_stats set gems = 400 where user_id = '00000000-0000-0000-0000-0000000002b2';
update public.profiles set energy_until = now() + interval '1 day' where id = '00000000-0000-0000-0000-0000000002b2';

select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000002a1", "role": "authenticated"}', true);
set local role authenticated;
do $$
declare
  r jsonb;
begin
  r := public.spend_gems('streak_freeze');
  assert r ->> 'status' = 'ok' and r ->> 'gems' = '800' and r ->> 'streak_freezes' = '1', format('T3 gel 1 : %s', r);
  r := public.spend_gems('streak_freeze');
  assert r ->> 'gems' = '600' and r ->> 'streak_freezes' = '2', format('T3 gel 2 : %s', r);
  r := public.spend_gems('streak_freeze');
  assert r ->> 'status' = 'max' and r ->> 'gems' = '600', format('T3 : 3e gel refusé : %s', r);
  r := public.spend_gems('outfit:crown');
  assert r ->> 'status' = 'insuffisant' and r ->> 'gems' = '600', format('T3 : couronne trop chère : %s', r);
  r := public.spend_gems('outfit:glasses');
  assert r ->> 'status' = 'ok' and r ->> 'gems' = '350' and r ->> 'outfit' = 'glasses', format('T3 lunettes : %s', r);
  assert public.spend_gems('outfit:glasses') ->> 'status' = 'deja_possede', 'T3 : tenue achetée une fois';
  r := public.spend_gems('hearts_refill');
  assert r ->> 'status' = 'ok' and r ->> 'gems' = '0' and r ->> 'lives' = '5', format('T3 recharge : %s', r);
  r := public.spend_gems('streak_repair');
  assert r ->> 'status' = 'insuffisant' and r ->> 'gems' = '0', format('T3 : jamais sous 0 : %s', r);
  assert public.spend_gems('outfit:chapeau') ->> 'status' = 'inconnu', 'T3 : tenue inconnue';
  assert public.spend_gems('diamants') ->> 'status' = 'inconnu', 'T3 : article inconnu';
  assert (select count(*) from public.gem_spends where user_id = auth.uid()) = 4, 'T3 : 4 achats enregistrés';

  -- Le client peut consommer un gel et porter une tenue achetée (ou aucune).
  update public.user_stats set streak_freezes = 1, equipped_outfit = null where user_id = auth.uid();
  update public.user_stats set equipped_outfit = 'glasses' where user_id = auth.uid();
  assert (select streak_freezes = 1 and equipped_outfit = 'glasses' and gems = 0
            from public.user_stats where user_id = auth.uid()), 'T3 : gel consommé, tenue portée';
end;
$$;
reset role;

select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000002b2", "role": "authenticated"}', true);
set local role authenticated;
do $$
begin
  assert public.spend_gems('hearts_refill') ->> 'status' = 'pro', 'T3 : recharge inutile avec vies illimitées actives';
  assert public.spend_gems('streak_repair') ->> 'gems' = '0', 'T3 : réparation 400';
  raise notice 'T3 OK : spend_gems (prix, 2 gels max, jamais sous 0, tenues, recharge)';
end;
$$;
reset role;

-- ---------------------------------------------------------------------------
-- T4. Amis : recherche, demandes, RLS, blocage
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000002a1", "role": "authenticated"}', true);
set local role authenticated;
do $$
declare
  r jsonb;
begin
  r := public.search_profiles('zz bob');
  assert jsonb_array_length(r) = 1 and r -> 0 ->> 'pseudo' = 'Zz Bobby', format('T4 recherche pseudo : %s', r);
  assert not (r -> 0 ? 'email') and not (r -> 0 ? 'referral_code'), 'T4 : ni email ni code dans un profil public';
  assert (r -> 0 ? 'streak') and (r -> 0 ? 'xp') and (r -> 0 ? 'theme') and (r -> 0 ? 'outfit'), 'T4 : champs publics';
  r := public.search_profiles('carlz7');
  assert jsonb_array_length(r) = 1 and r -> 0 ->> 'pseudo' = 'Zz Carol', format('T4 recherche par code ami : %s', r);
  assert jsonb_array_length(public.search_profiles('%')) = 0, 'T4 : requête trop courte';
  assert jsonb_array_length(public.search_profiles('_o%')) = 0, 'T4 : jokers LIKE échappés';
  assert jsonb_array_length(public.search_profiles('Zz Ali')) = 0, 'T4 : on ne se trouve pas soi-même';

  assert public.send_friend_request('00000000-0000-0000-0000-0000000002b2') ->> 'status' = 'envoyee', 'T4 : demande envoyée';
  assert public.send_friend_request('00000000-0000-0000-0000-0000000002b2') ->> 'status' = 'deja_demandee', 'T4 : pas de doublon';
  assert public.send_friend_request(auth.uid()) ->> 'status' = 'soi_meme', 'T4 : pas soi-même';
  assert public.send_friend_request('00000000-0000-0000-0000-00000000ffff') ->> 'status' = 'introuvable', 'T4 : inconnu';
  assert public.search_profiles('zz bob') -> 0 ->> 'friendship' = 'demande_envoyee', 'T4 : statut dans la recherche';
  begin
    insert into public.friendships (user_low, user_high, requester_id, status)
    values ('00000000-0000-0000-0000-0000000002a1', '00000000-0000-0000-0000-0000000002c3',
            '00000000-0000-0000-0000-0000000002a1', 'accepted');
    assert false, 'T4 : pas d''amitié forcée par INSERT direct';
  exception when insufficient_privilege then null;
  end;
end;
$$;
reset role;

select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000002b2", "role": "authenticated"}', true);
set local role authenticated;
do $$
declare
  r jsonb;
begin
  r := public.get_friend_requests();
  assert jsonb_array_length(r -> 'incoming') = 1 and r -> 'incoming' -> 0 ->> 'pseudo' = 'Zz Alice', format('T4 demandes reçues : %s', r);
  assert public.respond_friend_request('00000000-0000-0000-0000-0000000002c3', true) ->> 'status' = 'introuvable',
    'T4 : pas de demande de Carol';
  assert public.respond_friend_request('00000000-0000-0000-0000-0000000002a1', true) ->> 'status' = 'acceptee', 'T4 : acceptée';
  r := public.get_friends_feed();
  assert jsonb_array_length(r) = 2, format('T4 : fil = Bob + Alice : %s', r);
  assert exists (select 1 from jsonb_array_elements(r) e
                  where e ->> 'pseudo' = 'Zz Alice' and not (e ->> 'is_me')::boolean
                    and e ? 'weekly_xp' and e ? 'streak' and e ? 'last_active_at' and not e ? 'email'),
    'T4 : Alice dans le fil de Bob, sans email';
end;
$$;
reset role;

select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000002c3", "role": "authenticated"}', true);
set local role authenticated;
do $$
begin
  assert (select count(*) from public.friendships) = 0, 'T4 RLS : Carol ne voit pas l''amitié Alice/Bob';
  assert (select count(*) from public.gem_claims) = 0, 'T4 RLS : Carol ne voit pas les gemmes d''Alice';
  assert (select count(*) from public.profiles) = 1, 'T4 RLS : Carol ne lit que son profil';
  assert jsonb_array_length(public.get_friends_feed()) = 1, 'T4 : Carol n''a pas d''ami';
  begin
    perform 1 from public.league_members;
    assert false, 'T4 : league_members non lisible directement';
  exception when insufficient_privilege then null;
  end;
end;
$$;
reset role;

-- Dan bloque Alice.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000002d4", "role": "authenticated"}', true);
set local role authenticated;
do $$
begin
  assert public.block_user('00000000-0000-0000-0000-0000000002a1') ->> 'status' = 'ok', 'T4 : blocage';
  assert (select count(*) from public.user_blocks) = 1, 'T4 : Dan voit son blocage';
end;
$$;
reset role;

select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000002a1", "role": "authenticated"}', true);
set local role authenticated;
do $$
begin
  assert (select count(*) from public.user_blocks) = 0, 'T4 : Alice ne voit pas qu''elle est bloquée';
  assert public.send_friend_request('00000000-0000-0000-0000-0000000002d4') ->> 'status' = 'bloque', 'T4 : demande bloquée';
  assert jsonb_array_length(public.search_profiles('Zz Danou')) = 0, 'T4 : Dan invisible pour Alice';
  assert public.get_public_profile('00000000-0000-0000-0000-0000000002d4') is null, 'T4 : profil masqué';
  assert public.get_public_profile('00000000-0000-0000-0000-0000000002c3') ->> 'pseudo' = 'Zz Carol', 'T4 : profil public';
  assert public.remove_friend('00000000-0000-0000-0000-0000000002b2') ->> 'status' = 'ok', 'T4 : ami retiré';
  assert jsonb_array_length(public.get_friends_feed()) = 1, 'T4 : fil vide après retrait';
  raise notice 'T4 OK : amis (recherche, demandes, RLS, blocage, suppression)';
end;
$$;
reset role;

-- ---------------------------------------------------------------------------
-- T5. Ligues : XP de la semaine via daily_xp, get_my_league
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000002a1", "role": "authenticated"}', true);
set local role authenticated;
do $$
declare
  r jsonb;
begin
  insert into public.daily_xp (user_id, day, xp) values (auth.uid(), public.paris_today(), 50);
  r := public.get_my_league();
  assert r ->> 'status' = 'ok' and r ->> 'tier_name' = 'Bronze' and (r ->> 'my_rank')::int = 1
         and jsonb_array_length(r -> 'members') = 1 and (r -> 'members' -> 0 ->> 'xp')::int = 50,
    format('T5 : Alice rejoint un groupe Bronze au 1er XP : %s', r);
  assert (r ->> 'week_start')::date = public.league_week_start()
         and extract(isodow from (r ->> 'week_start')::date) = 1, 'T5 : la semaine commence le lundi';

  -- Triche : 99 999 XP comptent pour 1 000 ; un vieux jour ne compte pas.
  update public.daily_xp set xp = 99999 where user_id = auth.uid() and day = public.paris_today();
  insert into public.daily_xp (user_id, day, xp) values (auth.uid(), public.paris_today() - 30, 800);
  r := public.get_my_league();
  assert (r -> 'members' -> 0 ->> 'xp')::int = 1000, format('T5 : XP plafonnés par jour : %s', r);
  -- Une baisse côté client ne fait pas baisser l'XP de ligue.
  update public.daily_xp set xp = 10 where user_id = auth.uid() and day = public.paris_today();
  assert (public.get_my_league() -> 'members' -> 0 ->> 'xp')::int = 1000, 'T5 : jamais en baisse';
end;
$$;
reset role;

select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000002c3", "role": "authenticated"}', true);
set local role authenticated;
do $$
declare
  r jsonb := public.get_my_league();
begin
  assert r ->> 'status' = 'hors_ligue' and jsonb_array_length(r -> 'members') = 0, format('T5 : Carol hors ligue : %s', r);
  raise notice 'T5 OK : XP de ligue alimentés par daily_xp (semaine, plafond), get_my_league';
end;
$$;
reset role;

-- ---------------------------------------------------------------------------
-- T6. rollover_leagues : promotion, relégation, nouveaux groupes ≤ 30
-- ---------------------------------------------------------------------------
-- Semaine dernière : groupe A (Or, 30 joueurs), X et Y (Argent, 30 chacun),
-- B (Bronze, 10 joueurs dont 2 sans XP), C (Diamant, 12 joueurs). 112 joueurs.
insert into auth.users (id, email, raw_user_meta_data)
select ('10000000-0000-0000-0000-' || lpad(i::text, 12, '0'))::uuid, 'j' || i || '@test.skalzy',
       jsonb_build_object('pseudo', 'Joueur ' || i)
  from generate_series(1, 112) i;

do $$
declare
  w date := public.league_week_start() - 7;
  spec record;
  g bigint;
begin
  for spec in select * from (values ('A', 3, 1, 30), ('X', 2, 31, 30), ('Y', 2, 61, 30),
                                    ('B', 1, 91, 10), ('C', 7, 101, 12)) v(name, tier, first, size)
  loop
    insert into public.league_groups (week_start, tier) values (w, spec.tier) returning id into g;
    insert into public.user_leagues (user_id, tier)
    select ('10000000-0000-0000-0000-' || lpad(i::text, 12, '0'))::uuid, spec.tier
      from generate_series(spec.first, spec.first + spec.size - 1) i;
    insert into public.league_members (group_id, user_id, week_start, tier)
    select g, ('10000000-0000-0000-0000-' || lpad(i::text, 12, '0'))::uuid, w, spec.tier
      from generate_series(spec.first, spec.first + spec.size - 1) i;
    -- XP décroissants dans l'ordre des numéros ; les 2 derniers de B n'ont rien fait.
    insert into public.league_xp_days (user_id, day, xp)
    select ('10000000-0000-0000-0000-' || lpad(i::text, 12, '0'))::uuid, w + 2,
           (spec.first + spec.size - i) * 10
      from generate_series(spec.first, spec.first + spec.size - 1) i
     where not (spec.name = 'B' and i >= 99);
  end loop;
end;
$$;

do $$
declare
  r jsonb := public.rollover_leagues();
  cur date := public.league_week_start();
  w date := cur - 7;
  uid text;
  n int;
begin
  assert (r ->> 'groups_closed')::int = 5, format('T6 : 5 groupes clos : %s', r);

  -- Groupe A (Or) : 1-7 promus en Saphir, 26-30 relégués en Argent.
  assert (select count(*) from public.league_results lr
           where lr.week_start = w and lr.tier = 3 and lr.rank <= 7 and lr.new_tier = 4 and lr.outcome = 'promu') = 7,
    'T6 : top 7 de l''Or promu';
  assert (select count(*) from public.league_results lr
           where lr.week_start = w and lr.tier = 3 and lr.rank >= 26 and lr.new_tier = 2 and lr.outcome = 'relegue') = 5,
    'T6 : 5 derniers de l''Or relégués';
  assert (select count(*) from public.league_results lr
           where lr.week_start = w and lr.tier = 3 and lr.rank between 8 and 25 and lr.new_tier = 3) = 18,
    'T6 : milieu de groupe maintenu';
  uid := '10000000-0000-0000-0000-000000000001';
  assert (select tier from public.user_leagues where user_id = uid::uuid) = 4, 'T6 : le 1er de l''Or est en Saphir';
  uid := '10000000-0000-0000-0000-000000000030';
  assert (select tier from public.user_leagues where user_id = uid::uuid) = 2, 'T6 : le dernier de l''Or est en Argent';

  -- Bronze (10 joueurs) : top 7 promus, pas de relégation, joueurs sans XP non promus.
  assert (select count(*) from public.league_results lr where lr.week_start = w and lr.tier = 1 and lr.outcome = 'promu') = 7,
    'T6 : Bronze, 7 promus';
  assert (select count(*) from public.league_results lr where lr.week_start = w and lr.tier = 1 and lr.outcome = 'relegue') = 0,
    'T6 : pas de relégation sous le Bronze';
  -- Diamant (12) : pas de promotion, rangs 8-12 relégués en Émeraude.
  assert (select count(*) from public.league_results lr where lr.week_start = w and lr.tier = 7 and lr.outcome = 'promu') = 0,
    'T6 : pas de promotion au-dessus du Diamant';
  assert (select count(*) from public.league_results lr
           where lr.week_start = w and lr.tier = 7 and lr.outcome = 'relegue' and lr.rank >= 8 and lr.new_tier = 6) = 5,
    'T6 : 5 derniers du Diamant relégués';

  -- Nouveaux groupes de la semaine : joueurs actifs placés une fois, dans leur nouveau palier, ≤ 30.
  select count(*) into n from public.league_results lr where lr.week_start = w and lr.xp > 0;
  assert n = 110, format('T6 : 110 joueurs actifs, %s', n);
  assert (r ->> 'placed')::int = 110, format('T6 : 110 joueurs replacés : %s', r);
  assert (select count(*) from public.league_members m join public.league_results lr
            on lr.user_id = m.user_id and lr.week_start = w
           where m.week_start = cur and m.tier = lr.new_tier) = 110, 'T6 : chacun dans son nouveau palier';
  assert not exists (select 1 from public.league_members m where m.week_start = cur
                      group by m.group_id having count(*) > 30), 'T6 : aucun groupe de plus de 30';
  -- Argent : 36 maintenus + 5 relégués de l'Or + 7 promus du Bronze = 48 -> 2 groupes.
  assert (select count(*) from public.league_members m where m.week_start = cur and m.tier = 2) = 48,
    'T6 : 48 joueurs en Argent';
  assert (select count(distinct m.group_id) from public.league_members m where m.week_start = cur and m.tier = 2) = 2,
    'T6 : 2 groupes d''Argent';
  assert not exists (select 1 from public.league_members m
                      where m.user_id in ('10000000-0000-0000-0000-000000000099', '10000000-0000-0000-0000-000000000100')
                        and m.week_start = cur), 'T6 : joueurs inactifs non replacés';

  -- Rejouable : un 2e appel ne refait rien.
  r := public.rollover_leagues();
  assert (r ->> 'groups_closed')::int = 0 and (r ->> 'placed')::int = 0, format('T6 : 2e appel sans effet : %s', r);
end;
$$;

-- get_my_league pour un joueur promu : zones et résultat de la semaine passée.
select set_config('request.jwt.claims', '{"sub": "10000000-0000-0000-0000-000000000001", "role": "authenticated"}', true);
set local role authenticated;
do $$
declare
  r jsonb := public.get_my_league();
begin
  assert r ->> 'status' = 'ok' and r ->> 'tier_name' = 'Saphir', format('T6 : joueur 1 en Saphir : %s', r);
  assert r -> 'last_result' ->> 'outcome' = 'promu' and (r -> 'last_result' ->> 'rank')::int = 1,
    'T6 : résultat de la semaine passée';
  assert jsonb_array_length(r -> 'members') between 1 and 30, 'T6 : groupe ≤ 30';
  assert not exists (select 1 from jsonb_array_elements(r -> 'members') e where e ? 'email'), 'T6 : pas d''email';
  assert (select count(*) from jsonb_array_elements(r -> 'members') e where e ->> 'zone' = 'promotion')
         = least(7, jsonb_array_length(r -> 'members')), 'T6 : zone de promotion = 7 premiers';
end;
$$;
reset role;

-- Sans pg_cron : get_my_league clôt lui-même une semaine restée ouverte.
do $$
declare
  g bigint;
begin
  insert into public.league_groups (week_start, tier) values (public.league_week_start() - 14, 1) returning id into g;
  insert into public.league_members (group_id, user_id, week_start, tier)
  values (g, '00000000-0000-0000-0000-0000000002c3', public.league_week_start() - 14, 1);
  insert into public.league_xp_days (user_id, day, xp)
  values ('00000000-0000-0000-0000-0000000002c3', public.league_week_start() - 13, 40);
end;
$$;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000002c3", "role": "authenticated"}', true);
set local role authenticated;
do $$
declare
  r jsonb := public.get_my_league();
begin
  assert r ->> 'tier_name' = 'Argent' and r -> 'last_result' ->> 'outcome' = 'promu',
    format('T6 : clôture paresseuse sans pg_cron : %s', r);
  raise notice 'T6 OK : rollover_leagues (promotion, relégation, groupes ≤ 30, rejouable, sans pg_cron)';
end;
$$;
reset role;

-- ---------------------------------------------------------------------------
-- T7. apply_revenuecat_event (appelée par l'Edge Function avec la clé service_role)
-- ---------------------------------------------------------------------------
set local role service_role;
do $$
declare
  r jsonb;
  alice uuid := '00000000-0000-0000-0000-0000000002a1';
  before_lives int := (select extra_lives from public.user_stats where user_id = alice);
begin
  r := public.apply_revenuecat_event('tx-1', alice::text, 'app.skalzy.ios.hearts5', 'NON_RENEWING_PURCHASE',
                                     'SANDBOX', now(), '{"extra_lives": 5}', '{"id": "evt-1"}');
  assert r ->> 'status' = 'ok' and (r ->> 'extra_lives_total')::int = before_lives + 5, format('T7 : +5 vies : %s', r);
  r := public.apply_revenuecat_event('tx-1', alice::text, 'app.skalzy.ios.hearts5', 'NON_RENEWING_PURCHASE',
                                     'SANDBOX', now(), '{"extra_lives": 5}', '{"id": "evt-1"}');
  assert r ->> 'status' = 'deja_traite', 'T7 : rejeu du webhook sans effet';
  assert (select extra_lives from public.user_stats where user_id = alice) = before_lives + 5, 'T7 : crédité une fois';

  r := public.apply_revenuecat_event('tx-2', alice::text, 'app.skalzy.ios.unlimited24h', 'NON_RENEWING_PURCHASE',
                                     'PRODUCTION', now(), '{"energy_seconds": 86400}', null);
  assert (select energy_until from public.profiles where id = alice) = now() + interval '24 hours', 'T7 : vies illimitées 24 h';
  r := public.apply_revenuecat_event('tx-3', alice::text, 'app.skalzy.ios.unlimited7d', 'NON_RENEWING_PURCHASE',
                                     'PRODUCTION', now(), '{"energy_seconds": 604800}', null);
  assert (select energy_until from public.profiles where id = alice) = now() + interval '8 days', 'T7 : vies illimitées cumulées';

  r := public.apply_revenuecat_event('CANCELLATION:tx-1', alice::text, 'app.skalzy.ios.hearts5', 'CANCELLATION',
                                     'SANDBOX', now(), '{"extra_lives": -500}', null);
  assert (select extra_lives from public.user_stats where user_id = alice) = 0, 'T7 : remboursement, jamais sous 0';

  r := public.apply_revenuecat_event('tx-4', 'pro-sub', 'app.skalzy.ios.pro.monthly', 'INITIAL_PURCHASE',
                                     'PRODUCTION', now(), '{"pro": "revenuecat"}', null);
  assert r ->> 'status' = 'utilisateur_inconnu', 'T7 : utilisateur inconnu gardé au registre';
  r := public.apply_revenuecat_event('tx-5', alice::text, 'app.skalzy.ios.pro.yearly', 'INITIAL_PURCHASE',
                                     'PRODUCTION', now(), '{"pro": "revenuecat"}', null);
  assert r ->> 'status' = 'ok' and (select pro_until from public.profiles where id = alice) is null,
    'T7 : l''abonnement Pro ne touche pas pro_until';
  assert (select count(*) from public.purchases_ledger where transaction_id like 'tx-%' or transaction_id like 'CANCEL%') = 6,
    'T7 : 6 lignes au registre';
  raise notice 'T7 OK : achats RevenueCat idempotents, vies et vies illimitées appliquées';
end;
$$;
reset role;

-- ---------------------------------------------------------------------------
-- T8. Suppression du compte : tout part en cascade, le registre d'achats reste
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000002a1", "role": "authenticated"}', true);
set local role authenticated;
select public.delete_my_account();
reset role;
do $$
declare
  alice uuid := '00000000-0000-0000-0000-0000000002a1';
begin
  assert (select count(*) from public.gem_claims where user_id = alice)
       + (select count(*) from public.gem_spends where user_id = alice)
       + (select count(*) from public.user_outfits where user_id = alice)
       + (select count(*) from public.user_trophies where user_id = alice)
       + (select count(*) from public.daily_quests where user_id = alice)
       + (select count(*) from public.league_members where user_id = alice)
       + (select count(*) from public.league_xp_days where user_id = alice)
       + (select count(*) from public.user_blocks where blocked_id = alice) = 0, 'T8 : données d''Alice effacées';
  assert (select count(*) from public.purchases_ledger where transaction_id = 'tx-1' and user_id is null) = 1,
    'T8 : registre d''achats conservé, anonymisé';
  raise notice 'T8 OK : suppression du compte en cascade';
end;
$$;

do $$ begin raise notice 'TOUS LES TESTS 0002 SONT PASSÉS'; end; $$;

rollback;
