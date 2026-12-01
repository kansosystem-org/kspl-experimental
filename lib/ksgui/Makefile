# ksgui -- testing this package on its own, from a `ksplc`, the `std` it carries and `kslocal`
#   make test [KSPLC=/path/to/ksplc]      # ksgui's tests, the panel's among them; no browser
#   make panel [KSPLC=/path/to/ksplc]     # build the example panel (`$(OUT)/panel.exe`)
# Caution: **Keep this file standing alone.** A copy of this folder alone is tested by it.
# kslocal is found in a folder of its name beside this one, as it stands under `lib/`.

KSPLC ?= ksplc
OUT ?= out

.PHONY: test panel
test:
	"$(KSPLC)" run tests/main.kspl

panel:
	@mkdir -p "$(OUT)"
	"$(KSPLC)" examples/panel/main.kspl "$(OUT)/panel.exe"
