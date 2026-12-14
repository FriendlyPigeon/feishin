import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { lidarrQueries } from '/@/renderer/features/lidarr/api/lidarr-queries';
import { useLidarrActive, useLidarrConfig } from '/@/renderer/features/lidarr/store/lidarr.store';

const STALE_TIME = 1000 * 60 * 5;

// Case, accent and punctuation insensitive, so "AC/DC" matches "ACDC"
export const normalizeName = (name: string) =>
    name
        .normalize('NFD')
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]/gu, '');

// Resolves a library artist to its Lidarr artist, falling back to a name lookup
// when the library has no MusicBrainz ID.
export const useLidarrArtist = (artistName: string = '', artistMbid?: null | string) => {
    const active = useLidarrActive();
    const shouldUseLidarrLookup = active && !artistMbid && artistName.length > 0;

    const artistLookupQuery = useQuery({
        ...lidarrQueries.artistLookup({
            enabled: shouldUseLidarrLookup,
            term: artistName,
        }),
        staleTime: STALE_TIME,
    });

    // Only accept a name match: guessing could show or add an unrelated artist
    const lookupArtist = useMemo(() => {
        const target = normalizeName(artistName);
        if (!target) {
            return null;
        }
        return (
            (artistLookupQuery.data || []).find(
                (artist) => normalizeName(artist.artistName) === target,
            ) ?? null
        );
    }, [artistLookupQuery.data, artistName]);

    const effectiveArtistMbid = artistMbid || lookupArtist?.foreignArtistId || '';

    const artistByMbidQuery = useQuery({
        ...lidarrQueries.artistByMbid({
            enabled: active && effectiveArtistMbid.length > 0,
            mbid: effectiveArtistMbid,
        }),
        staleTime: STALE_TIME,
    });

    return {
        artistByMbidQuery,
        artistLookupQuery,
        effectiveArtistMbid,
        shouldUseLidarrLookup,
    };
};

export const useLidarrArtistUrl = (artistName?: string, artistMbid?: null | string) => {
    const { url } = useLidarrConfig();
    const lidarrArtist = useLidarrArtist(artistName, artistMbid).artistByMbidQuery.data;

    return lidarrArtist && url
        ? `${url.replace(/\/$/, '')}/artist/${lidarrArtist.foreignArtistId}`
        : null;
};
