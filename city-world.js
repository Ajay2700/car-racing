// Procedural west-coast city, in metres. Positive x is inland and negative z is north.
window.buildCityWorld = function buildCityWorld(T, scene) {
  const group = new T.Group();
  group.name = 'Coastal city';
  const solids = [], ownedGeometry = new Set(), ownedMaterials = new Set(), ownedTextures = new Set();
  const batches = new Map(), mtx = new T.Object3D();
  const box = new T.BoxGeometry(), disk = new T.CylinderGeometry(.5,.5,1,14);
  const pipe = new T.CylinderGeometry(.5,.5,1,7), ball = new T.SphereGeometry(.5,8,6);
  let seed = 7458391;
  function rand() { seed = (Math.imul(seed,1664525)+1013904223) >>> 0; return seed / 4294967296; }
  const between = (a,b) => a+(b-a)*rand();
  const pick = arr => arr[Math.floor(rand()*arr.length)];
  function mat(color, extra) {
    const m = new T.MeshStandardMaterial({color, roughness:.82, ...extra});
    ownedMaterials.add(m); return m;
  }
  const surfaces = mat(0xffffff), metal = mat(0xffffff,{metalness:.47,roughness:.42});
  const paint = mat(0xffffff,{polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  function texture(w,h,draw,repeat=true) {
    const c=document.createElement('canvas'); c.width=w; c.height=h;
    draw(c.getContext('2d'),w,h);
    const t=new T.CanvasTexture(c); t.colorSpace=T.SRGBColorSpace;
    t.anisotropy=4;
    if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping;
    ownedTextures.add(t); return t;
  }
  function noiseMap(w,h,base,range){
    return texture(w,h,(ctx,w,h)=>{
      const image=ctx.createImageData(w,h);
      for(let i=0;i<w*h;i++){const shade=between(-range,range);for(let j=0;j<3;j++)image.data[i*4+j]=base[j]+shade;image.data[i*4+3]=255;}
      ctx.putImageData(image,0,0);
    });
  }
  // Each facade tile spans four rooms by three floors. UVs follow metres, so the
  // windows keep their scale on towers, apartment blocks and small corner buildings.
  function facade(type) {
    const glass=type==='glass', retail=type==='store', brick=type==='brick';
    const t=texture(256,192,(ctx,w,h)=>{
      ctx.fillStyle=glass?'#68818d':retail?'#bdad96':brick?'#97776b':'#e0d9c8';
      ctx.fillRect(0,0,w,h);
      if(brick){ctx.fillStyle='#6f655e';for(let y=0;y<h;y+=6){ctx.fillRect(0,y,w,1);for(let x=(y%12?8:0);x<w;x+=16)ctx.fillRect(x,y,1,6);}}
      for(let y=0;y<3;y++)for(let x=0;x<4;x++){
        const l=x*64+(glass?2:retail?5:10), top=y*64+(glass?2:12);
        const wid=glass?61:retail?55:42,hei=glass?60:retail?50:37;
        ctx.fillStyle='#515b60';ctx.fillRect(l-2,top-2,wid+4,hei+4);
        const g=ctx.createLinearGradient(l,top,l+wid*.26,top+hei);
        const tint=Math.floor(between(0,19));
        g.addColorStop(0,'rgb('+(104+tint)+','+(132+tint)+','+(143+tint)+')');
        g.addColorStop(.60,'rgb('+(70+tint)+','+(90+tint)+','+(97+tint)+')');
        g.addColorStop(1,glass?'#809197':'#59564e');ctx.fillStyle=g;ctx.fillRect(l,top,wid,hei);
        if(!glass&&rand()<.54){const blind=between(.13,.69)*hei;ctx.fillStyle=pick(['#a49e8e','#b4b1a2','#9c9a91']);ctx.fillRect(l,top,wid,blind);
          ctx.fillStyle='rgba(72,69,66,.21)';for(let k=3;k<blind;k+=3)ctx.fillRect(l,top+k,wid,1);}
        ctx.fillStyle=glass?'#354a53':'#646b69';ctx.fillRect(l+wid*.51,top,2,hei);
        if(glass||retail)ctx.fillRect(l,top+hei*.67,wid,2);
        else {ctx.fillStyle='#b6ab97';ctx.fillRect(l-4,top+hei+2,wid+8,3);}
      }
    });
    return mat(0xffffff,{map:t,roughness:glass?.29:.71,metalness:glass?.30:.06});
  }
  const facades=[facade('stucco'),facade('brick'),facade('glass'),facade('store')];
  // Instance the street furniture, roofs and curbs by geometry/material pair.
  function item(geo,material,color,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0) {
    const key=geo.uuid+material.uuid;
    let list=batches.get(key);
    if(!list){list={geo,material,matrices:[],colors:[]};batches.set(key,list);}
    mtx.position.set(x,y,z);mtx.rotation.set(rx,ry,rz,'YXZ');mtx.scale.set(sx,sy,sz);mtx.updateMatrix();
    list.matrices.push(mtx.matrix.clone());list.colors.push(color);
  }
  const cub=(x,y,z,w,h,d,c,material=surfaces,rx=0,ry=0,rz=0)=>item(box,material,c,x,y,z,w,h,d,rx,ry,rz);
  const solid=(x,z,w,d)=>solids.push({minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2});
  const post=(x,y,z,d,h,c)=>item(pipe,metal,c,x,y,z,d,h,d);
  function rod(a,b,d,c,material=metal){
    const delta=new T.Vector3(...b).sub(new T.Vector3(...a));
    const e=new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),delta.clone().normalize()),'YXZ');
    item(pipe,material,c,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,d,delta.length(),d,e.x,e.y,e.z);
  }
  function combined(positions,uv,material,colors){
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    if(uv)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    if(colors)g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.computeVertexNormals(); g.computeBoundingSphere();
    const mesh=new T.Mesh(g,material);mesh.receiveShadow=true;group.add(mesh);ownedGeometry.add(g);return mesh;
  }
  function plane(x,y,z,w,d,material,tilesX,tilesZ){
    combined([x-w/2,y,z-d/2,x-w/2,y,z+d/2,x+w/2,y,z+d/2,x-w/2,y,z-d/2,x+w/2,y,z+d/2,x+w/2,y,z-d/2],
      [0,0,0,tilesZ,tilesX,tilesZ,0,0,tilesX,tilesZ,tilesX,0],material);
  }
  const asphalt=noiseMap(128,128,[80,80,78],11);
  plane(20,-.017,0,864,904,mat(0xffffff,{map:asphalt}),260,260);
  const paving=noiseMap(128,128,[202,195,181],6);
  const curbMat=mat(0xffffff,{map:paving});
  const sand=noiseMap(128,128,[216,195,155],11);
  plane(-464,-.085,0,108,1600,mat(0xffffff,{map:sand}),46,365);
  const oceanTex=texture(256,128,(ctx,w,h)=>{
    ctx.fillStyle='#447d89';ctx.fillRect(0,0,w,h);
    for(let i=0;i<1500;i++){ctx.fillStyle=pick(['#578d98','#387482','#54929d','#3f808c']);ctx.fillRect(rand()*w,rand()*h,between(1,12),between(.5,1.5));}
  });
  plane(-1320,-.23,0,1610,2400,mat(0xc0e8eb,{map:oceanTex,roughness:.30,metalness:.19}),102,142);
  for(let i=0;i<85;i++)cub(-515+between(-3,3),-.113,-730+i*17.4,between(.6,2.5),.04,between(8,19),0xd9e4d5);
  plane(-417,.014,0,12,900,curbMat,2,180);
  const hillsPos=[],hillsCol=[];
  for(let iz=0;iz<15;iz++)for(let ix=0;ix<100;ix++){
    const vertex=(a,b)=>{const x=-1600+a*32,z=-458-b*32;
      const peaks=47+36*Math.sin(x*.009)+21*Math.sin(x*.021+1)+14*Math.sin(x*.044);
      const y=b*.92+Math.sin(b/14*Math.PI*.83)*Math.max(15,peaks)*(1+.19*Math.sin(x*.017+b*.58));
      return [x,y-1,z];};
    for(const tri of [[[ix,iz],[ix+1,iz],[ix,iz+1]],[[ix+1,iz],[ix+1,iz+1],[ix,iz+1]]]){
      const col=new T.Color().setHSL(.173+between(-.014,.014),.17,between(.30,.36),T.SRGBColorSpace);
      for(const ab of tri){hillsPos.push(...vertex(...ab));hillsCol.push(col.r,col.g,col.b);}
    }
  }
  combined(hillsPos,null,mat(0xffffff,{vertexColors:true,flatShading:true}),hillsCol);
  const facadeGeometry=facades.map(()=>({pos:[],uv:[]}));
  function architecture(x,z,w,d,y,h,style) {
    const bucket=facadeGeometry[style],x0=x-w/2,x1=x+w/2,z0=z-d/2,z1=z+d/2;
    function wall(a,b,span){
      const A=[a[0],y,a[1]],B=[b[0],y,b[1]],C=[b[0],y+h,b[1]],D=[a[0],y+h,a[1]];
      bucket.pos.push(...A,...B,...C,...A,...C,...D);
      const u=Math.max(.25,Math.round(span/3.35)*.25), v=Math.max(1/3,Math.round(h/3.25)/3);
      bucket.uv.push(0,0,u,0,u,v,0,0,u,v,0,v);
    }
    wall([x0,z1],[x1,z1],w);wall([x1,z1],[x1,z0],d);wall([x1,z0],[x0,z0],w);wall([x0,z0],[x0,z1],d);
    cub(x,y+h+.12,z,w+.36,.26,d+.36,0xbebab0);
  }
  const signDefs=[
    ['PALOMA','MOTOR HOTEL','#10686d'],['MAR VISTA','PHARMACY','#3f555d'],['CANYON','RECORDS','#825a52'],
    ['SOLANA','COFFEE ROASTERS','#9e5a3a'],['OCEAN PARK','SURF SUPPLY','#42838a'],['VALLE','FLOWER MARKET','#526749'],
    ['PACIFIC','PICTURE HOUSE','#913f44'],['JUNIPER','BAKERY','#726453'],['LUZ','FINE FOODS','#536b52']
  ];
  const signs=signDefs.map(([title,sub,bg])=>{
    const t=texture(512,128,(ctx,w,h)=>{
      ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);ctx.fillStyle='#fff0c8';ctx.textAlign='center';
      ctx.font='bold 57px Helvetica, Arial, sans-serif';ctx.fillText(title,w/2,66,475);
      ctx.font='bold 21px Helvetica, Arial, sans-serif';ctx.fillText(sub,w/2,103);
      ctx.fillRect(10,8,w-20,2);ctx.fillRect(10,h-10,w-20,2);
    },false);
    return mat(0xffffff,{map:t});
  });
  const signPlane=new T.PlaneGeometry(1,1);
  function building(x,z,w,d,h,style,shop,orient){
    solid(x,z,w,d);
    if(shop){architecture(x,z,w,d,.2,3.4,3);architecture(x,z,w,d,3.6,Math.max(1,h-3.6),style);}
    else architecture(x,z,w,d,.21,h,style);
    const top=h+.4;
    cub(x,top+.38,z,w*.97,.52,d*.97,0xb5b2a6);
    const inset=between(.5,1);
    cub(x,top+.59,z,w-inset,.19,d-inset,0x797d7b);
    for(let i=0;i<Math.min(3,Math.ceil(w/15));i++){
      const px=x+between(-.24,.24)*w,pz=z+between(-.22,.22)*d;
      cub(px,top+1.04,pz,2.3,.93,3.3,0xa0a6a4);item(disk,metal,0x545e5d,px,top+1.52,pz,.97,.11,.97);
    }
    if(shop){
      const direction=orient>0?1:-1,face=z+d/2*direction;
      const c=pick([0x796b56,0x587e7c,0xad724c,0x515966,0x9a614e]);
      cub(x,3.13,face+direction*.8,w*.88,.14,1.66,c,surfaces,-direction*.14);
      for(const k of [-.35,0,.35])cub(x+k*w,1.65,face+direction*.10,.21,3.1,.24,0xc6beb0);
      if(rand()<.8){const sg=pick(signs);item(signPlane,sg,0xffffff,x,4.45,face+direction*.22,Math.min(12,w*.75),2,1,0,direction<0?Math.PI:0);}
    }
    if(h>30){const crown=h*.13;architecture(x,z,w*.74,d*.72,h+.65,crown,style);cub(x,h+crown+1.28,z,w*.47,1.2,d*.48,0x949b9e);}
  }
  // A feather palm is one reusable crown mesh; individual leaflets taper and hang.
  const palmPos=[],palmColors=[];
  function leaf(a,b,c,color){
    const col=new T.Color(color);palmPos.push(...a,...b,...c);
    for(let i=0;i<3;i++)palmColors.push(col.r,col.g,col.b);
  }
  for(let k=0;k<11;k++){
    const a=k*2.40,rad=between(2.0,3.1),base=between(.9,1.6),drop=between(1.4,2.7);
    const point=t=>[Math.cos(a)*t*rad,Math.sin(t*Math.PI*.87)*base-t*t*drop,Math.sin(a)*t*rad];
    for(let j=0;j<13;j++){
      const t=j/13,p=point(t),q=point((j+1)/13),outer=Math.sin((t*.91+.045)*Math.PI)*.65+.04;
      leaf([p[0]-.035,p[1],p[2]],q,[p[0]+.035,p[1],p[2]],0x828157);
      for(const side of [-1,1]){
        const tip=[q[0]-Math.sin(a)*side*outer+Math.cos(a)*.35,q[1]-.15-outer*.73,q[2]+Math.cos(a)*side*outer+Math.sin(a)*.35];
        leaf(p,tip,q,pick([0x586b3e,0x708049,0x637941,0x829056,0x54673f]));
      }
    }
  }
  const crownGeo=new T.BufferGeometry();crownGeo.setAttribute('position',new T.Float32BufferAttribute(palmPos,3));crownGeo.setAttribute('color',new T.Float32BufferAttribute(palmColors,3));crownGeo.computeVertexNormals();
  const leafMat=mat(0xffffff,{vertexColors:true,side:T.DoubleSide});
  const trunk=new T.CylinderGeometry(.13,.23,1,8);
  function palm(x,z,h){
    const lean=between(-.55,.55);
    item(trunk,surfaces,0x80705b,x+lean*.5,h*.5,z,1,h,1,0,0,-lean/h);
    for(let i=2;i<=6;i++){const y=h*i/7;item(pipe,surfaces,0x655b49,x+lean*i/7,y,z,.39-i*.016,.077,.39-i*.016);}
    item(ball,surfaces,0x715b41,x+lean,h-.2,z,.65,1.0,.65);
    const s=between(.83,1.25);item(crownGeo,leafMat,0xffffff,x+lean,h,z,s,s,s,0,rand()*6.28);
  }
  const treeGeo=new T.IcosahedronGeometry(.5,1);
  function tree(x,z,h){
    post(x,h*.28,z,.34,h*.54,0x766a53);
    for(const [ox,oz,oy,r] of [[-.65,.1,.65,.55],[.75,-.2,.64,.52],[0,.25,.83,.55]]){
      item(treeGeo,surfaces,pick([0x63734e,0x74825b,0x61764e]),x+ox,h*oy,z+oz,h*r,h*r*.83,h*r,0,rand()*6);
    }
  }
  function lamp(x,z,turn){
    const side=turn>0?1:-1;post(x,3.4,z,.145,6.8,0x8f9691);
    rod([x,6.73,z],[x+side*.85,7.06,z],.12,0x99a19e);
    cub(x+side*1.21,7.04,z,1.00,.20,.38,0x737c7c,metal);
    cub(x+side*1.39,6.923,z,.55,.024,.25,0xf0e3c6);
  }
  const avenues=['Ocean Boulevard','Paloma Avenue','Alta Vista Avenue','Arroyo Drive','Civic Avenue','Grand Avenue','Alameda Avenue','Broadway','Union Avenue'];
  const streets=['Canyon Road','Hillside Drive','Sunset Boulevard','Juniper Street','Market Street','Olympic Road','Studio Street','Pacific Street','Harbor Drive'];
  const streetNames=[...avenues,...streets];
  const streetAtlas=texture(512,1024,(ctx,w,h)=>{
    ctx.fillStyle='#305e57';ctx.fillRect(0,0,w,h);ctx.font='bold 36px Helvetica, Arial, sans-serif';ctx.textAlign='center';
    streetNames.forEach((n,i)=>{let y=i*54;ctx.fillStyle='#daebd8';ctx.fillRect(3,y+2,w-6,2);ctx.fillRect(3,y+50,w-6,2);ctx.fillText(n,w/2,y+39,484);});
  },false);
  const streetPos=[],streetUV=[];
  function streetSign(x,y,z,row,turned){
    const u=1.36, v=.19, rowTop=1-(row*54+1)/1024,rowBottom=1-(row*54+53)/1024;
    const p=(a,b)=>[x+(turned?0:a),y+b,z+(turned?a:0)];
    streetPos.push(...p(-u,-v),...p(u,-v),...p(u,v),...p(-u,-v),...p(u,v),...p(-u,v));
    streetUV.push(0,rowBottom,1,rowBottom,1,rowTop,0,rowBottom,1,rowTop,0,rowTop);
    const shift=.016;
    const p2=(a,b)=>[x+(turned?shift:a),y+b,z+(turned?a:-shift)];
    streetPos.push(...p2(u,-v),...p2(-u,-v),...p2(-u,v),...p2(u,-v),...p2(-u,v),...p2(u,v));
    streetUV.push(0,rowBottom,1,rowBottom,1,rowTop,0,rowBottom,1,rowTop,0,rowTop);
  }
  const lenses=[],signalMaterial=new T.MeshBasicMaterial({color:0xffffff});
  ownedMaterials.add(signalMaterial);
  let stopCached;
  for(let gx=-4;gx<=4;gx++)for(let gz=-4;gz<=4;gz++){
    const x=gx*100,z=gz*100;
    // Stop bars face traffic approaching along the right travel lane.
    for(const s of [-1,1]){
      for(let k=-4;k<=4;k++){
        cub(x+k*1.7,.012,z+s*10.8,.55,.021,2.2,0xd4d0bf,paint);
        cub(x+s*10.8,.014,z+k*1.7,2.2,.021,.55,0xd4d0bf,paint);
      }
      cub(x+s*4.5,.017,z+s*13.0,7.25,.02,.33,0xe2dece,paint);
      cub(x+s*13.0,.017,z-s*4.5,.33,.02,7.25,0xe2dece,paint);
    }
    for(const horizontal of [false,true]){
      if((horizontal?gx:gz)===4)continue;
      const X=horizontal?x+50:x,Z=horizontal?z:z+50;
      for(const offset of [-.16,.16]){
        cub(X+(horizontal?0:offset),.008,Z+(horizontal?offset:0),horizontal?74:.12,.02,horizontal?.12:74,0xd0a044,paint);
      }
      for(const side of [-1,1])for(let k=-3;k<=3;k++)
        cub(X+(horizontal?k*10:side*4.25),.01,Z+(horizontal?side*4.25:k*10),horizontal?3.15:.105,.02,horizontal?.105:3.15,0xc5c4b6,paint);
    }
    // Alternating signalized junctions and four-way stops keep sightlines open.
    const light=((gx+gz)%2)===0;
    for(const s of [-1,1]){
      const px=x+s*10.2,pz=z+s*10.2;
      if(s===1){
        if(!light)post(px,1.62,pz,.076,3.24,0xa1a29a);
        streetSign(px,3.24,pz,4+gx,false);streetSign(px,3.65,pz,13+gz,true);
        post(px,3.43,pz,.077,.55,0xa1a29a);
      }
      if(light){
        post(px,2.6,pz,.18,5.2,0x767c73);rod([px,5.08,pz],[px-s*6,5.08,pz],.145,0x81867b);
        cub(px-s*5.66,4.74,pz,.44,1.02,.34,0x333a35);
        for(let j=0;j<3;j++){
          item(disk,signalMaterial,0x1a2423,px-s*5.66,5.02-j*.28,pz-s*.185,.20,.04,.20,Math.PI/2);
          lenses.push({offset:x*.013+z*.021,level:j});
        }
      }else{
        post(px,1.16,pz,.076,2.32,0xa1a29a);
        const stopGeo=stopSignGeometry();
        item(stopGeo,surfaces,0xab4d42,px,2.19,pz,.70,.07,.70,Math.PI/2);
      }
    }
  }
  function stopSignGeometry(){return stopCached||(stopCached=new T.CylinderGeometry(.5,.5,1,8));}
  // City blocks alternate urban typologies across the coastal, midtown and inland districts.
  for(let ix=0;ix<8;ix++)for(let iz=0;iz<8;iz++){
    const x=-350+ix*100,z=-350+iz*100,park=(ix===2&&iz===3)||(ix===4&&iz===5);
    cub(x,.067,z,82,.155,82,0xe3d9c7,curbMat);
    cub(x,.169,z,72,.06,72,park?0x819066:0xb7b09e);
    const corners=[[-1,-1],[1,-1],[-1,1],[1,1]];
    if(park){
      cub(x,.213,z,5,.06,70,0xcdbea2);cub(x,.215,z,70,.06,5,0xcdbea2);
      for(const [a,b] of corners){tree(x+a*18,z+b*20,between(5.8,8.2));tree(x+a*30,z+b*9,between(5.2,7.4));}
      item(disk,surfaces,0xd2c8b6,x, .34,z,8,.35,8);
    }else if(ix>=5 && Math.abs(z)<235){
      const h=between(32,75)+(ix===7&&iz===3?37:0);
      building(x-11,z-9,between(25,36),between(27,39),h,ix%2?2:0,false,1);
      building(x+22,z+19,between(14,22),between(15,23),between(12,24),pick([0,2]),true,1);
    }else{
      for(const [a,b] of corners){
        const coastal=ix<2,w=between(20,31),d=between(20,30);
        const h=coastal?between(5.5,15):between(7,24);
        building(x+a*20,z+b*20,w,d,h,pick(coastal?[0,0,1]:[0,1,1,2]),coastal||rand()<.53,b);
      }
    }
    for(const side of [-1,1]){
      const px=x+side*38.1;
      lamp(px,z-14,side);
      if(ix<3 || iz===3)palm(px,z+19,between(7.4,11));
      else tree(px,z+19,between(4.6,6.9));
      if((ix+iz)%3===0){
        cub(px,.565,z+6,.57,.14,1.8,0x856d52);
        cub(px-side*.26,.79,z+6,.11,.57,1.8,0x7c6750);
        for(const k of [-.62,.62])cub(px,.35,z+6+k,.49,.58,.079,0x59605c,metal);
      }
    }
    for(let k=-2;k<=2;k++)for(const side of [-1,1]){
      cub(x+side*39.55,.147,z+k*13,3.1,.007,.025,0xa8a699);
      cub(x+k*13,.147,z+side*39.55,.025,.007,3.1,0xa8a699);
    }
  }
  for(let i=-12;i<=12;i++){palm(-413.9,i*36+4,between(8,12));if(i%2===0)lamp(-411.7,i*36+12,1);}
  // Beach huts and the Pacific pier sit clear of the boulevard.
  for(const z of [-338,-143,112,294]){
    const x=-449;
    for(const a of [-1,1])for(const b of [-1,1])post(x+a*1.6,.81,z+b*1.32,.23,1.74,0xab9473);
    cub(x,1.75,z,5.3,.19,4.3,0xb6b5a0);cub(x+.25,2.83,z,3.25,1.99,2.88,0x92b2ad);
    cub(x+.25,3.54,z,3.30,.48,2.94,0x48676d);cub(x+.25,3.97,z,4.0,.17,3.39,0xc3d0bf);
    for(let i=0;i<7;i++)cub(x+2.45+i*.22,1.65-i*.21,z, .32,.12,.98,0xb9a388);
    solid(x,z,5.3,4.3);
  }
  cub(-530,2.18,52,145,.62,8,0xa48c72);
  for(let i=0;i<24;i++)for(const s of [-1,1]){
    post(-461-i*6.05,.95,52+s*3.25,.62,4.8,0x786952);
    post(-461-i*6.05,2.93,52+s*3.8,.13,1.13,0xb7afb0);
  }
  for(const side of [-1,1])cub(-530,3.42,52+side*3.8,145,.11,.1,0xcfc5ae);
  // Ferris wheel on the pier. Tubular rim, spokes, gondolas and inclined support legs.
  const wheelGroup=new T.TorusGeometry(1,.022,6,60);
  for(const oz of [-1.2,1.2])item(wheelGroup,metal,0xc7b7a4,-562,15,52+oz,11.6,11.6,11.6);
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8,px=-562+Math.cos(a)*11.6,py=15+Math.sin(a)*11.6;
    rod([-562,15,52],[px,py,53.15],.12,0xbeaa91);
    cub(px,py-.8,52,1.59,.89,1.48,i%2?0xb66346:0x628c8c);
  }
  for(const s of [-1,1])for(const b of [-1,1])rod([-562+s*6,2.5,52+b*2.7],[-562,15,52+b*1.2],.41,0x977c68);
  // Far blocks frame the end of each avenue without extending the playable grid.
  for(let i=-4;i<=4;i++){
    for(const offset of [-30,26]){
      building(439,i*100+offset,19,between(19,29),between(17,47),pick([0,2]),false,1);
      if(i>=-3)building(i*100+offset,439,23,17,between(9,24),pick([0,1]),false,1);
      if(i>=-3)building(i*100+offset,-439,21,18,between(7,18),pick([0,1]),false,1);
    }
  }
  combined(streetPos,streetUV,mat(0xffffff,{map:streetAtlas,roughness:.62}));
  facadeGeometry.forEach((f,i)=>{if(f.pos.length)combined(f.pos,f.uv,facades[i]).castShadow=true;});
  let signalMesh;
  batches.forEach(({geo,material,matrices,colors})=>{
    const mesh=new T.InstancedMesh(geo,material,matrices.length),color=new T.Color();
    matrices.forEach((matrix,i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color.set(colors[i]));});
    if(material===signalMaterial)signalMesh=mesh;
    mesh.receiveShadow=true;mesh.castShadow=material!==paint&&material!==signalMaterial;group.add(mesh);ownedGeometry.add(geo);
  });
  scene.add(group);
  const lightColors=[0xff2920,0xffbc32,0x2def87].map(v=>new T.Color(v)),unlit=new T.Color(0x302e27);
  function updateSignals(clock){
    lenses.forEach(({offset,level},i)=>{
      const phase=((clock+offset)%16+16)%16;
      const lit=phase<6.4?2:phase<7.5?1:0;
      signalMesh.setColorAt(i,level===lit?lightColors[level]:unlit);
    });
    signalMesh.instanceColor.needsUpdate=true;
  }
  return {group,solids,updateSignals,dispose(){
    group.removeFromParent();group.traverse(o=>{if(o.isInstancedMesh)o.dispose();});
    ownedGeometry.forEach(g=>g.dispose());ownedMaterials.forEach(m=>m.dispose());ownedTextures.forEach(t=>t.dispose());
  }};
};
