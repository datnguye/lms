/** Every mockup view to screenshot and every journey to walk: [name, scenario, route, clicks or steps]. */
export const VIEWS = [
  ['catalog', 'catalog', '', []],
  ['module', 'module', '', []],
  ['module-empty', 'module-empty', '', []],
  ['module-after-change', 'module-after-change', '', []],
  ['clear-history', 'module', '', ['#clear-history']],
  ['exam', 'exam', '', []],
  ['exam-image', 'exam-image', '', []],
  ['image-zoom', 'exam-image', '', ['[data-zoom]']],
  ['exam-time-low', 'exam-time-low', '', []],
  ['exam-confirm', 'exam-confirm', '', []],
  ['result-pass', 'result-pass', '', []],
  ['result-fail-score', 'result-fail-score', '', []],
  ['result-fail-critical', 'result-fail-critical', '', []],
  ['review', 'review', '', []],
  ['review-only-wrong', 'review', '', ['#only-wrong']],
  ['study', 'study', '', []],
  ['study-critical', 'study-critical', '', ['#reveal-all']],
];

export const JOURNEYS = [
  ['take-exam', 'catalog', '', [
    ['enter module', 'a.btn.primary'],
    ['start', '#start-exam'],
    ['answer by click', 'input[data-answer="1"]'],
    ['next', '#next'],
    ['flag', '#flag'],
    ['jump', '[data-goto="29"]'],
    ['submit', '#submit'],
    ['keep going', '#dlg-cancel'],
    ['submit again', '#submit'],
    ['confirm', '#dlg-submit'],
    ['see verdict', '#h-verdict', 'see'],
    ['review', 'a.btn[href$="/review"]'],
    ['only wrong', '#only-wrong'],
    ['next wrong', '#rv-next'],
  ]],
  ['study', 'module', '', [
    ['open critical', 'a[href$="/study/critical"]'],
    ['reveal', '[data-reveal]'],
    ['see answer', '.option.right', 'see'],
  ]],
];
