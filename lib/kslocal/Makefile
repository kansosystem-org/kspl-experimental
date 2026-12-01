# kslocal -- testing this package on its own, from a `ksplc` and the `std` it carries
#   make test [KSPLC=/path/to/ksplc]      # kslocal's tests
# Caution: **Keep this file standing alone.** A copy of this folder alone is tested by it.

KSPLC ?= ksplc

.PHONY: test
test:
	"$(KSPLC)" run tests/main.kspl
