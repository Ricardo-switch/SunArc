# Contributing to SunArc

*Nederlands staat hieronder.*

Thank you for wanting to help. SunArc is made by one person with a lot of help from testers, so a good report is
worth as much as code.

## Reporting a problem

- **From the app:** *Report a problem* (the button in the bar on the wall, the bell on the phone). It adds the
  version and what the app saw, without names. This is the quickest way.
- **On GitHub:** choose *Something does not work* or *An idea*. Say what you expected, what happened, and the
  version (Settings › About this app).
- **A security problem:** never as an issue. Use
  [a private report](https://github.com/Ricardo-switch/SunArc/security/advisories/new); see [SECURITY.md](SECURITY.md).

## Changing code

- Work from the branch `beta` and open your pull request against `beta`. `main` only changes through a release.
- Before you open it, run in `backend/`: `npm run typecheck`, `npm run lint` and `npm test`; and in `frontend/`:
  `npm run typecheck`, `npx eslint .` and `npm run build`. The checks on GitHub run the same, plus the page tests in a
  browser.
- A change in what SunArc does belongs with a decision in [DECISIONS.md](DECISIONS.md): what was wrong, what was
  chosen and why. Small fixes do not need one.
- Texts in the app are short and plain, in Dutch and English (`frontend/kit/teksten.nl.js` and `teksten.en.js`),
  with the same keys in both. The tests watch the number of texts and that each is used.
- SunArc controls a real house. Anything that switches a device goes through the existing safety net and the write
  limit; never write to Home Assistant from a new place.

## Licence

SunArc is under the [AGPL-3.0](LICENSE). By contributing you agree that your contribution is shared under the same
licence.

---

# Meewerken aan SunArc

Fijn dat je wilt helpen. SunArc wordt gemaakt door één persoon, met veel hulp van testers. Een goede melding is
daarom net zoveel waard als code.

## Een probleem melden

- **Vanuit de app:** *Meld een probleem* (de knop in de balk op de wand, de bel op de telefoon). Daar gaan de versie
  en wat de app zag mee, zonder namen. Dat is het snelst.
- **Op GitHub:** kies *Iets werkt niet* of *Een idee*. Zeg wat je verwachtte, wat er gebeurde, en de versie
  (Instellingen › Over deze app).
- **Iets met veiligheid:** nooit als issue, maar via
  [een besloten melding](https://github.com/Ricardo-switch/SunArc/security/advisories/new); zie [SECURITY.md](SECURITY.md).

## Code veranderen

- Werk vanaf de tak `beta` en zet je pull request tegen `beta`. `main` verandert alleen met een uitgave.
- Draai vooraf in `backend/`: `npm run typecheck`, `npm run lint` en `npm test`; en in `frontend/`:
  `npm run typecheck`, `npx eslint .` en `npm run build`. Op GitHub lopen dezelfde controles, plus de paginatests in
  een browser.
- Verandert wat SunArc doet, dan hoort er een besluit bij in [DECISIONS.md](DECISIONS.md): wat er mis was, wat er
  gekozen is en waarom. Kleine reparaties hoeven dat niet.
- Teksten in de app zijn kort en gewoon, in het Nederlands en het Engels (`frontend/kit/teksten.nl.js` en
  `teksten.en.js`), met in beide dezelfde sleutels. De tests letten op het aantal teksten en of elke tekst gebruikt
  wordt.
- SunArc bedient een echt huis. Alles wat een apparaat schakelt, gaat via het bestaande vangnet en de schrijfgrens;
  schrijf nooit vanaf een nieuwe plek naar Home Assistant.

## Licentie

SunArc valt onder de [AGPL-3.0](LICENSE). Wie bijdraagt, deelt zijn bijdrage onder dezelfde licentie.
