import * as T from 'three';

// 星球、远云和近地雾在同一片天幕上绘制，云层形状取样自可平铺的噪声。
function weather(seed) {
  const n = 256, data = new Uint8Array(n*n);
  for(let i=0;i<data.length;i++){
    seed = Math.imul(1664525,seed)+1013904223|0;
    data[i] = seed>>>24;
  }
  const tex = new T.DataTexture(data,n,n,T.RedFormat);
  tex.minFilter=tex.magFilter=T.LinearFilter;
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.needsUpdate=true;
  return tex;
}

export function lightCity(scene,renderer,mobile) {
  const sky = new T.Mesh(new T.SphereGeometry(290,48,24),new T.ShaderMaterial({
    depthWrite:false,side:T.BackSide,
    uniforms:{field:{value:weather(27)}},
    vertexShader: 'varying vec3 ray; void main(){ray=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: /* glsl */'varying vec3 ray;\n'+
    'uniform sampler2D field;\n'+
    'float fbm(vec2 p) {float a=.54, f=0.; for(int i=0;i<5;i++){ f+=a*texture2D(field,p/256.).r; p=mat2(1.68,-1.18,1.18,1.68)*p; a*=.5;} return f;}\n'+
    'void main(){\n'+
    ' vec3 d=normalize(ray); float h=max(0.,d.y);\n'+
    ' vec3 c=mix(vec3(1.,.58,.42),vec3(.62,.23,.44),smoothstep(.01,.44,h));\n'+
    ' c=mix(c,vec3(.087,.075,.27),smoothstep(.26,.98,h));\n'+
    ' vec3 sun=normalize(vec3(-.69,.30,-.71)); float dotS=max(0.,dot(d,sun));\n'+
    ' c+=vec3(1.,.66,.3)*pow(dotS,22.)*.66+vec3(1.,.92,.7)*pow(dotS,340.);\n'+
    ' vec3 axis=normalize(vec3(-.344,.363,-1.)); vec3 q=d-axis*dot(axis,d); float r=length(q)/.115;\n'+
    ' if(dot(d,axis)>0. && r<1.){vec3 n=normalize(q/.115-sqrt(max(0.,1.-r*r))*axis);\n'+
    ' float b=sin(dot(q,vec3(37.,127.,0.))+2.4*fbm(q.xy*45.));\n'+
    ' vec3 planet=mix(vec3(.37,.21,.53),vec3(1.,.75,.62),clamp(dot(n,sun)*.75+.6,0.,1.));\n'+
    ' planet+=.045*b+vec3(.53,.53,.58)*pow(r,15.); c=mix(c,planet,.78*(1.-smoothstep(.985,1.,r)));}\n'+
    ' float moon=length(d-normalize(vec3(-.155,.435,-1.))); c+=.63*(1.-smoothstep(.025,.026,moon));\n'+
    ' vec2 uv=d.xz*5./(.28+h); float clouds=fbm(uv);float density=smoothstep(.49,.77,clouds+.12*(1.-h));\n'+
    ' vec3 mist=mix(vec3(.78,.29,.46),vec3(1.15,.79,.61),smoothstep(.34,.70,fbm(uv+.14*d.xy+.1)));\n'+
    ' c=mix(c,mist,density*.86*(1.-smoothstep(.37,.9,h))); c=mix(vec3(1.,.64,.53),c,smoothstep(-.06,.15,d.y));\n'+
    ' gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}'
  }));
  sky.renderOrder=-10;
  scene.add(sky);
  scene.fog=new T.FogExp2(0xf6c4b6,.0082);
  const fill = new T.HemisphereLight(0xfff6f1,0xe3c6ef,1.69);
  const rim = new T.DirectionalLight(0xffe5c4,2.18);
  const bounce = new T.DirectionalLight(0xc0dfff,.75);
  bounce.position.set(-15,15,-16);
  scene.add(fill,rim,rim.target,bounce);
  rim.castShadow=true;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  const range = mobile ? 23 : 34;
  rim.shadow.mapSize.setScalar(mobile?1024:2048);
  Object.assign(rim.shadow.camera,{left:-range,right:range,bottom:-range,top:range,near:.2,far:148});
  rim.shadow.camera.updateProjectionMatrix();
  rim.shadow.bias=-.00035;
  rim.shadow.normalBias=.03;
  return (player,cam)=>{
    sky.position.copy(cam.position);
    const x=Math.round(player.x), z=Math.round(player.z);
    rim.target.position.set(x,0,z);
    rim.position.set(x-41,65,z+27);
  };
}
