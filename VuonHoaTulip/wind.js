(() => {
  const canvas = document.getElementById('windCanvas');
  if (!canvas || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const image = new Image();
  image.src = 'tulips.png';
  image.onload = () => {
    let gl;
    try {gl = canvas.getContext('webgl', {alpha:false, antialias:false, powerPreference:'low-power'});} catch {}
    if (!gl) return fallback(canvas, image);
    const vert = 'attribute vec2 a; varying vec2 v; void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}';
    const frag = `
      precision mediump float;
      varying vec2 v;
      uniform sampler2D photo;
      uniform vec2 crop;
      uniform float t;
      float bend(vec2 p,vec2 c,vec2 size,float phase,float strength){
        vec2 d=(p-c)/size;
        float mask=1.-smoothstep(.48,1.18,dot(d,d));
        float swing=sin(t*1.65+phase)*.82+sin(t*2.65+phase*.6)*.18;
        return mask*swing*strength;
      }
      void main(){
        vec2 p=vec2(v.x,1.-v.y)*crop+vec2((1.-crop.x)*.5,(1.-crop.y)*.52);
        float dx=0.
          +bend(p,vec2(0.3000,0.8630),vec2(0.2050,0.1230),0.2000,0.0115)
          +bend(p,vec2(0.6300,0.9250),vec2(0.1550,0.1040),0.7200,0.0095)
          +bend(p,vec2(0.8300,0.7140),vec2(0.1030,0.0720),1.1500,0.0093)
          +bend(p,vec2(0.5600,0.7620),vec2(0.0950,0.0840),0.4800,0.0085)
          +bend(p,vec2(0.1350,0.7370),vec2(0.1050,0.0820),0.9400,0.0085)
          +bend(p,vec2(0.2400,0.6980),vec2(0.0750,0.0650),1.3200,0.0065)
          +bend(p,vec2(0.4500,0.6830),vec2(0.0880,0.0660),0.2800,0.0070)
          +bend(p,vec2(0.6500,0.6250),vec2(0.0700,0.0660),1.0400,0.0050)
          +bend(p,vec2(0.1970,0.6120),vec2(0.0570,0.0500),0.7500,0.0043)
          +bend(p,vec2(0.3350,0.6100),vec2(0.0670,0.0500),0.2600,0.0045)
          +bend(p,vec2(0.5050,0.6280),vec2(0.0480,0.0500),1.1000,0.0043)
          +bend(p,vec2(0.7900,0.6100),vec2(0.0680,0.0460),1.5700,0.0038)
          +bend(p,vec2(0.9000,0.6400),vec2(0.0570,0.0530),0.4600,0.0047)
          +bend(p,vec2(0.0670,0.6110),vec2(0.0540,0.0510),1.4000,0.0043)
          +bend(p,vec2(0.9400,0.8890),vec2(0.0580,0.0660),0.8000,0.0065)
          +bend(p,vec2(0.0430,0.8850),vec2(0.0470,0.0580),1.3000,0.0058)
          +bend(p,vec2(0.3900,0.5630),vec2(0.0440,0.0320),0.5000,0.0021)
          +bend(p,vec2(0.5900,0.5630),vec2(0.0390,0.0330),1.4000,0.0021)
          +bend(p,vec2(0.7300,0.5720),vec2(0.0480,0.0320),0.8500,0.0025)
          +bend(p,vec2(0.1900,0.5580),vec2(0.0410,0.0310),1.1000,0.0020)
          ;
        float field=smoothstep(.535,.57,p.y);
        float edge=smoothstep(0.,.035,p.x)*(1.-smoothstep(.965,1.,p.x));
        p.x+=clamp(dx,-.013,.013)*field*edge;
        gl_FragColor=texture2D(photo,clamp(p,0.,1.));
      }`;
    try {
      function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
      const prog=gl.createProgram();
      gl.attachShader(prog,shader(gl.VERTEX_SHADER,vert));gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,frag));gl.linkProgram(prog);
      if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
      gl.useProgram(prog);
      const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
      const a=gl.getAttribLocation(prog,'a');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
      const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
      const crop=gl.getUniformLocation(prog,'crop'),t=gl.getUniformLocation(prog,'t');
      const start=performance.now();
      function resize(){
        const ratio=Math.min(devicePixelRatio||1,1.65);
        canvas.width=Math.round(canvas.clientWidth*ratio);canvas.height=Math.round(canvas.clientHeight*ratio);
        gl.viewport(0,0,canvas.width,canvas.height);
        const a=canvas.width/canvas.height,b=image.width/image.height;
        gl.uniform2f(crop,Math.min(1,a/b),Math.min(1,b/a));
      }
      resize();window.addEventListener('resize',resize);
      canvas.dataset.engine='wind-webgl';canvas.dataset.frames='0';
      let count=0,last=0;
      function frame(now){requestAnimationFrame(frame);if(document.hidden||now-last<30)return;last=now;gl.uniform1f(t,(now-start)*.001);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);canvas.dataset.frames=String(++count);}
      requestAnimationFrame(frame);
      canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();canvas.style.display='none';});
    }catch(e){console.warn('Wind rendering fallback',e);const replacement=canvas.cloneNode();canvas.replaceWith(replacement);fallback(replacement,image);}
  };
  function fallback(canvas,image){
    const ctx=canvas.getContext('2d');if(!ctx)return;
    canvas.dataset.engine='wind-canvas2d';let start=performance.now(),last=0,count=0;
    function resize(){canvas.width=Math.round(canvas.clientWidth);canvas.height=Math.round(canvas.clientHeight)}
    resize();window.addEventListener('resize',resize);
    function frame(now){
      requestAnimationFrame(frame);if(document.hidden||now-last<33)return;last=now;
      const w=canvas.width,h=canvas.height,scale=Math.max(w/image.width,h/image.height),sw=w/scale,sh=h/scale,sx=(image.width-sw)*.5,sy=(image.height-sh)*.52,t=(now-start)*.001;
      ctx.drawImage(image,sx,sy,sw,sh,0,0,w,h);
      const first=Math.max(0,Math.floor((image.height*.535-sy)*scale));
      const flowers=[[0.3,0.863,0.205,0.123,0.2,0.0115],[0.63,0.925,0.155,0.104,0.72,0.0095],[0.83,0.714,0.103,0.072,1.15,0.0093],[0.56,0.762,0.095,0.084,0.48,0.0085],[0.135,0.737,0.105,0.082,0.94,0.0085],[0.24,0.698,0.075,0.065,1.32,0.0065],[0.45,0.683,0.088,0.066,0.28,0.007],[0.65,0.625,0.07,0.066,1.04,0.005],[0.197,0.612,0.057,0.05,0.75,0.0043],[0.335,0.61,0.067,0.05,0.26,0.0045],[0.505,0.628,0.048,0.05,1.1,0.0043],[0.79,0.61,0.068,0.046,1.57,0.0038],[0.9,0.64,0.057,0.053,0.46,0.0047],[0.067,0.611,0.054,0.051,1.4,0.0043],[0.94,0.889,0.058,0.066,0.8,0.0065],[0.043,0.885,0.047,0.058,1.3,0.0058],[0.39,0.563,0.044,0.032,0.5,0.0021],[0.59,0.563,0.039,0.033,1.4,0.0021],[0.73,0.572,0.048,0.032,0.85,0.0025],[0.19,0.558,0.041,0.031,1.1,0.002]];
      const swings=flowers.map(f=>(Math.sin(t*1.65+f[4])*.82+Math.sin(t*2.65+f[4]*.6)*.18)*f[5]);
      const step=(lo,hi,x)=>{let z=Math.max(0,Math.min(1,(x-lo)/(hi-lo)));return z*z*(3-2*z)};
      const cols=Math.min(24,Math.max(14,Math.ceil(w/42))),row=Math.max(5,Math.round(h/130));
      for(let y=first;y<h;y+=row){
        const py=(sy+(y+row/2)/scale)/image.height,field=step(.535,.57,py),depth=step(.535,.79,py);
        const dy=0;
        const h2=Math.min(row,h-y);
        const sample=[];
        for(let i=0;i<=cols;i++){
          const px=(sx+w*i/cols/scale)/image.width;
          let dx=0;
          for(let k=0;k<flowers.length;k++){const f=flowers[k];let u=(px-f[0])/f[2],v=(py-f[1])/f[3];dx+=(1-step(.48,1.18,u*u+v*v))*swings[k]}
          const edge=step(0,.035,px)*(1-step(.965,1,px));
          sample.push(Math.max(0,Math.min(image.width,(px+Math.max(-.013,Math.min(.013,dx))*field*edge)*image.width)));
        }
        for(let i=0;i<cols;i++){
          const x=w*i/cols,x2=w*(i+1)/cols,sourceY=Math.max(0,Math.min(image.height-h2/scale,sy+y/scale+dy));
          ctx.drawImage(image,sample[i],sourceY,Math.max(.1,sample[i+1]-sample[i]),h2/scale,x,y,x2-x+.25,h2);
        }
      }
      canvas.dataset.frames=String(++count);
    }
    requestAnimationFrame(frame);
  }
})();
