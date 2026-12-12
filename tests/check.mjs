import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {readFile,mkdir} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {serve} from '../tools/serve.mjs'
import {district} from './district.mjs'
const world=district(2026)
const source=pathToFileURL(resolve('offline/人间漫游-杭州.html')).href
const errors=[],server=await serve(),origin='http://127.0.0.1:'+server.address().port
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
await mkdir('test-results',{recursive:true})
async function test(phone){
  const page=await browser.newPage({offline:!phone,viewport:phone?{width:390,height:844}:{width:1280,height:800},isMobile:phone,hasTouch:phone,acceptDownloads:true})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))})
  const req=[]
  page.on('request',r=>{req.push(r.url());if(r.method()!=='GET'||r.url()!==source&&!r.url().startsWith(origin+'/'))errors.push(r.url())})
  page.setDefaultTimeout(26000)
  const locator=(n,root='')=>page.locator(root+' button[data-do="'+n+'"]:visible').first()
  const click=async(n,root='')=>{await locator(n,root).click()}
  const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('dream_world.save.auto'))?.data)
  const arrive=async id=>{
    await click('guide')
    await click('place:'+id,'#panel')
    if(await locator('go:'+id).isVisible())await click('go:'+id)
    await page.locator('[data-do=stop]').waitFor({state:'hidden',timeout:45000})
    assert.deepEqual((await saved()).pos,world.places[id].curb,'抵达 '+id)
  }
  const shot=n=>page.screenshot({path:'test-results/'+(phone?'mobile':'desktop')+n+'.jpg',quality:88})
  const waitRoom=async()=>{await locator('leave').waitFor();await page.waitForTimeout(180)}
  try{
    await page.goto(phone?origin:source)
    await locator('create').waitFor();await shot('intro')
    console.log(phone?'mobile':'desktop','landing',await page.evaluate(()=>window.dreamStats()))
    if(phone)assert.ok(!req.some(r=>r.includes('interiors-')))
    await click('album')
    await page.waitForFunction(()=>document.querySelector('.fullpic')?.naturalWidth>900)
    await click('pNext');await click('pPlus');await click('pClose')
    await click('guide');await click('place:in77','#panel')
    await page.waitForFunction(()=>window.dreamStats().facades.includes('in77'))
    await click('photo:in77');await click('pClose');await click('close')
    await click('create');await page.fill('#name','桐桐')
    await click('family:1');await click('new')
    assert.equal((await saved()).name,'桐桐')
    assert.deepEqual((await saved()).pos,world.places.home.curb)
    await click('interact');await waitRoom()
    if(phone)assert.ok(req.some(r=>r.includes('room-')))
    await click('interact');await click('act:0');await click('close');await click('leave')
    assert.ok((await saved()).bond>30)
    await click('ride:bike')
    if(phone){
      const {x,y,width,height}=await page.locator('#stick').boundingBox()
      const cdp=await page.context().newCDPSession(page)
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x+width-6,y:y+height/2}]})
      await page.waitForTimeout(850)
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
      await click('ride:walk')
      const ridden=(await saved()).pos
      assert.ok(ridden[0]>world.places.home.curb[0]&&world.project(ridden).d<2.5)
      await page.reload();await click('load:auto');assert.deepEqual((await saved()).pos,ridden)
      await shot('ride')
      return
    }
    await click('bus');await click('ticket:in77')
    await page.locator('[data-do=stop]').waitFor({state:'hidden',timeout:45000})
    assert.deepEqual((await saved()).pos,world.places.in77.curb)
    await click('interact');await waitRoom();await shot('in77');await click('interact')
    await click('act:0');await click('again');await click('act:0');await click('close');await click('leave')
    assert.equal((await saved()).skill,2)
    await click('saves');await click('save:1');await click('close')
    await click('ride:ebike')
    await arrive('plot');await click('act:2');await click('yes')
    assert.equal((await saved()).house,'house')
    await click('design:plot')
    const edit=k=>page.locator('[data-edit="'+k+'"]:visible').first().click()
    await edit('plan:studio');await edit('save');await edit('pay');await waitRoom()
    assert.equal((await saved()).homes.plot.layout,'studio')
    await click('leave');await click('interact');await click('visitPlot');await waitRoom()
    await click('interact');await click('act:2');await click('yes');await click('close')
    assert.equal((await saved()).house,'')
    assert.equal((await saved()).homes.plot,undefined)
    assert.equal(await locator('leave').isVisible(),false)
    await click('saves');await click('load:1');await click('yes')
    assert.deepEqual((await saved()).pos,world.places.in77.curb)
    await arrive('hubin');await click('interact');await waitRoom();await click('interact')
    await click('story:hangzhou.lake');await click('act:0');await click('close')
    assert.equal((await saved()).photo,true);await click('leave')
    await click('ride:ebike');await arrive('hefang');await click('interact');await waitRoom()
    await click('interact');await click('story:hangzhou.umbrella');await click('act:1');await click('close');await click('leave')
    await click('menu');await click('workshop')
    const custom=JSON.parse(await readFile('examples/umbrella.json','utf8'))
    custom.id='hangzhou.test';custom.title='我的故事'
    const pick=page.waitForEvent('filechooser');await click('add')
    await (await pick).setFiles({name:'custom.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(custom))})
    await locator('drop:hangzhou.test').waitFor();await click('close')
    await click('saves')
    const onDownload=page.waitForEvent('download');await click('export');const file=await (await onDownload).path()
    assert.deepEqual(JSON.parse(await readFile(file,'utf8')).data,await saved())
    const upload=page.waitForEvent('filechooser');await click('import');await (await upload).setFiles(file);await click('yes')
    await page.reload();await click('load:auto');assert.equal((await saved()).finished.length,2)
    await click('interact');await waitRoom();await click('interact');await locator('story:hangzhou.test').waitFor()
    await click('close');await click('leave')
    for(const id of ['hutang','theatre']){
      await arrive(id);await click('interact');await waitRoom();await shot(id);await click('leave')
    }
    await click('menu');await click('sleep');await click('yes');assert.equal((await saved()).day,2)
    console.log('Desktop round trip passed')
  }catch(e){
    await shot('failure');console.error('Failure',e,await page.locator('body').innerText(),errors);throw e
  }finally{await page.close()}
}
try{await test(false);await test(true);assert.deepEqual(errors,[]);console.log('Offline, static HTTP, on-demand room loading and touch passed')}
finally{await browser.close();server.close()}
