-- =============================================================================
-- Skalzy : pseudo unique (classement, amis)
--
-- Le pseudo identifie le joueur dans les ligues et la recherche d'amis : deux comptes ne
-- peuvent plus avoir le même, sans tenir compte des majuscules (« Anna » = « anna »).
--   - pseudo_available(candidate) : libre ou pas (appelable sans compte, pendant l'accueil) ;
--   - set_my_pseudo(new_pseudo)   : change le pseudo du compte connecté ('ok', 'taken', 'invalid') ;
--   - à l'inscription, un pseudo déjà pris est ignoré (l'app en redemande un) au lieu de bloquer.
-- À exécuter après 0005. Rejouable.
-- =============================================================================

-- 1. Doublons existants (comptes de test) : on garde le plus ancien, les autres reçoivent un suffixe.
with ranked as (
  select id, pseudo,
         row_number() over (partition by lower(btrim(pseudo)) order by created_at, id) as n
    from public.profiles
   where pseudo is not null
)
update public.profiles p
   set pseudo = left(btrim(r.pseudo), 25) || '-' || r.n
  from ranked r
 where p.id = r.id and r.n > 1;

update public.profiles set pseudo = btrim(pseudo) where pseudo is not null and pseudo <> btrim(pseudo);

create unique index if not exists profiles_pseudo_unique on public.profiles (lower(pseudo));

-- 2. Règle de forme (la même que l'app : services/auth/validation.ts).
create or replace function public.pseudo_is_valid(candidate text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select candidate is not null
     and char_length(candidate) between 3 and 20
     and candidate = btrim(candidate)
     and candidate !~ '\s\s'
     and candidate ~ '^[[:alnum:] _.''-]+$';
$$;

-- 3. Disponibilité (sans compte pendant l'accueil, ou connecté : son propre pseudo compte comme libre).
create or replace function public.pseudo_available(candidate text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.pseudo_is_valid(btrim(candidate))
     and not exists (
       select 1 from public.profiles
        where lower(pseudo) = lower(btrim(candidate))
          and id is distinct from auth.uid()
     );
$$;

revoke all on function public.pseudo_available(text) from public;
grant execute on function public.pseudo_available(text) to anon, authenticated;

-- 4. Changement de pseudo du compte connecté.
create or replace function public.set_my_pseudo(new_pseudo text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  wanted text := regexp_replace(btrim(coalesce(new_pseudo, '')), '\s+', ' ', 'g');
begin
  if me is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  if not public.pseudo_is_valid(wanted) then
    return 'invalid';
  end if;
  begin
    update public.profiles set pseudo = wanted where id = me;
  exception when unique_violation then
    return 'taken';
  end;
  return 'ok';
end;
$$;

revoke all on function public.set_my_pseudo(text) from public;
grant execute on function public.set_my_pseudo(text) to authenticated;

-- Le pseudo ne passe plus par un UPDATE direct de la table (sinon l'unicité donnerait une erreur brute).
revoke update (pseudo) on public.profiles from authenticated;

-- 5. Inscription : pseudo pris ou invalide → profil créé sans pseudo (l'app en redemande un).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  wanted text := regexp_replace(btrim(coalesce(new.raw_user_meta_data ->> 'pseudo', '')), '\s+', ' ', 'g');
begin
  if not public.pseudo_is_valid(wanted) then
    wanted := null;
  end if;
  begin
    insert into public.profiles (id, pseudo) values (new.id, wanted) on conflict (id) do nothing;
  exception when unique_violation then
    insert into public.profiles (id, pseudo) values (new.id, null) on conflict (id) do nothing;
  end;

  insert into public.user_stats (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

-- =============================================================================
-- Vérifications (à lancer à la main dans le SQL Editor, puis annulées)
-- =============================================================================
-- select public.pseudo_is_valid('Anna');          -- true
-- select public.pseudo_is_valid('ab');            -- false (3 caractères minimum)
-- select public.pseudo_available('un-pseudo-libre-42');  -- true
