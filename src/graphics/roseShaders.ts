import * as THREE from 'three';

export const ROSE_VERTEX_SHADER = /* glsl */ `
  attribute vec4 aUvRect;
  attribute vec4 aScatterPosScale;
  attribute vec4 aBudPosAspect;
  attribute vec4 aBudRot;
  attribute vec4 aBloomPosLayer;
  attribute vec4 aBloomRot;
  attribute vec4 aColorPart;
  attribute vec4 aBudColorSeed;
  attribute vec2 aTiming;
  attribute float aLang;
  uniform float uSelLang;
  uniform float uSelTime;

  uniform float uTime;
  uniform float uGatherProgress;
  uniform float uStemProgress;
  uniform float uBloomProgress;
  uniform float uFallActive;

  varying vec2 vUv;
  varying vec2 vUvFlip;
  varying vec3 vColor;
  varying vec3 vBudColor;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying float vAlpha;
  varying float vLayerIndex;
  varying float vPartType;
  varying float vGatherFactor;
  varying float vSel;

  float quintic(float t) {
    t = clamp(t, 0.0, 1.0);
    return t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
  }

  vec3 rotateByQuat(vec3 v, vec4 q) {
    vec3 t = 2.0 * cross(q.xyz, v);
    return v + q.w * t + cross(q.xyz, t);
  }

  vec4 slerpQuat(vec4 q1, vec4 q2, float t) {
    float dotVal = dot(q1, q2);
    vec4 q2Adj = dotVal < 0.0 ? -q2 : q2;
    dotVal = abs(dotVal);
    if (dotVal > 0.9995) {
      return normalize(mix(q1, q2Adj, t));
    }
    float theta0 = acos(clamp(dotVal, -1.0, 1.0));
    float theta = theta0 * t;
    float sinTheta = sin(theta);
    float sinTheta0 = sin(theta0);
    float s0 = cos(theta) - dotVal * sinTheta / sinTheta0;
    float s1 = sinTheta / sinTheta0;
    return normalize(s0 * q1 + s1 * q2Adj);
  }

  vec4 quatMul(vec4 a, vec4 b) {
    return vec4(a.w * b.xyz + b.w * a.xyz + cross(a.xyz, b.xyz), a.w * b.w - dot(a.xyz, b.xyz));
  }

  void main() {
    // ---------- loose petals drifting down ----------
    if (aColorPart.w > 3.5) {
      float phase = aTiming.x;
      float pseed = aTiming.y;
      float cycle = fract(uTime / 15.0 + phase);
      float f = cycle / 0.62;                 // falls during 62% of its cycle, rests hidden the rest
      vec3 start = aBudPosAspect.xyz;
      vec3 outward = normalize(vec3(start.x, 0.0, start.z) + vec3(1e-4));
      float ff = clamp(f, 0.0, 1.0);
      // slow at first as it lets go, then a steady flutter down
      vec3 c = start;
      c.y -= 6.2 * ff * ff * (1.6 - 0.6 * ff) * 0.62;
      c += outward * (0.08 + 0.32 * ff);
      c.x += sin(ff * 7.0 + pseed * 12.0) * 0.32 * ff;
      c.z += cos(ff * 5.3 + pseed * 7.0) * 0.3 * ff + 0.35 * ff;
      // tumble around its own axis plus a leaf-like rocking
      float ang = ff * (4.5 + 3.0 * pseed) + pseed * 6.2832;
      vec3 ax = normalize(aScatterPosScale.xyz + vec3(1e-4));
      vec4 tumble = vec4(ax * sin(ang * 0.5), cos(ang * 0.5));
      float rock = sin(ff * 11.0 + pseed * 5.0) * 0.5 * ff;
      vec4 rockQ = vec4(sin(rock * 0.5), 0.0, 0.0, cos(rock * 0.5));
      vec4 pq = quatMul(tumble, rockQ);
      vec3 p = c + rotateByQuat(aBloomPosLayer.xyz, pq);
      vec4 q = quatMul(pq, aBloomRot);

      float qH = aScatterPosScale.w;
      float qW = qH * aBudPosAspect.w;
      vec3 quad = rotateByQuat(vec3(position.x * qW, position.y * qH, 0.0), q);
      vec4 wp = modelMatrix * vec4(p + quad, 1.0);
      vWorldPos = wp.xyz;
      vWorldNormal = normalize(mat3(modelMatrix) * rotateByQuat(vec3(0.0, 0.0, 1.0), q));
      float uvY = mix(aUvRect.y, aUvRect.w, uv.y);
      vUv = vec2(mix(aUvRect.x, aUvRect.z, uv.x), uvY);
      vUvFlip = vec2(mix(aUvRect.z, aUvRect.x, uv.x), uvY);
      vColor = aColorPart.rgb;
      vBudColor = aColorPart.rgb;
      vLayerIndex = 1.0;
      vPartType = aColorPart.w;
      vGatherFactor = 1.0;
      vSel = 0.0;
      vAlpha = uFallActive * smoothstep(0.0, 0.05, f) * (1.0 - smoothstep(0.85, 1.0, f)) * step(f, 1.0);
      gl_Position = projectionMatrix * viewMatrix * wp;
      return;
    }

    vec3 aScatterPos = aScatterPosScale.xyz;
    float aQuadScale = aScatterPosScale.w;
    vec3 aBudPos = aBudPosAspect.xyz;
    float aAspect = aBudPosAspect.w;
    vec3 aBloomPos = aBloomPosLayer.xyz;
    float aLayerIndex = aBloomPosLayer.w;
    vec3 aColor = aColorPart.rgb;
    float aPartType = aColorPart.w;
    vec3 aBudColor = aBudColorSeed.rgb;
    float aSeed = aBudColorSeed.w;
    float aGatherDelay = aTiming.x;
    float aBloomDelay = aTiming.y;

    float vCoord = mix(aUvRect.y, aUvRect.w, uv.y);
    vUv = vec2(mix(aUvRect.x, aUvRect.z, uv.x), vCoord);
    vUvFlip = vec2(mix(aUvRect.z, aUvRect.x, uv.x), vCoord);

    vColor = aColor;
    vBudColor = aBudColor;
    vLayerIndex = aLayerIndex;
    vPartType = aPartType;

    bool isPetal = aPartType < 0.5;
    bool isSepal = abs(aPartType - 1.0) < 0.2;
    bool isLeaf = aPartType > 2.5;

    float gatherT = 1.0;
    float bloomT = 0.0;

    if (isPetal) {
      gatherT = quintic((uGatherProgress - aGatherDelay * 0.72) / 0.28);
      // Cohesive petal-by-petal cascade: each petal moves as one living unit over a crisp 0.22 window
      bloomT = quintic((uBloomProgress - aBloomDelay) / 0.22);
    } else if (isSepal) {
      gatherT = quintic((uStemProgress - (aGatherDelay - 0.45) * 0.85) / 0.45);
      bloomT = quintic((uBloomProgress - aBloomDelay * 0.45) / 0.55);
    } else if (isLeaf) {
      gatherT = quintic((uStemProgress - (aGatherDelay - 0.50) * 0.85) / 0.48);
      bloomT = quintic(clamp(gatherT * 0.92 + uBloomProgress * 0.08, 0.0, 1.0));
    } else {
      gatherT = quintic((uStemProgress - (aGatherDelay - 0.38) * 0.82) / 0.36);
      bloomT = 1.0;
    }

    vGatherFactor = gatherT;

    vec3 targetPos = mix(aBudPos, aBloomPos, bloomT);
    vec4 targetQuat = slerpQuat(aBudRot, aBloomRot, bloomT);

    if (isPetal) {
      vec3 radDir = normalize(vec3(aBloomPos.x, 0.0, aBloomPos.z) + vec3(0.0001, 0.0, 0.0001));
      float arc = sin(bloomT * 3.14159265) * 0.10 * (0.25 + 0.75 * aLayerIndex);
      float lift = sin(bloomT * 3.14159265) * 0.16 * aLayerIndex;
      targetPos += radDir * arc + vec3(0.0, lift, 0.0);
    }

    float swirlAngle = (1.0 - gatherT) * (1.1 + aSeed * 1.45);
    float cS = cos(swirlAngle);
    float sS = sin(swirlAngle);
    vec3 swirledScatter = vec3(
      aScatterPos.x * cS - aScatterPos.z * sS,
      aScatterPos.y + sin((1.0 - gatherT) * 3.14159) * (aSeed - 0.5) * 0.55,
      aScatterPos.x * sS + aScatterPos.z * cS
    );

    if (!isPetal && !isSepal && !isLeaf) {
      swirledScatter = mix(aBudPos, aScatterPos * 0.25 + vec3(0.0, -0.25, 0.0), 0.32);
    }

    vec3 pos = mix(swirledScatter, targetPos, gatherT);

    vec4 scatterQuat = vec4(0.0, 0.0, sin((aSeed - 0.5) * 0.15), cos((aSeed - 0.5) * 0.15));
    vec4 quat = slerpQuat(scatterQuat, targetQuat, smoothstep(0.18, 0.95, gatherT));

    float liveAmp = smoothstep(0.4, 1.0, gatherT);
    if (isPetal) {
      float breath = sin(uTime * 1.15 + aLayerIndex * 3.2 + aSeed * 4.0) * 0.012 * (0.25 + 0.75 * bloomT);
      vec3 outDir = normalize(vec3(pos.x, 0.15, pos.z) + vec3(0.0001));
      pos += outDir * breath * liveAmp;
      pos.y += cos(uTime * 0.9 + aSeed * 6.28) * 0.007 * liveAmp;
    } else {
      float stemSway = sin(uTime * 0.75 + pos.y * 0.4) * 0.015 * smoothstep(-0.2, -3.2, pos.y);
      pos.x += stemSway * liveAmp;
      if (isLeaf) {
        pos.y += sin(uTime * 1.05 + aSeed * 5.0) * 0.012 * liveAmp;
      }
    }

    // Gentle foreground scale boost during cosmic gather (restrained so center never blobs)
    float scatterScaleBoost = isPetal ? mix(1.45, 1.0, gatherT) : mix(0.65, 1.0, gatherT);
    // tapped language: its words swell and pulse softly
    vSel = (uSelLang >= 0.0 && abs(aLang - uSelLang) < 0.5) ? 1.0 : 0.0;
    float selAge = uTime - uSelTime;
    float pop = vSel * (0.55 * exp(-selAge * 3.0) + 0.35 + 0.1 * sin(uTime * 4.0));
    float qH = aQuadScale * scatterScaleBoost * (1.0 + pop);
    float qW = qH * aAspect;

    vec3 localQuad = vec3(position.x * qW, position.y * qH, 0.0);
    vec3 rotatedQuad = rotateByQuat(localQuad, quat);
    vec3 finalLocalPos = pos + rotatedQuad;

    vec3 localNormal = rotateByQuat(vec3(0.0, 0.0, 1.0), quat);

    vec4 worldPos = modelMatrix * vec4(finalLocalPos, 1.0);
    vWorldPos = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * localNormal);

    // nudge highlighted words toward the viewer so they sit on top
    vec3 toCam = normalize(cameraPosition - vWorldPos);
    vWorldPos += toCam * 0.03 * vSel;

    if (isPetal) {
      vAlpha = smoothstep(0.0, 0.18, gatherT) * mix(0.72, 1.0, gatherT);
    } else {
      vAlpha = smoothstep(0.02, 0.35, gatherT);
    }

    gl_Position = projectionMatrix * viewMatrix * vec4(vWorldPos, 1.0);
  }
`;

export const ROSE_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uAtlas;
  uniform float uBloomProgress;
  uniform float uMacroDim;
  uniform float uTime;

  varying vec2 vUv;
  varying vec2 vUvFlip;
  varying vec3 vColor;
  varying vec3 vBudColor;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying float vAlpha;
  varying float vLayerIndex;
  varying float vPartType;
  varying float vGatherFactor;
  varying float vSel;
  uniform float uSelLang;

  void main() {
    // Un-mirror backfaces so underside petals & stems always read left-to-right
    vec2 sampleUv = gl_FrontFacing ? vUv : vUvFlip;
    float mask = texture2D(uAtlas, sampleUv).a;
    if (mask < 0.22 || vAlpha < 0.02) discard;

    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    vec3 nrm = normalize(vWorldNormal);
    if (dot(nrm, viewDir) < 0.0) nrm = -nrm; // two-sided petals
    float ndotv = abs(dot(nrm, viewDir));

    // Soft studio lighting: key light from upper-front-right, cool fill, and
    // light shining *through* thin petals (subsurface glow) when seen from behind.
    vec3 keyDir = normalize(vec3(-0.8, 0.65, 0.45)); // side light: one side glows, the other falls into shade
    float key = max(dot(nrm, keyDir), 0.0);
    float wrap = max((dot(nrm, keyDir) + 0.45) / 1.45, 0.0);
    float transmit = pow(max(dot(-viewDir, keyDir), 0.0), 2.0) * (1.0 - ndotv);
    float lit = 0.14 + 1.05 * pow(wrap, 1.6) + 0.45 * key * key; // deeper shadows, brighter highlights
    // the bottom of the cup sits in the shade of the petals above it
    float heightAO = vPartType > 3.5 ? 1.0 : mix(0.42, 1.1, smoothstep(-0.45, 0.95, vWorldPos.y));
    float fresnel = pow(1.0 - ndotv, 1.85);

    bool isPetal = vPartType < 0.5 || vPartType > 3.5; // falling petals shade like petals
    vec3 baseCol = vColor;

    if (isPetal) {
      float matureBlend = smoothstep(0.08, 0.72, uBloomProgress);
      baseCol = mix(vBudColor, vColor, matureBlend);

      // Preserve rich glowing crimson spiral heart -> luminous blush on outer petals
      float coreDepth = mix(0.92, 1.06, smoothstep(0.0, 0.88, vLayerIndex));
      baseCol *= coreDepth;
      baseCol += vec3(0.16, 0.09, 0.12) * fresnel * (0.4 + 0.6 * vLayerIndex);
      // deeper petals sit in shadow (ambient occlusion inside the cup)
      float occl = mix(0.72, 1.0, smoothstep(0.0, 0.7, vLayerIndex));
      baseCol = baseCol * lit * occl * heightAO * 1.22 + vColor * vec3(1.0, 0.45, 0.55) * transmit * 0.55;
    } else {
      baseCol = baseCol * 1.55 * (0.85 + 0.35 * wrap) + vec3(0.08, 0.24, 0.17) * fresnel;
    }

    // Distance-based macro separation without blowing out foreground text
    float camDist = length(cameraPosition - vWorldPos);
    float macroNearBoost = 1.0 + 0.18 * (1.0 - smoothstep(0.55, 2.0, camDist));
    float depthFalloff = mix(1.0, smoothstep(7.0, 1.35, camDist) * 0.65 + 0.35, uMacroDim);

    float gatherGlow = (1.0 - vGatherFactor) * 0.18;
    vec3 finalCol = baseCol * macroNearBoost * depthFalloff + baseCol * gatherGlow;

    // Soft anti-aliased stroke coverage while writing depth cleanly
    float strokeAlpha = smoothstep(0.22, 0.72, mask);
    float outAlpha = strokeAlpha * vAlpha * (isPetal ? 0.92 : 0.95);
    if (outAlpha < 0.02) discard;

    // when a language is selected: its words glow warm white-gold, the rest dims a little
    if (uSelLang >= 0.0) {
      finalCol = mix(finalCol * 0.55, vec3(1.0, 0.93, 0.78) * 1.35, vSel);
      outAlpha = max(outAlpha, vSel * strokeAlpha);
    }
    gl_FragColor = vec4(finalCol, outAlpha);
  }
`;

export function createRoseMaterial(atlasTexture: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uAtlas: { value: atlasTexture },
      uTime: { value: 0 },
      uGatherProgress: { value: 0 },
      uStemProgress: { value: 0 },
      uBloomProgress: { value: 0 },
      uMacroDim: { value: 0 },
      uSelLang: { value: -1 },
      uSelTime: { value: 0 },
      uFallActive: { value: 0 },
    },
    vertexShader: ROSE_VERTEX_SHADER,
    fragmentShader: ROSE_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: true,
    depthTest: true,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
  });
}
