import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const files=['assets/architecture.glb','assets/courier.glb','assets/people.glb','assets/traffic.glb','assets/trees.glb','assets/street.glb'];
let scenes:THREE.Group[]=[];
let pending:Promise<void>|undefined;

export function loadModels(){
  if(!pending){
    const loader=new GLTFLoader();
    pending=Promise.all(files.map(async file=>{
      const {scene}=await loader.loadAsync(new URL(file,document.baseURI).href);
      scene.traverse(node=>{
        if(!(node instanceof THREE.Mesh))return;
        node.castShadow=!!node.userData.cast;
        if(node.material.transparent)node.material.depthWrite=false;
        if(node.userData.additive){
          node.material.blending=THREE.AdditiveBlending;
          node.renderOrder=3;
        }
      });
      return scene;
    })).then(result=>{scenes=result}).catch(error=>{pending=undefined;throw error});
  }
  return pending;
}

export function part(root:THREE.Object3D,name:string){
  const obj=root.getObjectByName(name);
  if(!obj)throw Error('Missing model part '+name);
  return obj as THREE.Group;
}

export function model(name:string){
  for(const scene of scenes){
    const source=scene.getObjectByName(name);
    if(source)return source.clone() as THREE.Group;
  }
  throw Error('Missing model '+name);
}

// Clone only the finishes that change per instance. Geometry and maps stay shared.
export function finishes(root:THREE.Object3D){
  const materials=new Map<THREE.Material,THREE.Material>();
  const named:Record<string,THREE.MeshStandardMaterial>={};
  root.traverse(node=>{
    if(!(node instanceof THREE.Mesh))return;
    const original=node.material;
    let copy=materials.get(original);
    if(!copy){copy=original.clone() as THREE.Material;materials.set(original,copy)}
    node.material=copy;
    if(copy.name)named[copy.name]=node.material;
  });
  return named;
}

// Static fittings share one draw per component across the neighbourhood.
export function batchArchitecture(scene:THREE.Scene){
  const sets=new Map<THREE.BufferGeometry,THREE.Mesh[]>();
  scene.updateMatrixWorld(true);
  scene.traverse(root=>{
    if(root.name!=='streetLamp' && root.name!=='alleyWindow')return;
    root.traverse(mesh=>{
      if(!(mesh instanceof THREE.Mesh))return;
      const list=sets.get(mesh.geometry)??[];
      list.push(mesh);sets.set(mesh.geometry,list);
    });
  });
  for(const [geometry,list] of sets){
    const batch=new THREE.InstancedMesh(geometry,list[0].material,list.length);
    batch.castShadow=list[0].castShadow;
    batch.receiveShadow=true;
    list.forEach((mesh,i)=>{batch.setMatrixAt(i,mesh.matrixWorld);mesh.removeFromParent()});
    scene.add(batch);
  }
}
