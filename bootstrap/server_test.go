package bootstrap

import (
	"slices"
	"strings"
	"testing"

	"go.laravel.com/config"
)

func TestConfiguredListenersStayOnLoopback(t *testing.T) {
	for _, tc := range []struct{ host, want string }{
		{"", "127.0.0.1"},
		{"0.0.0.0", "127.0.0.1"},
		{"::", "127.0.0.1"},
		{"192.0.2.10", "127.0.0.1"},
		{"example.invalid", "127.0.0.1"},
		{"localhost", "127.0.0.1"},
		{"127.0.0.2", "127.0.0.2"},
		{"::1", "::1"},
	} {
		t.Run(tc.host, func(t *testing.T) {
			env := config.NewEnv(map[string]string{"SERVER_HOST": tc.host, "REVERB_SERVER_HOST": tc.host})
			cfg := config.FromEnv(env)
			Options().Configure(cfg, env)
			if cfg.Server.Host != tc.want || cfg.Reverb.Host != tc.want {
				t.Fatalf("HTTP host = %q, Reverb host = %q, want %q for both", cfg.Server.Host, cfg.Reverb.Host, tc.want)
			}
		})
	}
}

func TestRestrictHostFlags(t *testing.T) {
	for _, tc := range []struct{ args, want string }{
		{"", ""},
		{"serve --port=0", "serve --port=0"},
		{"serve --host localhost --port 0", "serve --host 127.0.0.1 --port 0"},
		{"serve --host=localhost", "serve --host=127.0.0.1"},
		{"--host ::1", "--host ::1"},
		{"serve --host=", "serve --host="},
		{"serve --host", "serve --host"},
		{"serve --help", "serve --help"},
		{"migrate --force", "migrate --force"},
		{"make:migration -- --host=0.0.0.0", "make:migration -- --host=0.0.0.0"},
		{"--host=0.0.0.0", "reject"},
		{"serve --host 0.0.0.0", "reject"},
		{"serve --host=::", "reject"},
		{"-q serve -host 192.0.2.10", "reject"},
		{"serve -host=example.invalid", "reject"},
		{"serve --host 127.0.0.1 --host=0.0.0.0", "reject"},
		{"reverb:start --host 0.0.0.0", "reject"},
	} {
		t.Run(tc.args, func(t *testing.T) {
			args := strings.Fields(tc.args)
			err := RestrictHostFlags(args)
			if tc.want == "reject" {
				if err == nil {
					t.Fatal("accepted a non-loopback host override")
				}
				return
			}
			if err != nil || !slices.Equal(args, strings.Fields(tc.want)) {
				t.Fatalf("got %q, %v; want %q", args, err, tc.want)
			}
		})
	}
}
