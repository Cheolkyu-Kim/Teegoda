// 이츠골프 목록 화면 읽기. [번호, 행 HTML] 목록과, 화면이 알아들은 검색 날짜.
export const listRows = (html) => [...html.matchAll(/<tr[^>]*\bdata-booking="(\d+)"[^>]*>([\s\S]*?)<\/tr>/g)].map((m) => [m[1], m[2]]);
export const askedDate = (html) => (html.match(/<input[^>]*\bid="dtStart"[^>]*>/)?.[0].match(/\bvalue="(\d{4}-\d{2}-\d{2})"/) || [])[1] ?? null;
