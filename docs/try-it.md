# Action Cards playground

Open this note in Reading view. Search finds the tasks below if the Search core plugin is enabled. Copy replaces your clipboard with a short agenda.

읽기 모드에서 아래 버튼을 눌러 보세요. 검색은 이 노트의 할 일을 찾고, 복사는 클립보드에 짧은 회의 안건을 넣습니다.

```card-buttons
[setting]
columns: auto
ratio: 4:3
img-ratio: 60
preset: launcher

[card]
title: Find tasks
desc: 할 일 찾기
icon: list-checks
action: search | #ac-demo-task

[card]
title: Copy agenda
desc: 회의 안건 복사
icon: clipboard-list
action: copy | Wins, questions, next steps
```

## Weekly check-in

Before the meeting, `[!search|review tasks|#ac-demo-task|preset=pill|icon=list-checks!]` and `[!copy|copy the agenda|Wins, questions, next steps|preset=key!]`.

- [ ] Review the first draft. #ac-demo-task
- [ ] Pick a launch date. #ac-demo-task

## Make it yours

Switch to Source mode and place the cursor inside the card block. Run **Action Cards → Create or edit cards** and try Cover. To restyle a button in the sentence, place the cursor inside its backticks and run **Action Cards → Create or edit inline button**.

소스 모드에서 카드 블록 안에 커서를 두고 **카드 만들기 또는 편집**을 실행해 커버를 선택해 보세요. 문장 안의 버튼은 백틱 사이에 커서를 두고 **인라인 버튼 만들기 또는 편집**을 실행하세요.
