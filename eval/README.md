# 챗봇 재측정 (고치기 전 / 고친 뒤)

```
node eval/run_eval.cjs      # senior-cert-faq-chatbot 폴더에서 실행, 결과는 eval/result.txt
```

- **질문지**: 강사 제공 교육용 게시판 문의 1,203건의 문의 본문(`body`). 각 문의를 챗봇에 질문으로 넣는다.
- **자기 문서 제외**: 질문으로 쓴 문의는 검색 대상에서 잠시 빼고 채점한다 (자기 답을 그대로 찾는 것 방지).
- **정답**: 질문에 자격증 이름이 있으면 그 자격증. 없으면 문의에 붙은 종목 라벨.
- **오답**: 챗봇이 정답과 다른 자격증의 문서로 답한 경우.
- **되묻기**: 자격증을 특정하지 못해 "어느 자격증인지" 되물은 경우 (고친 뒤에만 있음).
- `faq_before.js` = 고치기 전 코드(커밋 0227a0e 직전), `faq_after.js` = 고친 뒤 코드(api/faq.js 사본).
- `list_cases.cjs` = 고친 뒤 코드가 틀리거나 답하지 못한 문의를 한 줄씩 보여 준다.

# 발주 문서 기준 검수 (8단계)

```
node eval/acceptance_test.cjs                                     # 저장소의 api/faq.js 를 채점
node eval/acceptance_test.cjs https://senior-cert-faq.vercel.app    # 배포한 챗봇을 채점
node eval/acceptance_test.cjs --list                              # 질문과 답변을 모두 보기
```

- **질문**: 발주 문서 7절의 확인 항목과 2절, 4절의 요구, 안내 규정 0~5절과 9절을 질문 86개로 바꿨다.
- **정답**: 규정에 적힌 값이다. 예를 들어 한식조리 필기 응시료는 14,500원, 요양보호사 응시료는 "확인 못 함"이다.
- **결과**: 7단계 24개, 8단계 86개 통과.
- 대화 흐름은 `node eval/chat_flow_test.cjs`로 따로 확인한다.
