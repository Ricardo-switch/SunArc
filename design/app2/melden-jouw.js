/*
 * Meld een probleem met je eigen meldingen erbij (schets). De meldingen van
 * dit toestel staan in het blad zelf: wat nog open is, wat opgelost is en
 * getest kan worden, en wat klaar is. Bij een oplossing: Werkt nu of Werkt
 * nog niet. Werkt nu zet een korte tekst op het klembord en opent het issue;
 * met die tekst sluit GitHub het issue vanzelf.
 *
 * Een reactie zonder versie (op een vraag of een idee) ziet de app ook: hij
 * kijkt een paar keer per dag naar de openbare issues van je eigen meldcodes,
 * alleen lezen, en zet een stip bij de melding met het begin van de reactie.
 *
 * Gekozen: het issue gaat dicht door de tekst te plakken (een taak op GitHub
 * leest hem van wie het issue maakte en sluit of heropent het), niet vanzelf
 * na een paar dagen. Op de telefoon staat de knop naast de bel bovenin Thuis,
 * met het gele getal; de knopjes houden hun maat en de klok wordt kleiner als het niet past.
 *
 * Gebruikt door Wand-Melden-Jouw.html en Tel-Melden-Jouw.html. De stand van
 * de eerste melding wisselt met de knoppen, zodat elke stap te zien is.
 */
'use strict';

(function () {
  const ik = {
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.2 4.2L19 7"/></svg>',
    klok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
    proef: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V3"/><path d="M7.5 15h9"/></svg>',
    reactie: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4z"/></svg>',
    later: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h16M4 12h10M4 17h7"/></svg>',
    kruis: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M7 7l10 10M17 7L7 17"/></svg>',
    github: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-3.2 19.5c.5.1.7-.2.7-.5v-1.7c-2.8.6-3.4-1.3-3.4-1.3-.5-1.2-1.1-1.5-1.1-1.5-.9-.6.1-.6.1-.6 1 .1 1.6 1 1.6 1 .9 1.6 2.4 1.1 3 .9.1-.7.4-1.1.6-1.4-2.2-.3-4.6-1.1-4.6-5 0-1.1.4-2 1-2.7-.1-.3-.4-1.3.1-2.7 0 0 .8-.3 2.7 1a9.4 9.4 0 0 1 5 0c1.9-1.3 2.7-1 2.7-1 .5 1.4.2 2.4.1 2.7.6.7 1 1.6 1 2.7 0 3.9-2.4 4.7-4.6 5 .4.3.7.9.7 1.9V21c0 .3.2.6.7.5A10 10 0 0 0 12 2z"/></svg>',
  };

  // De eerste melding: de stand wisselt met de knoppen.
  let stand = new URLSearchParams(location.search).get('stand') ?? 'testen';

  const vast = [
    { code: 'SA-M2HD', titel: 'Een idee: de boiler zichtbaar in het huis', stand: 'reactie', issue: 168, wanneer: '3 weken geleden', van: 'Ricardo', reactie: 'Goed idee! Staat gepland: eerst de temperatuur, dan of hij aan staat. Kun je zeggen welke boiler je hebt?' },
    { code: 'SA-R7ZL', titel: 'De wand gaat ’s nachts niet uit', stand: 'open', issue: 175, wanneer: '2 dagen geleden' },
    { code: 'SA-3PQD', titel: 'Laadpaal per fase kiezen', stand: 'later', issue: 160, wanneer: '3 weken geleden' },
    { code: 'SA-7XNM', titel: 'De cursor springt in het zoekveld', stand: 'werkt', issue: 167, versie: '0.186.0', wanneer: '20 nov' },
  ];

  function eerste() {
    const kop = `<div class="mj-kop"><span class="mj-code">SA-6K8V</span><b>Deurbel heeft twee camera’s, ik zie er één</b></div>`;
    if (stand === 'testen') {
      return `<article class="mj mj-testen">
        <span class="mj-ik geel">${ik.proef}</span>
        <div>${kop}
          <p class="mj-stand"><b>Opgelost in 0.310.0.</b> De gewone camera en de pakketcamera zijn nu twee camera’s. Kies ze bij Extra’s › Camera’s.</p>
          <p class="mj-vraag">Werkt het bij jou?</p>
          <div class="mj-knoppen"><button type="button" class="knop knop-licht" data-zet="plakken">${ik.check}Werkt nu</button><button type="button" class="knop" data-zet="niet">Werkt nog niet</button></div>
          <p class="mj-mini">Je antwoord sluit issue #173, of zet het weer open.</p>
        </div>
      </article>`;
    }
    if (stand === 'plakken') {
      return `<article class="mj mj-testen">
        <span class="mj-ik groen">${ik.check}</span>
        <div>${kop}
          <p class="mj-stand"><b>Fijn, bedankt.</b> Nog één stap: plak het antwoord in je issue, dan gaat het vanzelf dicht.</p>
          <div class="mj-plak"><span>Werkt in 0.310.0 (meldcode SA-6K8V).</span><em>op het klembord</em></div>
          <div class="mj-knoppen"><button type="button" class="knop knop-licht" data-zet="dicht">${ik.github}Naar issue #173</button><button type="button" class="knop knop-tekst" data-zet="dicht">Niet nodig</button></div>
        </div>
      </article>`;
    }
    if (stand === 'niet') {
      return `<article class="mj mj-testen">
        <span class="mj-ik rood">${ik.kruis}</span>
        <div>${kop}
          <p class="mj-stand"><b>Wat gaat er nog mis?</b> Je tekst gaat met het logboek naar issue #173, dat weer opengaat.</p>
          <div class="mj-veld">Ik zie nu twee camera’s, maar de bel toont nog de pakketcamera.</div>
          <div class="mj-knoppen"><button type="button" class="knop knop-licht" data-zet="weerOpen">${ik.github}Naar issue #173</button><button type="button" class="knop knop-tekst" data-zet="testen">Terug</button></div>
        </div>
      </article>`;
    }
    if (stand === 'weerOpen') {
      return `<article class="mj">
        <span class="mj-ik rood">${ik.klok}</span>
        <div>${kop}<p class="mj-regel">Werkt nog niet in 0.310.0 · weer open · <a>#173 ›</a></p></div>
      </article>`;
    }
    return `<article class="mj mj-klaar">
      <span class="mj-ik groen">${ik.check}</span>
      <div>${kop}<p class="mj-regel">Werkt in 0.310.0 · issue gaat dicht · <a>#173 ›</a></p></div>
    </article>`;
  }

  function regel(m) {
    if (m.stand === 'reactie') {
      return `<article class="mj mj-reactie">
      <span class="mj-ik blauw">${ik.reactie}</span>
      <div><div class="mj-kop"><span class="mj-code">${m.code}<i class="mj-nieuw">nieuwe reactie</i></span><b>${m.titel}</b></div>
        <blockquote class="mj-citaat"><b>${m.van}</b> ${m.reactie}</blockquote>
        <p class="mj-regel">Idee · op de lijst · <a>Antwoord op GitHub ›</a></p></div>
    </article>`;
    }
    const soort = { open: ['grijs', ik.klok, `Nog open · gemeld ${m.wanneer}`], later: ['grijs', ik.later, 'Voor later · op de lijst'], werkt: ['groen', ik.check, `Werkt in ${m.versie} · dicht`] }[m.stand];
    return `<article class="mj${m.stand === 'werkt' ? ' mj-klaar' : ''}">
      <span class="mj-ik ${soort[0]}">${soort[1]}</span>
      <div><div class="mj-kop"><span class="mj-code">${m.code}</span><b>${m.titel}</b></div><p class="mj-regel">${soort[2]} · <a>#${m.issue} ›</a></p></div>
    </article>`;
  }

  function teken() {
    const lijst = document.querySelector('[data-jouw]');
    if (!lijst) return;
    lijst.innerHTML = eerste() + vast.map(regel).join('');
    const teTesten = (stand === 'testen' ? 1 : 0) + vast.filter((m) => m.stand === 'reactie').length;
    document.querySelectorAll('[data-te-testen]').forEach((e) => {
      e.textContent = String(teTesten);
      e.hidden = !teTesten;
    });
    document.querySelectorAll('[data-te-testen-zin]').forEach((e) => {
      e.textContent = stand === 'testen' ? '1 om te testen, 1 reactie' : '1 reactie';
    });
  }

  document.addEventListener('click', (e) => {
    const k = e.target.closest('[data-zet]');
    if (!k) return;
    stand = k.dataset.zet;
    teken();
  });
  document.addEventListener('DOMContentLoaded', teken);
  window.meldenJouw = { teken, zet: (s) => ((stand = s), teken()) };
})();
