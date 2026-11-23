import formatDuration from 'format-duration';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import styles from './lidarr-album-track-list.module.css';

import { normalizeLidarrTrack } from '/@/renderer/api/lidarr/lidarr-normalize';
import { LidarrAlbum, LidarrTrack } from '/@/renderer/api/lidarr/lidarr-types';
import { useItemListColumnReorder } from '/@/renderer/components/item-list/helpers/use-item-list-column-reorder';
import { useItemListColumnResize } from '/@/renderer/components/item-list/helpers/use-item-list-column-resize';
import { ItemTableList } from '/@/renderer/components/item-list/item-table-list/item-table-list';
import { ItemTableListColumn } from '/@/renderer/components/item-list/item-table-list/item-table-list-column';
import { ItemControls } from '/@/renderer/components/item-list/types';
import { useLidarrConfig } from '/@/renderer/features/lidarr/store/lidarr.store';
import { useSettingsStore } from '/@/renderer/store';
import { Badge } from '/@/shared/components/badge/badge';
import { Group } from '/@/shared/components/group/group';
import { Spinner } from '/@/shared/components/spinner/spinner';
import { Text } from '/@/shared/components/text/text';
import { LibraryItem } from '/@/shared/types/domain-types';
import { ItemListKey, TableColumn } from '/@/shared/types/types';

interface LidarrAlbumTrackListProps {
    album: LidarrAlbum;
    isLoading: boolean;
    tracks: LidarrTrack[];
}

export const LidarrAlbumTrackList = ({ album, isLoading, tracks }: LidarrAlbumTrackListProps) => {
    const { t } = useTranslation();
    const lidarrConfig = useLidarrConfig();
    const tableConfig = useSettingsStore((state) => state.lists[ItemListKey.ALBUM_DETAIL]?.table);

    const songs = useMemo(() => {
        return tracks
            .map((track) =>
                normalizeLidarrTrack(track, album, lidarrConfig.url, lidarrConfig.apiKey),
            )
            .sort((a, b) => a.discNumber - b.discNumber || a.trackNumber - b.trackNumber);
    }, [album, lidarrConfig.apiKey, lidarrConfig.url, tracks]);

    const columns = useMemo(() => {
        return (tableConfig?.columns || []).filter(
            (column) =>
                column.id !== TableColumn.USER_FAVORITE && column.id !== TableColumn.USER_RATING,
        );
    }, [tableConfig?.columns]);

    const { handleColumnReordered } = useItemListColumnReorder({
        itemListKey: ItemListKey.ALBUM_DETAIL,
    });

    const { handleColumnResized } = useItemListColumnResize({
        itemListKey: ItemListKey.ALBUM_DETAIL,
    });

    const discGroups = useMemo(() => {
        const groups: Array<{ discNumber: number; duration: number; itemCount: number }> = [];
        let currentDisc = -1;

        for (const song of songs) {
            if (song.discNumber !== currentDisc) {
                groups.push({ discNumber: song.discNumber, duration: 0, itemCount: 0 });
                currentDisc = song.discNumber;
            }

            const group = groups[groups.length - 1];
            group.duration += song.duration;
            group.itemCount += 1;
        }

        return groups;
    }, [songs]);

    const groups = useMemo(() => {
        if (discGroups.length <= 1) {
            return undefined;
        }

        return discGroups.map((discGroup) => ({
            cellClassName: styles.discGroupRowCell,
            itemCount: discGroup.itemCount,
            render: () => (
                <Group gap="sm" px="md">
                    <Text fw={600} size="sm" tt="uppercase">
                        {t('page.lidarrAlbum.disc', { number: discGroup.discNumber })}
                    </Text>
                    <Badge size="sm" variant="default">
                        {discGroup.itemCount}
                    </Badge>
                    <Text isMuted size="sm">
                        {formatDuration(discGroup.duration)}
                    </Text>
                </Group>
            ),
            rowHeight: 40,
        }));
    }, [discGroups, t]);

    const overrideControls: Partial<ItemControls> = useMemo(
        () => ({
            onClick: () => {},
            onDoubleClick: () => {},
            onFavorite: () => {},
            onMore: () => {},
            onPlay: () => {},
            onRating: () => {},
        }),
        [],
    );

    if (isLoading) {
        return <Spinner container />;
    }

    if (songs.length === 0) {
        return (
            <Text isMuted size="sm">
                {t('page.lidarrAlbum.noTracks')}
            </Text>
        );
    }

    if (!tableConfig || columns.length === 0) {
        return null;
    }

    return (
        <ItemTableList
            autoFitColumns={tableConfig.autoFitColumns}
            CellComponent={ItemTableListColumn}
            columns={columns}
            data={songs}
            enableAlternateRowColors={tableConfig.enableAlternateRowColors}
            enableDrag={false}
            enableDragScroll={false}
            enableEntranceAnimation={false}
            enableExpansion={false}
            enableHeader={tableConfig.enableHeader}
            enableHorizontalBorders={tableConfig.enableHorizontalBorders}
            enableRowHoverHighlight={tableConfig.enableRowHoverHighlight}
            enableSelection={false}
            enableSelectionDialog={false}
            enableStickyGroupRows
            enableStickyHeader
            enableVerticalBorders={tableConfig.enableVerticalBorders}
            groups={groups}
            itemType={LibraryItem.SONG}
            onColumnReordered={handleColumnReordered}
            onColumnResized={handleColumnResized}
            overrideControls={overrideControls}
            size={tableConfig.size}
        />
    );
};
