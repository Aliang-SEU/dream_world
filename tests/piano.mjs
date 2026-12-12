// node tests/piano.mjs                     Offline single-file release
// PIANO_URL=http://127.0.0.1:4173/ node tests/piano.mjs
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright-core'

const url = new URL(process.env.PIANO_URL || pathToFileURL(resolve('offline/人间漫游-杭州.html')))
url.hash = 'piano'
const scale = [60,62,64,65,67,69,71,72]
const song = [...'1356532'].map(n => scale[n-1])
const allKeys = Array.from({length:37}, (_,i) => i+48)
const numberOrder = (a,b) => a-b

// Play the exposed part of each white key even when a black key overlaps
// the centre of its bounding box. Deliberately do not scroll hidden octaves.
async function contact(button) {
  return button.evaluate(el => {
    const r = el.getBoundingClientRect()
    for (const fy of [.82,.65,.42,.22]) {
      for (const fx of [.5,.35,.65]) {
        const x = r.left + fx*r.width, y = r.top + fy*r.height
        if (el.contains(document.elementFromPoint(x,y))) return {x,y}
      }
    }
    throw Error('琴键无法点到 MIDI '+el.dataset.midi)
  })
}

async function exercise(browser, name, width, height, mobile) {
  const page = await browser.newPage({
    viewport:{width,height}, isMobile:mobile, hasTouch:mobile, offline:url.protocol==='file:'
  })
  page.setDefaultTimeout(12000)
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type()==='error') errors.push(m.text().slice(0,300)) })
  const root = page.locator('dialog.piano[open]')
  const keys = root.locator('button[data-midi]')
  const note = midi => root.locator('button[data-midi="'+midi+'"]')
  const command = id => root.locator('[data-piano="'+id+'"]:visible')
  const tap = locator => mobile ? locator.tap() : locator.click()
  const action = id => tap(command(id))
  const attr = (key,value) => page.locator('dialog.piano[open][data-'+key+'="'+value+'"]').waitFor()
  const progress = n => attr('progress',n)
  const state = v => attr('state',v)
  const active = async (className, expected) => {
    const actual = await root.locator('button[data-midi].'+className)
      .evaluateAll(els => els.map(e=>Number(e.dataset.midi)))
    assert.deepEqual(actual.sort(numberOrder),expected, name+' '+className)
  }
  const noSave = async () => {
    const slots = await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('dream_world.save.')))
    assert.deepEqual(slots,[], '直接访问钢琴页不应创建游戏存档')
  }
  const start = async () => {
    await root.waitFor()
    assert.equal(await root.count(),1)
    await attr('mode','practice')
    await attr('song-index',0)
    await state('idle')
    await progress(0)
    assert.match(await root.locator('h2').innerText(),/钱塘夜曲/)
    const notes = await keys.evaluateAll(els=>els.map(el=>Number(el.dataset.midi)))
    assert.deepEqual(notes.sort(numberOrder),allKeys)
    await active('pressed',[])
    await active('target',[60])
    for (const midi of scale) await contact(note(midi))
    await noSave()
  }
  const exit = async () => {
    await action('exit')
    await root.waitFor({state:'hidden'})
    await page.locator('button[data-do="piano"]:visible').waitFor()
    await noSave()
  }
  const playNote = async midi => {
    const {x,y} = await contact(note(midi))
    if (mobile) await page.touchscreen.tap(x,y)
    else await page.mouse.click(x,y)
  }
  const choose = async index => {
    await action('library')
    const choices = page.locator('[data-song]:visible')
    await choices.first().waitFor()
    const ids = await choices.evaluateAll(els=>els.map(el=>Number(el.dataset.song)))
    assert.deepEqual(ids.sort(numberOrder),[0,1,2,3,4,5])
    await tap(page.locator('[data-song="'+index+'"]:visible'))
    await attr('song-index',index)
    await progress(0)
    await state('idle')
  }

  async function composeAndReplay() {
    const library = page.locator('dialog.piano-library[open]')
    const edit = id => library.locator('[data-lib="'+id+'"]').click()
    const saved = () => page.evaluate(() =>
      JSON.parse(localStorage.getItem('dream_world.piano.compositions.v1') || '[]'))
    const title = '荷塘晚风', notation = '2 4 | 6 - 8', tempo = 104
    const custom = library.locator('[data-song="6"]')
    const ready = async () => {
      await library.waitFor({state:'hidden'})
      await attr('mode','practice')
      await attr('song-index',6)
      await state('idle')
      await progress(0)
      assert.equal(await root.locator('h2').innerText(),title)
      assert.match(await root.locator('.pn-credit').innerText(),/104/)
      await active('target',[62])
      await noSave()
    }

    await action('library')
    await edit('write')
    await library.locator('[name=title]').fill(title)
    await library.locator('[name=tempo]').fill(String(tempo))
    const input = library.locator('[name=notation]')
    for (const [invalid,hint] of [['1 9 3',/1 到 8/],['- 2',/先写一个音/]]) {
      await input.fill(invalid)
      await edit('save')
      assert.match(await library.locator('[role=status]').innerText(),hint)
      assert.equal(await input.inputValue(),invalid)
      assert.deepEqual(await saved(),[])
      await noSave()
    }
    await input.fill(notation)
    assert.match(await library.locator('.pl-measure').innerText(),/4 音\s+5 拍/)
    await edit('save')
    await ready()
    const records = await saved()
    assert.equal(records.length,1)
    assert.match(records[0].id,/^own-/)
    assert.deepEqual(records[0],{id:records[0].id,title,tempo,notation})

    // A fresh page must reconstruct the score from local notation alone.
    await page.reload()
    await start()
    await action('library')
    assert.equal(await custom.locator('b').innerText(),title)
    await custom.click()
    await ready()
    for (const [i,digit] of [...'2468'].entries()) {
      await active('target',[scale[digit-1]])
      await page.keyboard.press(digit)
      await progress(i+1)
    }
    await state('won')
    await noSave()

    // Cancelling must preserve the score. Deleting the active selection
    // should immediately return to the first built-in exercise.
    await action('library')
    const remove = library.locator('[data-delete="6"]')
    await remove.click()
    await edit('back')
    assert.deepEqual(await saved(),records)
    assert.equal(await custom.getAttribute('aria-pressed'),'true')
    await remove.click()
    await edit('confirm')
    await library.waitFor({state:'hidden'})
    await start()
    assert.deepEqual(await saved(),[])
    await choose(0)
    await noSave()
    console.log('PASS piano 自编曲校验、保存、刷新、演奏和删除回退')
  }

  try {
    await page.goto(url.href)
    await start()

    // A wrong note must not consume the first beat. Reset a partial take.
    await playNote(62)
    await progress(0)
    await active('target',[60])
    await playNote(60)
    await progress(1)
    await active('target',[64])
    await action('reset')
    await progress(0)
    await active('target',[60])

    await action('demo')
    await state('playing')
    // A bass note can be outside the octave shown on a narrow screen.
    await root.locator('button[data-midi].pressed').first().waitFor({state:'attached'})
    await action('demo')
    await state('paused')
    await active('pressed',[])
    await progress(0)
    await action('demo')
    await state('playing')
    // Let one demonstration finish on its own, interrupt the other two.
    if (mobile) await action('reset')
    await state('idle')
    await progress(0)
    await active('pressed',[])
    await active('target',[60])

    await choose(5)
    assert.match(await root.locator('h2').innerText(),/江南听雨/)
    await active('target',[69])
    await playNote(69)
    await progress(1)
    await active('target',[67])
    if (!mobile) {
      await choose(1)
      // The first two notes of Twinkle are identical. Activate both before
      // the timed release of the first accessibility click.
      await note(60).evaluate(key=>{key.click();key.click()})
      await progress(2)
      await active('target',[67])
    }
    await choose(0)
    assert.match(await root.locator('h2').innerText(),/钱塘夜曲/)

    await action('free')
    await attr('mode','free')
    await active('target',[])
    const pedal = command('sustain')
    const initial = await pedal.getAttribute('aria-pressed')
    assert.ok(['true','false'].includes(initial))
    await action('sustain')
    assert.equal(await pedal.getAttribute('aria-pressed'),initial==='false'?'true':'false')
    await action('sustain')
    assert.equal(await pedal.getAttribute('aria-pressed'),initial)

    if (mobile) {
      const session = await page.context().newCDPSession(page)
      const touches = await Promise.all([60,64,67].map(async (midi,id)=>({
        ...await contact(note(midi)), id:id+1
      })))
      await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:touches})
      await active('pressed',[60,64,67])
      await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
      await session.detach()
      await active('pressed',[])
      await action('lower')
      assert.ok(await command('lower').isDisabled())
      await playNote(48)
      await action('higher')
      if (width < 600) await action('higher')
      assert.ok(await command('higher').isDisabled())
      await playNote(84)
    } else {
      for (const mapping of ['12345678','asdfghjq']) {
        for (const [i,key] of [...mapping].entries()) {
          await page.keyboard.down(key)
          await active('pressed',[scale[i]])
          await page.keyboard.up(key)
        }
      }
      for (const digit of '135') await page.keyboard.down(digit)
      await active('pressed',[60,64,67])
      await page.keyboard.up('3')
      await active('pressed',[60,67])
      await page.keyboard.up('1')
      await page.keyboard.up('5')
      await page.keyboard.down('Shift')
      await page.keyboard.down('a')
      await active('pressed',[61])
      await page.keyboard.up('a')
      await page.keyboard.up('Shift')
      await page.keyboard.down('Space')
      assert.equal(await pedal.getAttribute('aria-pressed'),'true')
      await page.keyboard.up('Space')
      assert.equal(await pedal.getAttribute('aria-pressed'),initial)
      const black = await contact(note(61))
      await page.mouse.move(black.x,black.y)
      await page.mouse.down()
      await active('pressed',[61])
      await page.mouse.up()
    }
    await active('pressed',[])
    await progress(0)

    await action('practice')
    await attr('mode','practice')
    for (const [i,midi] of song.entries()) {
      await active('target',[midi])
      if (mobile) await playNote(midi)
      else await page.keyboard.press(String(scale.indexOf(midi)+1))
      await progress(i+1)
    }
    await state('won')
    assert.equal(await root.count(),1)
    await noSave()
    await action('reset')
    await state('idle')
    await progress(0)
    if (!mobile) await composeAndReplay()
    await exit()

    // Reopen in the same document, including an exit during playback.
    for (const demo of [true,false]) {
      await tap(page.locator('button[data-do="piano"]:visible'))
      await start()
      if (demo) {
        await action('demo')
        await state('playing')
      } else {
        await playNote(60)
        await progress(1)
      }
      await exit()
    }
    assert.deepEqual(errors,[])
    console.log('PASS piano',name,width+'×'+height)
  } catch (error) {
    console.error(name,errors,await page.locator('dialog.piano').evaluateAll(items=>items.map(d=>({
      state:{...d.dataset},text:d.innerText.slice(0,450)
    }))))
    throw error
  } finally {
    await page.close()
  }
}

const browser = await chromium.launch({
  executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']
})
try {
  await exercise(browser,'桌面',1360,850,false)
  await exercise(browser,'手机竖屏',390,844,true)
  await exercise(browser,'手机横屏',844,390,true)
} finally {
  await browser.close()
}
