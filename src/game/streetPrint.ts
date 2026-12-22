import * as THREE from 'three';
/** A single-pass poster-light shader; no full-screen edge or depth buffer. Keeps original Three lights, shadows and fog. */
export function streetPrint(m:THREE.MeshLambertMaterial) {
  if(m.transparent)return m;
  m.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float faceTone = dot(outgoingLight, vec3(.2126,.7152,.0722));
      float inkL = sqrt(max(faceTone, .0001));
      float band = floor(inkL * 7.0 + .5) / 7.0;
      outgoingLight *= mix(1.0, clamp(band*band/max(.015,faceTone), .73, 1.18), .54);
      float profile = abs(dot(normalize(normal),normalize(vViewPosition)));
      outgoingLight = mix(outgoingLight * vec3(.47,.55,.59),outgoingLight,smoothstep(.025,.14,profile));
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey=()=>'astf-street-print-v1'; return m;
}
/** Batch only static, solid built-world props. Animated residents, flags, trees, day/night windows,
 * parcels, lights and authored signs keep their independent identity. Whole batches remain frustum culled. */
export function batchStreetProps(scene:THREE.Scene, skip:Set<THREE.Object3D>) {
  scene.updateMatrixWorld(true);
  type M=THREE.Mesh<THREE.BufferGeometry,THREE.MeshLambertMaterial>;
  const buckets=new Map<string,M[]>(),memo=new Map<string,THREE.MeshLambertMaterial>();
  const anchor=new THREE.Vector3();
  const visit=(o:THREE.Object3D)=>{
    if(skip.has(o)||!o.visible)return;
    if(o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh) && o.material instanceof THREE.MeshLambertMaterial &&
      !o.material.map&&!o.material.transparent&&!o.material.emissive.getHex()&&o.material.side===THREE.FrontSide &&
      !o.material.vertexColors&&!o.geometry.attributes.color && o.matrixWorld.determinant()>0) {
      anchor.setFromMatrixPosition(o.matrixWorld);
      const k=[Math.floor(anchor.x/32),Math.floor(anchor.z/32),o.geometry.uuid,Number(o.material.flatShading),Number(o.castShadow),Number(o.receiveShadow)].join('/');
      const list=buckets.get(k);if(list)list.push(o as M);else buckets.set(k,[o as M]);
    }
    for(const c of o.children) visit(c);
  };
  visit(scene);let input=0,output=0;
  for(const a of buckets.values()){
    if(a.length<4)continue;
    const src=a[0],key=String(src.material.flatShading);
    let m=memo.get(key);if(!m){m=streetPrint(new THREE.MeshLambertMaterial({color:0xffffff,flatShading:src.material.flatShading}));memo.set(key,m);}
    const batch=new THREE.InstancedMesh(src.geometry,m,a.length);
    a.forEach((o,i)=>{batch.setMatrixAt(i,o.matrixWorld);batch.setColorAt(i,o.material.color);});
    batch.castShadow=src.castShadow;batch.receiveShadow=src.receiveShadow;batch.computeBoundingSphere();
    for(const o of a)o.removeFromParent();scene.add(batch);input+=a.length;output++;
  }
  scene.userData.cityBatch={originalDraws:input,batches:output};
}
