import {build} from 'esbuild'
import {readFile,writeFile,mkdir,readdir,rm,copyFile} from 'node:fs/promises'
import {makeDistrict} from './src/world.js'
import {extendDistrict} from './src/sites.js'
import {parseStory} from './src/contributions.js'
const dir='data/hangzhou/shangcheng'
const json=async path=>JSON.parse(await readFile(path,'utf8'))
const raw=await json(dir+'/district.json')
const files=async sub=> (await Promise.all((await readdir(dir+'/'+sub)).filter(s=>s.endsWith('.json')).sort().map(s=>json(dir+'/'+sub+'/'+s)))).flat()
const authored={overlays:await files('overlays'),stories:await files('stories')}
const {data,replacements}=extendDistrict(raw,await json(dir+'/lots.json'),authored.overlays)
const ids=new Set(data.places.map(p=>p.id))
const stories=[await json('examples/umbrella.json'),...authored.stories].map(s=>parseStory(JSON.stringify(s),ids))
if(new Set(stories.map(s=>s.id)).size!==stories.length)throw Error('故事编号重复')
for(const year of data.years){
  const world=makeDistrict(data,year,replacements)
  for(const story of stories)if(story.years.includes(year)&&!world.places[story.place])throw Error(story.id+' 地点尚未开放')
}
const photos=(await Promise.all((await readdir('assets')).filter(x=>x.endsWith('-credits.json')).sort().map(name=>json('assets/'+name)))).flat()
const images=await Promise.all(photos.map(async p=>{
  const bytes=await readFile('assets/places/'+p.kind+'.jpg')
  if(bytes[0]!==255||bytes[1]!==216||!p.author||!p.license||!p.source)throw Error('请检查实景图及授权 '+p.kind)
  return {...p,file:'data:image/jpeg;base64,'+bytes.toString('base64')}
}))
const options=inline=>({entryPoints:['src/main.js'],bundle:true,minify:true,legalComments:'none',target:'es2020',plugins:[{
  name:'local-packs',setup(api){
    api.onResolve({filter:/^district:/},({path})=>({path,namespace:'catalog'}))
    api.onLoad({filter:/.*/,namespace:'catalog'},({path})=>({
      contents:JSON.stringify(path==='district:photos'?(inline?images:photos.map(p=>({...p,file:'./places/'+p.kind+'.jpg'}))):authored),loader:'json'
    }))
  }
}]})
const template=await readFile('src/index.html','utf8')
const css=(await Promise.all(['style','home/editor','cities/craft','cities/trade','cities/outings','cities/visits','cities/piano','cities/piano-library','cities/mixc-rink'].map(f=>readFile('src/'+f+'.css','utf8')))).join('\n')
const license=await readFile('node_modules/three/LICENSE','utf8')
const html=script=>template.replace('/*CSS*/',()=>css).replace('<!--SCRIPT-->',()=>script+'<!-- Three.js\n'+license+'-->')
await rm('dist',{force:true,recursive:true});await mkdir('offline',{recursive:true})
await build({...options(false),outdir:'dist',format:'esm',splitting:true,chunkNames:'parts/[name]-[hash]'})
await mkdir('dist/places',{recursive:true})
await Promise.all(photos.map(({kind})=>copyFile('assets/places/'+kind+'.jpg','dist/places/'+kind+'.jpg')))
await writeFile('dist/index.html',html('<script type="module" src="./main.js"></script>'))
const offline=await build({...options(true),format:'iife',write:false})
await writeFile('offline/人间漫游-杭州.html',html('<script>'+offline.outputFiles[0].text+'</script>'))
console.log('上城 ·',data.places.length,'处地点',stories.length,'段故事 | dist/ + offline/人间漫游-杭州.html')
