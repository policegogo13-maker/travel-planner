'use strict';
if(localStorage.getItem(KEY))saveRec();
render();loadFx();sweep();Sync.init();addEventListener('online',()=>loadFx());
navigator.storage?.persist?.();
if('serviceWorker'in navigator&&!window.AndroidBridge)navigator.serviceWorker.register('sw.js').catch(()=>{});
