package bootstrap

import (
	"cmp"
	"errors"
	"net/netip"
	"strings"

	"go.laravel.com/config"
)

const defaultLoopback = "127.0.0.1"

func configureListeners(cfg *config.Config, _ *config.Env) {
	cfg.Server.Host = cmp.Or(loopbackHost(cfg.Server.Host), defaultLoopback)
	cfg.Reverb.Host = cmp.Or(loopbackHost(cfg.Reverb.Host), defaultLoopback)
}

// RestrictHostFlags guards Laravel's built-in listener flags, which override config.
func RestrictHostFlags(args []string) error {
	for i, arg := range args {
		if arg == "--" {
			break
		}
		name, host, inline := strings.Cut(arg, "=")
		if name != "--host" && name != "-host" {
			continue
		}
		if !inline {
			if i+1 == len(args) || strings.HasPrefix(args[i+1], "-") {
				continue // Laravel reports a missing flag value.
			}
			host = args[i+1]
		}
		if host == "" {
			continue // Laravel uses the configured host.
		}
		local := loopbackHost(host)
		if local == "" {
			return errors.New("Musigo only listens on loopback. Use --host 127.0.0.1 or --host ::1.")
		}
		if inline {
			args[i] = name + "=" + local
		} else {
			args[i+1] = local
		}
	}
	return nil
}

func loopbackHost(host string) string {
	if strings.EqualFold(host, "localhost") {
		return defaultLoopback
	}
	if ip, err := netip.ParseAddr(host); err == nil && ip.IsLoopback() {
		return host
	}
	return ""
}
