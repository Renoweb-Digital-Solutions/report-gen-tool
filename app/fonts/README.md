# Self-hosted fonts

These `.woff2` files are loaded with `next/font/local` so builds never download
fonts from Google. `next/font/google` made Vercel builds fail at random under
Next.js 16.2.x Turbopack (vercel/next.js#99114). The reasoning is in the
"SITE FONTS" comment in `app/layout.js`.

| File | Font | Used by |
| --- | --- | --- |
| `DMSans-Latin-Variable.woff2` | DM Sans v17, normal, variable weight | `app/layout.js` (`--font-dm-sans`) |
| `DMSans-Italic-Latin-Variable.woff2` | DM Sans v17, italic, variable weight | `app/layout.js` (`--font-dm-sans`) |
| `Oswald-Latin-Variable.woff2` | Oswald v57, variable weight | `app/layout.js` (`--font-big-shoulders`) |
| `GoogleSans-Medium-Latin.woff2` | Google Sans v77, weight 500 | `app/features/auth/components/GoogleAuthButton.js` |

- **Source:** the files are Google Fonts' own "latin" subset files, downloaded
  from `fonts.gstatic.com`.
- **Licence:** all four fonts are published on Google Fonts under the SIL Open
  Font License 1.1, which allows self-hosting.
- **Updating a font:** request the css2 URL for the family with a modern
  browser User-Agent, take the `/* latin */` block's `url(...)` and replace the
  file here under the same name.
