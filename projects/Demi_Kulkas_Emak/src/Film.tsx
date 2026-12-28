import {ThreeCanvas} from '@remotion/three';
import {AbsoluteFill, Audio, Sequence, Series, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Overlay, type TimedChunk} from './components/Overlay';
import {S01, S02, S03, S04, S05, S06, S07, S08} from './scenes/act1';
import {S09, S10, S11, S12, S13, S14, S15, S16} from './scenes/act2';
import {S17, S18, S19, S20, S21, S22, S23, S24} from './scenes/act3';
import story from './story.json';
import subtitlesData from './subtitles.json';
import timeline from './timeline.json';

export const SCENES = [
  S01, S02, S03, S04, S05, S06, S07, S08,
  S09, S10, S11, S12, S13, S14, S15, S16,
  S17, S18, S19, S20, S21, S22, S23, S24,
];

export const totalFrames = timeline.lines.reduce((sum, l) => sum + l.duration, 0);

const subtitles = subtitlesData as TimedChunk[][];

// Jadwal SFX per scene persis sesuai tabel PRD (waktu dalam porsi durasi scene, volume 0.6).
const SFX_SCHEDULE: Array<Array<[string, number]>> = [
  [['pop', 0.6]],                              // 1
  [['jeglek', 0.3]],                           // 2
  [['tetes', 0.0]],                            // 3
  [['boing', 0.5]],                            // 4
  [['whoosh', 0.0]],                           // 5
  [['ting', 0.6]],                             // 6
  [['gagal', 0.4]],                            // 7
  [['whoosh', 0.0], ['pop', 0.5]],             // 8
  [['pop', 0.2], ['pop', 0.5], ['pop', 0.8]],  // 9
  [['ting', 0.6]],                             // 10
  [['whoosh', 0.0]],                           // 11
  [['pop', 0.1], ['pop', 0.25], ['pop', 0.4]], // 12
  [['ting', 0.5]],                             // 13
  [['byur', 0.65]],                            // 14
  [['byur', 0.4]],                             // 15
  [['boing', 0.3]],                            // 16
  [['ssst', 0.3], ['blubuk', 0.6]],            // 17
  [['whoosh', 0.6]],                           // 18
  [['blubuk', 0.1], ['ting', 0.75]],           // 19
  [['pop', 0.3]],                              // 20
  [['priit', 0.0], ['sorak', 0.2]],            // 21
  [['byur', 0.55], ['blubuk', 0.75]],          // 22
  [['menang', 0.0], ['sorak', 0.2]],           // 23
  [['jeglek', 0.2], ['tit', 0.45]],            // 24
];

const sumRange = (startIdx: number, endExclusive: number) =>
  timeline.lines.slice(startIdx, endExclusive).reduce((s, l) => s + l.duration, 0);

// Jadwal Musik Loop + Fade 15 frame saat ganti suasana persis sesuai PRD (Scene 24 hening = 0).
const MUSIC_BLOCKS = [
  {track: 'music/santai.wav', from: 0, dur: sumRange(0, 12), vol: 0.14},
  {track: 'music/licik.wav', from: sumRange(0, 12), dur: sumRange(12, 17), vol: 0.16},
  {track: 'music/santai.wav', from: sumRange(0, 17), dur: sumRange(17, 20), vol: 0.14},
  {track: 'music/lomba.wav', from: sumRange(0, 20), dur: sumRange(20, 23), vol: 0.18},
];

const EndingFadeOut = () => {
  const frame = useCurrentFrame();
  const fade = interpolate(frame, [Math.max(0, totalFrames - 10), totalFrames - 1], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return fade > 0 ? <AbsoluteFill style={{backgroundColor: '#000', opacity: fade, pointerEvents: 'none'}} /> : null;
};

export const Film = () => {
  const {width, height} = useVideoConfig();

  return (
    <AbsoluteFill style={{backgroundColor: '#000'}}>
      {/* 1 ThreeCanvas persisten di level atas -> 0 WebGL context teardown, 0 flickering antar scene */}
      <ThreeCanvas
        width={width}
        height={height}
        dpr={1}
        shadows
        gl={{preserveDrawingBuffer: true, antialias: true}}
        camera={{fov: 40, near: 0.25, far: 120, position: [0, 2.4, 10]}}
      >
        <Series>
          {SCENES.map((Scene, i) => {
            const t = timeline.lines[i];
            return (
              <Series.Sequence key={i} durationInFrames={t.duration} layout="none">
                <Scene d={t.duration} />
              </Series.Sequence>
            );
          })}
        </Series>
      </ThreeCanvas>

      {/* Musik Latar Loop dengan Fade 15 Frame */}
      {MUSIC_BLOCKS.map((b, idx) => (
        <Sequence key={idx} from={b.from} durationInFrames={b.dur}>
          <Audio
            src={staticFile(b.track)}
            loop
            volume={(f) => {
              const fadeIn = Math.min(1, f / 15);
              const fadeOut = Math.min(1, Math.max(0, b.dur - f) / 15);
              return b.vol * fadeIn * fadeOut;
            }}
          />
        </Sequence>
      ))}

      {/* Overlay 2D (Subtitle + Stiker) + SFX + Voice Over per Scene */}
      <Series>
        {SCENES.map((_, i) => {
          const t = timeline.lines[i];
          const line = story.lines[i];
          const audio = t.audio as string | null;
          const cues = SFX_SCHEDULE[i] ?? [];

          return (
            <Series.Sequence key={i} durationInFrames={t.duration}>
              <Overlay
                line={line}
                voFrames={t.voFrames}
                pad={timeline.pad}
                watermark={story.watermark}
                timedChunks={subtitles[i]}
              />

              {cues.map(([sfxName, portion], cIdx) => {
                const sfxFrom = Math.min(t.duration - 1, Math.max(0, Math.round(t.duration * portion)));
                return (
                  <Sequence key={cIdx} from={sfxFrom} durationInFrames={Math.max(1, t.duration - sfxFrom)}>
                    <Audio src={staticFile(`sfx/${sfxName}.wav`)} volume={0.6} />
                  </Sequence>
                );
              })}

              {audio ? (
                <Sequence from={timeline.pad}>
                  <Audio src={staticFile(audio)} volume={1} />
                </Sequence>
              ) : null}
            </Series.Sequence>
          );
        })}
      </Series>

      <EndingFadeOut />
    </AbsoluteFill>
  );
};
