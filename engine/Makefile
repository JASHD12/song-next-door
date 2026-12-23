# make check   everything below, about 2 minutes the first time
# make site    writes ../site/public/data and ../check again
PY := .venv/bin/python

.PHONY: check test compare site

check: test compare

.venv/ready: requirements.txt
	python3 -c 'import sys; sys.exit("Python 3.12 or newer is needed, this is " + sys.version) if sys.version_info < (3, 12) else 0'
	python3 -m venv .venv
	.venv/bin/pip install --quiet --disable-pip-version-check -r requirements.txt
	touch .venv/ready

test: .venv/ready
	.venv/bin/ruff check .
	.venv/bin/ruff format --check .
	$(PY) -m pytest

# Repeats the final comparison. It fails if a number differs from ../docs/results.json or if the engine does not win.
compare: .venv/ready
	$(PY) -m nextsong test

site: .venv/ready
	$(PY) -m nextsong site
