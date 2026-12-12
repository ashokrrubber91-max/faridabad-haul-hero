create or replace view public.team_driver_directory with (security_barrier = true) as
select p.id, p.name, right(regexp_replace(coalesce(p.phone, ''), '\\D', '', 'g'), 4) as phone_last4,
       p.kyc_status::text as kyc_status, p.is_online, p.service_zone,
       dp.vehicle_type, dp.vehicle_number, p.created_at
from public.profiles p
join public.user_roles r on r.user_id = p.id and r.role = 'driver'::public.app_role
left join public.driver_profiles dp on dp.user_id = p.id
where public.has_admin_permission('drivers.view')
   or public.has_admin_permission('drivers.manage')
   or public.has_admin_permission('kyc.review')
   or public.has_admin_permission('bookings.manage');