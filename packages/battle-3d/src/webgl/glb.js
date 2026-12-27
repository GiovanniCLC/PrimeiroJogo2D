// Leitor mínimo de .glb (glTF 2.0 binário) para o palco 3D. Sem DOM (a textura embutida vira
// { mime, bytes } e quem roda no navegador cria a imagem). Suporta: malhas trianguladas,
// POSITION/NORMAL/TEXCOORD_0, índices 8/16/32 bits, hierarquia de nós (TRS/matrix),
// cor base (baseColorFactor) e textura base embutida.
import { mul } from './math.js';

const COMP = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

/**
 * @param {ArrayBuffer|Uint8Array} input
 * @returns {{ primitives: Array<{positions:Float32Array, normals:Float32Array, uvs:Float32Array|null, indices:Uint16Array|Uint32Array|Uint8Array, color:number[], texture:{mime:string,bytes:Uint8Array}|null}>, min:number[], max:number[], size:number[] }}
 */
export function parseGlb(input) {
  // view Uint8Array "pura": o Buffer do Node tem slice() sem cópia
  const u8 = ArrayBuffer.isView(input) ? new Uint8Array(input.buffer, input.byteOffset, input.byteLength) : new Uint8Array(input);
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  if (dv.getUint32(0, true) !== 0x46546c67) throw new Error('não é .glb');
  if (dv.getUint32(4, true) !== 2) throw new Error('glTF precisa ser versão 2');
  let json = null; let bin = null;
  for (let p = 12; p < dv.byteLength;) {
    const len = dv.getUint32(p, true); const type = dv.getUint32(p + 4, true);
    const body = u8.subarray(p + 8, p + 8 + len);
    if (type === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(body));
    else if (type === 0x004e4942) bin = body;
    p += 8 + len;
  }
  if (!json) throw new Error('.glb sem JSON');

  const view = (i) => {
    const bv = json.bufferViews[i];
    if (!bin) throw new Error('.glb sem bloco binário');
    return bin.subarray(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength);
  };
  const accessor = (i) => {
    const a = json.accessors[i];
    const T = COMP[a.componentType]; const n = SIZE[a.type];
    const bytes = view(a.bufferView);
    const stride = json.bufferViews[a.bufferView].byteStride;
    const start = a.byteOffset || 0;
    const out = new T(a.count * n);
    const el = T.BYTES_PER_ELEMENT;
    if (!stride || stride === el * n) {
      const copy = bytes.slice(start, start + a.count * n * el);
      out.set(new T(copy.buffer, 0, a.count * n));
    } else {
      const d = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      const get = { 5126: 'getFloat32', 5123: 'getUint16', 5125: 'getUint32', 5121: 'getUint8', 5122: 'getInt16', 5120: 'getInt8' }[a.componentType];
      for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) out[k * n + c] = d[get](start + k * stride + c * el, true);
    }
    return out;
  };
  const textureOf = (mat) => {
    const ti = mat?.pbrMetallicRoughness?.baseColorTexture?.index;
    if (ti == null) return null;
    const img = json.images?.[json.textures?.[ti]?.source];
    if (!img || img.bufferView == null) return null;
    return { mime: img.mimeType || 'image/png', bytes: view(img.bufferView).slice() };
  };

  const primitives = [];
  const min = [Infinity, Infinity, Infinity]; const max = [-Infinity, -Infinity, -Infinity];
  const visit = (ni, parent) => {
    const node = json.nodes[ni];
    const m = mul(parent, nodeMatrix(node));
    const normalM = m; // escala não uniforme é rara nos modelos do jogo
    if (node.mesh != null) {
      for (const prim of json.meshes[node.mesh].primitives) {
        if (prim.mode != null && prim.mode !== 4) continue; // só triângulos
        const pos = accessor(prim.attributes.POSITION);
        const positions = new Float32Array(pos.length);
        for (let k = 0; k < pos.length; k += 3) {
          const x = pos[k]; const y = pos[k + 1]; const z = pos[k + 2];
          positions[k] = m[0] * x + m[4] * y + m[8] * z + m[12];
          positions[k + 1] = m[1] * x + m[5] * y + m[9] * z + m[13];
          positions[k + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
          for (let c = 0; c < 3; c++) { min[c] = Math.min(min[c], positions[k + c]); max[c] = Math.max(max[c], positions[k + c]); }
        }
        let normals;
        if (prim.attributes.NORMAL != null) {
          const nr = accessor(prim.attributes.NORMAL);
          normals = new Float32Array(nr.length);
          for (let k = 0; k < nr.length; k += 3) {
            const x = nr[k]; const y = nr[k + 1]; const z = nr[k + 2];
            const nx = normalM[0] * x + normalM[4] * y + normalM[8] * z;
            const ny = normalM[1] * x + normalM[5] * y + normalM[9] * z;
            const nz = normalM[2] * x + normalM[6] * y + normalM[10] * z;
            const l = Math.hypot(nx, ny, nz) || 1;
            normals[k] = nx / l; normals[k + 1] = ny / l; normals[k + 2] = nz / l;
          }
        } else normals = new Float32Array(positions.length).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0));
        const uvs = prim.attributes.TEXCOORD_0 != null ? Float32Array.from(accessor(prim.attributes.TEXCOORD_0)) : null;
        const indices = prim.indices != null ? accessor(prim.indices) : Uint16Array.from({ length: positions.length / 3 }, (_, i) => i);
        const mat = prim.material != null ? json.materials?.[prim.material] : null;
        primitives.push({ positions, normals, uvs, indices, color: mat?.pbrMetallicRoughness?.baseColorFactor || [1, 1, 1, 1], texture: textureOf(mat) });
      }
    }
    for (const c of node.children || []) visit(c, m);
  };
  const identity = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  const scene = json.scenes?.[json.scene ?? 0];
  const roots = scene?.nodes ?? json.nodes?.map((_, i) => i) ?? [];
  roots.forEach((ni) => visit(ni, identity));
  if (!primitives.length) throw new Error('.glb sem malhas');
  return { primitives, min, max, size: [max[0] - min[0], max[1] - min[1], max[2] - min[2]] };
}

function nodeMatrix(n) {
  if (n.matrix) return new Float32Array(n.matrix);
  const [tx, ty, tz] = n.translation || [0, 0, 0];
  const [qx, qy, qz, qw] = n.rotation || [0, 0, 0, 1];
  const [sx, sy, sz] = n.scale || [1, 1, 1];
  const xx = qx * qx; const yy = qy * qy; const zz = qz * qz;
  const xy = qx * qy; const xz = qx * qz; const yz = qy * qz;
  const wx = qw * qx; const wy = qw * qy; const wz = qw * qz;
  return new Float32Array([
    (1 - 2 * (yy + zz)) * sx, 2 * (xy + wz) * sx, 2 * (xz - wy) * sx, 0,
    2 * (xy - wz) * sy, (1 - 2 * (xx + zz)) * sy, 2 * (yz + wx) * sy, 0,
    2 * (xz + wy) * sz, 2 * (yz - wx) * sz, (1 - 2 * (xx + yy)) * sz, 0,
    tx, ty, tz, 1,
  ]);
}

/** Monta um .glb (usado para gerar modelos de teste). primitives: [{positions, normals, indices(Uint16), color}] */
export function buildGlb(primitives, { translation } = {}) {
  const chunks = []; let offset = 0;
  const bufferViews = []; const accessors = []; const meshPrims = []; const materials = [];
  const push = (arr, target) => {
    const bytes = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength);
    const pad = (4 - (bytes.length % 4)) % 4;
    chunks.push(bytes, new Uint8Array(pad));
    bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: bytes.length, ...(target ? { target } : {}) });
    offset += bytes.length + pad;
    return bufferViews.length - 1;
  };
  primitives.forEach((p, i) => {
    const n = p.positions.length / 3;
    const mn = [Infinity, Infinity, Infinity]; const mx = [-Infinity, -Infinity, -Infinity];
    for (let k = 0; k < p.positions.length; k += 3) for (let c = 0; c < 3; c++) { mn[c] = Math.min(mn[c], p.positions[k + c]); mx[c] = Math.max(mx[c], p.positions[k + c]); }
    accessors.push({ bufferView: push(p.positions, 34962), componentType: 5126, count: n, type: 'VEC3', min: mn, max: mx });
    const aPos = accessors.length - 1;
    accessors.push({ bufferView: push(p.normals, 34962), componentType: 5126, count: n, type: 'VEC3' });
    const aNrm = accessors.length - 1;
    accessors.push({ bufferView: push(p.indices, 34963), componentType: 5123, count: p.indices.length, type: 'SCALAR' });
    const aIdx = accessors.length - 1;
    materials.push({ pbrMetallicRoughness: { baseColorFactor: p.color || [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: 1 } });
    meshPrims.push({ attributes: { POSITION: aPos, NORMAL: aNrm }, indices: aIdx, material: i });
  });
  const json = {
    asset: { version: '2.0', generator: 'aventura-gba tools' },
    scene: 0, scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, ...(translation ? { translation } : {}) }],
    meshes: [{ primitives: meshPrims }], materials, accessors, bufferViews,
    buffers: [{ byteLength: offset }],
  };
  const jsonBytes = new TextEncoder().encode(JSON.stringify(json));
  const jpad = (4 - (jsonBytes.length % 4)) % 4;
  const total = 12 + 8 + jsonBytes.length + jpad + 8 + offset;
  const out = new Uint8Array(total); const dv = new DataView(out.buffer);
  dv.setUint32(0, 0x46546c67, true); dv.setUint32(4, 2, true); dv.setUint32(8, total, true);
  dv.setUint32(12, jsonBytes.length + jpad, true); dv.setUint32(16, 0x4e4f534a, true);
  out.set(jsonBytes, 20); out.fill(0x20, 20 + jsonBytes.length, 20 + jsonBytes.length + jpad);
  let p = 20 + jsonBytes.length + jpad;
  dv.setUint32(p, offset, true); dv.setUint32(p + 4, 0x004e4942, true); p += 8;
  for (const c of chunks) { out.set(c, p); p += c.length; }
  return out;
}

/** esfera UV (para o modelo de teste) */
export function sphere(r = 1, seg = 16, ring = 10, { yMin = -1, yMax = 1 } = {}) {
  const pos = []; const nrm = []; const idx = [];
  for (let j = 0; j <= ring; j++) {
    const v = yMin + ((yMax - yMin) * j) / ring;
    const phi = Math.acos(Math.max(-1, Math.min(1, v)));
    for (let i = 0; i <= seg; i++) {
      const th = (i / seg) * Math.PI * 2;
      const x = Math.sin(phi) * Math.cos(th); const y = Math.cos(phi); const z = Math.sin(phi) * Math.sin(th);
      pos.push(x * r, y * r, z * r); nrm.push(x, y, z);
    }
  }
  for (let j = 0; j < ring; j++) for (let i = 0; i < seg; i++) {
    const a = j * (seg + 1) + i; const b = a + seg + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  return { positions: new Float32Array(pos), normals: new Float32Array(nrm), indices: new Uint16Array(idx) };
}
