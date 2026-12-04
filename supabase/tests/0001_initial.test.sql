-- =============================================================================
-- Tests de 0001_initial.sql — blocs DO + ASSERT, sans dépendance (pas de pgTAP).
--
-- Tout se passe dans une transaction annulée à la fin (ROLLBACK) : aucune donnée
-- ne reste. Le script s'arrête à la première assertion fausse, avec son message.
-- Succès = la dernière ligne affiche « TOUS LES TESTS SONT PASSÉS ».
--
-- En local :  psql -v ON_ERROR_STOP=1 -f _auth_stub.sql -f ../migrations/0001_initial.sql -f 0001_initial.test.sql
-- Sur Supabase : coller ce fichier dans le SQL Editor et cliquer sur Run.
--
-- Comptes fictifs : Alice (parraine), Bob, Carol, Dan (déjà Pro), Eve (Pro expiré),
-- Fred (inscrit il y a 8 jours), Gina (inscrite il y a 6 jours).
-- Astuce : now() est figé pendant une transaction, d'où les égalités exactes de dates.
-- =============================================================================

begin;

-- ---------------------------------------------------------------------------
-- Préparation (en tant que postgres)
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'alice@test.skalzy', '{"pseudo": "Alice"}'),
  ('00000000-0000-0000-0000-0000000000b2', 'bob@test.skalzy',   '{}'),
  ('00000000-0000-0000-0000-0000000000c3', 'carol@test.skalzy', '{}'),
  ('00000000-0000-0000-0000-0000000000d4', 'dan@test.skalzy',   '{}'),
  ('00000000-0000-0000-0000-0000000000e5', 'eve@test.skalzy',   '{}'),
  ('00000000-0000-0000-0000-0000000000f6', 'fred@test.skalzy',  '{}'),
  ('00000000-0000-0000-0000-0000000000a7', 'gina@test.skalzy',  '{}');

do $$
declare
  p record;
  n int;
begin
  -- T1. Profil et statistiques créés automatiquement à l'inscription.
  select count(*) into n from public.profiles
   where id::text like '00000000-0000-0000-0000-0000000000%';
  assert n = 7, format('T1 : 7 profils attendus, %s trouvés', n);

  select count(*) into n from public.user_stats
   where user_id::text like '00000000-0000-0000-0000-0000000000%';
  assert n = 7, format('T1 : 7 lignes user_stats attendues, %s trouvées', n);

  select * into p from public.profiles where id = '00000000-0000-0000-0000-0000000000a1';
  assert p.pseudo = 'Alice', 'T1 : le pseudo doit venir des métadonnées d''inscription';
  assert p.referral_code ~ '^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$',
    format('T1 : code de parrainage mal formé : %s', p.referral_code);
  assert p.pro_until is null and p.energy_until is null, 'T1 : pas de Pro ni de vies illimitées au départ';

  select count(distinct referral_code) into n from public.profiles
   where id::text like '00000000-0000-0000-0000-0000000000%';
  assert n = 7, 'T1 : les codes de parrainage doivent être uniques';

  raise notice 'T1 OK : profils créés à l''inscription, codes valides et uniques';
end;
$$;

-- Codes connus pour la suite, et situations de départ (le serveur peut tout faire).
update public.profiles set referral_code = 'AAAAA2' where id = '00000000-0000-0000-0000-0000000000a1';
update public.profiles set referral_code = 'BBBBB3' where id = '00000000-0000-0000-0000-0000000000b2';
update public.profiles set referral_code = 'CCCCC4' where id = '00000000-0000-0000-0000-0000000000c3';
update public.profiles set pro_until = now() + interval '10 days' where id = '00000000-0000-0000-0000-0000000000d4';
update public.profiles set pro_until = now() - interval '5 days'  where id = '00000000-0000-0000-0000-0000000000e5';
update auth.users set created_at = now() - interval '8 days' where id = '00000000-0000-0000-0000-0000000000f6';
update auth.users set created_at = now() - interval '6 days' where id = '00000000-0000-0000-0000-0000000000a7';
update public.user_stats set extra_lives = 5 where user_id = '00000000-0000-0000-0000-0000000000a1';

-- ---------------------------------------------------------------------------
-- Alice écrit sa progression
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000000a1", "role": "authenticated"}', true);
set local role authenticated;

do $$
declare
  n int;
  s record;
begin
  insert into public.lesson_completions (user_id, lesson_id, best_mistakes)
  values (auth.uid(), '01-bienvenue-l1', 2);
  insert into public.module_starts (user_id, module_id) values (auth.uid(), '01-bienvenue');
  insert into public.quiz_results (user_id, module_id, best_score) values (auth.uid(), '01-bienvenue', 0.8);
  insert into public.game_completions (user_id, game_id, best_score) values (auth.uid(), '01-g1', 0.5);
  insert into public.daily_xp (user_id, day, xp) values (auth.uid(), current_date, 25);
  insert into public.missed_exercises (user_id, exercise_id) values (auth.uid(), '01-bienvenue-l1-e3');

  update public.user_stats
     set xp = 25, streak_count = 1, streak_last_day = current_date,
         lives = 4, lives_updated_at = now(), review_day = current_date, review_count = 1
   where user_id = auth.uid();
  get diagnostics n = row_count;
  assert n = 1, 'T2 : Alice doit pouvoir mettre à jour ses statistiques';

  update public.profiles set pseudo = 'Alice B.', theme = 'corail', daily_minutes = 15
   where id = auth.uid();
  get diagnostics n = row_count;
  assert n = 1, 'T2 : Alice doit pouvoir modifier pseudo, thème et objectif';

  -- Synchro hors ligne : un upsert moins bon ne doit pas écraser le meilleur résultat.
  insert into public.lesson_completions (user_id, lesson_id, completed_at, best_mistakes)
  values (auth.uid(), '01-bienvenue-l1', now() + interval '1 hour', 5)
  on conflict (user_id, lesson_id) do update
    set completed_at = excluded.completed_at, best_mistakes = excluded.best_mistakes;
  select * into s from public.lesson_completions where user_id = auth.uid() and lesson_id = '01-bienvenue-l1';
  assert s.best_mistakes = 2 and s.completed_at = now(),
    'T2 : la 1re date et le meilleur score de leçon doivent être conservés';

  insert into public.quiz_results (user_id, module_id, best_score) values (auth.uid(), '01-bienvenue', 0.7)
  on conflict (user_id, module_id) do update set best_score = excluded.best_score;
  assert (select best_score from public.quiz_results where user_id = auth.uid()) = 0.8,
    'T2 : le meilleur score de quiz doit être conservé';

  -- Consommer des vies achetées : autorisé. En ajouter : interdit.
  update public.user_stats set extra_lives = 4 where user_id = auth.uid();
  begin
    update public.user_stats set extra_lives = 40 where user_id = auth.uid();
    assert false, 'T3 : un client ne doit pas pouvoir s''ajouter des vies achetées';
  exception when insufficient_privilege then null;
  end;

  -- Champs sensibles du profil.
  begin
    update public.profiles set pro_until = now() + interval '1 year' where id = auth.uid();
    assert false, 'T3 : pro_until ne doit pas être modifiable par le client';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.profiles set energy_until = now() + interval '1 year' where id = auth.uid();
    assert false, 'T3 : energy_until ne doit pas être modifiable par le client';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.profiles set referral_code = 'ZZZZZ9' where id = auth.uid();
    assert false, 'T3 : referral_code ne doit pas être modifiable par le client';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.profiles set referred_by = '00000000-0000-0000-0000-0000000000c3' where id = auth.uid();
    assert false, 'T3 : referred_by ne doit pas être modifiable par le client';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.referrals (referrer_id, referee_id, code)
    values (auth.uid(), '00000000-0000-0000-0000-0000000000c3', 'AAAAA2');
    assert false, 'T3 : un client ne doit pas pouvoir créer un parrainage directement';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.purchases_ledger (user_id, product_id, transaction_id, purchased_at)
    values (auth.uid(), 'app.skalzy.ios.hearts15', 'fake-1', now());
    assert false, 'T3 : un client ne doit pas pouvoir écrire dans le registre d''achats';
  exception when insufficient_privilege then null;
  end;
  begin
    delete from public.profiles where id = auth.uid();
    assert false, 'T3 : la suppression du profil passe par delete_my_account()';
  exception when insufficient_privilege then null;
  end;

  raise notice 'T2 OK : Alice lit et écrit sa progression (meilleurs résultats conservés)';
  raise notice 'T3 OK : champs sensibles, parrainages et achats protégés contre le client';
end;
$$;

reset role;

-- ---------------------------------------------------------------------------
-- RLS : Bob ne voit ni ne modifie rien d'Alice
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000000b2", "role": "authenticated"}', true);
set local role authenticated;

do $$
declare
  alice constant uuid := '00000000-0000-0000-0000-0000000000a1';
  n int;
begin
  select count(*) into n from public.profiles;
  assert n = 1, format('T4 : Bob doit voir 1 seul profil (le sien), il en voit %s', n);
  select count(*) into n from public.profiles where id = alice;
  assert n = 0, 'T4 : Bob ne doit pas voir le profil d''Alice';
  select count(*) into n from public.user_stats where user_id = alice;
  assert n = 0, 'T4 : Bob ne doit pas voir les statistiques d''Alice';

  select (select count(*) from public.lesson_completions)
       + (select count(*) from public.module_starts)
       + (select count(*) from public.quiz_results)
       + (select count(*) from public.game_completions)
       + (select count(*) from public.daily_xp)
       + (select count(*) from public.missed_exercises)
    into n;
  assert n = 0, format('T4 : Bob ne doit voir aucune progression d''Alice (%s lignes visibles)', n);

  update public.profiles set pseudo = 'piraté' where id = alice;
  get diagnostics n = row_count;
  assert n = 0, 'T4 : Bob ne doit pas pouvoir modifier le profil d''Alice';

  update public.user_stats set xp = 0 where user_id = alice;
  get diagnostics n = row_count;
  assert n = 0, 'T4 : Bob ne doit pas pouvoir modifier les statistiques d''Alice';

  delete from public.lesson_completions where user_id = alice;
  get diagnostics n = row_count;
  assert n = 0, 'T4 : Bob ne doit pas pouvoir effacer la progression d''Alice';

  begin
    insert into public.lesson_completions (user_id, lesson_id) values (alice, 'triche');
    assert false, 'T4 : Bob ne doit pas pouvoir écrire au nom d''Alice';
  exception when insufficient_privilege then null;  -- violation de la politique RLS
  end;

  raise notice 'T4 OK : RLS, Bob ne lit ni ne modifie les données d''Alice';
end;
$$;

reset role;

-- Anonyme (non connecté) : aucun accès.
select set_config('request.jwt.claims', '{"role": "anon"}', true);
set local role anon;

do $$
begin
  begin
    perform 1 from public.profiles;
    assert false, 'T5 : un visiteur anonyme ne doit pas lire les profils';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.redeem_referral('AAAAA2');
    assert false, 'T5 : un visiteur anonyme ne doit pas appeler redeem_referral';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.delete_my_account();
    assert false, 'T5 : un visiteur anonyme ne doit pas appeler delete_my_account';
  exception when insufficient_privilege then null;
  end;
  raise notice 'T5 OK : aucun accès anonyme';
end;
$$;

reset role;

-- ---------------------------------------------------------------------------
-- redeem_referral : Bob (aucun Pro) utilise les codes
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000000b2", "role": "authenticated"}', true);
set local role authenticated;

do $$
declare
  r jsonb;
begin
  r := public.redeem_referral('ZZZZZ9');
  assert r ->> 'status' = 'code_invalide', format('T6 : code inconnu -> code_invalide, obtenu %s', r);
  r := public.redeem_referral('abc');
  assert r ->> 'status' = 'code_invalide', format('T6 : code mal formé -> code_invalide, obtenu %s', r);
  r := public.redeem_referral(null);
  assert r ->> 'status' = 'code_invalide', format('T6 : code vide -> code_invalide, obtenu %s', r);

  r := public.redeem_referral('BBBBB3');
  assert r ->> 'status' = 'propre_code', format('T6 : son propre code -> propre_code, obtenu %s', r);

  -- Saisie « négligée » : minuscules et tiret, normalisée côté serveur.
  r := public.redeem_referral('aaa-aa2');
  assert r ->> 'status' = 'ok', format('T6 : code d''Alice -> ok, obtenu %s', r);
  assert (r ->> 'bonus_days')::int = 3, 'T6 : le filleul gagne 3 jours';
  assert (r ->> 'pro_until')::timestamptz = now() + interval '3 days',
    format('T6 : Bob doit être Pro jusqu''à maintenant + 3 jours, obtenu %s', r ->> 'pro_until');

  -- Idempotence : rejouer (même code ou autre code) ne crédite plus rien.
  r := public.redeem_referral('AAAAA2');
  assert r ->> 'status' = 'deja_utilise', format('T6 : 2e utilisation -> deja_utilise, obtenu %s', r);
  r := public.redeem_referral('CCCCC4');
  assert r ->> 'status' = 'deja_utilise', format('T6 : autre code après coup -> deja_utilise, obtenu %s', r);

  -- Bob voit son parrainage (côté filleul), pas ceux des autres.
  assert (select count(*) from public.referrals) = 1, 'T6 : Bob voit exactement son parrainage';

  raise notice 'T6 OK : redeem_referral, les 4 statuts (ok, code_invalide, propre_code, deja_utilise)';
end;
$$;

reset role;

do $$
declare
  alice record;
  bob   record;
  carol record;
begin
  select * into alice from public.profiles where id = '00000000-0000-0000-0000-0000000000a1';
  select * into bob   from public.profiles where id = '00000000-0000-0000-0000-0000000000b2';
  select * into carol from public.profiles where id = '00000000-0000-0000-0000-0000000000c3';
  assert bob.pro_until = now() + interval '3 days', 'T7 : Bob +3 jours depuis maintenant';
  assert bob.referred_by = alice.id, 'T7 : Bob a Alice pour marraine';
  assert alice.pro_until = now() + interval '1 day', 'T7 : Alice +1 jour (elle n''était pas Pro)';
  assert carol.pro_until is null, 'T7 : Carol ne doit rien gagner (code refusé)';
  assert (select count(*) from public.referrals where referee_id = bob.id) = 1,
    'T7 : un seul parrainage enregistré pour Bob';
  assert (select referrer_days from public.referrals where referee_id = bob.id) = 1
     and (select referee_days  from public.referrals where referee_id = bob.id) = 3,
    'T7 : jours crédités enregistrés dans referrals';
  raise notice 'T7 OK : jours crédités au filleul et au parrain, une seule fois';
end;
$$;

-- ---------------------------------------------------------------------------
-- Cumul de pro_until
-- ---------------------------------------------------------------------------
-- Carol utilise le code d'Alice : Alice (Pro jusqu'à +1 j) passe à +2 j.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000000c3", "role": "authenticated"}', true);
set local role authenticated;
do $$
begin
  assert public.redeem_referral('AAAAA2') ->> 'status' = 'ok', 'T8 : Carol utilise le code d''Alice';
end;
$$;
reset role;

-- Dan (Pro encore 10 jours) utilise le code d'Alice : 10 + 3 jours.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000000d4", "role": "authenticated"}', true);
set local role authenticated;
do $$
begin
  assert public.redeem_referral('AAAAA2') ->> 'status' = 'ok', 'T8 : Dan utilise le code d''Alice';
end;
$$;
reset role;

-- Eve (Pro expiré depuis 5 jours) utilise le code de Bob : repart de maintenant.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000000e5", "role": "authenticated"}', true);
set local role authenticated;
do $$
begin
  -- Bob a été parrainé par Alice, pas par Eve : ce n'est pas un parrainage croisé.
  assert public.redeem_referral('BBBBB3') ->> 'status' = 'ok', 'T8/T12 : Eve utilise le code de Bob (non croisé -> ok)';
end;
$$;
reset role;

-- ---------------------------------------------------------------------------
-- Fenêtre de 7 jours après l'inscription
-- ---------------------------------------------------------------------------
-- Fred, inscrit il y a 8 jours : refusé.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000000f6", "role": "authenticated"}', true);
set local role authenticated;
do $$
declare
  r jsonb;
begin
  r := public.redeem_referral('CCCCC4');
  assert r ->> 'status' = 'trop_tard', format('T11 : inscrit il y a 8 jours -> trop_tard, obtenu %s', r);
end;
$$;
reset role;

-- Gina, inscrite il y a 6 jours : accepté.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000000a7", "role": "authenticated"}', true);
set local role authenticated;
do $$
declare
  r jsonb;
begin
  r := public.redeem_referral('CCCCC4');
  assert r ->> 'status' = 'ok', format('T11 : inscrite il y a 6 jours -> ok, obtenu %s', r);
end;
$$;
reset role;

do $$
begin
  assert (select pro_until from public.profiles where id = '00000000-0000-0000-0000-0000000000f6') is null
     and not exists (select 1 from public.referrals where referee_id = '00000000-0000-0000-0000-0000000000f6'),
    'T11 : Fred (trop tard) ne doit rien gagner';
  assert (select pro_until from public.profiles where id = '00000000-0000-0000-0000-0000000000a7')
         = now() + interval '3 days', 'T11 : Gina gagne 3 jours';
  assert (select pro_until from public.profiles where id = '00000000-0000-0000-0000-0000000000c3')
         = now() + interval '4 days', 'T11 : Carol, marraine de Gina, gagne 1 jour (3 jours de filleule + 1)';
  raise notice 'T11 OK : code accepté jusqu''à 7 jours après l''inscription, trop_tard au-delà';
end;
$$;

-- ---------------------------------------------------------------------------
-- Parrainage croisé
-- ---------------------------------------------------------------------------
-- Alice a parrainé Bob : Alice ne peut pas utiliser le code de Bob.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000000a1", "role": "authenticated"}', true);
set local role authenticated;
do $$
declare
  r jsonb;
begin
  r := public.redeem_referral('BBBBB3');
  assert r ->> 'status' = 'croise', format('T12 : A parraine B puis B parraine A -> croise, obtenu %s', r);
end;
$$;
reset role;

do $$
begin
  assert (select referred_by from public.profiles where id = '00000000-0000-0000-0000-0000000000a1') is null
     and not exists (select 1 from public.referrals where referee_id = '00000000-0000-0000-0000-0000000000a1'),
    'T12 : le parrainage croisé ne doit rien enregistrer';
  raise notice 'T12 OK : parrainage croisé refusé (croise), parrainage en chaîne accepté (Eve -> Bob -> Alice)';
end;
$$;

do $$
begin
  assert (select pro_until from public.profiles where id = '00000000-0000-0000-0000-0000000000a1')
         = now() + interval '3 days',
    'T8 : Alice, 3 filleuls = 3 jours cumulés';
  assert (select pro_until from public.profiles where id = '00000000-0000-0000-0000-0000000000d4')
         = now() + interval '13 days',
    'T8 : Dan, les 3 jours s''ajoutent à la fin de son Pro (10 + 3)';
  assert (select pro_until from public.profiles where id = '00000000-0000-0000-0000-0000000000e5')
         = now() + interval '3 days',
    'T8 : Eve, Pro expiré -> les 3 jours partent de maintenant';
  assert (select pro_until from public.profiles where id = '00000000-0000-0000-0000-0000000000b2')
         = now() + interval '4 days',
    'T8 : Bob, 3 jours (filleul) + 1 jour (parrain d''Eve)';
  raise notice 'T8 OK : cumul de pro_until depuis max(maintenant, pro_until)';
end;
$$;

-- ---------------------------------------------------------------------------
-- delete_my_account
-- ---------------------------------------------------------------------------
-- Alice (marraine) supprime son compte.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000000a1", "role": "authenticated"}', true);
set local role authenticated;
select public.delete_my_account();
reset role;

do $$
declare
  alice constant uuid := '00000000-0000-0000-0000-0000000000a1';
  n int;
begin
  assert not exists (select 1 from auth.users where id = alice), 'T9 : compte auth supprimé';
  assert not exists (select 1 from public.profiles where id = alice), 'T9 : profil supprimé';
  assert not exists (select 1 from public.user_stats where user_id = alice), 'T9 : statistiques supprimées';
  select (select count(*) from public.lesson_completions where user_id = alice)
       + (select count(*) from public.module_starts      where user_id = alice)
       + (select count(*) from public.quiz_results       where user_id = alice)
       + (select count(*) from public.game_completions   where user_id = alice)
       + (select count(*) from public.daily_xp           where user_id = alice)
       + (select count(*) from public.missed_exercises   where user_id = alice)
    into n;
  assert n = 0, format('T9 : toute la progression d''Alice doit être effacée (%s lignes restantes)', n);

  -- Ses filleuls gardent leurs jours, et leur parrainage reste « consommé ».
  assert (select count(*) from public.referrals where referrer_id is null) = 3,
    'T9 : les 3 parrainages d''Alice restent, anonymisés';
  assert (select pro_until from public.profiles where id = '00000000-0000-0000-0000-0000000000b2')
         = now() + interval '4 days', 'T9 : Bob garde ses jours de Pro';
  assert (select count(*) from public.profiles where id <> alice and id::text like '00000000-0000-0000-0000-0000000000%') = 6,
    'T9 : les autres comptes sont intacts';
  raise notice 'T9 OK : delete_my_account efface le compte et les données d''Alice uniquement';
end;
$$;

-- Bob ne peut pas réutiliser un code alors que sa marraine a disparu.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000000b2", "role": "authenticated"}', true);
set local role authenticated;
do $$
begin
  assert public.redeem_referral('CCCCC4') ->> 'status' = 'deja_utilise',
    'T10 : un filleul dont le parrain a supprimé son compte ne peut pas recommencer';
  raise notice 'T10 OK : pas de 2e parrainage après suppression du parrain';
end;
$$;
reset role;

do $$ begin raise notice 'TOUS LES TESTS SONT PASSÉS'; end; $$;

rollback;
