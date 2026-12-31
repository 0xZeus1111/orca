# all.sh <part>: isolation first, one plain start of each build, then the part's cases, both builds side by side.
set -uo pipefail
d=$RUNNER_TEMP/check; cd "$d"; N=$(node -p 'fs.realpathSync(process.execPath)')
one(){ "$N" run.mjs "$1" "$2" "$3" > "$OUT_DIR/$1-$2.log" 2>&1; echo "$1 $2 exit $? at $(( $(date +%s) - STARTED ))s"; grep -h '"RESULT"\|driverError' "$OUT_DIR/$1-$2.log" | cut -c1-400; }
pair(){ if [ $(( $(date +%s) - STARTED )) -gt 2900 ]; then echo "SKIPPED $1: out of time" | tee -a "$OUT_DIR/skipped"; return; fi; one old "$1" "$2" & local a=$!; one new "$1" $(($2+1)) & wait $a; wait $!; }
lane(){ local s=$1; shift; for c in "$@"; do pair $c $s; done; }
if [ "$(uname)" = Linux ]; then Xvfb :87 -screen 0 1440x1000x24 -nolisten tcp -ac > /dev/null 2>&1 & x=$!; trap 'kill $x' EXIT; sleep 1; fi
for b in old new; do "$N" run.mjs $b iso 0 | tee -a "$OUT_DIR/iso.log"; [ "${PIPESTATUS[0]}" = 0 ] || { echo "Isolation not proven, stopping"; exit 1; }; done
case $1 in 1) C="off7 saved7";; 2) C="working7 soon";; 3) C="normal bot7";; esac
A= B=; for c in $C; do A="$A codex-system-$c" B="$B claude-system-$c"; done
if [ "$(uname)" = Linux ]; then lane 0 $A & l=$!; lane 2 $B; wait $l; else lane 0 $A $B; fi
echo finished
