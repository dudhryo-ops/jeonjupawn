-- 계좌 링크 번호는 먼저 쓴 업체 것: 다른 업체가 같은 번호를 저장해도 손님에게 계좌가 바뀌어 보이지 않음. 모두 t 여야 함
insert into public.orgs(id,name,active) values ('00000000-0000-0000-0000-00000000000a','가',true),('00000000-0000-0000-0000-00000000000b','나',true);
insert into public.docs(org_id,col,id,data) values ('00000000-0000-0000-0000-00000000000a','settings','company','{"name":"가","payId":"aaaaaaaaaaaaaaaa","bank":"가은행 1","banks":["가은행 1"],"tels":["02-1"]}');
insert into public.docs(org_id,col,id,data) values ('00000000-0000-0000-0000-00000000000b','settings','company','{"name":"나","payId":"aaaaaaaaaaaaaaaa","bank":"나은행 2","banks":["나은행 2"]}');
select public.pay_card('aaaaaaaaaaaaaaaa00')->>'bank'='가은행 1' as "링크는 먼저 쓴 업체 계좌";
select not(data ? 'payId') as "겹친 번호는 빠지고" from public.docs where org_id='00000000-0000-0000-0000-00000000000b' and col='settings';
select data->>'bank'='나은행 2' as "나머지는 저장됨" from public.docs where org_id='00000000-0000-0000-0000-00000000000b' and col='settings';
update public.docs set data=data||'{"payId":"aaaaaaaaaaaaaaaa"}' where org_id='00000000-0000-0000-0000-00000000000b' and col='settings';
select public.pay_card('aaaaaaaaaaaaaaaa00')->>'name'='가' as "고쳐 넣어도 그대로";
update public.docs set data=data||'{"bank":"가은행 9","banks":["가은행 9"]}' where org_id='00000000-0000-0000-0000-00000000000a' and col='settings';
select public.pay_card('aaaaaaaaaaaaaaaa00')->>'bank'='가은행 9' as "주인이 바꾸면 바뀜";
update public.docs set data=data||'{"payId":"bbbbbbbbbbbbbbbb"}' where org_id='00000000-0000-0000-0000-00000000000b' and col='settings';
select public.pay_card('bbbbbbbbbbbbbbbb00')->>'name'='나' as "자기 번호는 됨";
set role anon; select public.pay_card('aaaaaaaaaaaaaaaa00')->>'name'='가' as "손님도 읽음"; reset role;
select not has_table_privilege('authenticated','public.pay_ids','select') as "번호 표는 못 읽음";
