"""Isolated HR/team browser regression: all data requests are intercepted; no live writes.
Run: python3 scripts/staff-availability-preview.py
"""
import asyncio
import json
from pathlib import Path
from urllib.parse import parse_qs, urlparse

from playwright.async_api import async_playwright, expect

ROOT = Path(__file__).resolve().parent.parent
OUT = Path('/tmp/browser/staff-availability')
HARNESS = ROOT / 'src/staff-availability-check.tsx'
expect.set_options(timeout=15_000)

HARNESS_CODE = r'''
import React from 'react';
import {createRoot} from 'react-dom/client';
import {Toaster} from 'sonner';
import {supabase} from './integrations/supabase/client';
import {StaffAccessTab} from './components/admin/StaffAccessTab';
import {StaffOperationsTab, StaffSelfServiceTab} from './components/admin/StaffOperationsTab';
import './styles.css';

const admin = {id:'22222222-2222-4222-8222-222222222222',phone:'9123456780'};
supabase.auth.getSession = async () => ({data:{session:{user:admin}},error:null});
supabase.auth.getUser = async () => ({data:{user:admin},error:null});
supabase.auth.refreshSession = async () => ({data:{session:{user:admin}},error:null});
supabase.auth.onAuthStateChange = () => ({data:{subscription:{unsubscribe(){}}}});

createRoot(document.getElementById('root')).render(
  <main className="mx-auto max-w-5xl space-y-5 p-3">
    <h1 className="text-2xl font-semibold">Isolated staff availability check</h1>
    <StaffAccessTab />
    <StaffOperationsTab />
    <StaffSelfServiceTab />
    <Toaster />
  </main>
);
'''

CAPABILITY_TABLES = {
    'admin_staff_access', 'admin_workspace_settings', 'admin_staff_directory',
    'admin_staff_access_audit', 'staff_shifts', 'staff_attendance',
    'staff_leave_requests', 'staff_performance_reviews',
}
ADMIN = '22222222-2222-4222-8222-222222222222'

async def main():
    HARNESS.write_text(HARNESS_CODE)
    mode = 'missing'
    reads = 0
    writes = []
    page_errors = []
    try:
        async with async_playwright() as p:
            browser = await p.chromium.launch(headless=True)
            context = await browser.new_context(viewport={'width': 360, 'height': 800})
            page = await context.new_page()
            page.on('pageerror', lambda error: (page_errors.append(str(error)), print('PAGE ERROR:', error)))

            async def intercept(route):
                nonlocal reads
                request = route.request
                parsed = urlparse(request.url)
                if parsed.hostname == 'localhost' and parsed.path == '/isolated-staff-availability':
                    await route.fulfill(content_type='text/html', body='''<!doctype html><html><body><div id="root"></div>
                    <script type="module">
                    import RefreshRuntime from "/@react-refresh";
                    RefreshRuntime.injectIntoGlobalHook(window);
                    window.$RefreshReg$ = () => {};
                    window.$RefreshSig$ = () => (type) => type;
                    window.__vite_plugin_react_preamble_installed__ = true;
                    </script><script type="module" src="/@vite/client"></script>
                    <script type="module" src="/src/staff-availability-check.tsx"></script></body></html>''')
                    return
                if '/rest/v1/' in parsed.path:
                    table = parsed.path.split('/rest/v1/', 1)[1]
                    if request.method != 'GET':
                        writes.append({'table': table, 'method': request.method})
                        await route.abort()
                        return
                    reads += 1
                    if table in CAPABILITY_TABLES and mode == 'missing':
                        await route.fulfill(status=404, json={
                            'code': 'PGRST205',
                            'message': f"Could not find the table 'public.{table}' in the schema cache",
                        })
                        return
                    if table in CAPABILITY_TABLES and mode == 'permission':
                        await route.fulfill(status=403, json={
                            'code': '42501', 'message': f'permission denied for table {table}',
                        })
                        return
                    rows = {
                        'profiles': [{'id': ADMIN, 'name': 'Test Admin', 'phone': '9123456780',
                                      'active_mode': 'customer', 'is_online': False,
                                      'kyc_status': 'not_submitted', 'service_zone': 'Faridabad'}],
                        'user_roles': [{'user_id': ADMIN, 'role': 'admin'}],
                        'admin_workspace_settings': [{'id': True, 'max_active_staff': 10}],
                    }.get(table, [])
                    query = parse_qs(parsed.query)
                    for key, values in query.items():
                        for value in values:
                            if value.startswith('eq.'):
                                expected = value[3:]
                                rows = [row for row in rows if str(row.get(key, '')).lower() == expected.lower()]
                    single = 'vnd.pgrst.object' in request.headers.get('accept', '')
                    body = (rows[0] if rows else None) if single else rows
                    await route.fulfill(status=200, content_type='application/json', body=json.dumps(body))
                    return
                if parsed.hostname != 'localhost' or '/_serverFn/' in parsed.path:
                    await route.abort()
                    return
                await route.continue_()

            await context.route('**/*', intercept)
            try:
                await page.goto('http://localhost:8080/isolated-staff-availability', wait_until='domcontentloaded')
                await expect(page.get_by_text('Team access is not switched on yet.', exact=False)).to_be_visible()
                await expect(page.get_by_text('Employee operations are not switched on yet.', exact=False)).to_be_visible()
                await expect(page.get_by_text('Staff self-service is not switched on yet.', exact=False)).to_be_visible()
                await expect(page.get_by_text("Could not find the table", exact=False)).to_have_count(0)
                await expect(page.get_by_text('Some HR records could not be loaded', exact=False)).to_have_count(0)
                await expect(page.get_by_role('button', name='Save seat limit', exact=True)).to_have_count(0)
                await expect(page.get_by_role('button', name='Save shift', exact=True)).to_have_count(0)
                await expect(page.get_by_role('button', name='Clock in', exact=True)).to_have_count(0)
                assert await page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
                await page.screenshot(path=str(OUT / 'missing-mobile.png'))
                print('check 1 ok: all three missing-storage screens are clear, usable and raw-error free')

                mode = 'available'
                access_missing = page.locator('section').filter(has_text='Team access is not switched on yet.')
                await access_missing.get_by_role('button', name='Try again', exact=True).click()
                await expect(page.get_by_label('Maximum active employee accounts', exact=True)).to_be_visible()
                await expect(page.get_by_role('button', name='Save seat limit', exact=True)).to_be_enabled()

                operations_missing = page.locator('section').filter(has_text='Employee operations are not switched on yet.')
                await operations_missing.get_by_role('button', name='Try again', exact=True).click()
                operations = page.locator('section').filter(has_text='Shift planning, attendance, leave approvals')
                await expect(page.get_by_text('No attendance records yet.', exact=True)).to_be_visible()
                await expect(page.get_by_role('button', name='Save shift', exact=True)).to_be_enabled()

                self_missing = page.locator('section').filter(has_text='Staff self-service is not switched on yet.')
                await self_missing.get_by_role('button', name='Try again', exact=True).click()
                await expect(page.get_by_text('You have not clocked in today.', exact=True)).to_be_visible()
                await expect(page.get_by_role('button', name='Clock in', exact=True)).to_be_enabled()
                print('check 2 ok: retry restores the normal team, HR and self-service controls')

                mode = 'permission'
                await operations.get_by_role('button', name='Refresh', exact=True).click()
                await expect(page.get_by_text("You don't have access to do that.", exact=True).first).to_be_visible()
                await expect(page.get_by_text('Employee operations are not switched on yet.', exact=False)).to_have_count(0)
                await expect(page.get_by_text('permission denied for table', exact=False)).to_have_count(0)
                print('check 3 ok: permission failures remain honest errors, not unavailable states')

                mode = 'missing'
                await operations.get_by_role('button', name='Refresh', exact=True).click()
                await expect(page.get_by_text('Employee operations are not switched on yet.', exact=False)).to_be_visible()
                assert not writes, writes
                assert not page_errors, page_errors
                (OUT / 'result.json').write_text(json.dumps({
                    'result': 'passed', 'intercepted_reads': reads, 'write_attempts': writes,
                    'page_errors': page_errors, 'production_writes': 0,
                }, indent=2))
                print('PASS: isolated mobile HR/team checks passed with zero production writes or page errors')
            except Exception:
                print('FAILED at', page.url)
                print(await page.locator('body').aria_snapshot())
                await page.screenshot(path=str(OUT / 'failure.png'))
                raise
            await browser.close()
    finally:
        HARNESS.unlink(missing_ok=True)

asyncio.run(main())
