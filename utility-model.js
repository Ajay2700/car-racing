// Original short-wheelbase Indian hardtop 4x4. All surface dimensions are metres.
window.buildUtilityModel = function buildUtilityModel(T, color = 0x526256) {
  const body = new T.Group();
  const material = (color, roughness, metalness = 0) =>
    new T.MeshStandardMaterial({ color, roughness, metalness });
  const paint = new T.MeshPhysicalMaterial({ color, metalness: .58, roughness: .27, clearcoat: 1, clearcoatRoughness: .17 });
  const cladding = material(0x26282a, .63, .08);
  const seal = material(0x111517, .78);
  const rubber = material(0x282a2b, .92);
  const tread = material(0x303132, .85);
  const steel = material(0x475056, .35, .70);
  const alloy = material(0xbdc2bf, .24, .82);
  const darkAlloy = material(0x434849, .30, .68);
  const windowGlass = new T.MeshPhysicalMaterial({ color: 0x293e42, roughness: .085, metalness: .38, clearcoat: 1, clearcoatRoughness: .04 });
  const glazing = new T.MeshPhysicalMaterial({color:0x82989b,roughness:.07,metalness:.16,clearcoat:1,transparent:true,opacity:.48,depthWrite:false,side:T.DoubleSide});
  const upholstery = material(0x282626,.78);
  const white = material(0xeeefdf, .24, .18);
  const red = material(0x950d09, .23, .30);
  const amber = material(0xb3550e, .22, .25);

  function add(group, geometry, mat, x = 0, y = 0, z = 0) {
    const obj = new T.Mesh(geometry, mat);
    obj.position.set(x, y, z);
    group.add(obj);
    return obj;
  }
  function panel(points, depth, bevel, mat, x, y, z, rotY = 0, parent = body) {
    const shape = new T.Shape();
    points.forEach(([px, py], i) => i ? shape.lineTo(px, py) : shape.moveTo(px, py));
    shape.closePath();
    const geo = new T.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 8 });
    geo.translate(0, 0, -depth / 2);
    const m = add(parent, geo, mat, x, y, z);
    m.rotation.y = rotY;
    return m;
  }
  // Side panel outlines are specified as (longitudinal distance, height).
  function sidePanel(points, x, width, mat, bevel = .009) {
    return panel(points.map(([z, y]) => [-z, y]), width, bevel, mat, x, 0, 0, Math.PI / 2);
  }
  function rounded(parent, w, h, d, r, mat, x, y, z) {
    r = Math.min(r, Math.min(w, h, d) * .35);
    const a = w / 2 - r, b = h / 2 - r;
    return panel([[-a,-b],[a,-b],[a,b],[-a,b]], d - r * 2, r, mat, x, y, z, 0, parent);
  }
  function cylinder(parent, rad, thickness, mat, x, y, z, axis, segments = 32) {
    const mesh = add(parent, new T.CylinderGeometry(rad, rad, thickness, segments), mat, x, y, z);
    if (axis === 'x') mesh.rotation.z = Math.PI / 2;
    if (axis === 'z') mesh.rotation.x = Math.PI / 2;
    return mesh;
  }
  function ring(parent, radius, tube, mat, x, y, z, axis) {
    const m = add(parent, new T.TorusGeometry(radius,tube,7,56),mat,x,y,z);
    if (axis === 'x') m.rotation.y = Math.PI / 2;
    return m;
  }
  function rod(parent, from, to, radius, mat) {
    const a = new T.Vector3(...from), b = new T.Vector3(...to);
    const delta = b.clone().sub(a);
    const m = add(parent, new T.CylinderGeometry(radius, radius, delta.length(), 7), mat);
    m.position.copy(a).lerp(b, .5);
    m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0), delta.normalize());
  }
  // Rounded rectangular cross sections vary through the roof, hood and bumpers.
  function loft(rows, mat) {
    const pos = [], idx = [];
    rows.forEach(([z, half, bottom, top, corner]) => {
      const radius = Math.min(corner,(top-bottom)*.45);
      for (const [cx,cy,angle] of [[half-radius,bottom+radius,-90],[half-radius,top-radius,0],[-half+radius,top-radius,90],[-half+radius,bottom+radius,180]]) {
        for (let j=0;j<4;j++) {
          const a=(angle+j*30)*Math.PI/180;
          pos.push(cx+radius*Math.cos(a),cy+radius*Math.sin(a),z);
        }
      }
    });
    for (let i=0;i<rows.length-1;i++) for (let j=0;j<16;j++) {
      const a=i*16+j,b=i*16+(j+1)%16;
      idx.push(a,b,a+16,b,b+16,a+16);
    }
    const end=(rows.length-1)*16;
    for(let i=1;i<15;i++)idx.push(0,i+1,i,end,end+i,end+i+1);
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();add(body,g,mat);
  }
  const axles=[-1.26,1.28];
  rounded(body,1.36,.30,3.56,.052,seal,0,.57,0);
  loft([[-1.88,.78,.74,1.22,.068],[-1.70,.84,.72,1.28,.07],[.45,.81,.73,1.25,.065],[.67,.77,.73,1.30,.065],[1.88,.72,.70,1.27,.058]],paint);
  // Cut both wheel openings into each uninterrupted side skin.
  const lower=[[-1.88,.61]];
  for(const axle of axles) {
    for(let i=0;i<=24;i++){const a=Math.PI*(1-i/24);lower.push([axle+.55*Math.cos(a),.46+.57*Math.sin(a)]);}
  }
  const outline=[...lower,[1.88,.66],[1.89,1.14],[1.68,1.17],[.75,1.19],[.43,1.25],[-1.68,1.29],[-1.87,1.22]];
  for(const s of [-1,1]) {
    sidePanel(outline,s*.826,.085,paint);
    for(const z of axles) {
      const arch=[];
      for(let j=0;j<=28;j++){const a=-.18+j/28*(Math.PI+.36);arch.push([z+.62*Math.cos(a),.46+.64*Math.sin(a)]);}
      for(let j=28;j>=0;j--){const a=-.18+j/28*(Math.PI+.36);arch.push([z+.51*Math.cos(a),.46+.52*Math.sin(a)]);}
      sidePanel(arch,s*.898,.175,cladding,.021);
      for(const a of [.2,.85,1.57,2.29,2.95])cylinder(body,.015,.013,steel,s*.997,.46+.593*Math.sin(a),z+.567*Math.cos(a),'x',8);
    }
    const door=[[-.66,.61],[.48,.61],[.61,.70],[.61,1.20],[.51,1.26],[-.64,1.27],[-.71,1.20],[-.71,.69]];
    sidePanel(door,s*.875,.012,seal,.005);
    sidePanel(door.map(([z,y])=>[z*.975,.94+(y-.94)*.965]),s*.884,.012,paint,.006);
    for(const y of [.79,1.13]){
      rounded(body,.038,.089,.13,.009,paint,s*.911,y,.54);
      cylinder(body,.021,.095,steel,s*.938,y,.573,'y',12);
    }
    rounded(body,.035,.052,.17,.01,seal,s*.914,1.176,-.51);
    rounded(body,.035,.024,.133,.008,darkAlloy,s*.934,1.191,-.52);
    sidePanel([[-.74,.472],[.62,.472],[.68,.50],[.68,.535],[-.77,.535]],s*.92,.18,cladding,.01);
    for(let i=0;i<18;i++)rounded(body,.112,.006,.018,.002,rubber,s*.934,.55,-.68+i*.07);
  }
  loft([[.51,.76,1.21,1.34,.055],[.70,.755,1.25,1.375,.042],[1.23,.72,1.25,1.36,.055],[1.77,.687,1.245,1.325,.054],[1.91,.657,1.235,1.275,.028]],paint);
  for(const s of [-1,1]){
    rod(body,[s*.63,1.32,1.70],[s*.67,1.36,.72],.011,paint);
    rounded(body,.03,.115,.064,.008,seal,s*.789,1.235,1.57);
    rounded(body,.026,.032,.077,.005,steel,s*.806,1.24,1.57);
  }
  // Roof is a removable shell with a pressed rain gutter and longitudinal ribs.
  loft([[-1.83,.845,1.23,1.31,.022],[-1.76,.85,1.23,1.32,.025],[.53,.81,1.21,1.31,.025]],cladding);
  for(const x of [-.424,.424]){
    rounded(body,.464,.36,.42,.053,upholstery,x,1.230,-.02);
    rounded(body,.465,.422,.151,.049,upholstery,x,1.38,-.218).rotation.x=-.15;
    rounded(body,.229,.191,.139,.042,upholstery,x,1.645,-.275);
    rod(body,[x-.055,1.555,-.24],[x-.055,1.585,-.25],.008,alloy);
  }
  rounded(body,1.27,.32,.15,.036,upholstery,0,1.404,-1.375).rotation.x=-.10;
  for(const x of [-.42,.42])rounded(body,.224,.148,.14,.030,upholstery,x,1.612,-1.42);
  rounded(body,1.49,.153,.292,.032,cladding,0,1.293,.398);
  const steering=ring(body,.153,.019,seal,.418,1.389,.21,'z');
  steering.rotation.x=-.28;
  cylinder(body,.049,.04,cladding,.418,1.389,.21,'z');
  for(const a of [0,120,240]){
    const rad=a*Math.PI/180;
    rod(body,[.418,1.389,.21],[.418+Math.sin(rad)*.139,1.389+Math.cos(rad)*.139,.21],.011,cladding);
  }
  loft([[-1.86,.803,1.862,1.933,.026],[-1.79,.86,1.866,1.973,.041],[.16,.833,1.898,1.998,.046],[.239,.80,1.898,1.969,.030]],cladding);
  for(let i=-2;i<=2;i++)rounded(body,.033,.019,1.72,.006,cladding,i*.274,1.973,-.81).rotation.x=-.011;
  for(const s of [-1,1]){
    const front=[[-.68,1.295],[.53,1.295],[.52,1.376],[.176,1.913],[-.66,1.908]];
    const rear=[[-1.764,1.32],[-.781,1.31],[-.771,1.886],[-1.706,1.866],[-1.766,1.79]];
    for(const points of [front,rear]){
      const isRear=points===rear;
      // Angle the upper side glass inwards following the shoulder of the body.
      const cx=isRear?-1.26:-.13,cy=1.60;
      const outer=points.map(([z,y])=>[-z,y-cy]);
      const inner=points.map(([z,y])=>[-(cx+(z-cx)*.933),(y-cy)*.89]);
      const ringShape=new T.Shape(outer.map(([x,y])=>new T.Vector2(x,y)));
      ringShape.holes.push(new T.Path(inner.slice().reverse().map(([x,y])=>new T.Vector2(x,y))));
      const moulding=add(body,new T.ExtrudeGeometry(ringShape,{depth:.012,bevelEnabled:false}),seal,s*(isRear?.863:.85),cy,0);
      moulding.rotation.order='ZXY';moulding.rotation.y=Math.PI/2;moulding.rotation.z=s*.06;
      const pane=sidePanel(points.map(([z,y])=>[cx+(z-cx)*.944,(y-cy)*.906]),s*(isRear?.863:.851),.003,glazing,.001);
      pane.position.y=cy;pane.rotation.order='ZXY';pane.rotation.z=s*.06;
    }
    sidePanel([[-1.833,1.23],[-1.74,1.25],[-1.68,1.89],[-1.82,1.89]],s*.817,.068,cladding);
    sidePanel([[-.79,1.25],[-.65,1.25],[-.65,1.91],[-.79,1.90]],s*.815,.061,cladding);
    sidePanel([[.54,1.27],[.597,1.31],[.224,1.93],[.157,1.94]],s*.80,.064,paint);
    rod(body,[s*.91,1.28,.40],[s*1.00,1.39,.32],.025,seal);
    rounded(body,.19,.145,.17,.039,cladding,s*1.046,1.43,.31);
    rounded(body,.153,.108,.008,.002,alloy,s*1.046,1.43,.221);
  }
  function glazedFace(points,mat){
    const g=new T.BufferGeometry(),verts=[];
    for(const i of [0,1,2,0,2,3])verts.push(...points[i]);
    g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.computeVertexNormals();mat.side=T.DoubleSide;add(body,g,mat);
  }
  glazedFace([[-.775,1.324,.582],[.775,1.324,.582],[.773,1.91,.219],[-.773,1.91,.219]],glazing);
  rod(body,[-.79,1.33,.579],[.79,1.33,.579],.020,seal);
  rod(body,[-.79,1.90,.218],[.79,1.90,.218],.017,seal);
  for(const s of [-1,1]){
    rod(body,[s*.22,1.35,.60],[s*.48,1.395,.568],.009,seal);
    rod(body,[s*.18,1.375,.59],[s*.70,1.408,.563],.012,cladding);
  }
  glazedFace([[-.773,1.30,-1.847],[-.759,1.872,-1.834],[.759,1.872,-1.834],[.773,1.30,-1.847]],glazing);
  for(const x of [-.79,.79])rounded(body,.077,.598,.060,.012,cladding,x,1.578,-1.828);
  rod(body,[.57,1.37,-1.90],[.10,1.52,-1.91],.012,seal);
  // Bumper mouldings, headlamp optics and recessed grille.
  loft([[1.77,.88,.433,.677,.07],[1.94,.945,.45,.699,.07],[2.055,.875,.467,.648,.061]],cladding);
  rounded(body,1.23,.12,.064,.018,darkAlloy,0,.464,2.048);
  rounded(body,1.55,.55,.16,.045,paint,0,.99,1.876);
  for(let i=-3;i<=3;i++){
    rounded(body,.088,.329,.041,.014,steel,i*.11,1.017,1.965);
    rounded(body,.066,.305,.024,.008,seal,i*.11,1.017,1.991);
    for(let j=-2;j<=2;j++)rounded(body,.055,.009,.012,.003,cladding,i*.11,1.014+j*.048,2.005);
  }
  for(const s of [-1,1]){
    const x=s*.58;
    cylinder(body,.162,.048,cladding,x,1.057,1.963,'z',48);
    ring(body,.136,.012,alloy,x,1.057,1.993,'z');
    cylinder(body,.123,.034,darkAlloy,x,1.057,1.993,'z');
    cylinder(body,.075,.024,alloy,x,1.057,2.022,'z');
    cylinder(body,.055,.018,windowGlass,x,1.057,2.04,'z');
    ring(body,.11,.010,white,x,1.057,2.019,'z');
    rounded(body,.133,.052,.041,.012,amber,s*.83,.994,1.852);
    cylinder(body,.063,.035,alloy,s*.682,.585,2.021,'z');
  }
  loft([[-2.025,.845,.465,.64,.043],[-1.95,.953,.433,.689,.065],[-1.8,.91,.419,.65,.073]],cladding);
  for(const s of [-1,1]){
    const x=s*.714;
    rounded(body,.212,.281,.080,.024,seal,x,.989,-1.864);
    rounded(body,.181,.244,.054,.018,red,x,.99,-1.92);
    rounded(body,.096,.035,.024,.008,white,x,.954,-1.947);
    rounded(body,.147,.023,.016,.005,red,x,1.056,-1.95);
    rounded(body,.154,.039,.019,.005,red,s*.76,.556,-2.001);
  }
  rounded(body,.628,.129,.033,.008,seal,.0,.578,-2.035);
  rounded(body,.39,.091,.019,.004,alloy,.0,.578,-2.060);

  function wheelAssembly(side) {
    const w=new T.Group();
    const profile=[[-.142,.262],[-.146,.322],[-.136,.365],[-.115,.394],[-.087,.409],[.087,.409],[.115,.394],[.136,.365],[.146,.322],[.142,.262]];
    const geo=new T.LatheGeometry(profile.map(([x,r])=>new T.Vector2(r,x)),52);
    geo.rotateZ(-Math.PI/2);add(w,geo,rubber);
    for(const edge of [-1,1]){
      ring(w,.347,.0035,tread,edge*.144,0,0,'x');
      ring(w,.285,.006,tread,edge*.145,0,0,'x');
    }
    for(let j=0;j<40;j++)for(const strip of [-1,1]){
      const a=2*Math.PI*(j+(strip>0?.38:0))/40;
      const treadBlock=add(w,new T.BoxGeometry(.106,.011,.032),tread,strip*.061,.414*Math.cos(a),.414*Math.sin(a));
      treadBlock.rotation.order='XZY';treadBlock.rotation.x=a;treadBlock.rotation.y=strip*.23;
    }
    const face=side*.151;
    cylinder(w,.27,.250,darkAlloy,0,0,0,'x');
    cylinder(w,.210,.010,steel,side*.100,0,0,'x');
    ring(w,.244,.012,alloy,face,0,0,'x');
    for(let i=0;i<5;i++){
      for(const spread of [-1,1]){
        const a=2*Math.PI*i/5+spread*.11;
        rod(w,[face,.07*Math.cos(a),.07*Math.sin(a)],[face-side*.026,.237*Math.cos(a+spread*.11),.237*Math.sin(a+spread*.11)],.027,darkAlloy);
        rod(w,[face+side*.015,.09*Math.cos(a),.09*Math.sin(a)],[face-side*.008,.237*Math.cos(a+spread*.11),.237*Math.sin(a+spread*.11)],.011,alloy);
      }
      const a=i*2*Math.PI/5;
      cylinder(w,.014,.026,alloy,face+side*.014,.061*Math.cos(a),.061*Math.sin(a),'x',6);
    }
    cylinder(w,.077,.022,darkAlloy,face,0,0,'x');cylinder(w,.035,.018,alloy,face+side*.017,0,0,'x');
    return w;
  }
  // Combine static surfaces into a small number of draws per car. Wheels stay independent.
  function batch(group) {
    const byMaterial=new Map();
    group.children.forEach(mesh=>{
      mesh.updateMatrix();
      const geo=mesh.geometry;
      geo.applyMatrix4(mesh.matrix);
      const data=byMaterial.get(mesh.material)||{pos:[],norm:[],idx:[]};byMaterial.set(mesh.material,data);
      const offset=data.pos.length/3;
      const pos=geo.getAttribute('position'),norm=geo.getAttribute('normal');
      for(let i=0;i<pos.count;i++){data.pos.push(pos.getX(i),pos.getY(i),pos.getZ(i));data.norm.push(norm.getX(i),norm.getY(i),norm.getZ(i));}
      if(geo.index){for(let i=0;i<geo.index.count;i++)data.idx.push(offset+geo.index.getX(i));}
      else for(let i=0;i<pos.count;i++)data.idx.push(offset+i);
      geo.dispose();
    });
    group.clear();
    for(const [mat,data] of byMaterial){
      const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(data.pos,3));geo.setAttribute('normal',new T.Float32BufferAttribute(data.norm,3));geo.setIndex(data.idx);
      const mesh=add(group,geo,mat);mesh.castShadow=mat!==glazing;
    }
  }
  // Full-size rear spare mounted perpendicular to the road wheels.
  const spare=wheelAssembly(1);
  for(const m of [...spare.children]){
    m.updateMatrix();m.geometry.applyMatrix4(m.matrix);
    m.geometry.rotateY(Math.PI/2);m.geometry.translate(0,1.068,-1.98);
    m.position.set(0,0,0);m.rotation.set(0,0,0);body.add(m);
  }
  for(const z of axles){cylinder(body,.067,1.69,seal,0,.415,z,'x');rounded(body,.294,.215,.31,.047,steel,0,.406,z);}
  batch(body);
  const wheels=[];
  for(const side of [-1,1]) for(const z of axles){const w=wheelAssembly(side);batch(w);w.position.set(side*.893,.42,z);wheels.push(w);}
  return {body,wheels};
};
