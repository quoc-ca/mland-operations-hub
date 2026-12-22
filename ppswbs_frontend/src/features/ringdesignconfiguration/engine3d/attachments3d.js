import * as THREE from 'three';
import { evalContinuousSurfaceSlice, normalizeTheta } from './ringGeometry3d';
import { evaluateOuterSurfacePoint } from './gemstones3d';

const MATERIAL_COLORS = {
  'MAT-SILVER-925': { color: 0xe6e9ef, metalness: 0.96, roughness: 0.16 },
  'MAT-COPPER': { color: 0xd98a5f, metalness: 0.94, roughness: 0.18 },
  'MAT-STAINLESS-STEEL': { color: 0xadb5bd, metalness: 0.91, roughness: 0.22 },
};

function createAttachmentMetalMaterial(materialReference) {
  const spec = MATERIAL_COLORS[materialReference] || MATERIAL_COLORS['MAT-SILVER-925'];
  return new THREE.MeshStandardMaterial({
    color: spec.color,
    metalness: spec.metalness,
    roughness: spec.roughness,
    envMapIntensity: 1.2,
  });
}

/**
 * ATT-BEAD-EDGE: Creates an InstancedMesh of milgrain metal micro-beads along top & bottom rims.
 */
export function buildBeadEdgeMesh(config) {
  const rimV = 0.43;
  const beadRadius = 0.22;
  const avgRadius = config?.sectors?.[0] ? 9.5 : 9.0;
  const approxCircumference = Math.PI * 2 * avgRadius;
  const beadsPerRim = Math.max(48, Math.round(approxCircumference / 0.65));

  const sphereGeo = new THREE.SphereGeometry(beadRadius, 10, 8);
  const mat = createAttachmentMetalMaterial(config.materialReference);
  const instanced = new THREE.InstancedMesh(sphereGeo, mat, beadsPerRim * 2);

  const dummy = new THREE.Object3D();
  let idx = 0;

  for (const rimSign of [1, -1]) {
    const v = rimSign * rimV;
    for (let i = 0; i < beadsPerRim; i++) {
      const theta = (i / beadsPerRim) * Math.PI * 2;
      const slice = evalContinuousSurfaceSlice(config, theta, v, 'OUTER_BAND');
      const rOffset = slice.r + beadRadius * 0.45;
      dummy.position.set(rOffset * Math.cos(theta), slice.y, rOffset * Math.sin(theta));
      dummy.updateMatrix();
      instanced.setMatrixAt(idx++, dummy.matrix);
    }
  }

  instanced.instanceMatrix.needsUpdate = true;
  return instanced;
}

function chooseHeartAngle(config) {
  const gems = config.gemstones3d || [];
  if (gems.length === 0) return Math.PI;
  const candidates = [Math.PI, Math.PI / 2, (3 * Math.PI) / 2, 0, Math.PI / 4, (5 * Math.PI) / 4];
  for (const theta of candidates) {
    const pt = evaluateOuterSurfacePoint(config, theta, 0).position;
    let ok = true;
    for (const g of gems) {
      const gp = evaluateOuterSurfacePoint(config, g.theta || 0, g.vOffset || 0).position;
      if (pt.distanceTo(gp) < 4.0) {
        ok = false;
        break;
      }
    }
    if (ok) return theta;
  }
  return Math.PI;
}

/**
 * ATT-HEART-EMBOSS: Creates a sculpted 3D heart relief mounted on the outer band.
 */
export function buildHeartEmbossMesh(config) {
  const heartShape = new THREE.Shape();
  const s = 0.055;
  heartShape.moveTo(0, 5 * s);
  heartShape.bezierCurveTo(0, 7 * s, -4 * s, 7 * s, -4 * s, 4 * s);
  heartShape.bezierCurveTo(-4 * s, 1 * s, 0, -2 * s, 0, -4.5 * s);
  heartShape.bezierCurveTo(0, -2 * s, 4 * s, 1 * s, 4 * s, 4 * s);
  heartShape.bezierCurveTo(4 * s, 7 * s, 0, 7 * s, 0, 5 * s);

  const extrudeGeo = new THREE.ExtrudeGeometry(heartShape, {
    depth: 0.35,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.08,
    bevelThickness: 0.08,
  });
  extrudeGeo.center();

  const mat = createAttachmentMetalMaterial(config.materialReference);
  const mesh = new THREE.Mesh(extrudeGeo, mat);

  const theta = normalizeTheta(chooseHeartAngle(config));
  const { position, normal, bandWidthAtTheta } = evaluateOuterSurfacePoint(config, theta, 0);
  const maxHeightRatio = Math.min(1.15, Math.max(0.65, bandWidthAtTheta / 3.5));

  mesh.scale.set(maxHeightRatio, maxHeightRatio, 1.0);
  mesh.position.copy(position).addScaledVector(normal, 0.14);

  const forward = normal.clone().normalize();
  const right = new THREE.Vector3(0, 1, 0).cross(forward).normalize();
  const up = forward.clone().cross(right).normalize();
  const rotMat = new THREE.Matrix4().makeBasis(right, up, forward);
  mesh.quaternion.setFromRotationMatrix(rotMat);

  return mesh;
}

export function buildAttachmentGroup(config) {
  const group = new THREE.Group();
  const refs = new Set((config.attachments || []).map((a) => (typeof a === 'string' ? a : a.reference)));

  if (refs.has('ATT-BEAD-EDGE')) {
    group.add(buildBeadEdgeMesh(config));
  }
  if (refs.has('ATT-HEART-EMBOSS')) {
    group.add(buildHeartEmbossMesh(config));
  }
  return group;
}

export function hasSatinAttachment(config) {
  return (config.attachments || []).some((a) => (typeof a === 'string' ? a : a.reference) === 'ATT-SATIN-FINISH');
}
