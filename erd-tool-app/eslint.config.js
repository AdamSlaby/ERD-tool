// @ts-check
const eslint = require('@eslint/js');
const { defineConfig } = require('eslint/config');
const tseslint = require('typescript-eslint');
const angular = require('angular-eslint');
const stylistic = require('@stylistic/eslint-plugin');
const unusedImports = require('eslint-plugin-unused-imports');

module.exports = defineConfig([
    {
        files: ['**/*.ts'],
        extends: [
            eslint.configs.recommended,
            tseslint.configs.recommended,
            tseslint.configs.stylistic,
            angular.configs.tsRecommended,
        ],
        processor: angular.processInlineTemplates,
        // Typed linting: the no-unsafe-* rules below need the TypeScript program.
        languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: __dirname } },
        plugins: { '@stylistic': stylistic, 'unused-imports': unusedImports },
        rules: {
            curly: ['error', 'all'],
            // Names say what they hold. Allowed short names: loop indexes, coordinates and
            // offsets, and _ for a value that is deliberately ignored.
            'id-length': [
                'error',
                { min: 3, properties: 'never', exceptions: ['i', 'j', 'x', 'y', 'dx', 'dy', '_'] },
            ],
            // Unused imports are errors that eslint --fix removes; the plugin's no-unused-vars
            // replaces @typescript-eslint/no-unused-vars.
            '@typescript-eslint/no-unused-vars': 'off',
            'unused-imports/no-unused-imports': 'error',
            'unused-imports/no-unused-vars': [
                'error',
                {
                    // Every unused parameter is reported, not only those after the last used one.
                    // A leading underscore marks one that is unused on purpose.
                    args: 'all',
                    argsIgnorePattern: '^_',
                    varsIgnorePattern: '^_',
                    caughtErrorsIgnorePattern: '^_',
                    destructuredArrayIgnorePattern: '^_',
                },
            ],
            'max-depth': ['error', 3],
            'max-lines': ['error', { max: 500, skipBlankLines: true, skipComments: true }],
            '@typescript-eslint/max-params': ['error', { max: 3 }],
            '@typescript-eslint/explicit-member-accessibility': [
                'error',
                { accessibility: 'explicit' },
            ],
            '@typescript-eslint/member-ordering': [
                'error',
                {
                    default: [
                        'static-field',
                        'instance-field',
                        'constructor',
                        'public-method',
                        'protected-method',
                        'private-method',
                    ],
                },
            ],
            '@angular-eslint/prefer-inject': 'error',
            '@stylistic/padding-line-between-statements': [
                'error',
                {
                    blankLine: 'always',
                    prev: '*',
                    next: ['if', 'for', 'return', 'const', 'let', 'var'],
                },
                { blankLine: 'always', prev: ['if', 'for', 'const', 'let', 'var'], next: '*' },
                { blankLine: 'any', prev: ['const', 'let', 'var'], next: ['const', 'let', 'var'] },
            ],
            '@typescript-eslint/no-explicit-any': 'error',
            '@typescript-eslint/no-unsafe-argument': 'error',
            '@typescript-eslint/no-unsafe-assignment': 'error',
            '@typescript-eslint/no-unsafe-call': 'error',
            '@typescript-eslint/no-unsafe-member-access': 'error',
            '@typescript-eslint/no-unsafe-return': 'error',
            '@typescript-eslint/explicit-function-return-type': 'error',
            '@typescript-eslint/no-deprecated': 'error',
            // No non-null assertions: neither x! nor a definitely-assigned declaration (field!: T),
            // which typescript-eslint has no rule for.
            '@typescript-eslint/no-non-null-assertion': 'error',
            // No type assertions (x as T): check the value at runtime instead. `as const` is allowed.
            '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
            'no-restricted-syntax': [
                'error',
                {
                    selector:
                        'PropertyDefinition[definite=true], VariableDeclarator[definite=true]',
                    message: 'Initialise the value or allow null instead of asserting it with !.',
                },
            ],
            '@angular-eslint/directive-selector': [
                'error',
                {
                    type: 'attribute',
                    prefix: 'app',
                    style: 'camelCase',
                },
            ],
            '@angular-eslint/component-selector': [
                'error',
                {
                    type: 'element',
                    prefix: 'app',
                    style: 'kebab-case',
                },
            ],
        },
    },
    {
        files: ['**/*.html'],
        extends: [angular.configs.templateRecommended, angular.configs.templateAccessibility],
        rules: {
            '@angular-eslint/template/prefer-self-closing-tags': 'error',
            // No method calls for rendering: they run on every change detection pass. Event
            // handlers are allowed. The rule cannot tell signals from methods, so the signals the
            // template reads are listed here; add a new one when the template starts reading it.
            '@angular-eslint/template/no-call-expression': [
                'error',
                {
                    allowList: [
                        'isColumnClicked',
                        'nameErrors',
                        'relationType',
                        'selection',
                        'showNameErrors',
                        'sqlCode',
                    ],
                },
            ],
        },
    },
]);
