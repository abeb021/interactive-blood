import {
  Block,
  COLORS,
  FloorFrame,
  HexNode,
  Machine,
  MiniLabel,
  Stage,
  Store,
  Wire,
} from '../engine';
import type { VisualProps } from '../registry';

const clamp = (step: number, max: number) => Math.max(0, Math.min(max, step));
const CAM = { pos: [10.4, 9, 10.2] as [number, number, number], target: [0, 0.45, 0.1] as [number, number, number], zoom: 47 };

/* ───────────────────────── 10 · Services ───────────────────────── */

export function ServicesVisual({ step, total, accent }: VisualProps) {
  const s = clamp(step, 3);
  const captions = [
    'A function lists outside services in needs. Without std.sys.Fs, calling read_text is a service_wiring compile error before anything runs.',
    'A service lists operations; a layer implements them. Functions call the service by name, and provide installs whichever layer the current block wants.',
    'Standard services come with test layers: MemFs for the file system, Clock.Fixed or Clock.Test for time, Stdio.Capture for output. Each provide starts fresh state.',
    'A layer can wrap the layer beneath it, changing some operations and forwarding the rest with ..; bundles group layers under one name.',
  ];
  return (
    <Stage
      accent={accent}
      step={step}
      total={total}
      caption={captions[s]}
      legend={[
        { label: 'caller', tone: 'blue' },
        { label: 'service / layer', tone: 'accent' },
        { label: 'test double', tone: 'ok' },
        { label: 'real layer', tone: 'warn' },
      ]}
      camera={CAM}
    >
      {s === 0 && (
        <>
          <Machine pos={[-3.7, 0, 0.1]} size={[1.55, 0.85, 1.15]} label="page_size()" sub="needs { std.sys.Fs }" tone="accent" active status="active" />
          <Wire from={[-2.85, 0.7, 0.1]} to={[-1.45, 0.78, 0.1]} active bend={0.28} packets={2} />
          <Machine pos={[-0.35, 0, 0.1]} size={[1.65, 1.0, 1.3]} label="std.sys.Fs" sub="read_text · write_text" active status="active" />
          <Block pos={[2.6, 0, -1.45]} size={[1.65, 0.7, 1.0]} color={COLORS.bodyDeep} edgeColor={COLORS.ok} visible>
            <mesh position={[0, 0.5, 0]}>
              <boxGeometry args={[1.0, 0.05, 0.06]} />
              <meshBasicMaterial color={COLORS.ok} />
            </mesh>
          </Block>
          <MiniLabel pos={[2.6, 1.2, -1.45]} text="MemFs · test layer" tone="ok" />
          <Block pos={[2.75, 0, 1.45]} size={[1.65, 0.7, 1.0]} color={COLORS.bodyDeep} edgeColor={COLORS.warn} visible>
            <mesh position={[0, 0.5, 0]}>
              <boxGeometry args={[1.0, 0.05, 0.06]} />
              <meshBasicMaterial color={COLORS.warn} />
            </mesh>
          </Block>
          <MiniLabel pos={[2.75, 1.2, 1.45]} text="SystemFs · real layer" tone="warn" />
          <Wire from={[0.6, 0.75, -0.1]} to={[1.65, 0.65, -1.15]} active={false} bend={-0.25} packets={0} />
          <Wire from={[0.6, 0.55, 0.45]} to={[1.7, 0.55, 1.15]} active={false} bend={0.3} packets={0} />
          <MiniLabel pos={[0.75, 2.05, 0.15]} text="one call · whichever layer is installed" tone="accent" />
        </>
      )}

      {s === 1 && (
        <>
          <Machine pos={[-3.65, 0, 0.5]} size={[1.5, 0.8, 1.15]} label="in_usd(amount, currency)" sub="needs { Rates }" tone="accent" active status="active" />
          <HexNode pos={[-0.65, 0, 0.15]} radius={0.82} height={0.62} label="service Rates" sub="fn usd_per(currency) -> f64" active />
          <Wire from={[-2.9, 0.7, 0.35]} to={[-1.5, 0.72, 0.2]} active bend={0.25} packets={2} />
          <Machine pos={[2.65, 0, -1.2]} size={[1.55, 0.9, 1.1]} label="layer Rates.Table" sub="EUR → 1.25 · else 1.0" tone="ok" active status="active" />
          <Wire from={[0.05, 0.6, -0.25]} to={[1.65, 0.68, -1.0]} active bend={-0.28} packets={2} />
          <Block pos={[2.85, 0, 1.55]} size={[1.55, 0.65, 0.95]} color={COLORS.bodyDeep} edgeColor={COLORS.edge} />
          <MiniLabel pos={[2.85, 1.1, 1.55]} text="live rates layer · another day" tone="muted" />
          <MiniLabel pos={[2.8, 2.05, 0.2]} text="provide { Rates.Table } { ... }" tone="accent" />
          <MiniLabel pos={[-0.65, 2.1, 0.15]} text="call sites never name a layer" tone="accent" />
        </>
      )}

      {s === 2 && (
        <>
          <FloorFrame center={[0.35, 0]} size={[7.4, 4.3]} label="provide { std.sys.MemFs }" active />
          <Machine pos={[-3.35, 0, -0.75]} size={[1.45, 0.8, 1.05]} label="page_size()" sub="needs { Fs }" tone="accent" active status="active" />
          <Store pos={[-0.75, 0, 0.75]} radius={0.58} height={0.82} label="MemFs" sub="fresh empty disk" tone="ok" active status="ok" />
          <Machine pos={[2.25, 0, -0.65]} size={[1.55, 0.7, 1.0]} label="write_text(50)" sub="in memory only" tone="ok" active={false} />
          <Machine pos={[2.35, 0, 1.35]} size={[1.55, 0.7, 1.0]} label="assert page_size() == 50" sub="no real file touched" tone="accent" active status="ok" />
          <Wire from={[-2.55, 0.65, -0.55]} to={[-1.25, 0.78, 0.45]} active bend={0.22} packets={2} />
          <Wire from={[-0.15, 0.62, 0.55]} to={[1.5, 0.55, -0.48]} active bend={-0.25} packets={1} />
          <Wire from={[2.25, 0.62, -0.2]} to={[2.32, 0.72, 0.82]} active bend={0.22} packets={1} reverse />
          <MiniLabel pos={[0.35, 2.85, 0.4]} text="one provide block · one isolated world" tone="accent" />
          <MiniLabel pos={[-3.35, 1.95, -0.75]} text="provide { Clock.Fixed } { ... } works the same way" tone="muted" />
        </>
      )}

      {s === 3 && (
        <>
          <FloorFrame center={[0.15, 0.45]} size={[8.6, 3.8]} label="bundle Demo = { Clock.Fixed, Store.Fixed, Store.Loud }" active />
          <Store pos={[-3.35, 0, 0.45]} radius={0.52} height={0.78} label="Clock.Fixed" sub="returns 0" tone="ok" active status="ok" />
          <Machine pos={[-0.85, 0, 0.45]} size={[1.65, 0.85, 1.15]} label="Store.Fixed" sub='load → "value of $key"' tone="accent" />
          <Machine pos={[2.25, 0, 0.45]} size={[1.65, 1.05, 1.3]} label="Store.Loud" sub="needs { Store } · wraps it" tone="accent" active status="active" />
          <Wire from={[0.05, 0.72, 0.45]} to={[1.35, 0.82, 0.45]} active bend={0.25} packets={2} />
          <MiniLabel pos={[2.25, 2.5, 0.45]} text=".. forwards every unmentioned operation" tone="accent" />
          <MiniLabel pos={[2.25, 0.1, 1.8]} text='load("a") → "VALUE of a" · size() → 3' tone="ok" />
          <MiniLabel pos={[-3.35, 1.9, 0.45]} text="layers tear down in reverse order" tone="muted" />
        </>
      )}
    </Stage>
  );
}

