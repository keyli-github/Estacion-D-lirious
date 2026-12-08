'use client';

import { useEffect, useState } from 'react';
import type { Catalog } from '@estacion/types';
import { catalogChannel, catalogEvent, catalogStorageKey } from './catalog-events';

export function useLiveCatalog(initial:Catalog) {
  const [data,setData]=useState(initial);
  const demo=initial.demo;

  useEffect(()=>{
    let active=true, connected=false, lastSync=Date.now();
    let request:AbortController|undefined;
    let updateTimer:number|undefined;
    let lastRequest=0;
    let disconnect:(()=>void)|undefined;

    async function refresh() {
      updateTimer=undefined;
      if(!active||document.hidden)return;
      request?.abort();
      const controller=new AbortController();
      request=controller;
      lastRequest=Date.now();
      try {
        const response=await fetch('/catalog',{signal:controller.signal,cache:'no-store'});
        if(!response.ok)return;
        const next=await response.json() as Catalog;
        if(!active||controller.signal.aborted)return;
        lastSync=Date.now();
        setData(previous=>JSON.stringify(previous)===JSON.stringify(next)?previous:next);
      } catch { /* Preserve the last successful catalog while the connection recovers. */ }
    }

    function scheduleRefresh() {
      if(!active||document.hidden||updateTimer!==undefined)return;
      const delay=Math.max(100,750-(Date.now()-lastRequest));
      updateTimer=window.setTimeout(()=>void refresh(),delay);
    }

    function onStorage(event:StorageEvent) {
      if(event.key===catalogStorageKey)scheduleRefresh();
    }

    window.addEventListener('storage',onStorage);
    document.addEventListener('visibilitychange',scheduleRefresh);

    const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if(!demo&&url&&key) {
      void import('@supabase/supabase-js').then(({createClient})=>{
        if(!active)return;
        const client=createClient(url,key,{
          auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},
        });
        const channel=client.channel(catalogChannel,{config:{private:false}})
          .on('broadcast',{event:catalogEvent},scheduleRefresh)
          .subscribe(status=>{
            connected=status==='SUBSCRIBED';
            if(connected)scheduleRefresh();
          });
        disconnect=()=>{void client.removeChannel(channel);};
      }).catch(()=>{connected=false;});
    }

    const backup=window.setInterval(()=>{
      if(!connected||Date.now()-lastSync>=60_000)scheduleRefresh();
    },12_000);

    return ()=>{
      active=false;
      request?.abort();
      window.clearTimeout(updateTimer);
      window.clearInterval(backup);
      window.removeEventListener('storage',onStorage);
      document.removeEventListener('visibilitychange',scheduleRefresh);
      disconnect?.();
    };
  },[demo]);

  return data;
}
