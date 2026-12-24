# bash go.sh 시작 끝 줄기수 결과앞이름 [장부파일]
cd "$(dirname "$0")"; a=$1; z=$2; n=$3; t=$4; f=${5:-../../daebu/index.html}; k=$(( (z-a+n)/n ))
for i in $(seq 0 $((n-1))); do s=$((a+i*k)); e=$((s+k-1)); [ $e -gt $z ] && e=$z; [ $s -le $z ] && node run.js $s $e /tmp/${t}_$i.json $f > /tmp/${t}_$i.log 2>&1 & done; wait; echo 끝 > /tmp/${t}.done
