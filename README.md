# skatman

Danish take-home pay calculator. Vue 3 + Vite.

```sh
npm install
npm run dev     # dev server
npm run build   # production build in dist/
npm test        # tax calculation tests
```

## Yearly update

- `src/skat.js`: add the new year to `satser` (source linked in the file) and check that the
  shared percentages and ATP amounts still apply.
- `src/kommuner.js`: add the new year from Statistics Denmark, table PSKAT.

The page picks the current year automatically once its rates exist.
