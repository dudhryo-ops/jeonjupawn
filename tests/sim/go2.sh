# 멈춘 묶음은 끊고 넘어감. bash go2.sh 시작 끝 줄기수 앞이름 장부파일
cd "$(dirname "$0")"; export T=$4 F=$5; seq $1 10 $2 | xargs -P $3 -I{} bash -c 's={}; timeout -k 5 800 node run.js $s $((s+9)) /tmp/${T}_$s.json $F >/tmp/${T}_$s.log 2>&1 || echo $s >> /tmp/$T.stop'; echo 끝 > /tmp/$T.done
