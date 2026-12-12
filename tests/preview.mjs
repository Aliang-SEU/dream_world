import { chromium } from 'playwright-core'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const chrome=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
  const phone=process.argv[2]==='phone'
  const page=await chrome.newPage({offline:true,viewport:phone?{width:390,height:844}:{width:1360,height:850},hasTouch:phone,isMobile:phone})
  page.setDefaultTimeout(9000)
  page.on('pageerror',e=>console.log(e))
  page.on('console',m=>console.log(m.text().slice(0,350)))
  const shot=async name=>{await page.waitForTimeout(750);await page.screenshot({path:'预览/'+(phone?'手机-':'')+name+'.jpg',quality:91});console.log(name,await page.evaluate(()=>window.dreamStats?.()))}
  await page.goto(pathToFileURL(resolve('offline/人间漫游-杭州.html')).href)
  await shot('开局')
  const click=s=>page.locator('button[data-do="'+s+'"]:visible').first().click()
  await click('create');await click('new');await shot('采荷')
  await click('interact');await shot('室内');await click('leave')
  await click('overview');await page.waitForTimeout(1200);await shot('俯瞰')
  await click('guide');await page.locator('#panel [data-do="place:in77"]').click();await page.waitForTimeout(900);await shot('湖滨')
}finally{await chrome.close()}
