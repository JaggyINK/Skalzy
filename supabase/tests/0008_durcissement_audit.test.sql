-- Tests de la migration 0008 (durcissement après l'audit). Tout est annulé à la fin (rollback).
-- Résultats attendus en commentaire de chaque bloc ; vérifiés le 05/12/2026 sur une copie locale (PGlite).
-- pseudo_check : anna=available, cyrillique=invalid, insulte_leet=invalid, technique/montenegro/badminton=available,
--   le_con=invalid, marque=invalid ; set_my_pseudo : ok, ok, too_soon ; claim_gems : ref_invalide, ok, ok, plafond,
--   non_merite, ok, non_merite ; modules = 3 ; vies = 0 ; ligue futur = 0 ; parrainage : ok puis deja_utilise ;
--   signalement : ok, invalid ; registre : user_id null, raw_event null, rc_ids = {autre} ; anon_cfg=false.
begin;

-- Deux comptes : A (parrain) et B (filleul), emails confirmés.
insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-00000000000a', 'anna@test.fr', now()),
  ('00000000-0000-0000-0000-00000000000b', 'bilal+1@gmail.com', now()),
  ('00000000-0000-0000-0000-00000000000c', 'b.ilal+2@gmail.com', now());

-- 0008 rejouable
-- (rejoué par le script avant les tests)

select public.pseudo_check('Anna_42') as anna, public.pseudo_check('Аnna') as cyrillique, public.pseudo_check('sal0pe') as insulte_leet,
       public.pseudo_check('technique') as technique, public.pseudo_check('Le Con') as le_con, public.pseudo_check('Montenegro') as montenegro, public.pseudo_check('Badminton') as badminton, public.pseudo_check('Skalzy_Off') as marque;

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select public.set_my_pseudo('Anna_42') as premier;

select public.set_my_pseudo('Anna_43') as changement_1;

select public.set_my_pseudo('Anna_44') as changement_2_trop_tot;

-- Gemmes : leçon inventée refusée, vraie leçon OK, rejouer 1 fois/jour.
insert into public.lesson_completions (user_id, lesson_id, best_mistakes) values ('00000000-0000-0000-0000-00000000000a', 'x-inventee', 0);
insert into public.lesson_completions (user_id, lesson_id, best_mistakes)
  select '00000000-0000-0000-0000-00000000000a', 'm01-l01', 0;
select public.claim_gems('lesson', 'x-inventee')->>'status' as g0, public.claim_gems('lesson', 'm01-l01')->>'status' as g1, public.claim_gems('lesson', 'm01-l01' || '@1')->>'status' as g2, public.claim_gems('lesson', 'm01-l01' || '@2')->>'status' as g3, public.claim_gems('trophy', 'streak:3')->>'status' as g4, public.claim_gems('trophy', 'streak:1')->>'status' as g5, public.claim_gems('trophy', 'referrals:1')->>'status' as g6;

-- Modules : 3 au maximum par l'API.
insert into public.module_starts (user_id, module_id)
  select '00000000-0000-0000-0000-00000000000a', 'm' || g from generate_series(1, 10) g;
select 'modules', count(*) from public.module_starts where user_id = '00000000-0000-0000-0000-00000000000a';

-- Vies : de 0 à 5 d'un coup refusé.
update public.user_stats set lives = 0 where user_id = '00000000-0000-0000-0000-00000000000a';
update public.user_stats set lives = 5 where user_id = '00000000-0000-0000-0000-00000000000a';
select 'vies', lives from public.user_stats where user_id = '00000000-0000-0000-0000-00000000000a';

-- Ligue : pas de jour futur.
insert into public.daily_xp (user_id, day, xp) values ('00000000-0000-0000-0000-00000000000a', public.paris_today() + 1, 1000);
reset role;
select 'ligue futur', count(*) from public.league_xp_days where day > public.paris_today();

-- Parrainage : B utilise le code de A ; C (même boîte Gmail que B) est refusé.
create temp table codes as select referral_code from public.profiles where id = '00000000-0000-0000-0000-00000000000a';
grant select on codes to authenticated;
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select public.redeem_referral((select referral_code from codes))->>'status';
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
select public.redeem_referral((select referral_code from codes))->>'status';
select public.report_user('00000000-0000-0000-0000-00000000000a', 'pseudo') as signale_autre, public.report_user('00000000-0000-0000-0000-00000000000c', 'pseudo') as signale_soi;
reset role;

-- (Accès direct UPDATE profiles.pseudo : « permission denied », vérifié à part.)

reset role;
select 'pseudo final', pseudo from public.profiles where id = '00000000-0000-0000-0000-00000000000a';
-- Suppression : registre nettoyé.
insert into public.purchases_ledger (transaction_id, product_id, user_id, raw_event, rc_ids, environment, purchased_at)
  values ('tx1', 'app.skalzy.ios.gems500', '00000000-0000-0000-0000-00000000000b', '{"a":1}', array['00000000-0000-0000-0000-00000000000b', '$RCAnonymousID:x', 'autre'], 'SANDBOX', now());
delete from auth.users where id = '00000000-0000-0000-0000-00000000000b';
select 'registre', user_id, raw_event, rc_ids from public.purchases_ledger where transaction_id = 'tx1';
select 'identites gardees', count(*) from public.referral_identities;
select has_function_privilege('anon', 'public.cfg(text)', 'execute') as anon_cfg, has_function_privilege('authenticated', 'public.cfg(text)', 'execute') as auth_cfg, has_function_privilege('anon', 'public.pseudo_check(text)', 'execute') as anon_check, has_function_privilege('anon', 'public.report_user(uuid,text)', 'execute') as anon_report;

rollback;
