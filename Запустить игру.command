#!/bin/zsh
cd -- "${0:A:h}"
studio_node="$(command -v node)"
if [[ -z "$studio_node" ]]; then
  for studio_candidate in "$HOME/Desktop/ChatGPT.app/Contents/Resources/cua_node/bin/node" "/Applications/ChatGPT.app/Contents/Resources/cua_node/bin/node"; do
    if [[ -x "$studio_candidate" ]]; then studio_node="$studio_candidate"; break; fi
  done
fi
if [[ -z "$studio_node" ]]; then
  print 'Для запуска установите Node.js 24 или новее, затем откройте этот файл снова.'
  read 'studio_answer?Нажмите Enter, чтобы закрыть окно.'
  exit 1
fi
print 'IT Simulator — откройте http://localhost:4173'
print 'Не закрывайте это окно во время игры. Для остановки нажмите Ctrl+C.'
"$studio_node" --env-file-if-exists=.env scripts/local-launch.mjs
