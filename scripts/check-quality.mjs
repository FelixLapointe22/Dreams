// Preview-only measurements. Exercise the same GPU programs as the editor,
// with no test API or pixel transfers added to the shipping application.
import assert from 'node:assert/strict';
import { chromium, webkit } from '@playwright/test';
import { createServer } from 'vite';

const server=await createServer({server:{host:'127.0.0.1',hmr:false},logLevel:'error'});
let browser;
try {
  await server.listen();
  const channel=process.env.PLAYWRIGHT_CHANNEL;
  browser=channel ? await chromium.launch({channel}) : await webkit.launch();
  const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'||/Rendu réduit|GL_INVALID/.test(m.text())) errors.push(m.text());});
  await page.route('**/src/main.ts*',route=>route.fulfill({contentType:'text/javascript',body:''}));
  await page.goto(server.resolvedUrls.local[0]);
  const result=await page.evaluate(async timings=>{
    const {DreamsEditorController}=await import('/src/editor/editorController.ts');
    const {shape}=await import('/src/catalog/pyramid/kit.ts');
    const {BLANK_STUDIO}=await import('/src/catalog/scenes/blankStudio.ts');
    const {Vector3,Vector2,Ray,Box3,WebGLRenderTarget,FloatType,Mesh,PlaneGeometry,ShaderMaterial,Scene}=await import('/node_modules/three/build/three.module.js');
    const editor=new DreamsEditorController(document.getElementById('viewport-container'));
    const {renderer,camera,viewport,splats}=editor;
    renderer.setAnimationLoop(null);
    const gl=renderer.getContext(), w=1280,h=720;
    const v=new Vector3();
    const pose={position:[0,1.55,3],target:[0,.18,0],far:160,fov:46};
    const sky={...BLANK_STUDIO.atmosphere,sunIntensity:0,ambient:1,fogDensity:0};
    const median=values=>values.sort((a,b)=>a-b)[values.length>>1];
    const linear=c=>c<=.04045 ? c/12.92 : ((c+.055)/1.055)**2.4;
    const luminance=(pixels,x,y)=>{
      const i=(x+w*y)*4;
      return .2126*linear(pixels[i]/255)+.7152*linear(pixels[i+1]/255)+.0722*linear(pixels[i+2]/255);
    };
    const band=(pixels,from)=>{
      const result=[];
      for(let a=0;a<100;a++) for(let b=0;b<10;b++) {
        v.set(-.34+.0068*a,0,from+.003*b).project(camera);
        result.push(luminance(pixels,Math.floor((1+v.x)*w/2),Math.floor((1+v.y)*h/2)));
      }
      return median(result);
    };
    async function load(scene,view=pose) {
      editor.loadPreset(scene,view);
      await editor.whenSurfaceReady();
      editor.setInterfaceHidden(true);
      editor.syncAllStaticSplats(false);
      editor.guides.pauseEffects=true;
      renderer.setDrawingBufferSize(w,h,1);
      camera.aspect=w/h;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    }
    function render(visuals={},lens,read=true) {
      viewport.focus=lens;
      editor.visualPreview=visuals;
      splats.update(camera,0);
      splats.updateLights(renderer,editor.assembly,editor.logic,false,true);
      editor.renderFrame();
      if (!read) return;
      const pixels=new Uint8Array(w*h*4);
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      return pixels;
    }
    const results={buffer:[w,h],contacts:[]};
    for(const lift of [0,.05,.5]) {
      await load({...BLANK_STUDIO,spawnPoint:[-4,0,-1],atmosphere:sky,
        sculptEdits:[shape('Cube','box',[0,lift+.5,0],[.5,.5,.5],'#c89360',{blend:0})]});
      const off=render();
      const on=render({contact:{strength:.35,radius:.25}});
      const reduce=z=>1-band(on,z)/band(off,z);
      const {bytes,passes}=editor.image;
      const restored=render();
      results.contacts.push({lift,near:reduce(.52),far:reduce(1.52),bytes,passes,
        changedAfterReset:restored.reduce((n,v,i)=>n+(v!==off[i]),0)});
    }
    // The same prize moves from behind a wall to the front. The native
    // marker pass must still see the wall after grading, even without fog.
    const prize={id:'amber',kind:'prize',position:[0,1,-1.4],radius:.25,combine:'overwrite'};
    await load({...BLANK_STUDIO,spawnPoint:[-4,0,-1],atmosphere:sky,
      logic:{gadgets:[prize],wires:[]},
      sculptEdits:[shape('Wall','box',[0,1,0],[1,1,.14],'#354360',{blend:0})]},
      {...pose,position:[0,1,3],target:[0,1,0]});
    editor.setInterfaceHidden(false);
    editor.togglePlayPossess(true);
    viewport.recall({...pose,position:[0,1,3],target:[0,1,0]},false);
    camera.updateMatrixWorld();
    if (!editor.puppet.isPossessed) throw Error('Unable to check marker depth');
    const marker=editor.logic.markers.root.children[0];
    const effect={grade:{exposure:.22,temperature:0,contrast:1,saturation:1,highlights:0}};
    editor.logic.root.visible=true;
    marker.visible=false;
    const wall=render(effect);
    const difference=pixels=>pixels.reduce((n,v,i)=>n+(Math.abs(v-wall[i])>1),0);
    marker.visible=true;
    marker.position.set(...prize.position);
    results.prizeHidden=difference(render(effect));
    marker.position.z=1.4;
    results.prizeVisible=difference(render(effect));
    editor.togglePlayPossess(false);
    const lose=gl.getExtension('WEBGL_lose_context');
    if (lose) {
      await load({...BLANK_STUDIO,spawnPoint:[-4,0,-1],atmosphere:sky,
        clones:BLANK_STUDIO.clones.map(c=>({...c,reflections:true})),
        sculptEdits:[shape('Cube','box',[0,.5,0],[.5,.5,.5],'#c89360',{blend:0})]});
      const scene={contact:{strength:.35,radius:.25},bloom:{threshold:1,intensity:.22,extent:.02}};
      const before=render(scene);
      const canvas=renderer.domElement;
      const event=name=>new Promise((resolve,reject)=>{
        const timeout=setTimeout(()=>reject(new Error(name+' timeout')),8000);
        canvas.addEventListener(name,()=>{clearTimeout(timeout);resolve();},{once:true});
      });
      const lost=event('webglcontextlost');
      lose.loseContext();
      await lost;
      await new Promise(resolve=>setTimeout(resolve,100));
      const restored=event('webglcontextrestored');
      lose.restoreContext();
      await restored;
      const after=render(scene);
      results.restore=after.reduce((n,x,i)=>n+(x!==before[i]),0);
    }
    const neutral={exposure:0,temperature:0,contrast:1,saturation:1,highlights:0};
    const panel=shape('Panneau','box',[0,0,-3],[2,2,.15],'#ffffff',{glow:.26,roughness:1});
    await load({...BLANK_STUDIO,clones:[],sculptEdits:[panel],atmosphere:{...sky,ambient:0}},
      {position:[0,0,1],target:[0,0,-3],far:160,fov:46});
    const middle=(pixels)=>luminance(pixels,w/2,h/2);
    const clear=middle(render({grade:neutral}));
    results.transmission=[1,2].map(depth=>{
      const fog=[{position:[0,0,-1],size:[3,3,depth],rotation:[0,0,0],shape:'box',fade:0,
        color:'#000000',density:.2,scatter:0}];
      return middle(render({fog}))/clear;
    });
    results.exposure=middle(render({grade:{...neutral,exposure:-1}}))/clear;
    const mist={id:'sheet',position:[0,0,-1],size:[3,3,2],rotation:[0,0,0],shape:'box',fade:0,
      color:'#000000',density:.2,scatter:0};
    results.occlusion=[-4.5,-2.85].map(z=>middle(render({fog:[{...mist,position:[0,0,z]}]}))/clear);
    const overlap=[{...mist,rotation:[0,.65,0]},{...mist,id:'cloud',position:[.1,0,0],shape:'ellipsoid',
      rotation:[.1,.2,.7],fade:.2,color:'#c8ddee'}];
    const first=render({fog:overlap});
    const reverse=render({fog:overlap.slice().reverse()});
    results.overlapError=first.reduce((m,x,i)=>Math.max(m,Math.abs(x-reverse[i])),0);
    render({fog:Array.from({length:4},(_,i)=>({...mist,position:[200,0,i]}))},undefined,false);
    results.outOfView=editor.image.passes;
    const home=viewport.currentView(), target=new Vector3(.43,.15,-3);
    const before=target.clone().project(camera);
    viewport.recall({...home,fov:24,focus:{enabled:true,blur:.75,distance:2}});
    viewport.recall({...home,fov:70});
    viewport.returnToView();
    results.returnedFocus=viewport.focus?.distance;
    viewport.returnToView();
    const after=target.clone().project(camera);
    results.cameraError=Math.hypot((before.x-after.x)*w/2,(before.y-after.y)*h/2);
    // Sample the side of each projected shadow that is clear of the caster.
    const plates=[.05,1.5].map((y,i)=>shape('Plaque-'+i,'box',[0,y+.01,i?1.5:-1.5],
      [.3,.01,.3],'#c89360',{blend:0,profile:1}));
    const sunlight={...sky,sunShadows:true,sunElevation:45,sunAzimuth:0,ambient:.3,sunIntensity:1};
    await load({...BLANK_STUDIO,atmosphere:sunlight,sculptEdits:plates,spawnPoint:[4,0,0]},
      {position:[0,6,.1],target:[0,0,0],far:160});
    const shadow=softness=>{
      splats.applyAtmosphere({...sunlight,shadowSoftness:softness});
      const pixels=render();
      const profile=(height,z)=>{
        const strip=[];
        for(let i=0;i<200;i++) {
          const row=[];
          for(let j=-12;j<=12;j++) {
            v.set(-height-.68+i*.003,0,z+j*.01).project(camera);
            row.push(luminance(pixels,Math.floor((1+v.x)*w/2),Math.floor((1+v.y)*h/2)));
          }
          strip.push(median(row));
        }
        const dark=median(strip.slice(-18)), range=median(strip.slice(0,18))-dark;
        const cross=q=>strip.findIndex(value=>value<dark+range*q);
        return {width:(cross(.1)-cross(.9))*.003,range};
      };
      return [profile(.05,-1.5),profile(1.5,1.5)];
    };
    results.shadow=[shadow(0),shadow(.6),shadow(0)];
    // A live reflection receiver uses the sign of opacity as a flag. The
    // occluding coverage of a profiled brush must not change with that sign.
    const caster={id:'object-caster',name:'Plaque',sculptureDetail:1,paintStrokes:[],
      sculptEdits:[{...plates[1],profile:8}]};
    results.receiverShadow=[];
    for (const reflections of [false,true]) {
      const copy={...BLANK_STUDIO.clones[0],id:'copy',blueprintId:caster.id,reflections};
      await load({...BLANK_STUDIO,atmosphere:sunlight,objects:[caster],spawnPoint:[4,0,0],
        clones:[...BLANK_STUDIO.clones,copy]},{position:[0,6,.1],target:[0,0,0],far:160});
      results.receiverShadow.push(shadow(0)[1]);
    }
    // Compare the alpha contour with ray/box intersections at pixel centres.
    // Count missing interior pixels too, so shrinking brushes alone cannot pass.
    const boxes=[];
    const stairs=Array.from({length:5},(_,i)=>{
      const center=[0,.1*(i+1),.30*i], half=[1,.1*(i+1),.15];
      boxes.push(new Box3().setFromCenterAndSize(new Vector3(...center),new Vector3(...half).multiplyScalar(2)));
      return shape('marche-'+i,'box',center,half,'#c89360',{profile:1,blend:0,looseness:1.5});
    });
    await load({...BLANK_STUDIO,clones:[],sculptEdits:stairs,atmosphere:sky},
      {position:[3.6,1.95,-1.7],target:[0,.45,.6],far:160,fov:46});
    const mask=new Uint8Array(w*h), ray=new Ray(camera.position);
    let inside=0;
    for(let y=0;y<h;y++) for(let x=0;x<w;x++) {
      ray.direction.set((2*x+1)/w-1,(2*y+1)/h-1,.5).unproject(camera).sub(camera.position).normalize();
      if (boxes.some(b=>ray.intersectsBox(b))) { mask[x+y*w]=1; inside++; }
    }
    const targetRT=new WebGLRenderTarget(w,h);
    function silhouette() {
      render({},undefined,false);
      const alpha=renderer.getClearAlpha();
      const hidden=[splats.skyDome,editor.player.root,editor.logic.root,viewport.overlays.root].filter(o=>o.visible);
      for (const o of hidden) o.visible=false;
      renderer.setClearAlpha(0);
      renderer.setRenderTarget(targetRT);
      renderer.render(editor.scene,camera);
      const pixels=new Uint8Array(w*h*4);
      renderer.readRenderTargetPixels(targetRT,0,0,w,h,pixels);
      renderer.setRenderTarget(null);
      renderer.setClearAlpha(alpha);
      for (const o of hidden) o.visible=true;
      const opaque=i=>pixels[4*i+3]>=128;
      let missing=0,holes=0;
      const contour=[];
      for (let i=0;i<mask.length;i++) {
        if (!opaque(i)) {
          missing+=mask[i];
          if(mask[i]&&mask[i-1]&&mask[i+1]&&mask[i-w]&&mask[i+w]) holes++;
          continue;
        }
        if (opaque(i+1)&&opaque(i-1)&&opaque(i+w)&&opaque(i-w)) continue;
        if (mask[i]) { contour.push(0); continue; }
        let d=64*64;
        for(let j=-63;j<=63;j++) {
          if (j*j>=d) continue;
          for(let k=0;k*k+j*j<d;k++) {
            if (mask[i+j*w+k]||mask[i+j*w-k]) d=j*j+k*k;
          }
        }
        contour.push(Math.sqrt(d));
      }
      contour.sort((a,b)=>a-b);
      return {points:splats.sceneCount,p95:contour[Math.floor(.95*contour.length)],missing,holes,inside};
    }
    results.steps=[silhouette()];
    await editor.objects.applyEdges({strength:.6,angle:40});
    await editor.whenSurfaceReady();
    editor.syncAllStaticSplats(false);
    results.steps.push(silhouette());
    targetRT.dispose();
    // Synthetic optical bench. The pattern writes metric depths into the
    // real shared prepass. This isolates the optics from the splat footprint.
    const bench=new Scene();
    const screen=new Mesh(new PlaneGeometry(2,2),new ShaderMaterial({
      uniforms:{mode:{value:0},origin:{value:new Vector2(w/2,h/2)},
        uSurfacePass:splats.finishLighting.uSurfacePass},
      vertexShader:`
        varying vec2 coord;
        void main(){ coord=uv; gl_Position=vec4(position.xy,0.,1.); }
      `,
      fragmentShader:`
        varying vec2 coord;
        uniform mat4 projectionMatrix;
        uniform bool uSurfacePass;
        uniform int mode;
        uniform vec2 origin;
        void main() {
          float z=coord.x<.33333 ? 2. : coord.x<.66667 ? 5. : 12.;
          vec4 p=projectionMatrix*vec4(0.,0.,-z,1.);
          gl_FragDepth=.5+.5*p.z/p.w;
          if (uSurfacePass) {
            gl_FragColor=vec4(.5,.5,1.,1.);
            return;
          }
          vec3 c=vec3(0.);
          if (mode==0) c=vec3(mod(floor(gl_FragCoord.x/3.),2.)>.5 ? .55 : .04);
          if (mode==4) c=vec3(.18);
          if (mode==5) c=vec3(floor(coord.x*17.)*.25);
          if (mode==6) c=vec3(1.52,.37,.045);
          if (distance(coord*vec2(1280.,720.),origin)<2.) {
            if (mode==1) c=vec3(.5);
            if (mode==2) c=vec3(5.8,1.05,.2);
          }
          gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
        }
      `,
    }));
    screen.frustumCulled=false;
    bench.add(screen);
    const frame=(mode,zoom=1,focus,threshold=1.1)=>{
      const u=screen.material.uniforms;
      u.mode.value=mode;
      renderer.setDrawingBufferSize(w*zoom,h*zoom,1);
      const options=mode ? {bloom:{intensity:.6,threshold,extent:.02}} : {};
      editor.image.render(renderer,bench,camera,splats,[],options,focus);
      const pixels=new Uint8Array(w*h*4*zoom*zoom);
      gl.readPixels(0,0,w*zoom,h*zoom,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      return pixels;
    };
    // Test the exposure below the shoulder in linear light, without an
    // eight-bit readback or inverse display curve. The output shader uses
    // the caller's target, as it would for a high-precision export.
    if (renderer.extensions.has('EXT_color_buffer_float')) {
      const linearTarget=new WebGLRenderTarget(w,h,{type:FloatType,depthBuffer:false});
      results.grey=[-1,1].map(exposure=>{
        const pixel=new Float32Array(4);
        screen.material.uniforms.mode.value=4;
        renderer.setRenderTarget(linearTarget);
        editor.image.render(renderer,bench,camera,splats,[],{grade:{...neutral,exposure}});
        renderer.readRenderTargetPixels(linearTarget,w/2,h/2,1,1,pixel);
        renderer.setRenderTarget(null);
        return pixel[0];
      });
      linearTarget.dispose();
    }
    const plate=(mode,options)=>{
      screen.material.uniforms.mode.value=mode;
      editor.image.render(renderer,bench,camera,splats,[],options);
      const strip=new Uint8Array(4*w);
      gl.readPixels(0,h/2,w,1,gl.RGBA,gl.UNSIGNED_BYTE,strip);
      return strip;
    };
    const strip=plate(5,{grade:{...neutral,highlights:1}});
    results.ramp=Array.from({length:17},(_,i)=>strip[4*Math.floor((i+.5)*w/17)]);
    results.desaturated=Array.from(plate(6,{grade:{...neutral,saturation:0}}).subarray(0,3));
    const forced=editor.image.hdr;
    editor.image.hdr=false;
    const request={bloom:{intensity:.2,extent:.03,threshold:1.1},grade:{...neutral,exposure:.3}};
    const fallback=plate(4,request);
    results.reduced={warning:editor.image.warning,light:fallback[0],requested:request.bloom.intensity};
    editor.image.hdr=forced;
    const contrast=(pixels,x)=>{
      let light=0,dark=0;
      for(let k=0;k<10;k++) {
        light+=luminance(pixels,x+k*6+4,h/2);
        dark+=luminance(pixels,x+k*6+1,h/2);
      }
      return Math.abs(light-dark)/(light+dark);
    };
    const sharp=frame(0),focused=frame(0,1,{enabled:true,distance:5,blur:.75});
    results.focus=[180,606,1020].map(x=>contrast(focused,x)/contrast(sharp,x));
    results.depths=[.5,.64].map(x=>editor.image.depthAt(renderer,camera,splats,new Vector2(x,.5)));
    results.halo=[1,2].map(zoom=>{
      // A high threshold isolates the same resampled source without any halo.
      const reference=frame(2,zoom,undefined,4);
      const pixels=frame(2,zoom);
      const energy=new Float64Array(64*zoom);
      let total=0;
      for(let y=-64*zoom;y<64*zoom;y++) for(let x=-64*zoom;x<64*zoom;x++) {
        const r=Math.hypot(x+.5,y+.5);
        if (r>=energy.length) continue;
        const i=((y+h*zoom/2)*w*zoom+x+w*zoom/2)*4;
        const delta=j=>linear(pixels[j]/255)-linear(reference[j]/255);
        const l=.2126*delta(i)+.7152*delta(i+1)+.0722*delta(i+2);
        energy[Math.floor(r)]+=l;
        total+=l;
      }
      let sum=0;
      const radius=(1+energy.findIndex(e=>(sum+=e)>=total*.9))/zoom;
      return {zoom,radius,energy:total/(zoom*zoom)};
    });
    const low=frame(1);
    results.noHalo=luminance(low,w/2+5,h/2);
    screen.material.uniforms.origin.value.x=1;
    results.wrap=luminance(frame(2),w-2,h/2);
    results.trail=luminance(frame(3),1,h/2);
    screen.geometry.dispose();
    screen.material.dispose();
    // Count the same authored workbench before and after the facing filter.
    // Submit every instance at the same time and pose as a pixel oracle.
    const {densityScene}=await import('/tests/performance/fixtures.mjs');
    const workbench=densityScene(500000);
    await load(workbench);
    editor.setInterfaceHidden(false);
    editor.timer.getDelta=()=>1/60;
    results.workbench=[];
    for (const pitch of [-.16,.34]) {
      const [x,,z]=workbench.spawnPoint, yaw=-2.4;
      viewport.recall({position:[x+6*Math.sin(yaw),1.25+6*Math.tan(pitch),z+6*Math.cos(yaw)],
        target:[x,1.25,z],far:160},false);
      editor.togglePlayPossess(true);
      for(let i=0;i<30;i++) editor.animate(performance.now());
      const {drawingBufferWidth:pw,drawingBufferHeight:ph}=gl;
      const pixels=new Uint8Array(pw*ph*4), reference=pixels.slice();
      gl.readPixels(0,0,pw,ph,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      const visible=splats.mesh.geometry.instanceCount;
      const direction=camera.getWorldDirection(new Vector3());
      const ranges=splats.display??splats.ranges.posed;
      splats.atlas.update(direction,splats.visible.collect(camera,ranges,splats.floors.occluders));
      const blocks=splats.mesh.geometry.instanceCount;
      splats.atlas.update(direction,ranges);
      renderer.render(editor.scene,camera);
      gl.readPixels(0,0,pw,ph,gl.RGBA,gl.UNSIGNED_BYTE,reference);
      results.workbench.push({pitch,visible,blocks,all:splats.mesh.geometry.instanceCount,
        changed:pixels.reduce((n,v,i)=>n+(v!==reference[i]),0)});
      editor.togglePlayPossess(false);
    }
    const {PYRAMID}=await import('/src/catalog/scenes/pyramid.ts');
    await load(PYRAMID,PYRAMID.view);
    const selected={bounce:{strength:.5,radius:2}};
    const start=performance.now();
    render(selected,undefined,false);
    while(!editor.bounce.bytes && performance.now()-start<12000 && editor.bounce.status==='Calcul de la lumière') {
      await new Promise(resolve=>setTimeout(resolve,45));
      render(selected,undefined,false);
    }
    results.bounce={ms:Math.round(performance.now()-start),bytes:editor.bounce.bytes,status:editor.bounce.status};
    const grade={...neutral,temperature:12,contrast:1.05,highlights:.2};
    const bloom={threshold:1.1,intensity:.2,extent:.02}, contact={strength:.35,radius:.25};
    const lens={enabled:true,distance:28,blur:.25};
    const combined={grade,bloom,...selected,contact};
    render(combined,lens);
    results.combined={passes:editor.image.passes,bytes:editor.image.bytes,warning:editor.image.warning,
      points:splats.sceneCount};
    const volumes=Array.from({length:4},(_,i)=>({...mist,id:String(i),shape:i%2?'ellipsoid':'box',density:.08,
      size:[26,7,24],position:[i-2,3,0],rotation:[0,i*.2,0],color:'#edd4ab',fade:.5}));
    const layers={...combined,fog:volumes};
    function draw(options,focus) {
      viewport.focus=focus;
      editor.visualPreview=options;
      splats.update(camera,0);
      splats.updateLights(renderer,editor.assembly,editor.logic,false);
      editor.renderFrame();
    }
    // Read a fixed patch to check temporal stability. Keep transfers and
    // forced synchronisation entirely outside the frame timing loop.
    const patch=new Uint8Array(128*96*4), base=patch.slice();
    let changed=0;
    const field=splats.finishLighting.uBounce.value;
    for(let i=0;i<48;i++) {
      draw(layers,lens);
      gl.readPixels(w/2-64,h/2-48,128,96,gl.RGBA,gl.UNSIGNED_BYTE,patch);
      if (!i) base.set(patch);
      else if (patch.some((v,k)=>v!==base[k])) changed++;
    }
    results.stability={changed,frames:48,fieldReused:field===splats.finishLighting.uBounce.value};
    if (timings) {
      results.timings=[];
      const anchor=camera.position.clone(), target=viewport.controls.target;
      const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
      const benchmark=async (name,effects,focus,orbit=false)=>{
        const intervals=[],cpu=[];
        let previous;
        for(let i=-15;i<90;i++) {
          const stamp=await frame();
          if(i>=0) intervals.push(stamp-previous);
          previous=stamp;
          const start=performance.now();
          if(orbit) {
            camera.position.copy(anchor).sub(target).applyAxisAngle(v.set(0,1,0),Math.max(0,i)*.005).add(target);
            camera.lookAt(target);
            camera.updateMatrixWorld();
          }
          draw(effects,focus);
          if(i>=0) cpu.push(performance.now()-start);
        }
        camera.position.copy(anchor);
        camera.lookAt(target);
        camera.updateMatrixWorld();
        const sorted=intervals.sort((a,b)=>a-b);
        const round=n=>Math.round(n*100)/100;
        results.timings.push({name,median:round(sorted[45]),p95:round(sorted[85]),cpu:round(median(cpu)),
          passes:editor.image.passes,bytes:editor.image.bytes+editor.bounce.bytes});
      };
      await benchmark('bounce',selected);
      await benchmark('all',layers,lens);
      await benchmark('all-orbit',layers,lens,true);
      await benchmark('neutral-orbit',{},undefined,true);
      await benchmark('neutral',{});
      await benchmark('contact',{contact});
      await benchmark('grade',{grade});
      await benchmark('bloom',{bloom});
      await benchmark('focus',{},lens);
      await benchmark('fog-1',{fog:volumes.slice(0,1)});
      await benchmark('fog-4',{fog:volumes});
    }
    results.cycles=[];
    for(let i=0;i<5;i++) {
      draw({grade,contact,bloom,fog:volumes},lens);
      const active=editor.image.bytes;
      draw({});
      results.cycles.push({active,after:editor.image.bytes,tracked:renderer.info.memory.textures});
    }
    results.neutral={passes:editor.image.passes,bytes:editor.image.bytes+editor.bounce.bytes};
    editor.dispose();
    return results;
  },process.argv.includes('--timings'));
  console.log(JSON.stringify({browser:browser.version(),...result},null,2));
  assert.deepEqual(errors,[]);
  assert.equal(result.prizeHidden,0);
  assert.ok(result.prizeVisible>1000);
  if (result.restore!==undefined) assert.equal(result.restore,0);
  assert.deepEqual(result.neutral,{passes:0,bytes:0});
  assert.ok(result.contacts.every(c=>!c.changedAfterReset&&Math.abs(c.far)<.02));
  assert.ok(result.contacts[0].near>.05 && result.contacts[0].near<.25);
  assert.ok(result.contacts[0].near>result.contacts[1].near && Math.abs(result.contacts[2].near)<.02);
  assert.ok(result.transmission.every((n,i)=>Math.abs(n-.8**(i+1))<.025));
  assert.ok(Math.abs(result.exposure-.5)<.02);
  assert.ok(Math.abs(result.occlusion[0]-1)<.01 && Math.abs(result.occlusion[1]-.8)<.02);
  assert.equal(result.overlapError,0);
  assert.equal(result.outOfView,0);
  assert.deepEqual(result.stability,{changed:0,frames:48,fieldReused:true});
  assert.ok(result.cycles.every(c=>c.active>0 && c.after===0 && c.tracked===result.cycles[0].tracked));
  const [hard,soft,restored]=result.shadow;
  assert.deepEqual(restored,hard);
  assert.ok(result.receiverShadow[0].range>.04);
  assert.deepEqual(result.receiverShadow[1],result.receiverShadow[0]);
  assert.ok(soft[1].width>soft[0].width && soft[1].width>hard[1].width);
  const [wide,refined]=result.steps;
  assert.ok(refined.p95<=.75*wide.p95 && refined.points<wide.points*1.2);
  assert.ok(refined.holes<=wide.holes && refined.missing<=wide.missing);
  assert.ok(result.focus[0]<.8 && result.focus[1]>.9 && result.focus[2]<.8);
  assert.ok(result.depths.every(z=>Math.abs(z-5)<.05));
  if (result.grey) assert.ok(result.grey.every((x,i)=>Math.abs(x/[.09,.36][i]-1)<.01));
  assert.ok(result.ramp.every((n,i)=>!i||n>=result.ramp[i-1]) && result.ramp[8]-result.ramp[6]>=2);
  assert.ok(Math.max(...result.desaturated)-Math.min(...result.desaturated)<=2);
  assert.ok(result.reduced.light>0 && result.reduced.requested===.2 && result.reduced.warning.includes('HDR'));
  assert.equal(result.noHalo+result.wrap+result.trail,0);
  const [one,two]=result.halo;
  assert.ok(one.energy>0 && two.energy>0 && Math.abs(one.radius/two.radius-1)<.1);
  assert.ok(result.bounce.bytes>0 && !result.bounce.status && !result.combined.warning);
  for (const draw of result.workbench) {
    assert.ok(draw.visible>0 && draw.visible<draw.blocks && draw.blocks<draw.all);
    assert.equal(draw.all,500000);
    assert.equal(draw.changed,0);
  }
  assert.equal(result.returnedFocus,2);
  assert.ok(result.cameraError<1);
} finally {
  await browser?.close();
  await server.close();
}
