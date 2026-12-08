# SEC 13F 원문 아카이브

2026-12-08 KST: 16개 운용사, 21개 제출 기록의 SEC 직접 링크 등록. 이번 세션에서는 SEC 원본 다운로드가 실패하여 XML/TXT 파일 자체를 복제하지 않았다. 수동으로 원문 바이트를 확보하려면:

    python3 scripts/fetch-sec-13f.py --user-agent "YOUR NAME YOUR_EMAIL"

특정 운용사만: --manager duquesne (repeatable). 실제 이메일을 넣되 저장소에 커밋하지 않는다. SEC fair-access 정책에 따라 순차 요청 및 속도 제한, 재시도를 적용한다. 원본별 SHA-256과 다운로드 시각을 기록한다. 실행 성공 후 raw/ 파일을 검토하고 직접 커밋할 수 있다. 자동 실행·자동 커밋 없음. 스크립트는 이번 환경에서 SEC 접속을 끝까지 시험하지 못했다.

원본 목록: manifest.json. 읽기용 해설: ../../wiki/investor-13f.md.
