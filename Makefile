.DEFAULT_GOAL := build
PREFIX ?= $(HOME)/.global
NPM ?= npm
NODE ?= node
PLUGIN := $(DESTDIR)$(PREFIX)/lib/yhwh-obsidian
COMMAND := $(DESTDIR)$(PREFIX)/bin/yhwh-obsidian
MAN := $(DESTDIR)$(PREFIX)/share/man/man1/yhwh-obsidian.1

.PHONY: build deps test check install develop uninstall
node_modules/.package-lock.json: package.json package-lock.json
	@command -v "$(NODE)" >/dev/null && command -v "$(NPM)" >/dev/null || { printf '%s\n' 'Install Node.js 22.12 or newer and npm.' >&2; exit 1; }
	$(NPM) ci --no-audit --no-fund

deps: node_modules/.package-lock.json

build: deps
	$(NPM) run build

test: build
	$(NPM) test

check: test
	$(NPM) run check

install: build
	@for item in "$(COMMAND)" "$(MAN)"; do \
		if test -e "$$item" && ! test -L "$$item"; then printf '%s\n' "Cannot replace $$item." >&2; exit 1; fi; \
	done
	$(NODE) scripts/cli.mjs export "$(PLUGIN)"
	install -d "$(dir $(COMMAND))" "$(dir $(MAN))"
	ln -sfn ../lib/yhwh-obsidian/bin/yhwh-obsidian "$(COMMAND)"
	ln -sfn ../../../lib/yhwh-obsidian/share/man/man1/yhwh-obsidian.1 "$(MAN)"
	$(if $(VAULT),$(NODE) scripts/cli.mjs install "$(VAULT)")

develop: build
	install -d "$(dir $(COMMAND))" "$(dir $(MAN))"
	ln -s "$(CURDIR)/bin/yhwh-obsidian" "$(COMMAND)"
	ln -s "$(CURDIR)/share/man/man1/yhwh-obsidian.1" "$(MAN)"

uninstall:
	@if test -L "$(COMMAND)"; then \
		target=$$(readlink "$(COMMAND)"); \
		case "$$target" in ../lib/yhwh-obsidian/bin/yhwh-obsidian|"$(CURDIR)/bin/yhwh-obsidian") rm "$(COMMAND)";; esac; \
	fi
	@if test -L "$(MAN)"; then \
		target=$$(readlink "$(MAN)"); \
		case "$$target" in ../../../lib/yhwh-obsidian/share/man/man1/yhwh-obsidian.1|"$(CURDIR)/share/man/man1/yhwh-obsidian.1") rm "$(MAN)";; esac; \
	fi
