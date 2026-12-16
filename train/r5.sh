#!/bin/bash
# r5: real, human-labelled pro apps (GroundCUA) + Photoshop/engine-like synthetic screens + tile-sized cut-outs, from r4.
cd "$(dirname "$0")/.."
export PYTHONIOENCODING=utf-8 PYTHONUTF8=1 PYTHONPATH=train
PY=.venv/Scripts/python; R4=runs/r4/checkpoint_best_total.pth; R5=runs/r5/checkpoint_best_total.pth
stage() { echo "$(date +%H:%M) $1" | tee -a runs/r5-stages.txt; }
fail() { stage "FAILED $1"; exit 1; }
: > runs/r5-stages.txt
stage "waiting for downloads"
until grep -q '^done' data/groundcua.log && [ "$(cat data/pro-?.log | grep -c '^done')" = 3 ]; do sleep 15; done
stage "converting GroundCUA"
$PY train/from_groundcua.py data/groundcua data/gc-train data/gc-valid $R4 > data/gc.log 2>&1 || fail convert
stage "building ds5"
rm -rf data/ds5
$PY train/to_coco.py data/ds5 "crop=2:data/gc-train" "valid=1,max=220,crop=1:data/gc-valid" \
  "max=800,crop=1:data/pro-0" "max=800,crop=1:data/pro-1" "max=800,crop=1:data/pro-2" \
  "max=500:data/synth-0" "max=500:data/synth-1" "max=500:data/synth-2" \
  "max=400:data/web1" "max=300:data/web2-0" "max=300:data/web2-1" "max=300:data/web2-2" "max=300:data/web-inv" \
  "max=200:data/dark-0" "max=200:data/dark-1" "max=200:data/dark-2" \
  "max=500:data/osa-mac" "max=500:data/osa-linux" "max=1200:data/osa-win" "train=6,crop=1:data/desk1" > data/ds5.log 2>&1 || fail dataset
stage "training r5"
$PY train/train.py data/ds5 runs/r5 ${EPOCHS:-6} 640 4 $R4 > runs/r5.log 2>&1 || fail training
echo finished >> runs/r5.log
stage "testing r5"
{ for t in 0.25 0.4 0.5; do echo "== desktop TILE=700 th=$t"; TILE=700 TILES=1 $PY train/eval.py $R5 data/eval-win $t; done
  for t in 700 500; do echo "== pro TILE=$t"; TILE=$t $PY train/eval_pro.py $R5 data/sspro 0.25 20; done; } 2>&1 | grep -E "^==|found|/[0-9]+ |ALL|Error" > runs/r5-eval.txt
stage "ALL DONE"
