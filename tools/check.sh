#!/usr/bin/env bash
# Validation tiers for System Design Tycoon.
#   tools/check.sh quick                 build + calibration + Testing-mode checks          (~15 s)
#   tools/check.sh area <a> [<b> ...]    quick once, then the focused browser tests for     (~30-60 s)
#                                        every area named, de-duplicated, run in parallel
#   tools/check.sh full [<area> ...]     quick + desktop and phone playthroughs + phone      (~2 min)
#                                        menus in parallel (plus any areas named)
# Areas: scope, invest, model, api, build, walk, hud, coach, layout, a11y
# Habit: area checks while iterating; one full run per batch, before publishing. Full always includes the a11y checks.
set -u
SDT=/home/claude/sdt; T=/home/claude/test; C=/home/claude/calib
tier=${1:-quick}; shift || true
areas="$*"
fail=0
OUT=$(mktemp -d)

judge() { # name, output file, rc, seconds
  local name=$1 f=$2 rc=$3 dt=$4 res
  if [ "${name#links-play}" != "$name" ]; then
    if grep -q '^score \$541,752 engine 541752 stars 3' "$f"; then echo "✓ $name (${dt}s) score \$541,752"; else fail=1; echo "✗ $name (${dt}s)"; grep -v ERR_TUNNEL "$f" | grep -E "score|Error|at /home" | head -8; fi
  elif [ "${name#playthrough}" != "$name" ]; then
    if grep -q '^score \$1,071,956$' "$f"; then echo "✓ $name (${dt}s) score \$1,071,956"; else fail=1; echo "✗ $name (${dt}s)"; grep -v ERR_TUNNEL "$f" | grep -E "score|Error|at /home" | head -8; fi
  fi
  if [ "${name#links-play}" != "$name" ] || [ "${name#playthrough}" != "$name" ]; then return; fi
  res=$(grep -E "SUMMARY|^score|ERR \[|Error|PASS|FAIL" "$f" | grep -v ERR_TUNNEL | tail -4)
  if [ "$rc" -ne 0 ] || grep -qE "^\s*(at /home|.*Error:)|FAIL|ERR \[.+\]|[1-9][0-9]* failed" "$f"; then fail=1; echo "✗ $name (${dt}s)"; grep -v ERR_TUNNEL "$f" | tail -15
  else echo "✓ $name (${dt}s) $(echo "$res" | tr '\n' ' ' | cut -c1-160)"; fi
}
step() { local name=$1; shift; local t0=$(date +%s) rc; "$@" > "$OUT/$name" 2>&1; rc=$?; judge "$name" "$OUT/$name" $rc $(( $(date +%s) - t0 )); }

# Browser tests run in parallel (they mostly wait on animations), then report in order.
names=(); cmds=()
add() { local n=$1; shift; for x in "${names[@]:-}"; do [ "$x" = "$n" ] && return; done; names+=("$n"); cmds+=("$*"); }
runall() {
  [ ${#names[@]} -eq 0 ] && return
  # At most 4 browsers at once: this machine has 2 cores, and more just slows every test.
  local i
  for i in "${!names[@]}"; do
    while [ "$(jobs -rp | wc -l)" -ge 4 ]; do sleep 0.3; done
    ( t0=$(date +%s); timeout 450 bash -c "${cmds[$i]}" > "$OUT/${names[$i]}" 2>&1; echo "$? $(( $(date +%s) - t0 ))" > "$OUT/${names[$i]}.rc" ) &
  done
  wait
  for i in "${!names[@]}"; do read rc dt < "$OUT/${names[$i]}.rc"; judge "${names[$i]}" "$OUT/${names[$i]}" "$rc" "$dt"; done
}

step build python3 $SDT/tools/build.py
step scenarios bash -c "n=\$(node $C/scen.js | grep -c PASS); echo \"PASS \$n\"; [ \"\$n\" -ge 36 ]"
# Every level but the sneaker store (scen.js above) runs its own calibration scenarios.
for lvf in $SDT/content/levels/*.js; do lid=$(basename "$lvf" .js); [ "$lid" = sneakers-1 ] && continue
  step "scenarios-$lid" bash -c "r=\$(node $C/lv.js $lid | tail -1); echo \"PASS \$r\"; echo \"\$r\" | grep -q ' 0 fail'"
done
step checks node $T/menus-dist.js

if [ "$tier" = full ]; then
  add playthrough-desktop node $T/play-dist.js
  add playthrough-phone node $T/play-phone.js
  add links-play-desktop node $T/play-links.js
  add links-play-phone node $T/play-links.js phone
  add phone-menus node $T/iphone.js
  # Accessibility is part of every full run: contrast in light and dark on phone and desktop, text size, tap targets.
  add contrast-rx env LV=rx-1 node $T/a11y.js
  add contrast-snip env LV=links-1 node $T/a11y.js
  add contrast-files env LV=files-1 node $T/a11y.js
  add contrast-chat env LV=chat-1 node $T/a11y.js
  add targets-text node $T/a11y2.js
fi
for a in $areas; do
  case "$a" in
    scope)  add meeting node $T/nextt.js; add cards-alike node $T/fcards.js; add bulk-effort-hi node $T/hians.js; add pitches-view node $T/grid.js; add questions-in-place node $T/qplace.js ;;
    invest) add board-room node $T/board.js; add handshake node $T/shake.js; add catch-up node $T/late.js; add questions-in-place node $T/qplace.js ;;
    model)  add entities node $T/ent.js; add toolbox node $T/tools.js; add req-map node $T/map.js; add story-one node $T/one.js; add heard node $T/heard.js; add must-ship node $T/must.js; add item-noun node $T/item.js; add interview-list node $T/coachent.js; add refine node $T/refine.js;  add bpmap node $T/bpmap.js; add model-help node $T/mhelp.js; add tool-tap node $T/toolarm.js; add tool-sheet node $T/tpick.js; add quest-moves node $T/qtools.js; add entity-hi-shape node $T/hient.js ;;
    walk)   add rooms node $T/walkt.js ;;
    layout) add phone-beats node $T/pbeat.js; add room-fold node $T/fold.js; add docked-layouts node $T/dock.js; add board-room node $T/board.js ;;
    a11y)   add contrast-rx env LV=rx-1 node $T/a11y.js; add contrast-snip env LV=links-1 node $T/a11y.js; add targets-text node $T/a11y2.js ;;
    hud)    add catch-up node $T/late.js; add what-do-i-do node $T/guide.js; add what-do-i-do-desktop-dark node $T/guide.js desk dark; add history-bests node $T/boards.js 1300 light; add history-bests-phone node $T/boards.js 390 dark; add options node $T/opt.js; add roadmap node $T/roadmap.js; add roadmap-option node $T/rmopt.js; add roadmap-details node $T/rmdet.js; add pause-resume node $T/pzresume.js ;;
    coach)  add interview-list node $T/coachent.js; add options node $T/opt.js; add prep-entities-typed node $T/typedent.js; add nfr-points-to node $T/rpt.js; add nfr-points-no-shift node $T/rptshift.js; add prep-api-builder node $T/apiprep.js; add prep-paper node $T/paper.js links-1 build 1400 light; add prep-paper-phone node $T/paper.js feed-1 api 390 dark; add prep-estimates node $T/estimate.js; add start-remembers-tab node $T/menufocus.js ;;
    api)    add api-style node $T/apistyle.js; add api-style-in-app node $T/apstyle.js desk; add api-style-in-app-phone-dark node $T/apstyle.js dark; add api-workbench node $T/awtest.js; add api-applist node $T/awsave.js; add api-newfor node $T/awnewfor.js; add api-screens node $T/apscr.js; add api-levels node $T/awlv.js; add api-rpc node $T/awrpc.js; add api-journeys node $T/jr.js; add api-help-tab node $T/aphelp.js; add api-help-tab-dark node $T/aphelp.js dark ;;
    build)  add playthrough-desktop node $T/play-dist.js; add launch-ribbon node $T/lxreal.js; add launch-timed node $T/lxauto.js; add launch-crowd node $T/crowd.js; add roads-grow node $T/roadgrid.js; add model-fix node $T/modelfix.js; add replicas node $T/replicas.js; add build-move node $T/bmove.js; add path-shortcut-call node $T/uploaddirect.js; add walk-anim node $T/walkanim.js; add phone-editor node $T/hldedit.js; add art-migrates node $T/artmig.js; add link-mode-phone node $T/linkdrag.js; add map-only-desktop node $T/solo.js 1300 900; add help-explains node $T/helptip.js; add launch-on-map node $T/lxshot.js; add full-screen-fills node $T/fullfill.js; add overlays-fold node $T/foldtest.js; add launch-wide node $T/lxwide.js; add trace-route node $T/trace.js; add living-map node $T/worldshots.js; add blueprint-full node $T/bpfull.js phone; add entities-quest node $T/quest.js; add entities-stuck-roadmap node $T/qstuck.js desk; add entities-stuck-phone-dark node $T/qstuck.js dark; add requirements-carried node $T/carry.js; add requirements-carried-desktop-dark node $T/carry.js desk dark; add handoffs node $T/carry2.js; add entities-flow-into-api node $T/flow.js; add every-step-flows node $T/morphs.js; add no-cast node $T/nocast.js desk; add no-cast-phone-dark node $T/nocast.js dark; add every-step-flows-quick node $T/morphs.js quick; add every-step-flows-quick-desktop-dark node $T/morphs.js desk dark quick; add title-tour node $T/tour.js desk; add title-tour-phone-dark node $T/tour.js dark; add questions-flow-into-requirements node $T/qflow.js; add questions-flow-desktop-dark node $T/qflow.js desk dark; add every-step-flows-desktop-dark node $T/morphs.js desk dark; add entities-flow-into-api-desktop-dark node $T/flow.js desk dark; add handoffs-desktop-dark node $T/carry2.js desk dark; add entities-quest-dark node $T/quest.js dark; add entities-quest-desktop node $T/quest.js desk; add entities-quest-desktop-dark node $T/quest.js desk dark; add added-entity-shows node $T/aliasfix.js; add blueprint-full-desktop-dark node $T/bpfull.js desk dark; add living-map-meetings node $T/worldslide.js; add living-map-phone-dark node $T/worldshots.js phone dark; add walk-phone-clear node $T/walkphone.js; add flow-builder-phone node $T/hflow.js; add flow-builder-phone-dark node $T/hflow.js dark; add link-list-desktop-dark node $T/linkrm.js desk dark; add hld-app-desktop node $T/hldapp.js desk; add hld-app-desktop-dark node $T/hldapp.js desk dark; add walk-phone-clear-dark node $T/walkphone.js dark; add trace-route-phone-dark node $T/trace.js 390 844 dark; add overlays-fold-phone-dark node $T/foldtest.js 390 844 dark; add launch-on-map-phone-dark node $T/lxshot.js 390 844 dark; add help-explains-phone-dark node $T/helptip.js 390 844 dark; add map-only-phone-dark node $T/solo.js 390 844 dark; add link-mode-desktop node $T/linkdrag.js desktop; add phone-editor-dark node $T/hldedit.js dark; add walk-anim-phone-dark node $T/walkanim.js dark phone; add requirement-paths node $T/pathsui.js 1400 light; add paths-phone-sheet node $T/pathsphone.js light; add paths-phone-sheet-dark node $T/pathsphone.js dark; add study-stopwatch node $T/stopwatch.js; add build-tray node $T/hldtray.js; add drag-no-clients-strip node $T/hlddrag.js; add build-walks node $T/walk.js; add build-connect node $T/connect.js; add design-page node $T/deep.js; add camera node $T/cam.js; add launch-events node $T/launchev.js; add rotate node $T/rot.js; add timer node $T/timer.js; add quick-mode node $T/quick.js; add end-game node $T/endgame.js; add interview-prep node $T/prep.js; add level-files node $T/files.js; add level-select node $T/lvsel.js; add dev-intro node $T/devintro.js; add hud-stable node $T/hudstable.js; add today node $T/today.js; add line-join node $T/shrel.js; add dev-leak node $T/devleak.js; add prep-no-money env SHOT=0 node $T/prepshots.js study full ;;
    *) echo "unknown area: $a (scope, invest, model, api, build, walk, hud, coach, layout)"; fail=1 ;;
  esac
done
runall
rm -rf "$OUT"
[ $fail = 0 ] && echo "ALL GOOD ($tier${areas:+ $areas})" || { echo "SOMETHING FAILED"; exit 1; }
