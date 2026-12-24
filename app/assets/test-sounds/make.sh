#!/bin/sh
# Makes the three test sounds and the test cover again: sh app/assets/test-sounds/make.sh
# Nothing but tones of ffmpeg's `sine` and painted boxes, so they are ours. Only a test build has them: see src/test/catalogue.ts.
cd "$(dirname "$0")" || exit 1
new="-v error -y -bitexact"

# notes <file> <seconds of each note> <hertz …>
notes() {
  file=$1 long=$2; shift 2
  in="" n=0
  for hertz in "$@"; do in="$in -f lavfi -i sine=frequency=$hertz:duration=$long:sample_rate=16000"; n=$((n + 1)); done
  # shellcheck disable=SC2086
  ffmpeg $new $in -filter_complex "concat=n=$n:v=0:a=1,volume=2" -c:a aac -b:a 8k -ac 1 -movflags +faststart -map_metadata -1 "$file"
}
notes rising.m4a 1 262 294 330 349 392 440 494 523
notes falling.m4a 1.25 523 494 440 392 349 330 294 262
notes two.m4a 1.5 440 330 440 330 440 330 440 330

# A house with a lit window and a door
box() { echo "drawbox=x=$1:y=$2:w=$3:h=$4:color=$5:t=fill"; }
ffmpeg $new -f lavfi -i "color=c=0x6bb8ea:s=300x300:d=1" -frames:v 1 -q:v 4 \
  -vf "$(box 40 90 220 210 0xfff6e6),$(box 24 70 252 26 0x14204a),$(box 68 124 60 60 0xffc31f),$(box 160 160 64 140 0x14204a),$(box 208 226 7 7 0xffc31f)" house.jpg
