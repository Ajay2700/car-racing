/* Ferrari 458 Italia by vicent091036, CC BY 4.0. See sport-credits.txt. */
(() => {
  let geometries;
  function read(encoded, Type) {
    const bytes = Uint8Array.from(atob(encoded), c => c.charCodeAt(0));
    return new Type(bytes.buffer);
  }
  function geometry(T, part) {
    const positions = Float32Array.from(read(part.p, Int16Array), n => n / 8000);
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(positions, 3));
    g.setAttribute('normal', new T.BufferAttribute(read(part.n, Int8Array), 3, true));
    g.setIndex(new T.BufferAttribute(read(part.i, Uint16Array), 1));
    return g;
  }

  window.buildSportModel = function(T, color) {
    const data = window.sportMesh;
    if (!geometries) geometries = data.parts.map(part => geometry(T, part));
    const body = new T.Group();
    const wheels = data.centers.map(center => {
      const wheel = new T.Group();
      wheel.position.fromArray(center);
      return wheel;
    });
    const surface = (color, roughness, metalness = 0) =>
      new T.MeshStandardMaterial({color, roughness, metalness});
    const paint = new T.MeshPhysicalMaterial({color, metalness:.64, roughness:.23, clearcoat:1, clearcoatRoughness:.085});
    const alloy = surface(0xabb4bd,.25,.85);
    const glass = new T.MeshPhysicalMaterial({color:0x7996a2,roughness:.09,metalness:.25,clearcoat:1,opacity:.42,transparent:true,depthWrite:false});
    const taillights = surface(0x9a130d,.19,.24);
    taillights.emissive.setHex(0x490300);
    const materials = [
      surface(0x4b2222,.73),taillights,surface(0x25272a,.62),alloy,
      surface(0xdde6e7,.16,.65),surface(0xe49f3e,.25,.45),surface(0x292622,.81),
      surface(0x211f1c,.80),surface(0x202020,.86),glass,alloy,surface(0x34302b,.92),
      surface(0x31343a,.45,.32),surface(0x716f63,.82),paint,surface(0x244c7d,.27),surface(0xe9b827,.32,.22)
    ];
    for (const material of materials) material.side = T.DoubleSide;
    glass.forceSinglePass = true;
    data.parts.forEach((part, i) => {
      const polished = part.name.startsWith('rim_') || part.name === 'trim';
      const mesh = new T.Mesh(geometries[i], polished ? alloy : materials[part.m]);
      mesh.name = part.name;
      mesh.castShadow = part.m !== 9;
      (part.w < 0 ? body : wheels[part.w]).add(mesh);
    });
    return {body,wheels};
  };
})();
