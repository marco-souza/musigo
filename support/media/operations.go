package media

import (
	"maps"
	"sync"
)

type OperationKind string

const (
	Check    OperationKind = "check"
	Download OperationKind = "download"
	Manage   OperationKind = "manage"
)

type Operation struct {
	Kind       OperationKind
	PlaylistID int64
	VideoID    string
	TrackID    int64
	Total      int
	Processed  int
}

// ponytail: one slot for the single V1 process; use a shared lock only if running multiple processes.
type Operations struct {
	mu              sync.Mutex
	active          Operation
	libraryFailures map[string]string
}

// TryStart reserves the slot until the caller invokes the returned release function once.
func (o *Operations) TryStart(operation Operation) (release func(), ok bool) {
	o.mu.Lock()
	defer o.mu.Unlock()
	if o.active.Kind != "" || operation.Kind == "" {
		return nil, false
	}
	o.active = operation
	return func() {
		o.mu.Lock()
		o.active = Operation{}
		o.mu.Unlock()
	}, true
}

func (o *Operations) DownloadProgress(trackID int64, processed int) {
	o.mu.Lock()
	defer o.mu.Unlock()
	o.active.TrackID = trackID
	o.active.Processed = processed
}

// Library failures survive navigation without changing a playlist's Sync eligibility.
func (o *Operations) LibraryDownloads() (Operation, map[string]string) {
	o.mu.Lock()
	defer o.mu.Unlock()
	failures := maps.Clone(o.libraryFailures)
	delete(failures, o.active.VideoID)
	return o.active, failures
}

func (o *Operations) RecordLibraryResult(videoID string, err error) {
	o.mu.Lock()
	defer o.mu.Unlock()
	if err == nil {
		delete(o.libraryFailures, videoID)
		return
	}
	if o.libraryFailures == nil {
		o.libraryFailures = make(map[string]string)
	}
	o.libraryFailures[videoID] = err.Error()
}

func (o *Operations) Active() Operation {
	o.mu.Lock()
	defer o.mu.Unlock()
	return o.active
}
