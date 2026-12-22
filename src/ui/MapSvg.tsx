import { memo, useId, useRef } from 'react';
import type { MapView, ReceiptData } from '../game/gameTypes';
import { ROADS } from '../game/worldData';

const VB = '-108 -96 220 194';

function roadPath(points: { x: number; z: number }[]): string {
  return points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.z.toFixed(1)}`).join(' ');
}

export const MapSvg = memo(function MapSvg({ map, compact = false, onMapClick, showSearchLabel = true }: {
  map: MapView;
  compact?: boolean;
  onMapClick?: (x: number, z: number) => void;
  showSearchLabel?: boolean;
}) {
  const ref = useRef<SVGSVGElement>(null);
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const roads = map.roads.filter((r) => r.kind === 'main' || map.discoveredRoads.includes(r.id));
  const discovered = new Set(map.discoveredRoads);
  const landmarks = map.landmarks.filter((l) => map.discoveredLandmarks.includes(l.id));
  const handleClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!onMapClick || !ref.current) return;
    const svg = ref.current;
    const ctm = svg.getScreenCTM();
    if (!ctm) return;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX; pt.y = e.clientY;
    const p = pt.matrixTransform(ctm.inverse());
    onMapClick(p.x, p.y);
  };
  const iconR = compact ? 4.9 : 3.25;
  const fontLabel = compact ? 0 : 5.5;
  const box = compact ? [Math.min(-6,Math.max(-108,map.player.x-58)), Math.min(-12,Math.max(-96,map.player.z-51)),116,102].join(' ') : VB;
  return (
    <svg ref={ref} viewBox={box} className={`map-svg ${compact ? 'map-svg-compact' : 'map-svg-full'} ${onMapClick ? 'cursor-crosshair' : ''}`} onClick={handleClick} role="img" aria-label={compact?"Nearby streets and your direction of travel":"Neighbourhood map showing public landmarks you have discovered"}>
      <defs>
        <pattern id={`grid${uid}`} width="8" height="8" patternUnits="userSpaceOnUse">
          <path d="M 8 0 L 0 0 0 8" fill="none" stroke="#cdbb9f" strokeWidth="0.28" opacity="0.55" />
        </pattern>
        <pattern id={`hatch${uid}`} width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <line x1="0" y1="0" x2="0" y2="4" stroke="#bf5334" strokeWidth="0.9" opacity="0.5" />
        </pattern>
      </defs>
      <rect x="-108" y="-96" width="220" height="194" fill="#f2e6d1" />
      <rect x="-108" y="-96" width="220" height="194" fill={`url(#grid${uid})`} />
      {/* central park */}
      <ellipse cx="0" cy="0" rx="15.2" ry="14.4" fill="#d5dcba" stroke="#a9b78c" strokeWidth="0.5" />
      <ellipse cx="0" cy="0" rx="10.9" ry="10.3" fill="none" stroke="#e4d5b8" strokeWidth="1.3" opacity="0.9" />
      {/* roads: wider outer ink line plus lighter body for main roads */}
      {roads.map((r) => (
        <g key={r.id}>
          <path d={roadPath(r.points)} fill="none" stroke="#3e2d22" strokeWidth={r.kind === 'main' ? r.width * 1.04 + 0.55 : r.width + 0.5} strokeLinecap="round" strokeLinejoin="round" />
          <path d={roadPath(r.points)} fill="none" stroke={r.kind === 'main' ? '#8d7a64' : '#a28d73'} strokeWidth={r.kind === 'main' ? r.width * 0.86 : r.width * 0.8} strokeLinecap="round" strokeLinejoin="round" />
          {r.kind === 'main' && <path d={roadPath(r.points)} fill="none" stroke="#d9c8ad" strokeWidth="0.35" strokeDasharray="2.2 2.8" strokeLinecap="round" opacity="0.8" />}
        </g>
      ))}
      {/* ring label */}
      {!compact && <text x="-25" y="-27" fontSize="4.6" fill="#4b5c45" fontFamily="Caveat, cursive" fontWeight="700" transform="rotate(-18 -25 -27)">Shanti Chowk Baug</text>}
      {/* service lanes discovered */}
      {roads.filter((r) => r.kind === 'lane').length > 0 && (
        <g opacity="0.9">
          {roads.filter((r) => r.kind === 'lane').map((r) => (
            <path key={`d${r.id}`} d={roadPath(r.points)} fill="none" stroke="#f2d8a8" strokeWidth="0.55" strokeDasharray="1.6 2.2" opacity="0.9" />
          ))}
        </g>
      )}
      {/* general search area (never the exact house) */}
      {map.search && (
        <g>
          <circle cx={map.search.x} cy={map.search.z} r={map.search.r} fill={`url(#hatch${uid})`} stroke="#bd4f30" strokeWidth="1.05" strokeDasharray="4 2.6" opacity="0.9" />
          {!compact && showSearchLabel && (
            <text x={map.search.x} y={map.search.z - map.search.r - 2.2} textAnchor="middle" fontSize="5.2" fontFamily="Caveat, cursive" fontWeight="700" fill="#a33e27">
              General search area
            </text>
          )}
        </g>
      )}
      {/* personal markers */}
      {!compact && map.markers.map((mk) => (
        <g key={mk.id} transform={`translate(${mk.x} ${mk.z})`}>
          <line x1="0" y1="3.6" x2="0" y2="-4.5" stroke="#8a3d22" strokeWidth="0.8" />
          <path d="M0 -4.6 L6 -2.5 L0 -0.4 Z" fill="#f0a23c" stroke="#8a3d22" strokeWidth="0.45" />
        </g>
      ))}
      {/* discovered landmarks */}
      {landmarks.map((l) => {
        const known = map.discoveredLandmarks.includes(l.id);
        if (!known) return null;
        const main = l.type === 'shop' || l.type === 'hub';
        return (
          <g key={l.id} transform={`translate(${l.position.x} ${l.position.z})`}>
            <circle r={iconR} fill={main ? '#f7e7c9' : '#e6d2ae'} stroke="#3e2d22" strokeWidth={compact ? 0.75 : 0.55} />
            <text y={compact ? 1.9 : 1.25} textAnchor="middle" fontSize={compact ? 6.5 : 4.25} fontFamily="Baloo 2, Arial Black, sans-serif" fontWeight="800" fill="#3e2d22">{l.icon}</text>
            {!compact && fontLabel > 0 && (
              <text x={0} y={iconR + 4.6} textAnchor="middle" fontSize="4.2" fontFamily="Baloo 2, sans-serif" fontWeight="700" fill="#3b2c22" stroke="#f2e6d1" strokeWidth="1.3" paintOrder="stroke">{shortLabel(l.name)}</text>
            )}
          </g>
        );
      })}
      {/* player arrow: heading h means forward (sin h, cos h) */}
      <g transform={`translate(${map.player.x.toFixed(2)} ${map.player.z.toFixed(2)}) rotate(${(180 - map.player.heading * 180 / Math.PI).toFixed(1)})`}>
        <circle r={compact ? 6.2 : 4.6} fill="#e5672a" opacity="0.2" />
        <polygon points="0,-8.5 5.4,6.4 0,3.4 -5.4,6.4" fill="#e86428" stroke="#2a1b13" strokeWidth={compact ? 1.15 : 0.75} />
      </g>
      {!compact && (
        <g transform="translate(82 -73)">
          <circle r="6.5" fill="#f2e6d1" stroke="#3e2d22" strokeWidth="0.55" />
          <path d="M0 -4.8 L2.2 1 L0 0 L-2.2 1 Z" fill="#b54b2e" />
          <text y="5.6" textAnchor="middle" fontSize="3.4" fontFamily="Baloo 2, sans-serif" fontWeight="800" fill="#3e2d22">N</text>
        </g>
      )}
      {compact && discovered.size > 0 && (
        <g>
          <circle cx="-99" cy="84" r="3.2" fill="#f6ead2" stroke="#3e2d22" strokeWidth="0.6" />
          <text x="-99" y="86.2" textAnchor="middle" fontSize="5.4" fontWeight="800" fill="#3e2d22">✚</text>
        </g>
      )}
    </svg>
  );
});

function shortLabel(name: string): string {
  return name
    .replace('DAAK Delivery Hub', 'DAAK Hub')
    .replace('Gupta Medical Store', 'Gupta Medical')
    .replace('Sharma Chai Corner', 'Sharma Chai')
    .replace('Rahul General Store', 'Rahul General Store')
    .replace('Pink Apartments (Anand Bhawan)', 'Pink Apartments')
    .replace('Blue Gate House · No. 14', 'Blue gate 14')
    .replace('Blue Gate House · No. 27', 'Blue gate 27')
    .replace('Sabzi Mandi (Vegetable Market)', 'Sabzi Mandi')
    .replace('Shanti Nagar Mandir', 'Mandir')
    .replace('Construction Site', 'Construction')
    .replace('Sanjay Hair Cutting Salon', 'Barber')
    .replace('Kuldeep Bakery & Confectionery', 'Bakery')
    .replace('Shanti Chowk Water Tower', 'Water tower')
    .replace('Shanti Nagar Public School', 'School')
    .replace('Rosewood Bagh (Wedding Venue)', 'Rosewood Bagh');
}

export function RouteMapSvg({ receipt }: { receipt: ReceiptData }) {
  const { shortestRoute, actualRoute } = receipt;
  const all: { x: number; z: number }[] = [...shortestRoute, ...actualRoute];
  if (all.length === 0) return null;
  const target = shortestRoute.length ? shortestRoute[shortestRoute.length - 1] : actualRoute[actualRoute.length - 1];
  return (
    <svg viewBox="-108 -96 220 194" className="route-map-svg" role="img" aria-label="Your driven route compared with a short route">
      <rect x="-108" y="-96" width="220" height="194" fill="#f2e6d1" />
      <ellipse cx="0" cy="0" rx="15.2" ry="14.4" fill="#dde2c4" />
      {ROADS.map((r) => (
        <path key={r.id} d={roadPath(r.points)} fill="none" stroke={r.kind === 'main' ? '#8d7a64' : '#ad997f'} strokeWidth={r.kind === 'main' ? r.width * 0.74 : r.width * 0.55} strokeLinecap="round" opacity="0.9" />
      ))}
      {shortestRoute.length > 1 && (
        <polyline points={shortestRoute.map((p) => `${p.x},${p.z}`).join(' ')} fill="none" stroke="#2f5b73" strokeWidth="1.5" strokeDasharray="3.2 2.3" strokeLinecap="round" strokeLinejoin="round" />
      )}
      {actualRoute.length > 1 && (
        <polyline points={actualRoute.map((p) => `${p.x},${p.z}`).join(' ')} fill="none" stroke="#dd5e2a" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" opacity="0.95" />
      )}
      <circle cx={shortestRoute[0]?.x ?? actualRoute[0].x} cy={shortestRoute[0]?.z ?? actualRoute[0].z} r="3" fill="#f2e6d1" stroke="#2f5b73" strokeWidth="1.2" />
      <text x={shortestRoute[0]?.x ?? actualRoute[0].x} y={(shortestRoute[0]?.z ?? actualRoute[0].z) + 8.5} textAnchor="middle" fontSize="4.2" fontFamily="Baloo 2, sans-serif" fontWeight="700" fill="#2f4e60">DAAK Hub</text>
      <g transform={`translate(${target.x} ${target.z})`}>
        <circle r="3.6" fill="#f2a23e" stroke="#36251b" strokeWidth="0.8" />
        <path d="M0 -3.6 L0 -9" stroke="#36251b" strokeWidth="0.8" />
        <path d="M0 -9 L6 -7 L0 -5 Z" fill="#b64b2e" stroke="#36251b" strokeWidth="0.35" />
      </g>
      <text x={target.x} y={target.z + 9} textAnchor="middle" fontSize="4.2" fontFamily="Baloo 2, sans-serif" fontWeight="700" fill="#7e2f23">Customer</text>
      <g transform="translate(-97 79)">
        <rect x="0" y="0" width="76" height="11" fill="#f2e6d1" opacity="0.9" />
        <line x1="3" y1="3.6" x2="13" y2="3.6" stroke="#2f5b73" strokeWidth="1.5" strokeDasharray="3 2" /><text x="15" y="5" fontSize="4" fontFamily="Baloo 2, sans-serif" fontWeight="700" fill="#2f4e60">short route</text>
        <line x1="44" y1="3.6" x2="55" y2="3.6" stroke="#dd5e2a" strokeWidth="1.8" /><text x="57" y="5" fontSize="4" fontFamily="Baloo 2, sans-serif" fontWeight="700" fill="#8f3a22">your route</text>
        <line x1="3" y1="8" x2="13" y2="8" stroke="#8d7a64" strokeWidth="2.2" /><text x="15" y="9.4" fontSize="3.8" fontFamily="Baloo 2, sans-serif" fontWeight="700" fill="#4a3728">roads of Shanti Nagar</text>
      </g>
      <text x="-78" y="-86" fontSize="6.2" fontFamily="Caveat, cursive" fontWeight="700" fill="#403025">Your route through the neighbourhood</text>
    </svg>
  );
}
