import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { HighlightPollutionDirective } from '../../directives/highlight-pollution.directive';
import { Pollution, PollutionDeclaration } from '../../models/pollution-declaration';
import { getPollutionDangerIndex, PollutionLevelPipe } from '../../pipes/pollution-level.pipe';
import { formatCoordinates } from '../pollution-viz/pollution-viz-theme';

@Component({
  selector: 'app-pollution-summary',
  imports: [HighlightPollutionDirective, PollutionLevelPipe],
  templateUrl: './pollution-summary.html',
  styleUrl: './pollution-summary.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PollutionSummary {
  @Input({ required: true }) declaration!: PollutionDeclaration | Pollution;

  get dangerIndex(): number {
    return getPollutionDangerIndex(this.declaration);
  }

  get gaugePercent(): number {
    return Math.min(100, Math.max(3, Math.round((this.dangerIndex / 140) * 100)));
  }

  get formattedCoords(): string {
    return formatCoordinates(this.declaration.latitude, this.declaration.longitude);
  }

  get externalMapUrl(): string {
    const lat = Number(this.declaration.latitude);
    const lon = Number(this.declaration.longitude);
    return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=15/${lat}/${lon}`;
  }
}
