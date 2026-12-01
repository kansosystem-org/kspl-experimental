# ==========================================
# mk/ksgui.mk — ksgui's example panel as a program, and its check in a browser
# Taken in by the root Makefile after mk/ksmd.mk, whose browser lookup the check shares.
# ==========================================

# **A file with the sources it was built from**, so a second run of the gate builds nothing.
KSGUI_PANEL_EXE := $(OUT_DIR)/ksgui_panel.exe
$(KSGUI_PANEL_EXE): $(STAGE1_EXE) $(call kspl_unrecorded,$(GEN_DIR)/ksgui_panel)
	@echo "# BUILDING ksgui's example panel (out/ksgui_panel.exe)"
	$(call kspl_build,lib/ksgui/examples/panel/main.kspl,ksgui_panel,--emit-deps=$(GEN_DIR)/ksgui_panel.deps)
	$(call kspl_dep_rules,$@,$(GEN_DIR)/ksgui_panel)
-include $(GEN_DIR)/ksgui_panel.d

# **The panel runs as a program and prints its URL** (`KSGUI_SHOW`), and a headless Chromium opens
# its page (`tools/tests/ksgui_page.mjs`). The browser is the one ksmd's checks take. Without one,
# the gate fails or is a SKIP, as `browser-verdict` in ksmd/Makefile decides.
KSGUI_BROWSER_WORK := $(TMP_DIR)/ksgui_browser_test
# Where every section's seconds are written (`sectionTimes` in ksmd/tests/browser/times.mjs), as
# `test-ksmd-browser` does.
KSGUI_BROWSER_TIMES := $(abspath $(SUITE_LOG_DIR))/ksgui-browser-sections.times

## Gates|test-ksgui-browser|Use ksgui's example panel in a headless Chromium: each part by real presses and keys, an input method's text, a timer, a worker's post, a reload, and the program's end
test-ksgui-browser: $(KSGUI_PANEL_EXE)
	@rm -rf "$(KSGUI_BROWSER_WORK)"; \
	$(MAKE) -s --no-print-directory -C ksmd browser-verdict || exit 1; \
	b="$$($(MAKE) -s --no-print-directory -C ksmd browser-path)"; \
	[ -n "$$b" ] || exit 0; \
	KANSO_SECTION_TIMES="$(KSGUI_BROWSER_TIMES)" \
	  node tools/tests/ksgui_page.mjs "$$b" "$(KSGUI_PANEL_EXE)" "$(KSGUI_BROWSER_WORK)"
# Where the browser's whole log is copied when it never answers (`launch` in ksmd/tests/browser/cdp.mjs).
test-ksgui-browser: export KANSO_BROWSER_LOG := $(abspath $(LOG_DIR))/browser/test-ksgui-browser.log

.PHONY: test-ksgui-browser
