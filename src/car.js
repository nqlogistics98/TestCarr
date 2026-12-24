import * as THREE from 'three';

// Original low coupe, built by extruding a side profile.
function profile(points, width, bevel) {
  const shape = new THREE.Shape();
  shape.moveTo(...points[0]);
  for (const p of points.slice(1)) {
    if (p.length === 4) shape.quadraticCurveTo(...p);
    else shape.lineTo(...p);
  }
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: width - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel,
    bevelSegments: 4, curveSegments: 16,
  });
  g.translate(0, 0, -(width - bevel * 2) / 2);
  g.rotateY(Math.PI / 2); // profile x (forward) -> -z
  return g;
}

const glassMat = new THREE.MeshStandardMaterial({ color: '#0a0e1c', roughness: 0.05, metalness: 0.9 });
const tyreMat = new THREE.MeshStandardMaterial({ color: '#0d0d10', roughness: 0.85 });
const rimMat = new THREE.MeshStandardMaterial({ color: '#d7dbe6', roughness: 0.25, metalness: 1 });
const headMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.05, 1.8) });
const tailMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 0.06, 0.12) });

export function makeCar(color, { lights = false } = {}) {
  const car = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({
    color, roughness: 0.28, metalness: 0.65, clearcoat: 1, clearcoatRoughness: 0.06,
  });
  const body = new THREE.Mesh(profile([
    [-2.2, 0.38], [2.15, 0.34], [2.34, 0.45, 2.3, 0.6], [1.9, 0.82, 0.85, 0.94],
    [-1.4, 1.02], [-2.25, 1.04], [-2.3, 0.6], [-2.2, 0.38],
  ], 2.04, 0.13), paint);
  const cabin = new THREE.Mesh(profile([
    [-1.55, 0.98], [1.0, 0.92], [0.3, 1.44, -0.25, 1.48], [-0.8, 1.46, -1.55, 0.98],
  ], 1.66, 0.11), glassMat);
  const roof = new THREE.Mesh(profile([
    [-0.95, 1.4], [-0.3, 1.55, 0.2, 1.42], [-0.3, 1.47, -0.95, 1.4],
  ], 1.42, 0.05), paint);
  car.add(body, cabin, roof);

  const skirt = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.18, 2.3), tyreMat);
  skirt.position.y = 0.4;
  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.07, 0.3), paint);
  spoiler.position.set(0, 1.19, 2.12);
  car.add(skirt, spoiler);
  for (const x of [-0.6, 0.6]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.12), tyreMat);
    leg.position.set(x, 1.1, 2.12);
    car.add(leg);
  }
  for (const x of [-1.08, 1.08]) {
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.16), paint);
    mirror.position.set(x, 1.07, -0.7);
    car.add(mirror);
  }

  // rear fascia: dark panel, twin tail strips, plate, diffuser and exhausts
  const box = (w, h, d, mat, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    car.add(m);
  };
  box(1.86, 0.24, 0.04, glassMat, 0, 0.84, 2.43);
  for (const x of [-0.58, 0.58]) box(0.62, 0.06, 0.03, tailMat, x, 0.87, 2.46);
  box(0.5, 0.15, 0.03, rimMat, 0, 0.66, 2.44);
  box(1.8, 0.2, 0.12, tyreMat, 0, 0.45, 2.38);
  for (const x of [-0.6, 0.6]) box(0.22, 0.09, 0.08, rimMat, x, 0.45, 2.44);
  for (const x of [-0.66, 0.66]) {
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.1), headMat);
    head.position.set(x, 0.66, -2.39);
    car.add(head);
  }

  const wheels = [];
  for (const [x, z] of [[-0.98, -1.45], [0.98, -1.45], [-0.98, 1.45], [0.98, 1.45]]) {
    const w = new THREE.Group();
    const tyre = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.34, 28).rotateZ(Math.PI / 2), tyreMat);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.035, 8, 28).rotateY(Math.PI / 2), rimMat);
    rim.position.x = Math.sign(x) * 0.17;
    w.add(tyre, rim);
    for (let i = 0; i < 5; i++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.54, 0.06), rimMat);
      spoke.rotation.x = (i / 5) * Math.PI;
      spoke.position.x = Math.sign(x) * 0.175;
      w.add(spoke);
    }
    w.position.set(x, 0.42, z);
    wheels.push(w);
    car.add(w);
  }

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 6).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 vUv; void main(){ vec2 p=(vUv-.5)*2.;
        gl_FragColor=vec4(0.,0.,0., .65*(1.-smoothstep(.45,1.,length(p*p*p)))); }`,
    }),
  );
  shadow.position.y = 0.05;
  car.add(shadow);

  let spot = null;
  if (lights) {
    spot = new THREE.SpotLight('#fff1d8', 0, 90, 0.5, 0.7, 1.1);
    spot.position.set(0, 1.1, -2.2);
    spot.target.position.set(0, -0.4, -22);
    const under = new THREE.PointLight('#ff2a8a', 1.6, 5, 1.6);
    under.position.set(0, 0.25, 0.4);
    car.add(spot, spot.target, under);
  }
  return { group: car, wheels, spot, paint };
}
