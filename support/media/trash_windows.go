package media

import (
	"errors"
	"fmt"
	"os"
	"runtime"
	"syscall"
	"unsafe"

	"golang.org/x/sys/windows"
)

func fileIdentity(path string, _ os.FileInfo) (string, error) {
	file, err := os.Open(path)
	if err != nil {
		return "", err
	}
	defer file.Close()
	var info windows.ByHandleFileInformation
	if err := windows.GetFileInformationByHandle(windows.Handle(file.Fd()), &info); err != nil {
		return "", err
	}
	if info.FileAttributes&windows.FILE_ATTRIBUTE_REPARSE_POINT != 0 {
		return "", errors.New("refusing a reparse point")
	}
	return fmt.Sprint(info.VolumeSerialNumber, info.FileIndexHigh, info.FileIndexLow, info.CreationTime), nil
}

var (
	createOperation  = windows.NewLazySystemDLL("ole32.dll").NewProc("CoCreateInstance")
	createItem       = windows.NewLazySystemDLL("shell32.dll").NewProc("SHCreateItemFromParsingName")
	fileOperation, _ = windows.GUIDFromString("{3AD05575-8857-4850-9277-11B85BDB8E09}")
	operationID, _   = windows.GUIDFromString("{947AAB5F-0A5C-4C13-B4D6-4BF7836FC9F8}")
	itemID, _        = windows.GUIDFromString("{43826D1E-E718-42EE-BC55-A1E261C37BFE}")
	unknownID, _     = windows.GUIDFromString("{00000000-0000-0000-C000-000000000046}")
	sinkID, _        = windows.GUIDFromString("{04B0F1A7-9490-44BC-96E1-4296A31252E2}")
)

// IFileOperationProgressSink is process-lifetime and stateless. Veto any
// PreDeleteItem callback where the Shell has dropped recycling (e.g. a full bin).
var recycleOnly = func() *[19]uintptr {
	var table [19]uintptr
	noop := windows.NewCallback(func() uintptr { return 0 })
	for i := range table {
		table[i] = noop
	}
	table[0] = windows.NewCallback(func(self uintptr, iid *windows.GUID, out *uintptr) uintptr {
		if *iid != unknownID && *iid != sinkID {
			*out = 0
			return 0x80004002 // E_NOINTERFACE
		}
		*out = self
		return 0
	})
	table[1] = windows.NewCallback(func() uintptr { return 1 }) // AddRef
	table[2] = table[1]                                         // Release
	table[11] = windows.NewCallback(func(_, flags, _ uintptr) uintptr {
		const recycleIfPossible = 0x80 // TSF_DELETE_RECYCLE_IF_POSSIBLE
		if flags&recycleIfPossible == 0 {
			return 0x80004004 // E_ABORT
		}
		return 0
	})
	return &table
}()

func Trash(path string) error {
	name, err := windows.UTF16PtrFromString(path)
	if err != nil {
		return err
	}
	var root [windows.MAX_PATH + 1]uint16
	if err := windows.GetVolumePathName(name, &root[0], uint32(len(root))); err != nil {
		return err
	}
	if windows.GetDriveType(&root[0]) != windows.DRIVE_FIXED {
		return errors.New("Recycle Bin requires a local fixed drive")
	}
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	if err := windows.CoInitializeEx(0, windows.COINIT_APARTMENTTHREADED); err != nil && err != syscall.Errno(1) {
		return err
	}
	defer windows.CoUninitialize()

	// IFileOperation and IShellItem vtable offsets from ShObjIdl_core.h.
	const release, setFlags, deleteItem, perform, aborted = 2, 5, 18, 21, 22
	var op, item *struct{ methods *[23]uintptr }
	hr, _, _ := createOperation.Call(uintptr(unsafe.Pointer(&fileOperation)), 0, 1,
		uintptr(unsafe.Pointer(&operationID)), uintptr(unsafe.Pointer(&op)))
	if int32(hr) < 0 {
		return syscall.Errno(hr)
	}
	defer syscall.SyscallN(op.methods[release], uintptr(unsafe.Pointer(op)))
	hr, _, _ = createItem.Call(uintptr(unsafe.Pointer(name)), 0, uintptr(unsafe.Pointer(&itemID)), uintptr(unsafe.Pointer(&item)))
	if int32(hr) < 0 {
		return syscall.Errno(hr)
	}
	defer syscall.SyscallN(item.methods[release], uintptr(unsafe.Pointer(item)))

	const recycleOnDelete, earlyFailure, silent, noErrorUI = 0x80000, 0x100000, 0x4, 0x400
	self := uintptr(unsafe.Pointer(op))
	hr, _, _ = syscall.SyscallN(op.methods[setFlags], self, recycleOnDelete|earlyFailure|silent|noErrorUI)
	if int32(hr) < 0 {
		return syscall.Errno(hr)
	}
	hr, _, _ = syscall.SyscallN(op.methods[deleteItem], self, uintptr(unsafe.Pointer(item)), uintptr(unsafe.Pointer(&recycleOnly)))
	if int32(hr) < 0 {
		return syscall.Errno(hr)
	}
	hr, _, _ = syscall.SyscallN(op.methods[perform], self)
	if int32(hr) < 0 {
		return syscall.Errno(hr)
	}
	var cancelled int32
	hr, _, _ = syscall.SyscallN(op.methods[aborted], self, uintptr(unsafe.Pointer(&cancelled)))
	if int32(hr) < 0 || cancelled != 0 {
		return errors.New("Recycle Bin operation did not complete")
	}
	return nil
}
