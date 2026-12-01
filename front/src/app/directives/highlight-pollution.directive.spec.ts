import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { PollutionLevel } from '../models/pollution-level';
import { PollutionLevelPipe } from '../pipes/pollution-level.pipe';
import { HighlightPollutionDirective } from './highlight-pollution.directive';

@Component({
  imports: [HighlightPollutionDirective, PollutionLevelPipe],
  templateUrl: './highlight-pollution.directive.spec.html'
})
class HostTestComponent {
  readonly index = signal(10);
}

describe('HighlightPollutionDirective', () => {
  it('updates background color for Faible, Modérée, Élevée and Dangereuse levels', async () => {
    await TestBed.configureTestingModule({
      imports: [HostTestComponent]
    }).compileComponents();

    const fixture = TestBed.createComponent(HostTestComponent);
    const host = fixture.nativeElement as HTMLElement;
    const byIndex = host.querySelector('#by-index') as HTMLElement;
    const byLevel = host.querySelector('#by-level') as HTMLElement;

    // 0–20 → PollutionLevel.LOW (Vert clair : #dcfce7 / rgb(220, 252, 231))
    fixture.detectChanges();
    expect(byIndex.getAttribute('data-pollution-level')).toBe(PollutionLevel.LOW);
    expect(byIndex.style.backgroundColor).toBe('rgb(220, 252, 231)');
    expect(byLevel.style.backgroundColor).toBe('rgb(220, 252, 231)');

    // 21–50 → PollutionLevel.MODERATE (Jaune : #fef9c3 / rgb(254, 249, 195))
    fixture.componentInstance.index.set(35);
    fixture.detectChanges();
    expect(byIndex.getAttribute('data-pollution-level')).toBe(PollutionLevel.MODERATE);
    expect(byIndex.style.backgroundColor).toBe('rgb(254, 249, 195)');
    expect(byLevel.style.backgroundColor).toBe('rgb(254, 249, 195)');

    // 51–100 → PollutionLevel.HIGH (Orange : #ffedd5 / rgb(255, 237, 213))
    fixture.componentInstance.index.set(75);
    fixture.detectChanges();
    expect(byIndex.getAttribute('data-pollution-level')).toBe(PollutionLevel.HIGH);
    expect(byIndex.style.backgroundColor).toBe('rgb(255, 237, 213)');
    expect(byLevel.style.backgroundColor).toBe('rgb(255, 237, 213)');

    // 101+ → PollutionLevel.DANGEROUS (Rouge : #fee2e2 / rgb(254, 226, 226))
    fixture.componentInstance.index.set(125);
    fixture.detectChanges();
    expect(byIndex.getAttribute('data-pollution-level')).toBe(PollutionLevel.DANGEROUS);
    expect(byIndex.style.backgroundColor).toBe('rgb(254, 226, 226)');
    expect(byLevel.style.backgroundColor).toBe('rgb(254, 226, 226)');
  });
});
