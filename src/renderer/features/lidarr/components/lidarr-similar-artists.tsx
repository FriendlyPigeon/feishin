import { useQuery } from '@tanstack/react-query';
import { memo, useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { generatePath, useNavigate } from 'react-router';

import styles from './lidarr-artist-discography.module.css';

import { LIDARR_SERVER_ID, normalizeLidarrArtist } from '/@/renderer/api/lidarr/lidarr-normalize';
import { LidarrArtist } from '/@/renderer/api/lidarr/lidarr-types';
import {
    GridCarousel,
    GridCarouselSkeletonFallback,
} from '/@/renderer/components/grid-carousel/grid-carousel-v2';
import { MemoizedItemCard } from '/@/renderer/components/item-card/item-card';
import { useGridRows } from '/@/renderer/components/item-list/helpers/use-grid-rows';
import { artistsQueries } from '/@/renderer/features/artists/api/artists-api';
import { lidarrQueries } from '/@/renderer/features/lidarr/api/lidarr-queries';
import { SimilarArtist } from '/@/renderer/features/lidarr/api/listenbrainz-similar';
import {
    normalizeName,
    useLidarrArtist,
} from '/@/renderer/features/lidarr/hooks/use-lidarr-artist';
import { LIDARR_PLACEHOLDER } from '/@/renderer/features/lidarr/lidarr-placeholders';
import { useAddArtistMutation } from '/@/renderer/features/lidarr/mutations/lidarr-mutations';
import { useLidarrActive, useLidarrConfig } from '/@/renderer/features/lidarr/store/lidarr.store';
import { PlayButton } from '/@/renderer/features/shared/components/play-button';
import { AppRoute } from '/@/renderer/router/routes';
import { useCurrentServer } from '/@/renderer/store';
import { Grid } from '/@/shared/components/grid/grid';
import { Icon } from '/@/shared/components/icon/icon';
import { TextTitle } from '/@/shared/components/text-title/text-title';
import { Tooltip } from '/@/shared/components/tooltip/tooltip';
import { AlbumArtist, LibraryItem, ServerType } from '/@/shared/types/domain-types';
import { ItemListKey } from '/@/shared/types/types';

const MAX_ARTISTS = 20;
const ONE_DAY = 1000 * 60 * 60 * 24;

interface LidarrSimilarArtistsProps {
    artistMbid?: null | string;
    artistName: string;
    order?: number;
    // Library artist id, used to read the server's own related artists
    routeId: string;
}

const LidarrSimilarArtistCard = memo(function LidarrSimilarArtistCard({
    artist,
    isPending,
    lidarrArtist,
    onAdd,
}: {
    artist: SimilarArtist;
    isPending: boolean;
    lidarrArtist?: LidarrArtist;
    onAdd: (artist: SimilarArtist) => void;
}) {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const active = useLidarrActive();
    const { apiKey, url } = useLidarrConfig();
    const rows = useGridRows(LibraryItem.ALBUM_ARTIST, ItemListKey.ALBUM_ARTIST);

    // Artists not yet in Lidarr only have images via a metadata lookup
    const lookupQuery = useQuery({
        ...lidarrQueries.artistLookup({
            enabled: active && !lidarrArtist,
            term: `lidarr:${artist.mbid}`,
        }),
        staleTime: ONE_DAY,
    });
    const imageSource = lidarrArtist ?? lookupQuery.data?.[0];

    const data = useMemo(
        (): AlbumArtist => ({
            _itemType: LibraryItem.ALBUM_ARTIST,
            _serverId: LIDARR_SERVER_ID,
            _serverType: ServerType.JELLYFIN,
            albumCount: null,
            biography: null,
            blurHash: null,
            dominantColor: null,
            duration: null,
            genres: [],
            id: artist.mbid,
            imageId: null,
            imageUrl:
                (imageSource && normalizeLidarrArtist(imageSource, url, apiKey).imageUrl) ||
                LIDARR_PLACEHOLDER,
            lastPlayedAt: null,
            mbz: artist.mbid,
            missing: null,
            name: artist.name,
            playCount: null,
            ratedAt: null,
            similarArtists: null,
            songCount: null,
            starredAt: null,
            thumbHash: null,
            userFavorite: false,
            userRating: null,
        }),
        [apiKey, artist.mbid, artist.name, imageSource, url],
    );

    const handleOpen = useCallback(() => {
        if (lidarrArtist) {
            navigate(generatePath(AppRoute.LIDARR_ARTIST_DETAIL, { artistMbid: artist.mbid }));
            return;
        }
        window.open(`https://listenbrainz.org/artist/${artist.mbid}`, '_blank');
    }, [artist.mbid, lidarrArtist, navigate]);

    return (
        <div
            className={`${styles.albumCard} ${styles.clickable}`}
            onClick={handleOpen}
            onKeyDown={(e) => {
                // Ignore keys bubbling up from the nested add button
                if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    handleOpen();
                }
            }}
            role="link"
            tabIndex={0}
        >
            {lidarrArtist && (
                <div className={styles.monitoredBadge}>
                    <Icon icon="check" size="sm" />
                </div>
            )}
            <MemoizedItemCard
                data={data}
                enableDrag={false}
                enableNavigation={false}
                isRound
                itemType={LibraryItem.ALBUM_ARTIST}
                overlay={
                    lidarrArtist ? undefined : (
                        <div className={styles.albumCardOverlay}>
                            <Tooltip label={t('action.addArtistToLidarr')}>
                                <PlayButton
                                    icon="plus"
                                    loading={isPending}
                                    onClick={() => onAdd(artist)}
                                />
                            </Tooltip>
                        </div>
                    )
                }
                rows={rows}
                type="poster"
            />
        </div>
    );
});

export const LidarrSimilarArtists = memo(function LidarrSimilarArtists({
    artistMbid,
    artistName,
    order,
    routeId,
}: LidarrSimilarArtistsProps) {
    const { t } = useTranslation();
    const active = useLidarrActive();
    const server = useCurrentServer();
    const rows = useGridRows(LibraryItem.ALBUM_ARTIST, ItemListKey.ALBUM_ARTIST);
    const addArtistMutation = useAddArtistMutation();
    const [pendingMbid, setPendingMbid] = useState<null | string>(null);

    const { effectiveArtistMbid } = useLidarrArtist(artistName, artistMbid);

    const similarQuery = useQuery(
        lidarrQueries.similarArtists({ enabled: active, mbid: effectiveArtistMbid }),
    );
    const lidarrArtistsQuery = useQuery(lidarrQueries.artists({ enabled: active }));
    // Same query (and cache entry) as the library "Related artists" section
    const libraryInfoQuery = useQuery({
        ...artistsQueries.albumArtistInfo({
            query: { id: routeId, limit: 10 },
            serverId: server?.id,
        }),
        enabled: active && Boolean(server?.id && routeId),
    });

    const lidarrByMbid = useMemo(
        () => new Map((lidarrArtistsQuery.data || []).map((a) => [a.foreignArtistId, a])),
        [lidarrArtistsQuery.data],
    );

    // Hide artists we already have music for: in Lidarr with files, or related
    // artists the library already knows about
    const artists = useMemo(() => {
        const libraryNames = new Set(
            (libraryInfoQuery.data?.similarArtists || []).map((a) => normalizeName(a.name)),
        );
        libraryNames.add(normalizeName(artistName));

        return (similarQuery.data || [])
            .filter(
                (artist) =>
                    !((lidarrByMbid.get(artist.mbid)?.statistics?.trackFileCount ?? 0) > 0) &&
                    !libraryNames.has(normalizeName(artist.name)),
            )
            .slice(0, MAX_ARTISTS);
    }, [artistName, libraryInfoQuery.data, lidarrByMbid, similarQuery.data]);

    const handleAdd = useCallback(
        (artist: SimilarArtist) => {
            setPendingMbid(artist.mbid);
            addArtistMutation.mutate(
                { artistMbid: artist.mbid, artistName: artist.name },
                { onSettled: () => setPendingMbid(null) },
            );
        },
        [addArtistMutation],
    );

    const cards = useMemo(
        () =>
            artists.map((artist) => ({
                content: (
                    <LidarrSimilarArtistCard
                        artist={artist}
                        isPending={pendingMbid === artist.mbid}
                        lidarrArtist={lidarrByMbid.get(artist.mbid)}
                        onAdd={handleAdd}
                    />
                ),
                id: artist.mbid,
            })),
        [artists, handleAdd, lidarrByMbid, pendingMbid],
    );

    const title = (
        <div className={styles.sectionTitle}>
            <TextTitle fw={700} order={3}>
                {t('page.albumArtistDetail.lidarrSimilarArtists')}
            </TextTitle>
            <div className={styles.albumSectionDivider} />
        </div>
    );

    const isLoading = similarQuery.isLoading || lidarrArtistsQuery.isLoading;
    const hasFailed = similarQuery.isError || lidarrArtistsQuery.isError;

    if (!active || !effectiveArtistMbid || hasFailed || (!isLoading && cards.length === 0)) {
        return null;
    }

    return (
        <Grid.Col order={order} span={12}>
            {isLoading ? (
                <GridCarouselSkeletonFallback
                    placeholderItemType={LibraryItem.ALBUM_ARTIST}
                    placeholderRound
                    placeholderRows={rows}
                    rowCount={1}
                    title={title}
                />
            ) : (
                <GridCarousel
                    cards={cards}
                    onNextPage={() => {}}
                    onPrevPage={() => {}}
                    rowCount={1}
                    title={title}
                />
            )}
        </Grid.Col>
    );
});
