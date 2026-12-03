import { describe, expect, it } from 'vitest';
import { PollutionLevel } from '../models/pollution-level';
import { getPollutionDangerIndex, PollutionLevelPipe } from './pollution-level.pipe';

describe('PollutionLevelPipe', () => {
  const pipe = new PollutionLevelPipe();

  it('transforms danger index 0–20 into PollutionLevel.LOW', () => {
    expect(pipe.transform(0)).toBe(PollutionLevel.LOW);
    expect(pipe.transform(10)).toBe(PollutionLevel.LOW);
    expect(pipe.transform(20)).toBe(PollutionLevel.LOW);
  });

  it('transforms danger index 21–50 into PollutionLevel.MODERATE', () => {
    expect(pipe.transform(21)).toBe(PollutionLevel.MODERATE);
    expect(pipe.transform(35)).toBe(PollutionLevel.MODERATE);
    expect(pipe.transform(50)).toBe(PollutionLevel.MODERATE);
  });

  it('transforms danger index 51–100 into PollutionLevel.HIGH', () => {
    expect(pipe.transform(51)).toBe(PollutionLevel.HIGH);
    expect(pipe.transform(75)).toBe(PollutionLevel.HIGH);
    expect(pipe.transform(100)).toBe(PollutionLevel.HIGH);
  });

  it('transforms danger index 101+ into PollutionLevel.DANGEROUS', () => {
    expect(pipe.transform(101)).toBe(PollutionLevel.DANGEROUS);
    expect(pipe.transform(150)).toBe(PollutionLevel.DANGEROUS);
  });

  it('computes a numeric danger index from a pollution record', () => {
    expect(getPollutionDangerIndex({ type: 'Autre', title: 'Petit déchet isolé' })).toBeLessThanOrEqual(20);
    expect(getPollutionDangerIndex({ type: 'Plastique', title: 'Bouteilles sur la berge' })).toBeGreaterThanOrEqual(21);
    expect(getPollutionDangerIndex({ type: 'Dépôt sauvage', title: 'Sacs sur le chemin' })).toBeGreaterThanOrEqual(51);
    expect(getPollutionDangerIndex({ type: 'Chimique', title: 'Rejet toxique dans le canal' })).toBeGreaterThanOrEqual(101);
  });
});
