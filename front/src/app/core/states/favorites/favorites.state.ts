import { Injectable } from '@angular/core';
import { Action, createSelector, Selector, State, StateContext } from '@ngxs/store';
import { Pollution } from '../../../models/pollution-declaration';
import { AddFavorite, ClearFavorites, RemoveFavorite, ToggleFavorite } from './favorites.actions';

export interface FavoritesStateModel {
  items: Pollution[];
}

export const INITIAL_FAVORITES_STATE: FavoritesStateModel = {
  items: []
};

@State<FavoritesStateModel>({
  name: 'favorites',
  defaults: INITIAL_FAVORITES_STATE
})
@Injectable()
export class FavoritesState {
  @Selector()
  static items(state: FavoritesStateModel): Pollution[] {
    return state.items;
  }

  @Selector()
  static countFavorites(state: FavoritesStateModel): number {
    return state.items.length;
  }

  @Selector()
  static favoriteIds(state: FavoritesStateModel): Set<string> {
    return new Set(state.items.map((item) => String(item.id)));
  }

  static isFavorite(pollutionId: number | string) {
    return createSelector([FavoritesState], (state: FavoritesStateModel) =>
      state.items.some((item) => String(item.id) === String(pollutionId))
    );
  }

  @Action(AddFavorite)
  addFavorite(ctx: StateContext<FavoritesStateModel>, action: AddFavorite): void {
    const state = ctx.getState();
    const targetId = String(action.pollution.id);
    const alreadyExists = state.items.some((item) => String(item.id) === targetId);

    if (alreadyExists) {
      return;
    }

    ctx.patchState({
      items: [...state.items, { ...action.pollution }]
    });
  }

  @Action(RemoveFavorite)
  removeFavorite(ctx: StateContext<FavoritesStateModel>, action: RemoveFavorite): void {
    const state = ctx.getState();
    const targetId = String(action.pollutionId);

    ctx.patchState({
      items: state.items.filter((item) => String(item.id) !== targetId)
    });
  }

  @Action(ClearFavorites)
  clearFavorites(ctx: StateContext<FavoritesStateModel>): void {
    ctx.setState({ items: [] });
  }

  @Action(ToggleFavorite)
  toggleFavorite(ctx: StateContext<FavoritesStateModel>, action: ToggleFavorite): void {
    const state = ctx.getState();
    const targetId = String(action.pollution.id);
    const exists = state.items.some((item) => String(item.id) === targetId);

    ctx.patchState({
      items: exists
        ? state.items.filter((item) => String(item.id) !== targetId)
        : [...state.items, { ...action.pollution }]
    });
  }
}
