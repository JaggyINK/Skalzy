-- =============================================================================
-- Skalzy : correctif de la garde des vies (0008)
--
-- La 0008 bornait la hausse de `lives` seule. Or l'app convertit les vies achetées (extra_lives)
-- en vies normales lors de la synchro (lives monte, extra_lives baisse d'autant) : la garde ramenait
-- lives à l'ancienne valeur et les vies payées disparaissaient. La borne porte désormais sur le
-- TOTAL (lives + extra_lives) : le total ne peut pas monter plus vite que la recharge naturelle
-- (4 h par vie) + les révisions du jour ; déplacer des vies achetées vers les vies normales est libre.
-- (La baisse d'extra_lives reste la seule direction permise au client, garde de la 0001.)
-- À exécuter après 0008. Rejouable.
-- =============================================================================

create or replace function public.user_stats_guard_lives()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  regen         int;
  bonus         int;
  allowed_total int;
begin
  if not public.is_client_role() then
    return new;
  end if;
  -- Le point de départ de la recharge n'avance que vers le futur, jamais au-delà de maintenant.
  if new.lives_updated_at < old.lives_updated_at then
    new.lives_updated_at := old.lives_updated_at;
  end if;
  if new.lives_updated_at > now() + interval '5 minutes' then
    new.lives_updated_at := now();
  end if;
  if new.lives + new.extra_lives > old.lives + old.extra_lives then
    regen := floor(greatest(0, extract(epoch from (now() - old.lives_updated_at))) / 14400)::int;
    bonus := greatest(0, new.review_count
                         - case when new.review_day is not distinct from old.review_day then old.review_count else 0 end);
    allowed_total := old.lives + old.extra_lives + regen + bonus;
    if new.lives + new.extra_lives > allowed_total then
      new.lives := least(5, greatest(0, allowed_total - new.extra_lives));
    end if;
  end if;
  return new;
end;
$$;

-- =============================================================================
-- Vérification (SQL Editor) : achat de 5 vies converti par la synchro, rien ne doit être perdu.
-- =============================================================================
-- (simulé en local : lives 0 + extra 5  →  le client envoie lives 5 + extra 0  →  accepté, total 5)
