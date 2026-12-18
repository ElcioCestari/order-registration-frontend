// @ts-check
const eslint = require('@eslint/js');
const tseslint = require('typescript-eslint');
const angular = require('angular-eslint');

module.exports = tseslint.config(
  {
    files: ['**/*.ts'],
    extends: [
      eslint.configs.recommended,
      ...tseslint.configs.recommended,
      ...angular.configs.tsRecommended
    ],
    processor: angular.processInlineTemplates,
    rules: {
      // later style guides prefer "host" over @HostBinding: it keeps the element's attributes in one place
      '@angular-eslint/no-host-metadata-property': 'off',
      // the app is organized in NgModules (standalone is optional, a refactor of its own): since Angular 19 the
      // migration writes `standalone: false` on every component, and this rule would flag each one
      '@angular-eslint/prefer-standalone': 'off',
      // constructor injection stays: many specs build the components with `new` and pass the dependencies
      '@angular-eslint/prefer-inject': 'off',
      // Angular 22 makes OnPush the default and the migration writes ChangeDetectionStrategy.Eager on every existing
      // component; moving them to OnPush is a refactor of its own, screen by screen
      '@angular-eslint/prefer-on-push-component-change-detection': 'off'
    }
  },
  {
    files: ['**/*.html'],
    extends: [...angular.configs.templateRecommended],
    // "recommended" has three rules; these are the accessibility ones, plus mistakes the compiler accepts.
    // click-events-have-key-events asks for a <button> or <a> instead of a clickable <div>
    rules: {
      '@angular-eslint/template/alt-text': 'error',
      '@angular-eslint/template/elements-content': 'error',
      '@angular-eslint/template/label-has-associated-control': 'error',
      '@angular-eslint/template/table-scope': 'error',
      '@angular-eslint/template/valid-aria': 'error',
      '@angular-eslint/template/click-events-have-key-events': 'error',
      '@angular-eslint/template/mouse-events-have-key-events': 'error',
      '@angular-eslint/template/no-autofocus': 'error',
      '@angular-eslint/template/no-positive-tabindex': 'error',
      '@angular-eslint/template/button-has-type': 'error',
      '@angular-eslint/template/no-duplicate-attributes': 'error',
      '@angular-eslint/template/no-any': 'error'
    }
  }
);
