import { Diagram2D } from '../visuals/Diagram2D';

export function SceneVisual({
  diagram,
  step,
}: {
  diagram: string;
  step: number;
  total?: number;
  accent?: string;
}) {
  return <Diagram2D diagram={diagram} step={step} />;
}
