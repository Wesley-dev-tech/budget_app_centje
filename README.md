# Centje

Fifteen years in administration and finance, now in pink.

A personal budget app as an installable web app (PWA), made for the iPhone. You add your income and expenses, and the app works out the rest: what's left this month, where the money went and how the year is going. No account, no server and no tracking: everything stays on your own device. The interface is in Dutch.

![Four screens of Centje: the month overview, the calendar, adding an expense and the year overview](docs/screenshot.webp)

## What it does

- **Month and year overview:** the C of the logo is the gauge. The further it fills, the more of your income is spent.
- **Breakdown per category:** tap a category and a sheet opens with every amount behind it.
- **Calendar:** see at a glance on which days something came in or went out, and add an amount to a day with one tap.
- **Monthly items:** enter rent or a subscription once and it comes back every month. Change it for one month, from this month on, or everywhere.
- **Your own categories:** pick a name and an icon. Income and expenses each have their own set of icons.
- **PDF:** save the month or the year you are looking at as a PDF, made on the device itself.
- **Offline:** once it's on your home screen, the app works without an internet connection.

Amounts are stored in whole cents, so nothing ever gets lost in rounding. Old accounting habits die hard.

## Built with

- HTML, CSS and JavaScript (no framework, no build step)
- [Bootstrap](https://getbootstrap.com/) 5.3.3 for the CSS and the grid
- [Font Awesome](https://fontawesome.com/) Free 6.7.2 icons
- Google Fonts: Quicksand and Figtree
- Colour palette from [Coolors](https://coolors.co/4a1230-b5305f-e38fae-f7d9e3-fdf3f6-ffffff)
- A service worker and a web app manifest for the PWA
- A small PDF writer of its own, so there is no PDF library to load

Everything is stored locally in `vendor/`, so the app doesn't need a CDN.

## Run it locally

A service worker doesn't run from `file://`, so serve the folder with any static web server:

```bash
git clone https://github.com/Wesley-dev-tech/budget_app.git
cd budget_app
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Install it on an iPhone

Open the app in Safari, tap the share button and choose "Add to Home Screen". Do this before you enter anything: the app on your home screen keeps its own data, separate from Safari.

## Project structure

```text
index.html        Header, main and footer, with the screens and the sheet
css/stijl.css     The house style on top of Bootstrap
js/
  gegevens.js     Categories, calculations and storage
  pdf.js          Turns the overview into a PDF
  app.js          Draws the screens and handles the buttons
logo/             The animated logo, also usable on its own
icons/            Favicon and home screen icons
sw.js             Service worker: raise VERSIE with every release
manifest.json     Web app manifest
vendor/           Bootstrap, Font Awesome and the fonts
```

## Your data

The app keeps everything in the browser storage of the device (`localStorage`). The PDF is an overview to keep, not a backup you can restore.

## Author

Designed by Wesley Bogaerts. More of my work: [wesley-dev-tech.github.io](https://wesley-dev-tech.github.io/)
