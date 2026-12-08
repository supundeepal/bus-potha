# බස් කළමනාකරණ පද්ධතිය — සැලැස්ම (Phase 1)

## 1. ප්‍රධාන තීරණ

| විෂය | තීරණය | හේතුව |
|---|---|---|
| Multi-tenant | හැම table එකකම `org_id`. RLS මගින් එක් අයිතිකරුවෙකුට අනිත් අයගේ දත්ත නොපෙනේ | එක database එකක් බොහෝ අයිතිකරුවන්ට |
| අයිතිකරු login | Email + password | නොමිලේ. Phone OTP සඳහා SMS සේවාවකට (Twilio වගේ) මුදල් ගෙවිය යුතුයි |
| Conductor / Driver login | **දුරකථන අංකය + PIN** (අයිතිකරු app එකෙන්ම account එක හදනවා) | SMS ගාස්තු නැහැ, staff ට email අවශ්‍ය නැහැ. ඇතුළතින් phone එක email එකක් බවට හරවනවා |
| භාෂාව | `next-intl`, cookie මත, default **සිංහල** | URL වෙනස් නොවේ, switch එක සරලයි |
| "අද" | `Asia/Colombo` දිනය. රාත්‍රී 4:00 දක්වා ඊයේ duty එකත් විවෘතයි | අන්තිම ට්‍රිප් එක මධ්‍යම රාත්‍රියෙන් පස්සේ ඉවර වුණොත් |
| Photos | Browser එකේදීම ~150KB ට compress කරලා upload | Free storage 1GB; ලාභ phone, දුර්වල data |
| IDs | UUID, client එකෙන් හදන්නත් පුළුවන් | පසුව offline sync එකට (එකම row එක දෙපාරක් යැව්වත් duplicate නොවේ) |

## 2. Data model — ඔයාගේ model එකට කරපු වැඩිදියුණු කිරීම්

1. **`fare_values`** table එකක් — අයිතිකරු භාවිතා කරන ටිකට් පොත් වටිනාකම් (Rs.30, 50, 100…). Conductor ට එක fare එකකට එක ලොකු බොත්තමක්.
2. **ටිකට් serial නීතිය**: `start_serial` = ගමන පටන් ගන්නකොට පොතේ උඩම (තවම නොකැපූ) ටිකට් අංකය, `end_serial` = ගමන ඉවර වෙද්දී උඩම ටිකට් අංකය. **විකුණුම් = end − start**, මුදල = විකුණුම් × fare. (Database එකේ generated column — වෙනස් කරන්න බැහැ.) ඊළඟ ට්‍රිප් එකේ start එක කලින් ට්‍රිප් එකේ end එකෙන් auto-fill වෙනවා. ගමන මැද පොත මාරු කළොත් එකම fare එකට rows 2ක්.
3. **`trip_cash_no_ticket`** වෙනම table එකක් වෙනුවට `trips.cash_no_ticket` column එකක් (එක ට්‍රිප් එකකට එක අගයයි).
4. **`trip_photos`** — එක ට්‍රිප් එකකට photos කිහිපයක් (පොත් කිහිපයක් නිසා).
5. **`org_members`** — owner/manager (පසුව සහකරුවෙක් හෝ manager කෙනෙක් එකතු කරන්න). Driver/conductor `staff.user_id` හරහා login වෙනවා. එක conductor කෙනෙක්ට අයිතිකරුවන් දෙදෙනෙක් යටතේ වැඩ කරන්නත් පුළුවන්.
6. **බස් එකේ තවත් expiry දින**: emission test, fitness certificate. Staff ට driving licence expiry.
7. **Pay type** එකට `percent_of_income` (ලංකාවේ බහුලයි — ආදායමෙන් %).
8. **Expense category** එකට `toll` (expressway).
9. **Composite foreign keys** `(id, org_id)` — එක org එකක බස් එකක් තවත් org එකක duty එකකට සම්බන්ධ කරන්න database එකම ඉඩ දෙන්නේ නැහැ.
10. `duty_days.km` = end − start odometer (generated). Cost per km වාර්තා වලට පදනම.

## 3. Database (SQL files)

| File | අන්තර්ගතය |
|---|---|
| [supabase/migrations/20261207000100_core_schema.sql](../supabase/migrations/20261207000100_core_schema.sql) | Enums, tables, indexes, triggers |
| [supabase/migrations/20261207000200_rls_and_rules.sql](../supabase/migrations/20261207000200_rls_and_rules.sql) | Helper functions, `create_organization()` RPC, ව්‍යාපාරික නීති triggers, **සියලු RLS policies** |
| [supabase/migrations/20261207000300_storage.sql](../supabase/migrations/20261207000300_storage.sql) | Private buckets `trip-photos`, `receipts` + policies |
| [supabase/migrations/20261207000400_report_views.sql](../supabase/migrations/20261207000400_report_views.sql) | `v_trip_income`, `v_bus_daily_summary` (dashboard එකට) |

### RLS සාරාංශය (database මට්ටමින්)

| Table | Owner | Conductor | Driver |
|---|---|---|---|
| buses, routes, fare_values | සියල්ල | කියවීම පමණයි | කියවීම පමණයි |
| staff | සියල්ල | තමාගේ + එකට duty කරන අයගේ නම | එසේමයි |
| duty_days | සියල්ල | තමාගේ duty කියවීම; අද odometer/status පමණක් වෙනස් කිරීම (බස්/crew වෙනස් කරන්න බැහැ — trigger) | එසේමයි |
| trips, ticket entries, photos | සියල්ල | **අද, තමාට assign කළ, close නොකළ duty එකට පමණයි** | කියවීම පමණයි |
| expenses | සියල්ල | අද assign කළ බස් එකට ඕනෑම category | අද assign කළ බස් එකට **fuel පමණයි** |
| staff_payments | සියල්ල | තමාගේ පමණක් කියවීම | එසේමයි |
| organizations | තමාගේ | කියවීම | කියවීම |
| Storage photos | තමාගේ org එකේ සියල්ල | තමා upload කළ ඒවා | එසේමයි |

Duty එක **close** කළාට පස්සේ conductor ට කිසිවක් වෙනස් කරන්න බැහැ. Owner ට පමණක් හැකියි.

**ලාභය (Phase 1)** = ටිකට් ආදායම + ටිකට් නැති මුදල − වියදම් − වැටුප් (wage/bonus). Advance ලාභයෙන් අඩු කරන්නේ නැහැ (පසුව deduction ලෙස ආපසු ලැබෙන නිසා).

## 4. Folder structure

```
bus new/
├─ docs/PLAN.md
├─ supabase/
│  ├─ migrations/            ← ඉහත SQL files
│  └─ tests/rls_test.sql     ← RLS test (Step 2)
├─ public/icons/             ← PWA icons
├─ src/
│  ├─ middleware.ts          ← session refresh + role අනුව redirect
│  ├─ app/
│  │  ├─ layout.tsx, manifest.ts, globals.css
│  │  ├─ login/              ← Owner (email) / Staff (phone + PIN) tabs
│  │  ├─ signup/             ← Owner ලියාපදිංචිය + organization හැදීම
│  │  ├─ c/                  ← Conductor / Driver (mobile UI)
│  │  │  ├─ page.tsx         ← අද duty එක, odometer, ට්‍රිප් ලැයිස්තුව
│  │  │  ├─ trip/[id]/       ← ටිකට් serials, ටිකට් නැති මුදල, photo, End trip
│  │  │  └─ expense/new/     ← වියදම + receipt photo
│  │  └─ owner/
│  │     ├─ page.tsx         ← Dashboard (අද / මේ මාසය, බස් අනුව)
│  │     ├─ trips/  expenses/
│  │     ├─ duty/            ← දවසට බස් + crew assign කිරීම ("ඊයේ වගේම" බොත්තම)
│  │     ├─ buses/  routes/  staff/  settings/ (fare values)
│  ├─ components/            ← BigButton, NumberField, PhotoCapture, Money, LangSwitch …
│  ├─ lib/
│  │  ├─ supabase/ client.ts, server.ts, admin.ts (service role — server only)
│  │  ├─ image.ts            ← photo compress
│  │  ├─ date.ts, money.ts   ← Asia/Colombo, LKR format
│  │  └─ database.types.ts   ← Supabase CLI එකෙන් generate
│  └─ messages/ si.json, en.json
├─ .env.local.example
└─ package.json
```

## 5. Phase 1 පියවර

| # | පියවර | ඔයා test කරන විදිහ |
|---|---|---|
| 1 | Next.js + TypeScript + Tailwind project, සිංහල/English switch, PWA manifest | `npm run dev` → phone/browser එකේ සිංහල UI |
| 2 | Supabase project හදලා migrations run කිරීම, RLS test script | SQL Editor එකේ test script → සියල්ල PASS |
| 3 | Login: owner signup + organization, staff phone+PIN, role අනුව redirect | Owner signup → dashboard; staff → conductor screen |
| 4 | Owner: බස්, routes, fare values, staff (login හැදීම සමඟ), duty assign | බස් 1ක්, route 1ක්, conductor 1ක් හදලා අදට assign කිරීම |
| 5 | Conductor: අද duty → start odometer → Start trip → serials + ටිකට් නැති මුදල + photo → End trip → Close day | Phone එකෙන් ට්‍රිප් 2ක් දාලා බලන්න |
| 6 | වියදම් + receipt photo (fuel = odometer + litres අනිවාර්යයි; driver = fuel පමණයි) | Driver login එකෙන් repair දාන්න බැරි බව බලන්න |
| 7 | Owner dashboard: අද / මාසය ආදායම, වියදම, ලාභය බස් අනුව; ට්‍රිප් ලැයිස්තුව; photos සහිත වියදම් | Conductor දාපු දේවල් owner ට පෙනෙනවද |
| 8 | Vercel deploy + PWA install | Phone එකේ "Add to Home screen" |

## 6. පසු Phases සඳහා schema සූදානම

| අනාගත විශේෂාංගය | දැනටමත් තියෙන දේ |
|---|---|
| Cost / income per km | `duty_days.km`, `v_bus_daily_summary` |
| අඩු ආදායම් alert | `trips(route_id, direction, start_time)` index; `organizations.settings` threshold |
| Fuel efficiency (km/l) | fuel expenses වල `odometer` + `litres` (index: bus, category, odometer) |
| Licence/insurance reminders | බස් සහ driver expiry columns |
| Offline sync | Client UUIDs, generated totals server එකේ |
| GPS | පසුව `trip_locations(trip_id, ts, lat, lng)` table එකක් පමණක් එකතු කිරීම |

## 7. ඔයාට තනියම කරන්න තියෙන setup (Step 2 සහ 8 දී විස්තරාත්මකව)

**Supabase (නොමිලේ):**
1. supabase.com → GitHub/email එකෙන් sign up → **New project** → Region: **Singapore** (ලංකාවට ළඟම) → database password එකක් දාලා save කරගන්න.
2. **SQL Editor** → migration files 4 පිළිවෙලට paste කරලා **Run**.
3. **Authentication → Sign In / Providers → Email**: "Confirm email" **OFF** කරන්න (free email සීමාව පැයට email කිහිපයයි).
4. **Project Settings → API**: `Project URL`, `Publishable key`, `Secret key` copy කරලා `.env.local` එකට (Secret key කාටවත් දෙන්න හෝ screenshot කරන්න එපා).
5. සටහන: free project එකක් සතියක් භාවිතා නොකළොත් pause වෙනවා — දිනපතා භාවිතයේදී ප්‍රශ්නයක් නැහැ.

**Vercel (නොමිලේ):**
1. GitHub account එකක් හදලා code එක repository එකකට push කරන්න.
2. vercel.com → GitHub එකෙන් login → **Add New → Project** → repo එක තෝරන්න.
3. Environment Variables 3 දාලා **Deploy** → `your-app.vercel.app` ලින්ක් එක ලැබෙනවා.
