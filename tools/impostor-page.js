// Runs in headless Chromium: photographs the scanned trees into cut-out sprites.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setClearColor(0x000000, 0);

async function shoot(id, nodeName, alphaSlot) {
  const gltf = await new GLTFLoader().loadAsync(`/models/${id}/${id}.gltf`);
  const alpha = await new THREE.TextureLoader().loadAsync(`/models/${id}/alpha.png`);
  alpha.flipY = false;
  const object = nodeName ? gltf.scene.getObjectByName(nodeName) : gltf.scene;
  object.position.set(0, 0, 0);
  object.traverse((o) => {
    if (!o.isMesh) return;
    const cut = o.material.name.endsWith(alphaSlot);
    o.material = new THREE.MeshLambertMaterial({
      map: o.material.map, side: THREE.DoubleSide, alphaMap: cut ? alpha : null, alphaTest: cut ? 0.5 : 0,
    });
  });
  const scene = new THREE.Scene();
  scene.add(object, new THREE.HemisphereLight(0xffffff, 0x555048, 3.2));
  const box = new THREE.Box3().setFromObject(object);
  const size = box.getSize(new THREE.Vector3()), centre = box.getCenter(new THREE.Vector3());
  const half = Math.max(size.x, size.z) / 2;
  const views = [];
  for (const angle of [0, Math.PI / 2]) {
    const cam = new THREE.OrthographicCamera(-half, half, size.y / 2, -size.y / 2, 0.1, 100);
    cam.position.set(centre.x + Math.sin(angle) * 30, centre.y, centre.z + Math.cos(angle) * 30);
    cam.lookAt(centre.x, centre.y, centre.z);
    const h = 2048, w = Math.round((h * half * 2) / size.y / 4) * 4;
    renderer.setSize(w, h, false);
    renderer.render(scene, cam);
    const small = document.createElement('canvas');
    small.width = Math.min(768, w / 2); small.height = 1024;
    small.getContext('2d').drawImage(renderer.domElement, 0, 0, small.width, small.height);
    views.push(small.toDataURL('image/webp', 0.88));
  }
  return { views, aspect: (half * 2) / size.y };
}
window.shoot = shoot;
