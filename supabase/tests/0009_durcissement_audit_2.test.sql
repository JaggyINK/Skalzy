-- Tests de la migration 0009 (à lancer dans le SQL Editor : tout est annulé à la fin).
-- Attendu : confirme=Anna_99, non_confirme=null ; m1..m4=invalid, ok1..ok5=available ; modules=m01,m02,m03 ;
-- vies_apres_fausse_revision=0 ; remboursement -> gems 0, gem_debt 400 ; boutique_bloquee=insuffisant ;
-- achat -> gems 100, gem_debt 0 ; sandbox_refuse={} (option désactivée le temps du test).
begin;

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000b1', 'a@test.fr', now(), '{"pseudo":"Anna_99"}'),
  ('00000000-0000-0000-0000-0000000000b2', 'b@test.fr', null, '{"pseudo":"Squatteur"}');

select (select pseudo from public.profiles where id='00000000-0000-0000-0000-0000000000b1') as confirme, (select pseudo from public.profiles where id='00000000-0000-0000-0000-0000000000b2') as non_confirme;

select public.pseudo_check('Modo1') m1, public.pseudo_check('Ska1zy') m2, public.pseudo_check('Pørno') m3, public.pseudo_check('PuffyBot') m4, public.pseudo_check('Salopette') ok1, public.pseudo_check('Bitche') ok2, public.pseudo_check('Anna_42') ok3, public.pseudo_check('Technique') ok4, public.pseudo_check('Mathis2010') ok5;

insert into public.module_starts (user_id, module_id) values ('00000000-0000-0000-0000-0000000000b1','m01'),('00000000-0000-0000-0000-0000000000b1','m02'),('00000000-0000-0000-0000-0000000000b1','m03');

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b1';
update public.module_starts set module_id = 'm20' where user_id = '00000000-0000-0000-0000-0000000000b1' and module_id = 'm01';
delete from public.module_starts where user_id = '00000000-0000-0000-0000-0000000000b1';
update public.user_stats set lives = 0 where user_id = '00000000-0000-0000-0000-0000000000b1';
update public.user_stats set lives = 5, review_day = '2000-01-01', review_count = 3 where user_id = '00000000-0000-0000-0000-0000000000b1';
reset role;
select string_agg(module_id, ',' order by module_id) as modules from public.module_starts where user_id = '00000000-0000-0000-0000-0000000000b1';

select lives as vies_apres_fausse_revision from public.user_stats where user_id = '00000000-0000-0000-0000-0000000000b1';

update public.user_stats set gems = 100 where user_id = '00000000-0000-0000-0000-0000000000b1';

select public.rc_apply_effect('00000000-0000-0000-0000-0000000000b1', '{"gems": -500}') as remboursement;

select gems, gem_debt from public.user_stats where user_id = '00000000-0000-0000-0000-0000000000b1';

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b1';
select public.spend_gems('streak_freeze')->>'status' as boutique_bloquee;
reset role;

select public.rc_apply_effect('00000000-0000-0000-0000-0000000000b1', '{"gems": 500}') as achat;

select gems, gem_debt from public.user_stats where user_id = '00000000-0000-0000-0000-0000000000b1';

insert into public.purchases_ledger (transaction_id, product_id, environment, purchased_at, effect) values ('sbx1','app.skalzy.ios.gems500','SANDBOX', now(), '{"gems":500}');
update public.game_config set value = 0 where key = 'purchases.accept_sandbox';
select public.rc_deliver((select id from public.purchases_ledger where transaction_id='sbx1'), '00000000-0000-0000-0000-0000000000b1') as sandbox_refuse;

rollback;
