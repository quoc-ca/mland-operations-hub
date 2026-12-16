import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildRingGeometry, buildSectorBoundaryLoops, evalContinuousSurfaceSlice, normalizeTheta } from './ringGeometry3d';
import { ProceduralMaterialLibrary } from './proceduralTextures3d';
import { buildAttachmentGroup, hasSatinAttachment } from './attachments3d';
import {
  computeGemstoneTransform,
  createGemstoneMaterial,
  createRoundBrilliantGeometry,
  createSelectionHaloGeometry,
  findViolatingGemstoneIds,
  getGemstoneDiameterMm,
  getMinDistanceToOtherGemstones,
  isGemstonePositionValid,
  worldPointToSurfaceCoords,
} from './gemstones3d';
import {
  createEngravingDecalMesh,
  isOuterEngravingPositionValid,
} from './engraving3d';

const DEFAULT_CAMERA_POS = new THREE.Vector3(0, 18, 30);
const DEFAULT_TARGET = new THREE.Vector3(0, 0, 0);

export class RingSceneManager3d {
  constructor(container, initialConfig, callbacks = {}, { readOnly = false, resolveImageUrl = null } = {}) {
    this.container = container;
    this.currentConfig = initialConfig;
    this.callbacks = callbacks;
    this.readOnly = readOnly;
    this.resolveImageUrl = resolveImageUrl;
    this.resolvedImageCache = new Map();

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x111318);

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);

    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.5, 250);
    this.camera.position.copy(DEFAULT_CAMERA_POS);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRenderTarget = this.pmremGenerator.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    roomEnv.dispose();

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.4);
    keyLight.position.set(18, 28, 22);
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xcbd5ff, 0.75);
    rimLight.position.set(-22, -12, -18);
    this.scene.add(rimLight);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.enablePan = false;
    this.controls.minDistance = 15;
    this.controls.maxDistance = 80;
    this.controls.target.copy(DEFAULT_TARGET);
    this.controls.update();

    this.raycaster = new THREE.Raycaster();
    this.pointerNdc = new THREE.Vector2();
    this.materialLib = new ProceduralMaterialLibrary();

    this.gemGeometries = {
      2: createRoundBrilliantGeometry(2.0),
      3: createRoundBrilliantGeometry(3.0),
    };
    this.haloGeometries = {
      2: createSelectionHaloGeometry(2.0),
      3: createSelectionHaloGeometry(3.0),
    };
    this.gemMaterials = new Map();
    for (const ref of ['GEM-CZ-WHITE-2MM', 'GEM-CZ-BLUE-2MM', 'GEM-CZ-RED-2MM', 'GEM-MOISSANITE-3MM']) {
      this.gemMaterials.set(ref, createGemstoneMaterial(ref));
    }
    this.selectionHaloMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide });
    this.warningHaloMat = new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide });

    this.gemGroup = new THREE.Group();
    this.gemMeshes = new Map();
    this.attachmentGroup = null;
    this.engravingGroup = new THREE.Group();
    this.engravingMeshes = new Map();
    this.sectorDividerGroup = new THREE.Group();
    this.selectedSectorIndices = [0];
    this.ringMesh = null;

    this.selectedGemstoneId = null;
    this.selectedEngravingKey = null;
    this.draggingTarget = null; // { kind: 'gem'|'engraving', id, isCustomImage?, key? }
    this.lastValidCoords = null;
    this.isDisposed = false;
    this.rafId = null;

    this.scene.add(this.gemGroup);
    this.scene.add(this.engravingGroup);
    this.scene.add(this.sectorDividerGroup);

    this.updateRing(initialConfig);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    const dom = this.renderer.domElement;
    if (!this.readOnly) {
      dom.addEventListener('pointerdown', this.handlePointerDown, { capture: true });
      window.addEventListener('pointermove', this.handlePointerMove);
      window.addEventListener('pointerup', this.handlePointerUp);
      window.addEventListener('pointercancel', this.handlePointerUp);
    }

    this.animate();
  }

  getCachedImageUrl(url) {
    if (this.isDisposed) return Promise.resolve(null);
    if (!this.resolveImageUrl) return Promise.resolve(url);
    if (this.resolvedImageCache.has(url)) {
      return this.resolvedImageCache.get(url);
    }
    const promise = Promise.resolve(this.resolveImageUrl(url))
      .then((resolved) => (this.isDisposed ? null : resolved))
      .catch((err) => {
        this.resolvedImageCache.delete(url);
        throw err;
      });
    this.resolvedImageCache.set(url, promise);
    return promise;
  }

  setCallbacks(callbacks) {
    this.callbacks = callbacks || {};
  }

  setSelectedGemstone(id) {
    this.selectedGemstoneId = id;
    if (id) this.selectedEngravingKey = null;
    this.syncGemstones(this.currentConfig);
    this.syncEngravings(this.currentConfig);
  }

  setSelectedEngraving(key) {
    this.selectedEngravingKey = key;
    if (key) this.selectedGemstoneId = null;
    this.syncGemstones(this.currentConfig);
    this.syncEngravings(this.currentConfig);
  }

  setSelectedSectors(indices) {
    this.selectedSectorIndices = Array.isArray(indices) && indices.length > 0 ? indices : [0];
    if (this.currentConfig) {
      this.syncSectorDividers(this.currentConfig);
    }
  }

  updateRing(config) {
    if (this.isDisposed) return;
    this.currentConfig = config;

    const geometry = buildRingGeometry(config);
    const satinFinish = hasSatinAttachment(config);
    const sectors = config.sectors && config.sectors.length > 0
      ? config.sectors
      : [{ thicknessMm: 1.8, bandWidthMm: 3.5, profileShape: 'domed', surfaceTexture: 'polished' }];
    const materials = sectors.map((sector) =>
      this.materialLib.createSectorMaterial(config.materialReference, sector.surfaceTexture, { satinFinish }),
    );

    if (this.ringMesh) {
      this.ringMesh.geometry.dispose();
      const oldMats = Array.isArray(this.ringMesh.material) ? this.ringMesh.material : [this.ringMesh.material];
      for (const m of oldMats) m.dispose();
      this.ringMesh.geometry = geometry;
      this.ringMesh.material = materials;
    } else {
      this.ringMesh = new THREE.Mesh(geometry, materials);
      this.scene.add(this.ringMesh);
    }

    this.syncAttachments(config);
    this.syncGemstones(config);
    this.syncEngravings(config);
    this.syncSectorDividers(config);
  }

  clearSectorDividers() {
    while (this.sectorDividerGroup.children.length > 0) {
      const child = this.sectorDividerGroup.children[0];
      this.sectorDividerGroup.remove(child);
      child.geometry?.dispose();
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const m of mats) {
        if (!m) continue;
        m.map?.dispose();
        m.dispose();
      }
    }
  }

  createSectorLabelTexture(label, isSelected) {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 80;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.font = 'bold 48px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.strokeText(label, canvas.width / 2, canvas.height / 2);
    ctx.fillStyle = isSelected ? '#fef08a' : '#facc15';
    ctx.fillText(label, canvas.width / 2, canvas.height / 2);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  syncSectorDividers(config) {
    this.clearSectorDividers();
    if (this.readOnly) return;
    const loops = buildSectorBoundaryLoops(config, 0.08);
    if (loops.length <= 1) return;

    const N = loops.length;
    const selectedSet = new Set(this.selectedSectorIndices || []);
    const upAxis = new THREE.Vector3(0, 1, 0);
    const dashLen = 0.36;
    const gapLen = 0.22;

    for (const loop of loops) {
      const i = loop.boundaryIndex;
      const prevSector = (i - 1 + N) % N;
      const isSelectedBoundary = selectedSet.has(i) || selectedSet.has(prevSector);
      const radius = isSelectedBoundary ? 0.065 : 0.05;
      const mat = new THREE.MeshBasicMaterial({
        color: isSelectedBoundary ? 0xfef08a : 0xfacc15,
      });

      let distAccum = 0;
      const pts = loop.points;
      for (let p = 0; p < pts.length - 1; p++) {
        const a = pts[p];
        const b = pts[p + 1];
        const segVec = new THREE.Vector3().subVectors(b, a);
        const segLen = segVec.length();
        if (segLen < 1e-5) continue;

        const cyclePos = distAccum % (dashLen + gapLen);
        if (cyclePos < dashLen) {
          const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
          const geo = new THREE.CylinderGeometry(radius, radius, segLen * 1.05, 6);
          const mesh = new THREE.Mesh(geo, mat);
          mesh.position.copy(mid);
          mesh.quaternion.setFromUnitVectors(upAxis, segVec.normalize());
          mesh.renderOrder = 5;
          this.sectorDividerGroup.add(mesh);
        }
        distAccum += segLen;
      }
    }

    // Draw S1..SN labels directly on the outer surface of each sector
    for (let i = 0; i < N; i++) {
      const thetaMid = ((i + 0.5) / N) * Math.PI * 2;
      const isSelected = selectedSet.has(i);
      const surf = evalContinuousSurfaceSlice(config, thetaMid, 0, 'OUTER_BAND');
      const rLabel = surf.r + 0.12;
      const x = rLabel * Math.cos(thetaMid);
      const z = rLabel * Math.sin(thetaMid);
      const y = surf.y;

      const tex = this.createSectorLabelTexture(`S${i + 1}`, isSelected);
      if (!tex) continue;
      const labelMat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      });
      const labelGeo = new THREE.PlaneGeometry(1.5, 0.94);
      const labelMesh = new THREE.Mesh(labelGeo, labelMat);
      labelMesh.position.set(x, y, z);
      labelMesh.lookAt(x * 2, y, z * 2);
      labelMesh.renderOrder = 6;
      this.sectorDividerGroup.add(labelMesh);
    }
  }

  syncAttachments(config) {
    if (this.attachmentGroup) {
      this.attachmentGroup.traverse((child) => {
        if (child.isMesh) {
          child.geometry?.dispose();
          if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
          else child.material?.dispose();
        }
      });
      this.scene.remove(this.attachmentGroup);
      this.attachmentGroup = null;
    }
    this.attachmentGroup = buildAttachmentGroup(config);
    this.scene.add(this.attachmentGroup);
  }

  syncGemstones(config) {
    const gems = config.gemstones3d || [];
    const activeIds = new Set(gems.map((g) => g.id));
    const violatingIds = findViolatingGemstoneIds(config);

    for (const [id, mesh] of this.gemMeshes.entries()) {
      if (!activeIds.has(id)) {
        this.gemGroup.remove(mesh);
        this.gemMeshes.delete(id);
      }
    }

    for (const gem of gems) {
      const ref = gem.reference || 'GEM-CZ-WHITE-2MM';
      const dia = getGemstoneDiameterMm(ref);
      const geo = this.gemGeometries[dia] || this.gemGeometries[2];
      const haloGeo = this.haloGeometries[dia] || this.haloGeometries[2];
      const mat = this.gemMaterials.get(ref) || this.gemMaterials.get('GEM-CZ-WHITE-2MM');

      let mesh = this.gemMeshes.get(gem.id);
      if (!mesh || mesh.userData.diameterMm !== dia) {
        if (mesh) this.gemGroup.remove(mesh);
        mesh = new THREE.Mesh(geo, mat);
        mesh.userData.gemstoneId = gem.id;
        mesh.userData.diameterMm = dia;
        const halo = new THREE.Mesh(haloGeo, this.selectionHaloMat);
        halo.position.y = 0.08;
        halo.visible = false;
        halo.name = 'halo';
        mesh.add(halo);
        this.gemGroup.add(mesh);
        this.gemMeshes.set(gem.id, mesh);
      } else if (mesh.material !== mat) {
        mesh.material = mat;
      }

      const { position, quaternion } = computeGemstoneTransform(config, gem);
      mesh.position.copy(position);
      mesh.quaternion.copy(quaternion);

      const halo = mesh.getObjectByName('halo');
      if (halo) {
        const isSelected = gem.id === this.selectedGemstoneId;
        const isViolating = violatingIds.has(gem.id);
        halo.visible = isSelected || isViolating;
        halo.material = isViolating ? this.warningHaloMat : this.selectionHaloMat;
      }
    }
  }

  disposeEngravingMesh(mesh) {
    mesh.geometry?.dispose();
    if (mesh.material) {
      mesh.material.map?.dispose();
      mesh.material.dispose();
    }
  }

  syncEngravings(config) {
    for (const mesh of this.engravingMeshes.values()) {
      this.engravingGroup.remove(mesh);
      this.disposeEngravingMesh(mesh);
    }
    this.engravingMeshes.clear();

    const eng = config.engraving;
    if (!eng) return;

    const entries = [];
    if (eng.enabled && Array.isArray(eng.items)) {
      for (const item of eng.items) {
        if (!item?.content?.trim()) continue;
        entries.push({ item, isCustomImage: false });
      }
    }
    if (Array.isArray(eng.customImages)) {
      for (const img of eng.customImages) {
        if (!img?.imageUrl && !img?.previewDataUrl && !img?.processedPreviewReference) continue;
        entries.push({ item: img, isCustomImage: true });
      }
    }

    for (const { item, isCustomImage } of entries) {
      const key = `${isCustomImage ? 'image' : 'item'}:${item.id}`;
      const isSelected = key === this.selectedEngravingKey;
      const hasConflict = !isOuterEngravingPositionValid(item, config, isCustomImage);
      const { mesh } = createEngravingDecalMesh(item, config, {
        isCustomImage,
        isSelected,
        hasConflict,
        resolveImageUrl: this.resolveImageUrl ? (url) => this.getCachedImageUrl(url) : null,
      });
      this.engravingGroup.add(mesh);
      this.engravingMeshes.set(key, mesh);
    }
  }

  updatePointerNdc(clientX, clientY) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  }

  handlePointerDown = (e) => {
    if (this.isDisposed || this.readOnly || e.button !== 0) return;

    this.updatePointerNdc(e.clientX, e.clientY);
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    // 1. Check gemstones first
    const gemHits = this.raycaster.intersectObjects(Array.from(this.gemMeshes.values()), false);
    if (gemHits.length > 0) {
      const hitId = gemHits[0].object.userData.gemstoneId;
      const gem = (this.currentConfig.gemstones3d || []).find((g) => g.id === hitId);
      if (gem) {
        this.draggingTarget = { kind: 'gem', id: hitId };
        this.selectedGemstoneId = hitId;
        this.selectedEngravingKey = null;
        this.lastValidCoords = { theta: gem.theta, vOffset: gem.vOffset };
        this.controls.enabled = false;
        this.renderer.domElement.style.cursor = 'grabbing';
        this.syncGemstones(this.currentConfig);
        this.syncEngravings(this.currentConfig);
        this.callbacks.onSelectGemstone?.(hitId);
        e.stopPropagation();
        e.stopImmediatePropagation?.();
        return;
      }
    }

    // 2. Check engraving decals
    const engHits = this.raycaster.intersectObjects(Array.from(this.engravingMeshes.values()), false);
    if (engHits.length > 0) {
      const { engravingKey, engravingId, isCustomImage, placement } = engHits[0].object.userData;
      const sourceList = isCustomImage
        ? (this.currentConfig.engraving?.customImages || [])
        : (this.currentConfig.engraving?.items || []);
      const found = sourceList.find((x) => x.id === engravingId);
      if (found) {
        this.draggingTarget = { kind: 'engraving', id: engravingId, isCustomImage, key: engravingKey, placement };
        this.selectedEngravingKey = engravingKey;
        this.selectedGemstoneId = null;
        this.lastValidCoords = {
          theta: Number(found.transform?.theta) || 0,
          vOffset: Number(found.transform?.vOffset) || 0,
        };
        this.controls.enabled = false;
        this.renderer.domElement.style.cursor = 'grabbing';
        this.syncGemstones(this.currentConfig);
        this.syncEngravings(this.currentConfig);
        this.callbacks.onSelectEngraving?.(engravingKey);
        e.stopPropagation();
        e.stopImmediatePropagation?.();
      }
    }
  };

  handlePointerMove = (e) => {
    if (this.isDisposed || this.readOnly) return;

    if (!this.draggingTarget || !this.ringMesh || !this.lastValidCoords) {
      this.updatePointerNdc(e.clientX, e.clientY);
      this.raycaster.setFromCamera(this.pointerNdc, this.camera);
      const interactive = [...this.gemMeshes.values(), ...this.engravingMeshes.values()];
      const hits = this.raycaster.intersectObjects(interactive, false);
      this.renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
      return;
    }

    this.updatePointerNdc(e.clientX, e.clientY);
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const ringHits = this.raycaster.intersectObject(this.ringMesh, false);
    if (ringHits.length === 0) return;

    const hitPoint = ringHits[0].point;

    if (this.draggingTarget.kind === 'gem') {
      const { theta, vOffset } = worldPointToSurfaceCoords(this.currentConfig, hitPoint);
      const isValid = isGemstonePositionValid(this.currentConfig, this.draggingTarget.id, theta, vOffset);
      const prevMinDist = getMinDistanceToOtherGemstones(
        this.currentConfig,
        this.draggingTarget.id,
        this.lastValidCoords.theta,
        this.lastValidCoords.vOffset,
      );
      const nextMinDist = getMinDistanceToOtherGemstones(
        this.currentConfig,
        this.draggingTarget.id,
        theta,
        vOffset,
      );
      if (isValid || nextMinDist > prevMinDist) {
        this.lastValidCoords = { theta, vOffset };
        this.callbacks.onDragBlockedChange?.(false);
        this.callbacks.onGemstoneMove?.(this.draggingTarget.id, theta, vOffset);
      } else {
        this.callbacks.onDragBlockedChange?.(true);
      }
      return;
    }

    if (this.draggingTarget.kind === 'engraving') {
      const theta = normalizeTheta(Math.atan2(hitPoint.z, hitPoint.x));
      const slice = evalContinuousSurfaceSlice(this.currentConfig, theta, 0, this.draggingTarget.placement);
      const bandH = slice.bandWidthAtTheta || 3.5;
      const vOffset = Math.max(-0.4, Math.min(0.4, bandH > 0 ? hitPoint.y / bandH : 0));

      const sourceList = this.draggingTarget.isCustomImage
        ? (this.currentConfig.engraving?.customImages || [])
        : (this.currentConfig.engraving?.items || []);
      const orig = sourceList.find((x) => x.id === this.draggingTarget.id);
      if (!orig) return;

      const candidate = {
        ...orig,
        transform: { ...(orig.transform || {}), theta, vOffset },
      };
      if (isOuterEngravingPositionValid(candidate, this.currentConfig, this.draggingTarget.isCustomImage)) {
        this.lastValidCoords = { theta, vOffset };
        this.callbacks.onDragBlockedChange?.(false);
        this.callbacks.onEngravingMove?.(
          this.draggingTarget.id,
          this.draggingTarget.isCustomImage,
          theta,
          vOffset,
        );
      } else {
        this.callbacks.onDragBlockedChange?.(true);
      }
    }
  };

  handlePointerUp = () => {
    if (!this.draggingTarget) return;
    this.draggingTarget = null;
    this.lastValidCoords = null;
    this.controls.enabled = true;
    this.renderer.domElement.style.cursor = 'grab';
    this.callbacks.onDragBlockedChange?.(false);
  };

  resetCamera() {
    this.camera.position.copy(DEFAULT_CAMERA_POS);
    this.controls.target.copy(DEFAULT_TARGET);
    this.controls.update();
  }

  /**
   * Plays a single non-destructive camera orbit demo for 3D guidelines:
   * left 15° -> right 30° -> left 15° (origin), then up 15° -> down 30° -> up 15° (origin).
   */
  playOrbitDemo(onComplete) {
    if (this.isDisposed) return;
    this.stopOrbitDemo({ reset: true });

    const baseOffset = DEFAULT_CAMERA_POS.clone().sub(DEFAULT_TARGET);
    const baseSpherical = new THREE.Spherical().setFromVector3(baseOffset);
    const deg15 = THREE.MathUtils.degToRad(15);

    const segments = [
      { yawStart: 0, yawEnd: -deg15, pitchStart: 0, pitchEnd: 0, duration: 550 },
      { yawStart: -deg15, yawEnd: deg15, pitchStart: 0, pitchEnd: 0, duration: 900 },
      { yawStart: deg15, yawEnd: 0, pitchStart: 0, pitchEnd: 0, duration: 550 },
      { yawStart: 0, yawEnd: 0, pitchStart: 0, pitchEnd: -deg15, duration: 550 },
      { yawStart: 0, yawEnd: 0, pitchStart: -deg15, pitchEnd: deg15, duration: 900 },
      { yawStart: 0, yawEnd: 0, pitchStart: deg15, pitchEnd: 0, duration: 550 },
    ];
    const totalMs = segments.reduce((sum, s) => sum + s.duration, 0);

    const prevDamping = this.controls.enableDamping;
    this.controls.enableDamping = false;
    this.controls.enabled = false;
    const startTime = performance.now();

    const step = (now) => {
      if (this.isDisposed) return;
      const elapsed = now - startTime;
      if (elapsed >= totalMs) {
        this.controls.enableDamping = prevDamping;
        this.controls.enabled = true;
        this.demoRafId = null;
        this.resetCamera();
        onComplete?.();
        return;
      }

      let acc = 0;
      let activeSeg = segments[segments.length - 1];
      let localT = 1;
      for (const seg of segments) {
        if (elapsed <= acc + seg.duration) {
          activeSeg = seg;
          localT = (elapsed - acc) / seg.duration;
          break;
        }
        acc += seg.duration;
      }

      const eased = 0.5 - 0.5 * Math.cos(Math.PI * localT);
      const yaw = activeSeg.yawStart + (activeSeg.yawEnd - activeSeg.yawStart) * eased;
      const pitch = activeSeg.pitchStart + (activeSeg.pitchEnd - activeSeg.pitchStart) * eased;

      const s = new THREE.Spherical(
        baseSpherical.radius,
        Math.max(0.2, Math.min(Math.PI - 0.2, baseSpherical.phi + pitch)),
        baseSpherical.theta + yaw,
      );
      const nextPos = new THREE.Vector3().setFromSpherical(s).add(DEFAULT_TARGET);
      this.camera.position.copy(nextPos);
      this.controls.target.copy(DEFAULT_TARGET);
      this.camera.lookAt(DEFAULT_TARGET);
      this.controls.update();

      this.demoRafId = requestAnimationFrame(step);
    };

    this.demoRafId = requestAnimationFrame(step);
  }

  stopOrbitDemo({ reset = true } = {}) {
    if (this.demoRafId != null) {
      cancelAnimationFrame(this.demoRafId);
      this.demoRafId = null;
    }
    this.controls.enableDamping = true;
    this.controls.enabled = true;
    if (reset && !this.isDisposed) {
      this.resetCamera();
    }
  }

  /**
   * Smoothly rotates the camera to face the ring surface at angle `theta` (radians).
   */
  focusCameraOnTheta(theta) {
    if (this.isDisposed || typeof theta !== 'number' || Number.isNaN(theta)) return;
    this.stopOrbitDemo({ reset: false });

    const currentOffset = this.camera.position.clone().sub(this.controls.target);
    const startSpherical = new THREE.Spherical().setFromVector3(currentOffset);
    const defaultSpherical = new THREE.Spherical().setFromVector3(
      DEFAULT_CAMERA_POS.clone().sub(DEFAULT_TARGET),
    );

    const targetTheta = Math.PI / 2 - theta;
    const rawDelta = targetTheta - startSpherical.theta;
    const shortestDelta = Math.atan2(Math.sin(rawDelta), Math.cos(rawDelta));
    const endTheta = startSpherical.theta + shortestDelta;
    const endPhi = defaultSpherical.phi;
    const endRadius = startSpherical.radius || defaultSpherical.radius;

    const prevDamping = this.controls.enableDamping;
    this.controls.enableDamping = false;
    this.controls.enabled = false;
    const duration = 450;
    const startTime = performance.now();

    const step = (now) => {
      if (this.isDisposed) return;
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 0.5 - 0.5 * Math.cos(Math.PI * t);

      const s = new THREE.Spherical(
        startSpherical.radius + (endRadius - startSpherical.radius) * eased,
        startSpherical.phi + (endPhi - startSpherical.phi) * eased,
        startSpherical.theta + (endTheta - startSpherical.theta) * eased,
      );
      const nextPos = new THREE.Vector3().setFromSpherical(s).add(DEFAULT_TARGET);
      this.camera.position.copy(nextPos);
      this.controls.target.copy(DEFAULT_TARGET);
      this.camera.lookAt(DEFAULT_TARGET);
      this.controls.update();

      if (t < 1) {
        this.demoRafId = requestAnimationFrame(step);
      } else {
        this.controls.enableDamping = prevDamping;
        this.controls.enabled = true;
        this.demoRafId = null;
      }
    };

    this.demoRafId = requestAnimationFrame(step);
  }

  /**
   * Captures a compressed 320x240 3D snapshot (<= 150 KB) for history cards & chat hover.
   */
  captureSnapshotDataUrl() {
    if (this.isDisposed) return null;
    const prevDividerVisible = this.sectorDividerGroup.visible;
    this.sectorDividerGroup.visible = false;
    this.renderer.render(this.scene, this.camera);
    this.sectorDividerGroup.visible = prevDividerVisible;
    const thumbCanvas = document.createElement('canvas');
    thumbCanvas.width = 320;
    thumbCanvas.height = 240;
    const ctx = thumbCanvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(this.renderer.domElement, 0, 0, 320, 240);
    const webp = thumbCanvas.toDataURL('image/webp', 0.85);
    if (webp && webp.startsWith('data:image/webp') && webp.length <= 200000) {
      return webp;
    }
    return thumbCanvas.toDataURL('image/png');
  }

  handleResize() {
    if (this.isDisposed) return;
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  animate = () => {
    if (this.isDisposed) return;
    this.rafId = requestAnimationFrame(this.animate);
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  };

  dispose() {
    this.isDisposed = true;
    if (this.demoRafId != null) {
      cancelAnimationFrame(this.demoRafId);
      this.demoRafId = null;
    }
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    const dom = this.renderer.domElement;
    if (!this.readOnly) {
      dom.removeEventListener('pointerdown', this.handlePointerDown, { capture: true });
      window.removeEventListener('pointermove', this.handlePointerMove);
      window.removeEventListener('pointerup', this.handlePointerUp);
      window.removeEventListener('pointercancel', this.handlePointerUp);
    }

    this.resizeObserver.disconnect();
    this.controls.dispose();

    if (this.ringMesh) {
      this.ringMesh.geometry.dispose();
      const mats = Array.isArray(this.ringMesh.material) ? this.ringMesh.material : [this.ringMesh.material];
      for (const m of mats) m.dispose();
      this.scene.remove(this.ringMesh);
      this.ringMesh = null;
    }

    this.syncAttachments({ attachments: [] });
    this.clearSectorDividers();
    for (const mesh of this.engravingMeshes.values()) {
      this.engravingGroup.remove(mesh);
      this.disposeEngravingMesh(mesh);
    }
    this.engravingMeshes.clear();

    Object.values(this.gemGeometries).forEach((g) => g.dispose());
    Object.values(this.haloGeometries).forEach((g) => g.dispose());
    this.selectionHaloMat.dispose();
    this.warningHaloMat.dispose();
    for (const mat of this.gemMaterials.values()) mat.dispose();
    this.gemMaterials.clear();
    this.gemMeshes.clear();

    this.materialLib.dispose();
    this.envRenderTarget.dispose();
    this.pmremGenerator.dispose();
    this.renderer.dispose();
    this.resolvedImageCache.clear();

    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
