import * as THREE from 'three';

/*
 * Похмурий вигляд світу (так просив власник): барви приглушено, тіні холодні й зеленкуваті, світле тепле й бліде.
 * Робить це тонова крива, а не обробка кадру, тому діє і на найслабшому наборі графіки, і на руки зі зброєю, і нічого не коштує. Яскраве й барвисте водночас (вогонь, лампи, заграва) лишається живим.
 * GLOOM: sat скільки барви лишається, fire скільки її у вогню, dim наскільки темніше середнє. Повзунок «Насиченість кольорів» множить уже це.
 */
export const GLOOM = { sat: 0.62, fire: 0.92, dim: 0.9 };
const f = (n) => n.toFixed(3);
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(/vec3 CustomToneMapping\(\s*vec3 color\s*\)\s*\{\s*return color;\s*\}/, `vec3 CustomToneMapping( vec3 color ) {
  vec3 c = ACESFilmicToneMapping( color ); float l = dot( c, vec3( .2126, .7152, .0722 ) ), hi = max( c.r, max( c.g, c.b ) ), lo = min( c.r, min( c.g, c.b ) );
  c = mix( vec3( l ), c, mix( ${f(GLOOM.sat)}, ${f(GLOOM.fire)}, smoothstep( .45, .85, hi - lo ) ) );
  c *= mix( vec3( .95, 1.01, 1.0 ), vec3( 1.02, 1., .95 ), smoothstep( .04, .6, l ) );
  return clamp( c * mix( 1., ${f(GLOOM.dim)}, smoothstep( .03, .25, l ) * ( 1. - smoothstep( .6, 1., l ) ) ), 0., 1. );
}`);
if (!THREE.ShaderChunk.tonemapping_pars_fragment.includes('smoothstep( .45, .85')) console.warn('grade: тонова крива three змінилась');
export const WORLD_TONE = THREE.CustomToneMapping;
