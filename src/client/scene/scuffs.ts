// The marks in the frost, drawn: one mesh, one call, room for all of them.
// A scuff is a place where the white is gone. It is drawn by taking light away from what is there, so the sun, the shade and the
// dark of the yard are on it already; and it is the same patch for a hen and for a pair of boots, with no front and no back.
import * as THREE from 'three';
import { T } from '../../shared/constants.ts';
import { MARK_LIFE, MARK_ROOM, type Tracks } from '../../shared/tracks.ts';
import { brushTexture } from './paint.ts';

/** So long before its time is up it begins to freeze over again. */
export const MARK_FADE = T(5);
/** What goes to the card at once. Marks are made one after the other, so most of the time it is one piece. */
const PIECE = 128;

const VERT = /* glsl */`
attribute vec3 aMark;   // x, z, when
uniform float uTick;
varying vec2 vQ;
varying vec2 vOwn;      // a number of its own, how much of it is left
#include <fog_pars_vertex>
void main() {
  float age = uTick - aMark.z, left = aMark.z < 0.0 ? 0.0 : smoothstep( ${MARK_LIFE.toFixed(1)}, ${(MARK_LIFE - MARK_FADE).toFixed(1)}, age ) * step( -2.0, age );
  // Turned this way or that by where it lies, and not by who went there or where to.
  float own = fract( sin( dot( aMark.xy, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ), a = own * 6.2832;
  vec2 q = position.xy * ( 0.2 + 0.05 * fract( own * 7.0 ) );
  vec4 mvPosition = viewMatrix * vec4( aMark.x + q.x * cos( a ) - q.y * sin( a ), 0.008, aMark.y + q.x * sin( a ) + q.y * cos( a ), 1.0 );
  // Plain at twelve metres, next to nothing at thirty.
  left *= 1.0 - 0.93 * smoothstep( 13.0, 30.0, - mvPosition.z );
  vQ = position.xy; vOwn = vec2( own, left );
  gl_Position = left > 0.01 ? projectionMatrix * mvPosition : vec4( 0.0, 0.0, 2.0, 1.0 );
  #include <fog_vertex>
}`;
const FRAG = /* glsl */`
uniform sampler2D uBrush;
varying vec2 vQ;
varying vec2 vOwn;
#include <fog_pars_fragment>
void main() {
  // A scrape with the torn edge of a dry brush, and a streak or two of white still in it. As it heals the white comes in from outside.
  vec4 hair = texture2D( uBrush, vQ * 0.13 + vOwn.x * vec2( 7.0, 13.0 ) );
  float e = ( 0.76 + ( hair.r - 0.5 ) * 0.5 + ( hair.b - 0.5 ) * 0.5 ) * ( 0.4 + 0.6 * vOwn.y ) - length( vQ ), soft = max( fwidth( length( vQ ) ), 0.04 );
  float bare = clamp( e / soft + 0.5, 0.0, 1.0 ), core = smoothstep( 0.02, 0.45, e );
  float k = bare * ( 0.74 + 0.26 * core ) * ( 1.0 - 0.4 * smoothstep( 0.6, 0.72, hair.g ) ) * min( 1.0, vOwn.y * 1.6 );
  #ifdef USE_FOG
    k *= 1.0 - smoothstep( fogNear, fogFar, vFogDepth );
  #endif
  if ( k < 0.01 ) discard;
  // Multiplied onto the ground: what is left of hoar-white is the dark wet green under it.
  gl_FragColor = vec4( mix( vec3( 1.0 ), mix( vec3( 0.5, 0.56, 0.4 ), vec3( 0.47, 0.44, 0.35 ), core ), k ), 1.0 );
}`;

export class Scuffs {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly data = new Float32Array(MARK_ROOM * 3).fill(-1);
  private readonly attr = new THREE.InstancedBufferAttribute(this.data, 3);
  private seen = -1;

  constructor(private readonly scene: THREE.Scene) {
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, -1, 1, 0, 1, 1, 0, 1, -1, 0]), 3)); geo.setIndex([0, 1, 2, 0, 2, 3]);
    this.attr.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aMark', this.attr); geo.instanceCount = 0;
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTick: { value: 0 }, uBrush: { value: brushTexture() } }, fog: true, side: THREE.DoubleSide, transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    });
    mat.name = 'scuffs';
    this.mesh = new THREE.Mesh(geo, mat); this.mesh.name = 'scuffs'; this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.visible = false;
    scene.add(this.mesh);
  }

  /** `tracks` null: no frost today. `tick`: the moment that is being drawn. */
  update(tracks: Tracks | null, tick: number): void {
    const { mesh, data, attr } = this, n = tracks?.marks.length ?? 0;
    mesh.visible = n > 0;
    if (!tracks || !n) { this.seen = -1; return; }
    mesh.material.uniforms.uTick.value = tick;
    if (tracks.version === this.seen) return;
    this.seen = tracks.version; mesh.geometry.instanceCount = n;
    for (let from = 0; from < n; from += PIECE) {
      let a = -1, b = -1;
      for (let i = from, end = Math.min(n, from + PIECE); i < end; i++) {
        const m = tracks.marks[i], o = i * 3, x = Math.fround(m.x), z = Math.fround(m.z);
        if (data[o + 2] === m.t && (m.t < 0 || (data[o] === x && data[o + 1] === z))) continue;
        data[o] = x; data[o + 1] = z; data[o + 2] = m.t; if (a < 0) a = i; b = i;
      }
      if (a >= 0) { attr.addUpdateRange(a * 3, (b - a + 1) * 3); attr.needsUpdate = true; }
    }
  }

  /** The ground as it was at some earlier moment, for whoever prints an old photograph. What has been trodden on since is missing, and nothing is there too early. */
  asOf<T>(tick: number, print: () => T): T { const u = this.mesh.material.uniforms.uTick, was = u.value as number; u.value = tick; try { return print(); } finally { u.value = was; } }

  dispose(): void { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
