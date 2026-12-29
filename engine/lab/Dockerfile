# The lab in a box, for training on another machine. Three images from one file:
#   (default)            the lab without PyTorch
#   --target processor   with PyTorch for the processor, for the experiments "sequence", "preference" and "newborn"
#   --target card        with PyTorch for a graphics card of NVIDIA, some GB. The card's driver comes from the machine
# How to build it and run it: README.md, "On another machine".
# No data and no key is ever inside: Dockerfile.dockerignore lets only the files through that are named there.

# python:3.13-slim on 25 December 2026. A name can move to another image later, this checksum cannot.
FROM python:3.13-slim@sha256:8ecf205d1da0963036b80808e1d91b2a92c6eb305ecf9e663b5b4934e33d0f1f AS base

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 HOME=/tmp LAB_DATA=/data LAB_RUNS=/runs

COPY engine/lab/requirements.txt /tmp/requirements.txt
RUN pip install --no-cache-dir --disable-pip-version-check --root-user-action ignore --require-hashes -r /tmp/requirements.txt

WORKDIR /app
COPY . .
RUN mkdir -p /data /runs && chown 1000:1000 /runs engine/lab engine/lab/results engine/lab/looks.jsonl

# After the packages, so that a new commit does not install them anew
ARG LAB_COMMIT=unknown
ENV LAB_COMMIT=$LAB_COMMIT

WORKDIR /app/engine
USER 1000:1000
ENTRYPOINT ["sh", "lab/start.sh"]
CMD ["list"]

FROM base AS processor
USER root
RUN pip install --no-cache-dir --disable-pip-version-check --root-user-action ignore --require-hashes -r lab/requirements-seq.txt
USER 1000:1000

FROM base AS card
USER root
RUN pip install --no-cache-dir --disable-pip-version-check --root-user-action ignore --require-hashes -r lab/requirements-card.txt
USER 1000:1000

# The last one is what "docker build" makes without --target
FROM base
