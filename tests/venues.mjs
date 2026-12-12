import {chromium} from 'playwright-core'
import {mkdir} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {district} from './district.mjs'
import {createLife,validLife} from '../src/life.js'
import {createLocalStore} from '../src/local.js'

const world=district(2026)
const profile=createLife({name:'小荷',age:25,year:2026,family:'独自生活'},world)
const store=createLocalStore(s=>validLife(s,world),null)
const play={
 mixc:async (_,page)=>{
   for(let i=0;i<5;i++)await page.locator('dialog.mixc-rink [data-skate="target"]:enabled').click()
 },
 market:async click=>{for(let i=0;i<6;i++)await click('[data-stitch="'+i+'"]');await click('[data-check]')},
 hefang:async click=>{for(let i=0;i<11;i++)await click('[data-craft="sector:'+i%8+'"]')},
 in77:async click=>{for(const i of [0,2,4])await click('[data-craft="color:'+i+'"]')},
 damanong:async click=>{for(const n of [200,200,100])await click('[data-grams="'+n+'"]');await click('[data-check]')},
 station:async click=>{await click('[data-next]');await click('[data-next]');await click('[data-check]')},
 hutang:async click=>{for(const i of [0,7,12,3])await click('[data-craft="drawer:'+i+'"]')},
 theatre:async (click,page)=>{
   for(const n of '1356532')await page.keyboard.press(n)
   await page.locator('dialog.piano[data-state="won"]').waitFor()
   await click('[data-piano="exit"]')
 },
 fengshan:async click=>{for(const n of [0,2,1])await click('[data-stone="'+n+'"]')},
 wushan:async (click,page)=>{await page.locator('[data-focus]').evaluate(el=>{el.value=64;el.dispatchEvent(new Event('input',{bubbles:true}))});await click('[data-shoot]')},
 sun:async click=>{await click('[data-shoot][data-ready="1"]')},
 hubin:async click=>{for(const n of [0,1,2])await click('[data-pull="'+n+'"]')}
}
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
await mkdir('test-results',{recursive:true})
const errors=[]
const online=process.env.VENUE_URL,phone=!!process.env.PHONE
const page=await browser.newPage({offline:!online,viewport:phone?{width:390,height:844}:{width:1090,height:760},isMobile:phone,hasTouch:phone})
if(online)await page.route('**/*',route=>{
  const req=route.request()
  if(req.method()==='GET'&&new URL(req.url()).origin===new URL(online).origin)return route.continue()
  errors.push('Unexpected request '+req.method())
  return route.abort()
})
page.setDefaultTimeout(35000)
page.on('pageerror',e=>errors.push(e.message))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,420))})
const click=s=>page.locator(s+':visible').first().click()
const cmd=id=>click('[data-do="'+id+'"]')
const save=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('dream_world.save.auto')).data)
const shot=name=>page.screenshot({path:'test-results/'+(phone?'mobile-':'')+name+'.jpg',quality:91})
let site
try{
 await page.goto(online||pathToFileURL(resolve('offline/人间漫游-杭州.html')).href)
 for(const id of (process.argv.length>2?process.argv.slice(2):Object.keys(play))){
   site=id
   console.log('Enter',id)
   profile.pos=world.places[id].curb
   const json=store.exportJSON(profile)
   await page.evaluate(text=>localStorage.setItem('dream_world.save.1',text),json)
   await cmd('saves');await cmd('load:1');await cmd('yes');await cmd('interact')
   await page.locator('#spots .focal:visible').waitFor()
   assert.equal(await page.locator('.touchpoint:visible').count(),3)
   await shot(id+'-room')
   await cmd('spot:1')
   await page.locator('dialog[open]').waitFor()
   const photo=page.locator('dialog[open] img.oview')
   if(await photo.count())assert.ok(await photo.evaluate(el=>el.complete&&el.naturalWidth>0),'显示玩法前应已加载实景')
   await shot(id+'-play')
   await play[id](click,page)
   await page.locator('dialog[open]').waitFor({state:'detached'})
   const s=await save()
   assert.equal(s.rounds?.[world.places[id].room],1)
   if(id==='theatre'){
     assert.equal(s.minute,profile.minute+25)
     assert.equal(s.energy,profile.energy-3)
     assert.match(s.journal[0],/在杭州大剧院演奏了《钱塘夜曲》/)
   }
   if(id==='hefang'&&s.rounds.market)assert.equal(s.bag.silk,0)
   if(id==='in77'&&s.rounds.hefang)assert.equal(s.bag.umbrella,0)
   Object.assign(profile,s)
   if(id==='hubin')await cmd('stop')
   else await cmd('leave')
   await cmd('interact')
   await cmd('spot:1')
   await page.locator('dialog[open]').waitFor()
   if(id==='theatre'){
     await click('[data-piano="demo"]')
     await page.locator('dialog.piano[data-state="playing"]').waitFor()
   }
   await page.keyboard.press('Escape')
   await page.locator('dialog[open]').waitFor({state:'detached'})
   assert.equal((await save()).rounds[world.places[id].room],1)
   if(id==='theatre')assert.deepEqual((await save()).journal,s.journal)
   await cmd('leave')
   console.log('PASS',id,s.money,s.minute)
 }
 assert.deepEqual(errors,[])
} catch(e){
  console.log(site,errors,await page.locator('body').innerText())
  await shot('venue-failure')
  throw e
} finally{await browser.close()}
