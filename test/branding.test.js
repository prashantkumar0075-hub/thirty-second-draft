import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const app=readFileSync(new URL('../src/app.js',import.meta.url),'utf8');
const readme=readFileSync(new URL('../README.md',import.meta.url),'utf8');
test('brand is consistent on the title screen, board, exported card and filename',()=>{
  assert.match(html,/<title>Hero Draft Arena: 30-Second AI Showdown<\/title>/);
  assert.match(html,/<h1>Hero Draft<br><span>Arena<\/span><\/h1>/);
  assert.match(html,/Hero Draft Arena &middot; local booth leaderboard/);
  assert.match(app,/fillText\('Hero Draft Arena'/);
  assert.match(app,/hero-draft-arena-\$\{snapshot\.name\}\.png/);
  assert.match(readme,/# Hero Draft Arena: 30-Second AI Showdown/);
  assert.match(readme,/github\.io\/thirty-second-draft\//);
});