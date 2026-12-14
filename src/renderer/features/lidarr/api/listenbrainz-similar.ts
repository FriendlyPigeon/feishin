import axios from 'axios';

// ListenBrainz Labs similar-artists dataset (no auth, CORS enabled). The algorithm
// is the long-history session model; results come back sorted by score.
const SIMILAR_ARTISTS_URL = 'https://labs.api.listenbrainz.org/similar-artists/json';
const SIMILAR_ARTISTS_ALGORITHM =
    'session_based_days_7500_session_300_contribution_5_threshold_10_limit_100_filter_True_skip_30';

export interface SimilarArtist {
    mbid: string;
    name: string;
}

interface ListenBrainzSimilarArtist {
    artist_mbid: string;
    name: string;
}

export const fetchSimilarArtists = async (mbid: string): Promise<SimilarArtist[]> => {
    const response = await axios.get<ListenBrainzSimilarArtist[]>(SIMILAR_ARTISTS_URL, {
        params: { algorithm: SIMILAR_ARTISTS_ALGORITHM, artist_mbids: mbid },
    });

    return (response.data || [])
        .filter((artist) => artist.artist_mbid && artist.artist_mbid !== mbid)
        .map((artist) => ({ mbid: artist.artist_mbid, name: artist.name }));
};
