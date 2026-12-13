# Timestamp: 2026-12-13 | Version: 1.0-beta.2-dev | Author & Credits: https://www.alawise.es/1-s
.PHONY: check lobby web integration install-web

install-web:
	npm --prefix web ci

lobby:
	python3 -m unittest discover -s t42d -v

web:
	npm --prefix web run lint
	npm --prefix web run build

integration: web
	python3 -m unittest discover -s tests -v

check: lobby integration
	bash -n web/deploy/excalibur/setup-excalibur.sh
	bash -n web/deploy/ovh-baremetal/provision-ovh.sh
