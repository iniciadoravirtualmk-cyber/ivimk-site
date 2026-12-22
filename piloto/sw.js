self.addEventListener("install",event=>event.waitUntil(self.skipWaiting()));
self.addEventListener("activate",event=>event.waitUntil(self.clients.claim()));
self.addEventListener("push",event=>{
 let payload={title:"IVI MK",body:"Você tem um lembrete da IVI.",url:"/piloto/?agenda=1"};
 try{if(event.data)payload={...payload,...event.data.json()};}catch{}
 event.waitUntil(self.registration.showNotification(payload.title,{body:payload.body,icon:"/piloto/ivi-icon-192.png",badge:"/piloto/ivi-icon-192.png",tag:payload.tag,data:{url:"/piloto/?agenda=1"}}));
});
self.addEventListener("notificationclick",event=>{
 event.notification.close();const target=new URL("/piloto/?agenda=1",self.location.origin).href;
 event.waitUntil((async()=>{const windows=await self.clients.matchAll({type:"window",includeUncontrolled:true});for(const client of windows){if(client.url.startsWith(self.location.origin+"/piloto/")&&"focus" in client){await client.navigate(target);return client.focus();}}return self.clients.openWindow(target);})());
});