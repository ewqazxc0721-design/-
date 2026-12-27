/* Local exercise images. Only reviewed AI imagery is assigned to production actions. */
(function(root,factory){
  const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;
  if(root?.document){root.ExerciseMedia=api;api.prepare=api.mount(root).prepare;}
})(typeof window==='object'?window:null,function(){
  'use strict';
  const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const key=path=>String(path||'').replace(/^\.\//,'');
  function assetFor(path,manifest){return manifest?.assets?.[key(path)]||null;}
  function shouldAutoPlay({saveData=false,reducedMotion=false}={}){return !saveData&&!reducedMotion;}
  // A two-frame AVIF probe avoids silent still images on decoders with only single-image support.
  const probeAVIF='AAAALGZ0eXBhdmlzAAAAAGF2aWZhdmlzbXNmMWlzbzhtaWYxbWlhZk1BMUIAAADrbWV0YQAAAAAAAAAhaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAAAAAAAOcGl0bQAAAAAAAQAAAB5pbG9jAAAAAEQAAAEAAQAAAAEAAAPlAAAAIAAAAChpaW5mAAAAAAABAAAAGmluZmUCAAAAAAEAAGF2MDFDb2xvcgAAAABqaXBycAAAAEtpcGNvAAAAFGlzcGUAAAAAAAAAAgAAAAIAAAAQcGl4aQAAAAADCAgIAAAADGF2MUOBAAwAAAAAE2NvbHJuY2x4AAEADQAGgAAAABdpcG1hAAAAAAAAAAEAAQQBAoMEAAACxm1vb3YAAAB4bXZoZAEAAAAAAAAA50v1mAAAAADnS/WYAAAD6P//////////AAEAAAEAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAAJGdHJhawAAAGh0a2hkAQAAAQAAAADnS/WYAAAAAOdL9ZgAAAABAAAAAP//////////AAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAQAAAAAACAAAAAgAAAAAALGVkdHMAAAAkZWxzdAEAAAEAAAABAAAAAAAAAMgAAAAAAAAAAAABAAAAAAGqbWRpYQAAACxtZGhkAQAAAAAAAADnS/WYAAAAAOdL9ZgAAAPoAAAAAAAAAMhVxAAAAAAAIWhkbHIAAAAAAAAAAHBpY3QAAAAAAAAAAAAAAAAAAAABVW1pbmYAAAAUdm1oZAAAAAEAAAAAAAAAAAAAACRkaW5mAAAAHGRyZWYAAAAAAAAAAQAAAAx1cmwgAAAAAQAAARVzdGJsAAAAlXN0c2QAAAAAAAAAAQAAAIVhdjAxAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAAAIAAgBIAAAASAAAAAAAAAABCkFPTSBDb2RpbmcAAAAAAAAAAAAAAAAAAAAAAAAAAAAAGP//AAAADGF2MUOBAAwAAAAAE2NvbHJuY2x4AAEADQAGgAAAABBjY3N0AAAAAHwAAAAAAAAYc3R0cwAAAAAAAAABAAAAAgAAAGQAAAAcc3RzYwAAAAAAAAABAAAAAQAAAAIAAAABAAAAHHN0c3oAAAAAAAAAAAAAAAIAAAAgAAAAGQAAABRzdGNvAAAAAAAAAAEAAAPlAAAAFHN0c3MAAAAAAAAAAQAAAAEAAABBbWRhdBIACgwAAAAABm18yAhoNCAyDhAAwAAAAoAAAACwE0vYEgAyFTADwIAAAAbAAAACgAAAgAAe/dJY+Q==';
  async function canAnimateAVIF(win){
    if(!win.ImageDecoder||!win.atob)return false;
    let decoder,timer;
    try{
      const data=Uint8Array.from(win.atob(probeAVIF),ch=>ch.charCodeAt(0));
      decoder=new win.ImageDecoder({type:'image/avif',data,preferAnimation:true});
      const check=async()=>{
        await decoder.tracks.ready;
        const track=decoder.tracks.selectedTrack;
        if(!track?.animated||track.frameCount<2)return false;
        const frame=await decoder.decode({frameIndex:1});
        frame.image.close();
        return true;
      };
      return await Promise.race([check(),new Promise(resolve=>{timer=win.setTimeout(()=>resolve(false),250);})]);
    }catch{return false;}
    finally{if(timer!=null)win.clearTimeout(timer);decoder?.close();}
  }
  function sourcesFor(asset,avif,original){
    // A previous offline installation may still have only the approved original GIF.
    return [...new Set([avif&&asset.avif,asset.animation,asset.fallback,original].filter(Boolean))];
  }
  function renderSingle(media,options={}){
    const path=media?.path||(media?.gif?'gifs/'+media.gif:'');if(!path)return '';
    const label=media.label||options.fallbackLabel||'动作演示';
    return `<figure class="exercise-media-card" data-exercise-media="${escape(path)}"><div class="exercise-media-stage"><img class="exercise-media-poster" alt="${escape(label)} 起始姿势" decoding="async" loading="lazy"/><img class="exercise-media-animation" alt="${escape(label)} 动作演示" decoding="async" hidden/><div class="exercise-media-placeholder" role="status">正在准备动作图…</div></div><figcaption><div class="exercise-media-caption"><strong>${escape(label)}</strong><button type="button" class="exercise-media-toggle" aria-pressed="false" disabled>加载中</button></div><p>${escape(media.note||options.defaultNote||'本地动作轨迹演示。')}</p>${media.sourceUrl?`<a href="${escape(media.sourceUrl)}" target="_blank" rel="noopener noreferrer">${escape(media.sourceLabel||'素材来源')}</a>`:''}</figcaption></figure>`;
  }
  function render(media,options={}){
    const variants=Array.isArray(media?.variants)?media.variants.filter(v=>v?.path&&v.approvalStatus==='approved'):[];
    if(!variants.length)return renderSingle(media,options);
    const choices=[media,...variants];
    return `<section class="exercise-media-versions"><div class="exercise-media-choices" role="group" aria-label="图解版本">${choices.map((v,i)=>`<button type="button" data-exercise-media-choice="${escape(v.path)}" data-label="${escape(v.label||options.fallbackLabel||'动作演示')}" data-note="${escape(v.note||'')}" data-source-url="${escape(v.sourceUrl||'')}" data-source-label="${escape(v.sourceLabel||'')}" aria-pressed="${i===0}">${escape(v.variantLabel||v.label||'动作图解')}</button>`).join('')}</div><div class="exercise-media-slot">${renderSingle(media,options)}</div></section>`;
  }
  function mount(win){
    const doc=win.document,states=new WeakMap(),tracked=new Set();
    const selector='[data-exercise-media]';
    let assets={},manifestLoading,avifSupport,ready=false,preloaded=false;
    const reduced=win.matchMedia?.('(prefers-reduced-motion: reduce)');
    function pause(box){
      const s=states.get(box);if(!s)return;
      s.playing=false;s.generation++;
      s.animation.removeAttribute('src');s.animation.hidden=true;
      s.poster.hidden=!s.hasPoster;s.placeholder.hidden=s.hasPoster&&s.posterReady;
      s.button.textContent=s.still?'静态图解':'播放动图';s.button.setAttribute('aria-pressed','false');
    }
    function play(box){
      const s=states.get(box);if(!s||s.playing||s.still||doc.hidden)return;
      s.playing=true;
      const generation=++s.generation;
      s.button.textContent='载入动图';s.button.setAttribute('aria-pressed','true');
      const current=()=>generation===s.generation&&box.isConnected&&!doc.hidden;
      const start=avif=>{
        if(!current())return;
        const sources=sourcesFor(s.asset,avif,s.path);
        s.animation.onload=()=>{
          if(!current())return;
          s.animation.hidden=false;s.poster.hidden=true;s.placeholder.hidden=true;s.button.textContent='暂停动图';
        };
        const next=()=>{
          if(!current())return;
          const path=sources.shift();
          if(path){s.animation.src=path;return;}
          pause(box);s.button.textContent='重试动图';
          if(!s.hasPoster)s.placeholder.textContent='动图暂不可用，请稍后重试';
        };
        s.animation.onerror=next;
        next();
      };
      if(s.asset.avif)(avifSupport??=canAnimateAVIF(win)).then(start);
      else start(false);
    }
    const observer=win.IntersectionObserver?new win.IntersectionObserver(entries=>entries.forEach(entry=>{
      const s=states.get(entry.target);if(s)s.inView=entry.isIntersecting;
      if(entry.isIntersecting){if(s?.auto)play(entry.target);}
      else pause(entry.target);
    }),{rootMargin:'0px',threshold:.05}):null;
    function hydrate(box){
        if(!box.isConnected||states.has(box))return;
        const path=key(box.dataset.exerciseMedia),asset=assetFor(path,{assets})||{animation:path,fallback:path,width:360,height:360};
        const poster=box.querySelector('.exercise-media-poster'),animation=box.querySelector('.exercise-media-animation'),button=box.querySelector('.exercise-media-toggle'),placeholder=box.querySelector('.exercise-media-placeholder');
        if(!poster||!animation||!button||!placeholder)return;
        const still=Number(asset.frames)===1||/\.(?:png|jpe?g|svg)(?:[?#]|$)/i.test(path);
        const auto=!still&&shouldAutoPlay({saveData:!!win.navigator.connection?.saveData,reducedMotion:!!reduced?.matches});
        const s={asset,path,poster,animation,button,placeholder,auto,still,hasPoster:!!asset.poster||still,posterReady:false,inView:false,playing:false,generation:0};states.set(box,s);
        box.querySelector('.exercise-media-stage').style.aspectRatio=`${asset.width||360} / ${asset.height||360}`;
        for(const image of [poster,animation]){image.width=asset.width||360;image.height=asset.height||360;}
        poster.onload=()=>{s.posterReady=true;placeholder.hidden=true;};
        poster.onerror=()=>{
          s.hasPoster=false;poster.hidden=true;
          placeholder.textContent=still?'图解暂不可用':'预览暂不可用，可点击播放动图';
          placeholder.hidden=!animation.hidden&&s.playing;
        };
        // A missing manifest must not bypass reduced-motion or data-saving preferences.
        if(asset.poster||still)poster.src=asset.poster||path;
        else{poster.hidden=true;placeholder.textContent='点击播放动图';}
        button.disabled=still;button.textContent=still?'静态图解':'播放动图';button.onclick=event=>{event.preventDefault();event.stopPropagation();s.auto=!s.playing;s.playing?pause(box):play(box);};
        if(observer)observer.observe(box);else if(auto&&inViewport(box))play(box);
    }
    function ensureAssets(){
      if(ready||manifestLoading)return manifestLoading;
      // Run the local decoder check alongside the first metadata request.
      if(shouldAutoPlay({saveData:!!win.navigator.connection?.saveData,reducedMotion:!!reduced?.matches})){
        avifSupport??=canAnimateAVIF(win);
      }
      manifestLoading=win.fetch('./训练动作库/media-manifest.json?v=20261227-anatomy',{cache:'force-cache'})
        .then(response=>response.ok?response.json():null)
        .catch(()=>null)
        .then(data=>{
          // A transient metadata failure must not force all later cards onto the original GIF.
          manifestLoading=null;ready=!!data?.assets;assets=data?.assets||{};
          tracked.forEach(hydrate);
        });
      return manifestLoading;
    }
    function prepare(){
      // Warm only the index when entering the library. No poster or animation requests yet.
      if(preloaded||win.navigator.connection?.saveData)return manifestLoading;
      preloaded=true;
      return ensureAssets();
    }
    function track(box){
      tracked.add(box);
      if(ready)hydrate(box);
      else ensureAssets();
    }
    function untrack(box){
      if(box.isConnected)return;
      pause(box);
      observer?.unobserve(box);
      states.delete(box);
      tracked.delete(box);
    }
    function visitMedia(node,visit){
      if(node.nodeType!==1)return;
      if(node.matches(selector))visit(node);
      node.querySelectorAll(selector).forEach(visit);
    }
    const start=()=>{
      new win.MutationObserver(records=>{
        for(const record of records){
          for(const node of record.removedNodes)visitMedia(node,untrack);
          for(const node of record.addedNodes)visitMedia(node,track);
        }
      }).observe(doc.body,{childList:true,subtree:true});
      doc.querySelectorAll(selector).forEach(track);
      doc.addEventListener('click',event=>{
        const choice=event.target.closest('[data-exercise-media-choice]');if(!choice)return;
        event.preventDefault();event.stopPropagation();if(choice.getAttribute('aria-pressed')==='true')return;
        const root=choice.closest('.exercise-media-versions'),slot=root?.querySelector('.exercise-media-slot');if(!slot)return;
        root.querySelectorAll('[data-exercise-media-choice]').forEach(button=>button.setAttribute('aria-pressed',String(button===choice)));
        slot.innerHTML=renderSingle({path:choice.dataset.exerciseMediaChoice,label:choice.dataset.label,note:choice.dataset.note,sourceUrl:choice.dataset.sourceUrl,sourceLabel:choice.dataset.sourceLabel});
      });
      doc.addEventListener('visibilitychange',()=>{if(doc.hidden){for(const box of tracked)pause(box);}else{for(const box of tracked){const s=states.get(box);if(s?.auto&&(observer?s.inView:inViewport(box)))play(box);}}});
    };
    function inViewport(box){const rect=box.getBoundingClientRect();return rect.width>0&&rect.height>0&&rect.bottom>0&&rect.right>0&&rect.top<win.innerHeight&&rect.left<win.innerWidth;}
    if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',start,{once:true});else start();
    return {prepare};
  }
  return {assetFor,shouldAutoPlay,canAnimateAVIF,sourcesFor,render,mount};
});
