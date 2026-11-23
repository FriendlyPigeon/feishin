import formatDuration from 'format-duration';
import { forwardRef, Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { generatePath } from 'react-router';

import styles from './lidarr-album-detail-header.module.css';

import { LidarrAlbum } from '/@/renderer/api/lidarr/lidarr-types';
import { useLidarrConfig } from '/@/renderer/features/lidarr/store/lidarr.store';
import { LibraryHeader } from '/@/renderer/features/shared/components/library-header';
import { AppRoute } from '/@/renderer/router/routes';
import { formatPartialIsoDateUTC } from '/@/renderer/utils';
import { SEPARATOR_STRING } from '/@/shared/api/utils';
import { Button } from '/@/shared/components/button/button';
import { Group } from '/@/shared/components/group/group';
import { Icon } from '/@/shared/components/icon/icon';
import { Stack } from '/@/shared/components/stack/stack';
import { Text } from '/@/shared/components/text/text';
import { LibraryItem } from '/@/shared/types/domain-types';

interface LidarrAlbumDetailHeaderProps {
    album: LidarrAlbum;
    imageUrl: null | string;
    isPending: boolean;
    onSearch: () => void;
    onToggleMonitored: () => void;
    trackCount: number;
}

export const LidarrAlbumDetailHeader = forwardRef<HTMLDivElement, LidarrAlbumDetailHeaderProps>(
    ({ album, imageUrl, isPending, onSearch, onToggleMonitored, trackCount }, ref) => {
        const { t } = useTranslation();
        const lidarrConfig = useLidarrConfig();

        const duration = album.duration ?? 0;
        const releaseDate = album.releaseDate
            ? formatPartialIsoDateUTC(album.releaseDate)
            : undefined;
        const lidarrUrl = lidarrConfig.url
            ? `${lidarrConfig.url.replace(/\/$/, '')}/album/${album.foreignAlbumId}`
            : null;
        const artistRoute = generatePath(AppRoute.LIDARR_ARTIST_DETAIL, {
            artistMbid: album.artist.foreignArtistId,
        });

        const metadataItems = [
            { id: 'releaseDate', value: releaseDate },
            {
                id: 'trackCount',
                value: t('page.lidarrAlbum.trackCount', { count: trackCount }),
            },
            {
                id: 'duration',
                value: duration > 0 ? formatDuration(duration) : undefined,
            },
        ].filter((item) => Boolean(item.value));

        return (
            <LibraryHeader
                imageUrl={imageUrl}
                item={{
                    children: album.albumType ? (
                        <Text fw={600} size="md" tt="uppercase">
                            {album.albumType}
                        </Text>
                    ) : undefined,
                    imageUrl,
                    route: artistRoute,
                    type: LibraryItem.ALBUM,
                }}
                ref={ref}
                title={album.title}
            >
                <Stack gap="md" w="100%">
                    <Group className={styles.metadataGroup} gap="xs">
                        {metadataItems.map((item, index) => (
                            <Fragment key={item.id}>
                                {index === 0 && <Text isNoSelect>♫ </Text>}
                                {index > 0 && (
                                    <Text isMuted isNoSelect>
                                        {SEPARATOR_STRING}
                                    </Text>
                                )}
                                <Text fw={400}>{item.value}</Text>
                            </Fragment>
                        ))}
                    </Group>
                    <Group className={styles.metadataGroup}>
                        <Text>{album.artist.artistName}</Text>
                    </Group>
                    <Group gap="sm">
                        <Button
                            disabled={isPending}
                            leftSection={
                                <Icon icon={album.monitored ? 'minus' : 'plus'} size="sm" />
                            }
                            onClick={onToggleMonitored}
                            size="compact-sm"
                            variant="subtle"
                        >
                            {album.monitored
                                ? t('page.lidarrAlbum.unmonitor')
                                : t('page.lidarrAlbum.monitor')}
                        </Button>
                        <Button
                            disabled={isPending}
                            leftSection={<Icon icon="search" size="sm" />}
                            onClick={onSearch}
                            size="compact-sm"
                            variant="subtle"
                        >
                            {t('page.lidarrAlbum.search')}
                        </Button>
                        {lidarrUrl && (
                            <Button
                                component="a"
                                href={lidarrUrl}
                                leftSection={<Icon icon="brandLidarr" size="sm" />}
                                rel="noopener noreferrer"
                                size="compact-sm"
                                target="_blank"
                                variant="subtle"
                            >
                                {t('action.openIn.lidarr')}
                            </Button>
                        )}
                    </Group>
                </Stack>
            </LibraryHeader>
        );
    },
);

LidarrAlbumDetailHeader.displayName = 'LidarrAlbumDetailHeader';
