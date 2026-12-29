import {
  Block,
  COLORS,
  FloorFrame,
  HexNode,
  Machine,
  MiniLabel,
  Stage,
  Wire,
} from '../engine';
import type { VisualProps } from '../registry';

const clamp = (step: number, max: number) => Math.max(0, Math.min(max, step));
const CAM = { pos: [10.4, 9, 10.2] as [number, number, number], target: [0, 0.45, 0.1] as [number, number, number], zoom: 47 };

/* ───────────────────────── 02 · Toolchain ───────────────────────── */

export function ToolchainVisual({ step, total, accent }: VisualProps) {
  const s = clamp(step, 3);
  const captions = [
    'A Blood package is a directory of files. Each file opens namespaces; there is no import block, and any definition is called by its full dotted path.',
    'blood check type-checks, checks ownership, failures and service wiring. blood test runs only the tests whose results could have changed.',
    'blood build produces a native executable, a library, or a WebAssembly module. blood run is the development shortcut that builds and executes.',
    'blood guide is the manual; blood map, blood show, blood lint and blood profile answer questions about names, callers, style and time.',
  ];
  return (
    <Stage
      accent={accent}
      step={step}
      total={total}
      caption={captions[s]}
      legend={[
        { label: 'source', tone: 'blue' },
        { label: 'check + test', tone: 'accent' },
        { label: 'artifact', tone: 'ok' },
        { label: 'inspect', tone: 'warn' },
      ]}
      camera={CAM}
    >
      <Machine
        pos={[-3.8, 0, -1.45]}
        size={[1.55, 0.7, 0.95]}
        label="main.blood"
        sub="namespace logscan"
        tone="accent"
        active={s === 0}
        dim={s > 0}
        status={s === 0 ? 'active' : 'idle'}
      />
      <Machine
        pos={[-4.15, 0, 0.85]}
        size={[1.55, 0.7, 0.95]}
        label="rates.blood"
        sub="namespace logscan.rates"
        tone="accent"
        active={s === 0}
        dim={s > 0}
        status={s === 0 ? 'active' : 'idle'}
      />
      <MiniLabel pos={[-3.95, 2.05, -0.3]} text="no import block" tone={s === 0 ? 'accent' : 'muted'} />
      <Wire from={[-2.95, 0.62, -1.32]} to={[-1.45, 0.82, -0.5]} active={s <= 1} bend={0.25} packets={1} />
      <Wire from={[-3.3, 0.62, 0.7]} to={[-1.45, 0.82, 0.1]} active={s <= 1} bend={0.25} packets={1} />

      <Machine
        pos={[-0.55, 0, -0.35]}
        size={[1.65, 1.0, 1.3]}
        label="blood check"
        sub="types · ownership · effects"
        active={s === 1}
        labelVisible={s <= 2}
      />
      <Machine
        pos={[1.65, 0, 0.95]}
        size={[1.5, 0.75, 1.05]}
        label="blood test"
        sub="only what changed"
        active={s === 1}
        visible={s >= 1}
        dim={s > 1}
        labelVisible={s <= 2}
      />
      <Wire from={[0.25, 0.8, 0.05]} to={[0.92, 0.65, 0.62]} active={s === 1} visible={s >= 1} bend={0.22} />
      <Wire from={[1.65, 0.78, 0.4]} to={[1.75, 0.8, -0.15]} active={s === 1} visible={s >= 1} bend={0.18} reverse />

      <Machine
        pos={[2.75, 0, -1.55]}
        size={[1.5, 0.85, 1.15]}
        label="blood build"
        sub="native · wasm · lib"
        active={s === 2}
        visible={s >= 2}
      />
      <HexNode
        pos={[4.2, 0, 0.05]}
        radius={0.55}
        height={0.45}
        label="artifact"
        sub="exe · .wasm · .a"
        tone="ok"
        active={s === 2}
        visible={s >= 2}
        labelVisible={s === 2}
      />
      <Wire from={[0.2, 0.95, 0.0]} to={[2.0, 0.82, -0.95]} active={s === 2} visible={s >= 2} bend={0.35} packets={1} />
      <Wire from={[3.45, 0.7, -1.1]} to={[3.85, 0.55, -0.35]} active={s === 2} visible={s >= 2} bend={0.3} />

      {/* Inspection tools at step 3 */}
      <Block pos={[-2.75, 0, 2.15]} size={[1.1, 0.55, 0.75]} color={COLORS.bodyDeep} visible={s === 3} active edgeColor={accent} />
      <MiniLabel pos={[-2.75, 0.95, 2.15]} text="blood guide" tone={s === 3 ? 'warn' : 'muted'} visible={s === 3} />
      <Block pos={[-1.3, 0, 2.35]} size={[1.1, 0.55, 0.75]} color={COLORS.bodyDeep} visible={s === 3} active edgeColor={accent} />
      <MiniLabel pos={[-1.3, 0.95, 2.35]} text="blood map" tone={s === 3 ? 'warn' : 'muted'} visible={s === 3} />
      <Block pos={[0.15, 0, 2.2]} size={[1.1, 0.55, 0.75]} color={COLORS.bodyDeep} visible={s === 3} active edgeColor={accent} />
      <MiniLabel pos={[0.15, 0.95, 2.2]} text="blood show" tone={s === 3 ? 'warn' : 'muted'} visible={s === 3} />
      <Block pos={[1.6, 0, 2.3]} size={[1.1, 0.55, 0.75]} color={COLORS.bodyDeep} visible={s === 3} active edgeColor={accent} />
      <MiniLabel pos={[1.6, 0.95, 2.3]} text="blood lint" tone={s === 3 ? 'warn' : 'muted'} visible={s === 3} />
      <Block pos={[3.05, 0, 2.15]} size={[1.1, 0.55, 0.75]} color={COLORS.bodyDeep} visible={s === 3} active edgeColor={accent} />
      <MiniLabel pos={[3.05, 0.95, 2.15]} text="blood profile" tone={s === 3 ? 'warn' : 'muted'} visible={s === 3} />
      <Wire from={[-0.55, 0.9, 0.35]} to={[-1.2, 0.7, 1.75]} active={s === 3} visible={s === 3} bend={0.25} packets={1} />
    </Stage>
  );
}

