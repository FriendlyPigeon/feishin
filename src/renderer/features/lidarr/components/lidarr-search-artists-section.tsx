import { useQuery } from '@tanstack/react-query';
import { memo, useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { generatePath, useNavigate } from 'react-router';

import styles from './lidarr-search-artists-section.module.css';

import { normalizeLidarrArtist } from '/@/renderer/api/lidarr/lidarr-normalize';
import { LidarrArtistLookup } from '/@/renderer/api/lidarr/lidarr-types';
import { ItemImage } from '/@/renderer/components/item-image/item-image';
import { lidarrQueries } from '/@/renderer/features/lidarr/api/lidarr-queries';
import { LIDARR_PLACEHOLDER } from '/@/renderer/features/lidarr/lidarr-placeholders';
import { useAddArtistMutation } from '/@/renderer/features/lidarr/mutations/lidarr-mutations';
import { useLidarrActive, useLidarrConfig } from '/@/renderer/features/lidarr/store/lidarr.store';
import { CollapsibleCommandGroup } from '/@/renderer/features/search/components/collapsible-command-group';
import { CommandItemSelectable } from '/@/renderer/features/search/components/command-item-selectable';
import { AppRoute } from '/@/renderer/router/routes';
import { Box } from '/@/shared/components/box/box';
import { Flex } from '/@/shared/components/flex/flex';
import { Icon } from '/@/shared/components/icon/icon';
import { Spinner } from '/@/shared/components/spinner/spinner';
import { Text } from '/@/shared/components/text/text';
import { LibraryItem } from '/@/shared/types/domain-types';

interface LidarrSearchArtistItemProps {
    artist: LidarrArtistLookup;
    inLidarr: boolean;
    isPending: boolean;
    onSelect: (artist: LidarrArtistLookup) => void;
}

interface LidarrSearchArtistsSectionProps {
    debouncedQuery: string;
    expanded: boolean;
    isHome: boolean;
    onSelectResult: () => void;
    onToggle: () => void;
    query: string;
}

const LidarrSearchArtistItem = memo(function LidarrSearchArtistItem({
    artist,
    inLidarr,
    isPending,
    onSelect,
}: LidarrSearchArtistItemProps) {
    const { t } = useTranslation();
    const lidarrConfig = useLidarrConfig();

    const normalizedArtist = useMemo(
        () => normalizeLidarrArtist(artist, lidarrConfig.url, lidarrConfig.apiKey),
        [artist, lidarrConfig.apiKey, lidarrConfig.url],
    );

    return (
        <CommandItemSelectable
            onSelect={() => onSelect(artist)}
            value={`lidarr-search-${artist.foreignArtistId}`}
        >
            {() => (
                <Flex align="center" gap="sm" w="100%">
                    <div className={styles.itemGrid}>
                        <div className={styles.imageWrapper}>
                            <ItemImage
                                alt={artist.artistName}
                                className={styles.image}
                                height={40}
                                itemType={LibraryItem.ALBUM_ARTIST}
                                src={normalizedArtist.imageUrl || LIDARR_PLACEHOLDER}
                                width={40}
                            />
                        </div>
                        <div className={styles.metadataWrapper}>
                            <Text overflow="hidden">
                                {artist.artistName}
                                {artist.disambiguation ? (
                                    <Text component="span" isMuted size="sm">
                                        {' '}
                                        ({artist.disambiguation})
                                    </Text>
                                ) : null}
                            </Text>
                            <Text isMuted overflow="hidden" size="sm">
                                {artist.artistType ? `${artist.artistType} · ` : ''}
                                {inLidarr ? t('action.inLidarr') : t('action.addToLidarr')}
                            </Text>
                        </div>
                    </div>
                    <div className={styles.action}>
                        {isPending ? (
                            <Spinner size={16} />
                        ) : (
                            <Icon icon={inLidarr ? 'check' : 'plus'} size="sm" />
                        )}
                    </div>
                </Flex>
            )}
        </CommandItemSelectable>
    );
});

export function LidarrSearchArtistsSection({
    debouncedQuery,
    expanded,
    isHome,
    onSelectResult,
    onToggle,
    query,
}: LidarrSearchArtistsSectionProps) {
    const { t } = useTranslation();
    const lidarrActive = useLidarrActive();
    const navigate = useNavigate();
    const addArtistMutation = useAddArtistMutation();
    const [pendingMbid, setPendingMbid] = useState<null | string>(null);

    const shouldSearch =
        lidarrActive && isHome && query.trim().length > 0 && debouncedQuery.trim().length > 0;

    const artistLookupQuery = useQuery({
        ...lidarrQueries.artistLookup({
            enabled: shouldSearch,
            term: debouncedQuery,
        }),
        staleTime: 1000 * 60 * 5,
    });

    const lidarrArtistsQuery = useQuery(
        lidarrQueries.artists({ enabled: lidarrActive && query.trim().length > 0 }),
    );

    const lidarrMbidSet = useMemo(
        () => new Set((lidarrArtistsQuery.data || []).map((artist) => artist.foreignArtistId)),
        [lidarrArtistsQuery.data],
    );

    const results = useMemo(() => {
        const seen = new Set<string>();

        return (artistLookupQuery.data || []).filter((artist) => {
            if (seen.has(artist.foreignArtistId)) {
                return false;
            }

            seen.add(artist.foreignArtistId);
            return true;
        });
    }, [artistLookupQuery.data]);

    const handleSelect = useCallback(
        (artist: LidarrArtistLookup) => {
            if (!lidarrActive) {
                return;
            }

            const navigateToArtist = () => {
                onSelectResult();
                navigate(
                    generatePath(AppRoute.LIDARR_ARTIST_DETAIL, {
                        artistMbid: artist.foreignArtistId,
                    }),
                );
            };

            // Lookup results carry a Lidarr id when the artist is already added,
            // so this works even before the full artist list has loaded
            if ((artist.id ?? 0) > 0 || lidarrMbidSet.has(artist.foreignArtistId)) {
                navigateToArtist();
                return;
            }

            setPendingMbid(artist.foreignArtistId);
            addArtistMutation.mutate(
                {
                    artistMbid: artist.foreignArtistId,
                    artistName: artist.artistName,
                },
                {
                    onSettled: () => setPendingMbid(null),
                    onSuccess: navigateToArtist,
                },
            );
        },
        [addArtistMutation, lidarrActive, lidarrMbidSet, navigate, onSelectResult],
    );

    if (!lidarrActive || !isHome || query.trim() === '') {
        return null;
    }

    const hasResults = results.length > 0;
    const showEmpty = artistLookupQuery.isFetched && !hasResults;

    return (
        <CollapsibleCommandGroup
            expanded={expanded}
            heading={t('entity.lidarrArtistSearch')}
            onToggle={onToggle}
            subtitle={
                artistLookupQuery.isFetched ? (
                    <Text isMuted size="sm">
                        {results.length}
                    </Text>
                ) : null
            }
        >
            {artistLookupQuery.isLoading ? (
                <Box p="md">
                    <Spinner container />
                </Box>
            ) : showEmpty ? (
                <Box p="md">
                    <Text isMuted size="sm" ta="center">
                        {t('page.search.lidarrNoResults')}
                    </Text>
                </Box>
            ) : (
                results.map((artist) => (
                    <LidarrSearchArtistItem
                        artist={artist}
                        inLidarr={lidarrMbidSet.has(artist.foreignArtistId)}
                        isPending={pendingMbid === artist.foreignArtistId}
                        key={artist.foreignArtistId}
                        onSelect={handleSelect}
                    />
                ))
            )}
        </CollapsibleCommandGroup>
    );
}
