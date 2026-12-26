# 03 — YouTube import implementation

## Shared provider

Institution import reuses the Field Training YouTube Data API v3 client. There is no second API key path and no frontend YouTube credential.

Trusted origin: `https://www.googleapis.com/youtube/v3` only. User URLs are parsed for IDs; the server does not fetch arbitrary user-supplied URLs.

## Institution endpoints

All under `/api/v1/training`:

- `POST /programs/:programId/recorded-lectures/youtube/preview`
- `POST /programs/:programId/recorded-lectures/youtube/import`
- `POST /programs/:programId/recorded-lectures/youtube/playlist/preview`
- `POST /programs/:programId/recorded-lectures/youtube/playlist/import`
- `POST /programs/:programId/recorded-lectures/youtube/playlist/sync/preview`
- `POST /programs/:programId/recorded-lectures/youtube/playlist/sync`

Manage authorization is required. Trainees receive 403.

## Single video

Supported URL shapes include watch, youtu.be, embed, and shorts, via the existing parser.

Preview returns real metadata:

- provider video id
- title, description
- thumbnail
- duration seconds
- channel title
- embeddable flag when YouTube provides it
- duplicate status

Import revalidates metadata, stores YouTube identity on `training_materials`, and rejects duplicates with 409.

## Playlist

Playlist preview:

1. Validates and extracts playlist id
2. Retrieves playlist metadata
3. Pages `playlistItems.list` until complete or the configured maximum
4. Batches video metadata
5. Preserves original playlist order
6. Marks unavailable and already-imported items
7. Does not write lecture rows

Import accepts selected `video_ids` or `import_all`. Unavailable items are skipped. Reimport of existing ids imports 0 new rows.

Default maximum is `YOUTUBE_PLAYLIST_MAX_ITEMS` or 400. Oversized playlists fail instead of silently truncating.

## Error handling

Handled through the shared client:

- invalid URL
- missing API configuration
- quota / 403
- rate limits and retryable 5xx
- private or missing playlists
- unavailable videos
- network failures

Partial import does not create records for unavailable videos.

## Live verification on 2026-12-26

Against the local disposable database and the configured backend key:

- Single preview/import: `Me at the zoo` (`jNQXAC9IVRw`), duration **19s**
- Playlist preview: `Top Trending Videos of the Week` (`PLbpi6ZahtOH6Blw3RGYpWkSByi_T7Rygb`), **19 videos**
- Selective import of 2 playlist videos succeeded
- Reimport summary: imported 0, alreadyExisting 2

Automated unit tests use mocked YouTube responses. Live checks above are authorized real-provider verification on the local backend only. The API key is not recorded in this document.
