import {Composition} from 'remotion';
import {CharacterSheet} from './components/CharacterSheet';
import {Film, totalFrames} from './Film';
import timeline from './timeline.json';

export const Root = () => (
  <>
    <Composition id="Film" component={Film} width={1080} height={1920} fps={timeline.fps} durationInFrames={totalFrames} />
    <Composition id="CharacterSheet" component={CharacterSheet} width={1600} height={1120} fps={30} durationInFrames={30} />
  </>
);
