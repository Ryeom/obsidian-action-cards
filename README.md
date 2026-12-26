# Action Cards

카드와 인라인 버튼을 만들고, 클릭 한 번으로 노트를 열거나 검색하고 속성을 바꿀 수 있습니다.

Build clickable cards in a note with a live preview. Choose an icon or a vault image, set an action, then insert the grid as editable Markdown. Open the command palette and run **Action Cards → Create or edit cards**. To edit a grid, place the cursor inside the generated block and run the same command.

![Action Cards builder with the Cover preset selected](./docs/card-builder.png)

## 카드 생성기

1. 노트 편집 중 **명령 팔레트 → Action Cards → 카드 만들기 또는 편집**을 실행하세요. 편집 영역을 우클릭해도 같은 명령이 표시됩니다.
2. 제목과 설명을 입력하고 **클릭 동작**을 선택하세요. 첫 카드는 `#todo` 검색으로 시작합니다. 노트, 명령어, 템플릿은 돋보기를 눌러 검색할 수 있습니다.
3. 아이콘, 보관함 이미지, 텍스트 중 하나를 선택하고 색상을 지정하세요. **카드 추가**로 다음 카드를 만들거나 **복제**로 현재 카드를 복사하세요.
4. 미리보기 아래에서 디자인을 고르세요. 미리보기에서 카드를 선택하고 화살표로 순서를 바꿀 수 있습니다. 자동 배치는 한 줄에 최대 세 장, 화면 폭이 600px 이하이면 최대 두 장입니다. 리스트는 자동으로 한 열에 표시됩니다.
5. **Markdown**에서 생성된 코드를 확인하고 **카드 삽입**을 선택하세요. 한 줄 안의 텍스트를 선택한 상태로 시작했다면 그 텍스트가 제목으로 채워지고 삽입할 때 카드 블록으로 교체됩니다.

생성한 블록을 수정하려면 **소스 모드**에서 블록 안에 커서를 놓고 같은 명령을 실행하세요. 주석이나 별도 설정이 있는 수동 블록은 원문을 보존하기 위해 생성기에서 열리지 않을 수 있습니다. JavaScript, 동적 표현식, 외부 이미지 URL은 Markdown에서 직접 작성하세요. 생성기의 미리보기에서는 카드 동작과 스크립트를 실행하지 않습니다.

## 디자인 프리셋

Choose a preset below the preview to restyle the entire grid. You can also add `preset: cover` under `[setting]`. Existing grids keep their original layout.

![같은 카드 세 장에 적용한 기본, 미니멀, 런처, 커버, 팝, 리스트 디자인](./docs/presets.png)

| 디자인 | 추천 용도 | 특징 |
| --- | --- | --- |
| 기본 `classic` | 기존 대시보드 | 이미지와 설명의 비율, 배치 방향을 직접 조절 |
| 미니멀 `minimal` | 문서 안의 바로가기 | 작은 아이콘과 여백으로 제목 강조 |
| 런처 `launcher` | 홈 노트 | 가운데 정렬한 앱 모양 아이콘과 짧은 이름 |
| 리스트 `list` | 일일 노트와 업무 목록 | 높이가 같은 가로 행에 한 줄 설명 표시 |
| 커버 `cover` | 여행 기록과 프로젝트 모음 | 사진 위에 제목 표시. 사진이 없으면 카드 색으로 산 풍경을 그림 |
| 팝 `pop` | 자주 쓰는 동작 | 굵은 테두리와 도트 무늬, 선명한 그림자 |

프리셋은 블록 전체에 적용됩니다. 전환해도 카드별 동작과 지정한 색은 저장됩니다. 미니멀, 런처, 리스트는 아이콘에 지정 색을 사용하고 커버는 사진 위에 흰 글씨를 사용합니다. 런처, 리스트, 커버는 배치와 이미지 비율이 고정되며 리스트는 높이도 고정됩니다. 기본으로 돌아가면 이전 배치 설정이 다시 적용됩니다.

## 인라인 버튼 생성기

Select a phrase and run **Action Cards → Create or edit inline button**. Choose an action, icon, color, and preset. Place the cursor inside the button’s Markdown and run the same command to edit it.

![인라인 버튼 생성기에서 문장 안의 버튼과 디자인 여섯 가지를 미리 보는 모습](./docs/inline-builder.png)

1. 본문에서 한 줄 안의 문구를 선택하거나 삽입할 위치에 커서를 놓으세요. **명령 팔레트 → Action Cards → 인라인 버튼 만들기 또는 편집**을 실행하세요. 편집 영역의 우클릭 메뉴에서도 열 수 있습니다.
2. **버튼 이름**과 **클릭 동작**을 지정하세요. 선택한 문구는 이름과 첫 검색어에 들어갑니다. **자동**은 동작에 맞는 아이콘을 표시합니다. **아이콘 선택**으로 바꾸거나 **텍스트만**으로 숨길 수 있습니다.
3. **미리보기**에서 주변 문장과 함께 디자인을 확인하고 **버튼 삽입**을 선택하세요. 미리보기에서는 동작을 실행하지 않습니다. 라이브 프리뷰에서 커서를 버튼 밖으로 옮기면 실제 버튼이 나타납니다.
4. 다시 편집하려면 백틱 사이에 커서를 두고 같은 명령을 실행하세요. JavaScript, 동적 표현식, 생성기가 지원하지 않는 옵션은 원문에서 편집하세요.

![노트 본문 안에 배치한 인라인 버튼 여섯 가지](./docs/inline-presets.png)

새 버튼은 캡슐로 시작합니다. 기존 버튼은 기본 디자인을 유지합니다. 본문에는 **링크**와 **형광펜**, 바로가기에는 **캡슐**과 **테두리**, 명령 실행이나 속성 전환에는 **키캡**을 추천합니다.

## 설치 및 업데이트

1.2.0부터 기존 **With Buttons**의 표시 이름이 **Action Cards**로 바뀌었습니다. 설치 폴더 이름과 플러그인 ID는 `with-buttons`입니다. 기존 노트의 `card-buttons` 블록과 인라인 문법은 그대로 사용할 수 있습니다.

Obsidian 1.5.7 이상이 필요합니다. `main.js`, `manifest.json`, `styles.css`를 보관함의 `.obsidian/plugins/with-buttons/`에 넣고 **설정 → 커뮤니티 플러그인 → Action Cards**를 켜세요. 업데이트할 때는 기존 `data.json`을 유지한 채 세 파일만 교체하고 플러그인을 껐다가 다시 켜세요.

**1.1.0부터 JavaScript 실행은 기본적으로 꺼져 있습니다.** 기존 `js` 버튼이나 `${...}` 표현식을 사용한다면 신뢰하는 보관함에서만 **설정 → Action Cards → JavaScript 실행 허용**을 켜세요. `js`는 버튼을 누를 때, `${...}`는 노트를 열거나 화면을 갱신할 때 실행됩니다. 이 코드는 플러그인 권한으로 파일을 읽고 수정하거나 네트워크에 접근할 수 있습니다. 동적 문구에는 Dataview 플러그인도 필요합니다.

일반 버튼은 별도 서비스 없이 동작합니다. `picture`에 외부 이미지 URL을 쓰면 노트를 표시할 때 해당 서버에 이미지 요청이 전송됩니다. 오프라인에서 쓰려면 보관함 안의 이미지 경로를 지정하세요.

## 빠른 확인

아래 한 줄을 백틱까지 복사하세요. 라이브 프리뷰에서 커서를 밖으로 옮기거나 읽기 모드로 전환하면 버튼이 보입니다. 소스 모드에서는 원문을 편집할 수 있습니다.

```markdown
`[!copy|복사하기|안녕하세요!]` `[!toggle|완료 전환|done!]`
```

## 주요 특징 (Key Features)

* 카드형 대시보드: 코드 블록 문법을 사용하여 한 줄로 정렬된 고정 비율 카드를 생성.
![](./card-buttons-example.gif)

* 인라인 액션 버튼: 본문 텍스트 내에서 백틱(Backticks)을 사용하여 즉시 실행 가능한 버튼 생성.
![](./inline-code-example.gif)


* 다양한 액션 통합: 복사, 명령어 실행, URL 이동, 파일 생성, 검색, JS 실행 등 7가지 이상의 기능을 지원.


## 사용 방법 (Usage)

### 1. 카드 대시보드 (Card Dashboard)

`card-buttons` 코드 블록을 사용하여 대시보드를 구축합니다.

```card-buttons
[setting]
ratio: 16:9
img-ratio: 60
title-size: 14
desc-size: 11

[card]
title: 그래프 뷰 열기
desc: 옵시디언의 전체 연결망을 확인합니다.
icon: network
action: command | graph:open
```


* `[setting]`에 `preset: launcher`처럼 디자인을 지정하세요. 생략하면 기본 디자인으로 표시합니다.
* `ratio`로 카드의 가로세로 비율을 조절합니다. `columns`를 생략하면 리스트 외의 디자인은 모두 한 줄로 정렬됩니다. 자동 줄바꿈은 `columns: auto`로 설정하세요.
* `img-ratio`는 이미지 또는 아이콘의 비율(0~100)을 지정합니다. 기존 `img_ratio|70`, `Ratio | 16:9` 표기도 지원합니다.
* `columns: 3`으로 열 수를 지정할 수 있습니다. 화면 폭이 600px 이하이면 최대 두 열로 표시합니다.
* `picture: attachments/photo.png | only`는 카드 전체에 사진만 표시합니다. 이미지를 찾지 못하면 제목과 설명을 표시합니다.
* [setting]: `style` 값을 통해 설정 화면에서 커스텀한 CSS를 해당 버튼 그룹에 반영합니다.
* [setting]: `title-size`, `desc-size` 값을 통해 카드 정보의 타이틀과 설명 란의 폰트 사이즈를 조절합니다.
* [card]: 개별 카드를 정의하며 `title`, `desc`, `picture`, `action` 필드를 가집니다.

---

### 2. 인라인 액션 버튼 (Inline Buttons)

아래 예시처럼 백틱 안에 동작, 이름, 값을 적으세요. 색상과 디자인 옵션은 생략할 수 있습니다.

```markdown
`[!copy|이메일 복사|master@world.com!]`
`[!open|지난 기록|Sample.md|preset=pill|icon=calendar!]`
`[!search|미완료 작업|#todo|preset=outline!]`
`[!url|프로젝트 페이지|example.org|preset=link|icon=none!]`
`[!search|중요 메모|#star|#824207|#fff0cf|preset=marker|icon=star!]`
`[!toggle|완료|done|preset=key|extra=Tasks.md!]`
```

* `preset`에는 기본 `classic`, 캡슐 `pill`, 테두리 `outline`, 링크 `link`, 형광펜 `marker`, 키캡 `key`를 사용할 수 있습니다.
* `icon`에 [Lucide](https://lucide.dev/icons/) 아이콘 이름을 넣거나 `none`으로 숨기세요. 첫 칸에는 실행할 동작을 유지하세요.
* `extra`는 `toggle`에서 대상 노트를 지정하고 `create`에서 태그나 JSON 속성을 지정합니다. 웹 주소의 모바일 스킴은 기존처럼 웹 주소 바로 뒤에 넣습니다.
* 생성기에서는 세로줄, 백틱, 줄바꿈을 버튼 이름이나 동작 값에 넣을 수 없습니다.

---

## 3. 지원하는 액션 타입 (Action Types)

###  3.1 action 타입 및 예시 가이드 (card-buttons)

각 액션은 `|` 구분자를 통해 타입과 값을 분리하여 정의합니다.

1. **copy (클립보드 복사)**
* **설명**: 지정한 텍스트를 시스템 클립보드에 즉시 복사합니다.
* **형식**: `copy | 복사할 내용`
* **예시**: `copy | 안녕하세요, 반갑습니다!`


2. **command (명령어 실행)**
* **설명**: 옵시디언의 내부 명령어(Command Palette)를 ID를 통해 실행합니다.
* **형식**: `command | 명령어 ID`
* **예시**: `command | graph:open` (그래프 뷰 열기)


3. **url (웹/앱 링크 열기)**
* **설명**: 데스크탑에서는 브라우저를, 모바일에서는 설정된 스킴이 있다면 해당 앱을 실행합니다.
* **형식**: `url | 데스크탑 주소 | 모바일 앱 스킴(선택)`
* **예시**: `url | https://calendar.google.com | googlecalendar://`


4. **open (내부 파일 연결)**
* **설명**: 옵시디언 Vault 내의 특정 파일을 즉시 엽니다.
* **형식**: `open | 파일 경로`
* **예시**: `open | INDEX.md` 또는 `open | folder/work-log.md`


5. **search (전역 검색)**
* **설명**: 입력한 검색어로 옵시디언 전역 검색창을 활성화합니다.
* **형식**: `search | 검색어`
* **예시**: `search | #todo` (할 일 태그 검색)


6. **create (새 파일 생성)**
* **설명**: 지정된 템플릿 파일을 사용하여 새로운 노트를 생성합니다. `create | templates/daily.md | work, daily`는 새 노트의 태그 목록을 교체합니다. 마지막 칸에 JSON 객체를 넣으면 지정한 속성만 덮어씁니다. 이때 새 노트의 YAML 주석과 서식은 유지되지 않을 수 있습니다.
* **형식**: `create | 템플릿 파일 경로`
* **예시**: `create | templates/daily-note.md`


7. **toggle (속성 전환)**

* `toggle | done`은 버튼이 들어 있는 노트의 `done` 속성을 변경합니다. `toggle | done | Projects/Task.md`처럼 대상 노트를 지정할 수도 있습니다.

8. **js (자바스크립트 실행)**
* **설명**: 인라인으로 작성된 커스텀 자바스크립트 코드를 즉시 실행합니다.
* **형식**: `js | 실행할 코드`
* **예시**: `js | new Notice("성공적으로 실행되었습니다!")`

### 3.2 action 타입 및 예시 가이드 (inline-button)

모든 인라인 버튼은 `|` 구분자를 사용하며, 뒤쪽의 색상 설정은 선택 사항입니다.

1. **copy (텍스트 복사)**
* **설명**: 클릭 시 지정한 내용을 클립보드에 담습니다.
* **형식**: `[!copy | 버튼이름 | 복사할텍스트!]`
* **예시**: `[!copy | 이메일 복사 | master@world.com!]`


2. **command (명령어 실행)**
* **설명**: 옵시디언 내부 명령어를 실행합니다.
* **형식**: `[!command | 버튼이름 | 명령어ID!]`
* **예시**: `[!command | 그래프 보기 | graph:open!]`


3. **url (웹 및 앱 실행)**
* **설명**: 브라우저를 열거나 모바일 앱 스킴을 호출합니다.
* **형식**: `[!url | 버튼이름 | 데스크탑주소 | 모바일스킴!]`
* **예시**: `[!url | 캘린더 | https://calendar.google.com | googlecalendar://!]`


4. **open (파일 열기)**
* **설명**: 금고 내 특정 파일을 즉시 탐색합니다.
* **형식**: `[!open | 버튼이름 | 파일경로!]`
* **예시**: `[!open | 인덱스로 이동 | INDEX.md!]`


5. **search (검색 실행)**
* **설명**: 전역 검색창에 키워드를 입력하고 실행합니다.
* **형식**: `[!search | 버튼이름 | 검색어!]`
* **예시**: `[!search | 할 일 찾기 | #todo!]`


6. **create (새 파일 생성)**
* **설명**: 템플릿을 기반으로 새 노트를 만듭니다.
* **형식**: `[!create | 버튼이름 | 템플릿경로!]`
* **예시**: `[!create | 일기 쓰기 | templates/daily.md!]`


7. **toggle (속성 전환)**

* `[!toggle | 완료 전환 | done!]`으로 현재 노트의 완료 여부를 바꿉니다.

8. **js (스크립트 실행)**
* **설명**: 커스텀 자바스크립트를 즉시 실행합니다.
* **형식**: `[!js | 버튼이름 | 자바스크립트코드!]`
* **예시**: `[!js | 안녕 | new Notice("주인님 반갑습니다!")!]`

#### 스타일 커스텀 (선택 사항)

인라인 버튼은 아이콘과 배경색을 추가로 지정하여 개성을 더할 수 있습니다.

* **형식**: `[!타입 | 라벨 | 값 | 아이콘색 | 배경색!]`
* **색상 예시**:
* `[!copy | 복사 | text | #00ff00!]` (글자/아이콘만 초록색)
* `[!js | 경고 | alert() | white | red!]` (빨간 배경에 흰색 글자)



## CSS 스타일 가이드
플러그인의 시각적 완성도와 일관된 레이아웃을 위해 styles.css에 다음 클래스들이 정의되어 있습니다. 설정 화면에서 사용자 지정 CSS를 통해 버튼의 디자인을 자유롭게 확장할 수 있습니다.
```
.card-buttons-container (Grid)
   └── .card-item (Button Outer)
       ├── .card-img-container (Image)
       └── .card-info (Text Wrapper)
           ├── .card-title (Title)
           └── .card-desc (Description)
```
1. 레이아웃 컨테이너
- `.card-buttons-container`: 여러 개의 카드를 감싸는 최상위 그리드 컨테이너입니다. 카드가 한 줄로 정렬되도록 배치 로직을 담당합니다.

- `.card-item`: 개별 카드 버튼의 전체 외곽을 정의합니다. 배경색, 테두리, 그림자 등 카드의 전반적인 형태를 결정합니다.

2. 상호작용 효과
- `.card-item:hover`: 마우스를 올렸을 때의 변화를 담당합니다. 주로 부드러운 확대나 그림자 강조 효과를 통해 클릭 가능한 상태임을 알립니다.

- `.card-item:active`: 클릭하는 순간의 시각적 피드백을 담당합니다. 버튼이 눌리는 듯한 입체감을 부여합니다.

- `.inline-card-button`: 인라인 버튼의 기본 스타일을 정의하며, 텍스트와 버튼이 조화롭게 어우러지도록 돕습니다.

3. 내부 요소 스타일
- `.card-img-container`: 카드 내부에 이미지가 들어가는 박스 영역입니다. 이미지의 비율을 유지하거나 둥근 모서리 처리를 담당합니다.

- `.card-info`: 제목과 설명이 포함된 텍스트 정보 전체 영역을 감싸는 레이어입니다.

- `.card-title`: 카드의 제목 스타일입니다. 굵기나 폰트 크기를 조절하여 시각적 위계를 세웁니다.

- `.card-desc`: 옵시디언 기본 마진을 제거하여 정갈한 설명을 보여줍니다. 정보 밀도를 높여 가독성을 향상시킵니다.

## example code

````markdown
```card-buttons
[setting]
Ratio | 1:1
style|example01
title-size|9
desc-size|8

[card]
title: 메인으로 이동하기
desc: 당신의 화면을 입력하세요/
picture: https://i.pinimg.com/originals/93/48/fc/9348fcb0fd2def52323cded926c5b7dd.gif
action: open|🔥 최근 수정한 파일.md

[card]
title: 캘린더 이동
desc: 구글 캘린더로 이동합니다.
picture: https://i.pinimg.com/originals/93/48/fc/9348fcb0fd2def52323cded926c5b7dd.gif
action: url|https://calendar.google.com/calendar/u/0/r?tab=rc1|googlecalendar://

[card]
title: 25분 집중하기
desc: 25분 뽀모도로 타이머를 시작합니다
picture: https://i.pinimg.com/originals/93/48/fc/9348fcb0fd2def52323cded926c5b7dd.gif
action: js|25분 몰입 시작|const min=25; new Notice(min+"분 몰입 시작"); setTimeout(()=>{const m=new obsidian.Modal(app); m.onOpen=()=>{const {contentEl}=m; contentEl.createEl("h2",{text:"⏳ 몰입 완료!"}); contentEl.createEl("p",{text:min+"분이 지났습니다. 주인님, 이제 휴식하십시오."}); new obsidian.Setting(contentEl).addButton(b=>b.setButtonText("확인").setCta().onClick(()=>m.close()));}; m.open();}, min*60*1000);

[card]
title: 신규 아이디어 카드
desc: 템플릿으로 새로운 원자적 아이디어를 생성합니다.
picture: https://i.pinimg.com/originals/93/48/fc/9348fcb0fd2def52323cded926c5b7dd.gif
action: create|templates/템플릿 선택하기.md

[card]
title: 조회하기
desc: hello를 검색하기
picture: https://i.pinimg.com/originals/93/48/fc/9348fcb0fd2def52323cded926c5b7dd.gif
action: search|'hello' 검색|hello
```
````
![](./card-buttons-example.png)

```markdown
## 시스템 제어 액션
* 클립보드 복사: `[!copy|날 복사했어!|날 복사했어!]`
* 옵시디언 명령: `[!command|그래프 뷰|graph:open!]`
* 전역 검색: `[!search|'hello' 검색|hello|#FF5733!]`

## 파일 및 연결 액션
* 외부 URL: `[!url|구글 접속|google.com|#4285F4!]`
* 노트 이동: `[!open|메인 화면으로|INDEX.md|#3178C6!]`
* 새 파일 생성: `[!create|아이디어 생성|template/템플릿파일.md|#FF5733|#ffd700!]`

## Javascript
* 시스템 알림: `[!js|알림 띄우기|new Notice("알림을 띄워벌여~");|#FFD700|#000000!]`
* 콘솔 기록: `[!js|로그 기록|console.log("Master of the World invoked JS");!]`
* 25분 집중 (정식): `[!js|25분 몰입 시작|const min=25; new Notice(min+"분 몰입 시작"); setTimeout(()=>{const m=new obsidian.Modal(app); m.onOpen=()=>{const {contentEl}=m; contentEl.createEl("h2",{text:"⏳ 몰입 완료!"}); contentEl.createEl("p",{text:min+"분이 지났습니다. 주인님, 이제 휴식하십시오."}); new obsidian.Setting(contentEl).addButton(b=>b.setButtonText("확인").setCta().onClick(()=>m.close()));}; m.open();}, min*60*1000);|#ff3b30!]`
```

![](./inline-code-example.png)

## 개발 및 검증

Node.js 22.13 이상과 npm을 사용합니다.

```sh
npm ci
npm run lint
npm test
npm run build
```

개발 중에는 `npm run dev`로 변경 사항을 자동 빌드할 수 있습니다. JavaScript 실행을 담당하는 `src/scripts.ts`에서는 동적 코드 실행에 대한 ESLint 경고가 표시됩니다.
