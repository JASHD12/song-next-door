#!/bin/sh
# The first command in the image: "test" runs the tests, everything else goes to "python -m lab".
if [ "$1" = test ]; then
  exec python -m pytest -c lab/pyproject.toml lab/tests
fi
exec python -m lab "$@"
