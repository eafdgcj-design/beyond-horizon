import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing';
import type { Quality } from '../game/state';
import { QUALITY } from '../game/quality';

export function Effects({ quality }: { quality: Quality }) {
  const profile = QUALITY[quality];
  if (!profile.bloom) {
    return (
      <EffectComposer>
        <Vignette eskil={false} offset={0.22} darkness={0.72} />
      </EffectComposer>
    );
  }
  return (
    <EffectComposer>
      <Bloom intensity={quality === 'high' ? 0.62 : 0.45} luminanceThreshold={0.62} luminanceSmoothing={0.25} mipmapBlur />
      <Vignette eskil={false} offset={0.22} darkness={0.78} />
    </EffectComposer>
  );
}
