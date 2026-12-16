'use strict';

(() => {
  const data = window.RADAR;
  if (!data || !Array.isArray(data.rows) || data.rows.length === 0) return;

  const byId = (id) => document.getElementById(id);
  const integer = new Intl.NumberFormat('en-US');
  const exactUsd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  const preciseUsd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
  const smallNumber = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
  const compact = (value) => {
    const [unit, size] = [['B', 1e9], ['M', 1e6], ['K', 1e3]].find(([, size]) => value >= size) || ['', 1];
    return `$${(value / size).toFixed(unit ? 1 : 0).replace(/\.0$/, '')}${unit}`;
  };
  const escape = (value) => String(value).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[c]);
  const dollars = (value) => `<span title="${exactUsd.format(value)}">${compact(value)}</span>`;
  const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
  const categoryOf = (row) => row.category ?? 'Unclassified';
  const distinct = (values) => [...new Set(values)].sort(compare);
  const track = (percent) => `<span class="track" aria-hidden="true"><span style="--fill:${Math.max(0, Math.min(100, percent))}%"></span></span>`;
  const maxValue = data.rows[0].implied_value_usd;
  const bySlug = new Map(data.rows.map((row) => [row.slug, row]));

  function statsItem(label, value, context) {
    return `<div class="stat"><dt>${escape(label)}</dt><dd>${value}</dd><small>${escape(context)}</small></div>`;
  }

  function renderSummary() {
    const middles = [(data.rows.length - 1) / 2, data.rows.length / 2].map((index) => data.rows[Math.floor(index)].implied_value_usd);
    const median = (middles[0] + middles[1]) / 2;
    const total = data.rows.reduce((sum, row) => sum + row.implied_value_usd, 0);
    byId('stats').innerHTML = [
      statsItem('Protocols scanned', integer.format(data.protocols_scanned), 'Sealed DefiLlama universe'),
      statsItem('Watchlist coverage', `${data.watchlist_coverage} / ${data.watchlist_size}`, `Official ${compact(data.floor_usd)} TVL floor`),
      statsItem('Board rows', integer.format(data.board_size), `${integer.format(data.early_size)} below the watchlist floor`),
      statsItem('Total implied FDV', dollars(total), 'Sum across ranked protocols'),
      statsItem('Median implied FDV', dollars(median), 'Across ranked protocols'),
    ].join('');
    document.querySelector('.summary').hidden = false;
  }

  function renderSectors() {
    const totals = new Map();
    for (const row of data.rows) {
      const category = categoryOf(row);
      totals.set(category, (totals.get(category) ?? 0) + row.implied_value_usd);
    }
    const top = [...totals].sort(([a, av], [b, bv]) => bv - av || compare(a, b)).slice(0, 4);
    byId('sectors').innerHTML = top.map(([category, value]) => `
      <button class="sector-row" data-category="${escape(category)}" type="button" aria-label="${escape(category)} · ${exactUsd.format(value)}. Filter the board">
        <span>${escape(category)}</span>${track(100 * value / top[0][1])}<span class="sector-value">${compact(value)}</span>
      </button>`).join('');
    document.querySelector('.sector-panel').hidden = false;
  }

  function renderMethodology() {
    for (const id of ['snapshot-date', 'method-date']) {
      byId(id).dateTime = data.as_of;
      byId(id).textContent = data.as_of;
    }
    byId('source').textContent = data.source;
    byId('exclusions').innerHTML = [
      ['Already token-bearing', data.exclusions.token_recorded],
      ['Product or exchange', data.exclusions.product_or_exchange],
      ['Version suffix', data.exclusions.version_suffix],
      ['Outside official list', data.exclusions.outside_official_watchlist],
    ].map(([label, count]) => `<div><dt>${label}</dt><dd>${integer.format(count)} records</dd></div>`).join('');
  }

  const search = byId('search');
  const category = byId('category');
  const chain = byId('chain');
  const sort = byId('sort');
  const range = byId('min-tvl');
  const watchOnly = byId('watch-only');
  const rows = byId('rows');
  const detail = byId('detail');
  const pageSize = 15;
  let page = 1;

  function fillOptions(select, label, values) {
    select.replaceChildren(new Option(label, ''), ...values.map((value) => new Option(value, value)));
  }
  fillOptions(category, 'All categories', distinct(data.rows.map(categoryOf)));
  fillOptions(chain, 'All chains', distinct(data.rows.flatMap((row) => row.chains)));

  const biggestTvl = data.rows.reduce((max, row) => Math.max(max, row.tvl_usd), 0);
  const thresholds = [0, 5, 10, 20, 35, 50, 75, 100, 150, 250, 500, 1000, 2000, 3000, 5000, 10000]
    .map((value) => value * 1e6).filter((value) => value <= biggestTvl);
  range.max = String(thresholds.length - 1);

  const CATEGORY_COLORS = {
    Lending: 'cool', CDP: 'cool', Derivatives: 'violet', Dexs: 'violet',
    'Risk Curators': 'green', 'Onchain Capital Allocator': 'green', Yield: 'green',
    'Yield Aggregator': 'green', RWA: 'gold', 'Basis Trading': 'gold', Insurance: 'gold',
  };

  function chip(row) {
    const label = categoryOf(row);
    const color = Object.hasOwn(CATEGORY_COLORS, label) ? CATEGORY_COLORS[label] : '';
    return `<span class="category-chip ${color}">${escape(label)}</span>`;
  }

  function chainTags(names, max = names.length) {
    if (!names.length) return '<span class="chain-list">Unreported</span>';
    const more = names.length - max;
    const tags = names.slice(0, max).map((name) => `<span class="chain-tag">${escape(name)}</span>`).join('');
    return `<span class="chain-list" title="${escape(names.join(', '))}">${tags}
      ${more > 0 ? `<span class="more-chains" aria-label="${more} more chains">+${more}</span>` : ''}</span>`;
  }

  function change(row) {
    const value = row.change_7d;
    if (value === null) return '<span class="delta" title="7-day TVL change unreported">—</span>';
    const tone = value >= 0 ? 'up' : 'down';
    return `<span class="delta ${tone}" title="7-day TVL change">${value > 0 ? '+' : ''}${smallNumber.format(value)}%</span>`;
  }

  function boardRow(row) {
    const confidence = row.confidence_score;
    const confidenceTone = confidence >= 75 ? 'high' : confidence >= 50 ? 'medium' : 'low';
    const farmTone = row.farm_plan.mode === 'research' ? 'research' : row.farm_score >= 50 ? 'high' : '';
    const farmDescription = farmTone === 'research' ? 'Research only · 0 out of 100' : `${row.farm_score} out of 100`;
    return `
      <tr data-slug="${escape(row.slug)}">
        <td><span class="rank-badge ${row.rank <= 3 ? 'top' : ''}">${String(row.rank).padStart(2, '0')}</span></td>
        <th scope="row">
          <button class="row-open" type="button" aria-haspopup="dialog" aria-label="Open ${escape(row.name)} details">
            ${row.watchlist ? '<span class="watch-dot" title="On watchlist"></span>' : ''}${escape(row.name)}
          </button>
          <span class="row-meta">${row.watchlist ? 'Watchlist' : 'Below floor'}</span>
        </th>
        <td>${chip(row)}</td>
        <td>${chainTags(row.chains, 2)}</td>
        <td class="numeric"><strong>${dollars(row.tvl_usd)}</strong>${change(row)}</td>
        <td class="numeric value-cell"><strong>${dollars(row.implied_value_usd)}</strong>${track(100 * Math.sqrt(row.implied_value_usd / maxValue))}</td>
        <td class="numeric"><span class="meter ${confidenceTone}" aria-label="${confidence} out of 100">${track(confidence)}${confidence}</span></td>
        <td class="numeric"><span class="farm-tag ${farmTone}" title="${farmDescription}" aria-label="${farmDescription}">${row.farm_score}</span></td>
      </tr>`;
  }

  function renderBoard() {
    const term = search.value.trim().toLowerCase();
    const minTvl = thresholds[Number(range.value)];
    const tvlText = minTvl ? compact(minTvl) : 'Any';
    byId('tvl-label').textContent = tvlText;
    range.setAttribute('aria-valuetext', minTvl ? exactUsd.format(minTvl) : 'Any TVL');
    watchOnly.textContent = `Watchlist only · ${data.watchlist_size}`;
    const order = sort.value;
    const onlyWatch = watchOnly.getAttribute('aria-pressed') === 'true';
    const matched = data.rows.filter((row) =>
      (!onlyWatch || row.watchlist) &&
      (!category.value || categoryOf(row) === category.value) &&
      (!chain.value || row.chains.includes(chain.value)) &&
      row.tvl_usd >= minTvl &&
      (!term || row.name.toLowerCase().includes(term) || row.slug.includes(term))
    ).sort((a, b) => b[order] - a[order] || a.rank - b.rank);
    const pages = Math.max(1, Math.ceil(matched.length / pageSize));
    page = Math.min(page, pages);
    const offset = (page - 1) * pageSize;
    rows.innerHTML = matched.slice(offset, offset + pageSize).map(boardRow).join('') ||
      '<tr><td class="empty" colspan="8">No protocols match these filters. Adjust the filters or reset the board.</td></tr>';
    byId('results').textContent = matched.length
      ? `Showing ${offset + 1}–${Math.min(offset + pageSize, matched.length)} of ${matched.length} protocols`
      : '0 protocols match';
    byId('page-label').textContent = `Page ${page} of ${pages}`;
    byId('prev-page').disabled = page <= 1;
    byId('next-page').disabled = page >= pages;
    byId('pagination').hidden = pages <= 1;
    document.querySelectorAll('[data-sort]').forEach((th) => {
      if (th.dataset.sort === order) th.setAttribute('aria-sort', 'descending');
      else th.removeAttribute('aria-sort');
    });
  }

  function resetPage() {
    page = 1;
    renderBoard();
  }

  function resetFilters() {
    byId('filters').reset();
    category.value = '';
    chain.value = '';
    watchOnly.setAttribute('aria-pressed', 'false');
  }

  function budgetBand(values) {
    return values[0] === values[1] ? exactUsd.format(values[0]) : `${exactUsd.format(values[0])}–${exactUsd.format(values[1])}`;
  }

  function detailModel(row) {
    const model = row.model;
    const score = row.confidence_components;
    const factors = [
      ['Category multiple', `${model.base_multiple}×`], ['Base value', compact(model.base_value_usd)],
      ['Momentum', `${model.growth_multiplier}×`], ['Maturity', `${model.maturity_multiplier}×`],
      ['Chain breadth', `${model.chain_multiplier}×`], ['Small TVL', `${model.small_multiplier}×`],
      ['Mega TVL', `${model.mega_multiplier}×`], ['Assumed allocation', `${row.airdrop_allocation_pct}%`],
    ];
    return `<article class="detail-card">
      <h3>Valuation rationale</h3>
      <ul class="rationale">${row.rationale.map((line) => `<li>${escape(line)}</li>`).join('')}</ul>
      <h3>Model breakdown</h3>
      <dl class="factors">${factors.map(([key, value]) => `<div><dt>${key}</dt><dd>${value}</dd></div>`).join('')}</dl>
      <p class="mini-note"><strong>Confidence inputs</strong> · ${score.completeness}/35 completeness · ${smallNumber.format(score.size)}/30 TVL · ${smallNumber.format(score.history)}/20 age · ${smallNumber.format(score.breadth)}/15 breadth</p>
      <p class="mini-note"><strong>Farm score inputs</strong> · ${Math.round(row.farm_score_components.opportunity * 100)}% opportunity · ${Math.round(row.farm_score_components.affordability * 100)}% affordability</p>
    </article>`;
  }

  function detailFarm(plan) {
    const research = plan.mode === 'research';
    return `<article class="detail-card">
      <div class="plan-head"><h3>${data.model.farm_days}-day farm plan</h3><span class="mode ${research ? 'research' : ''}">${research ? 'RESEARCH ONLY' : 'CONDITIONAL'}</span></div>
      <div class="budget">
        <span>${escape(plan.chain ?? 'Deployment unverified')}</span>
        <span>${budgetBand(plan.capital_usd)} capital</span>
        <span>${budgetBand(plan.fee_usd)} fees</span>
        <span>${plan.minutes_per_week} min/week</span>
      </div>
      <p class="mini-note">Modeled cost incl. carry ${preciseUsd.format(plan.estimated_cost_usd)} · Activity requires verified terms and access.</p>
      <ol class="steps">${plan.steps.map((step) => `<li><div>
        <div class="step-title"><strong>${escape(step.title)}</strong><small>${escape(step.cost)} · ${step.minutes} min${step.title === 'Review weekly' ? '/week' : ''}</small></div>
        <p>${escape(step.text)}</p></div></li>`).join('')}</ol>
      <div class="risk-box"><h4>Risks and checks</h4>${plan.risks.map((risk) => `<p>${escape(risk)}</p>`).join('')}</div>
    </article>`;
  }

  function openDetail(row) {
    byId('detail-context').textContent = `GLOBAL RANK ${String(row.rank).padStart(2, '0')} · ${row.watchlist ? 'WATCHLIST' : 'BELOW FLOOR'}`;
    byId('detail-body').innerHTML = `
      <div class="detail-title-row"><h2 id="detail-title">${escape(row.name)}</h2>${chip(row)}</div>
      <div class="detail-facts">${chainTags(row.chains)}
        <span>TVL ${dollars(row.tvl_usd)}</span>
        <span>Tracking since ${escape(row.listed_at ?? 'unreported')}</span>
      </div>
      <dl class="detail-stats">
        ${statsItem('Implied FDV', dollars(row.implied_value_usd), 'USD at full dilution')}
        ${statsItem('Airdrop pool scenario', dollars(row.implied_airdrop_pool_usd), `${row.airdrop_allocation_pct}% assumed community share`)}
        ${statsItem('Confidence', `${row.confidence_score} / 100`, 'Depth of snapshot evidence')}
        ${statsItem('Farm score', `${row.farm_score} / 100`, row.farm_plan.mode === 'research' ? 'Research only' : 'Conditional, cost-adjusted')}
      </dl>
      <div class="detail-grid">${detailModel(row)}${detailFarm(row.farm_plan)}</div>`;
    detail.showModal();
    detail.scrollTop = 0;
  }

  byId('filters').addEventListener('submit', (event) => event.preventDefault());
  for (const control of [search, range]) control.addEventListener('input', resetPage);
  for (const control of [category, chain, sort]) control.addEventListener('change', resetPage);
  watchOnly.addEventListener('click', () => {
    watchOnly.setAttribute('aria-pressed', String(watchOnly.getAttribute('aria-pressed') !== 'true'));
    resetPage();
  });
  byId('reset-filters').addEventListener('click', () => {
    resetFilters();
    resetPage();
  });
  byId('sectors').addEventListener('click', (event) => {
    const button = event.target.closest('[data-category]');
    if (!button) return;
    resetFilters();
    category.value = button.dataset.category;
    resetPage();
    byId('board-title').focus({ preventScroll: true });
    byId('board').scrollIntoView();
  });
  byId('prev-page').addEventListener('click', () => { page--; renderBoard(); });
  byId('next-page').addEventListener('click', () => { page++; renderBoard(); });
  rows.addEventListener('click', (event) => {
    const row = event.target.closest('tr[data-slug]');
    if (!row) return;
    row.querySelector('.row-open').focus({ preventScroll: true });
    openDetail(bySlug.get(row.dataset.slug));
  });
  detail.addEventListener('click', (event) => {
    if (event.target !== detail) return;
    const rect = detail.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) detail.close();
  });

  renderSummary();
  renderSectors();
  renderMethodology();
  renderBoard();
  watchOnly.hidden = false;
  document.querySelector('.board-panel').hidden = false;
  byId('data-status').hidden = true;
})();
