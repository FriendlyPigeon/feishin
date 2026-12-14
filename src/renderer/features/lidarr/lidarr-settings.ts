// Fork-only: keeps the Lidarr artist page sections in settings without a persist
// version bump, so upstream migrations never collide with ours.
const LIDARR_ITEMS = [
    // Right below the library albums
    { after: 'recentAlbums', id: 'lidarrMissingAlbums' },
    // Right below the library "Related artists"
    { after: 'similarArtists', id: 'lidarrSimilarArtists' },
];

type ArtistItem = { disabled?: boolean; id: string };
type ArtistItemsState = { general?: { artistItems?: ArtistItem[] } };

export const withLidarrArtistItem = <T>(merged: T, persisted: unknown): T => {
    const general = (merged as ArtistItemsState)?.general;
    if (!general || !Array.isArray(general.artistItems)) {
        return merged;
    }

    // lodash mergeWith merges arrays by index, which can leave duplicates
    const seen = new Set<string>();
    let items = general.artistItems.filter((item) => !seen.has(item.id) && seen.add(item.id));

    const persistedItems = (persisted as ArtistItemsState)?.general?.artistItems;

    for (const { after, id } of LIDARR_ITEMS) {
        if (persistedItems?.some((item) => item.id === id)) {
            continue;
        }

        // Fresh install or first run with this section: place it at its default spot
        const lidarrItem = items.find((item) => item.id === id) ?? { disabled: false, id };
        items = items.filter((item) => item.id !== id);
        const afterIndex = items.findIndex((item) => item.id === after);
        items.splice(afterIndex === -1 ? items.length : afterIndex + 1, 0, lidarrItem);
    }

    general.artistItems = items;
    return merged;
};
