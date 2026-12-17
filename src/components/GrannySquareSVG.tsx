import React from 'react';
import { GrannyMotifStyle, GrannyRenderMode } from '../types/studio';
import { decomposeColor, rgbToHex } from '../utils/colorEngine';

function shadeHex(hex: string, factor: number): string {
  const { r, g, b } = decomposeColor(hex);
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return rgbToHex(clamp(r * factor), clamp(g * factor), clamp(b * factor));
}

interface GrannySquareSVGProps {
  roundColors: string[];
  motifStyle: GrannyMotifStyle;
  renderMode: GrannyRenderMode;
  x?: number;
  y?: number;
  size: number;
  joinColor?: string;
  showJoinBorder?: boolean;
  onRoundClick?: (roundIndex: number) => void;
}

/**
 * Renders a single crocheted Granny Square inside an SVG <g> group.
 * Supports:
 * - 'realistic': Tactile 3-dc crochet clusters with yarn ply highlights, shadows, and open eyelet spaces (like Photo 2!)
 * - 'geometric': Clean flat color rings
 * - 'symbols': Crochet cluster schematic diagram
 */
export const GrannySquareSVG: React.FC<GrannySquareSVGProps> = ({
  roundColors,
  motifStyle,
  renderMode,
  x = 0,
  y = 0,
  size,
  joinColor = '#FFFFFF',
  showJoinBorder = false,
  onRoundClick,
}) => {
  const n = Math.max(1, roundColors.length);
  const pad = showJoinBorder ? size * 0.045 : size * 0.015;
  const innerSize = size - pad * 2;
  const cx = size / 2;
  const cy = size / 2;
  const step = innerSize / (n * 2);

  // Render outer-to-inner for geometric/solid, or inner-to-outer clusters for realistic
  const renderGeometric = () => {
    const els: React.ReactNode[] = [];
    for (let r = n - 1; r >= 0; r--) {
      const color = roundColors[r] || '#FFFFFF';
      const half = (r + 1) * step;
      const isCircle =
        (motifStyle === 'sunburst' && r < Math.ceil(n * 0.6)) ||
        (motifStyle === 'flower' && r <= 1);
      const rx = isCircle ? half : Math.min(half * 0.28, size * 0.08);
      els.push(
        <rect
          key={`geo_${r}`}
          x={cx - half}
          y={cy - half}
          width={half * 2}
          height={half * 2}
          rx={rx}
          fill={color}
          stroke={shadeHex(color, 0.82)}
          strokeWidth={Math.max(0.6, size * 0.008)}
          onClick={onRoundClick ? () => onRoundClick(r) : undefined}
          className={onRoundClick ? 'cursor-pointer hover:opacity-90' : undefined}
        />
      );
    }
    return els;
  };

  const renderRealistic = () => {
    const els: React.ReactNode[] = [];

    // Subtle dark backing underneath clusters so crochet eyelet gaps show depth (matching motif shape!)
    if (motifStyle === 'hexagon') {
      const hexR = (n - 0.35) * step + step * 0.45;
      const bPts: string[] = [];
      for (let k = 0; k < 6; k++) {
        const ang = ((k * 60 - 30) * Math.PI) / 180;
        bPts.push(`${(cx + Math.cos(ang) * hexR).toFixed(1)},${(cy + Math.sin(ang) * hexR).toFixed(1)}`);
      }
      els.push(
        <polygon key="backing_hex" points={bPts.join(' ')} fill="#3F3F46" opacity={0.18} />
      );
    } else {
      els.push(
        <rect
          key="backing"
          x={pad}
          y={pad}
          width={innerSize}
          height={innerSize}
          rx={size * 0.09}
          fill="#3F3F46"
          opacity={0.28}
        />
      );
    }

    // Draw each round from center (r=0) to outer (r=n-1)
    for (let r = 0; r < n; r++) {
      const color = roundColors[r] || '#FFFFFF';
      const dark = shadeHex(color, 0.72);
      const light = shadeHex(color, 1.15);
      const ringThickness = step * 0.94;
      const midHalf = (r + 0.52) * step;
      const outerHalf = (r + 1) * step;

      if (motifStyle === 'hexagon') {
        const radius = (r + 0.65) * step;
        const pts: string[] = [];
        for (let k = 0; k < 6; k++) {
          const ang = ((k * 60 - 30) * Math.PI) / 180;
          pts.push(`${(cx + Math.cos(ang) * radius).toFixed(1)},${(cy + Math.sin(ang) * radius).toFixed(1)}`);
        }
        els.push(
          <g
            key={`hex_${r}`}
            onClick={onRoundClick ? () => onRoundClick(r) : undefined}
            className={onRoundClick ? 'cursor-pointer' : undefined}
          >
            <polygon
              points={pts.join(' ')}
              fill={r === 0 ? color : 'none'}
              stroke={color}
              strokeWidth={step * 0.92}
              strokeLinejoin="round"
            />
            <polygon
              points={pts.join(' ')}
              fill="none"
              stroke={dark}
              strokeWidth={Math.max(0.6, size * 0.008)}
              strokeDasharray={`${size * 0.025} ${size * 0.02}`}
              opacity={0.55}
            />
          </g>
        );
        continue;
      }

      if (motifStyle === 'solid') {
        // Solid knitted/crocheted square band with yarn ridge texture
        const strokeW = step * 0.96;
        const inset = (r + 0.5) * step;
        els.push(
          <g
            key={`solid_${r}`}
            onClick={onRoundClick ? () => onRoundClick(r) : undefined}
            className={onRoundClick ? 'cursor-pointer' : undefined}
          >
            <rect
              x={cx - inset}
              y={cy - inset}
              width={inset * 2}
              height={inset * 2}
              rx={size * 0.05}
              fill={r === 0 ? color : 'none'}
              stroke={color}
              strokeWidth={strokeW}
            />
            <rect
              x={cx - inset}
              y={cy - inset}
              width={inset * 2}
              height={inset * 2}
              rx={size * 0.05}
              fill="none"
              stroke={dark}
              strokeWidth={Math.max(0.7, size * 0.009)}
              strokeDasharray={`${size * 0.03} ${size * 0.025}`}
              opacity={0.55}
            />
          </g>
        );
        continue;
      }

      if (r === 0) {
        // Center Magic Ring + 4 Granny Clusters (or Flower Petals)
        const petals = motifStyle === 'flower' ? 8 : 4;
        const clusterNodes: React.ReactNode[] = [];
        for (let p = 0; p < petals; p++) {
          const angle = (p * 360) / petals + (motifStyle === 'flower' ? 0 : 45);
          const rad = (angle * Math.PI) / 180;
          const px = cx + Math.cos(rad) * (step * 0.56);
          const py = cy + Math.sin(rad) * (step * 0.56);
          clusterNodes.push(
            <g key={`c0_${p}`} transform={`translate(${px}, ${py}) rotate(${angle + 90})`}>
              <ellipse
                cx={-step * 0.2}
                cy={0}
                rx={step * 0.22}
                ry={step * 0.44}
                fill={color}
                stroke={dark}
                strokeWidth={Math.max(0.5, size * 0.008)}
              />
              <ellipse
                cx={0}
                cy={-step * 0.04}
                rx={step * 0.22}
                ry={step * 0.46}
                fill={color}
                stroke={dark}
                strokeWidth={Math.max(0.5, size * 0.008)}
              />
              <ellipse
                cx={step * 0.2}
                cy={0}
                rx={step * 0.22}
                ry={step * 0.44}
                fill={color}
                stroke={dark}
                strokeWidth={Math.max(0.5, size * 0.008)}
              />
            </g>
          );
        }

        els.push(
          <g
            key="r0"
            onClick={onRoundClick ? () => onRoundClick(0) : undefined}
            className={onRoundClick ? 'cursor-pointer' : undefined}
          >
            <circle cx={cx} cy={cy} r={step * 0.92} fill={color} opacity={0.35} />
            {clusterNodes}
            <circle cx={cx} cy={cy} r={step * 0.22} fill={dark} opacity={0.45} />
          </g>
        );
        continue;
      }

      // Sunburst circular inner rounds
      if (motifStyle === 'sunburst' && r < Math.ceil(n * 0.55)) {
        const count = (r + 1) * 8;
        const puffs: React.ReactNode[] = [];
        const radius = (r + 0.5) * step;
        for (let i = 0; i < count; i++) {
          const deg = (i * 360) / count;
          const rad = (deg * Math.PI) / 180;
          const px = cx + Math.cos(rad) * radius;
          const py = cy + Math.sin(rad) * radius;
          puffs.push(
            <ellipse
              key={`sb_${r}_${i}`}
              cx={px}
              cy={py}
              rx={step * 0.34}
              ry={step * 0.48}
              transform={`rotate(${deg + 90}, ${px}, ${py})`}
              fill={color}
              stroke={dark}
              strokeWidth={Math.max(0.5, size * 0.007)}
            />
          );
        }
        els.push(
          <g
            key={`round_${r}`}
            onClick={onRoundClick ? () => onRoundClick(r) : undefined}
            className={onRoundClick ? 'cursor-pointer' : undefined}
          >
            <circle
              cx={cx}
              cy={cy}
              r={radius}
              fill="none"
              stroke={color}
              strokeWidth={ringThickness * 0.72}
              opacity={0.75}
            />
            {puffs}
          </g>
        );
        continue;
      }

      // Classic Granny Square Round: 4 sides with fanned 3-DC crochet shells + open eyelet spaces (like Photo 2!)
      const clustersPerSide = r + 1;
      const sideEls: React.ReactNode[] = [];
      const shellSlot = (midHalf * 2) / clustersPerSide;
      const stitchW = Math.min(step * 0.36, shellSlot * 0.25);
      const stitchH = ringThickness * 0.9;

      // Subtle connecting chain top-edge around the round
      sideEls.push(
        <rect
          key={`chain_${r}`}
          x={cx - outerHalf + step * 0.14}
          y={cy - outerHalf + step * 0.14}
          width={(outerHalf - step * 0.14) * 2}
          height={(outerHalf - step * 0.14) * 2}
          rx={size * 0.06}
          fill="none"
          stroke={color}
          strokeWidth={Math.max(1.2, step * 0.22)}
          opacity={0.9}
        />
      );
      sideEls.push(
        <rect
          key={`chain_sh_${r}`}
          x={cx - outerHalf + step * 0.14}
          y={cy - outerHalf + step * 0.14}
          width={(outerHalf - step * 0.14) * 2}
          height={(outerHalf - step * 0.14) * 2}
          rx={size * 0.06}
          fill="none"
          stroke={dark}
          strokeWidth={Math.max(0.5, size * 0.006)}
          strokeDasharray={`${stitchW * 0.9} ${stitchW * 0.7}`}
          opacity={0.5}
        />
      );

      // Fanned 3-DC shell (left stitch tilted -11°, center 0°, right +11° anchored at base eyelet!)
      const renderCluster = (key: string, px: number, py: number, rotDeg: number) => (
        <g key={key} transform={`translate(${px}, ${py}) rotate(${rotDeg})`}>
          {[
            { dx: -stitchW * 0.95, tilt: -11 },
            { dx: 0, tilt: 0 },
            { dx: stitchW * 0.95, tilt: 11 },
          ].map(({ dx, tilt }, si) => (
            <g key={si} transform={`translate(${dx}, 0) rotate(${tilt}, 0, ${stitchH * 0.4})`}>
              <rect
                x={-stitchW * 0.48}
                y={-stitchH * 0.48}
                width={stitchW * 0.96}
                height={stitchH * 0.96}
                rx={stitchW * 0.46}
                fill={color}
                stroke={dark}
                strokeWidth={Math.max(0.45, size * 0.006)}
              />
              {/* Two subtle cotton yarn ply cross-lines */}
              <line
                x1={-stitchW * 0.22}
                y1={-stitchH * 0.22}
                x2={stitchW * 0.22}
                y2={-stitchH * 0.04}
                stroke={light}
                strokeWidth={Math.max(0.4, size * 0.005)}
                opacity={0.55}
                strokeLinecap="round"
              />
              <line
                x1={-stitchW * 0.22}
                y1={stitchH * 0.08}
                x2={stitchW * 0.22}
                y2={stitchH * 0.26}
                stroke={dark}
                strokeWidth={Math.max(0.35, size * 0.004)}
                opacity={0.35}
                strokeLinecap="round"
              />
            </g>
          ))}
        </g>
      );

      // Place clusters along all 4 sides leaving clear granny eyelet spacing between shells
      const usableSpan = midHalf * 1.78;
      for (let i = 0; i < clustersPerSide; i++) {
        const t = clustersPerSide === 1 ? 0.5 : i / (clustersPerSide - 1);
        const pos = -usableSpan / 2 + t * usableSpan;
        sideEls.push(renderCluster(`t_${r}_${i}`, cx + pos, cy - midHalf, 0));
        sideEls.push(renderCluster(`b_${r}_${i}`, cx + pos, cy + midHalf, 180));
        sideEls.push(renderCluster(`l_${r}_${i}`, cx - midHalf, cy + pos, -90));
        sideEls.push(renderCluster(`r_${r}_${i}`, cx + midHalf, cy + pos, 90));
      }

      // Corner chain-2 arc caps with open eyelet center
      const cornerOffsets = [
        [-midHalf * 0.96, -midHalf * 0.96, -45],
        [midHalf * 0.96, -midHalf * 0.96, 45],
        [midHalf * 0.96, midHalf * 0.96, 135],
        [-midHalf * 0.96, midHalf * 0.96, -135],
      ];
      cornerOffsets.forEach(([ox, oy, rot], ci) => {
        sideEls.push(
          <g key={`cn_${r}_${ci}`} transform={`translate(${cx + ox}, ${cy + oy}) rotate(${rot})`}>
            <path
              d={`M ${-stitchW * 1.1} ${stitchH * 0.25} Q 0 ${-stitchH * 0.65} ${stitchW * 1.1} ${stitchH * 0.25}`}
              fill="none"
              stroke={color}
              strokeWidth={Math.max(1.4, stitchW * 0.85)}
              strokeLinecap="round"
            />
            <path
              d={`M ${-stitchW * 1.0} ${stitchH * 0.22} Q 0 ${-stitchH * 0.58} ${stitchW * 1.0} ${stitchH * 0.22}`}
              fill="none"
              stroke={dark}
              strokeWidth={Math.max(0.45, size * 0.005)}
              opacity={0.45}
              strokeLinecap="round"
            />
          </g>
        );
      });

      els.push(
        <g
          key={`round_${r}`}
          onClick={onRoundClick ? () => onRoundClick(r) : undefined}
          className={onRoundClick ? 'cursor-pointer' : undefined}
        >
          {sideEls}
        </g>
      );
    }

    return els;
  };

  const renderSymbols = () => {
    const els: React.ReactNode[] = [];
    els.push(
      <rect
        key="sym_bg"
        x={pad}
        y={pad}
        width={innerSize}
        height={innerSize}
        rx={size * 0.04}
        fill="#FFFFFF"
        stroke="#CBD5E1"
        strokeWidth={1}
      />
    );

    for (let r = 0; r < n; r++) {
      const color = roundColors[r] || '#1E293B';
      const strokeColor = color === '#FFFFFF' ? '#475569' : color;
      const half = (r + 0.55) * step;
      const count = (r + 1) * 4;

      els.push(
        <rect
          key={`sym_r_${r}`}
          x={cx - half}
          y={cy - half}
          width={half * 2}
          height={half * 2}
          rx={size * 0.03}
          fill="none"
          stroke={strokeColor}
          strokeWidth={Math.max(1, size * 0.012)}
          strokeDasharray="3 3"
          opacity={0.45}
          onClick={onRoundClick ? () => onRoundClick(r) : undefined}
          className={onRoundClick ? 'cursor-pointer' : undefined}
        />
      );

      // Draw tiny DC 'T' symbols along sides
      const perSide = Math.max(1, count / 4);
      for (let i = 0; i < perSide; i++) {
        const t = (i + 0.5) / perSide;
        const pos = -half + t * (half * 2);
        const h = step * 0.65;
        [
          [cx + pos, cy - half, 0],
          [cx + pos, cy + half, 180],
          [cx - half, cy + pos, -90],
          [cx + half, cy + pos, 90],
        ].forEach(([px, py, rot], idx) => {
          els.push(
            <g
              key={`st_${r}_${i}_${idx}`}
              transform={`translate(${px}, ${py}) rotate(${rot})`}
              stroke={strokeColor}
              strokeWidth={Math.max(0.9, size * 0.011)}
              strokeLinecap="round"
            >
              <line x1={0} y1={-h * 0.45} x2={0} y2={h * 0.45} />
              <line x1={-h * 0.35} y1={-h * 0.45} x2={h * 0.35} y2={-h * 0.45} />
              <line x1={-h * 0.25} y1={0} x2={h * 0.25} y2={-h * 0.15} />
            </g>
          );
        });
      }
    }

    return els;
  };

  return (
    <g transform={`translate(${x}, ${y})`}>
      {showJoinBorder && (
        <rect
          x={0}
          y={0}
          width={size}
          height={size}
          rx={size * 0.06}
          fill={joinColor}
          stroke={shadeHex(joinColor, 0.85)}
          strokeWidth={1}
        />
      )}
      {renderMode === 'realistic' && renderRealistic()}
      {renderMode === 'geometric' && renderGeometric()}
      {renderMode === 'symbols' && renderSymbols()}
    </g>
  );
};
