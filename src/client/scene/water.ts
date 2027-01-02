// The lake and the stream: painted ripples that slide, a current, a wobbling foam edge, and a bed that shows through near the bank.
import * as THREE from 'three';
import { waterSheet } from './ground.ts';
import { FOG_END, LIGHT_END, LIGHT_PARS, lightLoop, PAINT } from './paint.ts';
import { YEAR } from './seasons.ts';

/** Height of the water. Bodies in it should be drawn relative to this (see groundY for the bed). */
export const WATER_Y = -0.07;

const PARS = /* glsl */`
uniform sampler2D uBrush;
uniform float uPaintTime;
uniform float uFancy;
uniform vec3 uSkyTint;
uniform vec3 uShallow;
uniform vec3 uDeep;
uniform vec3 uGlint;
uniform vec3 uRime;
/** How much ice, how much mist. */
uniform vec2 uCold;
varying vec3 vPaintW;
varying float vShore;
varying vec3 vFlow;
`;
const COLOR = /* glsl */`
{
  vec2 w = vPaintW.xz;
  float t = uPaintTime;
  // Metres to the bank.
  float e = - vShore;
  // Two sheets of brushwork sliding over each other.
  vec4 a = texture2D( uBrush, w * vec2( 0.11, 0.2 ) + vec2( t * 0.01, t * 0.006 ) );
  vec4 b = texture2D( uBrush, w * vec2( 0.19, 0.34 ) - vec2( t * 0.014, - t * 0.005 ) + a.bb * 0.16 );
  float ripple = a.r * 0.55 + b.r * 0.45;
  // The stream runs away under it in long strokes, faster in the middle than the eye can follow at the bank.
  if ( vFlow.z > 0.0 ) {
    float c = texture2D( uBrush, vec2( vFlow.x * 0.34 + ( a.b - 0.5 ) * 0.12, vFlow.y * 0.085 - t * 0.034 ) ).g;
    float c2 = texture2D( uBrush, vec2( vFlow.x * 0.52 + 0.3, vFlow.y * 0.14 - t * 0.072 ) ).g;
    ripple = mix( ripple, c * 0.5 + c2 * 0.4 + b.r * 0.1, vFlow.z );
  }
  float deep = smoothstep( 0.0, 3.4, e + ( a.b - 0.5 ) * 1.3 );
  vec3 col = mix( uShallow, uDeep, deep );
  col *= 0.84 + 0.36 * smoothstep( 0.4, 0.62, ripple );
  // Grazing views pick up the warm sky in broken horizontal strokes.
  vec3 v = normalize( vViewPosition );
  float graze = pow( 1.0 - saturate( dot( v, normal ) ), 3.0 );
  col = mix( col, uSkyTint, saturate( graze * ( 0.35 + 0.75 * smoothstep( 0.42, 0.64, ripple ) ) ) * 0.58 );
  float glint = smoothstep( 0.68, 0.72, ripple ) * ( 0.25 + 0.75 * uFancy );
  col = mix( col, uGlint, glint * 0.42 );
  // Foam hugs the bank, breathing with the ripples.
  float edge = e - ( b.g - 0.5 ) * 0.45 - sin( t * 0.7 + ( w.x + w.y ) * 0.8 ) * 0.035;
  // Little of it on the stream, which has no time.
  float lip = mix( 0.42, 0.14, vFlow.z );
  float foam = smoothstep( lip, lip - mix( 0.15, 0.1, vFlow.z ), edge ) * ( 0.55 + 0.45 * smoothstep( 0.4, 0.55, b.r ) );
  // Under ice nothing breathes.
  foam *= 1.0 - uCold.x;
  foam = max( foam, ( 1.0 - uCold.x ) * uFancy * ( 1.0 - vFlow.z ) * smoothstep( 0.075, 0.0, abs( edge - 0.85 - 0.08 * sin( t * 0.5 ) ) ) * smoothstep( 0.45, 0.6, a.g ) * 0.55 );
  col = mix( col, vec3( 0.95, 0.9, 0.76 ), foam * 0.8 );
  float ice = 0.0;
  if ( uCold.x > 0.0 ) {
    // A pane no thicker than a window grows out from the bank. Where the stream runs it gets nowhere.
    float wide = mix( 2.1, 0.45, vFlow.z ) * uCold.x, rag = ( texture2D( uBrush, w * 0.13 ).b - 0.5 ) * 2.2 + ( texture2D( uBrush, w * 0.61 ).b - 0.5 ) * 0.7;
    float from = e + rag * wide * 0.5; ice = smoothstep( wide + 0.05, wide - 0.05, from );
    vec4 pane = texture2D( uBrush, w * 0.37 + 0.2 );
    // Milky by the bank, clear at the edge, white where it broke and froze again.
    float milk = 0.35 + 0.35 * smoothstep( wide, 0.0, from ) + 0.35 * smoothstep( 0.5, 0.58, pane.b ), crack = smoothstep( 0.02, 0.006, abs( texture2D( uBrush, w * 0.17 + 0.6 ).b - 0.5 ) ) + smoothstep( 0.09, 0.02, abs( from - wide + 0.05 ) );
    col = mix( col, mix( uShallow * 0.8, uRime, saturate( milk + 0.5 * crack ) * 0.85 ), ice * 0.9 );
    ripple = mix( ripple, 0.5 + ( pane.r - 0.5 ) * 0.3, ice );
  }
  // What steams is not the water, it is the air. It lies flat on it and in nobody's way.
  if ( uCold.y > 0.0 ) {
    float veil = smoothstep( 0.36, 0.7, texture2D( uBrush, w * vec2( 0.031, 0.047 ) + t * vec2( 0.0045, 0.0017 ) ).b * 0.7 + texture2D( uBrush, w * vec2( 0.09, 0.12 ) - t * vec2( 0.005, 0.003 ) ).b * 0.3 );
    col = mix( col, uSkyTint, uCold.y * veil * ( 0.35 + 0.65 * sqrt( graze ) ) * ( 1.0 - 0.5 * ice ) );
  }
  diffuseColor.rgb = col;
  diffuseColor.a = mix( 0.52, 0.93, max( max( deep, ice * 0.9 ), max( foam * 0.8, graze ) ) ) * smoothstep( - 0.08, 0.12, e );
  gStroke = ( ripple - 0.5 ) * 0.4;
}
`;

export class Water {
  readonly mesh: THREE.Mesh;
  private readonly fancy = { value: 1 };
  private readonly mat: THREE.MeshLambertMaterial;
  constructor() {
    this.mat = new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false });
    this.mat.name = 'water';
    this.mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, PAINT, YEAR, { uFancy: this.fancy });
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aShore;\nattribute vec3 aFlow;\nvarying vec3 vPaintW;\nvarying float vShore;\nvarying vec3 vFlow;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvPaintW = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;\nvShore = aShore; vFlow = aFlow;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\n${PARS}`)
        .replace('#include <lights_lambert_pars_fragment>', `#include <lights_lambert_pars_fragment>\n${LIGHT_PARS}`)
        .replace('#include <color_fragment>', '')
        .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>\n${COLOR}`)
        .replace('#include <lights_fragment_begin>', lightLoop('1.0'))
        .replace('#include <aomap_fragment>', LIGHT_END)
        .replace('#include <fog_fragment>', FOG_END);
    };
    this.mesh = new THREE.Mesh(waterSheet(WATER_Y), this.mat);
    this.mesh.receiveShadow = true; this.mesh.name = 'water'; this.mesh.renderOrder = 1;
    this.mesh.matrixAutoUpdate = false;
  }
  setFancy(on: boolean): void { this.fancy.value = on ? 1 : 0; }
  dispose(): void { this.mesh.geometry.dispose(); this.mat.dispose(); }
}
