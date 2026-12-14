// Each sampled point carries its own position in 3D, color, and luminous flux.
// The source artwork is only read at scene load. No image is drawn on the WebGL canvas.
window.createParticles = function createParticles(canvas) {
  'use strict';
  const gl = canvas.getContext('webgl', {alpha:false,depth:false,stencil:false,antialias:false,powerPreference:'high-performance',preserveDrawingBuffer:false});
  if (!gl) return null;
  const vertex = `
  precision highp float;
  attribute vec4 aPos, aRgb, bPos, bRgb;
  uniform vec2 vp, center, tilt;
  uniform vec4 cursor;
  uniform float scale, clock, spread, pct, compensation, ratio, hue, model, prior, sampleCount;
  varying vec3 col;
  mat2 rot(float r){
    float c = cos(r), s = sin(r);
    return mat2(c,s,-s,c);
  }
  vec3 pose(vec3 p, float type, float t, float seed){
    if(type < .5){
      // A travelling wave grows from the spine into the flukes. The pectorals
      // move out of phase with it. Preserve the skull as a rigid volume.
      float k = 1.-smoothstep(-.5,.15,p.x);
      float sway = sin(t*1.23+5.45*p.x);
      p.xy += vec2(.40,.88)*(.055*k*sway);
      p.z += cos(t*1.23+5.45*p.x)*.026*k;
      float fin = smoothstep(.01,.24,p.y)*smoothstep(-.29,-.05,p.x);
      p.xz += vec2(.022,.064)*fin*sin(t*1.16-.5);
      p.xy = rot(.024*sin(.83*t))*p.xy + vec2(.005*cos(.73*t),-.011*sin(.82*t));
    }else if(type < 1.5){
      // Resolve the wings along their hinge and rotate around the thorax.
      vec2 pivot = vec2(.104,-.084);
      vec2 local = rot(-.575)*(p.xy-pivot);
      float bend = (.41+.38*sin(2.47*t+.48*local.y))*(.86+.18*sin(.77*t));
      local.x *= cos(bend);
      p.z += abs(local.x)*sin(bend)*.82;
      p.xy = rot(.575 + .032*sin(t)) * local + pivot;
      p.y -= abs(local.x)*.12*sin(bend)+.012*sin(2.47*t-.6);
      p.x += .009*cos(1.43*t);
    }else if(type < 2.5){
      vec2 crown = vec2(.323,-.186);
      float length = max(0.,dot(p.xy-crown,vec2(-.83,.55)));
      float stroke = sin(t*1.86 - length*8.);
      float drift = length * sin(t*1.71-8.6*length+5.8*p.y+2.*p.z);
      p.xy += vec2(.032,.05)*drift + vec2(.016,-.017)*stroke;
      p.x += (p.x-crown.x)*stroke*.095*(1.-smoothstep(.08,.38,length));
      p.z += stroke*length*.04;
    }else if(type < 3.5){
      vec2 root = vec2(-.09,.17);
      float openness = .5+.5*sin(.89*t+.73*p.x-3.*p.z);
      float radius = length(p.xy-root);
      float arc = sign(p.x-root.x)*.107*(openness-.55)*smoothstep(.05,.36,radius);
      p.xy=rot(arc)*(p.xy-root)+root;
      p.xy += (p.xy-root)*vec2(.08,.045)*(openness-.5);
      p.z += (.52-openness)*radius*.15;
      p.y -= .008*cos(.89*t);
    }else{
      vec2 pivot=vec2(.018,-.031);
      vec2 disk=rot(.375)*(p.xy-pivot);
      disk.y*=1.92;
      disk=rot(-.087*t+.059*sin(.5*t+length(disk)*9.))*disk;
      p.z=disk.y*.74+p.z*.25;
      disk.y/=1.92;
      p.xy=rot(-.375)*disk+pivot;
    }
    return p;
  }
  void main(){
    vec3 rnd = fract(aPos.w*vec3(57.81,613.451,4176.03)+vec3(.5,.23,.4));
    float k = pct * pct * (3. - 2.*pct);
    vec3 p = pose(bPos.xyz,model,clock,bPos.w);
    vec4 ink = bRgb;
    float open = 4.*k*(1.-k);
    if(pct<1.){
      vec3 old = pose(aPos.xyz,prior,clock,aPos.w);
      float l = smoothstep(0.,1.,clamp(pct + (.5-rnd.z)*.32*open,0.,1.));
      p = mix(old,p,l);
      ink = mix(aRgb,bRgb,l);
      p.xy = rot((.32+rnd.x*.42)*open)*p.xy;
      p.xyz += (rnd.zxy-.5)*open*.36;
    }
    float loose = pow(rnd.x,23.);
    float phase = 6.283185*rnd.z+clock*(.38+.52*rnd.y);
    vec2 guide=vec2(cos(phase),sin(phase));
    float drift=(.00048+.045*loose+.21*spread*(.1+.9*rnd.y));
    p.xy += drift*guide;
    p.z += drift*(rnd.y-.5);
    p.xz = rot(tilt.x)*p.xz;
    p.yz = rot(tilt.y)*p.yz;
    vec2 xy = center + scale*p.xy/(1.-.13*p.z);
    vec2 delta = xy-cursor.xy;
    float d = length(delta);
    float range = cursor.w * (1.+.78*cursor.z);
    float influence = 1.-smoothstep(.0,range,d);
    if (influence>0.){
      vec2 direction = delta/(d+1.6);
      float width = range*influence*(.11+cursor.z*.93);
      xy += (rot(.24+.9*cursor.z)*direction*(.22+.7*rnd.z)+guide*rnd.y*.72)*width;
    }
    gl_Position=vec4((xy/vp*2.-1.)*vec2(1.,-1.),0.,1.);
    float px = scale*ratio;
    float base = max(2.10,px*1.86/sqrt(sampleCount));
    float speck = smoothstep(.969,1.,rnd.y);
    float flicker = .50+.50*sin(clock*(1.1+2.9*rnd.y)+399.*rnd.x);
    float dia = min(11.,base*(.80+.35*rnd.z+.14*p.z+.52*speck));
    gl_PointSize = dia;
    float bright = 3.55*ink.a*px*px/(dia*dia*sampleCount);
    float pulse = .72+.48*flicker + 3.2*speck*flicker + 1.4*loose;
    float shock = 1.+open*.35+influence*cursor.z*.9;
    vec3 c = ink.rgb;
    vec3 axis = vec3(.57735027);
    c = c*cos(hue) + cross(axis,c)*sin(hue) + axis*dot(axis,c)*(1.-cos(hue));
    col = max(c,vec3(0.))*bright*pulse*compensation*shock;
  }`;
  const fragment = `
  precision mediump float;
  varying vec3 col;
  void main() {
    vec2 p = 2.*gl_PointCoord-1.;
    float light = max(0.,1.-dot(p,p));
    gl_FragColor = vec4(col*light*light,1.);
  }`;
  function program(vs,fs){
    const p=gl.createProgram();
    for (const [kind,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
      const shader = gl.createShader(kind);
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(p,shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));
    return p;
  }
  const prog = program(vertex,fragment);
  // A reduced-resolution light buffer gives individual points a soft corona.
  const quad = `attribute vec2 corner;varying vec2 uv;
  void main(){uv=corner*.5+.5;gl_Position=vec4(corner,0.,1.);}`;
  const blur=program(quad,`
    precision highp float;
    uniform sampler2D tex;
    uniform vec2 axis;
    varying vec2 uv;
    void main(){
      vec3 s=texture2D(tex,uv).rgb*.227;
      s+=(texture2D(tex,uv-axis*1.385).rgb+texture2D(tex,uv+axis*1.385).rgb)*.316;
      s+=(texture2D(tex,uv-axis*3.231).rgb+texture2D(tex,uv+axis*3.231).rgb)*.0705;
      gl_FragColor=vec4(s,1.);
    }`);
  const shade=program(quad,`
    precision highp float;
    uniform sampler2D tex,glow;
    varying vec2 uv;
    void main(){
      vec3 c=texture2D(tex,uv).rgb;
      vec3 f=texture2D(glow,uv).rgb;
      vec3 light=max(vec3(0.),1.62*f-.62*vec3(dot(f,vec3(.30,.56,.14))));
      c+=light*.63*(1.-c*.93);
      gl_FragColor=vec4(c,1.);
    }`);
  const quadVertices=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,quadVertices);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const corner1=gl.getAttribLocation(blur,'corner'),corner2=gl.getAttribLocation(shade,'corner');
  const axis=gl.getUniformLocation(blur,'axis');
  gl.useProgram(shade);gl.uniform1i(gl.getUniformLocation(shade,'glow'),1);
  function target(){
    const tex=gl.createTexture(),fbo=gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
    return {tex,fbo,w:0,h:0};
  }
  const focus=target(),temp=target(),soft=target();
  function allocate(out,w,h){
    gl.bindFramebuffer(gl.FRAMEBUFFER,out.fbo);
    gl.viewport(0,0,w,h);
    if(out.w!==w || out.h!==h){
      gl.bindTexture(gl.TEXTURE_2D,out.tex);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      out.w=w;out.h=h;
    }
  }
  function combine(s){
    gl.disable(gl.BLEND);
    for(const loc of Object.values(attrs))gl.disableVertexAttribArray(loc);
    gl.bindBuffer(gl.ARRAY_BUFFER,quadVertices);
    const w=canvas.width,h=canvas.height,x=Math.ceil(w/4),y=Math.ceil(h/4);
    gl.useProgram(blur);gl.enableVertexAttribArray(corner1);
    gl.vertexAttribPointer(corner1,2,gl.FLOAT,false,0,0);
    const radius=Math.min(10,Math.max(3.6,s.size*s.dpr*.005));
    allocate(temp,x,h);
    gl.bindTexture(gl.TEXTURE_2D,focus.tex);gl.uniform2f(axis,radius/w,0);
    gl.drawArrays(gl.TRIANGLES,0,3);
    allocate(soft,x,y);
    gl.bindTexture(gl.TEXTURE_2D,temp.tex);gl.uniform2f(axis,0,radius/h);
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.disableVertexAttribArray(corner1);
    gl.useProgram(shade);gl.enableVertexAttribArray(corner2);
    gl.vertexAttribPointer(corner2,2,gl.FLOAT,false,0,0);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,soft.tex);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,focus.tex);
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.disableVertexAttribArray(corner2);
    gl.useProgram(prog);
  }
  gl.useProgram(prog);
  gl.disable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE,gl.ONE);
  gl.clearColor(0,0,0,1);
  const attrs = {}, uniforms = {};
  for(const k of ['aPos','aRgb','bPos','bRgb'])attrs[k]=gl.getAttribLocation(prog,k);
  for(const k of ['vp','center','tilt','cursor','scale','clock','pct','compensation','spread','ratio','hue','model','prior','sampleCount'])uniforms[k]=gl.getUniformLocation(prog,k);
  const small = Math.min(innerWidth,innerHeight)<640;
  const count = small ? 148000 : 310000;
  gl.uniform1f(uniforms.sampleCount, count);
  // Stratified sampling: reserve enough points for both the faint wake and the highlights.
  function sample(image,type){
    const c=document.createElement('canvas'), w=c.width=1536,h=c.height=1024;
    const g=c.getContext('2d',{willReadFrequently:true});
    g.drawImage(image,0,0,w,h);
    const rgba=g.getImageData(0,0,w,h).data;
    const dist=new Float32Array(w*h);
    let total=0, seed=2108+type;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
    const {max,min,sqrt,sin,cos,exp,abs}=Math;
    for (let j=0,i=0;i<dist.length;i++,j+=4){
      const v=max(rgba[j],rgba[j+1],rgba[j+2]);
      if(v>11)total+=.26+v/298;
      dist[i]=total;
    }
    if(!total)throw new Error('无法读取粒子配色');
    const data = new Float32Array(count*8);
    const dome = (r,a,b)=>sqrt(max(0,r*r-a*a-b*b));
    let ix=0;
    for(let i=0;i<count;i++){
      const target=(i+rand())*total/count;
      while(ix<dist.length-1&&dist[ix]<=target)ix++;
      const j=ix*4, v=max(rgba[j],rgba[j+1],rgba[j+2]);
      const x=(ix%w+rand())/w-.5, y=((ix/w|0)+rand())/w-1/3;
      let z=0;
      if(type===0){
        const a=.87*(x-.12)-.487*(y+.067), b=.487*(x-.12)+.87*(y+.067);
        const torso=dome(.132,a*.342,b);
        const front= .82*(x-.14)+.569*(y+.08);
        const fin= .569*(x-.14)-.82*(y+.08);
        const flipper = min(1,max(0,(-fin-.016)*10))*exp(-front*front*142);
        z=torso*(1.-flipper)+flipper*(.11-.22*fin) - .09*max(0,-x) + .05*sin(x*11)*max(0,-x);
        if(x>.21&&b>.12)z=-.065;
      } else if(type===1){
        const a= .84*(x-.11)+.54*(y+.083);
        z=.045*cos(14*a)+.018*sin(y*28);
      } else if(type===2) {
        z=dome(.18,x-.309,y+.158)+.031*sin(x*17-y*27);
      } else if(type===3) {
        const a=x+.11,b=y+.026;
        z=.056*cos(9*Math.atan2(b,a)+sqrt(a*a+b*b)*5)+.34*b;
      }
      z+=(rand()-.5)*(.011+.033*(1.-v/255));
      const off=i*8;
      data[off]=x; data[off+1]=y; data[off+2]=z; data[off+3]=rand();
      data[off+4]=rgba[j]/255; data[off+5]=rgba[j+1]/255; data[off+6]=rgba[j+2]/255;
      data[off+7]=total/(w*w*(.26+v/298));
      const dest=(rand()*(i+1)|0)*8;
      for(let n=0;n<8;n++){
        const val=data[dest+n]; data[dest+n]=data[off+n]; data[off+n]=val;
      }
    }
    const buf=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,buf);
    gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
    return {buf,type};
  }
  let current=null,prev=null;
  function bind(record,prefix){
    gl.bindBuffer(gl.ARRAY_BUFFER,record.buf);
    for(const [suffix,offset] of [['Pos',0],['Rgb',16]]){
      const id=attrs[prefix+suffix];
      gl.enableVertexAttribArray(id);
      gl.vertexAttribPointer(id,4,gl.FLOAT,false,32,offset);
    }
  }
  function setScene(i,img){
    const next=sample(img,i);
    if(prev&&prev!==current)gl.deleteBuffer(prev.buf);
    prev=current||next; current=next;
    gl.useProgram(prog);
    gl.uniform1f(uniforms.model,current.type);
    gl.uniform1f(uniforms.prior,prev.type);
  }
  function draw(s){
    if(!current)return;
    bind(prev,'a');bind(current,'b');
    gl.enable(gl.BLEND);
    allocate(focus,canvas.width,canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(uniforms.vp,s.w,s.h);
    gl.uniform2f(uniforms.center,s.cx,s.cy);
    gl.uniform2f(uniforms.tilt,s.tiltX,s.tiltY);
    gl.uniform4f(uniforms.cursor,s.mouseX,s.mouseY,s.force,Math.min(140,Math.max(60,s.size*.137)));
    gl.uniform1f(uniforms.scale,s.size);
    gl.uniform1f(uniforms.ratio,s.dpr);
    gl.uniform1f(uniforms.pct,s.transition);
    gl.uniform1f(uniforms.clock,s.t);
    gl.uniform1f(uniforms.hue,s.hue*Math.PI/180);
    gl.uniform1f(uniforms.spread,s.spread);
    gl.uniform1f(uniforms.compensation,1+.7*(1-s.density));
    gl.drawArrays(gl.POINTS,0,Math.round(count*s.density));
    combine(s);
  }
  return {setScene,draw,count};
};
