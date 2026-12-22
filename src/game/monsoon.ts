import * as THREE from 'three';
import { mulberry32 } from './worldData';

// Shared world-space noise keeps aggregate continuous through angled junctions.
export function paving(night: {value:number}, lamps:THREE.Vector3[], color:string) {
  const m = new THREE.MeshPhongMaterial({color, shininess:32, specular:0x18191b});
  m.onBeforeCompile = shader => {
    shader.uniforms.wet = night;
    shader.uniforms.lamps={value:lamps};
    shader.vertexShader = 'varying vec3 streetPoint;\n' + shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      streetPoint = (modelMatrix * vec4(position,1.)).xyz;`);
    shader.fragmentShader = `
      varying vec3 streetPoint;
      uniform float wet;
      uniform vec3 lamps[4];
      float grit(vec2 p){
        vec3 q = fract(p.xyx * vec3(.1031,.1030,.0973));
        q += dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float patchNoise(vec2 p){
        vec2 i=floor(p), f=smoothstep(0.,1.,fract(p));
        return mix(mix(grit(i),grit(i+vec2(1,0)),f.x),
                   mix(grit(i+vec2(0,1)),grit(i+1.),f.x),f.y);
      }
    ` + shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 p=streetPoint.xz;
      float grain=mix(.5,grit(floor(p*67.)),1.-smoothstep(.012,.09,length(fwidth(p))));
      float closeup=1.-smoothstep(6.,27.,length(vViewPosition));
      float wear=patchNoise(p*.75)*.6+patchNoise(p*3.)*.3+grain*.1;
      diffuseColor.rgb*=.77+.43*wear+(grain-.5)*closeup*.23;
    `).replace('#include <opaque_fragment>',`
      float puddle=smoothstep(.48,.67,wear)*wet;
      vec3 ray=normalize(vViewPosition);
      float grazing=pow(1.-abs(dot(ray,normal)),3.);
      outgoingLight += vec3(.08,.16,.24)*puddle*grazing*(.45+grain)*.58;
      if(wet>.5){
        vec3 eye=normalize(cameraPosition-streetPoint);
        vec3 mirrorRay=reflect(-eye,vec3(0,1,0));
        for(int i=0;i<4;++i){
          vec3 delta=lamps[i]-streetPoint;
          float falloff=1.-smoothstep(4.,23.,length(delta));
          float glint=max(0.,dot(normalize(delta),mirrorRay));
          float smear=pow(glint,55.+grain*52.);
          outgoingLight+=vec3(1.,.56,.20)*falloff*(.012+smear*(.07+.75*puddle)*(.28+grain));
        }
      }
      #include <opaque_fragment>`);
  };
  return m;
}

// One full-screen pass. Compare opposite depth slopes to spare flat roads at grazing angles.
export class InkPass {
  private target = new THREE.WebGLRenderTarget(1,1,{depthTexture:new THREE.DepthTexture(1,1),type:THREE.HalfFloatType});
  private camera = new THREE.OrthographicCamera(-1,1,1,-1,0,1);
  private size = new THREE.Vector2();
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
    uniforms:{picture:{value:this.target.texture}, depthMap:{value:this.target.depthTexture},pixel:{value:new THREE.Vector2()}},
    vertexShader:'varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`
      varying vec2 v;
      uniform sampler2D picture,depthMap;
      uniform vec2 pixel;
      float z(vec2 at){return 1.-texture2D(depthMap,at).r;}
      void main(){
        vec2 x=vec2(pixel.x,0.), y=vec2(0.,pixel.y);
        float d=z(v);
        float curve=abs(z(v+x)+z(v-x)-2.*d)+abs(z(v+y)+z(v-y)-2.*d);
        float line=smoothstep(.026,.14,curve/max(.0015,d));
        vec3 c=texture2D(picture,v).rgb;
        c=mix(c,c*.095+vec3(.003,.005,.008),line*.27);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    depthTest:false,depthWrite:false
  }));
  draw(renderer:THREE.WebGLRenderer, scene:THREE.Scene, camera:THREE.Camera){
    renderer.getDrawingBufferSize(this.size);
    this.target.setSize(this.size.x,this.size.y);
    this.quad.material.uniforms.pixel.value.set(1/this.size.x,1/this.size.y);
    renderer.setRenderTarget(this.target);
    renderer.render(scene,camera);
    renderer.setRenderTarget(null);
    renderer.render(this.quad,this.camera);
  }
  dispose(){
    this.target.dispose();
    this.quad.material.dispose();
    this.quad.geometry.dispose();
  }
}

export function drizzle(parent:THREE.Group){
  const random=mulberry32(3982), coords:number[]=[];
  for(let i=0;i<1200;i++){
    const x=random()*36-18,y=random()*12,z=random()*36-18;
    coords.push(x,y,z,x+.032,y+.19,z);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(coords,3));
  const drops=new THREE.LineSegments(geometry,new THREE.LineBasicMaterial({
    color:0xbad9ed,transparent:true,opacity:.23,depthWrite:false
  }));
  parent.add(drops);
  return (time:number,x:number,z:number)=>{
    // Wrap both vertices of a streak together.
    const a=geometry.getAttribute('position');
    for(let i=0;i<a.count;i+=2){
      const y=(coords[i*3+1]-time*9)%12;
      const h=y<0?y+12:y;
      a.setY(i,h);a.setY(i+1,h+.19);
    }
    a.needsUpdate=true;
    drops.position.set(x,0,z);
  };
}
