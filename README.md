# බස් පොත — Bus Potha

පෞද්ගලික බස් අයිතිකරුවන් සඳහා ආදායම්, වියදම් සහ ලාභ ගිණුම (multi-tenant PWA).
Next.js 16 · TypeScript · Tailwind CSS 4 · Supabase · Vercel

- සැලැස්ම: [docs/PLAN.md](docs/PLAN.md)
- Database: [supabase/migrations/](supabase/migrations/)

## Run කරන හැටි

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build check
npm run icons      # PWA icons නැවත හදන්න
```

## භාෂා

පෙළ සියල්ල [src/i18n/messages/si.ts](src/i18n/messages/si.ts) සහ [en.ts](src/i18n/messages/en.ts) හි.
`si.ts` එකට key එකක් එකතු කළොත් `en.ts` එකටත් දාන්න ඕන (නැත්නම් build එක fail වෙනවා).

- Server component: `const t = await getT(); t("home.login")`
- Client component: `const { t } = useI18n();`
