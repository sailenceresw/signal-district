import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

function preparedGeometry(mesh: THREE.Mesh): THREE.BufferGeometry | null {
  const source = mesh.geometry;
  if (!source.getAttribute("position")) {
    return null;
  }
  let geo = source.clone();
  if (!geo.getAttribute("normal")) {
    geo.computeVertexNormals();
  }
  if (!geo.getAttribute("uv")) {
    const count = geo.getAttribute("position").count;
    geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  if (geo.index) {
    geo = geo.toNonIndexed();
  }
  const cleaned = new THREE.BufferGeometry();
  cleaned.setAttribute("position", geo.getAttribute("position").clone());
  cleaned.setAttribute("normal", geo.getAttribute("normal").clone());
  cleaned.setAttribute("uv", geo.getAttribute("uv").clone());
  cleaned.applyMatrix4(mesh.matrixWorld);
  return cleaned;
}

export function mergeStaticMeshes(root: THREE.Group): void {
  root.updateMatrixWorld(true);
  const buckets = new Map<
    string,
    { material: THREE.Material; geometries: THREE.BufferGeometry[]; castShadow: boolean; receiveShadow: boolean }
  >();

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || Array.isArray(mesh.material)) {
      return;
    }
    const prepared = preparedGeometry(mesh);
    if (!prepared) {
      return;
    }
    const key = `${mesh.material.uuid}:${mesh.castShadow ? 1 : 0}:${mesh.receiveShadow ? 1 : 0}`;
    const bucket = buckets.get(key) ?? {
      material: mesh.material,
      geometries: [],
      castShadow: mesh.castShadow,
      receiveShadow: mesh.receiveShadow,
    };
    bucket.geometries.push(prepared);
    buckets.set(key, bucket);
  });

  const merged: THREE.Mesh[] = [];
  for (const bucket of buckets.values()) {
    const geometry =
      bucket.geometries.length === 1 ? bucket.geometries[0] : mergeGeometries(bucket.geometries, false);
    if (!geometry) {
      continue;
    }
    const mesh = new THREE.Mesh(geometry, bucket.material);
    mesh.castShadow = bucket.castShadow;
    mesh.receiveShadow = bucket.receiveShadow;
    merged.push(mesh);
  }

  if (!merged.length) {
    return;
  }

  for (const child of [...root.children]) {
    root.remove(child);
  }
  root.add(...merged);
}
