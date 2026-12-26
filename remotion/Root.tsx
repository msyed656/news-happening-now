// News Happening Now compositions. Each story passes its own timeline as inputProps (kit/render.ts).
import React from 'react';
import { Composition } from 'remotion';
import { CanvasNews, CanvasBright } from './Canvas';
import { PosterNews } from './Poster';
import { StudioNews } from './Studio';
import { AtlasNews } from './Atlas';
import { ExplainerNews } from './Explainer';
const sample: any = { fps: 30, total: 5, width: 1080, height: 1920, scenes: [], cues: {}, sources: [], date: '', region: '' };
const comps: [string, any][] = [['canvas', CanvasNews], ['canvas-bright', CanvasBright], ['poster', PosterNews], ['studio', StudioNews], ['atlas', AtlasNews], ['explainer', ExplainerNews]];
export const Root: React.FC = () => (
  <>
    {comps.map(([id, C]) => (
      <Composition key={id} id={id} component={C} width={1080} height={1920} fps={30} durationInFrames={150}
        defaultProps={{ timeline: sample }} calculateMetadata={({ props }: any) => ({ durationInFrames: Math.max(1, Math.ceil(props.timeline.total * 30)), width: props.timeline.width || 1080, height: props.timeline.height || 1920 })} />
    ))}
  </>
);
