import * as THREE from 'three';

export interface FlameRig {
  group: THREE.Group;
  innerMaterial: THREE.ShaderMaterial;
  outerMaterial: THREE.ShaderMaterial;
  localLight: THREE.PointLight;
  update: (elapsed: number, halogenStrength: number, wireHeightNorm: number) => void;
  dispose: () => void;
}

const FLAME_NOISE_GLSL = /* glsl */ `
  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise2(p);
      p = p * 2.07 + vec2(1.7, 9.2);
      a *= 0.5;
    }
    return v;
  }
`;

export function createFlameRig(seedOffset = 0): FlameRig {
  const group = new THREE.Group();

  // Outer oxidizing mantle geometry (tapered teardrop cylinder, height 0.28 m)
  const outerHeight = 0.28;
  const outerGeo = new THREE.CylinderGeometry(0.002, 0.024, outerHeight, 32, 36, true);
  outerGeo.translate(0, outerHeight * 0.5, 0);

  // Shape outer geometry into a smooth Bunsen flame silhouette
  const posAttr = outerGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const y = posAttr.getY(i);
    const t = y / outerHeight; // 0 at base -> 1 at tip
    // Natural flame profile: slight bulge near 0.25, smooth taper to 1.0
    const profile =
      Math.pow(Math.sin(Math.min(1, t * 0.85 + 0.15) * Math.PI), 0.72) * (1.0 - t * 0.42);
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const baseR = 0.024 * (1 - t) + 0.002 * t;
    const scale = baseR > 0.0001 ? (0.026 * profile) / baseR : 1.0;
    posAttr.setX(i, x * scale);
    posAttr.setZ(i, z * scale);
  }
  outerGeo.computeVertexNormals();

  const outerMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSeed: { value: seedOffset },
      uHalogen: { value: 0 },
      uWireHeight: { value: 0.42 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uSeed;
      uniform float uHalogen;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying float vHeight;

      ${FLAME_NOISE_GLSL}

      void main() {
        vUv = uv;
        vHeight = uv.y;

        vec3 pos = position;
        float t = uTime * 3.4 + uSeed * 13.7;
        float h = uv.y;

        // Gentle organic flicker & upward convection wave
        float swayX = (fbm(vec2(h * 2.5 - t * 0.9, uSeed)) - 0.5) * 0.018 * pow(h, 1.3);
        float swayZ = (fbm(vec2(h * 2.5 - t * 0.85, uSeed + 4.1)) - 0.5) * 0.018 * pow(h, 1.3);

        // Slight flame plume widening when halogen copper chlorides volatilize
        float plumeBoost = 1.0 + uHalogen * 0.32 * smoothstep(0.25, 0.85, h);
        pos.x = pos.x * plumeBoost + swayX;
        pos.z = pos.z * plumeBoost + swayZ;
        pos.y += uHalogen * 0.028 * h;

        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSeed;
      uniform float uHalogen;
      uniform float uWireHeight;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying float vHeight;

      ${FLAME_NOISE_GLSL}

      void main() {
        float t = uTime * 4.2 + uSeed * 7.3;
        float h = vHeight;

        // Flowing turbulence along the flame
        float n1 = fbm(vec2(vUv.x * 5.0, h * 3.8 - t));
        float n2 = fbm(vec2(vUv.x * 8.0 + 3.1, h * 6.5 - t * 1.35));
        float turb = n1 * 0.65 + n2 * 0.35;

        // Soft volumetric edge falloff via view-space normal dot viewDir
        float ndotv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
        float edgeSoft = pow(ndotv, 1.15);

        // Vertical opacity envelope: crisp base above burner collar, wispy fade at tip
        float baseFade = smoothstep(0.0, 0.12, h);
        float tipFade = 1.0 - smoothstep(0.52, 0.98, h - (turb - 0.5) * 0.18);
        float alpha = edgeSoft * baseFade * tipFade * (0.42 + 0.32 * turb);

        // Natural reference Bunsen flame colors (saturated blue base -> soft violet-blue -> faint warm tip flicker)
        vec3 baseBlue = vec3(0.04, 0.36, 0.98);
        vec3 midBlue = vec3(0.12, 0.54, 0.98);
        vec3 outerViolet = vec3(0.32, 0.48, 0.96);
        vec3 warmTip = vec3(0.95, 0.62, 0.22);

        vec3 naturalColor = mix(baseBlue, midBlue, smoothstep(0.05, 0.45, h));
        naturalColor = mix(naturalColor, outerViolet, smoothstep(0.45, 0.82, h));
        float tipAmber = smoothstep(0.76, 0.97, h) * smoothstep(0.55, 0.85, turb) * 0.32;
        naturalColor = mix(naturalColor, warmTip, tipAmber);

        // Positive Beilstein green & blue-green coloration emerging from copper wire contact upward
        float halogenZone = smoothstep(uWireHeight - 0.10, uWireHeight + 0.12, h);
        float coreGreenMix = smoothstep(0.18, 0.72, h);

        vec3 tealEdge = vec3(0.00, 0.72, 0.68);   // Kékeszöld
        vec3 emeraldCore = vec3(0.00, 0.86, 0.32); // Élénk réz-halogenid zöld
        vec3 brightMint = vec3(0.18, 0.98, 0.56);  // Izzó belső lángmag

        vec3 greenFlame = mix(tealEdge, emeraldCore, edgeSoft * 0.75 + turb * 0.25);
        greenFlame = mix(greenFlame, brightMint, smoothstep(0.55, 0.92, edgeSoft) * (1.0 - coreGreenMix * 0.4));

        float greenBlend = uHalogen * halogenZone;
        vec3 finalColor = mix(naturalColor, greenFlame, greenBlend);

        // Boost opacity in flame core while preserving semi-transparent edges
        alpha = clamp(alpha * 1.15 + greenBlend * edgeSoft * tipFade * 0.35, 0.0, 0.88);

        if (alpha < 0.01) discard;
        gl_FragColor = vec4(finalColor * 1.15, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
  });

  const outerMesh = new THREE.Mesh(outerGeo, outerMaterial);
  outerMesh.renderOrder = 12;
  group.add(outerMesh);

  // Inner luminous reducing cone (tighter, bright cyan-blue cone inside lower half)
  const innerHeight = 0.105;
  const innerGeo = new THREE.CylinderGeometry(0.001, 0.013, innerHeight, 24, 20, true);
  innerGeo.translate(0, innerHeight * 0.5, 0);

  const innerMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSeed: { value: seedOffset },
      uHalogen: { value: 0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uSeed;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;

      void main() {
        vUv = uv;
        vec3 pos = position;
        float h = uv.y;
        float flutter = sin(uTime * 18.0 + h * 12.0 + uSeed) * 0.0012 * h;
        pos.x += flutter;
        pos.z += cos(uTime * 15.0 + h * 10.0 + uSeed) * 0.0012 * h;
        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uHalogen;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;

      void main() {
        float h = vUv.y;
        float ndotv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
        float coneShell = smoothstep(0.05, 0.7, ndotv);
        float vertical = smoothstep(0.0, 0.12, h) * (1.0 - smoothstep(0.65, 1.0, h));

        vec3 innerBlue = vec3(0.08, 0.56, 1.0);
        vec3 innerCyanTip = vec3(0.35, 0.88, 1.0);
        vec3 col = mix(innerBlue, innerCyanTip, h);
        // Subtle cyan-emerald tint only at the very tip of inner cone when halogen present
        col = mix(col, vec3(0.08, 0.92, 0.68), uHalogen * smoothstep(0.55, 1.0, h) * 0.45);

        float alpha = coneShell * vertical * 0.84;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col * 1.15, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
  });

  const innerMesh = new THREE.Mesh(innerGeo, innerMaterial);
  innerMesh.renderOrder = 13;
  group.add(innerMesh);

  // Subtle localized point light (strictly short range: 0.65 m so it illuminates only the burner nozzle & wire tip, never the whole room)
  const localLight = new THREE.PointLight(0x3b82f6, 0.55, 0.65, 2.0);
  localLight.position.set(0, 0.14, 0);
  group.add(localLight);

  const naturalLightColor = new THREE.Color(0x4b92ff);
  const greenLightColor = new THREE.Color(0x10e88a);

  const update = (elapsed: number, halogenStrength: number, wireHeightNorm: number) => {
    outerMaterial.uniforms.uTime.value = elapsed;
    outerMaterial.uniforms.uHalogen.value = halogenStrength;
    outerMaterial.uniforms.uWireHeight.value = wireHeightNorm;

    innerMaterial.uniforms.uTime.value = elapsed;
    innerMaterial.uniforms.uHalogen.value = halogenStrength;

    // Gentle local light flicker & localized color shift on nearby metal only
    const flicker = 0.92 + Math.sin(elapsed * 22.0 + seedOffset) * 0.05 + Math.cos(elapsed * 13.7) * 0.03;
    localLight.color.copy(naturalLightColor).lerp(greenLightColor, halogenStrength * 0.85);
    localLight.intensity = (0.48 + halogenStrength * 0.45) * flicker;
  };

  const dispose = () => {
    outerGeo.dispose();
    outerMaterial.dispose();
    innerGeo.dispose();
    innerMaterial.dispose();
  };

  return {
    group,
    innerMaterial,
    outerMaterial,
    localLight,
    update,
    dispose,
  };
}
