// "Zonas verdes": cada fonte purificada, árvore plantada ou obra restaurada
// devolve cor ao mundo ao redor. Um único conjunto de uniforms é compartilhado
// por todos os materiais do cenário.
import * as THREE from 'three';

export const MAX_ZONES = 24;

export const ECO = {
  uZones: { value: Array.from({ length: MAX_ZONES }, () => new THREE.Vector4(0, 0, 1, 0)) },
  uEcoBase: { value: 0 },
};

// Zonas na CPU: {x, z, r, target, s}
export const zones = [];

export function addZone(x, z, r, instant = false) {
  const zone = { x, z, r, target: 1, s: instant ? 1 : 0 };
  zones.push(zone);
  return zone;
}

export function updateZones(dt) {
  for (let i = 0; i < MAX_ZONES; i++) {
    const v = ECO.uZones.value[i];
    const z = zones[i];
    if (!z) { v.w = 0; continue; }
    z.s += (z.target - z.s) * Math.min(1, dt * 0.6);
    if (Math.abs(z.target - z.s) < 0.002) z.s = z.target;
    v.set(z.x, z.z, z.r, z.s);
  }
}

// Mesmo cálculo do shader, usado na CPU (grama, árvores secas, sons).
export function greenAt(x, z) {
  let g = ECO.uEcoBase.value;
  for (const zone of zones) {
    const d = Math.hypot(x - zone.x, z - zone.z);
    const a = zone.r * 0.45;
    const t = Math.min(1, Math.max(0, (d - a) / (zone.r - a)));
    g += zone.s * (1 - t * t * (3 - 2 * t));
  }
  return Math.min(1, g);
}

const VERT_DECL = /* glsl */`
varying vec3 vEcoPos;
`;
const VERT_BODY = /* glsl */`
{
  vec4 ecoP = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    ecoP = instanceMatrix * ecoP;
  #endif
  vEcoPos = (modelMatrix * ecoP).xyz;
}
`;
const FRAG_DECL = /* glsl */`
varying vec3 vEcoPos;
uniform vec4 uZones[${MAX_ZONES}];
uniform float uEcoBase;
float ecoGreen() {
  float g = uEcoBase;
  for (int i = 0; i < ${MAX_ZONES}; i++) {
    vec4 z = uZones[i];
    if (z.w <= 0.0) continue;
    float d = distance(vEcoPos.xz, z.xy);
    g += z.w * (1.0 - smoothstep(z.z * 0.45, z.z, d));
  }
  return clamp(g, 0.0, 1.0);
}
`;

function frag(kind) {
  if (kind === 'ground') {
    return /* glsl */`
    {
      float gg = ecoGreen();
      float n = diffuseColor.r;
      vec3 ash = vec3(0.30, 0.285, 0.27) * (0.7 + 0.6 * n);
      vec3 grass = mix(vec3(0.20, 0.34, 0.10), vec3(0.36, 0.52, 0.16), smoothstep(0.42, 0.62, n)) * (0.75 + 0.5 * n);
      float edge = smoothstep(0.35, 0.5, gg) * (1.0 - smoothstep(0.5, 0.65, gg));
      diffuseColor.rgb = mix(ash, grass, smoothstep(0.25, 0.75, gg)) + edge * vec3(0.05, 0.06, 0.0);
    }`;
  }
  // 'color': dessatura e escurece com cinza até a zona verde chegar.
  return /* glsl */`
    {
      float gg = ecoGreen();
      float l = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
      vec3 ashc = vec3(l) * vec3(0.74, 0.72, 0.70) * 0.78;
      diffuseColor.rgb = mix(ashc, diffuseColor.rgb, smoothstep(0.15, 0.85, gg));
    }`;
}

export function ecoPatch(material, kind = 'color') {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uZones = ECO.uZones;
    shader.uniforms.uEcoBase = ECO.uEcoBase;
    shader.vertexShader = VERT_DECL + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n' + VERT_BODY);
    shader.fragmentShader = FRAG_DECL + shader.fragmentShader.replace(
      '#include <map_fragment>', '#include <map_fragment>\n' + frag(kind));
  };
  material.customProgramCacheKey = () => 'eco-' + kind;
  return material;
}

// Fábrica de materiais: flat shading low-poly, com ou sem patch ecológico.
export function mat(color, { map = null, eco = true, rough = 0.85, metal = 0, emissive = null, ei = 1, flat = true, side, transparent, opacity } = {}) {
  const m = new THREE.MeshStandardMaterial({
    color, map, roughness: rough, metalness: metal, flatShading: flat,
  });
  if (emissive) { m.emissive = new THREE.Color(emissive); m.emissiveIntensity = ei; }
  if (side !== undefined) m.side = side;
  if (transparent) { m.transparent = true; m.opacity = opacity ?? 1; }
  if (eco) ecoPatch(m, 'color');
  return m;
}
