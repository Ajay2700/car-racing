/* Every checkpoint is on a street centreline. Distances and coordinates are in metres. */
(function (root) {
  'use strict';
  const point = ([x,z]) => ({x,z});
  function route(name, start, gates) {
    return {name, start: point(start), points: gates.map(point)};
  }
  const routes = [
    route('Sunset Boulevard Sprint', [-300,-360], [
      [-300,-100], [-100,-100], [-100,100], [200,100], [200,300], [370,300]
    ]),
    route('Downtown Switchbacks', [150,-300], [
      [-100,-300], [-100,-200], [100,-200], [100,0], [0,0], [0,100],
      [-200,100], [-200,0], [-370,0]
    ]),
    route('Pacific Grand Loop', [-400,-320], [
      [-400,0], [-400,300], [-200,300], [-200,400], [100,400], [100,300],
      [400,300], [400,0], [300,0], [300,-300], [0,-300], [0,-400],
      [-400,-400], [-400,-320]
    ])
  ];
  if (typeof module !== 'undefined' && module.exports) module.exports = routes;
  else root.CITY_ROUTES = routes;
})(globalThis);
