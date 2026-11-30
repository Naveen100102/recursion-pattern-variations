'use strict';
(() => {
  const $=id=>document.getElementById(id);
  const clamp=v=>Math.max(0,Math.min(1,v));
  const colors={paper:'#fffdfb',stripe:'#f5fbfe',pale:'#e8f5fe',blue:'#d1ebfc',vertical:'#dff1fd',red:'#ce0112'};
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let progress=reduced.matches?1:0,playing=!reduced.matches,last=0,frame=0;
  const scenes=[$('flower'),$('weave')].map((canvas,kind)=>({canvas,kind,ctx:canvas.getContext('2d'),w:0,h:0,flowers:[],paths:[],roots:[]}));
  const diamond=[[3,0],[3,1],[2,2],[4,2],[0,3],[1,3],[3,3],[5,3],[6,3],[2,4],[4,4],[3,5],[3,6]];
  function build(s){
    s.w=s.canvas.clientWidth;s.h=s.canvas.clientHeight;
    const ratio=Math.min(devicePixelRatio||1,2);
    s.canvas.width=Math.round(s.w*ratio);s.canvas.height=Math.round(s.h*ratio);
    s.ctx.setTransform(ratio,0,0,ratio,0,0);
    s.flowers=[];s.paths=[];s.roots=[];
    const width=Math.round(s.w/8)*8;
    if(s.kind===0){
      for(let y=48,band=0;y<s.h;y+=96,band++)for(let x=48+(band%2?96:0);x<s.w+32;x+=192){
        s.flowers.push([[0,-1],[-1,0],[1,0],[0,1]].map(([dx,dy])=>({x:x+dx*16,y:y+dy*16})));
      }
    }else{
      // Same 8px pointer cells and 408px × 144px spacing as the site.
      for(let y=40,band=0;y<s.h;y+=144,band++)for(let x=width-(band%2?312:112);x>-56;x-=408){
        s.flowers.push(diamond.map(([dx,dy])=>({x:x+dx*8,y:y+dy*8})));
      }
      // Three direct stepped connections. No return bends or decorative twists.
      const origins=[[0,Math.round(s.h*.06/8)*8],[width-8,Math.round(s.h*.47/8)*8],[Math.round(width*.1/8)*8,Math.floor((s.h-8)/8)*8]];
      const hints=[[80,80],[width-88,s.h*.47+64],[width*.1+96,s.h-80]];
      origins.forEach((origin,route)=>{
        let seed=null,target=null,distance=Infinity;
        s.flowers.forEach(flower=>{
          if(s.roots.includes(flower)||flower.some(p=>p.x<0||p.y<0||p.x+8>s.w||p.y+8>s.h))return;
          if(route===2&&Math.max(...flower.map(p=>p.y+8))>origin[1]-64)return;
          flower.forEach(p=>{const d=Math.hypot(p.x-hints[route][0],p.y-hints[route][1]);if(d<distance){distance=d;seed=flower;target=p;}});
        });
        if(!seed)return;
        s.roots.push(seed);
        const cells=[],steps=Math.max(Math.abs(target.x-origin[0]),Math.abs(target.y-origin[1]))/8;
        for(let i=0;i<steps;i++)cells.push({x:Math.round((origin[0]+(target.x-origin[0])*i/steps)/8)*8,y:Math.round((origin[1]+(target.y-origin[1])*i/steps)/8)*8});
        s.paths.push({cells,seed,target});
      });
      const arrival=flower=>Math.min(...s.paths.map((path,i)=>i*32+Math.min(...flower.map(p=>Math.abs(p.x-path.target.x)+Math.abs(p.y-path.target.y)))));
      s.flowers.sort((a,b)=>arrival(a)-arrival(b));
    }
  }
  function blossom(s,petals,size,p,start){
    const alpha=Number($('opacity').value)/100;
    petals.forEach((petal,i)=>{
      const phase=clamp(p*1.5-i/Math.max(1,petals.length-1)*.5);
      const growth=1-Math.pow(1-phase,3);
      s.ctx.globalAlpha=growth*alpha;s.ctx.fillStyle=colors.red;
      let x=petal.x,y=petal.y;
      if(start){
        // Grow from the edge nearest the incoming thread.
        const horizontal=Math.abs(petal.x-start.x)>Math.abs(petal.y-start.y);
        if(horizontal){if(start.x>petal.x)x+=size*(1-growth);s.ctx.fillRect(x,y,size*growth,size);}
        else{if(start.y>petal.y)y+=size*(1-growth);s.ctx.fillRect(x,y,size,size*growth);}
      }else s.ctx.fillRect(x,y+size*(1-growth),size,size*growth);
    });s.ctx.globalAlpha=1;
  }
  function draw(s){
    const c=s.ctx;c.globalAlpha=1;c.fillStyle=colors.paper;c.fillRect(0,0,s.w,s.h);
    if(s.kind===0){
      const tile=[colors.pale,colors.stripe,colors.stripe,colors.blue];
      for(let y=0;y<s.h;y+=8)for(let x=0;x<s.w;x+=8){c.fillStyle=tile[(y/8%2)*2+x/8%2];c.fillRect(x,y,8,8);}
      s.flowers.forEach((flower,i)=>blossom(s,flower,16,clamp((progress*(s.flowers.length+3)-i)/3)));
    }else{
      c.fillStyle=colors.vertical;for(let x=Math.round(s.w/8)*8-16;x>-8;x-=24)c.fillRect(x,0,8,s.h);
      c.fillStyle=colors.blue;for(let y=16;y<s.h;y+=24)c.fillRect(0,y,s.w,8);
      s.paths.forEach((path,i)=>{
        const phase=clamp(progress/.45*3-i),reach=clamp(phase/.8)*(path.cells.length+2);
        c.fillStyle=colors.red;
        path.cells.forEach((p,j)=>{c.globalAlpha=clamp((reach-j)/3);c.fillRect(p.x,p.y,8,8);});c.globalAlpha=1;
        const sorted=[...path.seed].sort((a,b)=>Math.hypot(a.x-path.target.x,a.y-path.target.y)-Math.hypot(b.x-path.target.x,b.y-path.target.y));
        blossom(s,sorted,8,clamp((phase-.8)/.2),path.cells.at(-1));
      });
      const rest=s.flowers.filter(f=>!s.roots.includes(f)),growth=clamp((progress-.45)/.55)*(rest.length+3);
      rest.forEach((flower,i)=>blossom(s,flower,8,clamp((growth-i)/3)));
    }
  }
  function render(){scenes.forEach(draw);$('progress').value=Math.round(progress*1000);$('progress-value').value=Math.round(progress*100)+'%';$('play').textContent=playing?'Pause':'Play';}
  function tick(time){frame=0;if(last&&playing&&!document.hidden)progress=clamp(progress+Math.min(time-last,80)/6500*Number($('speed').value));last=time;if(progress===1)playing=false;render();if(playing)frame=requestAnimationFrame(tick);}
  function run(){last=0;if(!frame)frame=requestAnimationFrame(tick);}
  $('play').addEventListener('click',()=>{if(progress===1&&!playing)progress=0;playing=!playing;render();if(playing)run();});
  $('replay').addEventListener('click',()=>{progress=0;playing=true;run();});
  $('progress').addEventListener('input',()=>{playing=false;progress=Number($('progress').value)/1000;render();});
  $('opacity').addEventListener('input',()=>{$('opacity-value').value=$('opacity').value+'%';render();});
  $('view').addEventListener('click',()=>{const compare=$('studies').classList.toggle('compare');$('view').setAttribute('aria-pressed',String(compare));$('view').textContent=compare?'View full width':'Compare side by side';});
  new ResizeObserver(()=>{scenes.forEach(build);render();}).observe($('studies'));
  // Observe each canvas too: compare layout can change width without changing total height.
  const resize=new ResizeObserver(()=>{scenes.forEach(build);render();});scenes.forEach(s=>resize.observe(s.canvas));
  document.addEventListener('visibilitychange',()=>{last=0;if(!document.hidden&&playing)run();});
  reduced.addEventListener('change',()=>{if(reduced.matches){playing=false;progress=1;render();}});
  scenes.forEach(build);render();if(playing)run();
})();
