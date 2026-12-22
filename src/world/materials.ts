import * as THREE from "three";
import {
  makeAsphalt,
  makeBrick,
  makeBrushedMetal,
  makeCarbon,
  makeConcrete,
  makeFoliage,
  makeGrass,
  makeHazard,
  makePolymer,
  makeStucco,
  makeWindowAtlas,
  makeWood,
  type SurfaceMaps,
} from "./textures";

export interface WorldMaterials {
  asphalt: THREE.MeshStandardMaterial;
  concrete: THREE.MeshStandardMaterial;
  curb: THREE.MeshStandardMaterial;
  brick: THREE.MeshStandardMaterial;
  stucco: THREE.MeshStandardMaterial;
  glass: THREE.MeshPhysicalMaterial;
  windows: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  darkMetal: THREE.MeshStandardMaterial;
  carbon: THREE.MeshStandardMaterial;
  hazard: THREE.MeshStandardMaterial;
  grass: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  foliage: THREE.MeshStandardMaterial;
  bark: THREE.MeshStandardMaterial;
  polymerGrey: THREE.MeshStandardMaterial;
  fieldPolymer: THREE.MeshStandardMaterial;
  polymerOrange: THREE.MeshStandardMaterial;
  carPaint: THREE.MeshPhysicalMaterial[];
  rubber: THREE.MeshStandardMaterial;
  lampGlow: THREE.MeshStandardMaterial;
  roadPaint: THREE.MeshStandardMaterial;
  crosswalk: THREE.MeshStandardMaterial;
  dirt: THREE.MeshStandardMaterial;
}

function std(maps: SurfaceMaps, extras: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    map: maps.map,
    normalMap: maps.normalMap,
    roughnessMap: maps.roughnessMap,
    roughness: 1,
    metalness: 0.04,
    envMapIntensity: 0.7,
    ...extras,
  });
}

export function createWorldMaterials(): WorldMaterials {
  const asphalt = makeAsphalt();
  const concrete = makeConcrete();
  const brick = makeBrick();
  const stucco = makeStucco();
  const metal = makeBrushedMetal();
  const carbon = makeCarbon();
  const grass = makeGrass();
  const wood = makeWood();

  const carColors = [0xd8d4cc, 0x2c333a, 0x6d7378, 0x3d4d63, 0x7a3b32, 0xcfc6b4];

  return {
    asphalt: std(asphalt, { color: 0xb0aaa0, roughness: 0.92, metalness: 0.02 }),
    concrete: std(concrete, { color: 0xd5d0c6, roughness: 0.9 }),
    curb: std(concrete, { color: 0xc8c2b6, roughness: 0.88 }),
    brick: std(brick, { color: 0xd08a72, roughness: 0.86 }),
    stucco: std(stucco, { color: 0xe4d5c2, roughness: 0.9 }),
    glass: new THREE.MeshPhysicalMaterial({
      color: 0x9eb4c4,
      roughness: 0.08,
      metalness: 0.05,
      transparent: true,
      opacity: 0.55,
      envMapIntensity: 1.2,
    }),
    windows: new THREE.MeshStandardMaterial({
      map: makeWindowAtlas(),
      roughness: 0.18,
      metalness: 0.22,
      envMapIntensity: 1.1,
    }),
    metal: std(metal, { metalness: 0.88, roughness: 0.32, envMapIntensity: 1.25 }),
    darkMetal: std(metal, { color: 0x4a4f54, metalness: 0.82, roughness: 0.38, envMapIntensity: 1.1 }),
    carbon: std(carbon, { color: 0x2a2e32, metalness: 0.48, roughness: 0.38, envMapIntensity: 1.05 }),
    hazard: new THREE.MeshStandardMaterial({
      map: makeHazard(),
      roughness: 0.62,
      metalness: 0.08,
    }),
    grass: std(grass, { roughness: 0.95 }),
    wood: std(wood, { roughness: 0.72 }),
    foliage: new THREE.MeshStandardMaterial({
      map: makeFoliage(),
      roughness: 0.88,
      metalness: 0,
      color: 0x8faf62,
    }),
    bark: new THREE.MeshStandardMaterial({ color: 0x5a4636, roughness: 0.92 }),
    polymerGrey: std(makePolymer("#4a4e52"), { color: 0x3c4044, roughness: 0.62, metalness: 0.12, envMapIntensity: 0.55 }),
    fieldPolymer: std(makePolymer("#2a2d30"), { color: 0x24282c, roughness: 0.54, metalness: 0.16, envMapIntensity: 0.62 }),
    polymerOrange: std(makePolymer("#c46a2d"), { roughness: 0.42, metalness: 0.28, envMapIntensity: 0.9 }),
    carPaint: carColors.map(
      (color) =>
        new THREE.MeshPhysicalMaterial({
          color,
          roughness: 0.38,
          metalness: 0.35,
          clearcoat: 0.45,
          clearcoatRoughness: 0.3,
          envMapIntensity: 1,
        }),
    ),
    rubber: new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.92 }),
    lampGlow: new THREE.MeshStandardMaterial({
      color: 0xffe2b0,
      emissive: 0xffc978,
      emissiveIntensity: 0.35,
      roughness: 0.4,
    }),
    roadPaint: new THREE.MeshStandardMaterial({ color: 0xe8e2d2, roughness: 0.7 }),
    crosswalk: new THREE.MeshStandardMaterial({ color: 0xf2efe6, roughness: 0.68 }),
    dirt: new THREE.MeshStandardMaterial({ color: 0x6b5a45, roughness: 0.95 }),
  };
}
