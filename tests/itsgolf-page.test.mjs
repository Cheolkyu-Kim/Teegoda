import test from 'node:test';
import assert from 'node:assert/strict';
import { listRows, askedDate } from '../collectors/itsgolf/page.mjs';

test('2027-01-01 개편된 이츠골프 목록 행과 검색 날짜를 읽는다', () => {
  const html = `<input id="dtStart" name="searchStartDate" type="text" class="days" value="2027-01-10" data-pick-from="2027-01-02"/>
<tr> <th>티업일</th></tr><tr data-booking="16448873" style="cursor:pointer"><td>01/10 (일)</td><td>아덴힐제주</td></tr>`;
  assert.equal(askedDate(html), '2027-01-10');
  assert.deepEqual(listRows(html), [['16448873', '<td>01/10 (일)</td><td>아덴힐제주</td>']]);
});
test('날짜 칸이 없으면 null(0건으로 넘기지 않게)', () => assert.equal(askedDate('<html></html>'), null));
