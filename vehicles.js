const designs=[
 {kind:'coupe',weight:1,thrust:14.8,limit:70,wheel:.37,axles:[-1.44,1.42],eye:1.33,build:window.buildBMWModel},
 {kind:'hatch',weight:.89,thrust:12.9,limit:55,wheel:.335,axles:[-1.20,1.22],eye:1.48,build:window.buildHatchModel},
 {kind:'utility',weight:1.35,thrust:11.4,limit:48,wheel:.42,axles:[-1.26,1.28],eye:1.93,build:window.buildUtilityModel},
 {kind:'sport',weight:.94,thrust:16.5,limit:77,wheel:.36,axles:[-1.495,1.155],eye:1.19,build:window.buildSportModel}
];
function buildRaceCar(T,design,color){
 const {body,wheels}=design.build(T,color),group=new T.Group(),knuckles=[];
 group.add(body);
 for(const wheel of wheels){const pivot=new T.Group();pivot.position.copy(wheel.position);wheel.position.set(0,0,0);pivot.add(wheel);group.add(pivot);if(pivot.position.z>0)knuckles.push(pivot);}
 return {design,group,body,wheels,knuckles};
}
