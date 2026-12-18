"""Run from repo root: python tests/browser_test.py (requires playwright + chromium). Mock server verifies UI, not PostgreSQL."""
import json, threading, functools, copy, os
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright, expect
root=Path(__file__).resolve().parents[1]/'public'
url='https://retail-flow.test/'
def static(route):
 name=route.request.url.removeprefix(url).split('?')[0] or 'index.html'
 f=root/name
 if f.is_file():route.fulfill(path=f,content_type={'html':'text/html','js':'application/javascript','css':'text/css'}[f.suffix[1:]])
 else:route.fulfill(status=404,body='not found')
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
 ctx=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
 ctx.route(url+'**',static);page=ctx.new_page(); errors=[]; page.on('pageerror',lambda e: errors.append(str(e)));page.goto(url)
 expect(page.locator('#nextName')).to_have_text('Vendedor 1')
 page.locator('#assign').click();expect(page.locator('#nextName')).to_have_text('Vendedor 2')
 page.get_by_role('button',name='Finalizar',exact=True).click();page.locator('#choice').select_option('sale');page.locator('#confirm').click()
 expect(page.locator('#queueList .person').last).to_contain_text('Vendedor 1')
 page.locator('#queueList .person').first.get_by_role('button',name='Pausa').click();page.locator('#choice').select_option('Fuera de jornada');page.locator('#confirm').click();expect(page.locator('#nextName')).to_have_text('Vendedor 3')
 page.get_by_role('button',name='Equipo',exact=True).click();page.locator('#newShift').click();page.locator('#confirm').click();page.get_by_role('button',name='Turnos',exact=True).click();expect(page.locator('#awayList')).to_contain_text('Vendedor 2')
 page.reload();expect(page.locator('#nextName')).to_have_text('Vendedor 3');page.locator('#awayList').get_by_role('button',name='Disponible').click();expect(page.locator('#queueList .person').last).to_contain_text('Vendedor 2')
 page.locator('#skip').click();page.locator('#confirm').click();expect(page.locator('#nextName')).to_have_text('Vendedor 4')
 assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
 page.get_by_role('button',name='Equipo',exact=True).click();page.locator('#newName').fill('<img src=x onerror=alert(1)>');page.locator('#addForm button').click();expect(page.locator('#teamList')).to_contain_text('<img src=x onerror=alert(1)>');assert page.locator('#teamList img').count()==0
 assert not errors,errors
 # Simulated two independent clients; mock implements version check (not SQL execution).
 shared={'version':0,'state':page.evaluate('blank()')}; shared['state']['team'][0]['name']='Kartick';shared['state']['team'][1]['name']='Felipa'; writes=[]
 def rpc(route):
  body=route.request.post_data_json; name=route.request.url.split('/')[-1]; conflict=False
  if name=='rf_apply':
   writes.append(body)
   if body['p_version']!=shared['version']:conflict=True
   else:
    a=body['p_action']; assert a['type']=='assign';s=shared['state'];assert s['queue'][0]==a['id'];s['queue'].pop(0);s['busy'].append({'id':a['id'],'at':'2026-12-17T15:00:00.000Z'});s['team'][0]['served']+=1;shared['version']+=1
  route.fulfill(json={**shared,'conflict':conflict,'protocol':132},headers={'access-control-allow-origin':'*'})
 def connect():
  c=browser.new_context(viewport={'width':390,'height':844});c.route(url+'**',static);q=c.new_page();q.route('https://demo.supabase.co/rest/v1/rpc/**',rpc);q.goto(url);q.get_by_role('button',name='Equipo',exact=True).click();q.locator('#endpoint').fill('https://demo.supabase.co');q.locator('#publicKey').fill('sb_publishable_fake');q.locator('#roomToken').fill('00000000-0000-4000-8000-000000000001');q.locator('#connect').click();expect(q.locator('#nextName')).to_have_text('Kartick');return q
 a=connect();b=connect(); # use explicit captured stale version to simulate concurrent write deterministically
 a.locator('#assign').click();expect(a.locator('#nextName')).to_have_text('Felipa')
 b.evaluate("version=0; state=blank(); online=true; dispatch({type:'assign',id:'vendedor-1'})")
 expect(b.locator('#notice')).to_contain_text('Otro dispositivo');expect(b.locator('#nextName')).to_have_text('Felipa');assert shared['version']==1 and len(shared['state']['busy'])==1
 assert all('p_state' not in x for x in writes)
 browser.close()
print('PASS: mobile layout, assignment, finish, pause, reset, persistence, skip, escaped HTML, mocked version conflict')
