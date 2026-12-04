// Use the original cars' reduced exterior shells for traffic, with opaque glass and
// simpler running gear. Paint, trim and wheels share GPU buffers across vehicles.
(() => {
  const cache=new Map(), paints=new Map();
  let details;
  function typed(text,Type){
    const binary=atob(text),bytes=new Uint8Array(binary.length);
    for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
    return new Type(bytes.buffer);
  }
  function shellGeometry(T,parts,isPaint){
    const positions=[],normals=[],colors=[],indices=[];
    const color=new T.Color();
    for(const part of parts){
      if((part.color===-1)!==isPaint)continue;
      const p=typed(part.p,Int16Array),n=typed(part.n,Int8Array),idx=typed(part.i,Uint16Array),offset=positions.length/3;
      color.setHex(part.color);
      for(let i=0;i<p.length;i+=3){
        positions.push(p[i]/8000,p[i+1]/8000,p[i+2]/8000);
        normals.push(n[i],n[i+1],n[i+2]);
        if(!isPaint)colors.push(color.r,color.g,color.b);
      }
      for(const v of idx)indices.push(offset+v);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('normal',new T.BufferAttribute(Int8Array.from(normals),3,true));
    if(!isPaint)g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.setIndex(indices);g.computeBoundingSphere();
    return g;
  }
  // Tire shoulder, barrel and ten spokes are one vertex-colored wheel mesh.
  function wheelGeometry(T,radius,width,side){
    const pts=[],colors=[],idx=[],seg=20,color=new T.Color();
    function vert(x,r,a,c){
      pts.push(x,r*Math.sin(a),r*Math.cos(a));
      color.setHex(c);colors.push(color.r,color.g,color.b);
      return pts.length/3-1;
    }
    function loop(x,r,c){const result=[];for(let i=0;i<seg;i++)result.push(vert(x,r,i*2*Math.PI/seg,c));return result;}
    function join(a,b){for(let i=0;i<seg;i++){const j=(i+1)%seg;idx.push(a[i],b[i],a[j],a[j],b[i],b[j]);}}
    let previous;
    for(const [x,r,c] of [[-1,.57,0x303134],[-1,.79,0x202225],[-.78,.98,0x252629],[-.55,1,0x2b2b2d],[.55,1,0x2b2b2d],[.78,.98,0x252629],[1,.79,0x202225],[1,.67,0x303134]]){
      const ring=loop(x*width*.5,r*radius,c);if(previous)join(previous,ring);previous=ring;
    }
    const outer=side*width*.512;
    const rim=loop(outer,.68*radius,0xa7afb2),inner=loop(outer,.60*radius,0x5c6265),hub=loop(outer*.93,.15*radius,0x8e9496);
    function annulus(a,b){if(side<0)join(b,a);else join(a,b);}
    annulus(rim,inner);annulus(inner,loop(outer*.80,.59*radius,0x303237));
    const center=vert(outer*.79,0,0,0x36383c),face=loop(outer*.79,.60*radius,0x393b3d);
    for(let i=0;i<seg;i++)idx.push(center,face[i],face[(i+1)%seg]);
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5,b=a+.10;
      const v=[vert(outer*.99,.135*radius,a-.051,0xa8acae),vert(outer*1.01,.135*radius,a+.19,0xa8acae),vert(outer,.62*radius,b+.068,0x818b90),vert(outer,.62*radius,b-.035,0xb6bfc2)];
      idx.push(v[0],v[1],v[2],v[0],v[2],v[3]);
    }
    const cap=vert(outer*1.04,0,0,0x888f92);
    for(let i=0;i<seg;i++)idx.push(cap,hub[i],hub[(i+1)%seg]);
    // Wheel faces are viewed from both sides; the outer lip uses a separate ring.
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();return g;
  }
  function mesh(T,g,m){const obj=new T.Mesh(g,m);obj.castShadow=true;return obj;}
  window.buildTrafficModel=function buildTrafficModel(T,id,color){
    if(!Number.isInteger(id)||id<0||id>3)throw new RangeError('Unknown traffic model');
    if(!details)details=new T.MeshStandardMaterial({vertexColors:true,roughness:.47,metalness:.27,side:T.DoubleSide});
    if(!cache.has(id)){
      const src=window.trafficBodies[id],radius=[.37,.334,.42,.36][id],width=[.247,.20,.285,.265][id];
      cache.set(id,{paint:shellGeometry(T,src.parts,true),trim:shellGeometry(T,src.parts,false),
        left:wheelGeometry(T,radius,width,-1),right:wheelGeometry(T,radius,width,1),centers:src.centers});
    }
    if(!paints.has(color))paints.set(color,new T.MeshStandardMaterial({color,metalness:.49,roughness:.29,side:T.DoubleSide}));
    const built=cache.get(id),body=new T.Group();body.add(mesh(T,built.paint,paints.get(color)),mesh(T,built.trim,details));
    const wheels=built.centers.map(center=>{
      const wheel=new T.Group();wheel.position.fromArray(center);
      wheel.add(mesh(T,center[0]<0?built.left:built.right,details));return wheel;
    });
    return {body,wheels};
  };
})();
