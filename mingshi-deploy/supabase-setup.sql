-- 铭仕部署补充 SQL：在现有 profiles 与 point_ledger 表基础上运行一次
-- 仅允许服务器端 service_role 调用积分调整函数，普通会员不能直接改积分。
create or replace function public.admin_adjust_points(
  p_user_id uuid,
  p_delta integer,
  p_reason text,
  p_operator_email text
)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  new_total bigint;
begin
  if p_delta = 0 then
    raise exception '积分调整不能为 0';
  end if;
  if length(trim(coalesce(p_reason, ''))) = 0 then
    raise exception '必须填写积分调整原因';
  end if;

  update public.profiles
     set points = points + p_delta
   where id = p_user_id
     and points + p_delta >= 0
  returning points into new_total;

  if new_total is null then
    raise exception '会员不存在或积分不足，无法扣除';
  end if;

  insert into public.point_ledger(user_id, delta, reason, operator_email)
  values (p_user_id, p_delta, trim(p_reason), p_operator_email);

  return new_total;
end;
$$;

revoke all on function public.admin_adjust_points(uuid, integer, text, text) from public;
revoke all on function public.admin_adjust_points(uuid, integer, text, text) from anon;
revoke all on function public.admin_adjust_points(uuid, integer, text, text) from authenticated;
grant execute on function public.admin_adjust_points(uuid, integer, text, text) to service_role;
