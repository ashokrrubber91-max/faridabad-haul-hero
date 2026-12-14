"""Isolated browser check: mounts real screens; ALL data requests stay in memory.
No app sessions, migrations, production writes, notifications or phone calls.
Run: python3 scripts/billing-support-preview.py
"""
import asyncio
import json
from pathlib import Path
from urllib.parse import urlparse, parse_qs
from playwright.async_api import async_playwright, expect

ROOT = Path(__file__).resolve().parent.parent
OUTPUT = Path('/tmp/browser/billing-support')
OUTPUT.mkdir(parents=True, exist_ok=True)
HARNESS = ROOT / 'src/billing-support-preview-check.tsx'

HARNESS_CODE = r'''
import React, {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {Toaster} from 'sonner';
import {supabase} from './integrations/supabase/client';
import {HumanSupportPanel} from './components/support/HumanSupportPanel';
import {SupportGrievanceTab} from './components/admin/SupportGrievanceTab';
import {BusinessTaxTab} from './components/admin/BusinessTaxTab';
import {buildBookingDocument, openInvoice} from './lib/invoice';
import {Button} from './components/ui/button';
import './styles.css';
const customer = {id:'11111111-1111-4111-8111-111111111111',phone:'9876543210'};
const admin = {id:'22222222-2222-4222-8222-222222222222',phone:'9123456780'};
let current = customer;
// Only this temporary harness overrides auth; no real token is created or stored.
supabase.auth.getSession = async () => ({data:{session:{user:current}},error:null});
supabase.auth.getUser = async () => ({data:{user:current},error:null});
supabase.auth.onAuthStateChange = () => ({data:{subscription:{unsubscribe(){}}}});
const qc = new QueryClient({defaultOptions:{queries:{retry:false}}});
function Audit(){
 const [screen,setScreen]=useState('customer');
 const [notice,setNotice]=useState('');
 function choose(value){current=value==='customer'?customer:admin; qc.clear(); setScreen(value);}
 async function sample(){
  const response=await supabase.from('business_billing_settings').select('*').eq('id',true).maybeSingle();
  const d=response.data;
  const tax=d?.document_mode==='tax_invoice'&&d.tax_profile_verified?{
    legalName:d.legal_name,gstin:d.gstin,registeredAddress:d.registered_address,stateCode:d.state_code,
    sac:d.sac,ratePercent:Number(d.rate_percent),invoicePrefix:d.invoice_prefix,enabled:true}:null;
  const document=buildBookingDocument({id:'3f2a1b9c-7d4e-4f6a-9b2c-1a2b3c4d5e6f',status:'completed',
    payment_status:'paid',created_at:'2026-11-07T09:30:00Z',pickup_address:'Sector 15, Faridabad',
    drop_address:'Sector 76, Faridabad',vehicle_type:'tata_ace',distance_km:12.4,fare:850,
    coupon_discount:100,coins_redeemed:50,overtime_charge:40,loading_overtime_minutes:12,
    unloading_overtime_minutes:8,payment_method:'upi',final_fare:840},
    {name:'Ravi Kumar (SAMPLE)',phone:'9876543210',businessName:'Ravi Traders (SAMPLE)',
    gstin:'06AAACM1234A1ZC',businessAddress:'Test Shop 2, Faridabad'},'Tata Ace',tax);
  const html=document.html.replace('<body>','<body><p style="font-weight:bold">SAMPLE — TEST ONLY — NOT A VALID TAX DOCUMENT</p>');
  setNotice(openInvoice(html)?document.kind:'Pop-up blocked');
 }
 return <QueryClientProvider client={qc}><main className="mx-auto max-w-5xl space-y-5 p-4">
  <h1 className="text-2xl font-semibold">Isolated billing and support check</h1>
  <nav className="flex flex-wrap gap-2">
   {['customer','support','billing'].map(s=><Button key={s} onClick={()=>choose(s)}>{s}</Button>)}
   <Button onClick={()=>void sample()}>Generate sample document</Button>
  </nav><p role="status">{notice}</p>
  {screen==='customer'?<HumanSupportPanel role="customer"/>:screen==='support'?<SupportGrievanceTab/>:<BusinessTaxTab/>}
 </main><Toaster/></QueryClientProvider>;
}
createRoot(document.getElementById('root')).render(<Audit/>);
'''

CUSTOMER='11111111-1111-4111-8111-111111111111'
ADMIN='22222222-2222-4222-8222-222222222222'
STAMP='2026-12-11T16:30:00Z'

async def main():
    HARNESS.write_text(HARNESS_CODE)
    store={
      'profiles':[{'id':CUSTOMER,'name':'Ravi Kumar (SAMPLE)','phone':'9876543210','active_mode':'customer',
                   'is_online':False,'kyc_status':'not_submitted','service_zone':'faridabad'}],
      'user_roles':[{'user_id':CUSTOMER,'role':'customer'}],
      'support_contact_settings':[], 'support_conversations':[], 'support_messages':[],
      'support_callback_requests':[], 'business_billing_settings':[],
    }
    calls=[]
    missing=False
    async with async_playwright() as p:
      browser=await p.chromium.launch(headless=True)
      context=await browser.new_context()
      await context.add_init_script('window.print = () => {};')
      async def intercept(route):
        nonlocal missing
        req=route.request
        parsed=urlparse(req.url)
        if parsed.hostname=='localhost' and parsed.path=='/isolated-billing-support':
          await route.fulfill(content_type='text/html',body='''<!doctype html><html><body><div id="root"></div>
          <script type="module">
          import RefreshRuntime from "/@react-refresh";
          RefreshRuntime.injectIntoGlobalHook(window);
          window.$RefreshReg$ = () => {};
          window.$RefreshSig$ = () => (type) => type;
          window.__vite_plugin_react_preamble_installed__ = true;
          </script><script type="module" src="/@vite/client"></script>
          <script type="module" src="/src/billing-support-preview-check.tsx"></script></body></html>''')
          return
        if '/rest/v1/' in parsed.path:
          table=parsed.path.split('/rest/v1/',1)[1]
          calls.append({'table':table,'method':req.method})
          if table not in store:
            await route.fulfill(status=404,json={'code':'42P01','message':'test table not installed'})
            return
          if missing and table.startswith(('support_', 'business_')):
            await route.fulfill(status=404,json={'code':'42P01','message':'test table not installed'})
            return
          query=parse_qs(parsed.query)
          rows=store[table]
          def matches(row):
            for k,values in query.items():
              v=values[0]
              if v.startswith('eq.') and str(row.get(k,'')).lower()!=v[3:].lower(): return False
              if v.startswith('neq.') and str(row.get(k,''))==v[4:]: return False
            return True
          if req.method in ('POST','PATCH'):
            body=req.post_data_json
            values=body if isinstance(body,list) else [body]
            if req.method=='POST':
              added=[]
              for value in values:
                if 'id' in value and any(r.get('id')==value['id'] for r in rows):
                  row=next(r for r in rows if r.get('id')==value['id']); row.update(value)
                else:
                  row={'id':f'33333333-3333-4333-8333-{len(rows)+1:012}',
                       'created_at':STAMP,'updated_at':STAMP,'last_message_at':STAMP,
                       'status':'new',**value}; rows.append(row)
                added.append(row)
              result=added
            else:
              result=[r for r in rows if matches(r)]
              for row in result: row.update(values[0])
          else: result=[r for r in rows if matches(r)]
          single='vnd.pgrst.object' in req.headers.get('accept','')
          await route.fulfill(status=200,content_type='application/json',body=json.dumps(result[0] if single and result else (None if single else result)))
          return
        # Deny all external traffic and any application server call. These checks
        # never reach the real backend, push sender or authentication services.
        if parsed.hostname!='localhost' or '/_serverFn/' in parsed.path:
          await route.abort()
          return
        await route.continue_()
      await context.route('**/*',intercept)
      page=await context.new_page()
      errors=[]
      page.on('pageerror',lambda e:(errors.append(str(e)), print('PAGE ERROR:',str(e))))
      await page.goto('http://localhost:8080/isolated-billing-support',wait_until='networkidle')
      await expect(page.get_by_placeholder('Your callback phone number')).to_have_value('9876543210')
      await page.get_by_placeholder('Write a message to support…').fill('SAMPLE: Please explain my waiting charge.')
      await page.get_by_role('button').filter(has=page.locator('svg.lucide-send')).click()
      await page.wait_for_timeout(800)
      await expect(page.get_by_text('SAMPLE: Please explain my waiting charge.',exact=False)).to_be_visible()
      await page.get_by_placeholder('Your callback phone number').fill('+91 98765 43210')
      await page.get_by_placeholder('Briefly describe why you need a callback…').fill('SAMPLE: Explain receipt charges')
      await page.get_by_role('button',name='Request callback',exact=True).click()
      await expect(page.get_by_text('Callback request saved.',exact=False)).to_be_visible()
      assert store['support_callback_requests'][0]['phone_number']=='9876543210'
      await page.screenshot(path=str(OUTPUT/'customer.png'))
      await page.get_by_role('button',name='support',exact=True).click()
      await expect(page.get_by_text('Call back on 9876543210',exact=False)).to_be_visible()
      await page.get_by_role('button').filter(has_text='Customer · Support request').click()
      await expect(page.get_by_text('SAMPLE: Please explain my waiting charge.',exact=False)).to_be_visible()
      await expect(page.get_by_role('link',name='9876543210',exact=True)).to_have_attribute('href','tel:9876543210')
      await page.get_by_placeholder('Reply to customer or driver…').fill('SAMPLE: Waiting charge is ₹40 for 20 minutes.')
      await page.get_by_role('button').filter(has=page.locator('svg.lucide-send')).click()
      await expect(page.get_by_text('SAMPLE: Waiting charge is ₹40 for 20 minutes.',exact=False)).to_be_visible()
      await page.locator('select').last.select_option('called_back')
      await expect(page.get_by_text('Call back on 9876543210 · Called back',exact=True)).to_be_visible()
      await page.screenshot(path=str(OUTPUT/'admin-support.png'))
      await page.get_by_role('button',name='customer',exact=True).click()
      await expect(page.get_by_text('SAMPLE: Waiting charge is ₹40 for 20 minutes.',exact=False)).to_be_visible()
      await page.get_by_role('button',name='billing',exact=True).click()
      for label,value in {
        'Legal entity name':'MiniPort Test Logistics (SAMPLE)', 'GSTIN':'06aaacm1234a1zc',
        'Registered address':'Test Plot 1, Sector 0, Faridabad, Haryana 121001',
        'GST state code':'06', 'SAC code':'996511','GST rate (%)':'5',
        'Invoice number prefix':'TEST',
        'Invoice number prefix':'TEST'
      }.items(): await page.get_by_label(label,exact=True).fill(value)
      await expect(page.get_by_role('radio',name='GST tax invoice',exact=False)).to_be_disabled()
      await expect(page.get_by_role('checkbox')).to_be_disabled()
      await expect(page.get_by_label('Bank account number',exact=True)).to_be_disabled()
      await page.get_by_role('button',name='Save billing settings').click()
      await expect(page.get_by_text('Saved. Customers will receive payment receipts only.',exact=True)).to_be_visible()
      assert store['business_billing_settings'][0]['gstin']=='06AAACM1234A1ZC'
      # Tax mode is exercised only in the isolated in-memory fixture, never enabled on shared storage.
      store['business_billing_settings'][0].update(document_mode='tax_invoice', tax_profile_verified=True)
      async with page.expect_popup() as popup_info:
        await page.get_by_role('button',name='Generate sample document').click()
      invoice=await popup_info.value
      await expect(invoice.get_by_text('TAX INVOICE',exact=True)).to_be_visible()
      await expect(invoice.get_by_text('No. TEST/202611/3F2A1B9C',exact=False)).to_be_visible()
      await expect(invoice.get_by_text('₹ 800.00',exact=True)).to_be_visible()
      assert await invoice.get_by_text('₹ 20.00',exact=True).count()==2
      await invoice.screenshot(path=str(OUTPUT/'sample-invoice.png'))
      await invoice.close()
      store['business_billing_settings'][0].update(document_mode='receipt_only', tax_profile_verified=False)
      await page.get_by_role('button',name='Save billing settings').click()
      await expect(page.get_by_text('Saved. Customers will receive payment receipts only.',exact=True)).to_be_visible()
      async with page.expect_popup() as popup_info:
        await page.get_by_role('button',name='Generate sample document').click()
      receipt=await popup_info.value
      await expect(receipt.get_by_text('PAYMENT RECEIPT',exact=True)).to_be_visible()
      assert await receipt.get_by_text('CGST',exact=False).count()==0
      await receipt.screenshot(path=str(OUTPUT/'sample-receipt.png'))
      await receipt.close()
      # Settings read back into the real form after remount.
      await page.get_by_role('button',name='customer',exact=True).click()
      await page.get_by_role('button',name='billing',exact=True).click()
      await expect(page.get_by_label('GSTIN',exact=True)).to_have_value('06AAACM1234A1ZC')
      await expect(page.get_by_role('radio',name='Payment receipt only',exact=False)).to_be_checked()
      await page.get_by_label('GSTIN',exact=True).fill('not-a-gstin')
      await page.get_by_role('button',name='Save billing settings').click()
      await expect(page.get_by_text('Enter a valid 15-character GSTIN.',exact=True)).to_be_visible()
      assert store['business_billing_settings'][0]['gstin']=='06AAACM1234A1ZC'
      await page.set_viewport_size({'width':360,'height':780})
      await page.screenshot(path=str(OUTPUT/'billing-mobile.png'))
      assert await page.evaluate('document.documentElement.scrollWidth<=window.innerWidth')
      # Missing backend state must disable actions, not look like an empty inbox.
      missing=True
      await page.get_by_role('button',name='customer',exact=True).click()
      await expect(page.get_by_text('Human support messages and callback requests are not switched on yet.',exact=False)).to_be_visible()
      await expect(page.get_by_role('button',name='Request callback',exact=True)).to_be_disabled()
      await page.get_by_role('button',name='support',exact=True).click()
      await expect(page.get_by_text('The support inbox is not switched on yet.',exact=False)).to_be_visible()
      await page.get_by_role('button',name='billing',exact=True).click()
      await expect(page.get_by_text('Business and tax settings are not switched on yet',exact=False)).to_be_visible()
      await expect(page.get_by_role('button',name='Save billing settings')).to_be_disabled()
      await page.screenshot(path=str(OUTPUT/'missing-billing-mobile.png'))
      assert not errors,errors
      (OUTPUT/'result.json').write_text(json.dumps({'result':'passed','page_errors':errors,
          'intercepted_data_calls':len(calls),'messages':len(store['support_messages']),
          'callbacks':store['support_callback_requests'],'billing':store['business_billing_settings'],
          'production_writes':0},indent=2))
      print('PASS: real billing/customer/admin controls; all data in memory; zero production writes; no page errors.')
      await browser.close()

try:
    asyncio.run(main())
finally:
    HARNESS.unlink(missing_ok=True)
