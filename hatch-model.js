/* Original five-door fastback hatch. Coordinates are metres, with the nose at +Z. */
window.buildHatchModel = function buildHatchModel(T, color = 0xa63036) {
  const body = new T.Group();
  const material = (colour, metalness, roughness, extra = {}) => new T.MeshStandardMaterial({
    color: colour, metalness, roughness, side: T.DoubleSide, ...extra
  });
  const paint = new T.MeshPhysicalMaterial({
    color, metalness: .55, roughness: .25, clearcoat: 1, clearcoatRoughness: .105, side: T.DoubleSide
  });
  const shadow = material(0x111419, .06, .7);
  const graphite = material(0x20242a, .45, .30);
  const glass = material(0x718594, .22, .095, {transparent:true,opacity:.56,depthWrite:false});
  glass.forceSinglePass = true;
  const ceramic = material(0x10151a, .19, .21);
  const steel = material(0x98a1a7, .87, .20);
  const satin = material(0x59626a, .73, .39);
  const tire = material(0x232426, .03, .82);
  const projector = material(0xadc2cd, .60, .13);
  const whiteLED = material(0xe3f2fa, .13, .16, {emissive: 0xcedee8, emissiveIntensity: .43});
  const tail = material(0x921622, .37, .17);
  const redLED = material(0xe62c31, .17, .19, {emissive: 0xac1418, emissiveIntensity: .72});
  const amber = material(0xcc8228, .24, .24);
  const plate = material(0xe5e2d9, .27, .42);
  const vec = (x,y,z) => new T.Vector3(x,y,z);
  const mix = T.MathUtils.lerp;

  function mesh(parent, geometry, mat) {
    const object = new T.Mesh(geometry, mat);
    parent.add(object);
    return object;
  }
  function sheet(parent, mat, columns, rows, vertex, reverse = false) {
    const points = [], indices = [];
    for (let j=0; j<=rows; j++) for (let i=0; i<=columns; i++) {
      const p=vertex(i/columns,j/rows);
      points.push(p.x,p.y,p.z);
      if (i && j) {
        const d=j*(columns+1)+i, c=d-1, b=d-columns-1, a=b-1;
        if (reverse) indices.push(a,d,b,a,c,d); else indices.push(a,b,d,a,d,c);
      }
    }
    const geom=new T.BufferGeometry();
    geom.setAttribute('position',new T.Float32BufferAttribute(points,3));
    geom.setIndex(indices); geom.computeVertexNormals();
    return mesh(parent,geom,mat);
  }
  function line(parent, mat, path, radius, segments = 24) {
    const curve = new T.CatmullRomCurve3(path);
    return mesh(parent,new T.TubeGeometry(curve,segments,radius,5,false),mat);
  }
  function oval(parent,mat,x,y,z,rx,ry,rz) {
    const m=mesh(parent,new T.SphereGeometry(1,20,12),mat);
    m.position.set(x,y,z);m.scale.set(rx,ry,rz);return m;
  }
  function box(parent,mat,x,y,z,w,h,l) {
    const m=mesh(parent,new T.BoxGeometry(w,h,l),mat);m.position.set(x,y,z);return m;
  }
  function shape(profile,z) {
    let index=0;
    while (index+2<profile.length && z>profile[index+1][0]) index++;
    const a=profile[index],b=profile[index+1],t=T.MathUtils.clamp((z-a[0])/(b[0]-a[0]),0,1);
    // Hermite interpolation keeps a continuous tangent along highlights in the body.
    const prev=profile[Math.max(0,index-1)],next=profile[Math.min(profile.length-1,index+2)];
    const h=b[0]-a[0], m0=(b[1]-prev[1])/(b[0]-prev[0])*h, m1=(next[1]-a[1])/(next[0]-a[0])*h;
    return (2*t*t*t-3*t*t+1)*a[1]+(t*t*t-2*t*t+t)*m0+(-2*t*t*t+3*t*t)*b[1]+(t*t*t-t*t)*m1;
  }
  const rear=-1.97, nose=2.01;
  const widths=[[-1.97,.822],[-1.71,.88],[-1.27,.895],[-.54,.866],[.2,.865],[1.24,.898],[1.72,.87],[2.01,.809]];
  const shoulder=[[-1.97,.951],[-1.57,1.024],[-1.20,1.033],[-.50,.982],[.50,.963],[1.20,.963],[1.63,.907],[2.01,.813]];
  const hoodTop=[[-1.97,.962],[-1.64,1.006],[-1.2,1.053],[.30,1.004],[.85,1.025],[1.37,.971],[1.79,.909],[2.01,.854]];
  const axles=[-1.245,1.265], radius=.334;
  function arch(z) {
    const dist=Math.min(...axles.map(a=>Math.abs(z-a)));
    return dist<=.397 ? .323+Math.sqrt(Math.max(0,.397*.397-dist*dist)) : .205+Math.max(0,1-(dist-.397)/.035)*.118;
  }
  function sweep(x,z,y=.57) {
    const endFade=Math.pow(Math.abs(z/2),8), front=z>0;
    const wrap=(front?.255:-.17)*Math.pow(Math.abs(x)/.90,3.4);
    const round=front? .098*((y-.51)/.36)**2 : -.055*((y-.57)/.47)**2;
    return z-(wrap+round)*endFade;
  }
  function side(s,z,v) {
    const w=shape(widths,z),t=shape(shoulder,z),low=arch(z),y=mix(low,t,v);
    const arcBulge=Math.exp(-Math.pow((Math.min(...axles.map(a=>Math.abs(z-a)))-.36)/.27,2))*.011;
    const w0=w-.058+arcBulge;
    const sideX=shape([[0,w0],[.075,w0+.018],[.23,w-.005],[.46,w+.006],[.73,w+.010],[.84,w+.012],[.92,w+.003],[1,w-.030]],v);
    return vec(s*sideX,y,sweep(sideX,z,y));
  }
  for(const s of [-1,1]) {
    sheet(body,paint,152,16,(u,v)=>side(s,mix(rear,nose,u),v),s<0);
    sheet(body,graphite,152,2,(u,v)=>{const p=side(s,mix(rear,nose,u),0);p.x-=s*.045*v;p.y-=.018*v;return p;}, s<0);
  }
  for(const [start,end,finish] of [[rear,-1.81,paint],[-1.81,.999,shadow],[.999,nose,paint]])sheet(body,finish,40,48,(u,v)=>{
    const z=mix(start,end,v),t=u*2-1,w=shape(widths,z)-.030;
    const crown=(1-t*t)*.014;
    const hoodRib=.013*Math.exp(-Math.pow((Math.abs(t)-.64)/.105,2))*Math.max(0,(z-.57)/1.5);
    const y=mix(shape(hoodTop,z),shape(shoulder,z),Math.abs(t)**3)+crown+hoodRib;
    return vec(t*w,y,sweep(t*w,z,y));
  },true);
  for(const end of [rear,nose]){
    const front=end===nose;
    sheet(body,paint,50,15,(u,v)=>{
      const t=u*2-1,p=side(1,end,v),x=p.x*t;
      const y=mix(p.y,mix(shape(hoodTop,end)+.014,shape(shoulder,end),Math.abs(t)**3),v**5);
      return vec(x,y,sweep(x,end,y));
    },!front);
  }
  box(body,shadow,0,.246,0,1.44,.08,3.45);

  // The glasshouse is one continuous envelope. Inset glazing leaves painted pillars between the panes.
  const cabRear=-1.82,cabFront=1.023;
  const roofline=[[-1.82,1.004],[-1.64,1.30],[-1.43,1.49],[-1.20,1.54],[-.72,1.574],[-.14,1.568],[.15,1.526],[.34,1.446],[.79,1.161],[1.023,1.014]];
  const roofW=[[-1.82,.717],[-1.45,.678],[-1.16,.648],[-.5,.653],[.1,.661],[.3,.68],[.77,.727],[1.023,.739]];
  function cabin(s,z,v) {
    const t=shape(shoulder,z)+.006, h=shape(roofline,z),w=shape(widths,z)-.064;
    const x=mix(w,shape(roofW,z),v)+.014*Math.sin(Math.PI*v);
    return vec(s*x,mix(t,h,v),z);
  }
  function rooftop(z,t,lift=0){
    const edge=cabin(1,z,1);return vec(edge.x*t,edge.y+.032*(1-t*t)+lift,z);
  }
  for(const s of [-1,1]){
    const lower=[-1.48,-.30,-.243,.818],upper=[-1.24,-.45,-.392,.195];
    function sideWindow(zStartBottom,zEndBottom,zStartTop,zEndTop,v0,v1,finish) {
      sheet(body,finish,24,8,(u,v)=>{
        const z=mix(mix(zStartBottom,zEndBottom,u),mix(zStartTop,zEndTop,u),v);
        return cabin(s,z,mix(v0,v1,v));
      },s<0);
    }
    // Form openings in the greenhouse panels before fitting glass, seals and pillars.
    for(const [v0,v1] of [[0,.088],[.937,1]])sideWindow(cabRear,cabFront,cabRear,cabFront,v0,v1,paint);
    for(const [left,right] of [[-1,0],[1,2],[3,4]]){
      const lo=left<0?cabRear:lower[left],li=left<0?cabRear:upper[left];
      const ro=right===4?cabFront:lower[right],ri=right===4?cabFront:upper[right];
      sideWindow(lo,ro,li,ri,.088,.937,left===1?ceramic:paint);
    }
    for(const start of [0,2]){
      const pane=(u,v)=>{const z=mix(mix(lower[start],lower[start+1],u),mix(upper[start],upper[start+1],u),v);return cabin(s,z,mix(.088,.937,v));};
      const patch=(u0,u1,v0,v1,finish)=>sheet(body,finish,22,8,(u,v)=>pane(mix(u0,u1,u),mix(v0,v1,v)),s<0);
      patch(0,1,0,.050,ceramic);patch(0,1,.946,1,ceramic);
      patch(0,.033,.05,.946,ceramic);patch(.967,1,.05,.946,ceramic);
      patch(.033,.967,.05,.946,glass);
    }
    line(body,steel,[-1.5,-.97,-.4,.12,.79].map(z=>{const p=cabin(s,z,.075);p.x+=s*.008;return p;}),.009);
    // Door shut lines carry through the shoulder highlight into the rocker panel.
    for(const points of [[[.80,.96],[.86,.85],[.88,.38],[.74,.14],[.36,.105],[-.20,.105],[-.29,.16],[-.30,.51],[-.29,.98]],
      [[-.32,.97],[-.32,.69],[-.33,.29],[-.43,.122],[-.70,.14],[-.82,.30],[-.89,.56],[-1.14,.82],[-1.35,.98]]]){
      line(body,shadow,points.map(([z,v])=>{const p=side(s,z,v);p.x+=s*.003;return p;}),.0025,36);
    }
    for(const z of [-.19,-1.11]) {
      const p=side(s,z,.85);oval(body,graphite,p.x,p.y,p.z,.015,.023,.111);
      oval(body,paint,p.x+s*.011,p.y+.004,p.z-.008,.026,.014,.093);
    }
    const mirror=cabin(s,.586,.28);
    line(body,graphite,[mirror,vec(s*.928,1.068,.515),vec(s*.978,1.108,.505)],.035,8);
    oval(body,paint,s*.99,1.110,.48,.115,.065,.144);
    oval(body,ceramic,s*.99,1.101,.386,.103,.054,.040);
    oval(body,steel,s*.99,1.100,.373,.089,.045,.027);
    for(const z of axles) {
      sheet(body,shadow,46,3,(u,v)=>{
        const a=u*Math.PI,w=.399,r=w+.008;
        return vec(s*(shape(widths,z)-.051-.18*v),.323+Math.sin(a)*r,z+Math.cos(a)*r);
      },s<0);
    }
  }
  for (const [lo,hi] of [[cabRear,-1.802],[-1.435,.235],[.997,cabFront]]) {
    sheet(body,paint,32,32,(u,v)=>rooftop(mix(lo,hi,v),2*u-1),true);
  }
  for(const [za,zb] of [[.235,.997],[-1.802,-1.435]]){
    const windshield=(x0,x1,z0,z1,finish)=>sheet(body,finish,32,18,(u,v)=>rooftop(mix(za,zb,mix(z0,z1,v)),mix(x0,x1,u)),true);
    windshield(-1,-.952,0,1,paint);windshield(.952,1,0,1,paint);
    windshield(-.952,.952,0,.033,ceramic);windshield(-.952,.952,.933,1,ceramic);
    windshield(-.952,-.911,.033,.933,ceramic);windshield(.911,.952,.033,.933,ceramic);
    windshield(-.911,.911,.033,.933,glass);
  }
  // The instrument panel and sculpted seatbacks are visible through tinted side and rear glass.
  const cloth=material(0x303338,.03,.87);
  for(const x of [-.37,.37])for(const z of [-.89,.06]){
    const backrest=oval(body,cloth,x,1.075,z-.18,.228,.235,.093);backrest.rotation.x=-.15;
    oval(body,cloth,x,1.311,z-.218,.130,.093,.065);
    for(const side of [-1,1])oval(body,shadow,x+side*.161,1.065,z-.13,.040,.182,.077);
  }
  oval(body,graphite,0,1.003,.670,.715,.084,.239);
  const steeringWheel=mesh(body,new T.TorusGeometry(.117,.016,8,30),shadow);steeringWheel.position.set(.364,1.082,.48);steeringWheel.rotation.x=-.37;
  oval(body,ceramic,.364,1.069,.473,.047,.046,.022);
  oval(body,cloth,0,1.047,-1.42,.693,.066,.243);
  for(const s of [-1,1]){
    line(body,shadow,[rooftop(.938,s*.55,.023),rooftop(.927,s*.22,.023),rooftop(.904,-s*.16,.023)],.009);
    line(body,shadow,[.97,1.24,1.55,1.80,1.927].map(z=>{const x=s*(.65+(.97-z)*.072);return vec(x,shape(hoodTop,z)+.014*(1-(x/.85)**2)+(shape(shoulder,z)-shape(hoodTop,z))*Math.abs(x/.85)**3+.005,sweep(x,z));}),.0038);
  }
  const spoiler=oval(body,graphite,0,1.484,-1.518,.715,.045,.203);spoiler.rotation.x=.16;
  // Fascia coordinates follow the curved bumper, so lamps and brightwork wrap around its corners.
  function face(front,x,y,lift=.01){const end=front?nose:rear;return vec(x,y,sweep(x,end,y)+(front?1:-1)*lift);}
  function fascia(front,mat,x0,x1,lower,upper,lift=.024){
    sheet(body,mat,32,4,(u,v)=>{const x=mix(x0,x1,u);return face(front,x,mix(lower(u),upper(u),v),lift);},!front);
  }
  function strip(front,s,mat,points,r,lift){line(body,mat,points.map(([x,y])=>face(front,s*x,y,lift)),r,24);}
  fascia(true,graphite,-.56,.56,u=>.578+.066*Math.abs(2*u-1),u=>.814-.038*Math.abs(2*u-1));
  fascia(true,shadow,-.58,.58,u=>.303+.035*Math.abs(2*u-1),u=>.490-.033*Math.abs(2*u-1));
  for(let j=0;j<3;j++)fascia(true,graphite,-.525,.525,u=>.33+j*.05,u=>.343+j*.05,.034);
  for(let j=-11;j<=11;j++){const x=j*.044;line(body,satin,[face(true,x-.011,.659,.030),face(true,x+.014,.688,.035)],.006,3);}
  for(const s of [-1,1]){
    strip(true,s,steel,[[.008,.584],[.27,.603],[.46,.643],[.59,.663],[.79,.715]],.007,.031);
    const lampPoint=(u,v,lift)=>{
      const x=mix(.424,.82,u),bottom=.678+.033*u+.049*u*u,top=.785-.014*u+.014*u*u;
      return face(true,s*x,mix(bottom,top,v),lift);
    };
    sheet(body,graphite,24,6,(u,v)=>lampPoint(u,v,.040),s<0);
    for(let j=0;j<2;j++){
      const x=.512+j*.105;const p=face(true,x,.745+j*.004,.042);
      oval(body,steel,s*x,p.y,p.z,.048,.032,.018);
      oval(body,projector,s*x,p.y,p.z+.015,.034,.024,.012);
    }
    strip(true,s,whiteLED,[[.438,.694],[.54,.703],[.677,.728],[.797,.754]],.008,.075);
    strip(true,s,amber,[[.748,.774],[.802,.778]],.006,.059);
    strip(true,s,graphite,[[.66,.480],[.764,.488],[.798,.537]],.025,.035);
    fascia(false,ceramic,s*.33,s*.817,u=>.805+.036*u,u=>.945-.013*u,.035);
    fascia(false,tail,s*.375,s*.802,u=>.829+.038*u,u=>.921-.01*u,.042);
    strip(false,s,redLED,[[.396,.904],[.54,.898],[.692,.902],[.77,.892],[.786,.86]],.010,.068);
    strip(false,s,redLED,[[.445,.858],[.585,.860],[.677,.870]],.006,.062);
    strip(false,s,tail,[[.571,.358],[.666,.361],[.72,.369]],.016,.044);
  }
  fascia(false,ceramic,-.765,.765,u=>.245+.025*Math.abs(2*u-1),u=>.382+.045*Math.abs(2*u-1));
  for(const front of [true,false]){
    const y=front?.527:.649;
    const p=face(front,0,y,.036);
    box(body,graphite,0,y,p.z,.455,.125,.028);
    box(body,plate,0,y,p.z+(front?.017:-.017),.432,.104,.011);
    // A local display plate uses the model's own registration rather than external artwork.
    if(typeof document!=='undefined'){
      const canvas=document.createElement('canvas');canvas.width=512;canvas.height=120;
      const ctx=canvas.getContext('2d');
      if(ctx && ctx.fillText){
        ctx.fillStyle='#e1dfd7';ctx.fillRect(0,0,512,120);
        ctx.fillStyle='#175888';ctx.fillRect(0,0,39,120);
        ctx.fillStyle='#fff';ctx.font='bold 14px sans-serif';ctx.fillText('IND',4,96);
        ctx.font='bold 62px sans-serif';ctx.fillStyle='#202629';ctx.textAlign='center';ctx.fillText('MH 12 CR 0468',271,82,451);
        const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
        const geometry=new T.PlaneGeometry(.431,.102);
        const sign=mesh(body,geometry,new T.MeshStandardMaterial({map,roughness:.47,metalness:.08}));
        sign.position.set(0,y,p.z+(front?.026:-.026));if(!front)sign.rotation.y=Math.PI;
      }
    }
  }
  line(body,shadow,[-.777,-.5,0,.5,.777].map(x=>face(false,x,.542+.043*(x*x),.024)),.0045);
  const wheels=[];
  for(const s of [-1,1])for(const z of axles){
    const wheel=new T.Group();wheels.push(wheel);wheel.position.set(s*.765,radius,z);
    const tyreProfile=[[.219,-.097],[.257,-.105],[.293,-.103],[.32,-.089],[.334,-.073],[.334,.073],[.32,.089],[.293,.103],[.257,.105],[.219,.097],[.219,-.097]];
    const lathe=(points,mat)=>{const m=mesh(wheel,new T.LatheGeometry(points.map(([r,x])=>new T.Vector2(r,x)),56),mat);m.rotation.z=-Math.PI/2;return m;};
    lathe(tyreProfile,tire);
    lathe([[.229,-.087],[.238,-.081],[.242,.092*s],[.235,.106*s],[.223,.106*s],[.213,.084*s]],steel);
    lathe([[.192,.053*s],[.197,.057*s],[.198,.065*s],[.081,.065*s]],satin);
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5;
      sheet(wheel,i%2?graphite:steel,3,7,(u,v)=>{
        const r=mix(.067,.228,v),angle=a+.092*v+(u-.5)*mix(.29,.141,v);
        return vec(s*(.105-.024*Math.sin(v*Math.PI)),r*Math.cos(angle),r*Math.sin(angle));
      },s<0);
    }
    lathe([[.066,.099*s],[.072,.105*s],[.062,.114*s],[0,.114*s]],graphite);
    for(let i=0;i<5;i++){const a=i*Math.PI*2/5;oval(wheel,steel,s*.113,.046*Math.cos(a),.046*Math.sin(a),.005,.009,.009);}
    for(const off of [-.045,0,.045])lathe([[.333,off-.002],[.335,off],[.333,off+.002]],shadow);
  }

  // Merge the stationary detail by finish. A shutter line or a lamp reflector costs no extra draw call.
  function batch(group){
    const batches=new Map();
    group.updateMatrixWorld(true);
    for(const child of group.children){
      const geom=child.geometry, p=geom.attributes.position,n=geom.attributes.normal;
      const normalMatrix=new T.Matrix3().getNormalMatrix(child.matrix),key=child.material;
      if(!batches.has(key))batches.set(key,{points:[],normals:[],indices:[],uv:[]});
      const batch=batches.get(key),base=batch.points.length/3,v=vec();
      for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(child.matrix);batch.points.push(v.x,v.y,v.z);v.fromBufferAttribute(n,i).applyMatrix3(normalMatrix).normalize();batch.normals.push(v.x,v.y,v.z);}
      if(key.map && geom.attributes.uv)batch.uv.push(...geom.attributes.uv.array);
      if(geom.index){for(const i of geom.index.array)batch.indices.push(base+i);}else for(let i=0;i<p.count;i++)batch.indices.push(base+i);
      geom.dispose();
    }
    group.clear();
    for(const [finish,data] of batches){
      const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(data.points,3));geom.setAttribute('normal',new T.Float32BufferAttribute(data.normals,3));geom.setIndex(data.indices);
      if(data.uv.length)geom.setAttribute('uv',new T.Float32BufferAttribute(data.uv,2));
      const part=mesh(group,geom,finish);part.castShadow=true;part.receiveShadow=true;
    }
  }
  batch(body);wheels.forEach(batch);
  return {body,wheels};
};
