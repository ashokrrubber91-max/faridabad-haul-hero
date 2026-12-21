"""SQL security checks against a loopback-only disposable PostgreSQL, never Cloud.
Usage: python3 scripts/staff-hr-security-test.py [path to reviewed SQL]
Requires an isolated PostgreSQL server on port 55434, initialized with tests/staff-hr-fixture.sql.
"""
import os
import subprocess
from concurrent.futures import ThreadPoolExecutor

ENV = {**os.environ, "PGSSLMODE": "disable"}
CMD = ["psql", "-X", "-h", "127.0.0.1", "-p", "55434", "-U", "nobody", "-d", "postgres", "-At", "-v", "ON_ERROR_STOP=1"]
ADMIN = "00000000-0000-0000-0000-000000000001"
ONE = "00000000-0000-0000-0000-000000000002"
TWO = "00000000-0000-0000-0000-000000000003"
PUBLIC = "00000000-0000-0000-0000-000000000004"

def sql(query, user=None, denied=False):
    if user:
        query = f"SET ROLE authenticated; SET request.jwt.claim.sub='{user}'; " + query
    result = subprocess.run(CMD + ["-c", query], env=ENV, text=True, capture_output=True)
    if denied:
        assert result.returncode != 0, f"unexpectedly allowed: {query}"
        return
    assert result.returncode == 0, result.stderr
    return result.stdout.strip().splitlines()[-1] if result.stdout.strip() else ""

sql(f"INSERT INTO profiles VALUES ('{ADMIN}','Owner','9876543210'),('{ONE}','Staff One','9876543211'),('{TWO}','Staff Two','9876543212'),('{PUBLIC}','Customer','9876543213') ON CONFLICT DO NOTHING; INSERT INTO user_roles SELECT '{ADMIN}','admin' WHERE NOT EXISTS(SELECT 1 FROM user_roles WHERE user_id='{ADMIN}');")
# Reset only synthetic records in this explicitly loopback-only test database.
sql("DELETE FROM staff_leave_requests; DELETE FROM staff_attendance; DELETE FROM staff_shifts; DELETE FROM staff_performance_reviews; DELETE FROM admin_staff_access; DELETE FROM admin_staff_directory; DELETE FROM admin_staff_access_audit;")
sql("SELECT set_staff_seat_limit(1)", ADMIN)

def grant(user):
    return sql(f"SELECT grant_admin_staff_access('{user}',ARRAY['staff.self'],true,null,'')", ADMIN)

with ThreadPoolExecutor(max_workers=2) as pool:
    outcomes = list(pool.map(lambda uid: subprocess.run(CMD+["-c",f"SET ROLE authenticated; SET request.jwt.claim.sub='{ADMIN}'; SELECT grant_admin_staff_access('{uid}',ARRAY['staff.self'],true,null,'');"],env=ENV,capture_output=True,text=True).returncode,[ONE,TWO]))
assert sorted(outcomes) == [0,1], outcomes
assert sql("SELECT count(*) FROM admin_staff_access WHERE active") == "1"
print("PASS concurrent grants admit exactly one employee into one seat")
active = sql("SELECT user_id FROM admin_staff_access WHERE active")
other = TWO if active == ONE else ONE
sql(f"UPDATE admin_staff_access SET active=true WHERE user_id='{other}'", ADMIN, denied=True)
sql("UPDATE admin_workspace_settings SET max_active_staff=500", ADMIN, denied=True)
sql("INSERT INTO admin_staff_access_audit(action) VALUES('forged')", ADMIN, denied=True)
print("PASS direct access/settings/audit writes cannot bypass guarded routines")
sql(f"SELECT grant_admin_staff_access('{other}',ARRAY['staff.self'],true,null,'')", PUBLIC, denied=True)
sql(f"SELECT grant_admin_staff_access('{other}',ARRAY['legal.manage'],false,null,'')", ADMIN, denied=True)
sql(f"SELECT grant_admin_staff_access('{other}',ARRAY['hr.view'],true,now()-interval '1 minute','')", ADMIN, denied=True)
print("PASS customers cannot grant access; legal permissions and past active expiry are refused")
sql("SELECT staff_clock_in()", PUBLIC, denied=True)
sql(f"INSERT INTO staff_leave_requests(staff_user_id,leave_type,start_date,end_date,reason) VALUES('{PUBLIC}','casual',current_date,current_date,'Sample reason')", PUBLIC, denied=True)
sql(f"INSERT INTO staff_attendance(staff_user_id) VALUES('{active}')", active, denied=True)
print("PASS only active staff may clock in/request leave; timestamps cannot be forged")
sql("SELECT staff_clock_in()", active)
assert sql("SELECT count(*) FROM staff_attendance", active) == "1"
assert sql("SELECT count(*) FROM staff_attendance", other) == "0"
sql("UPDATE staff_attendance SET clock_in=now()-interval '10 days'", active, denied=True)
sql("SELECT staff_clock_out()", active)
sql("SELECT staff_clock_out()", active, denied=True)
print("PASS attendance is isolated, immutable, server-timed and closes only once")
sql(f"INSERT INTO staff_leave_requests(staff_user_id,leave_type,start_date,end_date,reason) VALUES('{active}','casual',current_date,current_date,'Sample reason')", active)
sql("UPDATE staff_leave_requests SET status='approved'", active, denied=True)
sql("UPDATE staff_leave_requests SET status='cancelled',reviewer_note='forged'", active, denied=True)
sql("UPDATE staff_leave_requests SET status='cancelled',reason='rewritten reason'", active, denied=True)
sql("UPDATE staff_leave_requests SET status='cancelled'", active)
assert sql("SELECT status FROM staff_leave_requests", active) == "cancelled"
print("PASS staff can cancel only unchanged pending leave and cannot approve it")
sql(f"INSERT INTO staff_leave_requests(staff_user_id,leave_type,start_date,end_date,reason) VALUES('{active}','casual',current_date,current_date,'Second reason')", active)
sql("UPDATE staff_leave_requests SET status='approved' WHERE status='pending'", ADMIN)
assert sql("SELECT reviewed_by FROM staff_leave_requests WHERE status='approved'", active) == ADMIN
print("PASS HR review records the actual reviewer on the server")
sql(f"INSERT INTO staff_shifts(staff_user_id,shift_start,shift_end,created_by) VALUES('{PUBLIC}',now(),now()+interval '1 hour','{ADMIN}')", ADMIN, denied=True)
sql(f"INSERT INTO staff_performance_reviews(staff_user_id,period_start,period_end,rating,created_by) VALUES('{active}',current_date,current_date,5,'{ADMIN}')", active, denied=True)
print("PASS nonstaff cannot be scheduled and staff cannot write their own reviews")
sql(f"SELECT revoke_admin_staff_access('{active}',true)", ADMIN)
assert sql(f"SELECT active FROM admin_staff_access WHERE user_id='{active}'") == "f"
sql("SELECT staff_clock_in()", active, denied=True)
assert sql("SELECT count(*) FROM staff_attendance", active) == "0"
assert sql("SELECT count(*) FROM admin_staff_access", active) == "1"
print("PASS revoked staff lose HR access but retain a blocked-login marker")
sql(f"SELECT grant_admin_staff_access('{active}',ARRAY['staff.self'],true,now()+interval '1 second','')", ADMIN)
sql("SELECT pg_sleep(1.1)")
sql("SELECT staff_clock_in()", active, denied=True)
assert sql("SELECT count(*) FROM staff_attendance", active) == "0"
print("PASS expired staff lose HR access")
print("All isolated SQL security checks passed; Cloud writes: 0")
