-- Vaqtim Family: the parent's code is now enough. The child's phone redeems it once, with the child's own
-- name, and is supervised straight away; there is no second code to type. The parent still creates the code
-- on their own phone (with a recent sign-in), it is single use and lasts 10 minutes.
begin;

drop function public.family_approve_pairing(uuid, uuid, text);
drop function public.family_claim_pairing(text, text, text, text);
alter table public.family_pairings drop column confirmation_hash, drop column failed_attempts;

create function public.family_claim_pairing(p_code_hash text, p_secret_hash text, p_platform text, p_nickname text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  pairing public.family_pairings;
  child public.family_children;
  replaced boolean;
  v_name text := left(btrim(coalesce(p_nickname, '')), 40);
begin
  select * into pairing from public.family_pairings where code_hash = p_code_hash and claimed_at is null and expires_at > now() for update;
  if not found then raise exception 'FAMILY_PAIRING_INVALID' using errcode = 'P0001'; end if;
  perform api_private.require_family_paid((select f.parent_user_id from public.families f
    join public.family_children c on c.family_id = f.id where c.id = pairing.child_id));
  select * into child from public.family_children where id = pairing.child_id for update;
  if child.removal_requested_at is not null then raise exception 'FAMILY_REMOVAL_PENDING' using errcode = 'P0001'; end if;
  -- A new phone replaces the old one, which loses access on its next contact.
  update public.family_devices set state = 'revoked', revoked_at = now(), push_token = null where child_id = child.id and state = 'active';
  replaced := found;
  delete from public.family_devices where child_id = child.id and state = 'revoked' and revoked_at < now() - interval '30 days';
  insert into public.family_devices (child_id, secret_hash, platform) values (child.id, p_secret_hash, p_platform);
  if v_name <> '' then
    update public.family_children set nickname = v_name where id = child.id returning * into child;
  end if;
  delete from public.family_pairings where id = pairing.id;
  return jsonb_build_object('childNickname', child.nickname, 'replaced', replaced,
    'parentName', coalesce((select nullif(btrim(p.display_name), '') from public.families f join public.profiles p on p.user_id = f.parent_user_id where f.id = child.family_id), ''));
end;
$$;

revoke all on function public.family_claim_pairing(text, text, text, text) from public, anon, authenticated;
grant execute on function public.family_claim_pairing(text, text, text, text) to service_role;

commit;
