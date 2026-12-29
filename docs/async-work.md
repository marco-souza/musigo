# Async work in Musigo

Reference for Laravel Go **v0.4.0**, the version in [go.mod](../go.mod).
These are implementation options, not changes to the current runtime.

## Why Sync blocks other actions today

[Sync and playlist retry](../handlers/downloads/downloads.go),
[single-track downloads](../handlers/library/download.go), and
[YouTube checks](../handlers/playlistchecks/playlistchecks.go) already use
`r.Background`. The HTTP request returns while work continues. The blocker is
[Musigo's media slot](../support/media/operations.go): `TryStart` rejects
other operations that ask for the slot while it's occupied. A playlist Sync
holds it for the whole batch. The slot also gates some writes, including
[playlist reordering](../handlers/playlists/order.go) via `manage`.

The slot and progress are process-local. Running a Laravel worker alongside
the server would not share that lock or state. The
[queue migration](../database/migrations/0001_01_01_000003_create_jobs_table.go)
and the database queue configuration in [.env.example](../.env.example)
are already present, but [no app jobs are registered](../jobs/jobs.go).

## Export while Sync is running

**Generate the rekordbox playlist in the request, without acquiring the media
slot or waiting for downloads.** This export writes a small playlist file
that references existing MP3s; it doesn't copy, transcode, or fetch audio.
A slow external tool should not determine when the export can finish.

- Read the committed playlist memberships in saved `position` order. Use a
  short ordered read and release SQLite before checking files or serializing
  the attachment. The bundled SQLite driver enables WAL for file-backed
  databases, but still allows only one writer at a time; its ordinary
  transactions use immediate locking. Don't hold a write transaction during
  media work or while sending a response.
- Use the same local playability check as the player
  ([`TrackAudioPath`](../actions/track_audio.go)).
  [Downloads stage files before publishing them](../support/media/download.go),
  so an in-progress transfer isn't included just because its temporary file
  exists. Export the playable members now, without reordering them or waiting
  for pending members. Show skipped tracks; if none are playable, say so.
- A track removed from the YouTube playlist is no longer a member after a
  successful check and isn't counted as missing. **Missing on YouTube** means
  an entry is still a member but unavailable on YouTube as of the last check.
  Export it if its local copy is playable. Distinguish it from **Not downloaded**
  and from a recorded download whose local MP3 is missing.
- Verify with a held transfer: while Sync is still running on the very
  playlist being exported, download the export and confirm Sync continues.
  Import into rekordbox and verify the manually reordered, playable subset
  and the MP3 references. Repeat with a track removed from the source and
  one unavailable on YouTube that still has a local MP3.

## Choose the right Laravel primitive

| Need | Use | Boundary |
| --- | --- | --- |
| Return a quick result, such as a playlist attachment | Ordinary handler | Only this request waits for its result. Don't take unrelated locks. |
| Run independent tasks and use their results in the response | `task.Run`, `task.Both`, or bounded `task.Map` | Still waits in the request; not a queue or a way to continue after it ends. |
| Continue after returning a response; loss on process exit is acceptable | `r.Background`, or `laravel.Background(ctx, fn)` outside a handler | Same process, no persistent backlog or retries. |
| Accept work now and persist it for a worker | `queue.Dispatch` on the `database` connection | Requires a worker; make side effects safe to retry. The `sync` connection runs inline. |
| Run on a clock | `Options.Schedule` and `schedule:run` / `schedule:work` | A trigger, not a worker; missed minutes aren't replayed. |
| Maintain state on a timer inside a running process | `Options.Ticks`, optionally `When: func(host laravel.Host) bool { return host.IsServer() }` | Every matching process ticks independently. A tick doesn't overlap itself in that process. Not durable. |
| Decouple side effects or wait across several durable steps | Events or workflows | Ordinary listeners run inline; use `laravel.ListenQueued` for queued listeners. Workflows use queues and a durable store; don't use one for a single transfer. |

### In-process background work

Capture validated IDs or values before returning. Pass the callback's `ctx`
to application services, DB queries, and subprocesses, not the original
request. The callback is detached from request cancellation and is tracked
for graceful shutdown up to `SERVER_SHUTDOWN_TIMEOUT`. In a transaction it
starts only after commit and is dropped on rollback. A crash loses pending
work; returning an error reports it, but doesn't retry it. Laravel's HTTP
test client waits for request background work, so use real concurrent
requests or a running test server to demonstrate that one request doesn't
wait for another operation.

### SQLite jobs and workers

A job is a struct with JSON-serializable exported fields and
`Handle(ctx context.Context) error`. Register a value in `jobs.All`, which is
wired into [bootstrap](../bootstrap/app.go). Carry a durable request or
attempt ID, not a request pointer, an open file, or a cookie. For example,
once a `DownloadTrack` job exists, a handler can dispatch it with
`queue.OnQueue("downloads").Dispatch(r, jobs.DownloadTrack{AttemptID: id})`.
Return acceptance after recording the request, not after transfer.

```sh
# From the project root; server and worker use the same SQLite DB.
# The downloads queue name is an example, not used by Musigo today.
mise exec -- go run . queue:work database --queue=downloads --concurrency=1
mise exec -- go run . queue:failed
mise exec -- go run . queue:retry JOB_ID  # Replace JOB_ID with a failed job's ID.
```

`--concurrency` is per worker. One worker dedicated to downloads gives one
active transfer; more workers increase that capacity. A prioritized list
such as `--queue=high,downloads` won't preempt work already running. If a
later feature needs a heavy export, a separate worker can keep it from
waiting behind downloads. The playlist-only export doesn't need a worker.

Two details matter for the proposed
[background downloads and history](../PRD.md#17-background-downloads-and-download-history):

1. **Track requests separately from execution.** Accept additional Sync
   requests while one runs, coalesce by YouTube video ID, and keep each
   origin so a worker can recheck eligibility before starting. A unique
   Laravel job can suppress duplicate dispatches with a shared cache lock,
   but it doesn't merge origins or provide user-visible history. Coordinate
   source changes by playlist/source and audio publication or removal by
   video ID, not by a process-local global flag. Keep checks and unrelated
   edits independent of transfers. Reuse a valid MP3 if a prior attempt
   published it before recording success.
2. **Define recovery explicitly.** The queue can reclaim interrupted jobs;
   it doesn't implement Musigo's proposed **Interrupted → explicit Retry**
   behavior. Keep domain state so replay cannot silently start stale work.
   Laravel queues jobs dispatched with a transaction context *after* commit;
   a push failure can leave the domain row committed without a queued job.
   If using both, account for that gap before claiming durable acceptance.
   Laravel attempts a job once by default and times it out at 60 seconds;
   configure `JobOptions` for the actual transfer budget and pass the job
   context through to the media tools. If the one-process setup or restart
   policy needs to be preserved, a single in-process consumer of durable
   SQLite request rows is an alternative to a separate worker. A goroutine
   without those rows isn't durable.

To test a dispatch, use `queuetest.New(client)`; test the job separately
with `client.Attempt`. Musigo's [test setup](../tests/tests.go) uses `sync`
and in-memory SQLite. Use a temporary **file-backed** SQLite database with
separate server/worker processes to test durable acceptance, contention,
coalescing, and restart behavior.

### Cron and the Laravel scheduler

Define a recurring trigger in [commands/schedule.go](../commands/schedule.go)
(`Options.Schedule`). Use `s.Call("name", fn).Daily()` for short work,
`s.Command("name").Hourly()` for an app command, or `s.Job(job).Daily()`
to enqueue longer work. Keep the scheduled callback thin and test the action
or job directly. Musigo only defines the skeleton `inspire` task and normal
server startup doesn't run the scheduler. Do not schedule YouTube checks or
Sync: they are explicit user actions.

```sh
mise exec -- go run . schedule:list --json  # Inspect; does not run tasks.
mise exec -- go run . schedule:run          # Run what's due this minute.
mise exec -- go run . schedule:work         # Local runner; stays running.
```

On a host that uses cron, the equivalent for a built binary is one entry
like this, **instead of** a running `schedule:work` process:

```cron
* * * * * cd /path/to/musigo && ./app schedule:run >> storage/scheduler.log 2>&1
```

Run it as the local app user with an explicit working directory and tool
paths as needed; cron doesn't inherit an interactive shell's environment.
Laravel evaluates the schedule in UTC. `WithoutOverlapping()` skips a run if
the previous invocation is still active; use the `database` cache store backed
by SQLite so separate scheduler processes can see the lock. For `s.Job`, that
lock protects scheduling the dispatch, not the worker's job.

## Versioned sources

From the project root, locate the full, version-matched guides:

```sh
mise exec -- .agents/skills/writing-laravel-go-apps/scripts/docs-path.sh
```

In that directory: `context.md` (Background work), `tasks.md`, `queues.md`,
`scheduling.md`, `events.md`, and `workflows.md`. For SQLite driver defaults,
see `db/sqlite/sqlite.go` at the module root. The
[online Laravel Go docs](https://laravel.com/go/docs.md) can describe a newer
release than the pinned module.
