# Einstiegspunkt für Aufgaben, lokal und in der CI. `ci` ist der Gate-Lauf (EP-01).
# `worktree` und `check-worktree` sorgen für einen eigenen Worktree je Aufgabe (EP-14). `deps` installiert die Abhängigkeiten des Projektgerüsts (EP-16).
.DEFAULT_GOAL := help
.PHONY: help setup hooks deps ci ci-teil

help: ## Alle Ziele mit Kurzbeschreibung
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk -F':.*## ' '{printf "  %-14s %s\n", $$1, $$2}'

setup: hooks deps ## Klon einrichten: Git-Hooks aktivieren, Abhängigkeiten installieren

hooks: ## Git-Hooks aus .githooks/ aktivieren (commit-msg, pre-push)
	git config core.hooksPath .githooks

deps: ## Abhängigkeiten exakt nach package-lock.json installieren (EP-16), Chromium für die E2E-Tests
	npm ci
	npx playwright install chromium

ci: ## Alle Prüfungen, Abbruch beim ersten Fehler (EP-01)
	node tools/ci/run-ci.mjs

ci-teil: ## Nur ein Teil von `ci`, so wie ein Job der CI: TEIL=<teil> [ANTEIL=n/m], z. B. TEIL=engine3d
	node tools/ci/run-ci.mjs --teil "$(TEIL)" $(if $(ANTEIL),--anteil "$(ANTEIL)")

.PHONY: worktree check-worktree
worktree: ## Worktree und Branch für eine Story anlegen: STORY=<id> [NAME=<kurzname>] [TYPE=<typ>] (EP-14)
	node tools/repo/worktree.mjs create --story "$(STORY)" --name "$(NAME)" --type "$(TYPE)"

check-worktree: ## Vor Arbeitsbeginn: Abbruch im Hauptverzeichnis, ok im eigenen Worktree (EP-14)
	node tools/repo/worktree.mjs check
