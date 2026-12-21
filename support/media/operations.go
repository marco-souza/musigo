package media

import "sync"

type OperationKind string

const (
	Check    OperationKind = "check"
	Download OperationKind = "download"
	Manage   OperationKind = "manage"
)

type Operation struct {
	Kind       OperationKind
	PlaylistID int64
	TrackID    int64
	Total      int
	Processed  int
}

// ponytail: one slot for the single V1 process; use a shared lock only if running multiple processes.
type Operations struct {
	mu     sync.Mutex
	active Operation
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

func (o *Operations) Active() Operation {
	o.mu.Lock()
	defer o.mu.Unlock()
	return o.active
}
