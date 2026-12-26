import { getLanguage, requireApiVersion } from "obsidian";

export function t(ko: string, en: string) {
	const language = requireApiVersion("1.8.7") ? getLanguage() : navigator.language;
	return language.startsWith("ko") ? ko : en;
}

export const actionLabels = {
	open: t("노트 열기", "Open note"), command: t("명령 실행", "Run command"),
	url: t("웹사이트 열기", "Open website"), search: t("보관함 검색", "Search vault"),
	create: t("템플릿으로 만들기", "Create from template"), copy: t("텍스트 복사", "Copy text"),
	toggle: t("속성 전환", "Toggle property"), none: t("동작 없음", "No action")
};

export const messages = {
	title: t("제목을 입력하세요.", "Enter a title."),
	value: t("동작에 사용할 값을 입력하세요.", "Enter an action value."),
	image: t("보관함에서 이미지를 선택하세요.", "Choose a vault image."),
	separator: t("동작 값에 | 또는 줄바꿈을 사용할 수 없습니다.", "Remove pipes or line breaks from the action."),
	url: t("올바른 웹 주소를 입력하세요.", "Enter a valid web address."),
	scheme: t("모바일 앱 주소를 확인하세요.", "Check the mobile app URL."),
	json: t("JSON 속성 형식을 확인하세요.", "Check the JSON properties."),
	expression: t("이 위치에서 지원하지 않는 표현식입니다. 이름이나 설명에 ${file.name}, ${prop.done} 등을 사용하세요.",
		"Unsupported expression here. Try ${file.name} or ${prop.done} in a label or description.")
};
