#!/bin/bash
# r6: more than twice the real screens, "weak" synthetic screens (what r5 missed), learning rate easing out, from r5.
cd "$(dirname "$0")/.."
export PYTHONIOENCODING=utf-8 PYTHONUTF8=1 PYTHONPATH=train
PY=.venv/Scripts/python; R5=runs/r5/checkpoint_best_total.pth; R6=runs/r6/checkpoint_best_total.pth
stage() { echo "$(date +%H:%M) $1" | tee -a runs/r6-stages.txt; }
fail() { stage "FAILED $1"; exit 1; }
: > runs/r6-stages.txt
stage "waiting for the data"
until grep -q '^done' data/gc2.log && [ "$(cat data/weak-?.log | grep -c '^done')" = 3 ]; do sleep 15; done
stage "building ds6"
rm -rf data/ds5 data/ds6
$PY train/to_coco.py data/ds6 "crop=2:data/gc2-train" "valid=1,max=220,crop=1:data/gc-valid" \
  "crop=1:data/weak-0" "crop=1:data/weak-1" "crop=1:data/weak-2" \
  "max=350,crop=1:data/pro-0" "max=350,crop=1:data/pro-1" "max=350,crop=1:data/pro-2" \
  "max=300:data/synth-0" "max=300:data/synth-1" "max=300:data/synth-2" \
  "max=300:data/web1" "max=200:data/web2-0" "max=200:data/web2-1" "max=200:data/web2-2" "max=200:data/web-inv" \
  "max=150:data/dark-0" "max=150:data/dark-1" "max=150:data/dark-2" \
  "max=300:data/osa-mac" "max=200:data/osa-linux" "max=600:data/osa-win" "train=6,crop=1:data/desk1" > data/ds6.log 2>&1 || fail dataset
stage "training r6"
LR=cosine $PY train/train.py data/ds6 runs/r6 ${EPOCHS:-5} 640 4 $R5 > runs/r6.log 2>&1 || fail training
echo finished >> runs/r6.log
stage "testing r6"
{ for t in 0.25 0.3 0.4 0.5; do echo "== desktop TILE=500 th=$t"; TILE=500 TILES=1 $PY train/eval.py $R6 data/eval-win $t; done
  echo "== desktop TILE=700 th=0.4"; TILE=700 TILES=1 $PY train/eval.py $R6 data/eval-win 0.4
  for t in 0.25 0.3 0.4; do echo "== pro TILE=500 th=$t"; TILE=500 $PY train/eval_pro.py $R6 data/sspro $t 20; done
  for m in r5 r6; do echo "== unseen pro targets, $m TILE=500 th=0.3"; SKIP=20 TILE=500 $PY train/eval_pro.py runs/$m/checkpoint_best_total.pth data/sspro 0.3 25; done
} 2>&1 | grep -E "^==|found|/[0-9]+ |ALL|Error" > runs/r6-eval.txt
stage "ALL DONE"
