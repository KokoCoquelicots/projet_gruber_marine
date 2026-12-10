import { DatePipe, registerLocaleData } from '@angular/common';
import localeFr from '@angular/common/locales/fr';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { HighlightPollutionDirective } from '../../directives/highlight-pollution.directive';
import { Pollution } from '../../models/pollution-declaration';
import { getPollutionDangerIndex, PollutionLevelPipe } from '../../pipes/pollution-level.pipe';
import { canAnimateLeaves } from '../falling-leaves/falling-leaves';
import type { GlobeScene, GlobeViewMode } from './globe-scene';
import { formatCoordinates, getPollutionTheme } from './pollution-viz-theme';

registerLocaleData(localeFr);

/**
 * Globe Terrestre 3D réaliste et interactif sans cadre :
 * - Flèches latérales translucides (gauche / droite) pour parcourir les signalements.
 * - Dock flottant moderne en verre dépoli regroupant le zoom, la bascule Satellite HD,
 *   le ciblage précis, le mode Visite Guidée automatique et la vue globale.
 */
@Component({
  selector: 'app-pollution-globe',
  imports: [DatePipe, HighlightPollutionDirective, PollutionLevelPipe, RouterLink],
  templateUrl: './pollution-globe.html',
  styleUrl: './pollution-globe.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PollutionGlobe {
  readonly pollutions = input<readonly Pollution[]>([]);
  readonly focusedId = input<string | null>(null);
  readonly pickable = input(false);
  readonly showDetailCard = input(true);
  readonly showDetailLink = input(true);

  readonly pollutionSelected = output<string>();
  readonly coordinatesPicked = output<{ latitude: number; longitude: number }>();

  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private scene: GlobeScene | null = null;
  private tourTimer: ReturnType<typeof setInterval> | null = null;

  readonly clickedId = signal<string | null>(null);
  readonly isOverview = signal(false);
  readonly isSatellite = signal(false);
  readonly isTouring = signal(false);
  readonly viewMode = signal<GlobeViewMode>('auto');
  readonly zoomFactor = signal(1);

  readonly effectiveSelectedId = computed(() => {
    const list = this.pollutions();
    const externalId = this.focusedId();
    if (externalId && list.some((item) => String(item.id) === String(externalId))) {
      return String(externalId);
    }
    const internalId = this.clickedId();
    if (internalId && list.some((item) => String(item.id) === String(internalId))) {
      return String(internalId);
    }
    return list[0] ? String(list[0].id) : null;
  });

  readonly activeIndex = computed(() => {
    const list = this.pollutions();
    const id = this.effectiveSelectedId();
    const index = list.findIndex((item) => String(item.id) === String(id));
    return index >= 0 ? index : 0;
  });

  readonly activeItem = computed(() => {
    const list = this.pollutions();
    return list[this.activeIndex()] ?? null;
  });

  readonly activeTheme = computed(() => getPollutionTheme(this.activeItem()?.type));
  readonly activePrimary = computed(() => this.activeTheme().primaryHex);
  readonly activeDangerIndex = computed(() => getPollutionDangerIndex(this.activeItem()));
  readonly activeCoords = computed(() => {
    const item = this.activeItem();
    return item ? formatCoordinates(item.latitude, item.longitude) : '';
  });

  constructor() {
    const destroyRef = inject(DestroyRef);

    effect(() => {
      const list = this.pollutions();
      const selectedId = this.effectiveSelectedId();
      this.isOverview.set(false);
      if (list.length <= 1 && this.isTouring()) {
        this.stopTour();
      }
      this.scene?.setPollutions(list, selectedId, true);
    });

    destroyRef.onDestroy(() => this.stopTour());

    afterNextRender(() => {
      if (!canAnimateLeaves(window)) return;

      let destroyed = false;
      void import('./globe-scene')
        .then(({ GlobeScene: SceneClass }) => {
          if (destroyed) return;
          this.scene = new SceneClass(this.canvas().nativeElement, {
            onSelectPollution: (id) => {
              this.stopTour();
              this.clickedId.set(id);
              this.isOverview.set(false);
              this.pollutionSelected.emit(id);
            },
            onPickCoordinates: this.pickable()
              ? (coords) => {
                  this.stopTour();
                  this.coordinatesPicked.emit(coords);
                }
              : undefined,
            onViewStateChange: (state) => {
              this.isSatellite.set(state.isSatellite);
              this.zoomFactor.set(state.zoomLevel);
              this.viewMode.set(state.mode);
            }
          });
          this.scene.setPollutions(this.pollutions(), this.effectiveSelectedId(), true);
        })
        .catch((error) => {
          console.warn('Globe 3D désactivé :', error);
        });

      destroyRef.onDestroy(() => {
        destroyed = true;
        this.stopTour();
        this.scene?.dispose();
        this.scene = null;
      });
    });
  }

  cyclePollution(step: 1 | -1, fromTour = false): void {
    if (!fromTour) {
      this.stopTour();
    }
    const list = this.pollutions();
    if (list.length === 0) return;
    const nextIndex = (this.activeIndex() + step + list.length) % list.length;
    const nextId = String(list[nextIndex].id);
    this.clickedId.set(nextId);
    this.isOverview.set(false);
    this.pollutionSelected.emit(nextId);
  }

  toggleTour(): void {
    if (this.isTouring()) {
      this.stopTour();
      return;
    }
    if (this.pollutions().length <= 1) return;

    this.isTouring.set(true);
    this.cyclePollution(1, true);
    this.tourTimer = setInterval(() => {
      this.cyclePollution(1, true);
    }, 4200);
  }

  stopTour(): void {
    if (this.tourTimer !== null) {
      clearInterval(this.tourTimer);
      this.tourTimer = null;
    }
    this.isTouring.set(false);
  }

  zoomIn(): void {
    this.stopTour();
    this.isOverview.set(false);
    this.scene?.zoomBy(-1);
  }

  zoomOut(): void {
    this.stopTour();
    this.scene?.zoomBy(1);
  }

  toggleSatelliteView(): void {
    if (this.scene) {
      const nextMode = this.scene.toggleSatellite();
      this.viewMode.set(nextMode);
      if (nextMode === 'satellite') {
        this.isSatellite.set(true);
      } else if (nextMode === 'map') {
        this.isSatellite.set(false);
      }
      return;
    }

    const nextSat = !this.isSatellite();
    this.isSatellite.set(nextSat);
    this.viewMode.set(nextSat ? 'satellite' : 'map');
  }

  focusPrecise(): void {
    this.stopTour();
    const item = this.activeItem();
    if (!item || !this.scene) return;
    this.isOverview.set(false);
    this.scene.focusSatellitePrecision(item.latitude, item.longitude);
  }

  toggleOverview(): void {
    this.stopTour();
    if (!this.scene) return;
    const item = this.activeItem();
    if (this.isOverview() && item) {
      this.isOverview.set(false);
      this.scene.focusCoordinates(item.latitude, item.longitude, true);
    } else {
      this.isOverview.set(true);
      this.scene.resetOverview();
    }
  }
}
