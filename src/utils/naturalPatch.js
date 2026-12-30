import { Vector3, Vector4 } from 'three'

// Turns a surface spec (see utils/naturalLook.js) into the two things a three.js material needs to wear it: `onBeforeCompile`, which adds a few
// lines to the standard shader, and a program cache key so every surface of the same kind SHARES one compiled shader. The variation is done in the
// shader, from the one shared noise picture, so a varied surface costs no extra mesh, no extra material and no extra picture of its own: just a
// few uniforms (where this surface lays the picture, how strong it is, where its dirt band is).
//
// What the added lines do, in the material's own (linear) colour:
//   - multiply the colour by 1 + n * amp, n being the noise picture at this spot (centred on 0, so as many pixels lighter as darker)
//   - darken a band at the foot of the surface (dirt, scuffs, rain splash), fading up with a wobbly edge
//   - on an outside wall, faint drip streaks under each window
// A surface with a finish of its own (bricks, tiles) keeps its picture and is only shifted along by the surface's offset.

export const NATURAL_STREAKS = 6 // windows a wall can streak under

const defines = (spec) => `#define NAT_PLANE ${spec.plane}\n#define NAT_DETAIL ${spec.detail ? 1 : 0}\n#define NAT_SHIFT ${spec.shift ? 1 : 0}\n#define NAT_STREAKS ${spec.windows.length > 0 ? NATURAL_STREAKS : 0}\n`

const VERTEX_PARS = /* glsl */ `
uniform vec4 uNatXf;
uniform vec3 uNatOff;
uniform vec3 uNatScale;
uniform float uNatSide;
varying vec2 vNatUv;
varying vec3 vNatP;
varying float vNatOut;
`

const VERTEX_BODY = /* glsl */ `
{
	vec3 natQ = ( position + uNatOff ) * uNatScale;
	vNatP = natQ;
	vNatOut = ( NAT_PLANE == 0 && uNatSide != 0.0 && normal.z * uNatSide < -0.5 ) ? 1.0 : 0.0;
	vec2 natP;
	#if NAT_PLANE == 0
		vec3 natN = abs( normal );
		natP = natN.z > 0.5 ? natQ.xy : ( natN.x > 0.5 ? natQ.zy : natQ.xz );
	#elif NAT_PLANE == 1
		natP = natQ.xy;
	#elif NAT_PLANE == 2
		natP = natQ.xz;
	#else
		natP = vec2( ( position.x + 0.7 * position.z ) * uNatScale.x, natQ.y );
	#endif
	vNatUv = vec2( uNatXf.x * natP.x - uNatXf.y * natP.y, uNatXf.y * natP.x + uNatXf.x * natP.y ) + uNatXf.zw;
	#if defined( USE_MAP ) && NAT_SHIFT == 1
		vMapUv.x += uNatXf.z;
	#endif
}
`

const FRAGMENT_PARS = /* glsl */ `
uniform sampler2D uNatMap;
uniform vec3 uNatAmp;
uniform vec4 uNatBand;
uniform vec4 uNatBand2;
#if NAT_STREAKS > 0
	uniform vec4 uNatWin[ NAT_STREAKS ];
#endif
varying vec2 vNatUv;
varying vec3 vNatP;
varying float vNatOut;
`

const FRAGMENT_BODY = /* glsl */ `
{
	vec3 natN = texture2D( uNatMap, vNatUv ).rgb - 0.5;
	#if NAT_DETAIL == 1
		natN += ( texture2D( uNatMap, vNatUv * 4.7 + vec2( 0.31, 0.77 ) ).rgb - 0.5 ) * 0.45;
	#endif
	diffuseColor.rgb *= 1.0 + natN * uNatAmp;

	vec4 natBand = vNatOut > 0.5 ? uNatBand2 : uNatBand;
	float natY = vNatP.y;
	if ( natBand.z > 0.0 ) natY = mod( natY + natBand.w, natBand.z );
	float natReach = natBand.y * ( 0.7 + 0.6 * clamp( natN.r + 0.5, 0.0, 1.0 ) );
	float natFoot = 1.0 - smoothstep( 0.0, max( natReach, 0.0001 ), natY );
	diffuseColor.rgb *= 1.0 - natBand.x * natFoot * sqrt( natFoot );

	#if NAT_STREAKS > 0
		for ( int i = 0; i < NAT_STREAKS; i ++ ) {
			vec4 w = uNatWin[ i ];
			if ( vNatOut > 0.5 && w.w > 0.0 && vNatP.y < w.z ) {
				float across = smoothstep( w.x - 0.03, w.x + 0.03, vNatP.x ) * ( 1.0 - smoothstep( w.y - 0.03, w.y + 0.03, vNatP.x ) );
				float column = floor( vNatP.x * 11.0 );
				float pick = texture2D( uNatMap, vec2( column * 0.2137 + w.x * 0.013, 0.37 ) ).r;
				float run = smoothstep( 0.45, 0.62, pick );
				float along = fract( vNatP.x * 11.0 );
				float thin = smoothstep( 0.0, 0.25, along ) * ( 1.0 - smoothstep( 0.55, 0.8, along ) );
				float fade = 1.0 - smoothstep( 0.0, 0.35 + 1.4 * pick, w.z - vNatP.y );
				diffuseColor.rgb *= 1.0 - w.w * across * run * thin * fade;
			}
		}
	#endif
}
`

// -> { key, props } for a spec (plain data) and its noise texture. `key` is for the material's React `key` (so a changed spec makes a fresh
// material) and `props` are spread on the <meshStandardMaterial>. The spec's numbers are copied into this material's own uniforms the first time
// it is compiled.
export function makeNaturalPatch(spec, texture) {
  const programKey = `natural:${spec.plane}:${spec.detail ? 1 : 0}:${spec.shift ? 1 : 0}:${spec.windows.length > 0 ? 1 : 0}`
  const cos = Math.cos(spec.angle)
  const sin = Math.sin(spec.angle)
  const scale = spec.scale ?? [1, 1, 1]
  const off = spec.off ?? [0, 0, 0]
  const windows = new Float32Array(NATURAL_STREAKS * 4)
  windows.set(spec.windows.slice(0, NATURAL_STREAKS * 4))
  const onBeforeCompile = (shader) => {
    shader.uniforms.uNatMap = { value: texture }
    shader.uniforms.uNatXf = { value: new Vector4(cos / spec.size, sin / spec.size, spec.x, spec.y) }
    shader.uniforms.uNatOff = { value: new Vector3(...off) }
    shader.uniforms.uNatScale = { value: new Vector3(...scale) }
    shader.uniforms.uNatAmp = { value: new Vector3(...spec.amp) }
    shader.uniforms.uNatBand = { value: new Vector4(...spec.band) }
    shader.uniforms.uNatBand2 = { value: new Vector4(...(spec.band2 ?? spec.band)) }
    shader.uniforms.uNatSide = { value: spec.side ?? 0 }
    if (spec.windows.length > 0) shader.uniforms.uNatWin = { value: windows }
    shader.vertexShader = defines(spec) + VERTEX_PARS + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERTEX_BODY}`)
    shader.fragmentShader = defines(spec) + FRAGMENT_PARS + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n${FRAGMENT_BODY}`)
  }
  return { key: `nat-${JSON.stringify(spec)}`, props: { onBeforeCompile, customProgramCacheKey: () => programKey } }
}
