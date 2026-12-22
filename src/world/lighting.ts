import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { Sky } from "three/addons/objects/Sky.js";

export interface LightingRig {
  sun: THREE.DirectionalLight;
  sky: Sky;
  hemi: THREE.HemisphereLight;
  fill: THREE.DirectionalLight;
  rim: THREE.DirectionalLight;
  ambient: THREE.AmbientLight;
}

export function setStudioLighting(scene: THREE.Scene, rig: LightingRig, studio: boolean): void {
  rig.ambient.intensity = studio ? 0.08 : 0.12;
  rig.hemi.intensity = studio ? 0.14 : 0.26;
  rig.sun.intensity = studio ? 0.28 : 0.62;
  rig.fill.intensity = studio ? 0.16 : 0.22;
  rig.rim.intensity = studio ? 0.22 : 0.42;
  scene.environmentIntensity = studio ? 0.16 : 0.2;
}

export function createLighting(scene: THREE.Scene, renderer: THREE.WebGLRenderer): LightingRig {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const ambient = new THREE.AmbientLight(0xfff4e6, 0.12);
  scene.add(ambient);

  const hemi = new THREE.HemisphereLight(0xfff1dc, 0x8d8474, 0.26);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xffe0b8, 0.62);
  sun.position.set(18, 22, 12);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 0.5;
  sun.shadow.camera.far = 80;
  sun.shadow.camera.left = -24;
  sun.shadow.camera.right = 24;
  sun.shadow.camera.top = 24;
  sun.shadow.camera.bottom = -24;
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 3;
  scene.add(sun);
  scene.add(sun.target);

  const fill = new THREE.DirectionalLight(0xc9d7ea, 0.22);
  fill.position.set(-16, 10, -12);
  scene.add(fill);

  const rim = new THREE.DirectionalLight(0xffc27a, 0.42);
  rim.position.set(-8, 6, 14);
  scene.add(rim);

  const sky = new Sky();
  sky.scale.setScalar(4500);
  const uniforms = sky.material.uniforms;
  uniforms.turbidity.value = 4.2;
  uniforms.rayleigh.value = 1.4;
  uniforms.mieCoefficient.value = 0.004;
  uniforms.mieDirectionalG.value = 0.82;
  uniforms.sunPosition.value.copy(sun.position);
  scene.add(sky);

  scene.fog = new THREE.FogExp2(0xd7c4a6, 0.012);
  scene.background = new THREE.Color(0x8eb4d0);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const env = pmrem.fromScene(room, 0.04);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.2;
  pmrem.dispose();

  return { sun, sky, hemi, fill, rim, ambient };
}

export function followShadow(sun: THREE.DirectionalLight, x: number, z: number): void {
  sun.target.position.set(x, 0, z);
  sun.position.set(x + 16, 22, z + 10);
  sun.target.updateMatrixWorld();
}

export function followSky(sky: Sky, sun: THREE.DirectionalLight): void {
  sky.material.uniforms.sunPosition.value.copy(sun.position);
}
