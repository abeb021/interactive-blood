import type { ComponentType } from 'react';
import './visuals.css';
import {
  BridgeVisual,
  CollectionsVisual,
  DeriveVisual,
  FailuresVisual,
  FlowVisual,
  GenericsVisual,
  LinearVisual,
  ModelVisual,
  OwnershipVisual,
  ProveVisual,
  TasksVisual,
  ValuesVisual,
  ViewsVisual,
} from './scenes/revised';
import { ToolchainVisual } from './scenes/foundations';
import { ServicesVisual } from './scenes/ownership';
import { SystemsVisual } from './scenes/systems';

export interface VisualProps {
  step: number;
  total: number;
  accent: string;
}

export const VISUALS: Record<string, ComponentType<VisualProps>> = {
  bridge: BridgeVisual,
  toolchain: ToolchainVisual,
  values: ValuesVisual,
  flow: FlowVisual,
  model: ModelVisual,
  collections: CollectionsVisual,
  ownership: OwnershipVisual,
  views: ViewsVisual,
  failures: FailuresVisual,
  services: ServicesVisual,
  generics: GenericsVisual,
  linear: LinearVisual,
  tasks: TasksVisual,
  derive: DeriveVisual,
  prove: ProveVisual,
  systems: SystemsVisual,
};
