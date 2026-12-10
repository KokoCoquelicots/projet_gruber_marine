import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  computed,
  inject,
  signal,
  viewChild
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Store } from '@ngxs/store';
import { catchError, of, startWith, Subject, switchMap, tap } from 'rxjs';
import { RemoveFavorite, ToggleFavorite } from '../../core/states/favorites/favorites.actions';
import { FavoritesState } from '../../core/states/favorites/favorites.state';
import { HighlightPollutionDirective } from '../../directives/highlight-pollution.directive';
import { Pollution, PollutionType } from '../../models/pollution-declaration';
import { getPollutionDangerIndex, PollutionLevelPipe, resolvePollutionLevel } from '../../pipes/pollution-level.pipe';
import { PollutionService } from '../../services/pollution.service';
import { ToastService } from '../../services/toast.service';
import { PollutionGlobe } from '../pollution-viz/pollution-globe';
import { formatCoordinates, getPollutionTheme } from '../pollution-viz/pollution-viz-theme';

interface PollutionFilters {
  query: string;
  type: string;
  dateFrom: string;
  dateTo: string;
}

export type PollutionSortMode = 'recent' | 'danger' | 'title';

@Component({
  selector: 'app-pollution-list',
  imports: [DatePipe, HighlightPollutionDirective, PollutionGlobe, PollutionLevelPipe, ReactiveFormsModule, RouterLink],
  templateUrl: './pollution-list.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PollutionList {
  private readonly pollutionService = inject(PollutionService);
  private readonly store = inject(Store);
  private readonly toast = inject(ToastService);
  private readonly refresh = new Subject<void>();
  private readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('searchInput');

  readonly types: PollutionType[] = ['Plastique', 'Chimique', 'Dépôt sauvage', 'Eau', 'Air', 'Autre'];
  readonly dangerScale = [
    { sampleIndex: 10, range: '0–20' },
    { sampleIndex: 35, range: '21–50' },
    { sampleIndex: 75, range: '51–100' },
    { sampleIndex: 120, range: '101+' }
  ] as const;

  readonly loading = signal(true);
  readonly error = signal('');
  readonly hoveredPollutionId = signal<string | null>(null);
  readonly sortBy = signal<PollutionSortMode>('recent');
  readonly priorityOnly = signal(false);

  // Découverte progressive (Progressive Disclosure)
  readonly showInsights = signal(false);
  readonly showFilters = signal(false);
  readonly expandedCardId = signal<string | null>(null);

  readonly favoriteIds = this.store.selectSignal(FavoritesState.favoriteIds);

  readonly pollutions = toSignal(
    this.refresh.pipe(
      startWith(undefined),
      tap(() => {
        this.loading.set(true);
        this.error.set('');
      }),
      switchMap(() =>
        this.pollutionService.getAll().pipe(
          tap(() => this.loading.set(false)),
          catchError((error: HttpErrorResponse) => {
            this.error.set(this.errorMessage(error, 'Impossible de charger les signalements.'));
            this.loading.set(false);
            return of([] as Pollution[]);
          })
        )
      )
    ),
    { initialValue: [] as Pollution[] }
  );

  readonly filters = signal<PollutionFilters>({ query: '', type: '', dateFrom: '', dateTo: '' });

  readonly activeAdvancedFilterCount = computed(() => {
    const f = this.filters();
    let count = 0;
    if (f.type) count++;
    if (f.dateFrom) count++;
    if (f.dateTo) count++;
    if (this.priorityOnly()) count++;
    return count;
  });

  readonly filteredPollutions = computed(() => {
    const filters = this.filters();
    const query = filters.query.trim().toLocaleLowerCase('fr');
    const onlyPriority = this.priorityOnly();
    const sortMode = this.sortBy();

    const matching = this.pollutions().filter(
      (pollution) =>
        (!query ||
          [pollution.title, pollution.description, pollution.location].some((value) =>
            value.toLocaleLowerCase('fr').includes(query)
          )) &&
        (!filters.type || pollution.type === filters.type) &&
        (!filters.dateFrom || pollution.observedAt >= filters.dateFrom) &&
        (!filters.dateTo || pollution.observedAt <= filters.dateTo) &&
        (!onlyPriority || this.dangerIndex(pollution) > 50)
    );

    return [...matching].sort((a, b) => {
      if (sortMode === 'danger') {
        return this.dangerIndex(b) - this.dangerIndex(a);
      }
      if (sortMode === 'title') {
        return a.title.localeCompare(b.title, 'fr');
      }
      return b.observedAt.localeCompare(a.observedAt);
    });
  });

  readonly totalCount = computed(() => this.pollutions().length);

  readonly priorityCount = computed(() =>
    this.pollutions().filter((pollution) => this.dangerIndex(pollution) > 50).length
  );

  readonly averageDangerIndex = computed(() => {
    const list = this.filteredPollutions();
    if (list.length === 0) return 0;
    const sum = list.reduce((acc, item) => acc + this.dangerIndex(item), 0);
    return Math.round(sum / list.length);
  });

  readonly averageGaugePercent = computed(() =>
    Math.min(100, Math.round((this.averageDangerIndex() / 140) * 100))
  );

  readonly typeDistribution = computed(() => {
    const all = this.pollutions();
    const total = all.length || 1;
    return this.types.map((type) => {
      const count = all.filter((item) => item.type === type).length;
      return {
        type,
        count,
        percent: all.length > 0 ? Math.round((count / total) * 100) : 0,
        color: getPollutionTheme(type).primaryHex
      };
    });
  });

  /** Affiche uniquement les catégories présentes (ou celle filtrée) pour ne pas surcharger l'interface. */
  readonly visibleTypeChips = computed(() => {
    const selectedType = this.filters().type;
    return this.typeDistribution().filter((item) => item.count > 0 || item.type === selectedType);
  });

  readonly activePollutionId = computed(() => {
    const focused = this.hoveredPollutionId();
    const list = this.filteredPollutions();
    if (focused && list.some((item) => item.id === focused)) {
      return focused;
    }
    return list[0]?.id ?? null;
  });

  readonly filterForm = new FormGroup({
    query: new FormControl('', { nonNullable: true }),
    type: new FormControl('', { nonNullable: true }),
    dateFrom: new FormControl('', { nonNullable: true }),
    dateTo: new FormControl('', { nonNullable: true })
  });

  constructor() {
    this.filterForm.valueChanges.subscribe((value) => {
      this.filters.set({
        query: value.query ?? '',
        type: value.type ?? '',
        dateFrom: value.dateFrom ?? '',
        dateTo: value.dateTo ?? ''
      });
    });
  }

  @HostListener('window:keydown', ['$event'])
  onGlobalShortcut(event: KeyboardEvent): void {
    const target = event.target as HTMLElement | null;
    const isEditable =
      target?.tagName === 'INPUT' ||
      target?.tagName === 'TEXTAREA' ||
      target?.tagName === 'SELECT' ||
      target?.isContentEditable;

    if (!isEditable && event.key === '/') {
      event.preventDefault();
      this.searchInput()?.nativeElement.focus();
    }
  }

  toggleInsights(): void {
    this.showInsights.update((open) => !open);
  }

  toggleFiltersDrawer(): void {
    this.showFilters.update((open) => !open);
  }

  toggleCardPreview(id: string): void {
    this.expandedCardId.update((current) => (current === id ? null : id));
  }

  themeColor(type: PollutionType): string {
    return getPollutionTheme(type).primaryHex;
  }

  formattedCoords(pollution: Pollution): string {
    return formatCoordinates(pollution.latitude, pollution.longitude);
  }

  dangerIndex(pollution: Pollution): number {
    return getPollutionDangerIndex(pollution);
  }

  isFavorite(pollutionId: string | number): boolean {
    return this.favoriteIds().has(String(pollutionId));
  }

  selectQuickType(type: string): void {
    const next = this.filters().type === type ? '' : type;
    this.filterForm.controls.type.setValue(next);
  }

  togglePriorityOnly(): void {
    this.priorityOnly.update((active) => !active);
  }

  setSort(mode: PollutionSortMode): void {
    this.sortBy.set(mode);
  }

  copyCoordinates(pollution: Pollution): void {
    const coordsText = `${pollution.latitude}, ${pollution.longitude}`;
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(coordsText);
    }
    this.toast.show(
      `Coordonnées GPS copiées (${this.formattedCoords(pollution)})`,
      'neutral'
    );
  }

  exportCsv(): void {
    const rows = this.filteredPollutions();
    if (rows.length === 0) return;

    const escapeCsv = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;
    const header = [
      'Identifiant',
      'Titre',
      'Type',
      'Indice Dangerosite',
      'Niveau',
      'Lieu',
      'Latitude',
      'Longitude',
      'Date Observation'
    ].join(';');

    const lines = rows.map((item) => {
      const idx = this.dangerIndex(item);
      return [
        escapeCsv(item.id),
        escapeCsv(item.title),
        escapeCsv(item.type),
        idx,
        escapeCsv(resolvePollutionLevel(idx)),
        escapeCsv(item.location),
        item.latitude,
        item.longitude,
        escapeCsv(item.observedAt)
      ].join(';');
    });

    const csvContent = `\uFEFF${[header, ...lines].join('\r\n')}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `vigie-signalements-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);

    this.toast.show(`Rapport CSV exporté (${rows.length} signalement(s))`, 'added');
  }

  toggleFavorite(pollution: Pollution): void {
    const wasFavorite = this.isFavorite(pollution.id);
    this.store.dispatch(new ToggleFavorite(pollution));
    this.toast.show(
      wasFavorite
        ? `Retiré des favoris — « ${pollution.title} »`
        : `Ajouté aux favoris — « ${pollution.title} »`,
      wasFavorite ? 'removed' : 'added'
    );
  }

  focusPollution(id: string | null): void {
    this.hoveredPollutionId.set(id);
  }

  deletePollution(pollution: Pollution): void {
    if (!window.confirm(`Supprimer le signalement « ${pollution.title} » ?`)) return;

    this.error.set('');
    this.pollutionService.delete(pollution.id).subscribe({
      next: () => {
        this.store.dispatch(new RemoveFavorite(pollution.id));
        this.refresh.next();
      },
      error: (error: HttpErrorResponse) =>
        this.error.set(this.errorMessage(error, 'Impossible de supprimer ce signalement.'))
    });
  }

  resetFilters(): void {
    this.filterForm.reset();
    this.priorityOnly.set(false);
  }

  private errorMessage(error: HttpErrorResponse, fallback: string): string {
    return error.error?.message ?? fallback;
  }
}
