This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app)

## Getting Started:

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

### File storage (Firestore)

Private files (Product Optimizer CSVs, store audit reports, checkpoints and
screenshots, Shopify QA scan artifacts) live in Firestore, through
`src/lib/firebase/storage.ts`, so the project stays on the free Spark plan
(Firebase Storage needs Blaze). Each file is a `private_files` doc plus 1 MB
`chunks` docs, written in one transaction. It reuses the `FIREBASE_ADMIN_*`
credentials, and `firestore.rules` already denies all client access.

`firestore.indexes.json` exempts `chunks.data` from indexing; deploy it with
`firebase deploy --only firestore:indexes`. Spark limits (1 GiB stored, 20K
writes and 50K reads a day) are shared with the rest of Firestore.

### Images

Vercel Hobby caps its image optimizer at 5K transformations a month (then
`/_next/image` returns 402 and pictures show as alt text), so it is not used.
`next/image` goes through `src/lib/image-loader.ts`, which serves pre-built
WebP widths (384/640/828/1200 px) generated next to each image in `public/`.
After adding, replacing or removing an image, run `npm run images:variants`
and commit the new files and `src/lib/image-variants.json`. Images in
`public/` are cached for 30 days under the same name, so give a changed
image a new file name.

### Shopify QA Scanner

The branded placeholder lives at `/en/apps/shopify-qa-scanner` and
`/de/apps/shopify-qa-scanner`. The backend uses a shared check registry,
Firestore queues, private Firestore-stored reports, and a persistent worker. See
[backend setup and API contracts](docs/sqa-backend.md) and
[Shopify installation and billing](docs/sqa-shopify.md).
