# Black Iris Tattoo Studio — Web Frontend

Editorial React 19 + Vite + Bootstrap 5 web application for **Black Iris Tattoo Studio** (SoHo, New York), connected to Supabase (`tattoo_booking`).

## Features
- Editorial monochrome design with alternating obsidian & warm gallery bone sections
- Resident artist profiles with live ratings, specialties, rates, and recurring schedules
- Filterable tattoo archive with lightbox inspection modal
- 3-step appointment & consultation booking flow with live open time windows, 18+ eligibility check, deposit estimate, and private reference image support
- Member **Sign In / Create Account** flow with style preferences, referral source, and marketing opt-in synced to Supabase Auth & `public.users`
- Searchable FAQ accordion and perfume-maison footer with live studio hours

## Local Development
```bash
npm install
cp .env.example .env
npm run dev
```

## Production Build
```bash
npm run build
```
