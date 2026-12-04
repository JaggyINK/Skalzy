-- =============================================================================
-- Skalzy — migration 0003 : packs de gemmes achetables et 12 nouvelles tenues de Puffy.
-- =============================================================================
-- Prérequis : 0001_initial.sql et 0002_gamification_social.sql déjà installées.
-- À exécuter tel quel dans le SQL Editor (ou `supabase db push`). Rejouable :
-- INSERT … ON CONFLICT DO NOTHING, CREATE OR REPLACE. N'efface aucune donnée et
-- n'écrase pas un prix modifié à la main dans game_config.
--
-- Nouvelle économie :
--   * XP : progression seulement, rien à acheter avec.
--   * Gemmes : gagnées en jouant (claim_gems, inchangé) ET achetables via l'App Store
--     (app.skalzy.ios.gems500 / gems1500 / gems4000). Elles servent aux tenues de Puffy,
--     au gel de série, à la recharge de vies et à la réparation de série (spend_gems).
--   * Vies illimitées 24 h / 7 jours (identifiants Apple unlimited24h / unlimited7d) : inchangées côté
--     serveur, elles prolongent toujours profiles.energy_until (nom de colonne historique).
--   * Le pack « 15 vies » (hearts15) est abandonné : il n'a jamais été vendu.
--
-- Les gemmes achetées ne passent PAS par claim_gems : elles ne comptent donc pas dans le
-- plafond quotidien anti-triche (cap.daily_gems), qui ne vise que les gemmes gagnées.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Prix des 12 nouvelles tenues (spend_gems lit « price.outfit.<id> »)
-- -----------------------------------------------------------------------------
-- spend_gems('outfit:<id>') accepte toute tenue qui a un prix dans game_config : ajouter
-- une ligne ici suffit, la fonction n'a pas à changer. Une tenue sans prix renvoie
-- {"status": "inconnu"}. Prix à garder identiques à mobile/src/lib/motivation/shop.ts.

insert into public.game_config (key, value, description) values
  -- Métiers (900 à 1 200)
  ('price.outfit.courier',        900, 'Tenue : livreur'),
  ('price.outfit.headset',       1000, 'Tenue : casque de support client'),
  ('price.outfit.hardhat',       1100, 'Tenue : casque de chantier'),
  ('price.outfit.suit',          1200, 'Tenue : costume'),
  -- Saisons (1 000 à 1 400)
  ('price.outfit.summer',        1000, 'Tenue : été'),
  ('price.outfit.party',         1100, 'Tenue : fête'),
  ('price.outfit.witch',         1200, 'Tenue : sorcière (Halloween)'),
  ('price.outfit.santa',         1400, 'Tenue : père Noël'),
  -- Prestige (2 500 à 4 000)
  ('price.outfit.hero',          2500, 'Tenue : super-héros'),
  ('price.outfit.astronaut',     3000, 'Tenue : astronaute'),
  ('price.outfit.boss',          3500, 'Tenue : boss'),
  ('price.outfit.diamond-crown', 4000, 'Tenue : couronne de diamants')
on conflict (key) do nothing;

-- -----------------------------------------------------------------------------
-- 2. apply_revenuecat_event : ajoute l'effet {"gems": ±n}
-- -----------------------------------------------------------------------------
-- Même signature et même comportement que 0002, plus les gemmes :
--   p_effect : {"extra_lives": ±n} · {"energy_seconds": ±s} (vies illimitées) · {"gems": ±n}
--              ; les autres clés sont gardées pour information.
--   * Achat d'un pack de gemmes : solde + n.
--   * Remboursement (CANCELLATION, clé « CANCELLATION:<transaction> ») : solde − n, jamais
--     sous 0 (si les gemmes ont déjà été dépensées, le solde tombe à 0).
--   * Idempotence : la clé du registre (transaction_id) est unique ; un webhook rejoué
--     renvoie {"status": "deja_traite"} sans rien créditer.
-- La fonction est SECURITY DEFINER et exécutée avec la clé service_role : la garde
-- user_stats_guard_gamification (qui interdit au client de toucher aux gemmes) ne
-- s'applique pas, puisque le rôle courant n'est ni anon ni authenticated.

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
  uid        uuid;
  lid        bigint;
  v_lives    int := (p_effect ->> 'extra_lives')::int;
  v_secs     bigint := (p_effect ->> 'energy_seconds')::bigint;
  v_gems     int := (p_effect ->> 'gems')::int;
  new_lives  int;
  new_until  timestamptz;
  new_gems   int;
  applied    jsonb := '{}'::jsonb;
begin
  if coalesce(p_ledger_key, '') = '' or coalesce(p_product_id, '') = '' then
    raise exception 'ledger_key et product_id sont obligatoires';
  end if;
  if p_app_user_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    select p.id into uid from public.profiles p where p.id = p_app_user_id::uuid;
  end if;

  -- Registre d'abord : la clé unique bloque tout double crédit.
  insert into public.purchases_ledger (user_id, product_id, transaction_id, event_type, environment,
                                       purchased_at, effect, raw_event)
  values (uid, p_product_id, p_ledger_key, p_event_type,
          case when upper(coalesce(p_environment, '')) = 'PRODUCTION' then 'PRODUCTION' else 'SANDBOX' end,
          coalesce(p_purchased_at, now()), coalesce(p_effect, '{}'::jsonb), p_raw)
  on conflict (transaction_id) do nothing
  returning id into lid;

  if lid is null then
    return jsonb_build_object('status', 'deja_traite');
  end if;
  if uid is null then
    return jsonb_build_object('status', 'utilisateur_inconnu', 'ledger_id', lid);
  end if;

  -- Vies achetées (pack 5 vies) : stock jamais sous 0.
  if v_lives is not null and v_lives <> 0 then
    update public.user_stats s set extra_lives = greatest(0, s.extra_lives + v_lives)
     where s.user_id = uid returning s.extra_lives into new_lives;
    applied := applied || jsonb_build_object('extra_lives_total', new_lives);
  end if;

  -- Vies illimitées 24 h / 7 jours : prolonge energy_until (cumulable), ou le raccourcit
  -- en cas de remboursement (null si la date retombe dans le passé).
  if v_secs is not null and v_secs <> 0 then
    update public.profiles p
       set energy_until = case
             when v_secs > 0 then greatest(now(), coalesce(p.energy_until, now())) + make_interval(secs => v_secs)
             when p.energy_until is null then null
             when p.energy_until + make_interval(secs => v_secs) <= now() then null
             else p.energy_until + make_interval(secs => v_secs) end
     where p.id = uid returning p.energy_until into new_until;
    applied := applied || jsonb_build_object('energy_until', new_until);
  end if;

  -- Packs de gemmes : crédit à l'achat, retrait au remboursement, solde jamais sous 0
  -- (la contrainte user_stats_gems_check l'interdit de toute façon).
  if v_gems is not null and v_gems <> 0 then
    update public.user_stats s set gems = greatest(0, s.gems + v_gems)
     where s.user_id = uid returning s.gems into new_gems;
    applied := applied || jsonb_build_object('gems_total', new_gems);
  end if;

  update public.purchases_ledger l
     set applied_at = now(), effect = l.effect || applied
   where l.id = lid;

  return jsonb_build_object('status', 'ok', 'ledger_id', lid) || applied;
end;
$$;

-- -----------------------------------------------------------------------------
-- 3. Droits : inchangés, réappliqués par sécurité (CREATE OR REPLACE les conserve)
-- -----------------------------------------------------------------------------
-- Seule l'Edge Function revenuecat-webhook (clé service_role) peut créditer.

revoke all on function public.apply_revenuecat_event(text, text, text, text, text, timestamptz, jsonb, jsonb)
  from public, anon, authenticated;
grant execute on function public.apply_revenuecat_event(text, text, text, text, text, timestamptz, jsonb, jsonb)
  to service_role;

comment on function public.spend_gems(text) is
  'Boutique à gemmes : streak_freeze | hearts_refill | streak_repair | outfit:<id>. '
  'Tenues : glasses, cap, scarf, crown (0002) ; courier, headset, hardhat, suit, summer, party, '
  'witch, santa, hero, astronaut, boss, diamond-crown (0003). Prix dans game_config (price.outfit.<id>).';
