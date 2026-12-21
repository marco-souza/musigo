package main

import (
	"fmt"
	"os"

	laravel "go.laravel.com"

	"app/bootstrap"
)

func main() {
	if err := bootstrap.RestrictHostFlags(os.Args[1:]); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(2)
	}
	laravel.Run(bootstrap.Options())
}
