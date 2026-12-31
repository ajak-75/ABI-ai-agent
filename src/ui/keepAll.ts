/**
 * 어절 안에서 줄이 꺾이지 않게 하는 도우미 (v7.1).
 *
 * Android의 React Native Text와 웹 미리보기 모두 한글을 글자 단위로 줄바꿈해서
 * "붙여 넣 / 으세요", "미니 / 앱"처럼 어절 가운데가 잘린다. CSS `word-break: keep-all`
 * 은 웹에만 있고 React Native에는 없어서, 글자 사이에 Word Joiner(U+2060)를 넣어
 * 같은 효과를 낸다 — 줄은 띄어쓰기 자리에서만 바뀐다. 화면에 보이지 않는 폭 0 문자이며
 * Android(Minikin)·웹 모두 줄바꿈 금지 문자로 다룬다.
 */
const WJ = '\u2060';

export function keepAll(text: string): string {
  return text
    .split('\n')
    .map((line) => line.replace(/(\S)(?=\S)/g, `$1${WJ}`))
    .join('\n');
}

/**
 * 주소(https://…)는 건드리지 않고 어절만 붙여 주는 변형 — SNS 초안 본문처럼 주소가 섞인
 * 글을 화면에 보여 줄 때 쓴다. 주소는 `-`·`/` 같은 원래의 줄바꿈 자리를 그대로 둔다.
 * (초안 복사 버튼은 화면 글자가 아니라 원문 `draft.text`를 복사하므로 이 문자가 들어가지 않는다.)
 */
const URL_SPLIT = /(https?:\/\/\S+)/g;

export function keepAllSkipUrls(text: string): string {
  return text
    .split('\n')
    .map((line) =>
      line
        .split(URL_SPLIT)
        .map((seg) => (seg.startsWith('http') ? seg : keepAll(seg)))
        .join('')
    )
    .join('\n');
}
