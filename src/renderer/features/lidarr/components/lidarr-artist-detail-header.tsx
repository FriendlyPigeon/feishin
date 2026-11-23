import { forwardRef } from 'react';
import { useTranslation } from 'react-i18next';

import { LidarrAlbum, LidarrArtist } from '/@/renderer/api/lidarr/lidarr-types';
import { useLidarrConfig } from '/@/renderer/features/lidarr/store/lidarr.store';
import { LibraryHeader } from '/@/renderer/features/shared/components/library-header';
import { AppRoute } from '/@/renderer/router/routes';
import { sanitize } from '/@/renderer/utils/sanitize';
import { Badge } from '/@/shared/components/badge/badge';
import { Button } from '/@/shared/components/button/button';
import { Group } from '/@/shared/components/group/group';
import { Icon } from '/@/shared/components/icon/icon';
import { Spoiler } from '/@/shared/components/spoiler/spoiler';
import { Stack } from '/@/shared/components/stack/stack';
import { Text } from '/@/shared/components/text/text';
import { LibraryItem } from '/@/shared/types/domain-types';

interface LidarrArtistDetailHeaderProps {
    albums: LidarrAlbum[];
    artist: LidarrArtist;
    imageUrl: null | string;
    monitoredCount: number;
}

export const LidarrArtistDetailHeader = forwardRef<HTMLDivElement, LidarrArtistDetailHeaderProps>(
    ({ albums, artist, imageUrl, monitoredCount }, ref) => {
        const { t } = useTranslation();
        const lidarrConfig = useLidarrConfig();

        const lidarrUrl = lidarrConfig.url
            ? `${lidarrConfig.url.replace(/\/$/, '')}/artist/${artist.foreignArtistId}`
            : null;

        return (
            <LibraryHeader
                imageUrl={imageUrl}
                item={{
                    imageUrl,
                    route: AppRoute.LIBRARY_ALBUM_ARTISTS,
                    type: LibraryItem.ALBUM_ARTIST,
                }}
                ref={ref}
                title={artist.artistName}
            >
                <Stack gap="md" w="100%">
                    <Group gap="md">
                        <Badge variant="default">{t('page.lidarrArtist.notInLibrary')}</Badge>
                        {artist.artistType && <Text isMuted>{artist.artistType}</Text>}
                        <Text isMuted>{t('entity.albumWithCount', { count: albums.length })}</Text>
                        <Text isMuted>
                            {t('page.lidarrArtist.monitoredCount', { count: monitoredCount })}
                        </Text>
                    </Group>
                    {artist.disambiguation && (
                        <Text isMuted size="sm">
                            {artist.disambiguation}
                        </Text>
                    )}
                    <Group gap="sm">
                        {lidarrUrl && (
                            <Button
                                component="a"
                                href={lidarrUrl}
                                leftSection={<Icon icon="brandLidarr" size="sm" />}
                                rel="noopener noreferrer"
                                target="_blank"
                                variant="subtle"
                            >
                                {t('action.openIn.lidarr')}
                            </Button>
                        )}
                    </Group>
                    <Text isMuted size="sm">
                        {t('page.lidarrArtist.notInLibraryDescription')}
                    </Text>
                    {artist.overview && (
                        <Spoiler>
                            <Text dangerouslySetInnerHTML={{ __html: sanitize(artist.overview) }} />
                        </Spoiler>
                    )}
                </Stack>
            </LibraryHeader>
        );
    },
);

LidarrArtistDetailHeader.displayName = 'LidarrArtistDetailHeader';
