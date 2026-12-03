import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideStore, Store } from '@ngxs/store';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AddFavorite } from '../../core/states/favorites/favorites.actions';
import { FavoritesState } from '../../core/states/favorites/favorites.state';
import { Pollution } from '../../models/pollution-declaration';
import { Favorites } from './favorites';

describe('Favorites page (/favoris)', () => {
  let store: Store;

  const samplePollution: Pollution = {
    id: 'fav-1',
    title: 'Dépôt sauvage en lisière',
    type: 'Dépôt sauvage',
    description: 'Encombrants abandonnés près du sentier.',
    observedAt: '2026-10-14',
    location: 'Rennes',
    latitude: 48.1173,
    longitude: -1.6778,
    photoUrl: '',
    createdAt: '2026-10-14T08:30:00.000Z'
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Favorites],
      providers: [provideRouter([]), provideStore([FavoritesState])]
    }).compileComponents();

    store = TestBed.inject(Store);
  });

  it('displays "Aucun favori enregistré" when the store is empty', () => {
    const fixture = TestBed.createComponent(Favorites);
    fixture.detectChanges();

    const host: HTMLElement = fixture.nativeElement;
    expect(host.textContent).toContain('Aucun favori enregistré');
    expect(host.querySelector('.clear-favorites-btn')).toBeNull();
  });

  it('renders pinned favorites and purges them after user confirmation', () => {
    store.dispatch(new AddFavorite(samplePollution));

    const fixture = TestBed.createComponent(Favorites);
    fixture.detectChanges();

    const host: HTMLElement = fixture.nativeElement;
    expect(host.textContent).toContain('Dépôt sauvage en lisière');
    expect(host.querySelector('.clear-favorites-btn')?.textContent).toContain('Vider tous mes favoris');

    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);
    fixture.componentInstance.clearAllFavorites();
    fixture.detectChanges();

    expect(confirmSpy).toHaveBeenCalled();
    expect(store.selectSnapshot(FavoritesState.countFavorites)).toBe(0);
    expect(host.textContent).toContain('Aucun favori enregistré');
    confirmSpy.mockRestore();
  });
});
