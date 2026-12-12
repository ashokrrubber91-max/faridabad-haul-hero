revoke all on function public.staff_assign_driver(uuid, uuid) from public, anon;
revoke all on function public.staff_set_driver_online(uuid, boolean) from public, anon;
grant execute on function public.staff_assign_driver(uuid, uuid) to authenticated;
grant execute on function public.staff_set_driver_online(uuid, boolean) to authenticated;