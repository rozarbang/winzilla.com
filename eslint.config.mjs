import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: [
      'dist/**/*',
      'dist-client/**/*',
      'dist-master/**/*',
      'node_modules/**/*',
      'src/**/*',
      'server.ts',
      'vite.config.ts',
      'scripts/**/*',
    ],
  },
  firebaseRulesPlugin.configs['flat/recommended'],
];
