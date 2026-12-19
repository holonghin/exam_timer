/* Local-only ingestion server. No communication with TTSMaker. */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { orderedTarget, importSingle, load } = require('./audio');
const root = path.resolve(__dirname, '..');
const manifest = path.join(root,'src/assets/official/manifest.json');
const token = crypto.randomBytes(24).toString('hex');
const address = '127.0.0.1';
const port = 8765;
const host = address+':'+port;
function json(res, code, data) {
  res.writeHead(code, {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
  res.end(JSON.stringify(data));
}
function rows() {
  const media=load();
  return orderedTarget(JSON.parse(fs.readFileSync(manifest,'utf8'))).map(r=>({...r,complete:!!media[r.id]}));
}
const server=http.createServer(async(req,res)=>{
  if(req.headers.host!==host) return json(res,403,{error:'Local host only'});
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','no-referrer');
  try {
    if(req.method==='GET'&&req.url==='/'){
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; media-src blob:; base-uri 'none'; frame-ancestors 'none'"});
      return res.end(fs.readFileSync(path.join(__dirname,'audio-ingest.html'),'utf8').replace('LOCAL_TOKEN',token));
    }
    if(req.method==='GET'&&req.url==='/assets') return json(res,200,rows());
    if(req.method==='POST'&&req.url==='/import'){
      if(req.headers.origin!=='http://'+host||req.headers['x-local-token']!==token) return json(res,403,{error:'Invalid local request'});
      const limit=16*1024*1024;
      if(Number(req.headers['content-length'])>limit) return json(res,413,{error:'File exceeds 16 MB'});
      const chunks=[];let size=0;
      for await(const chunk of req){
        size+=chunk.length;if(size>limit){req.destroy();return;}chunks.push(chunk);
      }
      const row=importSingle(req.headers['x-asset-id'],Buffer.concat(chunks),{
        language:req.headers['x-language'],voiceId:Number(req.headers['x-voice-id']),listened:req.headers['x-listened']==='yes'
      });
      return json(res,200,{id:row.id,duration:row.duration});
    }
    return json(res,404,{error:'Not found'});
  }catch(e){return json(res,400,{error:e.message});}
});
server.listen(port,address,()=>console.log('Open http://'+host+' in your browser. Keep this window open; Ctrl+C to stop.'));
