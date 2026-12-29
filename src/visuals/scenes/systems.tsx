import {
  Block,
  COLORS,
  CellRow,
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

/* ───────────────────────── 16 · Systems ───────────────────────── */

export function SystemsVisual({ step, total, accent }: VisualProps) {
  const s = clamp(step, 3);
  const captions = [
    'Bytes and text are separate. str is UTF-8; [u8] borrows bytes; a reusable Bytes buffer formats many rows without reallocating.',
    'C functions are declared as extern services and listed in needs. Going the other way, @export makes a function visible to C or JavaScript.',
    'One compiler targets native platforms and WebAssembly. The same source builds an executable or a .wasm cdylib called through blood_alloc and blood_free.',
    'The capstone ties it together: read log lines, parse fields, tally counts, print a summary, test with MemFs and Stdio.Capture, then build.',
  ];
  return (
    <Stage
      accent={accent}
      step={step}
      total={total}
      caption={captions[s]}
      legend={[
        { label: 'data', tone: 'blue' },
        { label: 'boundary / FFI', tone: 'warn' },
        { label: 'blood compiler', tone: 'accent' },
        { label: 'target', tone: 'ok' },
      ]}
      camera={CAM}
    >
      {s === 0 && (
        <>
          <CellRow start={[-4.1, 0, 1.1]} count={6} values={['6e', '61', 'c3', 'af', '76', '65']} active={[2, 3]} size={[0.52, 0.52, 0.52]} label="[u8] bytes · naïve = 6" />
          <Machine pos={[-2.45, 0, -1.25]} size={[1.6, 0.82, 1.15]} label="str" sub="UTF-8 · 24 bytes" tone="accent" active />
          <Wire from={[-3.2, 0.62, 0.72]} to={[-2.75, 0.68, -0.62]} active bend={0.22} packets={1} />
          <Machine pos={[0.35, 0, -0.65]} size={[1.65, 0.9, 1.25]} label="into_bytes(move text)" sub="consume · reuse storage" tone="accent" active={false} />
          <Block pos={[0.35, 0, 1.35]} size={[1.75, 0.8, 1.1]} color={COLORS.bodyDeep} edgeColor={COLORS.ok}>
            <mesh position={[0, 0.54, 0]}>
              <boxGeometry args={[1.05, 0.05, 0.06]} />
              <meshBasicMaterial color={COLORS.ok} />
            </mesh>
          </Block>
          <MiniLabel pos={[0.35, 1.35, 1.35]} text="Bytes.with_capacity(64) · clear() · push_u64" tone="ok" />
          <Wire from={[-1.55, 0.62, -1.2]} to={[-0.52, 0.7, -0.62]} active bend={0.22} packets={1} />
          <Wire from={[-1.55, 0.55, -0.95]} to={[-0.52, 0.55, 1.05]} active bend={0.3} packets={1} />
          <Block pos={[3.15, 0, 0.15]} size={[1.55, 0.72, 1.05]} color={COLORS.bodyDeep} edgeColor={COLORS.ok} active>
            <mesh position={[0, 0.5, 0]}>
              <boxGeometry args={[1.0, 0.05, 0.06]} />
              <meshBasicMaterial color={COLORS.ok} />
            </mesh>
          </Block>
          <MiniLabel pos={[3.15, 1.25, 0.15]} text="bytes.to_str()? · checks UTF-8" tone="ok" />
          <Wire from={[1.25, 0.65, -0.4]} to={[2.32, 0.6, 0.1]} active bend={0.25} packets={1} />
          <MiniLabel pos={[-2.35, 2.0, 0.1]} text="no pointer arithmetic needed" tone="muted" />
        </>
      )}

      {s === 1 && (
        <>
          <Machine pos={[-3.65, 0, -0.9]} size={[1.45, 0.8, 1.05]} label="extern service Zlib" sub='crc32(...) = "crc32"' tone="warn" active status="active" />
          <Machine pos={[-0.95, 0, -0.9]} size={[1.55, 0.8, 1.1]} label="checksum(data)" sub="needs { Zlib }" tone="accent" active />
          <Wire from={[-2.85, 0.68, -0.85]} to={[-1.72, 0.72, -0.82]} active bend={0.2} packets={1} />
          <MiniLabel pos={[-0.95, 2.05, -0.9]} text="manifest: ffi.symbols · links: [z]" tone={s === 1 ? 'warn' : 'muted'} />

          <Machine pos={[-1.05, 0, 1.35]} size={[1.55, 0.8, 1.1]} label='@export("add_scores")' sub="concrete types · no fails row" tone="accent" active status="active" />
          <Block pos={[2.35, 0, 1.35]} size={[1.45, 0.72, 1.05]} color={COLORS.bodyDeep} edgeColor={COLORS.ok}>
            <mesh position={[0, 0.5, 0]}>
              <boxGeometry args={[0.9, 0.05, 0.06]} />
              <meshBasicMaterial color={COLORS.ok} />
            </mesh>
          </Block>
          <MiniLabel pos={[2.35, 1.25, 1.35]} text="C header · libscores.so" tone="ok" />
          <Wire from={[-0.25, 0.68, 1.35]} to={[1.58, 0.62, 1.35]} active bend={0.22} packets={1} reverse />
          <MiniLabel pos={[2.45, 2.05, 1.35]} text="@repr(C) fixes layout · abi.C prints struct" tone={s === 1 ? 'ok' : 'muted'} />
          <MiniLabel pos={[-1.05, 0.25, 2.5]} text="raw pointers need std.Unsafe · local package only" tone={s === 1 ? 'bad' : 'muted'} />
        </>
      )}

      {s === 2 && (
        <>
          <Machine pos={[-3.55, 0, 0.15]} size={[1.55, 0.9, 1.25]} label="logscan source" sub="one namespace · tests included" tone="accent" active status="active" />
          <Wire from={[-2.72, 0.72, 0.15]} to={[-1.72, 0.78, 0.15]} active bend={0.2} packets={1} />
          <Machine pos={[-0.7, 0, 0.15]} size={[1.75, 0.95, 1.4]} label="blood build" sub="--target · --emit · --opt" active status="active" />
          <HexNode pos={[2.05, 0, -1.55]} radius={0.72} height={0.55} label="native exe" sub="linux-x64 · --release" tone="ok" active />
          <HexNode pos={[2.05, 0, 1.55]} radius={0.72} height={0.55} label=".wasm cdylib" sub="wasm32-unknown-unknown" tone="warn" active />
          <Wire from={[0.25, 0.85, -0.2]} to={[1.22, 0.65, -1.25]} active bend={-0.25} packets={1} />
          <Wire from={[0.25, 0.72, 0.5]} to={[1.22, 0.62, 1.25]} active bend={0.25} packets={1} />
          <Store pos={[3.95, 0, 1.55]} radius={0.52} height={0.8} label="browser worker" sub="blood_alloc · blood_free" tone="accent" active status="active" />
          <Wire from={[2.72, 0.58, 1.55]} to={[3.4, 0.62, 1.55]} active bend={0.22} packets={1} />
          <MiniLabel pos={[3.15, 2.2, 0.15]} text="same source · two artifacts" tone="accent" />
          <MiniLabel pos={[-0.7, 2.15, 0.15]} text="WebAssembly needs wasm-ld" tone="warn" />
        </>
      )}

      {s === 3 && (
        <>
          <FloorFrame center={[0, 0.1]} size={[8.8, 3.8]} label="capstone pipeline · logscan" active />
          <Machine pos={[-3.55, 0, 0.15]} size={[1.35, 0.75, 1.05]} label="stdin / file" sub="access.log lines" tone="accent" active status="active" />
          <Machine pos={[-1.35, 0, 0.15]} size={[1.45, 0.78, 1.1]} label="parse(line)" sub="level · path · ms" tone="accent" active status="active" />
          <Machine pos={[1.0, 0, 0.15]} size={[1.45, 0.8, 1.1]} label="tally(Map)" sub="level → count" tone="accent" active status="active" />
          <Machine pos={[3.45, 0, 0.15]} size={[1.45, 0.78, 1.1]} label="report()" sub="top paths · total" tone="ok" active status="active" />
          <Wire from={[-2.82, 0.68, 0.15]} to={[-2.12, 0.72, 0.15]} active bend={0.25} packets={2} />
          <Wire from={[-0.58, 0.68, 0.15]} to={[-0.32, 0.7, 0.15]} active bend={0.2} packets={2} />
          <Wire from={[1.78, 0.68, 0.15]} to={[2.68, 0.68, 0.15]} active bend={0.25} packets={2} />
          <MiniLabel pos={[-3.55, 2.0, 0.15]} text="read effect" tone="accent" />
          <MiniLabel pos={[-1.35, 2.0, 0.15]} text="pure · tested" tone="accent" />
          <MiniLabel pos={[1.0, 2.0, 0.15]} text="Map<str, u64>" tone="accent" />
          <MiniLabel pos={[3.45, 2.0, 0.15]} text="Stdio.Capture test" tone="ok" />
          <MiniLabel pos={[0, 0.25, 2.25]} text="tests → property test → derive CLI flags → wasm build" tone="warn" />
        </>
      )}
    </Stage>
  );
}

