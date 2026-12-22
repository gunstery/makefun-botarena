// BotArena UI: Arena, Replay, Leaderboard, Version comparison, Developer page.
import { BOTS, botById, playDuel, leaderboard, compareVersions, exportDuelLog, importDuelLog } from './engine.js';

const app = document.getElementById('app');
const tabsEl = document.getElementById('tabs');
const SCREENS = [['arena','Arena'],['replay','Replay'],['board','Leaderboard'],['compare','Version compare'],['dev','Developer']];
let screen = new URLSearchParams(location.search).get('shot') || 'arena';
const state = { a: 'sprint', b: 'taktik', seed: 42, step: 14, playing: false, timer: null, log: null };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const botOptions = (sel) => BOTS.map((b) => `<option value="${b.id}" ${b.id===sel?'selected':''}>${b.name} ${b.version}</option>`).join('');
const flat = (log) => log.legs.flat();
function currentLog() { state.log = playDuel(botById(state.a), botById(state.b), state.seed); return state.log; }

function duelView(replay) {
  const log = currentLog(), rows = flat(log);
  state.step = Math.max(0, Math.min(59, state.step));
  const r = rows[state.step];
  const legBotA = r.leg === 1 ? botById(state.a) : botById(state.b);
  const legBotB = r.leg === 1 ? botById(state.b) : botById(state.a);
  const done = state.step >= 59;
  const totA = done ? log.totalX : (r.leg === 1 ? r.scoreA : log.legs[0][29].scoreA + r.scoreB);
  const totB = done ? log.totalY : (r.leg === 1 ? r.scoreB : log.legs[0][29].scoreB + r.scoreA);
  return `
  <div class="card"><div class="row">
    <label>Bot A <select id="selA">${botOptions(state.a)}</select></label>
    <label>Bot B <select id="selB">${botOptions(state.b)}</select></label>
    <label>Seed <input id="seed" type="number" value="${state.seed}" style="width:110px"></label>
    <button id="new">New duel</button>
    <div class="seedbox">Seed <b>${log.seed}</b> · log hash <span class="hash">${log.hash}</span></div>
  </div></div>
  <div class="card">
    <div class="row"><strong>${replay ? 'Replay' : 'Live duel'} — leg ${r.leg} of 2 (seats ${r.leg===1?'as picked':'swapped'}), order ${r.index} / 30</strong>
    <span class="pill">size ${r.size} units</span><span class="pill">ceiling ${r.ceiling} pts</span>
    <span class="pill">cost ${3*r.size} pts</span></div>
    <div class="vs">
      <div class="bot ${r.winner===0?'win':''}"><h2>${esc(legBotA.name)} ${legBotA.version}</h2><div class="mut">seat A · tie priority</div>
        <div class="bid">${r.bidA ?? 'pass'}</div><div>capacity left <b>${r.capA}</b> / 24</div><div class="big">${totA}</div><div class="mut">total score</div></div>
      <div style="align-self:center;text-align:center"><div class="big">VS</div><div class="mut">${esc(r.why)}</div>
        <div>${r.winner<0?'nobody wins':`winner +${r.profit} pts`}</div></div>
      <div class="bot ${r.winner===1?'win':''}"><h2>${esc(legBotB.name)} ${legBotB.version}</h2><div class="mut">seat B</div>
        <div class="bid">${r.bidB ?? 'pass'}</div><div>capacity left <b>${r.capB}</b> / 24</div><div class="big">${totB}</div><div class="mut">total score</div></div>
    </div>
    <div class="progress"><i style="width:${(state.step+1)/60*100}%"></i></div>
    <div class="row" style="margin-top:12px">
      <button id="back">◀ Step back</button><button id="play">${state.playing?'Pause':'Play'}</button>
      <button id="fwd">Step forward ▶</button><button id="end">Jump to end</button>
      ${done?`<strong>Result: ${log.winner==='draw'?'draw':esc(botById(log.winner).name)+' wins'} ${log.totalX} – ${log.totalY}</strong>`:''}
    </div>
  </div>
  <div class="card"><table><tr><th>Leg·Order</th><th>Size</th><th>Ceiling</th><th>Bid A</th><th>Bid B</th><th>Winner</th><th>Why</th><th>Cap A/B</th><th>Score A/B</th></tr>
  ${rows.slice(Math.max(0,state.step-6), state.step+4).map((x,i)=>`<tr class="${Math.max(0,state.step-6)+i===state.step?'cur':''}">
    <td>${x.leg}·${x.index}</td><td>${x.size}</td><td>${x.ceiling}</td><td>${x.bidA??'pass'}</td><td>${x.bidB??'pass'}</td>
    <td>${x.winner<0?'—':x.winner===0?'A':'B'}</td><td style="text-align:left">${esc(x.why)}</td><td>${x.capA}/${x.capB}</td><td>${x.scoreA}/${x.scoreB}</td></tr>`).join('')}
  </table></div>`;
}

function boardView() {
  const rows = leaderboard(BOTS.filter((b) => b.id !== 'sprint-v1'));
  return `<div class="card"><h2>Leaderboard — round-robin, both seat orders, seeds 11/42/77</h2>
  <p class="mut">3 league points per win, 1 per draw. Every pair plays both seat orders on identical order sequences.</p>
  <table><tr><th>Bot</th><th>W</th><th>D</th><th>L</th><th>League pts</th><th>Avg score</th><th>Style</th></tr>
  ${rows.map((r,i)=>`<tr><td>${i+1}. <b>${esc(r.bot.name)} ${r.bot.version}</b></td><td>${r.w}</td><td>${r.d}</td><td>${r.l}</td>
    <td><b>${r.pts}</b></td><td>${(r.score/r.games).toFixed(1)}</td><td style="text-align:left" class="mut">${esc(r.bot.blurb)}</td></tr>`).join('')}
  </table></div>`;
}

function compareView() {
  const cmp = compareVersions(botById('sprint-v1'), botById('sprint'),
    ['marge','taktik','zufall'].map(botById));
  return `<div class="card"><h2>Version comparison — Sprint v1 vs Sprint v2</h2>
  <p class="mut">Same three opponents, same seeds (11/42/77/101), identical order sequences. Total difference: <b>${cmp.totalDiff>0?'+':''}${cmp.totalDiff} pts</b> for v2.</p>
  <table><tr><th>Opponent</th><th>v1 total</th><th>v2 total</th><th>Diff</th><th>Orders changed</th></tr>
  ${cmp.runs.map((r)=>`<tr><td><b>${esc(r.opponent.name)}</b></td><td>${r.xTotal}</td><td>${r.yTotal}</td>
    <td><b>${r.diff>0?'+':''}${r.diff}</b></td><td>${r.changed.length}</td></tr>`).join('')}</table>
  <h3>Orders where the result changed (first 12)</h3>
  <table><tr><th>Seed</th><th>Leg·Order</th><th>Size</th><th>Ceiling</th><th>v1 bid</th><th>v2 bid</th><th>Opponent bid</th></tr>
  ${cmp.runs.flatMap((r)=>r.changed).slice(0,12).map((c)=>`<tr><td>${c.seed}</td><td>${c.leg}·${c.index}</td><td>${c.size}</td>
    <td>${c.ceiling}</td><td>${c.xBid??'pass'}</td><td>${c.yBid??'pass'}</td><td>${c.oppBid??'pass'}</td></tr>`).join('')}
  </table></div>`;
}

function devView() {
  const log = currentLog();
  return `<div class="card"><h2>Developer page — write your own bot</h2>
  <p>A bot is a JavaScript function that receives the visible state and returns an integer bid, or <code>null</code> to pass.
  A bid is valid only above cost (3 pts × size), at or below the ceiling, with enough capacity left. Lowest valid bid wins; seat A wins ties.</p>
  <pre>export const myBot = {
  id: 'my-bot', name: 'MyBot', version: 'v1',
  bid(state) {           // state: { order:{size,ceiling}, ownCapacity, ordersLeft, leg, seat, seed }
    const cost = 3 * state.order.size;
    if (state.ownCapacity &lt; state.order.size) return null;  // pass
    return Math.min(state.order.ceiling, cost + 2);
  }
};
// Add it to BOTS in game/src/engine.js and it appears in every screen.</pre>
  <h3>Duel log export / import (JSON, hash-verified)</h3>
  <div class="seedbox">Seed <b>${log.seed}</b> · log hash <span class="hash">${log.hash}</span></div>
  <textarea id="logText">${esc(exportDuelLog(log))}</textarea>
  <div class="row"><button id="import">Import &amp; verify hash</button><span id="importMsg" class="mut"></span></div></div>`;
}

function render() {
  tabsEl.innerHTML = SCREENS.map(([id,label])=>`<button data-s="${id}" class="${screen===id?'on':''}">${label}</button>`).join('');
  tabsEl.querySelectorAll('button').forEach((b)=>b.onclick=()=>{screen=b.dataset.s;stop();render();});
  app.innerHTML = screen==='board' ? boardView() : screen==='compare' ? compareView()
    : screen==='dev' ? devView() : duelView(screen==='replay');
  const $ = (id)=>document.getElementById(id);
  if ($('selA')) {
    $('selA').onchange=(e)=>{state.a=e.target.value;state.step=0;render();};
    $('selB').onchange=(e)=>{state.b=e.target.value;state.step=0;render();};
    $('new').onclick=()=>{state.seed=parseInt($('seed').value||'42',10);state.step=0;render();};
    $('back').onclick=()=>{state.step--;render();};
    $('fwd').onclick=()=>{state.step++;render();};
    $('end').onclick=()=>{state.step=59;render();};
    $('play').onclick=()=>{ state.playing ? stop() : start(); render(); };
  }
  if ($('import')) $('import').onclick=()=>{
    try { const log=importDuelLog($('logText').value);
      state.a=log.botX; state.b=log.botY; state.seed=log.seed; state.step=59;
      $('importMsg').textContent=`OK — seed ${log.seed}, hash ${log.hash} verified. Open Replay to step through it.`;
    } catch (err) { $('importMsg').textContent='Rejected: '+err.message; }
  };
}
function start(){ state.playing=true; state.timer=setInterval(()=>{ if(state.step>=59){stop();} else state.step++; render(); },700); }
function stop(){ state.playing=false; clearInterval(state.timer); }
render();
