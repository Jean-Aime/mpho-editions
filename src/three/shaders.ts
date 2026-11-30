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
  uniform vec3  uRimColor;
  uniform float uRimIntensity;
  uniform float uAberration;

  void main() {
    vec2 uv = vUv;

    // ---- wave geometry --------------------------------------------------
    float amp = mix(uAmpMin, uAmpMax, clamp(abs(uVelocity), 0.0, 1.0));
    float ampScale = amp / 0.028;

    float primary   = sin(vUv.x * 4.5 + uTime * 1.8) * 0.022 * ampScale;
    float secondary = cos(vUv.x * 11.0 - uTime * 2.7) * 0.008 * ampScale;
    float wave = primary + secondary;

    // analytic derivative, used as the refraction direction
    float dWave = (cos(vUv.x * 4.5 + uTime * 1.8) * 4.5 * 0.022
                 - sin(vUv.x * 11.0 - uTime * 2.7) * 11.0 * 0.008) * ampScale;
    dWave /= (4.5 * 0.022 + 11.0 * 0.008);

    float boundary = mix(-0.15, 1.15, clamp(uProgress, 0.0, 1.0)) + wave;
    float dist = vUv.y - boundary;
    float band = 1.0 - smoothstep(0.0, 0.14, abs(dist));

    // ---- refraction inside the turbulent band ---------------------------
    vec2 ruv = vec2(
      vUv.x + dWave * 0.045 * band * 0.45,
      vUv.y + dWave * 0.045 * band * 0.85
    );
    ruv = clamp(ruv, 0.001, 0.999);

    // ---- chromatic aberration -------------------------------------------
    float ab = band * uAberration;

    vec3 colOut;
    colOut.r = texture2D(uOutgoing, clamp(ruv + vec2(ab, 0.0), 0.0, 1.0)).r;
    colOut.g = texture2D(uOutgoing, ruv).g;
    colOut.b = texture2D(uOutgoing, clamp(ruv - vec2(ab, 0.0), 0.0, 1.0)).b;

    vec3 colIn;
    colIn.r = texture2D(uIncoming, clamp(ruv + vec2(ab, 0.0), 0.0, 1.0)).r;
    colIn.g = texture2D(uIncoming, ruv).g;
    colIn.b = texture2D(uIncoming, clamp(ruv - vec2(ab, 0.0), 0.0, 1.0)).b;

    float mask = smoothstep(boundary - uFeather, boundary + uFeather, vUv.y);
    vec3 col = mix(colIn, colOut, mask);

    float wipeActive = smoothstep(0.0, 0.06, uProgress) * (1.0 - smoothstep(0.94, 1.0, uProgress));

    // ---- mirrored surface reflection just below the meniscus ------------
    float below = (1.0 - smoothstep(0.0, 0.08, -dist)) * wipeActive;
    if (below > 0.001) {
      vec2 mirror = vec2(vUv.x, clamp(boundary * 2.0 - vUv.y, 0.0, 1.0));
      vec3 refl = (texture2D(uOutgoing, mirror).rgb + texture2D(uIncoming, mirror).rgb) * 0.5;
      col = mix(col, refl, 0.18 * below);
    }

    // ---- specular rim along the crest -----------------------------------
    float rim = 1.0 - smoothstep(0.0, 0.02, abs(dist));
    col += uRimColor * rim * uRimIntensity * wipeActive;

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
/*  Subject plane (image-first chapters)                                      */
/* -------------------------------------------------------------------------- */

export const subjectVertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uSway;

  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec3 p = position;
    // organic vertex sway: more movement toward the top of the plane
    p.z += sin(uv.x * 3.14159 + uTime * 0.55) * uSway * uv.y;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

export const subjectFragmentShader = /* glsl */ `
  precision highp float;

  varying vec2 vUv;

  uniform sampler2D uImage;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uReveal;
  uniform vec3  uTint;

  void main() {
    vec2 uv = vUv;

    // slow liquid distortion, keeps the still image feeling alive
    uv.x += sin(uv.y * 5.0 + uTime * 0.5) * 0.0016;
    uv.y += cos(uv.x * 4.0 - uTime * 0.42) * 0.0016;

    // gentle lens aberration toward the edges
    float edge = length((vUv - 0.5) * vec2(1.0, 1.0));
    float ca = smoothstep(0.22, 0.82, edge) * 0.0036;

    vec3 col;
    col.r = texture2D(uImage, clamp(uv + vec2(ca, 0.0), 0.0, 1.0)).r;
    col.g = texture2D(uImage, uv).g;
    col.b = texture2D(uImage, clamp(uv - vec2(ca, 0.0), 0.0, 1.0)).b;

    // highlights pick up the chapter accent
    float luma = dot(col, vec3(0.299, 0.587, 0.114));
    col += uTint * smoothstep(0.55, 1.0, luma) * 0.06;

    // feather the plane edges so no hard rectangle ever appears
    float feather = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
    float mask = smoothstep(0.0, 0.05, feather);

    // reveal wipe used when a chapter first arrives
    float reveal = smoothstep(uReveal - 0.08, uReveal + 0.08, vUv.y * 0.4 + (1.0 - abs(vUv.x - 0.5)) * 0.6);

    gl_FragColor = vec4(col, uOpacity * mask * mix(1.0, reveal, 0.0));
  }
`;

/* -------------------------------------------------------------------------- */
/*  Bioluminescent bokeh particles                                            */
/* -------------------------------------------------------------------------- */

export const particleVertexShader = /* glsl */ `
  attribute float aScale;
  attribute float aPhase;
  attribute float aSpeed;

  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uOpacity;
  uniform float uSize;

  varying float vAlpha;

  void main() {
    vec3 p = position;
    float span = 9.0;

    p.y = mod(p.y + uTime * aSpeed + span * 0.5, span) - span * 0.5;
    p.x += sin(uTime * 0.28 + aPhase) * 0.30;
    p.z += cos(uTime * 0.22 + aPhase) * 0.14;

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;

    gl_PointSize = uSize * aScale * uPixelRatio * (6.0 / max(-mv.z, 0.1));

    float edgeFade = smoothstep(4.6, 3.2, abs(p.y));
    vAlpha = edgeFade * uOpacity;
  }
`;

export const particleFragmentShader = /* glsl */ `
  precision highp float;

  varying float vAlpha;
  uniform vec3 uColor;

  void main() {
    vec2 centred = gl_PointCoord - 0.5;
    float d = length(centred);
    float a = smoothstep(0.5, 0.0, d);
    a = pow(a, 2.4);
    gl_FragColor = vec4(uColor, a * vAlpha);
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
