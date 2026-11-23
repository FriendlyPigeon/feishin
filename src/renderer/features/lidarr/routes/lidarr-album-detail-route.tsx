import { useQuery } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';

import styles from './lidarr-album-detail-route.module.css';

import { normalizeLidarrAlbum } from '/@/renderer/api/lidarr/lidarr-normalize';
import { NativeScrollArea } from '/@/renderer/components/native-scroll-area/native-scroll-area';
import { lidarrQueries } from '/@/renderer/features/lidarr/api/lidarr-queries';
import { LidarrAlbumDetailHeader } from '/@/renderer/features/lidarr/components/lidarr-album-detail-header';
import { LidarrAlbumTrackList } from '/@/renderer/features/lidarr/components/lidarr-album-track-list';
import { LIDARR_PLACEHOLDER } from '/@/renderer/features/lidarr/lidarr-placeholders';
import { useMonitorAlbumMutation } from '/@/renderer/features/lidarr/mutations/lidarr-mutations';
import { useLidarrActive, useLidarrConfig } from '/@/renderer/features/lidarr/store/lidarr.store';
import { AnimatedPage } from '/@/renderer/features/shared/components/animated-page';
import { LibraryBackgroundOverlay } from '/@/renderer/features/shared/components/library-background-overlay';
import { LibraryContainer } from '/@/renderer/features/shared/components/library-container';
import { LibraryHeaderBar } from '/@/renderer/features/shared/components/library-header-bar';
import { PageErrorBoundary } from '/@/renderer/features/shared/components/page-error-boundary';
import { useFastAverageColor } from '/@/renderer/hooks';
import { AppRoute } from '/@/renderer/router/routes';
import { sanitize } from '/@/renderer/utils/sanitize';
import { Badge } from '/@/shared/components/badge/badge';
import { Button } from '/@/shared/components/button/button';
import { Center } from '/@/shared/components/center/center';
import { Group } from '/@/shared/components/group/group';
import { Spinner } from '/@/shared/components/spinner/spinner';
import { Spoiler } from '/@/shared/components/spoiler/spoiler';
import { Stack } from '/@/shared/components/stack/stack';
import { TextTitle } from '/@/shared/components/text-title/text-title';
import { Text } from '/@/shared/components/text/text';

const LidarrAlbumDetailRouteContent = () => {
    const { t } = useTranslation();
    const { albumId: albumIdParam } = useParams() as { albumId: string };
    const albumId = Number(albumIdParam);
    const active = useLidarrActive();
    const lidarrConfig = useLidarrConfig();
    const headerRef = useRef<HTMLDivElement>(null);
    const emptyTracksSinceRef = useRef<null | number>(null);
    const monitorAlbumMutation = useMonitorAlbumMutation();

    const enabled = active && Number.isFinite(albumId) && albumId > 0;

    const albumQuery = useQuery({
        ...lidarrQueries.album({
            albumId,
            enabled,
        }),
        staleTime: 1000 * 60 * 5,
    });

    const tracksQuery = useQuery({
        ...lidarrQueries.tracks({
            albumId,
            enabled,
        }),
        refetchInterval: (query) => {
            const data = query.state.data;
            if (!data || data.length > 0) {
                return false;
            }

            if (emptyTracksSinceRef.current === null) {
                emptyTracksSinceRef.current = Date.now();
            }

            return Date.now() - emptyTracksSinceRef.current < 30_000 ? 2000 : false;
        },
    });

    useEffect(() => {
        if ((tracksQuery.data?.length ?? 0) > 0) {
            emptyTracksSinceRef.current = null;
        }
    }, [tracksQuery.data]);

    const album = albumQuery.data;

    const normalizedAlbum = useMemo(
        () =>
            album
                ? normalizeLidarrAlbum(album, album.artist, lidarrConfig.url, lidarrConfig.apiKey)
                : null,
        [album, lidarrConfig.apiKey, lidarrConfig.url],
    );

    const imageUrl = normalizedAlbum?.imageUrl || LIDARR_PLACEHOLDER;

    const { background: backgroundColor } = useFastAverageColor({
        id: albumIdParam,
        src: imageUrl,
        srcLoaded: true,
    });

    const handleToggleMonitored = useCallback(() => {
        if (!album || !album.id) {
            return;
        }

        monitorAlbumMutation.mutate({
            albumId: album.id,
            artistId: album.artistId || 0,
            monitored: !album.monitored,
            search: false,
        });
    }, [album, monitorAlbumMutation]);

    const handleSearch = useCallback(() => {
        if (!album || !album.id) {
            return;
        }

        monitorAlbumMutation.mutate({
            albumId: album.id,
            artistId: album.artistId || 0,
            monitored: true,
            search: true,
        });
    }, [album, monitorAlbumMutation]);

    if (!active) {
        return (
            <AnimatedPage>
                <Center h="100%">
                    <Stack align="center" gap="md">
                        <Text isMuted>{t('page.lidarrAlbum.lidarrDisabled')}</Text>
                        <Button component={Link} to={AppRoute.SETTINGS} variant="subtle">
                            {t('common.setting', { count: 2 })}
                        </Button>
                    </Stack>
                </Center>
            </AnimatedPage>
        );
    }

    if (albumQuery.isLoading) {
        return <Spinner container />;
    }

    if (albumQuery.isError || !album) {
        return (
            <AnimatedPage>
                <Center h="100%">
                    <Stack align="center" gap="md">
                        <Text isMuted>{t('page.lidarrAlbum.notFound')}</Text>
                        <Button
                            component={Link}
                            to={AppRoute.LIBRARY_ALBUM_ARTISTS}
                            variant="subtle"
                        >
                            {t('common.back')}
                        </Button>
                    </Stack>
                </Center>
            </AnimatedPage>
        );
    }

    const tracks = tracksQuery.data || [];
    const selectedRelease =
        album.releases?.find((release) => release.monitored) ?? album.releases?.[0];
    const releaseTrackCount = selectedRelease?.trackCount ?? 0;
    const trackCount = tracks.length || releaseTrackCount;
    const isPending = monitorAlbumMutation.isPending;

    return (
        <AnimatedPage key={`lidarr-album-detail-${albumId}`}>
            <NativeScrollArea
                pageHeaderProps={{
                    backgroundColor: backgroundColor || undefined,
                    children: (
                        <LibraryHeaderBar>
                            <LibraryHeaderBar.Title>{album.title}</LibraryHeaderBar.Title>
                        </LibraryHeaderBar>
                    ),
                    offset: 200,
                    target: headerRef,
                }}
            >
                <LibraryBackgroundOverlay backgroundColor={backgroundColor} headerRef={headerRef} />
                <LibraryContainer>
                    <LidarrAlbumDetailHeader
                        album={album}
                        imageUrl={imageUrl}
                        isPending={isPending}
                        onSearch={handleSearch}
                        onToggleMonitored={handleToggleMonitored}
                        ref={headerRef}
                        trackCount={trackCount}
                    />
                    <div className={styles.contentContainer}>
                        <div className={styles.detailContainer}>
                            {album.overview && (
                                <Spoiler maxHeight={75}>
                                    <Text
                                        dangerouslySetInnerHTML={{
                                            __html: sanitize(album.overview),
                                        }}
                                        pb="md"
                                    />
                                </Spoiler>
                            )}
                            <div className={styles.contentLayout}>
                                <div className={styles.songsColumn}>
                                    <Stack gap="md">
                                        <Group gap="md">
                                            <TextTitle fw={700} order={3}>
                                                {t('page.lidarrAlbum.tracks')}
                                            </TextTitle>
                                            {trackCount > 0 && (
                                                <Badge variant="default">{trackCount}</Badge>
                                            )}
                                        </Group>
                                        <LidarrAlbumTrackList
                                            album={album}
                                            isLoading={tracksQuery.isLoading}
                                            tracks={tracks}
                                        />
                                    </Stack>
                                </div>
                                <div className={styles.metadataColumn}>
                                    <Stack gap="lg" w="100%">
                                        <Group gap="sm">
                                            <Badge variant="default">
                                                {t('page.lidarrAlbum.notInLibrary')}
                                            </Badge>
                                            <Badge variant={album.monitored ? 'filled' : 'default'}>
                                                {album.monitored
                                                    ? t('page.lidarrAlbum.monitored')
                                                    : t('page.lidarrAlbum.unmonitored')}
                                            </Badge>
                                        </Group>
                                        {album.disambiguation && (
                                            <div className={styles.metadataSection}>
                                                <Text fw={600} size="sm" tt="uppercase">
                                                    {t('page.lidarrAlbum.disambiguation')}
                                                </Text>
                                                <Text isMuted size="sm">
                                                    {album.disambiguation}
                                                </Text>
                                            </div>
                                        )}
                                        {album.genres && album.genres.length > 0 && (
                                            <div className={styles.metadataSection}>
                                                <Text fw={600} size="sm" tt="uppercase">
                                                    {t('entity.genre', {
                                                        count: album.genres.length,
                                                    })}
                                                </Text>
                                                <Text isMuted size="sm">
                                                    {album.genres.join(' / ')}
                                                </Text>
                                            </div>
                                        )}
                                        {album.secondaryTypes &&
                                            album.secondaryTypes.length > 0 && (
                                                <div className={styles.metadataSection}>
                                                    <Text fw={600} size="sm" tt="uppercase">
                                                        {t('page.lidarrAlbum.secondaryTypes')}
                                                    </Text>
                                                    <Text isMuted size="sm">
                                                        {album.secondaryTypes.join(', ')}
                                                    </Text>
                                                </div>
                                            )}
                                        {selectedRelease && (
                                            <div className={styles.metadataSection}>
                                                <Text fw={600} size="sm" tt="uppercase">
                                                    {t('page.lidarrAlbum.releaseInfo')}
                                                </Text>
                                                {selectedRelease.label &&
                                                    selectedRelease.label.length > 0 && (
                                                        <Text isMuted size="sm">
                                                            {t('page.lidarrAlbum.label')}:{' '}
                                                            {selectedRelease.label.join(', ')}
                                                        </Text>
                                                    )}
                                                {selectedRelease.country &&
                                                    selectedRelease.country.length > 0 && (
                                                        <Text isMuted size="sm">
                                                            {t('page.lidarrAlbum.country')}:{' '}
                                                            {selectedRelease.country.join(', ')}
                                                        </Text>
                                                    )}
                                                {selectedRelease.format && (
                                                    <Text isMuted size="sm">
                                                        {t('page.lidarrAlbum.format')}:{' '}
                                                        {selectedRelease.format}
                                                    </Text>
                                                )}
                                                {selectedRelease.status && (
                                                    <Text isMuted size="sm">
                                                        {t('page.lidarrAlbum.status')}:{' '}
                                                        {selectedRelease.status}
                                                    </Text>
                                                )}
                                            </div>
                                        )}
                                    </Stack>
                                </div>
                            </div>
                        </div>
                    </div>
                </LibraryContainer>
            </NativeScrollArea>
        </AnimatedPage>
    );
};

const LidarrAlbumDetailRoute = () => {
    return (
        <PageErrorBoundary>
            <LidarrAlbumDetailRouteContent />
        </PageErrorBoundary>
    );
};

export default LidarrAlbumDetailRoute;
