// Fork-only: keeps the Lidarr artist page section in settings without a persist
// version bump, so upstream migrations never collide with ours.
const LIDARR_ITEM = 'lidarrMissingAlbums';
const AFTER_ITEM = 'recentAlbums';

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

    const hadLidarr = (persisted as ArtistItemsState)?.general?.artistItems?.some(
        (item) => item.id === LIDARR_ITEM,
    );

    if (!hadLidarr) {
        // Fresh install or first run on the fork: place it right below the library albums
        const lidarrItem = items.find((item) => item.id === LIDARR_ITEM) ?? {
            disabled: false,
            id: LIDARR_ITEM,
        };
        items = items.filter((item) => item.id !== LIDARR_ITEM);
        const afterIndex = items.findIndex((item) => item.id === AFTER_ITEM);
        items.splice(afterIndex === -1 ? items.length : afterIndex + 1, 0, lidarrItem);
    }

    general.artistItems = items;
    return merged;
};
