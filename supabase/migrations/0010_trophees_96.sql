-- 0010 : 96 paliers de trophées (25 familles, 4 paliers au plus) et gemmes par palier baissées
-- (2 / 5 / 10 / 20) pour garder à peu près le même total de gemmes à gagner.
-- Mêmes valeurs que mobile/src/lib/motivation/trophies.ts (TROPHIES, TIER_GEMS).
-- Sécurité inchangée : claim_gems refuse un trophée ou un palier inconnu (trophy.<id>), exige les paliers
-- dans l'ordre, vérifie sur le serveur les trophées qu'il peut mesurer, et plafonne à 6 paliers par jour.

insert into public.game_config (key, value, description) values
  ('gems.trophy_tier.1',       2,   'Trophée, palier 1'),
  ('gems.trophy_tier.2',       5,   'Trophée, palier 2'),
  ('gems.trophy_tier.3',       10,  'Trophée, palier 3'),
  ('gems.trophy_tier.4',       20,  'Trophée, palier 4'),
  ('trophy.streak', 4, 'Nombre de paliers du trophée'),
  ('trophy.xp', 4, 'Nombre de paliers du trophée'),
  ('trophy.modules', 3, 'Nombre de paliers du trophée'),
  ('trophy.perfect-games', 3, 'Nombre de paliers du trophée'),
  ('trophy.perfect-lessons', 3, 'Nombre de paliers du trophée'),
  ('trophy.reviews', 4, 'Nombre de paliers du trophée'),
  ('trophy.referrals', 3, 'Nombre de paliers du trophée'),
  ('trophy.lessons', 4, 'Nombre de paliers du trophée'),
  ('trophy.games', 4, 'Nombre de paliers du trophée'),
  ('trophy.active-days', 4, 'Nombre de paliers du trophée'),
  ('trophy.study-time', 4, 'Nombre de paliers du trophée'),
  ('trophy.first-try', 4, 'Nombre de paliers du trophée'),
  ('trophy.perfect-quizzes', 4, 'Nombre de paliers du trophée'),
  ('trophy.early-bird', 4, 'Nombre de paliers du trophée'),
  ('trophy.night-owl', 4, 'Nombre de paliers du trophée'),
  ('trophy.weekend', 4, 'Nombre de paliers du trophée'),
  ('trophy.marathon', 4, 'Nombre de paliers du trophée'),
  ('trophy.sprint', 4, 'Nombre de paliers du trophée'),
  ('trophy.explorer', 4, 'Nombre de paliers du trophée'),
  ('trophy.outfits', 4, 'Nombre de paliers du trophée'),
  ('trophy.parcours-demarrer', 4, 'Nombre de paliers du trophée'),
  ('trophy.parcours-trouver', 4, 'Nombre de paliers du trophée'),
  ('trophy.parcours-construire', 4, 'Nombre de paliers du trophée'),
  ('trophy.parcours-vendre', 4, 'Nombre de paliers du trophée'),
  ('trophy.parcours-ia', 4, 'Nombre de paliers du trophée')
on conflict (key) do update set value = excluded.value, description = excluded.description;
