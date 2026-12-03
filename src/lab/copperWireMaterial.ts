import * as THREE from 'three';

export interface CopperWireShaderHandle {
  material: THREE.MeshStandardMaterial;
  updateState: (oxideAmount: number, heatGlow: number, sampleSheen: number) => void;
}

/**
 * Creates a PBR MeshStandardMaterial for the copper wire that preserves
 * full RoomEnvironment metallic reflections while smoothly transitioning
 * the heated spiral tip from pure reddish metallic copper into a matte
 * black CuO layer with realistic thermal glow inside the flame.
 */
export function createCopperWireMaterial(): CopperWireShaderHandle {
  const uniforms = {
    uOxide: { value: 0 },
    uHeatGlow: { value: 0 },
    uSampleSheen: { value: 0 },
  };

  const material = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#d97145'),
    metalness: 0.94,
    roughness: 0.22,
    envMapIntensity: 1.25,
  });

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uOxide = uniforms.uOxide;
    shader.uniforms.uHeatGlow = uniforms.uHeatGlow;
    shader.uniforms.uSampleSheen = uniforms.uSampleSheen;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vLocalWirePos;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vLocalWirePos = position;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uOxide;
        uniform float uHeatGlow;
        uniform float uSampleSheen;
        varying vec3 vLocalWirePos;

        float wireMask(vec3 p) {
          // Tip spiral starts around x = 0.085 and extends to x = 0.165 in local wire space
          float along = smoothstep(0.068, 0.112, p.x);
          // Organic heat-zone modulation
          float ripple = sin(p.x * 95.0 + p.y * 120.0) * 0.04;
          return clamp(along + ripple * along, 0.0, 1.0);
        }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float tipZone = wireMask(vLocalWirePos);
        float oxideMask = tipZone * uOxide;
        // Pure metallic copper vs matte black CuO coating
        vec3 blackOxide = vec3(0.032, 0.030, 0.036);
        diffuseColor.rgb = mix(diffuseColor.rgb, blackOxide, oxideMask);
        // Subtle transition iridescence/tarnish band right at the heat boundary
        float tarnishBand = smoothstep(0.15, 0.45, tipZone) * (1.0 - smoothstep(0.45, 0.80, tipZone)) * uOxide;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.28, 0.12, 0.09), tarnishBand * 0.65);`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float rMask = wireMask(vLocalWirePos) * uOxide;
        roughnessFactor = mix(roughnessFactor, 0.86, rMask);
        // Slight glistening film when virtual liquid sample is applied
        roughnessFactor = mix(roughnessFactor, 0.28, wireMask(vLocalWirePos) * uSampleSheen * 0.7);`
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
        float mMask = wireMask(vLocalWirePos) * uOxide;
        metalnessFactor = mix(metalnessFactor, 0.12, mMask);`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float hMask = smoothstep(0.092, 0.135, vLocalWirePos.x);
        vec3 incandescence = vec3(1.15, 0.30, 0.05) * hMask * uHeatGlow;
        totalEmissiveRadiance += incandescence;`
      );
  };

  material.customProgramCacheKey = () => 'copper-wire-beilstein-v1';

  return {
    material,
    updateState: (oxideAmount: number, heatGlow: number, sampleSheen: number) => {
      uniforms.uOxide.value = oxideAmount;
      uniforms.uHeatGlow.value = heatGlow;
      uniforms.uSampleSheen.value = sampleSheen;
    },
  };
}
