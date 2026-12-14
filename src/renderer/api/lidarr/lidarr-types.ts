export interface LidarrAddArtistBody {
    addOptions?: {
        albumsToMonitor?: string[];
        ignoreExistingAlbums?: boolean;
        monitor?: string;
        monitored?: boolean;
        searchForMissingAlbums?: boolean;
    };
    artistName: string;
    foreignArtistId: string;
    metadataProfileId: number;
    monitored: boolean;
    qualityProfileId: number;
    rootFolderPath: string;
}

export interface LidarrAlbum {
    albumType: string;
    artist: LidarrArtistLookup;
    artistId?: number;
    disambiguation?: string;
    duration?: number;
    foreignAlbumId: string;
    genres?: string[];
    id?: number;
    images: LidarrImage[];
    monitored: boolean;
    overview?: string;
    releaseDate?: string;
    releases?: LidarrAlbumRelease[];
    secondaryTypes?: string[];
    title: string;
}

export interface LidarrAlbumRelease {
    country?: string[];
    duration?: number;
    format?: string;
    id: number;
    label?: string[];
    media?: LidarrMedium[];
    monitored: boolean;
    status?: string;
    title?: string;
    trackCount?: number;
}

export interface LidarrArtist extends LidarrArtistLookup {
    albums: LidarrAlbum[];
    statistics?: { trackFileCount?: number };
}

export interface LidarrArtistLookup {
    artistName: string;
    artistType?: string;
    disambiguation?: string;
    foreignArtistId: string;
    id?: number;
    images: LidarrImage[];
    monitored: boolean;
    overview?: string;
}

export interface LidarrCommandBody {
    albumIds?: number[];
    artistId?: number;
    name: string;
}

export interface LidarrImage {
    coverType: string;
    extension: string;
    remoteUrl: string;
    url: string;
}

export interface LidarrMedium {
    mediumFormat?: string;
    mediumName?: string;
    mediumNumber: number;
}

export interface LidarrMetadataProfile {
    id: number;
    name: string;
}

export interface LidarrMonitorAlbumsBody {
    albumIds: number[];
    monitored: boolean;
}

export interface LidarrQualityProfile {
    id: number;
    name: string;
}

export interface LidarrRootFolder {
    accessible: string;
    freeSpace: number;
    id: number;
    path: string;
    unmappedFolders: unknown[];
}

export interface LidarrSystemStatus {
    appData: string;
    branch: string;
    buildTime: string;
    isDebug: boolean;
    isDocker: boolean;
    isLinux: boolean;
    isNetCore: boolean;
    isOsx: boolean;
    isProduction: boolean;
    isWindows: boolean;
    migrationVersion: number;
    osName: string;
    runtimeName: string;
    runtimeVersion: string;
    startupPath: string;
    urlBase: string;
    version: string;
}

export interface LidarrTrack {
    absoluteTrackNumber: number;
    albumId: number;
    duration: number;
    explicit: boolean;
    foreignRecordingId: string;
    foreignTrackId: string;
    hasFile: boolean;
    id: number;
    mediumNumber: number;
    title: string;
    trackFileId: number;
    trackNumber: string;
}
