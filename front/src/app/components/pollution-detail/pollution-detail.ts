import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Store } from '@ngxs/store';
import { catchError, of, tap } from 'rxjs';
import { RemoveFavorite, ToggleFavorite } from '../../core/states/favorites/favorites.actions';
import { FavoritesState } from '../../core/states/favorites/favorites.state';
import { Pollution } from '../../models/pollution-declaration';
import { PollutionService } from '../../services/pollution.service';
import { ToastService } from '../../services/toast.service';
import { PollutionSummary } from '../pollution-summary/pollution-summary';
import { PollutionGlobe } from '../pollution-viz/pollution-globe';
import { formatCoordinates } from '../pollution-viz/pollution-viz-theme';

@Component({
  selector: 'app-pollution-detail',
  imports: [DatePipe, PollutionGlobe, PollutionSummary, RouterLink],
  templateUrl: './pollution-detail.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PollutionDetail {
  private readonly pollutionService = inject(PollutionService);
  private readonly store = inject(Store);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly pollutionId = inject(ActivatedRoute).snapshot.paramMap.get('id');
  readonly loading = signal(true);
  readonly error = signal('');
  private readonly favoriteIds = this.store.selectSignal(FavoritesState.favoriteIds);
  readonly pollution = toSignal(
    this.pollutionId
      ? this.pollutionService.getById(this.pollutionId).pipe(
          tap(() => this.loading.set(false)),
          catchError((error: HttpErrorResponse) => {
            this.error.set(error.error?.message ?? 'Impossible de charger ce signalement.');
            this.loading.set(false);
            return of(null);
          })
        )
      : of(null),
    { initialValue: null }
  );

  readonly isFavorite = computed(() => {
    const declaration = this.pollution();
    return declaration ? this.favoriteIds().has(String(declaration.id)) : false;
  });

  readonly globePollutions = computed<readonly Pollution[]>(() => {
    const declaration = this.pollution();
    return declaration ? [declaration] : [];
  });

  constructor() {
    if (!this.pollutionId) {
      this.error.set('Identifiant de signalement manquant.');
      this.loading.set(false);
    }
  }

  toggleFavorite(declaration: Pollution): void {
    const wasFavorite = this.isFavorite();
    this.store.dispatch(new ToggleFavorite(declaration));
    this.toast.show(
      wasFavorite
        ? `Retiré des favoris — « ${declaration.title} »`
        : `Ajouté aux favoris — « ${declaration.title} »`,
      wasFavorite ? 'removed' : 'added'
    );
  }

  sharePollution(declaration: Pollution): void {
    const url = typeof window !== 'undefined' ? window.location.href : '';
    const summary = `${declaration.title} — ${declaration.location} (${formatCoordinates(declaration.latitude, declaration.longitude)})${url ? ' · ' + url : ''}`;
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(summary);
    }
    this.toast.show('Lien et coordonnées du signalement copiés', 'neutral');
  }

  deletePollution(): void {
    const pollution = this.pollution();
    if (!pollution || !window.confirm(`Supprimer le signalement « ${pollution.title} » ?`)) return;

    this.error.set('');
    this.pollutionService.delete(pollution.id).subscribe({
      next: () => {
        this.store.dispatch(new RemoveFavorite(pollution.id));
        void this.router.navigate(['/']);
      },
      error: (error: HttpErrorResponse) =>
        this.error.set(error.error?.message ?? 'Impossible de supprimer ce signalement.')
    });
  }
}
