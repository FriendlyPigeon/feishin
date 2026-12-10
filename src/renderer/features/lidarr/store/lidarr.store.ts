import merge from 'lodash/merge';
import omit from 'lodash/omit';
import { useEffect } from 'react';
import { devtools, persist } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import { shallow } from 'zustand/shallow';
import { createWithEqualityFn } from 'zustand/traditional';

import { lidarrClient } from '/@/renderer/api/lidarr/lidarr-client';

export type LidarrArtistMonitorMode = 'all' | 'future' | 'none';

export interface LidarrConfig {
    apiKey: string;
    enabled: boolean;
    url: string;
}

export interface LidarrConnectionStatus {
    error: null | string;
    isReachable: boolean | null;
    isTesting: boolean;
}

export interface LidarrDefaults {
    artistMonitorMode: LidarrArtistMonitorMode;
    metadataProfileId: null | number;
    qualityProfileId: null | number;
    rootFolderPath: null | string;
    searchForMissingAlbums: boolean;
}

export interface LidarrSlice extends LidarrState {
    actions: {
        setConfig: (config: Partial<LidarrConfig>) => void;
        setDefaults: (defaults: Partial<LidarrDefaults>) => void;
        setStatus: (status: LidarrConnectionStatus) => void;
    };
}

export interface LidarrState extends LidarrConfig, LidarrDefaults {
    status: LidarrConnectionStatus;
}

const initialDefaults: LidarrDefaults = {
    artistMonitorMode: 'none',
    metadataProfileId: null,
    qualityProfileId: null,
    rootFolderPath: null,
    searchForMissingAlbums: false,
};

const initialState: LidarrState = {
    apiKey: '',
    enabled: false,
    ...initialDefaults,
    status: {
        error: null,
        isReachable: null,
        isTesting: false,
    },
    url: '',
};

export const useLidarrStore = createWithEqualityFn<LidarrSlice>()(
    persist(
        devtools(
            immer((set) => ({
                ...initialState,
                actions: {
                    setConfig: (config) => {
                        set((state) => {
                            Object.assign(state, config);
                            // Re-check reachability when credentials change. Defaults are
                            // kept; the settings section replaces any that the server lacks.
                            if (config.url !== undefined || config.apiKey !== undefined) {
                                state.status = { ...initialState.status };
                            }
                        });
                    },
                    setDefaults: (defaults) => {
                        set((state) => {
                            Object.assign(state, defaults);
                        });
                    },
                    setStatus: (status) => {
                        set((state) => {
                            state.status = status;
                        });
                    },
                },
            })),
            { name: 'store_lidarr' },
        ),
        {
            merge: (persistedState, currentState) => merge(currentState, persistedState),
            name: 'store_lidarr',
            // Reachability is re-checked each launch, never persisted
            partialize: (state) => omit(state, ['actions', 'status']),
            version: 1,
        },
    ),
);

export const useLidarrActions = () => useLidarrStore((state) => state.actions);

export const useLidarrConfig = (): LidarrConfig =>
    useLidarrStore(
        (state) => ({
            apiKey: state.apiKey,
            enabled: state.enabled,
            url: state.url,
        }),
        shallow,
    );

export const useLidarrDefaults = (): LidarrDefaults =>
    useLidarrStore(
        (state) => ({
            artistMonitorMode: state.artistMonitorMode,
            metadataProfileId: state.metadataProfileId,
            qualityProfileId: state.qualityProfileId,
            rootFolderPath: state.rootFolderPath,
            searchForMissingAlbums: state.searchForMissingAlbums,
        }),
        shallow,
    );

export const useLidarrStatus = () => useLidarrStore((state) => state.status, shallow);

export const useLidarrEnabled = () => useLidarrStore((state) => state.enabled);

/**
 * Returns true only when the Lidarr integration toggle is enabled AND
 * a reachable Lidarr instance is configured. Automatically verifies the
 * connection when credentials are present and reachability is unknown.
 */
export const useLidarrActive = (): boolean => {
    const { apiKey, enabled, isReachable, isTesting, url } = useLidarrStore(
        (state) => ({
            apiKey: state.apiKey,
            enabled: state.enabled,
            isReachable: state.status.isReachable,
            isTesting: state.status.isTesting,
            url: state.url,
        }),
        shallow,
    );

    useEffect(() => {
        const trimmedUrl = url.trim();
        const trimmedKey = apiKey.trim();

        if (!enabled || !trimmedUrl || !trimmedKey || isReachable !== null || isTesting) {
            return;
        }

        const timer = setTimeout(async () => {
            const current = useLidarrStore.getState();
            if (
                !current.enabled ||
                current.url.trim() !== trimmedUrl ||
                current.apiKey.trim() !== trimmedKey ||
                current.status.isReachable !== null ||
                current.status.isTesting
            ) {
                return;
            }

            current.actions.setStatus({
                error: null,
                isReachable: null,
                isTesting: true,
            });

            try {
                await lidarrClient.testConnection(trimmedUrl, trimmedKey);
                useLidarrStore.getState().actions.setStatus({
                    error: null,
                    isReachable: true,
                    isTesting: false,
                });
            } catch (error) {
                const message = error instanceof Error ? error.message : String(error);
                useLidarrStore.getState().actions.setStatus({
                    error: message,
                    isReachable: false,
                    isTesting: false,
                });
            }
        }, 600);

        return () => clearTimeout(timer);
    }, [apiKey, enabled, isReachable, isTesting, url]);

    return Boolean(enabled && url.trim() && apiKey.trim() && isReachable === true);
};
