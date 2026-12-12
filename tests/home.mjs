import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {readFile,mkdir} from 'node:fs/promises'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {serve} from '../tools/serve.mjs'
import {template,planFor} from '../src/home/design.js'
import {firstFit} from '../src/home/plans.js'

const file=pathToFileURL(resolve('offline/人间漫游-杭州.html')).href
const server=await serve(),origin='http://127.0.0.1:'+server.address().port
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
const errors=[]
await mkdir('test-results',{recursive:true})
async function run(phone){
  const page=await browser.newPage({offline:!phone,viewport:phone?{width:390,height:844}:{width:1360,height:850},isMobile:phone,hasTouch:phone,acceptDownloads:true})
  page.setDefaultTimeout(16000)
  const requests=[]
  page.on('request',r=>{
    requests.push(r.url())
    if(r.method()!=='GET'||r.url()!==file&&!r.url().startsWith(origin+'/'))errors.push(r.url())
  })
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,400))})
  const edit=k=>page.locator('button[data-edit="'+k+'"]:visible').first()
  const tap=locator=>phone?locator.tap():locator.click()
  const control=k=>tap(page.locator('button[data-do="'+k+'"]:visible').first())
  const hit=k=>tap(edit(k))
  const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('dream_world.save.auto')).data)
  const total=async n=>assert.equal(await page.locator('.design footer strong').textContent(),'¥'+n)
  const screen=async label=>page.screenshot({path:'test-results/'+(phone?'mobile-':'desktop-')+label+'.jpg',quality:92})
  const selected=async id=>assert.equal(await edit(id).getAttribute('aria-pressed'),'true',id)
  try{
    await page.goto(phone?origin:file)
    await control('create');await control('new')
    const before=await saved()
    assert.equal(before.homes,undefined)
    assert.ok(!requests.some(r=>r.includes('/editor-')))
    await control('design')
    await selected('plan:studio')
    if(phone)assert.ok(requests.some(r=>r.includes('/editor-')))
    await hit('plan:couple');await screen('home-editor')
    await hit('plan:family');await hit('undo');await selected('plan:couple')
    await hit('redo');await selected('plan:family')
    await total(0)
    await hit('clear');await hit('undo')
    await hit('tab:surfaces')
    await hit('room:living');await hit('floor:1')
    await hit('room:master');await hit('wall:4')
    await total(36)
    await hit('room:living');await selected('floor:1');await selected('wall:0')
    await hit('tab:goods');await hit('add:lamp')
    await total(56)
    if(phone)await hit('rotate')
    else await page.keyboard.press('r')
    await hit('furniture:2');await hit('remove');await total(36)
    await hit('undo');await total(56)
    await hit('flat')
    const box=await page.locator('.design canvas').boundingBox()
    const d=template('family'),l=planFor(d),lamp=firstFit(l,d.items,'lamp','living')
    const unit=Math.max((l.width+.28)/box.width,(l.depth+.38)/box.height)*(box.width<550?1.065:1.12)
    const project=(x,z)=>({x:box.x+box.width/2+(x-l.width/2)/unit,y:box.y+box.height/2+(z-l.depth/2)/unit})
    const start=project(lamp.x,lamp.z)
    const cdp=await page.context().newCDPSession(page)
    async function drag(from,to){
      if(phone){
        for(const [type,touchPoints] of [['touchStart',[from]],['touchMove',[to]],['touchEnd',[]]]){
          await cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
        }
      }else{
        await page.mouse.move(from.x,from.y);await page.mouse.down()
        await page.mouse.move(to.x,to.y,{steps:4});await page.mouse.up()
      }
    }
    await drag(start,project(4.77,6.33)) // coffee table
    await page.locator('.design-toast:visible').waitFor()
    await drag(start,project(6.65,5.75))
    await screen('home-drag')
    await hit('save');await hit('cancel')
    assert.deepEqual(await saved(),before)
    await hit('exit');await hit('cancel');await hit('save');await hit('pay')
    await page.locator('[data-do=leave]:visible').first().waitFor()
    await screen('home-lived-in')
    const applied=await saved(),home=applied.homes.home
    assert.equal(applied.money,before.money-56)
    assert.equal(home.layout,'family')
    assert.equal(home.finishes.living.floor,1)
    assert.equal(home.finishes.master.wall,4)
    const item=home.items.at(-1)
    assert.equal(item.kind,'lamp')
    assert.equal(item.finish,2);assert.equal(item.r,1)
    assert.ok(Math.hypot(item.x-6.65,item.z-5.75)<.1,JSON.stringify(item))
    // Take a nap by tapping the double bed in the saved three-bedroom flat.
    const {width,height}=page.viewportSize()
    const metre=width/Math.max(l.width*1.14,width/height*(l.depth+3.1)*1.23)
    const bedX=width/2+(1.63-l.width/2)*metre
    const bedY=height/2+((1.22-l.depth/2-.12)*Math.sin(1.01)+(1.45-.54)*Math.cos(1.01))*metre
    if(phone)await page.touchscreen.tap(bedX,bedY)
    else await page.mouse.click(bedX,bedY)
    await page.locator('#shade[data-menu=furniture]:visible').waitFor()
    assert.match(await page.locator('#panel').innerText(),/小睡一会儿/)
    await control('act:0');await control('close')
    const rested=await saved()
    assert.equal(rested.minute,applied.minute+50)
    await control('interact');await control('design:home')
    await selected('plan:family');await total(0)
    assert.ok(await edit('save').isDisabled())
    await hit('plan:studio');await total(60)
    await hit('exit');await hit('discard')
    assert.deepEqual(await saved(),rested)
    await page.reload();await control('load:auto')
    await control('design')
    await selected('plan:family')
    await hit('tab:goods');await hit('piece:'+item.id);await selected('furniture:2')
    await hit('exit')
    assert.deepEqual((await saved()).homes,applied.homes)
    if(!phone){
      await control('saves')
      const waiting=page.waitForEvent('download');await control('export')
      const path=await (await waiting).path()
      const record=JSON.parse(await readFile(path,'utf8'))
      assert.deepEqual(record.data.homes,applied.homes)
      record.data.money=5
      const upload=page.waitForEvent('filechooser')
      await control('import')
      await (await upload).setFiles({name:'low-budget.save.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(record))})
      await control('yes')
      await control('design')
      await hit('plan:couple');await hit('save')
      assert.match(await page.locator('.design-overlay').innerText(),/还差 ¥115/)
      assert.equal(await edit('pay').count(),0)
      await hit('cancel');await hit('exit');await hit('discard')
      assert.deepEqual(await saved(),record.data)
    }
    console.log(phone?'Mobile static':'Offline desktop','home design, drag, collision, undo, persistence passed')
  }catch(e){
    await screen('home-failure')
    console.log(await page.locator('body').innerText(),errors)
    throw e
  }finally{await page.close()}
}
try{await run(false);await run(true);assert.deepEqual(errors,[])}
finally{await browser.close();server.close()}
