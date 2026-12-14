import {
    LidarrAlbum,
    LidarrArtist,
    LidarrArtistLookup,
    LidarrImage,
    LidarrTrack,
} from '/@/renderer/api/lidarr/lidarr-types';
import {
    Album,
    AlbumArtist,
    ExplicitStatus,
    LibraryItem,
    RelatedArtist,
    ServerType,
    Song,
} from '/@/shared/types/domain-types';

export const LIDARR_SERVER_ID = 'lidarr';

// URL fragment (never sent to the server) that tells the image loader to render
// Lidarr covers directly instead of fetching them, since Lidarr and its remote
// cover hosts may omit CORS headers.
export const LIDARR_IMAGE_MARKER = '#lidarr';

const appendApiKey = (url: string, apiKey?: string): string => {
    if (!apiKey) {
        return url;
    }

    const separator = url.includes('?') ? '&' : '?';
    return `${url}${separator}apikey=${encodeURIComponent(apiKey)}`;
};

const toLidarrApiCoverUrl = (url: string, baseUrl: string): string => {
    const normalizedBase = baseUrl.replace(/\/$/, '');

    const albumMatch = url.match(/\/MediaCover\/Albums\/(\d+)\/([^?]+)/i);
    if (albumMatch) {
        return `${normalizedBase}/api/v1/mediacover/album/${albumMatch[1]}/${albumMatch[2]}`;
    }

    const artistMatch = url.match(/\/MediaCover\/(\d+)\/([^?]+)/i);
    if (artistMatch) {
        return `${normalizedBase}/api/v1/mediacover/artist/${artistMatch[1]}/${artistMatch[2]}`;
    }

    return url;
};

const resolveImageUrl = (
    image: LidarrImage | undefined,
    baseUrl?: string,
    apiKey?: string,
): null | string => {
    if (!image) {
        return null;
    }

    const localUrl = image.url;
    const normalizedBase = baseUrl?.replace(/\/$/, '');

    // Lidarr only appends ?lastWrite=... when the local cover file exists.
    // Before that (notably right after adding an artist) the local
    // /MediaCover or /MediaCoverProxy path 404s, so fall back to the remote
    // image until Lidarr finishes downloading the local cover.
    const isMediaCoverPath = Boolean(localUrl && /\/MediaCover\//i.test(localUrl));
    const hasLocalCoverFile = Boolean(localUrl && /[?&]lastWrite=/i.test(localUrl));
    const isProxyUrl = Boolean(localUrl && localUrl.includes('/MediaCoverProxy/'));
    // Lidarr's API media cover route only accepts jpg/png/gif. Files with
    // other extensions (notably .jpeg) must use the remote image instead.
    const isApiCoverCompatible = Boolean(localUrl && /\.(jpg|png|gif)(\?|$)/i.test(localUrl));

    if (
        localUrl &&
        !isProxyUrl &&
        (!isMediaCoverPath || (hasLocalCoverFile && isApiCoverCompatible))
    ) {
        const absoluteUrl = localUrl.startsWith('http')
            ? localUrl
            : normalizedBase
              ? `${normalizedBase}${localUrl.startsWith('/') ? '' : '/'}${localUrl}`
              : null;

        if (absoluteUrl) {
            const apiUrl = toLidarrApiCoverUrl(absoluteUrl, normalizedBase || '');
            const isLocal = normalizedBase ? apiUrl.startsWith(`${normalizedBase}/`) : false;
            return `${isLocal ? appendApiKey(apiUrl, apiKey) : apiUrl}${LIDARR_IMAGE_MARKER}`;
        }
    }

    return image.remoteUrl ? `${image.remoteUrl}${LIDARR_IMAGE_MARKER}` : null;
};

type LidarrImageType = 'cover' | 'poster';

const findLidarrImage = (
    images: LidarrImage[] | undefined,
    type: LidarrImageType,
): LidarrImage | undefined => {
    return images?.find((image) => image.coverType?.toLowerCase() === type);
};

const getImageUrl = (
    images: LidarrImage[] | undefined,
    type: LidarrImageType,
    baseUrl?: string,
    apiKey?: string,
): null | string => {
    return resolveImageUrl(findLidarrImage(images, type), baseUrl, apiKey);
};

export const hasResolvableLidarrImage = (
    images: LidarrImage[] | undefined,
    type: LidarrImageType = 'cover',
): boolean => {
    const selected = findLidarrImage(images, type);

    if (!selected) {
        return false;
    }

    if (selected.remoteUrl) {
        return true;
    }

    if (!selected.url) {
        return false;
    }

    if (selected.url.includes('/MediaCoverProxy/')) {
        return false;
    }

    const isMediaCoverPath = /\/MediaCover\//i.test(selected.url);
    const hasLocalCoverFile = /[?&]lastWrite=/i.test(selected.url);
    const isApiCoverCompatible = /\.(jpg|png|gif)(\?|$)/i.test(selected.url);

    return !isMediaCoverPath || (hasLocalCoverFile && isApiCoverCompatible);
};

const parseReleaseYear = (releaseDate: string | undefined): null | number => {
    if (!releaseDate) {
        return null;
    }

    const year = Number(releaseDate.slice(0, 4));
    return Number.isNaN(year) ? null : year;
};

const normalizeReleaseType = (albumType: string | undefined): string => {
    if (!albumType) {
        return 'album';
    }

    return albumType.toLowerCase().replace(/\s+/g, '-');
};

export const normalizeLidarrArtist = (
    artist: LidarrArtistLookup,
    baseUrl?: string,
    apiKey?: string,
): RelatedArtist => {
    return {
        id: artist.foreignArtistId,
        imageId: null,
        imageUrl: getImageUrl(artist.images, 'poster', baseUrl, apiKey),
        name: artist.artistName,
        userFavorite: false,
        userRating: null,
    };
};

// Track artist ids would be MBIDs, which library artist links can't resolve.
// An empty id makes shared table cells render the name as plain text. Albums
// keep the MBID: artist page grouping ("Appears on") compares against it.
const toUnlinkedArtist = (artist: RelatedArtist): RelatedArtist => ({ ...artist, id: '' });

export const normalizeLidarrAlbum = (
    album: LidarrAlbum,
    artist?: LidarrArtistLookup,
    baseUrl?: string,
    apiKey?: string,
): Album => {
    const albumArtist = artist || album.artist;
    const relatedArtist = albumArtist ? normalizeLidarrArtist(albumArtist, baseUrl, apiKey) : null;
    const albumArtists: RelatedArtist[] = relatedArtist ? [relatedArtist] : [];
    const releaseYear = parseReleaseYear(album.releaseDate);
    const releaseType = normalizeReleaseType(album.albumType);

    return {
        _itemType: LibraryItem.ALBUM,
        _serverId: LIDARR_SERVER_ID,
        _serverType: ServerType.JELLYFIN,
        albumArtistName: relatedArtist?.name || '',
        albumArtists,
        artists: albumArtists,
        blurHash: null,
        comment: null,
        createdAt: album.releaseDate || '',
        discs: null,
        dominantColor: null,
        duration: null,
        explicitStatus: null,
        gain: null,
        genres: [],
        id: album.foreignAlbumId,
        imageId: null,
        imageUrl: getImageUrl(album.images, 'cover', baseUrl, apiKey),
        isCompilation: releaseType === 'compilation',
        lastPlayedAt: null,
        mbzId: null,
        mbzReleaseGroupId: album.foreignAlbumId,
        missing: true,
        name: album.title,
        originalDate: null,
        originalYear: null,
        participants: null,
        peak: null,
        playCount: null,
        ratedAt: null,
        recordLabels: [],
        releaseDate: album.releaseDate || null,
        releaseType,
        releaseTypes: [releaseType],
        releaseYear,
        size: null,
        songCount: null,
        sortName: album.title,
        starredAt: null,
        tags: null,
        thumbHash: null,
        trackYearRange: null,
        updatedAt: album.releaseDate || '',
        userFavorite: false,
        userRating: null,
        version: null,
    };
};

export const isLidarrAlbumInLibrary = (lidarrAlbum: Album, libraryAlbums: Album[]): boolean => {
    if (lidarrAlbum.mbzReleaseGroupId) {
        const mbzMatch = libraryAlbums.find(
            (libraryAlbum) =>
                libraryAlbum.mbzReleaseGroupId &&
                libraryAlbum.mbzReleaseGroupId === lidarrAlbum.mbzReleaseGroupId,
        );
        if (mbzMatch) {
            return true;
        }
    }

    const normalizedLidarrName = lidarrAlbum.name.toLowerCase().trim();
    const fallbackMatch = libraryAlbums.find((libraryAlbum) => {
        const normalizedLibraryName = libraryAlbum.name.toLowerCase().trim();
        const nameMatch = normalizedLibraryName === normalizedLidarrName;
        const yearMatch =
            lidarrAlbum.releaseYear === null ||
            libraryAlbum.releaseYear === null ||
            lidarrAlbum.releaseYear === libraryAlbum.releaseYear;
        return nameMatch && yearMatch;
    });

    return Boolean(fallbackMatch);
};

export const normalizeLidarrAlbumArtist = (
    artist: LidarrArtist,
    baseUrl?: string,
    apiKey?: string,
): AlbumArtist => {
    const relatedArtist = normalizeLidarrArtist(artist, baseUrl, apiKey);

    return {
        _itemType: LibraryItem.ALBUM_ARTIST,
        _serverId: LIDARR_SERVER_ID,
        _serverType: ServerType.JELLYFIN,
        albumCount: null,
        biography: null,
        blurHash: null,
        dominantColor: null,
        duration: null,
        genres: [],
        id: artist.foreignArtistId,
        imageId: null,
        imageUrl: relatedArtist.imageUrl,
        lastPlayedAt: null,
        mbz: artist.foreignArtistId,
        missing: true,
        name: artist.artistName,
        playCount: null,
        ratedAt: null,
        similarArtists: null,
        songCount: null,
        starredAt: null,
        thumbHash: null,
        userFavorite: false,
        userRating: null,
    };
};

export const normalizeLidarrTrack = (
    track: LidarrTrack,
    album: LidarrAlbum,
    baseUrl?: string,
    apiKey?: string,
): Song => {
    const relatedArtist = toUnlinkedArtist(normalizeLidarrArtist(album.artist, baseUrl, apiKey));
    const albumArtists: RelatedArtist[] = [relatedArtist];
    const releaseYear = parseReleaseYear(album.releaseDate);
    const trackNumber = Number(track.trackNumber);

    return {
        _itemType: LibraryItem.SONG,
        _serverId: LIDARR_SERVER_ID,
        _serverType: ServerType.JELLYFIN,
        album: album.title,
        albumArtistName: relatedArtist.name,
        albumArtists,
        albumId: album.foreignAlbumId,
        artistName: relatedArtist.name,
        artists: albumArtists,
        bitDepth: null,
        bitRate: 0,
        blurHash: null,
        bpm: null,
        channels: null,
        codec: null,
        comment: null,
        compilation: album.albumType?.toLowerCase() === 'compilation',
        container: null,
        createdAt: album.releaseDate || '',
        date: album.releaseDate || null,
        discNumber: track.mediumNumber,
        discSubtitle: null,
        duration: track.duration,
        explicitStatus: track.explicit ? ExplicitStatus.EXPLICIT : null,
        folderId: null,
        gain: null,
        genres: [],
        id: String(track.id),
        imageId: null,
        imageUrl: null,
        lastPlayedAt: null,
        libraryId: null,
        libraryName: null,
        lyrics: null,
        mbzAlbumId: null,
        mbzAlbumType: album.albumType || null,
        mbzRecordingId: track.foreignRecordingId || null,
        mbzReleaseGroupId: album.foreignAlbumId || null,
        mbzTrackId: track.foreignTrackId || null,
        missing: !track.hasFile,
        name: track.title,
        originalDate: null,
        originalYear: null,
        participants: null,
        path: null,
        peak: null,
        playCount: 0,
        releaseDate: album.releaseDate || null,
        releaseYear,
        sampleRate: null,
        size: 0,
        sortName: track.title,
        tags: null,
        thumbHash: null,
        trackNumber: Number.isNaN(trackNumber) ? track.absoluteTrackNumber : trackNumber,
        trackSubtitle: null,
        updatedAt: album.releaseDate || '',
        userFavorite: false,
        userRating: null,
        year: releaseYear,
    };
};
