import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Store } from '@ngxs/store';
import { ClearFavorites, RemoveFavorite } from '../../core/states/favorites/favorites.actions';
import { FavoritesState } from '../../core/states/favorites/favorites.state';
import { HighlightPollutionDirective } from '../../directives/highlight-pollution.directive';
import { Pollution } from '../../models/pollution-declaration';
import { getPollutionDangerIndex, PollutionLevelPipe } from '../../pipes/pollution-level.pipe';
import { ToastService } from '../../services/toast.service';
import { PollutionGlobe } from '../pollution-viz/pollution-globe';

@Component({
  selector: 'app-favorites',
  imports: [DatePipe, HighlightPollutionDirective, PollutionGlobe, PollutionLevelPipe, RouterLink],
  templateUrl: './favorites.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class Favorites {
  private readonly store = inject(Store);
  private readonly toast = inject(ToastService);

  readonly favorites = this.store.selectSignal(FavoritesState.items);
  readonly countFavorites = this.store.selectSignal(FavoritesState.countFavorites);
  readonly hoveredPollutionId = signal<string | null>(null);

  readonly activePollutionId = computed(() => {
    const focused = this.hoveredPollutionId();
    const list = this.favorites();
    if (focused && list.some((item) => String(item.id) === String(focused))) {
      return focused;
    }
    return list[0]?.id ?? null;
  });

  dangerIndex(pollution: Pollution): number {
    return getPollutionDangerIndex(pollution);
  }

  focusPollution(id: string | null): void {
    this.hoveredPollutionId.set(id);
  }

  removeFavorite(pollution: Pollution): void {
    this.store.dispatch(new RemoveFavorite(pollution.id));
    this.toast.show(`Retiré des favoris — « ${pollution.title} »`, 'removed');
  }

  clearAllFavorites(): void {
    if (this.countFavorites() === 0) return;
    if (!window.confirm('Voulez-vous vraiment vider tous vos favoris ?')) return;

    this.store.dispatch(new ClearFavorites());
    this.toast.show('Tous vos favoris ont été retirés.', 'neutral');
  }
}
