# make -C engine/lab test          the lab's tests, on made-up data, about half a minute
# make -C engine/lab gates         what the gates say about every stored result, and is docs/MODELS.md up to date
# make -C engine/lab run X=world   one experiment. LAB_DATA must name the folder with the listening data
# make -C engine/lab all           makes every stored number again and compares
# make -C engine/lab lock          requirements.in -> requirements.txt, needs uv
# make -C engine/lab image         the image for training, needs Docker
PY := lab/.venv/bin/python

.PHONY: test gates run all lock image

.venv/ready: requirements.txt
	python3 -c 'import sys; sys.exit("Python 3.12 or newer is needed, this is " + sys.version) if sys.version_info < (3, 12) else 0'
	python3 -m venv .venv
	.venv/bin/pip install --quiet --disable-pip-version-check --require-hashes -r requirements.txt
	touch .venv/ready

test: .venv/ready
	cd .. && lab/.venv/bin/ruff check lab && lab/.venv/bin/ruff format --check lab
	cd .. && $(PY) -m pytest -c lab/pyproject.toml lab/tests

gates: .venv/ready
	cd .. && $(PY) -m lab gates && $(PY) -m lab models --check

run: .venv/ready
	cd .. && $(PY) -m lab run $(X)

all: .venv/ready
	cd .. && $(PY) -m lab all

lock:
	uv pip compile requirements.in -o requirements.txt --generate-hashes --python-version 3.12 --universal --quiet

image:
	cd ../.. && docker build -f engine/lab/Dockerfile --build-arg LAB_COMMIT=$$(git rev-parse --short=10 HEAD) -t song-next-door-lab .
