/**
 * All GLSL lives here. Only the shared background scene is rendered:
 * a gradient backdrop and one feathered image/video plane.
 */

/* -------------------------------------------------------------------------- */
/*  Background gradient                                                       */
/* -------------------------------------------------------------------------- */

export const backdropFragmentShader = /* glsl */ `
  precision highp float;

  varying vec2 vUv;

  uniform vec3  uColorTop;
  uniform vec3  uColorBottom;
  uniform vec3  uAccent;
  uniform float uTime;
  uniform float uOpacity;

  void main() {
    vec3 col = mix(uColorBottom, uColorTop, smoothstep(0.0, 1.0, vUv.y));

    // soft central bloom
    float d = distance(vUv, vec2(0.5, 0.56));
    float glow = smoothstep(0.85, 0.0, d);
    col += uAccent * glow * 0.20;

    // top falloff keeps the HUD legible
    col *= 1.0 - 0.18 * smoothstep(0.72, 1.0, vUv.y);

    float grain = fract(sin(dot(vUv + fract(uTime * 0.02), vec2(12.9898, 78.233))) * 43758.5453);
    col += (grain - 0.5) * 0.02;

    gl_FragColor = vec4(col, uOpacity);
  }
`;

/* -------------------------------------------------------------------------- */
/*  Background plane (image or video)                                         */
/* -------------------------------------------------------------------------- */

export const subjectVertexShader = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const subjectFragmentShader = /* glsl */ `
  precision highp float;

  varying vec2 vUv;

  uniform sampler2D uImage;
  uniform float uOpacity;
  uniform vec3  uTint;

  void main() {
    vec3 col = texture2D(uImage, vUv).rgb;

    // highlights pick up the accent colour
    float luma = dot(col, vec3(0.299, 0.587, 0.114));
    col += uTint * smoothstep(0.55, 1.0, luma) * 0.06;

    // feather the plane edges so no hard rectangle ever appears
    float feather = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
    float mask = smoothstep(0.0, 0.05, feather);

    gl_FragColor = vec4(col, uOpacity * mask);
  }
`;
