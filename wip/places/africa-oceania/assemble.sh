#!/bin/sh
# assemble.sh : build src/places/africa-oceania.js from the parts (finished places only, listed in done.txt),
# copy it into the snapshot, check it and build the test game.
D=/home/user/TestCarr/wip/places/africa-oceania
W=/tmp/claude-0/s/589719084790/scratchpad/place-africa-oceania
NAMES="$*"
[ -z "$NAMES" ] && NAMES=$(cat $D/done.txt)
OUTF=$W/game/src/places/africa-oceania.js
cat $D/00-common.js > $OUTF
LIST=""
for n in $NAMES; do
  cat $D/??-$n.js >> $OUTF
  LIST="$LIST$(echo $n | tr a-z A-Z), "
done
printf '\nexport const PLACES = [%s];\n' "${LIST%, }" >> $OUTF
cd $W/game && node src/places/check.mjs src/places/africa-oceania.js && node src/places/gen-index.mjs && OUT=$W/game.html node build.js
