// Montador de grade: lógica do app.
// Os dados (PPCs, equivalências e oferta do semestre) ficam em /data e são carregados no início.

const getJSON = async (url) => {
  const r = await fetch(url, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`não consegui carregar ${url} (${r.status})`);
  return r.json();
};

async function carregarDados() {
  const cfg = await getJSON('data/config.json');
  const [ppcs, eq, oferta] = await Promise.all([
    getJSON('data/ppcs.json'),
    getJSON('data/equivalencias.json'),
    getJSON(cfg.oferta_atual),
  ]);
  // Formato interno compacto usado pela lógica: P[id] = { nome, sigla, optativas_min, d: [linhas] }
  const P = {};
  for (const [id, p] of Object.entries(ppcs))
    P[id] = { nome: p.nome, sigla: p.sigla, optativas_min: p.optativas_min, d: p.disciplinas };
  return { P, EQ: eq.pares, COMBO: eq.combinacoes, TUR: oferta.turmas, SEM: oferta };
}

function preencherSemestre(SEM) {
  document.querySelectorAll('[data-sem]').forEach((el) => (el.textContent = SEM.semestre));
  document.querySelectorAll('[data-fonte]').forEach((el) => (el.textContent = SEM.horarios_de));
  document.title = `Montador de grade · ${SEM.semestre}`;
}

carregarDados()
  .then((dados) => {
    preencherSemestre(dados.SEM);
    iniciar(dados);
  })
  .catch((e) => {
    console.error(e);
    const el = document.getElementById('erro');
    el.hidden = false;
    el.textContent =
      'Não consegui carregar os dados do site. ' +
      (location.protocol === 'file:' ? 'Abra por um servidor local (veja o README).' : e.message);
  });

function iniciar({ P, EQ, COMBO, TUR, SEM }) {
  const DIAS = ['seg', 'ter', 'qua', 'qui', 'sex'],
    DN = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex'];
  const HR = {
    9: '15:20',
    10: '16:05',
    11: '17:45',
    12: '18:30',
    13: '19:15',
    14: '20:15',
    15: '21:00',
    16: '21:45',
  };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  // equivalências: união de classes
  const UF = {},
    fd = (x) => {
      while (UF[x] && UF[x] != x) x = UF[x] = UF[UF[x]] || UF[x];
      return x;
    };
  const un = (a, b) => {
    a = fd(a);
    b = fd(b);
    if (a != b) UF[b] = a;
  };
  EQ.forEach(([a, b]) => un(a, b));
  const PPC_OF = {};
  Object.entries(P).forEach(([id, p]) => p.d.forEach((d) => (PPC_OF[d[0]] = id)));
  const CLS = {};
  Object.entries(P).forEach(([id, p]) =>
    p.d.forEach((d) => (CLS[fd(d[0])] = CLS[fd(d[0])] || []).push(d[0])),
  );
  const TC = {};
  TUR.forEach(([c, tu, pf, sl, ob]) => {
    const k = fd(c);
    if (!TC[k]) TC[k] = { tu, pf, sl, ob };
  });
  let PID, D, M, OF, W;
  function setPPC(id) {
    PID = P[id] ? id : 'eco2023';
    D = P[PID].d;
    M = {};
    OF = {};
    D.forEach(([c, n, p, h, pr, co, t]) => {
      M[c] = { c, n, p, h, pr, co, t };
      const o = TC[fd(c)];
      if (o) OF[c] = o;
    });
    const kids = {};
    D.forEach(([c, , , , pr]) => pr.forEach((p) => (kids[p] = kids[p] || []).push(c)));
    const desc = (c) => {
      const s = new Set(),
        st = [c];
      while (st.length)
        (kids[st.pop()] || []).forEach((k) => {
          if (!s.has(k) && M[k]) {
            s.add(k);
            st.push(k);
          }
        });
      return [...s].reduce((t, k) => t + (M[k].t == 'o' ? 0.2 : 1), 0);
    };
    W = {};
    D.forEach(([c]) => (W[c] = desc(c)));
  }
  const eqOf = (c) =>
    (CLS[fd(c)] || []).filter((x) => PPC_OF[x] != PPC_OF[c]).map((x) => P[PPC_OF[x]].sigla + ' ' + x);
  const OPEN = new Set();
  let DONE = {},
    done = new Set(),
    force = {},
    mode = 'rec';
  const st = window.localStorage;
  let v0 = {};
  try {
    v0 = JSON.parse(st.getItem('grade-v1') || '{}');
  } catch (e) {}
  DONE = v0.DONE || {};
  if (v0.done && !DONE.eco2023) DONE.eco2023 = v0.done;
  force = v0.force || {};
  if (v0.lim) lim.value = v0.lim;
  if (v0.opt === false) opt.checked = false;
  if (v0.per) per.value = v0.per;
  if (v0.mode) mode = v0.mode;
  ppc.innerHTML = Object.entries(P)
    .map(([id, p]) => `<option value="${id}">${esc(p.nome)}</option>`)
    .join('');
  const usePPC = (id) => {
    setPPC(id);
    ppc.value = PID;
    done = new Set(DONE[PID] || []);
  };
  usePPC(v0.ppc || 'eco2023');
  const save = () => {
    DONE[PID] = [...done];
    try {
      st.setItem(
        'grade-v1',
        JSON.stringify({ DONE, ppc: PID, force, lim: +lim.value, opt: opt.checked, per: per.value, mode }),
      );
    } catch (e) {}
  };
  function importar() {
    let n = 0;
    const outros = new Set(
      Object.entries(DONE)
        .filter(([k]) => k != PID)
        .flatMap(([, v]) => v),
    );
    const cl = new Set([...outros].map(fd));
    D.forEach(([c]) => {
      if (!done.has(c) && cl.has(fd(c))) {
        done.add(c);
        n++;
      }
    });
    COMBO.forEach(([src, t]) => {
      if (M[t] && !done.has(t) && src.every((s) => [...outros].some((x) => fd(x) == fd(s)))) {
        done.add(t);
        n++;
      }
    });
    imsg.textContent = n
      ? `${n} matérias marcadas a partir dos outros PPCs.`
      : 'Nada novo para trazer dos outros PPCs.';
  }
  function drawList() {
    const f = q.value.trim().toLowerCase(),
      g = {};
    D.forEach(([c, n, p]) => {
      if (f && !(n.toLowerCase().includes(f) || c.toLowerCase().includes(f))) return;
      (g[p] = g[p] || []).push(c);
    });
    const wide = matchMedia('(min-width:1000px)').matches;
    list.innerHTML = Object.keys(g)
      .sort((a, b) => (+a || 99) - (+b || 99))
      .map((p) => {
        const cs = D.filter((d) => String(d[2]) == p),
          nd = cs.filter((d) => done.has(d[0])).length,
          op = f || wide || OPEN.has(p);
        return `<details class="pg" data-g="${p}"${op ? ' open' : ''}><summary><span class="pt">${+p ? p + 'º período' : 'Optativas'}</span><span class="cnt${nd == cs.length ? ' all' : ''}">${nd}/${cs.length}</span><button type="button" class="mk" data-p="${p}">${nd == cs.length ? 'Desmarcar' : 'Marcar'} todas</button></summary><div class="per">${g[
          p
        ]
          .map((c) => {
            const e = eqOf(c);
            return `<label class="d"><input type="checkbox" data-c="${esc(c)}"${done.has(c) ? ' checked' : ''}><span>${esc(M[c].n)}${e.length ? `<span class="eq">equivale a ${esc(e.join(' · '))}</span>` : ''}</span><span class="cod">${esc(c)}</span></label>`;
          })
          .join('')}</div></details>`;
      })
      .join('');
  }
  const key = (d, a) => d + a;
  function nextPer() {
    let n = 1;
    for (let p = 1; p <= 10; p++) {
      const cs = D.filter((d) => d[2] == p);
      if (cs.filter((d) => done.has(d[0])).length * 2 >= cs.length) n = p + 1;
    }
    if (n % 2 != SEM.paridade[PID] % 2) n++;
    return Math.min(n, 10);
  }
  function bestPlan() {
    const r = plan(mode);
    if (mode != 'pos') return r;
    const r2 = plan('rec');
    return r2.ch > r.ch ? Object.assign(r2, { why: r.why }) : r;
  }
  function plan(MD) {
    const L = +lim.value || 420,
      inc = opt.checked,
      NP = +per.value || nextPer(),
      REC = MD == 'rec';
    const ok = (c) => M[c].pr.every((p) => done.has(p));
    const optDone = D.filter((d) => d[6] == 'o' && done.has(d[0])).reduce((t, d) => t + d[3], 0),
      optRem = Math.max(0, P[PID].optativas_min - optDone);
    const el = D.map((d) => d[0]).filter(
      (c) => !done.has(c) && ok(c) && (M[c].t != 'o' || (inc && optRem > 0)),
    );
    const offered = el.filter((c) => OF[c]),
      none = el.filter((c) => !OF[c]);
    const pri = (c) => {
      const p = M[c].p;
      return p == NP ? 3 : !p || p > NP ? 2 : 1;
    };
    const val = (c) => W[c] * 100 + pri(c) * 10;
    const why = {};
    offered.forEach((c) => {
      if (force[c] == -1) why[c] = 'Você tirou da grade';
    });
    // unidades: matéria + co-requisitos que ainda faltam (fechamento)
    const clo = (c) => {
      const s = new Set([c]),
        st = [c];
      while (st.length)
        M[st.pop()].co.forEach((x) => {
          if (!done.has(x) && !s.has(x)) {
            s.add(x);
            st.push(x);
          }
        });
      return [...s];
    };
    const units = [],
      seen = new Set();
    for (const c of offered) {
      if (why[c]) continue;
      const u = clo(c),
        k = u.slice().sort().join();
      const bad = u.find((x) => !offered.includes(x) || why[x]);
      if (bad) {
        why[c] = bad == c ? why[c] : 'Precisa cursar junto ' + M[bad].n;
        continue;
      }
      if (!seen.has(k)) {
        seen.add(k);
        units.push(u);
      }
    }
    const slots = (c) => OF[c].sl.map(([d, a]) => d + a);
    const isO = (c) => M[c].t == 'o',
      OH = (u) => u.reduce((t, c) => t + (isO(c) ? M[c].h : 0), 0),
      BH = (u) => u.reduce((t, c) => t + (isO(c) ? 0 : M[c].h), 0);
    const H = (u) => u.reduce((t, c) => t + M[c].h, 0),
      NH = (u) => u.reduce((t, c) => t + (pri(c) == 3 ? M[c].h : 0), 0),
      V = (u) => u.reduce((t, c) => t + val(c), 0);
    const fixed = new Set(units.filter((u) => u.some((c) => force[c] == 1)).flat());
    const free = units.filter((u) => !u.every((c) => fixed.has(c)));
    free.sort((a, b) => (REC ? NH(b) - NH(a) || BH(b) - BH(a) : H(b) - H(a)) || V(b) - V(a));
    const pick = new Set(),
      used = new Set();
    const obj = (h, nh, bh) => (REC ? nh * 1e8 + bh * 1e4 + h : h * 1e4 + bh);
    for (const c of fixed) {
      pick.add(c);
      slots(c).forEach((s) => used.add(s));
    }
    const fx = [...fixed];
    let h0 = H(fx),
      n0 = NH(fx),
      s0 = V(fx),
      b0 = BH(fx),
      o0 = OH(fx);
    const suf = [];
    for (let i = free.length, a = [0, 0, 0, 0]; i >= 0; i--) {
      suf[i] = a.slice();
      if (i) {
        const u = free[i - 1];
        a = [a[0] + H(u), a[1] + NH(u), a[2] + V(u), a[3] + BH(u)];
      }
    }
    let best = [...pick],
      bo = obj(h0, n0, b0),
      bs = s0,
      nodes = 0;
    const rec = (i, h, nh, bh, oh, s) => {
      if (++nodes > 2000000) return;
      const o = obj(h, nh, bh);
      if (o > bo || (o == bo && s > bs)) {
        bo = o;
        bs = s;
        best = [...pick];
      }
      if (i >= free.length) return;
      const ub = obj(Math.min(L, h + suf[i][0]), nh + suf[i][1], Math.min(L, bh + suf[i][3]));
      if (ub < bo || (ub == bo && s + suf[i][2] <= bs)) return;
      const add = free[i].filter((c) => !pick.has(c)),
        ss = add.flatMap(slots),
        dh = H(add),
        dO = OH(add);
      if (
        add.length &&
        h + dh <= L &&
        (!dO || oh < optRem) &&
        ss.every((x) => !used.has(x)) &&
        new Set(ss).size == ss.length
      ) {
        add.forEach((c) => pick.add(c));
        ss.forEach((x) => used.add(x));
        rec(i + 1, h + dh, nh + NH(add), bh + BH(add), oh + dO, s + V(add));
        add.forEach((c) => pick.delete(c));
        ss.forEach((x) => used.delete(x));
      }
      rec(i + 1, h, nh, bh, oh, s);
    };
    rec(0, h0, n0, b0, o0, s0);
    const occ = {};
    best.forEach((c) => slots(c).forEach((s) => (occ[s] = occ[s] || c)));
    const ch = best.reduce((t, c) => t + M[c].h, 0);
    for (const c of offered)
      if (!best.includes(c) && !why[c]) {
        const u = clo(c),
          b = u
            .flatMap(slots)
            .map((s) => occ[s])
            .find((x) => x && !u.includes(x));
        const ex =
          u.length > 1
            ? ' (junto com ' +
              u
                .filter((x) => x != c)
                .map((x) => M[x].n)
                .join(', ') +
              ')'
            : '';
        why[c] =
          isO(c) && OH(best) >= optRem
            ? 'Optativas suficientes para completar o mínimo'
            : b
              ? 'Choque de horário com ' + M[b].n + ex
              : ch + H(u.filter((x) => !best.includes(x))) > L
                ? `Passaria do limite de ${L}h` + ex
                : REC
                  ? 'Ficou de fora para priorizar o próximo período'
                  : 'Ficou de fora para manter mais horas na grade';
      }
    const tag = (c) => (pri(c) == 3 ? 'próximo período' : pri(c) == 1 ? 'atrasada' : '');
    return {
      pick: best,
      ch,
      why,
      none,
      out: offered.filter((c) => !best.includes(c)),
      NP,
      tag,
      optDone,
      optRem,
      optMin: P[PID].optativas_min,
    };
  }
  function drawPlan() {
    modes.querySelectorAll('button').forEach((b) => (b.className = b.dataset.m == mode ? 'pri' : ''));
    mnote.textContent =
      mode == 'rec'
        ? 'Segue a turma do seu curso: tudo o que der do período em que você deveria estar, depois completa as horas.'
        : 'O máximo de horas que dá pra encaixar, sem choque.';
    const r = bestPlan(),
      cell = {};
    r.pick.forEach((c) => OF[c].sl.forEach(([d, a]) => (cell[key(d, a)] = cell[key(d, a)] || []).push(c)));
    const rows = Object.keys(HR).filter((a) => DIAS.some((d) => cell[key(d, a)]) || a > 10);
    tab.innerHTML =
      `<tr><th></th>${DN.map((d) => `<th>${d}</th>`).join('')}</tr>` +
      rows
        .map(
          (a) =>
            `<tr><td class="h">${HR[a]}</td>${DIAS.map((d) => {
              const x = cell[key(d, a)];
              return x
                ? `<td class="${x.length > 1 ? 'x' : 'c'}">${x.map((c) => esc(M[c].n)).join(' / ')}</td>`
                : '<td></td>';
            }).join('')}</tr>`,
        )
        .join('');
    const END = {
      9: '16:05',
      10: '16:50',
      11: '18:30',
      12: '19:15',
      13: '20:00',
      14: '21:00',
      15: '21:45',
      16: '22:30',
    };
    agenda.innerHTML = DIAS.map((d, i) => {
      const bl = [];
      Object.keys(HR).forEach((a) => {
        const x = cell[key(d, a)];
        if (!x) return;
        const k = x.join();
        const l = bl[bl.length - 1];
        if (l && l.k == k && l.e == +a - 1) {
          l.e = +a;
        } else bl.push({ k, x, s: +a, e: +a });
      });
      return `<div class="day"><h4>${DN[i]}</h4>${bl.length ? bl.map((b) => `<div class="blk${b.x.length > 1 ? ' x' : ''}"><span class="hr">${HR[b.s]}–${END[b.e]}</span><span>${b.x.map((c) => esc(M[c].n)).join(' / ')}<small>${b.x.map((c) => esc(OF[c].tu + ' · ' + OF[c].pf)).join(' / ')}</small></span></div>`).join('') : '<p class="note">Livre</p>'}</div>`;
    }).join('');
    tabres.textContent = `Grade (${r.pick.length})`;
    const conf = Object.values(cell).filter((x) => x.length > 1).length;
    kpi.innerHTML = `<div><b>${r.NP}º</b>próximo período</div><div><b>${r.pick.length}</b>matérias</div><div><b>${r.optDone}h</b>de ${r.optMin}h de optativas${r.optRem ? '' : ' (completo)'}</div><div><b>${r.ch}h</b>de ${+lim.value}h</div><div><b style="color:${conf ? 'var(--warn)' : 'var(--ok)'}">${conf}</b>choques</div>`;
    const it = (c, w, btn) =>
      `<li><strong>${esc(M[c].n)}</strong><span class="tag">${M[c].p ? M[c].p + 'º' : 'optativa'}</span><span class="tag">${M[c].h}h</span>${OF[c] ? `<span class="tag">${esc(OF[c].tu)}</span>` : ''}${r.tag(c) ? `<span class="tag${r.tag(c) == 'próximo período' ? ' np' : ''}">${r.tag(c)}</span>` : ''}${W[c] >= 1 ? `<span class="tag">destrava ${Math.round(W[c])}</span>` : ''}${btn}${w ? `<span class="why${/Choque|limite/.test(w) ? ' w' : ''}">${esc(w)}</span>` : ''}</li>`;
    const b = (c, v, t) => `<button data-f="${esc(c)}" data-v="${v}">${t}</button>`;
    document.getElementById('in').innerHTML =
      r.pick
        .map((c) => it(c, (force[c] == 1 ? 'Incluída por você. ' : '') + (OF[c].ob || ''), b(c, -1, 'Tirar')))
        .join('') || '<li>Nada por enquanto.</li>';
    out.innerHTML =
      r.out.map((c) => it(c, r.why[c], force[c] == -1 ? b(c, 0, 'Voltar') : b(c, 1, 'Incluir'))).join('') ||
      '<li>Nenhuma.</li>';
    no.innerHTML = r.none.map((c) => it(c, '', ' ')).join('') || '<li>Nenhuma.</li>';
  }
  const all = () => {
    save();
    drawPlan();
  };
  const sync = () => {
    list.querySelectorAll('details.pg').forEach((dt) => {
      const p = dt.dataset.g,
        cs = D.filter((d) => String(d[2]) == p),
        nd = cs.filter((d) => done.has(d[0])).length,
        all_ = nd == cs.length;
      dt.querySelectorAll('input[data-c]').forEach((i) => (i.checked = done.has(i.dataset.c)));
      const ct = dt.querySelector('.cnt');
      ct.textContent = nd + '/' + cs.length;
      ct.className = 'cnt' + (all_ ? ' all' : '');
      dt.querySelector('.mk').textContent = (all_ ? 'Desmarcar' : 'Marcar') + ' todas';
    });
  };
  list.addEventListener('change', (e) => {
    const c = e.target.dataset.c;
    if (!c) return;
    e.target.checked ? done.add(c) : done.delete(c);
    sync();
    all();
  });
  list.addEventListener(
    'toggle',
    (e) => {
      const g = e.target.dataset && e.target.dataset.g;
      if (g != null) e.target.open ? OPEN.add(g) : OPEN.delete(g);
    },
    true,
  );
  list.addEventListener('click', (e) => {
    const p = e.target.dataset.p;
    if (p == null) return;
    e.preventDefault();
    const cs = D.filter((d) => String(d[2]) == p).map((d) => d[0]);
    const on = !cs.every((c) => done.has(c));
    cs.forEach((c) => (on ? done.add(c) : done.delete(c)));
    sync();
    all();
  });
  res.addEventListener('click', (e) => {
    const c = e.target.dataset.f;
    if (!c) return;
    const v = +e.target.dataset.v;
    if (v) force[c] = v;
    else delete force[c];
    all();
  });
  q.addEventListener('input', drawList);
  lim.addEventListener('input', all);
  opt.addEventListener('change', all);
  per.addEventListener('change', all);
  modes.addEventListener('click', (e) => {
    const m = e.target.dataset.m;
    if (m) {
      mode = m;
      all();
    }
  });
  clr.addEventListener('click', () => {
    done.clear();
    force = {};
    drawList();
    all();
  });
  ppc.addEventListener('change', () => {
    save();
    usePPC(ppc.value);
    imsg.textContent = '';
    per.value = '';
    drawList();
    all();
  });
  imp.addEventListener('click', () => {
    importar();
    drawList();
    all();
  });
  const view = (v) => {
    document.body.dataset.v = v;
    tabsel.className = v == 'sel' ? 'on' : '';
    tabhist.className = v == 'hist' ? 'on' : '';
    tabres.className = v == 'res' ? 'on' : '';
    scrollTo(0, 0);
    try {
      history.replaceState(
        null,
        '',
        v == 'res' ? '#grade' : v == 'hist' ? '#historico' : location.pathname + location.search,
      );
    } catch (e) {}
  };
  tabsel.addEventListener('click', () => view('sel'));
  tabhist.addEventListener('click', () => view('hist'));
  hbtn.addEventListener('click', () => {
    document.body.dataset.h = document.body.dataset.h ? '' : '1';
    hbtn.className = document.body.dataset.h ? 'pri' : '';
  });
  tabres.addEventListener('click', () => view('res'));
  view(location.hash == '#grade' ? 'res' : location.hash == '#historico' ? 'hist' : 'sel');
  drawList();
  drawPlan();
  const OKS = new Set(['APR', 'APRN', 'CUMP', 'TRANS', 'DISP', 'INCORP', 'APROVADO', 'AP']),
    CUR = new Set(['MATR', 'MAT', 'CURS']);
  function parseHist(lines) {
    let cur = null;
    const rows = [];
    lines.forEach((l) => {
      const m = l.match(/Curr[íi]culo:\s*([A-Z]+)\d*?(20\d\d)/);
      if (m && !cur) cur = { pre: m[1], ano: +m[2] };
      if (!/^\d{4}\.\d\b/.test(l)) return;
      const c = l.match(/\b([A-Z]{3})\s?(\d{4})\b/),
        t = l.trim().split(/\s+/).pop();
      if (c) rows.push({ sem: l.slice(0, 6), code: c[1] + c[2], st: t });
    });
    return { cur, rows };
  }
  const guessPPC = (cur) => {
    if (!cur) return null;
    const ids = Object.keys(P).filter((k) => k.startsWith(cur.pre.startsWith('CP') ? 'eco' : 'eca'));
    const y = ids
      .map((k) => +k.slice(3))
      .filter((v) => v <= cur.ano)
      .sort((a, b) => b - a)[0];
    return y ? ids.find((k) => +k.slice(3) == y) : null;
  };
  let PDFJS = null;
  const ld = (src) =>
    new Promise((ok, no) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = ok;
      s.onerror = () => no(new Error('Não consegui carregar o leitor de PDF'));
      document.head.appendChild(s);
    });
  async function pdfLines(buf) {
    if (!PDFJS) {
      const b = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
      await ld(b + 'pdf.min.js');
      await ld(b + 'pdf.worker.min.js');
      PDFJS = window.pdfjsLib;
    }
    const doc = await PDFJS.getDocument({ data: buf, isEvalSupported: false }).promise,
      lines = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const tc = await (await doc.getPage(i)).getTextContent(),
        rows = {};
      tc.items.forEach((it) => {
        const y = Math.round(it.transform[5] / 2) * 2;
        (rows[y] = rows[y] || []).push(it);
      });
      Object.keys(rows)
        .sort((a, b) => b - a)
        .forEach((y) =>
          lines.push(
            rows[y]
              .sort((a, b) => a.transform[4] - b.transform[4])
              .map((t) => t.str)
              .join(' ')
              .replace(/\s+/g, ' ')
              .trim(),
          ),
        );
    }
    return lines;
  }
  let HIST = null;
  const nameOf = (c) => {
    for (const p of Object.values(P)) {
      const d = p.d.find((x) => x[0] == c);
      if (d) return d[1];
    }
    return '';
  };
  function showHist() {
    if (!HIST) {
      hres.innerHTML = '';
      happly.hidden = true;
      return;
    }
    const cm = hcur.checked,
      last = {};
    HIST.rows.forEach((r) => {
      const o = last[r.code];
      if (!o || !OKS.has(o.st)) last[r.code] = r;
    });
    const rows = Object.values(last).map((r) => {
      const ok = OKS.has(r.st) || (cm && CUR.has(r.st));
      const tgt = M[r.code] ? [r.code] : D.filter((d) => fd(d[0]) == fd(r.code)).map((d) => d[0]);
      return { ...r, ok, tgt };
    });
    HIST.apply = [...new Set(rows.filter((r) => r.ok).flatMap((r) => r.tgt))];
    const nOk = rows.filter((r) => r.ok).length,
      nMiss = rows.filter((r) => r.ok && !r.tgt.length).length;
    const lab = (st) =>
      OKS.has(st) ? 'aprovada' : CUR.has(st) ? 'cursando' : /^REP/.test(st) ? 'reprovada' : st.toLowerCase();
    hres.innerHTML = `<p class="hsum"><b>${rows.length}</b> matérias lidas · <b>${HIST.apply.length}</b> para marcar no ${esc(P[PID].nome)}${nMiss ? ` · <b>${nMiss}</b> sem equivalente neste PPC` : ''}</p>
 <div class="scroll"><table class="stack"><thead><tr><th>Semestre</th><th>Código</th><th>Matéria</th><th>Situação</th><th>Marca no seu PPC</th></tr></thead><tbody>${rows.map((r) => `<tr class="${r.ok ? (r.tgt.length ? 'hok' : 'hmiss') : 'hno'}"><td>${esc(r.sem)}</td><td>${esc(r.code)}</td><td>${esc(nameOf(r.code))}</td><td>${esc(lab(r.st))} (${esc(r.st)})</td><td>${r.ok ? (r.tgt.length ? esc(r.tgt.join(', ')) : 'sem equivalente') : 'não marca'}</td></tr>`).join('')}</tbody></table></div>`;
    happly.hidden = !HIST.apply.length;
    happly.textContent = `Marcar ${HIST.apply.length} matérias`;
  }
  hfile.addEventListener('change', async () => {
    const f = hfile.files[0];
    if (!f) return;
    hmsg.textContent = 'Lendo o histórico…';
    try {
      const L = await pdfLines(new Uint8Array(await f.arrayBuffer()));
      HIST = parseHist(L);
      if (!HIST.rows.length) {
        hmsg.textContent = 'Não encontrei matérias nesse PDF. Ele é o histórico do SIGAA?';
        HIST = null;
        showHist();
        return;
      }
      const g = guessPPC(HIST.cur);
      if (g && g != PID) {
        save();
        usePPC(g);
        per.value = '';
        drawList();
        drawPlan();
      }
      hmsg.textContent = g
        ? `Currículo identificado: ${P[g].nome}.`
        : 'Não identifiquei o currículo; usando o PPC escolhido.';
      showHist();
    } catch (e) {
      hmsg.textContent = 'Não consegui ler esse PDF' + (e && e.message ? ': ' + e.message : '.');
      HIST = null;
      showHist();
    }
  });
  hcur.addEventListener('change', showHist);
  happly.addEventListener('click', () => {
    if (!HIST) return;
    HIST.apply.forEach((c) => done.add(c));
    drawList();
    all();
    hmsg.textContent = `${HIST.apply.length} matérias marcadas. Confira na aba Matérias.`;
  });
  let JSPDF = null;
  const loadPDF = () =>
    JSPDF
      ? Promise.resolve(JSPDF)
      : new Promise((ok, no) => {
          const s = document.createElement('script');
          s.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
          s.onload = () => ok((JSPDF = window.jspdf.jsPDF));
          s.onerror = () => no(new Error('Não consegui carregar o gerador de PDF'));
          document.head.appendChild(s);
        });
  const logoPNG = () =>
    new Promise((ok) => {
      const im = document.querySelector('header img'),
        c = document.createElement('canvas');
      const f = () => {
        c.width = im.naturalWidth;
        c.height = im.naturalHeight;
        c.getContext('2d').drawImage(im, 0, 0);
        ok(c.toDataURL('image/png'));
      };
      im.complete ? f() : (im.onload = f);
    });
  async function makePDF() {
    const J = await loadPDF(),
      r = bestPlan(),
      doc = new J({ orientation: 'landscape', unit: 'mm', format: 'a4' }),
      W = 297;
    const PUR = [76, 29, 149],
      DEEP = [43, 10, 45],
      LIME = [143, 209, 79],
      INK = [23, 10, 24],
      MUT = [106, 90, 109],
      CELL = [122, 37, 132];
    doc.setFillColor(...DEEP);
    doc.rect(0, 0, W, 34, 'F');
    doc.setFillColor(...PUR);
    doc.rect(W - 60, 0, 60, 34, 'F');
    try {
      doc.addImage(await logoPNG(), 'PNG', W - 44, 2, 30, 32);
    } catch (e) {}
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text('AAIFEC BIÔNICOS', 12, 10);
    doc.setFontSize(22);
    doc.text('Minha grade ' + SEM.semestre, 12, 21);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(
      `${P[PID].nome}  ·  modo ${mode == 'rec' ? 'Recomendável' : 'Possível'}  ·  gerado em ${new Date().toLocaleDateString('pt-BR')}`,
      12,
      29,
    );
    // kpis
    const ks = [
      [r.pick.length, 'matérias'],
      [r.ch + 'h', 'na semana'],
      [r.NP + 'º', 'período da turma'],
      [r.optDone + 'h/' + r.optMin + 'h', 'optativas feitas'],
    ];
    ks.forEach(([v, l], i) => {
      const x = 12 + i * 46;
      doc.setTextColor(...CELL);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(16);
      doc.text(String(v), x, 45);
      doc.setTextColor(...MUT);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.text(l, x, 50);
    });
    // grid
    const cell = {};
    r.pick.forEach((c) => OF[c].sl.forEach(([d, a]) => (cell[d + a] = cell[d + a] || []).push(c)));
    const rows = Object.keys(HR).filter((a) => DIAS.some((d) => cell[d + a]) || a > 10);
    const gx = 12,
      gy = 56,
      cw0 = 18,
      cw = (W - 24 - cw0) / 5,
      rh = Math.min(11, (120 - 8) / rows.length);
    doc.setFillColor(...INK);
    doc.rect(gx, gy, W - 24, 7, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    DN.forEach((d, i) => doc.text(d, gx + cw0 + i * cw + cw / 2, gy + 5, { align: 'center' }));
    rows.forEach((a, ri) => {
      const y = gy + 7 + ri * rh;
      doc.setDrawColor(220, 210, 230);
      doc.setTextColor(...MUT);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.rect(gx, y, cw0, rh);
      doc.text(HR[a], gx + 2, y + rh / 2 + 1.5);
      DIAS.forEach((d, i) => {
        const x = gx + cw0 + i * cw,
          v = cell[d + a];
        if (v) {
          doc.setFillColor(...(v.length > 1 ? [179, 38, 30] : CELL));
          doc.rect(x, y, cw, rh, 'FD');
          doc.setTextColor(255, 255, 255);
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(7.5);
          const t = doc.splitTextToSize(v.map((c) => M[c].n).join(' / '), cw - 3).slice(0, 2);
          doc.text(t, x + cw / 2, y + rh / 2 + (t.length > 1 ? -0.6 : 1.3), { align: 'center' });
        } else doc.rect(x, y, cw, rh);
      });
    });
    // list
    let y = gy + 7 + rows.length * rh + 8;
    const lst = () => {
      doc.addPage();
      y = 16;
    };
    doc.setTextColor(...INK);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    if (y > 185) lst();
    doc.text('Matérias da grade', 12, y);
    y += 6;
    doc.setFontSize(8);
    doc.setTextColor(...MUT);
    ['Matéria', 'Código', 'Período', 'CH', 'Turma', 'Professor'].forEach((h, i) =>
      doc.text(h, [12, 112, 140, 160, 175, 200][i], y),
    );
    y += 2;
    r.pick.forEach((c, i) => {
      if (y > 195) lst();
      y += 5;
      if (i % 2 == 0) {
        doc.setFillColor(246, 241, 247);
        doc.rect(10, y - 3.6, W - 20, 5, 'F');
      }
      doc.setTextColor(...INK);
      doc.setFont('helvetica', 'normal');
      [M[c].n, c, M[c].p ? M[c].p + 'º' : 'optativa', M[c].h + 'h', OF[c].tu, OF[c].pf].forEach((v, j) =>
        doc.text(String(v).slice(0, j ? 28 : 60), [12, 112, 140, 160, 175, 200][j], y),
      );
    });
    doc.setFillColor(...LIME);
    doc.rect(0, 205, W, 5, 'F');
    doc.setTextColor(...INK);
    doc.setFontSize(7);
    doc.text(
      'Sugestão automática: confirme turmas e equivalências com a coordenação no período de matrícula.',
      12,
      208.5,
    );
    return doc.output('blob');
  }
  let DL = null;
  try {
    window.claude &&
      claude
        .use('downloads')
        .then((d) => (DL = d))
        .catch(() => {});
  } catch (e) {}
  pdfb.addEventListener('click', async () => {
    pmsg.textContent = 'Gerando o PDF…';
    try {
      const blob = await makePDF(),
        fn = 'minha-grade-' + SEM.semestre.replace('/', '-') + '.pdf';
      if (DL) {
        await DL.save({ filename: fn, data: blob });
        pmsg.textContent = 'PDF salvo.';
      } else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = fn;
        document.body.appendChild(a);
        a.click();
        a.remove();
        pmsg.textContent = 'PDF gerado.';
      }
    } catch (e) {
      pmsg.textContent =
        e && e.code == 'declined'
          ? 'Download cancelado.'
          : 'Não deu para gerar o PDF aqui' + (e && e.message ? ': ' + e.message : '.');
    }
  });
}
