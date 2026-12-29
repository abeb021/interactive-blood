import type { LabEntry } from '../data/types';
import { LAB_META } from '../data/labs';
import './labs.css';
import { TranslatorLab } from './TranslatorLab';
import { OwnershipLab } from './OwnershipLab';
import { FailuresLab } from './FailuresLab';
import { ServicesLab } from './ServicesLab';
import { OverflowLab } from './OverflowLab';
import { ModelLab } from './ModelLab';

export const LABS: Record<string, LabEntry> = {
  translator: { ...LAB_META.translator, component: TranslatorLab },
  overflow: { ...LAB_META.overflow, component: OverflowLab },
  ownership: { ...LAB_META.ownership, component: OwnershipLab },
  failures: { ...LAB_META.failures, component: FailuresLab },
  services: { ...LAB_META.services, component: ServicesLab },
  model: { ...LAB_META.model, component: ModelLab },
};
