import * as THREE from "three";
import type { AssetRegistry } from "./assets";
import type { OperatorView, TaggerView } from "./heroes";
import type { WorldMaterials } from "./materials";

export interface ShowcaseRig {
  group: THREE.Group;
  operator: OperatorView;
  tagger: TaggerView;
  update: (dt: number) => void;
}

export function createShowcase(assets: AssetRegistry, mats: WorldMaterials): ShowcaseRig {
  const group = new THREE.Group();
  group.name = "title-showcase";

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(6.5, 64),
    new THREE.MeshStandardMaterial({
      color: 0x1a1e24,
      roughness: 0.28,
      metalness: 0.62,
      envMapIntensity: 0.28,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  const operator = assets.operator("ally");
  operator.root.position.set(0.18, 0, 0.05);
  operator.root.rotation.y = 0.35;
  operator.play?.("Idle_Gun_Pointing");
  group.add(operator.root);

  const taggerView = assets.tagger("titanium-field", "viper");
  taggerView.root.visible = false;

  const key = new THREE.SpotLight(0xffe0b8, 2.4, 18, 0.48, 0.32, 1.05);
  key.position.set(2.6, 3.6, 2.4);
  key.castShadow = true;
  group.add(key);
  const rimWarm = new THREE.SpotLight(0xffb060, 1.5, 16, 0.55, 0.4, 1);
  rimWarm.position.set(-2.8, 2.4, -1.6);
  group.add(rimWarm);
  const rimCool = new THREE.SpotLight(0x7ec8ff, 1.35, 16, 0.6, 0.45, 1);
  rimCool.position.set(2.2, 2.1, -2.2);
  group.add(rimCool);
  void mats;

  return {
    group,
    operator,
    tagger: taggerView,
    update: (dt: number) => {
      operator.tick?.(dt);
      operator.play?.("Idle_Gun_Pointing");
    },
  };
}

export function createGunsmithStage(): THREE.Group {
  const group = new THREE.Group();
  group.name = "gunsmith-stage";
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(3.4, 64),
    new THREE.MeshStandardMaterial({ color: 0x0c1016, roughness: 0.72, metalness: 0.18, envMapIntensity: 0.08 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(-1.7, -0.02, 0);
  floor.scale.setScalar(0.55);
  floor.receiveShadow = true;
  group.add(floor);
  const warm = new THREE.SpotLight(0xffe0b8, 10, 14, 0.62, 0.35, 1);
  warm.position.set(-0.2, 1.7, 1.6);
  warm.target.position.set(-1.35, 0.05, 0);
  const cool = new THREE.SpotLight(0x9fd4ff, 5.5, 14, 0.7, 0.4, 1);
  cool.position.set(-1.8, 1.2, -1.1);
  cool.target.position.set(-1.35, 0.08, 0);
  const fill = new THREE.PointLight(0xfff1dc, 1.4, 6, 1.4);
  fill.position.set(-0.4, 0.7, 1.1);
  group.add(warm, warm.target, cool, cool.target, fill);
  return group;
}
