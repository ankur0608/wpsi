This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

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

## Previous-year paper API

The `/dashboard/pyqs` page shows published papers from PostgreSQL to signed-in users. Its exam filter shows exams with published papers. Run `npx prisma migrate deploy` against the target database before deploying the API.

| Method | Route | Access |
| --- | --- | --- |
| GET | `/api/pyqs` and `/api/pyqs/{id}` | Signed-in user, published papers |
| GET | `/api/admin/pyqs` and `/api/admin/pyqs/{id}` | Super admin, published papers and drafts |
| POST | `/api/admin/pyqs` | Super admin, create a paper |
| PATCH | `/api/admin/pyqs/{id}` | Super admin, update supplied fields |
| DELETE | `/api/admin/pyqs/{id}` | Super admin, delete a paper record |

List requests accept `examId`, `year`, `language`, `q`, `page`, and `limit`. The signed-in list includes `examOptions` from published papers. Admin lists also accept `status=draft` or `status=published`. For new papers, use an exam ID from the database. Active exam IDs are listed by `GET /api/exams`.

Use the session cookie from `POST /api/admin/auth/login` for admin requests. Send create and update requests as JSON. Creating a paper requires `examId`, `title`, `year`, `language`, and an HTTPS `pdfUrl` for the hosted PDF. Optional fields are `description`, `answerKeyUrl`, `sourceUrl`, and `isPublished`. Papers start as drafts unless `isPublished` is `true`.

## Interactive HTML lessons

The student dashboard and the WPSI Admin project use the same PostgreSQL database. Apply the `20261212130000_add_html_lessons` migration once to that database and generate the Prisma client in each project. The admin project requires `JWT_SECRET` in production.

In the admin panel, open **Interactive Lessons** as a super admin. Upload a self-contained UTF-8 HTML file (up to 512 KB), preview it, and save it as a draft. Publishing makes it visible under **Dashboard → Study resources → Interactive lessons**. Unpublishing removes student access.

Put a lesson's JavaScript and CSS in the HTML and embed any assets it needs. Both previews and student playback use a sandboxed iframe that permits inline scripts and blocks external assets and requests. Interaction state stays within the open lesson.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
