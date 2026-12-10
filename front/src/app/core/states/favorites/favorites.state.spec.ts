import { TestBed } from '@angular/core/testing';
import { provideStore, Store } from '@ngxs/store';
import { beforeEach, describe, expect, it } from 'vitest';
import { Pollution } from '../../../models/pollution-declaration';
import { AddFavorite, ClearFavorites, RemoveFavorite, ToggleFavorite } from './favorites.actions';
import { FavoritesState } from './favorites.state';

describe('FavoritesState (NGXS)', () => {
  let store: Store;

  const sampleA: Pollution = {
    id: 'pol-1',
    title: 'Déchets plastiques sur la berge',
    type: 'Plastique',
    description: 'Bouteilles accumulées le long du quai.',
    observedAt: '2026-10-05',
    location: 'Nantes',
    latitude: 47.2184,
    longitude: -1.5536,
    photoUrl: '',
    createdAt: '2026-10-05T10:00:00.000Z'
  };

  const sampleB: Pollution = {
    id: 'pol-2',
    title: 'Rejet chimique dans le canal',
    type: 'Chimique',
    description: 'Mousse suspecte en surface.',
    observedAt: '2026-10-12',
    location: 'Lyon',
    latitude: 45.764,
    longitude: 4.8357,
    photoUrl: '',
    createdAt: '2026-10-12T09:00:00.000Z'
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideStore([FavoritesState])]
    });
    store = TestBed.inject(Store);
  });

  it('starts with an empty favorites list and count 0', () => {
    expect(store.selectSnapshot(FavoritesState.items)).toEqual([]);
    expect(store.selectSnapshot(FavoritesState.countFavorites)).toBe(0);
    expect(store.selectSnapshot(FavoritesState.isFavorite('pol-1'))).toBe(false);
  });

  it('adds favorites immutably without duplicating existing IDs', () => {
    const initialRef = store.selectSnapshot(FavoritesState.items);

    store.dispatch(new AddFavorite(sampleA));
    const afterFirstAdd = store.selectSnapshot(FavoritesState.items);
    expect(afterFirstAdd).not.toBe(initialRef);
    expect(afterFirstAdd).toHaveLength(1);
    expect(store.selectSnapshot(FavoritesState.countFavorites)).toBe(1);
    expect(store.selectSnapshot(FavoritesState.isFavorite('pol-1'))).toBe(true);

    // Duplicate ID must be ignored
    store.dispatch(new AddFavorite({ ...sampleA, title: 'Doublon ignoré' }));
    expect(store.selectSnapshot(FavoritesState.items)).toHaveLength(1);
    expect(store.selectSnapshot(FavoritesState.items)[0].title).toBe(sampleA.title);
  });

  it('toggles and removes favorites immutably, and clears all favorites', () => {
    store.dispatch(new ToggleFavorite(sampleA));
    store.dispatch(new AddFavorite(sampleB));
    expect(store.selectSnapshot(FavoritesState.countFavorites)).toBe(2);

    const beforeRemoveRef = store.selectSnapshot(FavoritesState.items);
    store.dispatch(new RemoveFavorite('pol-1'));
    const afterRemoveRef = store.selectSnapshot(FavoritesState.items);

    expect(afterRemoveRef).not.toBe(beforeRemoveRef);
    expect(afterRemoveRef.map((p) => p.id)).toEqual(['pol-2']);
    expect(store.selectSnapshot(FavoritesState.isFavorite('pol-1'))).toBe(false);

    // Toggle existing item removes it; toggle again re-adds it
    store.dispatch(new ToggleFavorite(sampleB));
    expect(store.selectSnapshot(FavoritesState.countFavorites)).toBe(0);

    store.dispatch(new ToggleFavorite(sampleA));
    store.dispatch(new ToggleFavorite(sampleB));
    expect(store.selectSnapshot(FavoritesState.countFavorites)).toBe(2);

    store.dispatch(new ClearFavorites());
    expect(store.selectSnapshot(FavoritesState.items)).toEqual([]);
    expect(store.selectSnapshot(FavoritesState.countFavorites)).toBe(0);
  });
});
