import { useQuery } from '@tanstack/react-query';
import { useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';

import { normalizeLidarrArtist } from '/@/renderer/api/lidarr/lidarr-normalize';
import { NativeScrollArea } from '/@/renderer/components/native-scroll-area/native-scroll-area';
import { lidarrQueries } from '/@/renderer/features/lidarr/api/lidarr-queries';
import { LidarrArtistDetailHeader } from '/@/renderer/features/lidarr/components/lidarr-artist-detail-header';
import { LidarrArtistDiscography } from '/@/renderer/features/lidarr/components/lidarr-artist-discography';
import { LIDARR_ARTIST_PLACEHOLDER } from '/@/renderer/features/lidarr/lidarr-placeholders';
import { useLidarrActive, useLidarrConfig } from '/@/renderer/features/lidarr/store/lidarr.store';
import { AnimatedPage } from '/@/renderer/features/shared/components/animated-page';
import { LibraryBackgroundOverlay } from '/@/renderer/features/shared/components/library-background-overlay';
import { LibraryContainer } from '/@/renderer/features/shared/components/library-container';
import { LibraryHeaderBar } from '/@/renderer/features/shared/components/library-header-bar';
import { PageErrorBoundary } from '/@/renderer/features/shared/components/page-error-boundary';
import { useFastAverageColor } from '/@/renderer/hooks';
import { AppRoute } from '/@/renderer/router/routes';
import { Button } from '/@/shared/components/button/button';
import { Center } from '/@/shared/components/center/center';
import { Grid } from '/@/shared/components/grid/grid';
import { Spinner } from '/@/shared/components/spinner/spinner';
import { Stack } from '/@/shared/components/stack/stack';
import { Text } from '/@/shared/components/text/text';

const LidarrArtistDetailRouteContent = () => {
    const { t } = useTranslation();
    const { artistMbid } = useParams() as { artistMbid: string };
    const active = useLidarrActive();
    const lidarrConfig = useLidarrConfig();
    const headerRef = useRef<HTMLDivElement>(null);

    const artistQuery = useQuery({
        ...lidarrQueries.artistByMbid({
            enabled: active && Boolean(artistMbid),
            mbid: artistMbid,
        }),
        staleTime: 1000 * 60 * 5,
    });

    const artist = artistQuery.data;
    const artistId = artist?.id && artist.id > 0 ? artist.id : null;

    const albumsQuery = useQuery({
        ...lidarrQueries.albumsByArtist({
            artistId: artistId || 0,
            enabled: active && Boolean(artistId),
        }),
    });

    const normalizedArtist = useMemo(
        () =>
            artist ? normalizeLidarrArtist(artist, lidarrConfig.url, lidarrConfig.apiKey) : null,
        [artist, lidarrConfig.apiKey, lidarrConfig.url],
    );

    const imageUrl = normalizedArtist?.imageUrl || LIDARR_ARTIST_PLACEHOLDER;

    const { background: backgroundColor } = useFastAverageColor({
        id: artistMbid,
        src: imageUrl,
        srcLoaded: true,
    });

    if (!active) {
        return (
            <AnimatedPage>
                <Center h="100%">
                    <Stack align="center" gap="md">
                        <Text isMuted>{t('page.lidarrArtist.lidarrDisabled')}</Text>
                        <Button component={Link} to={AppRoute.SETTINGS} variant="subtle">
                            {t('common.setting', { count: 2 })}
                        </Button>
                    </Stack>
                </Center>
            </AnimatedPage>
        );
    }

    if (artistQuery.isLoading) {
        return <Spinner container />;
    }

    if (artistQuery.isError || !artist) {
        return (
            <AnimatedPage>
                <Center h="100%">
                    <Stack align="center" gap="md">
                        <Text isMuted>{t('page.lidarrArtist.notFound')}</Text>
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

    const albums = albumsQuery.data || [];
    const monitoredCount = albums.filter((album) => album.monitored).length;

    return (
        <AnimatedPage key={`lidarr-artist-detail-${artistMbid}`}>
            <NativeScrollArea
                pageHeaderProps={{
                    backgroundColor: backgroundColor || undefined,
                    children: (
                        <LibraryHeaderBar>
                            <LibraryHeaderBar.Title>{artist.artistName}</LibraryHeaderBar.Title>
                        </LibraryHeaderBar>
                    ),
                    offset: 200,
                    target: headerRef,
                }}
            >
                <LibraryBackgroundOverlay backgroundColor={backgroundColor} headerRef={headerRef} />
                <LibraryContainer>
                    <LidarrArtistDetailHeader
                        albums={albums}
                        artist={artist}
                        imageUrl={imageUrl}
                        monitoredCount={monitoredCount}
                        ref={headerRef}
                    />
                    <Grid gap="2xl">
                        <LidarrArtistDiscography
                            artistMbid={artistMbid}
                            artistName={artist.artistName}
                            libraryAlbums={[]}
                        />
                    </Grid>
                </LibraryContainer>
            </NativeScrollArea>
        </AnimatedPage>
    );
};

const LidarrArtistDetailRoute = () => {
    return (
        <PageErrorBoundary>
            <LidarrArtistDetailRouteContent />
        </PageErrorBoundary>
    );
};

export default LidarrArtistDetailRoute;
