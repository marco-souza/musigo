export interface Playlist {
    id: number;
    youtube_playlist_id: string | null;
    title: string;
    artwork_url: string | null;
    last_checked_at: string | null;
    check_error: string | null;
}

export interface Track {
    id: number;
    youtube_video_id: string;
    title: string;
    artwork_url: string | null;
    downloaded_at: string | null;
    download_error: string | null;
    playable: boolean;
    playlists?: Pick<Playlist, 'id' | 'title'>[];
}

export interface PlaylistMembership {
    id: number;
    position: number;
    source_unavailable: boolean;
    export_path_unsupported?: boolean;
    track?: Track | null;
}
