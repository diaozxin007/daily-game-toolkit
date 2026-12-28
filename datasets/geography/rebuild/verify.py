from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as p:
 b=p.chromium.launch(channel='chrome',headless=True)
 page=b.new_page(offline=True);errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.set_default_timeout(4000)
 page.goto(Path('geo/index.html').resolve().as_uri())
 def count():return page.locator('tbody tr').count()
 print(count(),errors)
 assert count()==193
 assert page.evaluate('Array.from(document.images).every(i=>i.naturalWidth>0)')
 for f,val,num in [('filter','island_country',46),('filter','multi',6),('region','Asia',47),('language','zh',None),('color','red',None)]:
  page.select_option('#'+f,val)
  print(val,count())
  assert count()==num if num else count()>0
  page.select_option('#'+f,'')
 page.fill('#q','CNY');print('CNY',count());assert count()==1
 assert page.locator('html').get_attribute('lang')=='en'
 page.click('#switch')
 assert count()==1 and page.locator('html').get_attribute('lang')=='zh-CN'
 page.locator('tbody tr').first.click()
 assert '货币' in page.inner_text('#info')
 page.keyboard.press('Escape')
 page.click('#switch')
 assert count()==1
 page.locator('tbody tr').first.click()
 assert 'Currencies' in page.inner_text('#info')
 assert 'Beijing' in page.inner_text('#info') and 'Asia/Shanghai' in page.inner_text('#info')
 page.keyboard.press('Escape');page.fill('#q','')
 page.locator('th').nth(6).click()
 assert 'IND' in page.locator('tbody tr').first.inner_text()
 page.set_viewport_size({'width':390,'height':844})
 assert page.evaluate('document.documentElement.scrollWidth<=390')
 page.fill('#q','Nairobi');assert count()==1
 assert page.locator('html').get_attribute('lang')=='en'
 page.click('#switch')
 assert count()==1 and page.locator('html').get_attribute('lang')=='zh-CN'
 page.locator('tbody tr').first.click()
 assert '货币' in page.inner_text('#info')
 page.keyboard.press('Escape')
 page.click('#switch')
 assert count()==1
 page.locator('tbody tr').first.click()
 assert 'Currencies' in page.inner_text('#info')
 assert 'KES' in page.inner_text('#info')
 assert not errors,errors
 print('OK')
 b.close()
