import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildRingGeometry, buildSectorBoundaryLoops, evalContinuousSurfaceSlice, normalizeTheta } from './ringGeometry3d';
import { ProceduralMaterialLibrary } from './proceduralTextures3d';
import { buildAttachmentGroup, hasSatinAttachment } from './attachments3d';
import {
  GEMSTONE_MIN_SPACING_MM,
  computeGemstoneTransform,
  createGemstoneMaterial,
  createRoundBrilliantGeometry,
  createSelectionHaloGeometry,
  evaluateOuterSurfacePoint,
  findViolatingGemstoneIds,
  getGemstoneDiameterMm,
  isGemstonePositionValid,
  worldPointToSurfaceCoords,
} from './gemstones3d';
import {
  buildEngravingDecalGeometry,
  computeAutoFittedEngravingMetrics,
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
    this.alignGuideGroup = new THREE.Group();
    this.exclusionRingGroup = new THREE.Group();
    this.engravingHandlesGroup = new THREE.Group();
    this.selectedSectorIndices = [0];
    this.ringMesh = null;
    this.lastRingKey = null;
    this.lastAttachmentKey = null;
    this.lastDividerKey = null;

    this.selectedGemstoneId = null;
    this.selectedEngravingKey = null;
    this.draggingTarget = null; // { kind: 'gem'|'engraving', id, isCustomImage?, key? }
    this.lastValidCoords = null;
    this.latestDragState = null;
    this.dragRafId = null;
    this.pendingDragClientX = 0;
    this.pendingDragClientY = 0;
    this.isDisposed = false;
    this.rafId = null;

    this.scene.add(this.gemGroup);
    this.scene.add(this.engravingGroup);
    this.scene.add(this.sectorDividerGroup);
    this.scene.add(this.alignGuideGroup);
    this.scene.add(this.exclusionRingGroup);
    this.scene.add(this.engravingHandlesGroup);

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

    const satinFinish = hasSatinAttachment(config);
    const sectors = config.sectors && config.sectors.length > 0
      ? config.sectors
      : [{ thicknessMm: 1.8, bandWidthMm: 3.5, profileShape: 'domed', surfaceTexture: 'polished' }];
    const ringKey = JSON.stringify({
      ringSize: config.ringSize,
      materialReference: config.materialReference,
      sectors,
      satinFinish,
    });

    if (!this.ringMesh || ringKey !== this.lastRingKey) {
      this.lastRingKey = ringKey;
      const geometry = buildRingGeometry(config);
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
    }

    const attachmentKey = JSON.stringify(config.attachments || []);
    if (attachmentKey !== this.lastAttachmentKey) {
      this.lastAttachmentKey = attachmentKey;
      this.syncAttachments(config);
    }

    this.syncGemstones(config);
    this.syncEngravings(config);

    const dividerKey = JSON.stringify({
      ringSize: config.ringSize,
      sectors,
      selectedSectorIndices: this.selectedSectorIndices,
    });
    if (dividerKey !== this.lastDividerKey) {
      this.lastDividerKey = dividerKey;
      this.syncSectorDividers(config);
    }
  }

  clearGroupChildren(group) {
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      child.geometry?.dispose();
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const m of mats) {
        if (!m) continue;
        m.map?.dispose();
        m.dispose();
      }
    }
  }

  clearSectorDividers() {
    this.clearGroupChildren(this.sectorDividerGroup);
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

    this.syncEngravingHandles(config);
  }

  createHandleTexture(kind) {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.clearRect(0, 0, 64, 64);
    ctx.beginPath();
    ctx.arc(32, 32, 26, 0, Math.PI * 2);
    ctx.fillStyle = kind === 'rotate' ? '#0284c7' : '#d97706';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(kind === 'rotate' ? '↻' : '⤡', 32, 33);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  syncEngravingHandles(config, overrideEntry = null) {
    this.clearGroupChildren(this.engravingHandlesGroup);
    if (this.readOnly || !this.selectedEngravingKey) return;

    const eng = config.engraving;
    if (!eng) return;

    let entry = overrideEntry;
    let isCustomImage = false;
    if (this.selectedEngravingKey.startsWith('image:')) {
      isCustomImage = true;
      const targetId = this.selectedEngravingKey.slice(6);
      if (!entry) {
        entry = (eng.customImages || []).find((im) => im.id === targetId) || null;
      }
    } else if (this.selectedEngravingKey.startsWith('item:')) {
      const targetId = this.selectedEngravingKey.slice(5);
      if (!entry && eng.enabled) {
        entry = (eng.items || []).find((it) => it.id === targetId) || null;
      }
    }
    if (!entry) return;

    const metrics = computeAutoFittedEngravingMetrics(entry, config, isCustomImage);
    const isInner = metrics.face === 'INNER_BAND';
    const alpha = (metrics.rotationDeg * Math.PI) / 180;
    const cosA = Math.cos(alpha);
    const sinA = Math.sin(alpha);
    const halfW = metrics.effectiveWidthMm / 2;
    const halfH = metrics.effectiveHeightMm / 2;
    const zAxis = new THREE.Vector3(0, 0, 1);

    const corners = [
      { handleKind: 'rotate', lx: halfW, ly: halfH },
      { handleKind: 'scale', lx: halfW, ly: -halfH },
    ];

    for (const { handleKind, lx, ly } of corners) {
      const rx = lx * cosA - ly * sinA;
      const ry = lx * sinA + ly * cosA;
      const sTheta = isInner
        ? metrics.theta + rx / metrics.surfaceRadius
        : metrics.theta - rx / metrics.surfaceRadius;
      const sV = Math.max(-0.44, Math.min(0.44, metrics.clampedVOffset + ry / metrics.bandWidthAtTheta));
      const slice = evalContinuousSurfaceSlice(config, sTheta, sV, metrics.face);
      const r = isInner ? slice.r - 0.14 : slice.r + 0.14;

      const tex = this.createHandleTexture(handleKind);
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        depthTest: false,
        side: THREE.DoubleSide,
      });
      const geo = new THREE.PlaneGeometry(1.15, 1.15);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(r * Math.cos(sTheta), slice.y, r * Math.sin(sTheta));
      mesh.quaternion.copy(this.camera.quaternion);
      mesh.renderOrder = 12;
      mesh.userData = {
        handleKind,
        engravingId: entry.id,
        isCustomImage,
        engravingKey: this.selectedEngravingKey,
        placement: metrics.face,
      };
      this.engravingHandlesGroup.add(mesh);
    }
  }

  updatePointerNdc(clientX, clientY) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  }

  applyCanvaAlignSnap(config, rawTheta, rawVOffset, face = 'OUTER_BAND') {
    let theta = rawTheta;
    let vOffset = rawVOffset;
    let snappedHorizontal = false;
    let snappedSectorTheta = null;

    if (Math.abs(vOffset) <= 0.045) {
      vOffset = 0;
      snappedHorizontal = true;
    }

    const sectorCount = Math.max(1, config.sectors?.length || 1);
    let bestDiff = 0.055;
    for (let i = 0; i < sectorCount; i++) {
      const bisector = ((i + 0.5) / sectorCount) * Math.PI * 2;
      const diff = Math.abs(Math.atan2(Math.sin(theta - bisector), Math.cos(theta - bisector)));
      if (diff <= bestDiff) {
        bestDiff = diff;
        theta = bisector;
        snappedSectorTheta = bisector;
      }
    }

    this.renderAlignGuides(config, face, snappedHorizontal, snappedSectorTheta);
    return { theta, vOffset };
  }

  renderAlignGuides(config, face, showHorizontal, sectorTheta) {
    this.clearGroupChildren(this.alignGuideGroup);
    if (!showHorizontal && sectorTheta === null) return;

    const isInner = face === 'INNER_BAND';
    const radialOffset = isInner ? -0.09 : 0.09;
    const guideMat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.95,
      depthTest: true,
    });

    if (showHorizontal) {
      const pts = [];
      const steps = 96;
      for (let i = 0; i < steps; i++) {
        const t = (i / steps) * Math.PI * 2;
        const slice = evalContinuousSurfaceSlice(config, t, 0, face);
        const r = slice.r + radialOffset;
        pts.push(new THREE.Vector3(r * Math.cos(t), slice.y, r * Math.sin(t)));
      }
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const line = new THREE.LineLoop(geo, guideMat);
      line.renderOrder = 8;
      this.alignGuideGroup.add(line);
    }

    if (sectorTheta !== null) {
      const pts = [];
      const steps = 16;
      for (let i = 0; i <= steps; i++) {
        const v = -0.46 + (i / steps) * 0.92;
        const slice = evalContinuousSurfaceSlice(config, sectorTheta, v, face);
        const r = slice.r + radialOffset;
        pts.push(new THREE.Vector3(r * Math.cos(sectorTheta), slice.y, r * Math.sin(sectorTheta)));
      }
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const line = new THREE.Line(geo, showHorizontal ? guideMat.clone() : guideMat);
      line.renderOrder = 8;
      this.alignGuideGroup.add(line);
    }
  }

  buildExclusionRingsForDrag(config, target) {
    this.clearGroupChildren(this.exclusionRingGroup);
    if (!target) return;
    const isGemDrag = target.kind === 'gem';
    const isOuterEngDrag = target.kind === 'engraving' && target.placement === 'OUTER_BAND';
    if (!isGemDrag && !isOuterEngDrag) return;

    const gems = config.gemstones3d || [];
    const steps = 36;
    for (const gem of gems) {
      if (isGemDrag && gem.id === target.id) continue;
      const gTheta = gem.theta || 0;
      const gV = gem.vOffset || 0;
      const centerSlice = evalContinuousSurfaceSlice(config, gTheta, gV, 'OUTER_BAND');
      const centerPos = evaluateOuterSurfacePoint(config, gTheta, gV).position;
      const pts = [];
      for (let i = 0; i < steps; i++) {
        const phi = (i / steps) * Math.PI * 2;
        const dTheta = (GEMSTONE_MIN_SPACING_MM * Math.cos(phi)) / Math.max(1, centerSlice.r);
        const dV = (GEMSTONE_MIN_SPACING_MM * Math.sin(phi)) / Math.max(1, centerSlice.bandWidthAtTheta);
        const sTheta = gTheta + dTheta;
        const sV = Math.max(-0.46, Math.min(0.46, gV + dV));
        const slice = evalContinuousSurfaceSlice(config, sTheta, sV, 'OUTER_BAND');
        const r = slice.r + 0.07;
        pts.push(new THREE.Vector3(r * Math.cos(sTheta), slice.y, r * Math.sin(sTheta)));
      }
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = new THREE.LineBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.6,
      });
      const loop = new THREE.LineLoop(geo, mat);
      loop.renderOrder = 7;
      loop.userData.centerPos = centerPos;
      this.exclusionRingGroup.add(loop);
    }
  }

  updateExclusionRingColors(candidatePos) {
    for (const child of this.exclusionRingGroup.children) {
      const centerPos = child.userData.centerPos;
      if (!centerPos || !child.material) continue;
      const violated = candidatePos.distanceTo(centerPos) < GEMSTONE_MIN_SPACING_MM - 1e-4;
      child.material.color.setHex(violated ? 0xef4444 : 0xfbbf24);
      child.material.opacity = violated ? 0.95 : 0.6;
    }
  }

  handlePointerDown = (e) => {
    if (this.isDisposed || this.readOnly || e.button !== 0) return;

    this.updatePointerNdc(e.clientX, e.clientY);
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    // 0. Check selected engraving corner handles (top-right rotate, bottom-right scale)
    const handleHits = this.raycaster.intersectObjects(this.engravingHandlesGroup.children, false);
    if (handleHits.length > 0) {
      const { handleKind, engravingId, isCustomImage, engravingKey, placement } = handleHits[0].object.userData;
      const sourceList = isCustomImage
        ? (this.currentConfig.engraving?.customImages || [])
        : (this.currentConfig.engraving?.items || []);
      const found = sourceList.find((x) => x.id === engravingId);
      if (found) {
        const startRot = Number(found.transform?.rotationDeg) || 0;
        const startScale = Number(found.transform?.scale) || 1.0;
        this.draggingTarget = {
          kind: 'engravingHandle',
          handleKind,
          id: engravingId,
          isCustomImage,
          key: engravingKey,
          placement,
        };
        this.lastValidCoords = { rotationDeg: startRot, scale: startScale };
        this.latestDragState = { rotationDeg: startRot, scale: startScale, isValid: true };
        this.controls.enabled = false;
        this.renderer.domElement.style.cursor = 'grabbing';
        this.buildExclusionRingsForDrag(this.currentConfig, { kind: 'engraving', placement });
        e.stopPropagation();
        e.stopImmediatePropagation?.();
        return;
      }
    }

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
        this.latestDragState = { theta: gem.theta, vOffset: gem.vOffset, isValid: true };
        this.controls.enabled = false;
        this.renderer.domElement.style.cursor = 'grabbing';
        this.syncGemstones(this.currentConfig);
        this.syncEngravings(this.currentConfig);
        this.buildExclusionRingsForDrag(this.currentConfig, this.draggingTarget);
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
        const startTheta = Number(found.transform?.theta) || 0;
        const startV = Number(found.transform?.vOffset) || 0;
        this.draggingTarget = { kind: 'engraving', id: engravingId, isCustomImage, key: engravingKey, placement };
        this.selectedEngravingKey = engravingKey;
        this.selectedGemstoneId = null;
        this.lastValidCoords = { theta: startTheta, vOffset: startV };
        this.latestDragState = { theta: startTheta, vOffset: startV, isValid: true };
        this.controls.enabled = false;
        this.renderer.domElement.style.cursor = 'grabbing';
        this.syncGemstones(this.currentConfig);
        this.syncEngravings(this.currentConfig);
        this.buildExclusionRingsForDrag(this.currentConfig, this.draggingTarget);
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
      const interactive = [
        ...this.engravingHandlesGroup.children,
        ...this.gemMeshes.values(),
        ...this.engravingMeshes.values(),
      ];
      const hits = this.raycaster.intersectObjects(interactive, false);
      this.renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
      return;
    }

    this.pendingDragClientX = e.clientX;
    this.pendingDragClientY = e.clientY;
    if (this.dragRafId === null) {
      this.dragRafId = requestAnimationFrame(this.processDragFrame);
    }
  };

  processDragFrame = () => {
    this.dragRafId = null;
    if (this.isDisposed || !this.draggingTarget || !this.ringMesh || !this.lastValidCoords) return;

    this.updatePointerNdc(this.pendingDragClientX, this.pendingDragClientY);
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const ringHits = this.raycaster.intersectObject(this.ringMesh, false);
    if (ringHits.length === 0) return;

    const hitPoint = ringHits[0].point;

    if (this.draggingTarget.kind === 'gem') {
      const raw = worldPointToSurfaceCoords(this.currentConfig, hitPoint);
      const { theta, vOffset } = this.applyCanvaAlignSnap(this.currentConfig, raw.theta, raw.vOffset, 'OUTER_BAND');
      const isValid = isGemstonePositionValid(this.currentConfig, this.draggingTarget.id, theta, vOffset);

      const gem = (this.currentConfig.gemstones3d || []).find((g) => g.id === this.draggingTarget.id);
      const mesh = this.gemMeshes.get(this.draggingTarget.id);
      if (gem && mesh) {
        const { position, quaternion } = computeGemstoneTransform(this.currentConfig, { ...gem, theta, vOffset });
        mesh.position.copy(position);
        mesh.quaternion.copy(quaternion);
        const halo = mesh.getObjectByName('halo');
        if (halo) {
          halo.visible = true;
          halo.material = isValid ? this.selectionHaloMat : this.warningHaloMat;
        }
        const candidatePos = evaluateOuterSurfacePoint(this.currentConfig, theta, vOffset).position;
        this.updateExclusionRingColors(candidatePos);
      }

      if (isValid) {
        this.lastValidCoords = { theta, vOffset };
      }
      this.latestDragState = { theta, vOffset, isValid, didMove: true };
      this.callbacks.onDragBlockedChange?.(!isValid);
      return;
    }

    if (this.draggingTarget.kind === 'engraving') {
      const rawTheta = normalizeTheta(Math.atan2(hitPoint.z, hitPoint.x));
      const slice = evalContinuousSurfaceSlice(this.currentConfig, rawTheta, 0, this.draggingTarget.placement);
      const bandH = slice.bandWidthAtTheta || 3.5;
      const rawV = Math.max(-0.4, Math.min(0.4, bandH > 0 ? hitPoint.y / bandH : 0));
      const { theta, vOffset } = this.applyCanvaAlignSnap(
        this.currentConfig,
        rawTheta,
        rawV,
        this.draggingTarget.placement,
      );

      const sourceList = this.draggingTarget.isCustomImage
        ? (this.currentConfig.engraving?.customImages || [])
        : (this.currentConfig.engraving?.items || []);
      const orig = sourceList.find((x) => x.id === this.draggingTarget.id);
      if (!orig) return;

      const candidate = {
        ...orig,
        transform: { ...(orig.transform || {}), theta, vOffset },
      };
      const isValid = isOuterEngravingPositionValid(candidate, this.currentConfig, this.draggingTarget.isCustomImage);
      const mesh = this.engravingMeshes.get(this.draggingTarget.key);
      if (mesh) {
        const { geo } = buildEngravingDecalGeometry(candidate, this.currentConfig, this.draggingTarget.isCustomImage);
        mesh.geometry?.dispose();
        mesh.geometry = geo;
        if (mesh.material) {
          mesh.material.color.setHex(isValid ? 0xffffff : 0xfca5a5);
        }
      }
      this.syncEngravingHandles(this.currentConfig, candidate);

      if (isValid) {
        this.lastValidCoords = { theta, vOffset };
      }
      this.latestDragState = { theta, vOffset, isValid, didMove: true };
      this.callbacks.onDragBlockedChange?.(!isValid);
      return;
    }

    if (this.draggingTarget.kind === 'engravingHandle') {
      const sourceList = this.draggingTarget.isCustomImage
        ? (this.currentConfig.engraving?.customImages || [])
        : (this.currentConfig.engraving?.items || []);
      const orig = sourceList.find((x) => x.id === this.draggingTarget.id);
      if (!orig) return;

      const metrics = computeAutoFittedEngravingMetrics(orig, this.currentConfig, this.draggingTarget.isCustomImage);
      const isInner = metrics.face === 'INNER_BAND';
      const hitTheta = normalizeTheta(Math.atan2(hitPoint.z, hitPoint.x));
      const dTheta = Math.atan2(Math.sin(hitTheta - metrics.theta), Math.cos(hitTheta - metrics.theta));
      const dx = (isInner ? dTheta : -dTheta) * metrics.surfaceRadius;
      const centerSlice = evalContinuousSurfaceSlice(this.currentConfig, metrics.theta, metrics.clampedVOffset, metrics.face);
      const dy = hitPoint.y - centerSlice.y;

      let nextRot = Number(orig.transform?.rotationDeg) || 0;
      let nextScale = Number(orig.transform?.scale) || 1.0;

      if (this.draggingTarget.handleKind === 'rotate') {
        const cornerAngle = Math.atan2(metrics.effectiveHeightMm / 2, metrics.effectiveWidthMm / 2);
        let deg = ((Math.atan2(dy, dx) - cornerAngle) * 180) / Math.PI;
        while (deg > 180) deg -= 360;
        while (deg < -180) deg += 360;
        for (const snapDeg of [0, 90, -90, 180, -180]) {
          if (Math.abs(deg - snapDeg) <= 4) {
            deg = snapDeg;
            break;
          }
        }
        nextRot = Math.round(deg);
      } else {
        const dist = Math.hypot(dx, dy);
        const baseHalfDiag = Math.hypot(metrics.effectiveWidthMm / 2, metrics.effectiveHeightMm / 2) / Math.max(0.1, metrics.effectiveScale || nextScale);
        nextScale = Math.round(Math.max(0.4, Math.min(2.0, dist / Math.max(0.4, baseHalfDiag))) * 20) / 20;
      }

      const candidate = {
        ...orig,
        transform: {
          ...(orig.transform || {}),
          rotationDeg: nextRot,
          scale: nextScale,
        },
      };
      const isValid = isOuterEngravingPositionValid(candidate, this.currentConfig, this.draggingTarget.isCustomImage);
      const mesh = this.engravingMeshes.get(this.draggingTarget.key);
      if (mesh) {
        const { geo } = buildEngravingDecalGeometry(candidate, this.currentConfig, this.draggingTarget.isCustomImage);
        mesh.geometry?.dispose();
        mesh.geometry = geo;
        if (mesh.material) {
          mesh.material.color.setHex(isValid ? 0xffffff : 0xfca5a5);
        }
      }
      this.syncEngravingHandles(this.currentConfig, candidate);

      if (isValid) {
        this.lastValidCoords = { rotationDeg: nextRot, scale: nextScale };
      }
      this.latestDragState = { rotationDeg: nextRot, scale: nextScale, isValid, didMove: true };
      this.callbacks.onDragBlockedChange?.(!isValid);
    }
  };

  handlePointerUp = () => {
    if (!this.draggingTarget) return;
    if (this.dragRafId !== null) {
      cancelAnimationFrame(this.dragRafId);
      this.dragRafId = null;
    }

    const target = this.draggingTarget;
    const finalState = this.latestDragState;
    const fallback = this.lastValidCoords;

    this.draggingTarget = null;
    this.lastValidCoords = null;
    this.latestDragState = null;
    this.controls.enabled = true;
    this.renderer.domElement.style.cursor = 'grab';
    this.clearGroupChildren(this.alignGuideGroup);
    this.clearGroupChildren(this.exclusionRingGroup);
    this.clearGroupChildren(this.engravingHandlesGroup);
    this.callbacks.onDragBlockedChange?.(false);

    if (finalState?.isValid && finalState.didMove) {
      if (target.kind === 'gem') {
        this.callbacks.onGemstoneMove?.(target.id, finalState.theta, finalState.vOffset);
      } else if (target.kind === 'engraving') {
        this.callbacks.onEngravingMove?.(target.id, target.isCustomImage, finalState.theta, finalState.vOffset);
      } else if (target.kind === 'engravingHandle') {
        const patch = target.handleKind === 'rotate'
          ? { rotationDeg: finalState.rotationDeg }
          : { scale: finalState.scale };
        this.callbacks.onEngravingTransform?.(target.id, target.isCustomImage, patch);
      }
    } else if (fallback && finalState?.didMove) {
      this.syncGemstones(this.currentConfig);
      this.syncEngravings(this.currentConfig);
    }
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
    const prevAlignVisible = this.alignGuideGroup.visible;
    const prevExclVisible = this.exclusionRingGroup.visible;
    const prevHandlesVisible = this.engravingHandlesGroup.visible;
    this.sectorDividerGroup.visible = false;
    this.alignGuideGroup.visible = false;
    this.exclusionRingGroup.visible = false;
    this.engravingHandlesGroup.visible = false;
    this.renderer.render(this.scene, this.camera);
    this.sectorDividerGroup.visible = prevDividerVisible;
    this.alignGuideGroup.visible = prevAlignVisible;
    this.exclusionRingGroup.visible = prevExclVisible;
    this.engravingHandlesGroup.visible = prevHandlesVisible;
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
    for (const handle of this.engravingHandlesGroup.children) {
      handle.quaternion.copy(this.camera.quaternion);
    }
    this.renderer.render(this.scene, this.camera);
  };

  dispose() {
    this.isDisposed = true;
    if (this.dragRafId !== null) {
      cancelAnimationFrame(this.dragRafId);
      this.dragRafId = null;
    }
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
    this.clearGroupChildren(this.alignGuideGroup);
    this.clearGroupChildren(this.exclusionRingGroup);
    this.clearGroupChildren(this.engravingHandlesGroup);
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
