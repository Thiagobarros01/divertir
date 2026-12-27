importScripts('./precache.js')
const prefix = 'motion-fight-'
const cacheName = prefix + self.release
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(self.assets)))
})
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith(prefix)&&key!==cacheName).map(key=>caches.delete(key)))))
})
self.addEventListener('fetch',event=>{
  const request=event.request
  if(request.method!=='GET'||new URL(request.url).origin!==location.origin)return
  event.respondWith(fetch(request).catch(async()=>{
    const cache=await caches.open(cacheName)
    return await cache.match(request,{ignoreSearch:true}) || Response.error()
  }))
})
