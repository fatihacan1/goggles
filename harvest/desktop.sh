# Read-only desktop harvest: brings each app to the front, tries a few window sizes and scroll positions, and saves
# the picture with Windows' own list of clickable things. It never clicks or types.
# Set BF to a command that focuses/scrolls a window (any automation bridge) and E to a tool that dumps a screenshot
# plus the OS control list. Both are machine-specific; point them at your own setup.
BF="${BF:?set BF to your focus/scroll bridge command}"
E="${E:?set E to your screenshot+controls dump tool}"
OUT=${OUT:-data/desk1}
HERE=$(dirname "$0")
for app in "$@"; do
  for size in max "1280 800" "1600 1000" "1024 720" "1920 1080"; do
    $BF "[[\"focus\",{\"window\":\"$app\"}]]" >/dev/null 2>&1 || continue
    powershell -NoProfile -ExecutionPolicy Bypass -File "$HERE/size.ps1" $size
    sleep 1.2
    $E dump $OUT
    for s in 1 2; do
      $BF "[[\"scroll\",{\"direction\":\"down\",\"amount\":5}],[\"wait\",{\"seconds\":0.8}]]" >/dev/null 2>&1
      $E dump $OUT
    done
    $BF '[["scroll",{"direction":"up","amount":15}]]' >/dev/null 2>&1
  done
  $BF "[[\"focus\",{\"window\":\"$app\"}]]" >/dev/null 2>&1; powershell -NoProfile -ExecutionPolicy Bypass -File "$HERE/size.ps1" max
done
