// Lint rules that keep the code readable by agents and the simulation exact. Sizes: decision 0015.
// Import boundaries between folders are checked by tools/boundaries.mjs (clearer messages than a plugin).
import tseslint from 'typescript-eslint';

// Everything the simulation imports must give the same result on every engine (AGENTS.md rule 6).
const SIM_FILES = ['src/core/**/*.ts', 'src/content/**/*.ts', 'src/tuning/**/*.ts', 'src/sim/**/*.ts', 'src/rooms/**/*.ts'];
const INEXACT_MATH = ['random', 'sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'atan2', 'sinh', 'cosh', 'tanh', 'asinh',
  'acosh', 'atanh', 'exp', 'expm1', 'log', 'log1p', 'log2', 'log10', 'pow', 'hypot', 'cbrt'];
const IMPURE_GLOBALS = ['Date', 'performance', 'window', 'document', 'localStorage', 'sessionStorage', 'setTimeout',
  'setInterval', 'requestAnimationFrame', 'crypto', 'navigator', 'fetch', 'Audio', 'AudioContext', 'location', 'console'];

export default tseslint.config(
  {ignores: ['dist/**', 'node_modules/**', '.agent/**', 'public/**', 'test-results/**', 'tools/hub/**']},
  ...tseslint.configs.recommended,
  {
    files: ['**/*.ts'],
    rules: {
      '@typescript-eslint/no-unused-vars': 'off', // tsc reports these
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
      'no-import-assign': 'error',
      'no-param-reassign': 'off',
      'max-lines': ['error', {max: 800, skipBlankLines: true, skipComments: true}],
      'max-lines-per-function': ['error', {max: 120, skipBlankLines: true, skipComments: true, IIFEs: true}],
      'max-len': ['error', {code: 120, ignoreUrls: true, ignoreRegExpLiterals: true}],
      'no-restricted-syntax': ['error',
        {selector: 'CallExpression[callee.property.name="insertAdjacentHTML"]', message: 'Build elements; never insert text as markup.'},
        {selector: 'AssignmentExpression[left.property.name="innerHTML"]', message: 'Build elements; never insert text as markup.'},
        {selector: 'AssignmentExpression[left.property.name="outerHTML"]', message: 'Build elements; never insert text as markup.'},
      ],
    },
  },
  {
    files: SIM_FILES,
    ignores: ['src/rooms/**/*-view.ts', 'src/rooms/room-views.ts', 'src/**/*.test.ts'],
    rules: {
      'no-restricted-properties': ['error', ...INEXACT_MATH.map(property => ({object: 'Math', property,
        message: 'The simulation is exact: use core exact math and seeded random streams.'}))],
      'no-restricted-globals': ['error', ...IMPURE_GLOBALS.map(name => ({name,
        message: 'The simulation never touches clocks, the page, sound, storage or the console.'}))],
      'no-restricted-syntax': ['error',
        {selector: 'BinaryExpression[operator="**"]', message: '`**` differs between engines: use core pow.'},
        {selector: 'AssignmentExpression[operator="**="]', message: '`**` differs between engines: use core pow.'},
        {selector: 'NewExpression[callee.name="Map"]', message: 'The World holds plain data: no Map in simulation code.'},
        {selector: 'NewExpression[callee.name="Set"]', message: 'The World holds plain data: no Set in simulation code.'},
      ],
    },
  },
  {
    // Plain values only: sprite rows, tables and text. No functions, so they carry no logic.
    files: ['src/**/*.data.ts'],
    rules: {
      'max-lines': ['error', {max: 3000, skipBlankLines: true, skipComments: true}],
      'max-len': ['error', {code: 160}],
      'no-restricted-syntax': ['error',
        {selector: 'FunctionDeclaration', message: 'Data files hold plain values only.'},
        {selector: 'ArrowFunctionExpression', message: 'Data files hold plain values only.'},
        {selector: 'FunctionExpression', message: 'Data files hold plain values only.'},
      ],
    },
  },
  {
    files: ['src/**/*.test.ts', 'tests/**/*.ts'],
    rules: {'max-lines-per-function': 'off', 'max-lines': ['error', {max: 1200}]},
  },
);
