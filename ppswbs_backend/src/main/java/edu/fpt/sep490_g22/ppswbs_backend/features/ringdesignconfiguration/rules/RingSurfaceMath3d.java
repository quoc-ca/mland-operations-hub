package edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.rules;

import edu.fpt.sep490_g22.ppswbs_backend.features.ringdesignconfiguration.dto.*;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;

/**
 * Pure deterministic 3D ring surface geometry, auto-fitted engraving box math,
 * and >= 5.0 mm Euclidean clearance checks matching frontend engine3d.
 */
public final class RingSurfaceMath3d {

    public static final double BLEND_HALF = 0.18;
    public static final double MIN_SPACING_MM = 5.0;
    public static final double SPACING_EPS = 1e-4;
    public static final double MAX_V_ENGRAVING = 0.40;
    public static final double SAFE_HEIGHT_RATIO = 0.78;
    public static final double MAX_V_GEMSTONE = 0.34;

    public static final List<String> SUPPORTED_PROFILES = List.of(
            "flat", "domed", "comfort", "beveled", "knife-edge", "concave"
    );
    public static final List<String> SUPPORTED_TEXTURES = List.of(
            "polished", "matte", "brushed", "hammered", "ball-peen", "knurled", "ribbed"
    );
    public static final Set<String> ROUGH_TEXTURES = Set.of(
            "hammered", "ball-peen", "knurled", "ribbed"
    );

    private RingSurfaceMath3d() {
    }

    public record Vec3(double x, double y, double z) {
        public double distanceTo(Vec3 other) {
            double dx = x - other.x;
            double dy = y - other.y;
            double dz = z - other.z;
            return Math.sqrt(dx * dx + dy * dy + dz * dz);
        }
    }

    public record OuterSample(double r, double y, double heightAtTheta) {
    }

    public record AutoFittedBox(
            double widthMm,
            double heightMm,
            double clampedVOffset,
            double effectiveScale,
            boolean autoResized
    ) {
    }

    public static double smoothstep(double x) {
        double t = Math.max(0.0, Math.min(1.0, x));
        return t * t * (3.0 - 2.0 * t);
    }

    public static double normalizeTheta(double theta) {
        double twoPi = Math.PI * 2.0;
        double mod = theta % twoPi;
        return mod < 0 ? mod + twoPi : mod;
    }

    public static double parsePerimeterMm(String ringSize) {
        int sizeNum = 8;
        if (ringSize != null && !ringSize.isBlank()) {
            sizeNum = Integer.parseInt(ringSize.trim());
        }
        return sizeNum + 40.0;
    }

    public static double innerRadiusMm(String ringSize) {
        return parsePerimeterMm(ringSize) / (Math.PI * 2.0);
    }

    public static double evaluateOuterU(String profileShape, double v) {
        double clampedV = Math.max(-0.5, Math.min(0.5, v));
        double absV = Math.abs(clampedV);
        String shape = profileShape != null ? profileShape.trim().toLowerCase() : "domed";
        return switch (shape) {
            case "flat" -> {
                if (absV > 0.42) {
                    double edgeT = (absV - 0.42) / 0.08;
                    yield 1.0 - 0.08 * edgeT * edgeT;
                }
                yield 1.0;
            }
            case "comfort" -> 0.42 + 0.58 * Math.cos(clampedV * Math.PI);
            case "beveled" -> {
                if (absV > 0.25) {
                    double bevelT = (absV - 0.25) / 0.25;
                    yield 1.0 + (0.58 - 1.0) * bevelT;
                }
                yield 1.0;
            }
            case "knife-edge" -> {
                double eps = 0.0016;
                double apexDist = Math.sqrt(absV * absV + eps);
                double maxDist = Math.sqrt(0.25 + eps);
                double peakFactor = 1.0 - (apexDist - Math.sqrt(eps)) / (maxDist - Math.sqrt(eps));
                yield 0.26 + 0.74 * Math.max(0.0, Math.min(1.0, peakFactor));
            }
            case "concave" -> {
                double s = 2.0 * clampedV;
                yield 0.58 + 0.42 * s * s;
            }
            default -> 0.30 + 0.70 * Math.cos(clampedV * Math.PI); // domed
        };
    }

    public static OuterSample evalContinuousOuterSlice(
            double innerRadius,
            List<RingSectorDto> sectors,
            double theta,
            double vOffset
    ) {
        double normTheta = normalizeTheta(theta);
        double clampedV = Math.max(-MAX_V_ENGRAVING, Math.min(MAX_V_ENGRAVING, vOffset));
        int n = sectors.size();

        if (n == 1) {
            RingSectorDto s = sectors.get(0);
            double u = evaluateOuterU(s.getProfileShape(), clampedV);
            return new OuterSample(
                    innerRadius + u * s.getThicknessMm().doubleValue(),
                    clampedV * s.getBandWidthMm().doubleValue(),
                    s.getBandWidthMm().doubleValue()
            );
        }

        double sectorSpan = (Math.PI * 2.0) / n;
        double rawSector = normTheta / sectorSpan;
        int sectorIdx = Math.min(n - 1, (int) Math.floor(rawSector));
        double localT = rawSector - sectorIdx;

        if (localT < BLEND_HALF) {
            int prevIdx = (sectorIdx - 1 + n) % n;
            double w = smoothstep((localT + BLEND_HALF) / (2.0 * BLEND_HALF));
            OuterSample a = evalSingleSector(innerRadius, sectors.get(prevIdx), clampedV);
            OuterSample b = evalSingleSector(innerRadius, sectors.get(sectorIdx), clampedV);
            return lerpSample(a, b, w);
        }
        if (localT > 1.0 - BLEND_HALF) {
            int nextIdx = (sectorIdx + 1) % n;
            double w = smoothstep((localT - (1.0 - BLEND_HALF)) / (2.0 * BLEND_HALF));
            OuterSample a = evalSingleSector(innerRadius, sectors.get(sectorIdx), clampedV);
            OuterSample b = evalSingleSector(innerRadius, sectors.get(nextIdx), clampedV);
            return lerpSample(a, b, w);
        }
        return evalSingleSector(innerRadius, sectors.get(sectorIdx), clampedV);
    }

    private static OuterSample evalSingleSector(double innerRadius, RingSectorDto sector, double v) {
        double u = evaluateOuterU(sector.getProfileShape(), v);
        double thickness = sector.getThicknessMm().doubleValue();
        double width = sector.getBandWidthMm().doubleValue();
        return new OuterSample(innerRadius + u * thickness, v * width, width);
    }

    private static OuterSample lerpSample(OuterSample a, OuterSample b, double w) {
        return new OuterSample(
                a.r() * (1.0 - w) + b.r() * w,
                a.y() * (1.0 - w) + b.y() * w,
                a.heightAtTheta() * (1.0 - w) + b.heightAtTheta() * w
        );
    }

    public static Vec3 evaluateOuterSurfacePoint(
            double innerRadius,
            List<RingSectorDto> sectors,
            double theta,
            double vOffset
    ) {
        double normTheta = normalizeTheta(theta);
        double clampedV = Math.max(-MAX_V_GEMSTONE, Math.min(MAX_V_GEMSTONE, vOffset));
        OuterSample sample = evalContinuousOuterSlice(innerRadius, sectors, normTheta, clampedV);
        return new Vec3(
                sample.r() * Math.cos(normTheta),
                sample.y(),
                sample.r() * Math.sin(normTheta)
        );
    }

    public static Vec3 evaluateOuterEngravingPoint(
            double innerRadius,
            List<RingSectorDto> sectors,
            double theta,
            double vOffset
    ) {
        double normTheta = normalizeTheta(theta);
        double clampedV = Math.max(-MAX_V_ENGRAVING, Math.min(MAX_V_ENGRAVING, vOffset));
        OuterSample sample = evalContinuousOuterSlice(innerRadius, sectors, normTheta, clampedV);
        return new Vec3(
                sample.r() * Math.cos(normTheta),
                sample.y(),
                sample.r() * Math.sin(normTheta)
        );
    }

    public static AutoFittedBox computeAutoFittedEngravingBox(
            double baseWidthMm,
            double baseHeightMm,
            double bandWidthAtTheta,
            double rotationDeg,
            double requestedScale,
            double requestedVOffset
    ) {
        double s = Math.max(0.4, Math.min(2.0, requestedScale));
        double alpha = Math.toRadians(rotationDeg);
        double ws = baseWidthMm * s;
        double hs = baseHeightMm * s;
        double hProj = ws * Math.abs(Math.sin(alpha)) + hs * Math.abs(Math.cos(alpha));
        double hSafe = SAFE_HEIGHT_RATIO * bandWidthAtTheta;

        boolean autoResized = false;
        double effectiveScale = s;
        double wEff = ws;
        double hEff = hs;
        double hProjEff = hProj;
        if (hProj > hSafe && hProj > 1e-6) {
            double kFit = hSafe / hProj;
            effectiveScale = s * kFit;
            wEff = ws * kFit;
            hEff = hs * kFit;
            hProjEff = hSafe;
            autoResized = true;
        }

        double maxCenterV = Math.max(0.0, MAX_V_ENGRAVING - (hProjEff / (2.0 * bandWidthAtTheta)));
        double clampedV = Math.max(-maxCenterV, Math.min(maxCenterV, requestedVOffset));
        return new AutoFittedBox(wEff, hEff, clampedV, effectiveScale, autoResized);
    }

    public static double estimateTextWidthMm(String content, double baseHeightMm) {
        int len = content != null ? content.trim().length() : 1;
        double approx = Math.max(1, len) * baseHeightMm * 0.62;
        return Math.min(14.0, Math.max(2.2, approx));
    }

    /**
     * Checks minimum 3D Euclidean distance from a gemstone at (gemTheta, gemV) to a 3x3 sample grid
     * on an OUTER_BAND engraving patch after auto-resize fitting.
     */
    public static double minDistanceGemstoneToEngravingMm(
            double innerRadius,
            List<RingSectorDto> sectors,
            double gemTheta,
            double gemV,
            double baseWidthMm,
            double baseHeightMm,
            EngravingTransform3dDto transform
    ) {
        double engTheta = transform != null && transform.getTheta() != null ? transform.getTheta() : 0.0;
        double engV = transform != null && transform.getVOffset() != null ? transform.getVOffset() : 0.0;
        double rotDeg = transform != null && transform.getRotationDeg() != null ? transform.getRotationDeg() : 0.0;
        double reqScale = transform != null && transform.getScale() != null ? transform.getScale() : 1.0;

        OuterSample centerSlice = evalContinuousOuterSlice(innerRadius, sectors, engTheta, 0.0);
        double bandH = centerSlice.heightAtTheta();
        double arcRadius = Math.max(1.0, centerSlice.r());

        AutoFittedBox box = computeAutoFittedEngravingBox(
                baseWidthMm, baseHeightMm, bandH, rotDeg, reqScale, engV);

        Vec3 gemPos = evaluateOuterSurfacePoint(innerRadius, sectors, gemTheta, gemV);
        double alpha = Math.toRadians(rotDeg);
        double cosA = Math.cos(alpha);
        double sinA = Math.sin(alpha);

        double minDist = Double.POSITIVE_INFINITY;
        double[] grid = {-0.5, 0.0, 0.5};
        for (double gx : grid) {
            for (double gy : grid) {
                double lx = gx * box.widthMm();
                double ly = gy * box.heightMm();
                // Rotated surface tangent (arc mm) and vertical Y offset (mm)
                double rx = lx * cosA - ly * sinA;
                double ry = lx * sinA + ly * cosA;
                double sampleTheta = engTheta + (rx / arcRadius);
                double sampleV = Math.max(-MAX_V_ENGRAVING, Math.min(MAX_V_ENGRAVING,
                        box.clampedVOffset() + (ry / bandH)));
                Vec3 samplePos = evaluateOuterEngravingPoint(innerRadius, sectors, sampleTheta, sampleV);
                double dist = gemPos.distanceTo(samplePos);
                if (dist < minDist) {
                    minDist = dist;
                }
            }
        }
        return minDist;
    }

    public static List<String> validateClearance3d(SaveDesignVersionRequest req) {
        List<String> errors = new ArrayList<>();
        List<RingSectorDto> sectors = req.getSectors();
        List<Gemstone3dPlacementDto> gems = req.getGemstones3d() != null ? req.getGemstones3d() : List.of();
        double innerRadius = innerRadiusMm(req.getRingSize());

        // 1. Gemstone <-> Gemstone >= 5.0mm
        List<Vec3> gemPositions = new ArrayList<>(gems.size());
        for (Gemstone3dPlacementDto g : gems) {
            double theta = g.getTheta() != null ? g.getTheta() : 0.0;
            double vOff = g.getVOffset() != null ? g.getVOffset() : 0.0;
            gemPositions.add(evaluateOuterSurfacePoint(innerRadius, sectors, theta, vOff));
        }
        for (int i = 0; i < gemPositions.size(); i++) {
            for (int j = i + 1; j < gemPositions.size(); j++) {
                double dist = gemPositions.get(i).distanceTo(gemPositions.get(j));
                if (dist < MIN_SPACING_MM - SPACING_EPS) {
                    errors.add(String.format(
                            "GEMSTONE_SPACING_TOO_CLOSE: Khoảng cách giữa hai viên đá (%s và %s) là %.2f mm, nhỏ hơn tối thiểu 5.0 mm.",
                            gems.get(i).getId(), gems.get(j).getId(), dist));
                }
            }
        }

        // 2. Outer Engraving <-> Gemstone >= 5.0mm
        if (req.getEngraving() != null && !gems.isEmpty()) {
            if (Boolean.TRUE.equals(req.getEngraving().getEnabled()) && req.getEngraving().getItems() != null) {
                for (EngravingItemDto item : req.getEngraving().getItems()) {
                    if ("OUTER_BAND".equalsIgnoreCase(item.getPlacement())) {
                        double w0 = estimateTextWidthMm(item.getContent(), 1.8);
                        for (Gemstone3dPlacementDto g : gems) {
                            double dist = minDistanceGemstoneToEngravingMm(
                                    innerRadius, sectors,
                                    g.getTheta() != null ? g.getTheta() : 0.0,
                                    g.getVOffset() != null ? g.getVOffset() : 0.0,
                                    w0, 1.8, item.getTransform());
                            if (dist < MIN_SPACING_MM - SPACING_EPS) {
                                errors.add(String.format(
                                        "ENGRAVING_GEMSTONE_CONFLICT_3D: Khắc mặt ngoài \"%s\" cách đá %s %.2f mm (< 5.0 mm tối thiểu).",
                                        item.getContent(), g.getId(), dist));
                            }
                        }
                    }
                }
            }
            if (req.getEngraving().getCustomImages() != null) {
                for (CustomEngravingImageDto img : req.getEngraving().getCustomImages()) {
                    if ("OUTER_BAND".equalsIgnoreCase(img.getPlacement())) {
                        for (Gemstone3dPlacementDto g : gems) {
                            double dist = minDistanceGemstoneToEngravingMm(
                                    innerRadius, sectors,
                                    g.getTheta() != null ? g.getTheta() : 0.0,
                                    g.getVOffset() != null ? g.getVOffset() : 0.0,
                                    2.6, 2.6, img.getTransform());
                            if (dist < MIN_SPACING_MM - SPACING_EPS) {
                                errors.add(String.format(
                                        "ENGRAVING_GEMSTONE_CONFLICT_3D: Ảnh khắc mặt ngoài cách đá %s %.2f mm (< 5.0 mm tối thiểu).",
                                        g.getId(), dist));
                            }
                        }
                    }
                }
            }
        }
        return errors;
    }
}
