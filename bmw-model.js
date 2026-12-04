// BMW M4 Competition M Package by SRT Performance. See assets/CREDITS.txt.
(() => {
 let geometry,centers,materials;
 function read(text,Type){return new Type(Uint8Array.from(atob(text),c=>c.charCodeAt(0)).buffer);}
 function prepare(T){
  const bounds=Array.from({length:4},()=>new T.Box3());
  geometry=window.m4Parts.map(part=>{
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.BufferAttribute(Float32Array.from(read(part.pos,Int16Array),n=>n*.0001),3));
   g.setAttribute('normal',new T.BufferAttribute(read(part.norm,Int8Array),3,true));
   g.setAttribute('uv',new T.BufferAttribute(Float32Array.from(read(part.uv,Int16Array),n=>n/512),2));
   g.setIndex(new T.BufferAttribute(read(part.idx,Uint16Array),1));
   g.computeBoundingBox();if(part.material===27)bounds[part.slot].union(g.boundingBox);
   return g;
  });
  centers=bounds.map(b=>b.getCenter(new T.Vector3()));
  geometry.forEach((g,i)=>{const c=centers[window.m4Parts[i].slot];if(c)g.translate(-c.x,-c.y,-c.z);});
  const textures={};
  for(const [key,url] of Object.entries(window.m4Textures)){
   const tex=new T.TextureLoader().load(url);tex.flipY=false;tex.colorSpace=T.SRGBColorSpace;
   tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;textures[key]=tex;
  }
  const finish=(color,roughness,metalness=0,extra={})=>new T.MeshStandardMaterial({color,roughness,metalness,side:T.DoubleSide,...extra});
  const black=finish(0x242528,.4,.2),rubber=finish(0x454548,.78,.04,{map:textures[11]});
  const atlas=(n,rough,metal)=>finish(0xffffff,rough,metal,{map:textures[n]});
  const lens=finish(0xc9e4f3,.085,.32,{transparent:true,opacity:.16,depthWrite:false});
  const glass=finish(0x90b6c6,.09,.46,{transparent:true,opacity:.43,depthWrite:false});
  materials=[black,atlas(0,.38,.35),null,black,black,atlas(1,.73,.06),black,lens,atlas(2,.3,.38),atlas(3,.59,.05),finish(0xc4c6cc,.25,.83),finish(0xa31018,.2,.45),atlas(4,.61,0),atlas(4,.55,.05),finish(0xc1cdd2,.18,.74),black,atlas(0,.35,.38),black,atlas(0,.48,.22),glass,atlas(2,.25,.45),finish(0xe7f7fc,.18,.3,{emissive:0x889da1}),black,finish(0x73161c,.18,.45),atlas(0,.46,.14),finish(0x9a1c14,.36,.32),atlas(10,.27,.62),rubber];
 }
 window.buildBMWModel=(T,color)=>{
  if(!geometry)prepare(T);
  const body=new T.Group(),wheels=centers.map(c=>{const wheel=new T.Group();wheel.position.copy(c);return wheel;});
  const paint=new T.MeshPhysicalMaterial({color,metalness:.68,roughness:.24,clearcoat:1,clearcoatRoughness:.1,side:T.DoubleSide});
  window.m4Parts.forEach(({slot,material},i)=>{
   const mesh=new T.Mesh(geometry[i],[2,17,18,22,24].includes(material)?paint:materials[material]);
   (slot<0?body:wheels[slot]).add(mesh);mesh.castShadow=!mesh.material.transparent;
  });
  return {body,wheels};
 };
})();
