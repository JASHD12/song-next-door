#!/bin/sh
# The first command in the image: "test" runs the tests, "train" trains one sequence model (seq_run.py), everything else
# goes to "python -m lab".
if [ "$1" = test ]; then
  exec python -m pytest -c lab/pyproject.toml lab/tests
fi
if [ "$1" = train ]; then
  shift
  exec python -m lab.seq_run "$@"
fi
exec python -m lab "$@"
