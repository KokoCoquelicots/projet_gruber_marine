import { Pollution } from '../../../models/pollution-declaration';

export class AddFavorite {
  static readonly type = '[Favorites] Add Favorite';

  constructor(public readonly pollution: Pollution) {}
}

export class RemoveFavorite {
  static readonly type = '[Favorites] Remove Favorite';

  constructor(public readonly pollutionId: number | string) {}
}

export class ClearFavorites {
  static readonly type = '[Favorites] Clear Favorites';
}

export class ToggleFavorite {
  static readonly type = '[Favorites] Toggle Favorite';

  constructor(public readonly pollution: Pollution) {}
}
