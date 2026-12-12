import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {resolve,sep,extname} from 'node:path'
import {pathToFileURL} from 'node:url'
export async function serve(port=0){
  const root=resolve('dist')
  const server=createServer(async(req,res)=>{
    try{
      if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end();return}
      const part=decodeURIComponent(new URL(req.url,'http://localhost').pathname)
      const target=resolve(root,part==='/'?'index.html':'.'+part)
      if(!target.startsWith(root+sep))throw Error()
      const data=await readFile(target)
      res.writeHead(200,{'Content-Type':({'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript; charset=utf-8','.json':'application/json'})[extname(target)]||'application/octet-stream','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'})
      res.end(data)
    }catch{res.writeHead(404);res.end()}
  })
  return new Promise((ok,fail)=>server.once('error',fail).listen(port,'127.0.0.1',()=>ok(server)))
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
 const server=await serve(Number(process.env.PORT||4173))
 console.log('http://127.0.0.1:'+server.address().port+'/')
}
