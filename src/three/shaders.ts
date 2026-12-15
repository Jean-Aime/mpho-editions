/**
 * All GLSL lives here. Parameter values are mirrored from
 * `experienceConfig.ts` so content can change without touching shaders.
 */

/* -------------------------------------------------------------------------- */
/*  Full-screen quad (transition composite)                                   */
/* -------------------------------------------------------------------------- */

export const transitionVertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

export const transitionFragmentShader = /* glsl */ `
  precision highp float;

  varying vec2 vUv;

  uniform sampler2D uOutgoing;
  uniform sampler2D uIncoming;
  uniform float uProgress;
  uniform float uTime;
  uniform float uVelocity;
  uniform float uAspect;
  uniform float uAmpMin;
  uniform float uAmpMax;
  uniform float uFeather;

  void main() {
    // Wavy bottom-to-top reveal. The two scenes stay untouched on their side
    // of the waterline: no rim light, reflection or colour fringing.
    float amp = mix(uAmpMin, uAmpMax, clamp(abs(uVelocity), 0.0, 1.0));
    float ampScale = amp / 0.028;

    float primary   = sin(vUv.x * 4.5 + uTime * 1.8) * 0.022 * ampScale;
    float secondary = cos(vUv.x * 11.0 - uTime * 2.7) * 0.008 * ampScale;
    float wave = primary + secondary;

    float boundary = mix(-0.15, 1.15, clamp(uProgress, 0.0, 1.0)) + wave;
    float mask = smoothstep(boundary - uFeather, boundary + uFeather, vUv.y);
    vec3 col = mix(
      texture2D(uIncoming, vUv).rgb,
      texture2D(uOutgoing, vUv).rgb,
      mask
    );

    // ---- grain + vignette ------------------------------------------------
    float grain = fract(sin(dot(vUv + fract(uTime * 0.017), vec2(12.9898, 78.233))) * 43758.5453);
    col += (grain - 0.5) * 0.013;

    vec2 centred = (vUv - 0.5) * vec2(uAspect, 1.0);
    col *= 1.0 - 0.16 * smoothstep(0.45, 1.15, length(centred));

    gl_FragColor = vec4(col, 1.0);
  }
`;

/* -------------------------------------------------------------------------- */
/*  In-scene backdrop gradient (rendered into each render target)             */
/* -------------------------------------------------------------------------- */

export const backdropVertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

export const backdropFragmentShader = /* glsl */ `
  precision highp float;

  varying vec2 vUv;

  uniform vec3  uColorTop;
  uniform vec3  uColorBottom;
  uniform vec3  uAccent;
  uniform vec3  uHorizon;
  uniform float uHorizonOn;
  uniform float uLight;
  uniform float uTime;
  uniform float uOpacity;

  void main() {
    vec3 col = mix(uColorBottom, uColorTop, smoothstep(0.0, 1.0, vUv.y));

    // soft central bloom
    float d = distance(vUv, vec2(0.5, 0.56));
    float glow = smoothstep(0.85, 0.0, d);
    col += uAccent * glow * mix(0.20, 0.07, step(0.5, uLight));

    // top falloff keeps the HUD legible
    col *= 1.0 - 0.18 * smoothstep(0.72, 1.0, vUv.y);

    // undulating liquid horizon (chapter 5)
    if (uHorizonOn > 0.5) {
      float h = 0.18
        + sin(vUv.x * 5.0 + uTime * 0.9) * 0.012
        + sin(vUv.x * 12.0 - uTime * 1.5) * 0.005;

      float under = 1.0 - smoothstep(h - 0.0035, h + 0.0035, vUv.y);
      vec3 horizon = mix(uHorizon * 0.55, uHorizon * 1.15, smoothstep(0.0, 0.19, vUv.y));
      col = mix(col, horizon, under);

      // warm champagne-gold specular rim on the liquid horizon
      float rim = 1.0 - smoothstep(0.0, 0.012, abs(vUv.y - h));
      col += vec3(0.88, 0.78, 0.58) * rim * 0.30;
    }

    float grain = fract(sin(dot(vUv + fract(uTime * 0.02), vec2(12.9898, 78.233))) * 43758.5453);
    col += (grain - 0.5) * 0.02;

    gl_FragColor = vec4(col, uOpacity);
  }
`;

/* -------------------------------------------------------------------------- */
/*  Subject plane (image or video chapters)                                   */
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

    // highlights pick up the chapter accent
    float luma = dot(col, vec3(0.299, 0.587, 0.114));
    col += uTint * smoothstep(0.55, 1.0, luma) * 0.06;

    // feather the plane edges so no hard rectangle ever appears
    float feather = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
    float mask = smoothstep(0.0, 0.05, feather);

    gl_FragColor = vec4(col, uOpacity * mask);
  }
`;

/* -------------------------------------------------------------------------- */
/*  Soft additive glow (macro blink / core pulse)                             */
/* -------------------------------------------------------------------------- */

export const glowFragmentShader = /* glsl */ `
  precision highp float;

  varying vec2 vUv;
  uniform vec3 uColor;
  uniform float uIntensity;

  void main() {
    float d = length(vUv - 0.5);
    float a = smoothstep(0.5, 0.02, d);
    a = pow(a, 2.6);
    gl_FragColor = vec4(uColor * uIntensity, a * uIntensity);
  }
`;
