import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const app=readFileSync(new URL('../src/app.js',import.meta.url),'utf8');
const readme=readFileSync(new URL('../README.md',import.meta.url),'utf8');
test('player score board explains its actual local scope',()=>assert.match(app,/Device top scores/));
test('second monitor does not promise daily results in a non-kiosk mode',()=>{
  assert.match(html,/Local <span>top 10<\/span>/);
  assert.doesNotMatch(app,/today's most drafted hero|rounds'} played today|No scores yet today/);
});
test('judge documentation distinguishes the device board from organizer ranks',()=>assert.match(readme,/not an official contest leaderboard/i));
