self.addEventListener("install",event=>event.waitUntil(self.skipWaiting()));
self.addEventListener("activate",event=>event.waitUntil(self.clients.claim()));

function notificationTarget(value){
  const fallback=new URL("/piloto/?agenda=1",self.location.origin);
  try{
    const target=new URL(value,self.location.origin);
    if(target.origin===self.location.origin&&target.pathname==="/piloto/"&&
      (!target.search||target.search==="?agenda=1")&&!target.hash)return target;
    if(target.protocol==="https:"&&target.hostname==="www.instagram.com"&&!target.username&&!target.password&&!target.port&&
      /^\/[A-Za-z0-9_.]{1,30}\/$/.test(target.pathname)&&!target.search&&!target.hash)return target;
  }catch{}
  return fallback;
}

self.addEventListener("push",event=>{
  let payload={title:"IVI MK",body:"Você tem um lembrete da IVI.",url:"/piloto/?agenda=1"};
  try{if(event.data)payload={...payload,...event.data.json()};}catch{}
  const target=notificationTarget(payload.url);
  event.waitUntil(self.registration.showNotification(payload.title,{body:payload.body,icon:"/piloto/ivi-icon-192.png",badge:"/piloto/ivi-icon-192.png",tag:payload.tag,data:{url:target.href}}));
});

self.addEventListener("notificationclick",event=>{
  event.notification.close();
  const target=notificationTarget(event.notification.data?.url??"/piloto/?agenda=1");
  event.waitUntil((async()=>{
    if(target.origin!==self.location.origin)return self.clients.openWindow(target.href);
    const windows=await self.clients.matchAll({type:"window",includeUncontrolled:true});
    for(const client of windows){
      if(client.url.startsWith(self.location.origin+"/piloto/")&&"focus" in client){
        await client.navigate(target.href);
        return client.focus();
      }
    }
    return self.clients.openWindow(target.href);
  })());
});
