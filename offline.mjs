import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
const paths = readdirSync("dist", { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile() && f.name !== "sw.js")
  .map((f) => (f.parentPath + "/" + f.name).replaceAll("\\", "/").slice(4));
const hash = createHash("sha256").update(readFileSync("offline.mjs"));
for (const path of paths) hash.update(readFileSync("dist" + path));
writeFileSync(
  "dist/sw.js",
  `
const key='spendwise-'+${JSON.stringify(hash.digest("hex").slice(0, 16))}
const files=${JSON.stringify(paths)}
self.addEventListener('install',event=>event.waitUntil(caches.open(key).then(cache=>cache.addAll(files))))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const name of await caches.keys())if(name.startsWith('spendwise-')&&name!==key)await caches.delete(name)
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url)
 if(event.request.method!=='GET'||url.origin!==location.origin)return
 const path=url.pathname==='/'?'/index.html':url.pathname
 if(files.includes(path))event.respondWith(caches.open(key).then(async cache=>(await cache.match(path))||fetch(event.request)))
})
`,
);
